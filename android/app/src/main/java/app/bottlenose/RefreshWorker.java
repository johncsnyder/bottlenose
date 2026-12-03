package app.bottlenose;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.Log;
import android.util.Xml;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;

/**
 * Looks for new episodes while the app isn't running, on the schedule chosen
 * in More, and tells of them with a notification each.
 *
 * It doesn't do what a refresh in the app does (that is the web app's
 * work): it reads the start of each feed whose show has its bell on, and
 * takes as new any episode that came out after the newest the app knew of
 * (which the app says, in `RefreshPlugin.configure`). The episodes
 * themselves come into the Inbox when the app is next opened, and
 * refreshes: tapping a notification does that.
 *
 * Android runs it about as often as asked, when it suits it (not while the
 * phone is saving battery or offline, and never more than every 15 minutes).
 */
public class RefreshWorker extends Worker {

    private static final String TAG = "RefreshWorker";
    private static final String WORK = "refresh";
    static final String PREFS = "refresh";
    /** What the app last said: the schedule, and the shows to look at. */
    static final String CONFIG = "config";
    /** Ids of episodes told of here, for the app not to tell of again. */
    static final String TOLD = "told";
    static final String CHANNEL = "new-episodes";
    static final String GROUP = "new-episodes";
    /** In the intent that opens the app from a notification: the episode. */
    static final String EXTRA_EPISODE = "app.bottlenose.episode";
    /** Episodes read from the start of a feed: the new ones are there. */
    private static final int ITEMS = 30;
    /** New episodes told of for one show at one time. */
    private static final int PER_SHOW = 3;
    private static final int TOLD_KEPT = 300;

    public RefreshWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    /** Sets the schedule from what the app last said, or takes it away. */
    static void schedule(Context context) {
        WorkManager manager = WorkManager.getInstance(context);
        JSONObject config = config(context);
        int minutes = config.optInt("minutes", 0);
        if (minutes <= 0 || !config.optBoolean("notify", false) || watched(config).isEmpty()) {
            manager.cancelUniqueWork(WORK);
            return;
        }
        PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(RefreshWorker.class, Math.max(15, minutes), TimeUnit.MINUTES)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        // UPDATE keeps the wait already served when only the list of shows changes.
        manager.enqueueUniquePeriodicWork(WORK, ExistingPeriodicWorkPolicy.UPDATE, request);
    }

    static JSONObject config(Context context) {
        try {
            return new JSONObject(prefs(context).getString(CONFIG, "{}"));
        } catch (Exception e) {
            return new JSONObject();
        }
    }

    static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    /** The shows to look at: those with their bell on, and a feed. */
    private static List<JSONObject> watched(JSONObject config) {
        List<JSONObject> list = new ArrayList<>();
        JSONArray shows = config.optJSONArray("shows");
        for (int i = 0; shows != null && i < shows.length(); i++) {
            JSONObject show = shows.optJSONObject(i);
            if (show != null && show.optBoolean("bell") && !show.optString("feedUrl").isEmpty()) list.add(show);
        }
        return list;
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        // The app is open: it does its own refreshing, and its own telling.
        if (RefreshPlugin.appShowing) return Result.success();
        SharedPreferences prefs = prefs(context);
        JSONObject config = config(context);
        if (config.optInt("minutes", 0) <= 0 || !config.optBoolean("notify", false)) return Result.success();
        for (JSONObject show : watched(config)) {
            if (isStopped()) break;
            try {
                look(context, prefs, show);
            } catch (Exception e) {
                Log.i(TAG, "Not looked at: " + show.optString("name") + ": " + e);
            }
        }
        return Result.success();
    }

    /** One episode in a feed, as far as this needs to know it. */
    private static final class Item {
        String title;
        String guid;
        String audio;
        long published;
    }

