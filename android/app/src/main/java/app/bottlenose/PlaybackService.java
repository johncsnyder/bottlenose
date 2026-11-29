package app.bottlenose;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.wifi.WifiManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Log;
import android.view.KeyEvent;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Objects;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Keeps playback going while the app is out of sight, and puts its controls
 * on the lock screen and in the notification shade.
 *
 * The audio itself is played by the web view. Android stops a hidden app's
 * work after a while unless it runs a foreground service, so this is one for
 * as long as an episode is playing (and for a while after it's paused, so
 * the controls can start it again). It also holds the media session that the
 * lock screen, headsets and cars talk to, and hands what they ask for back
 * to the web app through {@link PlaybackPlugin}.
 *
 * Everything here runs on the main thread, except fetching the artwork.
 */
public class PlaybackService extends Service {

    /** What the web app says is in the player. Times are in seconds. */
    static final class State {

        String id;
        String title;
        String show;
        /** The cover's URL, if it has one. */
        String artwork;
        boolean playing;
        boolean buffering;
        /** There is an episode for "next" to go on to. */
        boolean hasNext;
        double position;
        double duration;
        float speed;
    }

    interface Listener {
        /** `action` is play, pause, back, forward, next or seek (to `position`). */
        void onAction(String action, double position);
    }

    static Listener listener;

    private static final String TAG = "PlaybackService";
    private static final String CHANNEL = "playback";
    private static final int NOTIFICATION = 1;
    /** Paused for this long, the controls go away and the service stops. */
    private static final long IDLE_MS = 30 * 60 * 1000;
    /** Artwork is scaled down to about this many pixels across. */
    private static final int ART_PIXELS = 512;

    private static final String PLAY = "play";
    private static final String PAUSE = "pause";
    private static final String BACK = "back";
    private static final String FORWARD = "forward";
    private static final String NEXT = "next";
    private static final String SEEK = "seek";

    private static PlaybackService instance;
    /** The latest state, which a service that is starting picks up. */
    private static State latest;

    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService background = Executors.newSingleThreadExecutor();
    private final Runnable idle = this::shutDown;
    private MediaSessionCompat session;
    private PowerManager.WakeLock wakeLock;
    private WifiManager.WifiLock wifiLock;
    /** The cover of `artUrl`, once it has loaded. */
    private Bitmap art;
    private String artUrl;

    /** Shows `state`, starting the service if something is playing. */
    static void show(Context context, State state) {
        latest = state;
        if (instance != null) {
            instance.apply(state);
        } else if (state.playing) {
            try {
                ContextCompat.startForegroundService(context, new Intent(context, PlaybackService.class));
            } catch (RuntimeException e) {
                // Android refuses if the app is in the background by now.
                Log.w(TAG, "Couldn't start", e);
            }
        }
    }

    /** Takes the controls away. */
    static void stop() {
        latest = null;
        if (instance != null) instance.shutDown();
    }

