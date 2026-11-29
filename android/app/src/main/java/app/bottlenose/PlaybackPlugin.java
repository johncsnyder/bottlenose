package app.bottlenose;

import android.os.Handler;
import android.os.Looper;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Tells Android what the web app is playing (see src/media_session.ts), and
 * passes back what the user presses on the lock screen, the notification or
 * a headset. The work is done by {@link PlaybackService}.
 */
@CapacitorPlugin(name = "Playback")
public class PlaybackPlugin extends Plugin implements PlaybackService.Listener {

    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void load() {
        PlaybackService.listener = this;
    }

    /** What's in the player, and whether it's playing. */
    @PluginMethod
    public void update(PluginCall call) {
        PlaybackService.State state = new PlaybackService.State();
        state.id = call.getString("id", "");
        state.title = call.getString("title", "");
        state.show = call.getString("show", "");
        state.artwork = call.getString("artwork");
        state.playing = Boolean.TRUE.equals(call.getBoolean("playing", false));
        state.buffering = Boolean.TRUE.equals(call.getBoolean("buffering", false));
        state.hasNext = Boolean.TRUE.equals(call.getBoolean("hasNext", false));
        state.position = call.getDouble("position", 0.0);
        state.duration = call.getDouble("duration", 0.0);
        state.speed = call.getFloat("speed", 1f);
        main.post(() -> PlaybackService.show(getContext(), state));
        call.resolve();
    }

    /** Nothing is in the player. */
    @PluginMethod
    public void clear(PluginCall call) {
        main.post(PlaybackService::stop);
        call.resolve();
    }

    @Override
    public void onAction(String action, double position) {
        JSObject data = new JSObject();
        data.put("action", action);
        data.put("position", position);
        notifyListeners("action", data);
    }

    @Override
    protected void handleOnDestroy() {
        // The web view, and its audio, go with the activity.
        PlaybackService.listener = null;
        PlaybackService.stop();
    }
}