    private void look(Context context, SharedPreferences prefs, JSONObject show) throws Exception {
        String id = show.getString("id");
        String url = show.getString("feedUrl");
        // The newest episode known: by the app, or by an earlier look here.
        long since = Math.max(show.optLong("since", 0), prefs.getLong("since:" + id, 0));
        HttpURLConnection connection = (HttpURLConnection) new URL(url).openConnection();
        connection.setConnectTimeout(15_000);
        connection.setReadTimeout(30_000);
        String etag = prefs.getString("etag:" + id, null);
        String modified = prefs.getString("modified:" + id, null);
        if (etag != null) connection.setRequestProperty("If-None-Match", etag);
        if (modified != null) connection.setRequestProperty("If-Modified-Since", modified);
        List<Item> items;
        try {
            int status = connection.getResponseCode();
            if (status == HttpURLConnection.HTTP_NOT_MODIFIED) return;
            if (status != HttpURLConnection.HTTP_OK) throw new Exception("HTTP " + status);
            try (InputStream in = connection.getInputStream()) {
                items = read(in);
            }
            etag = connection.getHeaderField("ETag");
            modified = connection.getHeaderField("Last-Modified");
        } finally {
            connection.disconnect();
        }
        long newest = since;
        List<Item> fresh = new ArrayList<>();
        for (Item item : items) {
            if (item.title == null || item.audio == null || item.published <= since) continue;
            newest = Math.max(newest, item.published);
            fresh.add(item);
        }
        SharedPreferences.Editor editor = prefs.edit()
            .putString("etag:" + id, etag)
            .putString("modified:" + id, modified)
            .putLong("since:" + id, newest);
        // A show never looked at, by the app or here: nothing is new yet.
        if (since > 0 && !fresh.isEmpty()) {
            JSONArray told = new JSONArray(prefs.getString(TOLD, "[]"));
            int shown = 0;
            for (Item item : fresh) {
                if (shown++ >= PER_SHOW) break;
                String episode = id + "|" + (item.guid != null ? item.guid : item.audio);
                tell(context, episode, show.optString("name"), item.title);
                told.put(episode);
            }
            while (told.length() > TOLD_KEPT) told.remove(0);
            editor.putString(TOLD, told.toString());
        }
        editor.apply();
    }

    /** The first episodes of a feed (RSS 2.0), read as far as they go. */
    private static List<Item> read(InputStream in) throws Exception {
        XmlPullParser parser = Xml.newPullParser();
        parser.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false);
        parser.setInput(in, null);
        List<Item> items = new ArrayList<>();
        Item item = null;
        int depth = 0;
        for (int event = parser.next(); event != XmlPullParser.END_DOCUMENT; event = parser.next()) {
            if (event == XmlPullParser.START_TAG) {
                String name = parser.getName();
                if (item == null) {
                    if (name.equals("item")) {
                        item = new Item();
                        depth = parser.getDepth();
                    }
                } else if (parser.getDepth() == depth + 1) {
                    // An item's own children, not theirs.
                    switch (name) {
                        case "title": item.title = text(parser); break;
                        case "guid": item.guid = text(parser); break;
                        case "pubDate": item.published = date(text(parser)); break;
                        case "enclosure": item.audio = parser.getAttributeValue(null, "url"); break;
                        default: break;
                    }
                }
            } else if (event == XmlPullParser.END_TAG && item != null && parser.getDepth() == depth && parser.getName().equals("item")) {
                items.add(item);
                item = null;
                if (items.size() >= ITEMS) break;
            }
        }
        return items;
    }

    /** The text of the element the parser is at, trimmed (null if empty). */
    private static String text(XmlPullParser parser) throws Exception {
        String text = parser.nextText().trim();
        return text.isEmpty() ? null : text;
    }

    private static final String[] DATES = {
        "EEE, dd MMM yyyy HH:mm:ss Z", "EEE, dd MMM yyyy HH:mm:ss zzz", "dd MMM yyyy HH:mm:ss Z", "EEE, dd MMM yyyy HH:mm Z",
    };

    /** When a pubDate says, in ms (0 if it can't be read). */
    private static long date(String text) {
        if (text == null) return 0;
        for (String pattern : DATES) {
            try {
                Date date = new SimpleDateFormat(pattern, Locale.US).parse(text);
                if (date != null) return date.getTime();
            } catch (Exception e) {
                // The next way of writing it.
            }
        }
        return 0;
    }

    /** The number the app gives an episode's notification (episode_notices.ts). */
    static int numberFor(String episode) {
        int hash = 0;
        for (int i = 0; i < episode.length();) {
            int point = episode.codePointAt(i);
            hash = hash * 31 + point;
            i += Character.charCount(point);
        }
        return Math.abs(hash);
    }

    private static void tell(Context context, String episode, String show, String title) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // As the app makes it, in case this is the first to need it.
            NotificationChannel channel = new NotificationChannel(CHANNEL, "New episodes", NotificationManager.IMPORTANCE_DEFAULT);
            channel.setDescription("Episodes that have come into your Inbox");
            context.getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
        Intent open = context.getPackageManager().getLaunchIntentForPackage(context.getPackageName());
        if (open == null) return;
        open.putExtra(EXTRA_EPISODE, episode);
        open.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int number = numberFor(episode);
        PendingIntent tap = PendingIntent.getActivity(context, number, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification notification = new NotificationCompat.Builder(context, CHANNEL)
            .setSmallIcon(R.drawable.ic_playback_notification)
            .setContentTitle(show.isEmpty() ? "New episode" : show)
            .setContentText(title)
            .setGroup(GROUP)
            .setContentIntent(tap)
            .setAutoCancel(true)
            .build();
        try {
            NotificationManagerCompat.from(context).notify(number, notification);
        } catch (SecurityException e) {
            Log.i(TAG, "Not allowed to notify");
        }
    }
}