    @Override
    public void onCreate() {
        super.onCreate();
        instance = this;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, "Playback", NotificationManager.IMPORTANCE_LOW);
            channel.setDescription("What's playing, with its controls");
            channel.setShowBadge(false);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        session = new MediaSessionCompat(this, TAG);
        session.setSessionActivity(openApp());
        session.setCallback(new Callback());
        PowerManager power = (PowerManager) getSystemService(Context.POWER_SERVICE);
        wakeLock = power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "bottlenose:playback");
        wakeLock.setReferenceCounted(false);
        WifiManager wifi = (WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        wifiLock = wifi.createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "bottlenose:playback");
        wifiLock.setReferenceCounted(false);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        State state = latest;
        if (state == null) {
            // Stopped while it was starting. Android still requires a
            // service started this way to show its notification first.
            foreground(new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ic_playback_notification)
                .setContentTitle(getString(R.string.app_name))
                .build());
            shutDown();
            return START_NOT_STICKY;
        }
        String action = intent == null ? null : intent.getAction();
        // A button on the notification (before Android 13).
        if (action != null) send(action, 0);
        else apply(state);
        return START_NOT_STICKY;
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    /** The app was swiped away from the recent apps, and its audio with it. */
    @Override
    public void onTaskRemoved(Intent rootIntent) {
        latest = null;
        shutDown();
    }

    @Override
    public void onDestroy() {
        release();
        super.onDestroy();
    }

    private void shutDown() {
        release();
        stopSelf();
    }

    private void release() {
        if (instance != this) return;
        instance = null;
        main.removeCallbacks(idle);
        background.shutdown();
        holdAwake(false);
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
        session.setActive(false);
        session.release();
    }

    private void apply(State state) {
        if (instance != this) return;
        if (!Objects.equals(state.artwork, artUrl)) {
            artUrl = state.artwork;
            art = null;
            if (artUrl != null) loadArt(artUrl);
        }
        session.setMetadata(metadata(state));
        session.setPlaybackState(playbackState(state));
        session.setActive(true);
        foreground(notification(state));
        holdAwake(state.playing);
        main.removeCallbacks(idle);
        if (!state.playing) main.postDelayed(idle, IDLE_MS);
    }

    private void foreground(Notification notification) {
        int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK : 0;
        try {
            ServiceCompat.startForeground(this, NOTIFICATION, notification, type);
        } catch (RuntimeException e) {
            Log.w(TAG, "Couldn't run in the foreground", e);
        }
    }

    /** Keeps the processor and Wi-Fi on while playing with the screen off. */
    private void holdAwake(boolean hold) {
        if (hold) {
            if (!wakeLock.isHeld()) wakeLock.acquire();
            if (!wifiLock.isHeld()) wifiLock.acquire();
        } else {
            if (wakeLock.isHeld()) wakeLock.release();
            if (wifiLock.isHeld()) wifiLock.release();
        }
    }

    private void send(String action, double position) {
        if (listener != null) listener.onAction(action, position);
    }

    private MediaMetadataCompat metadata(State state) {
        MediaMetadataCompat.Builder builder = new MediaMetadataCompat.Builder()
            .putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, state.id)
            .putString(MediaMetadataCompat.METADATA_KEY_TITLE, state.title)
            .putString(MediaMetadataCompat.METADATA_KEY_ARTIST, state.show)
            .putString(MediaMetadataCompat.METADATA_KEY_ALBUM, state.show);
        if (state.duration > 0) {
            builder.putLong(MediaMetadataCompat.METADATA_KEY_DURATION, Math.round(state.duration * 1000));
        }
        if (art != null) builder.putBitmap(MediaMetadataCompat.METADATA_KEY_ALBUM_ART, art);
        return builder.build();
    }

    private PlaybackStateCompat playbackState(State state) {
        boolean advancing = state.playing && !state.buffering;
        int code = !state.playing
            ? PlaybackStateCompat.STATE_PAUSED
            : state.buffering ? PlaybackStateCompat.STATE_BUFFERING : PlaybackStateCompat.STATE_PLAYING;
        long actions =
            PlaybackStateCompat.ACTION_PLAY |
            PlaybackStateCompat.ACTION_PAUSE |
            PlaybackStateCompat.ACTION_PLAY_PAUSE |
            PlaybackStateCompat.ACTION_REWIND |
            PlaybackStateCompat.ACTION_FAST_FORWARD;
        if (state.duration > 0) actions |= PlaybackStateCompat.ACTION_SEEK_TO;
        // Custom actions, not "previous" and "next", so that Android 13 and
        // later put skipping back and forward either side of play.
        PlaybackStateCompat.Builder builder = new PlaybackStateCompat.Builder()
            .setActions(actions)
            .setState(code, Math.round(state.position * 1000), advancing ? state.speed : 0f)
            .addCustomAction(BACK, "Back 10 seconds", R.drawable.ic_playback_back)
            .addCustomAction(FORWARD, "Forward 30 seconds", R.drawable.ic_playback_forward);
        if (state.hasNext) builder.addCustomAction(NEXT, "Next episode", R.drawable.ic_playback_next);
        return builder.build();
    }

    private Notification notification(State state) {
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_playback_notification)
            .setContentTitle(state.title)
            .setContentText(state.show)
            .setLargeIcon(art)
            .setContentIntent(openApp())
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setOngoing(state.playing)
            .setOnlyAlertOnce(true)
            .setShowWhen(false)
            .addAction(R.drawable.ic_playback_back, "Back 10 seconds", button(BACK))
            .addAction(
                state.playing ? R.drawable.ic_playback_pause : R.drawable.ic_playback_play,
                state.playing ? "Pause" : "Play",
                button(state.playing ? PAUSE : PLAY)
            )
            .addAction(R.drawable.ic_playback_forward, "Forward 30 seconds", button(FORWARD));
        if (state.hasNext) builder.addAction(R.drawable.ic_playback_next, "Next episode", button(NEXT));
        return builder
            .setStyle(
                new androidx.media.app.NotificationCompat.MediaStyle()
                    .setMediaSession(session.getSessionToken())
                    .setShowActionsInCompactView(0, 1, 2)
            )
            .build();
    }

    private PendingIntent openApp() {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        return PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private PendingIntent button(String action) {
        Intent intent = new Intent(this, PlaybackService.class).setAction(action);
        return PendingIntent.getService(this, 0, intent, PendingIntent.FLAG_IMMUTABLE);
    }

    private void loadArt(String url) {
        File file = new File(new File(getCacheDir(), "playback-art"), Integer.toHexString(url.hashCode()) + "-" + url.length());
        background.execute(() -> {
            Bitmap bitmap = fetchArt(url, file);
            main.post(() -> {
                if (bitmap == null || instance != this || latest == null || !url.equals(artUrl)) return;
                art = bitmap;
                apply(latest);
            });
        });
    }

    /** The cover at `url`, from `file` if it's been fetched before. */
    private static Bitmap fetchArt(String url, File file) {
        try {
            if (!file.exists()) {
                file.getParentFile().mkdirs();
                File partial = new File(file.getPath() + ".part");
                HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
                connection.setConnectTimeout(15_000);
                connection.setReadTimeout(15_000);
                try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(partial)) {
                    byte[] buffer = new byte[16 * 1024];
                    for (int n; (n = in.read(buffer)) > 0;) out.write(buffer, 0, n);
                } finally {
                    connection.disconnect();
                }
                if (!partial.renameTo(file)) return null;
            }
            BitmapFactory.Options options = new BitmapFactory.Options();
            options.inJustDecodeBounds = true;
            BitmapFactory.decodeFile(file.getPath(), options);
            int sample = 1;
            while (Math.max(options.outWidth, options.outHeight) / (sample * 2) >= ART_PIXELS) sample *= 2;
            options = new BitmapFactory.Options();
            options.inSampleSize = sample;
            Bitmap bitmap = BitmapFactory.decodeFile(file.getPath(), options);
            if (bitmap == null) file.delete();
            return bitmap;
        } catch (Exception e) {
            Log.i(TAG, "No artwork: " + e);
            return null;
        }
    }

    private final class Callback extends MediaSessionCompat.Callback {

        @Override
        public void onPlay() {
            send(PLAY, 0);
        }

        @Override
        public void onPause() {
            send(PAUSE, 0);
        }

        @Override
        public void onStop() {
            send(PAUSE, 0);
        }

        @Override
        public void onRewind() {
            send(BACK, 0);
        }

        @Override
        public void onFastForward() {
            send(FORWARD, 0);
        }

        @Override
        public void onSeekTo(long position) {
            send(SEEK, position / 1000.0);
        }

        @Override
        public void onCustomAction(String action, Bundle extras) {
            send(action, 0);
        }

        /** A headset's or car's previous and next buttons skip back and forward. */
        @Override
        public boolean onMediaButtonEvent(Intent intent) {
            KeyEvent event = intent.getParcelableExtra(Intent.EXTRA_KEY_EVENT);
            int key = event == null ? 0 : event.getKeyCode();
            if (key != KeyEvent.KEYCODE_MEDIA_NEXT && key != KeyEvent.KEYCODE_MEDIA_PREVIOUS) {
                return super.onMediaButtonEvent(intent);
            }
            if (event.getAction() == KeyEvent.ACTION_DOWN && event.getRepeatCount() == 0) {
                send(key == KeyEvent.KEYCODE_MEDIA_NEXT ? FORWARD : BACK, 0);
            }
            return true;
        }
    }
}
