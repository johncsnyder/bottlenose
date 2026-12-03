package app.bottlenose;

import android.content.Intent;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

/**
 * The web app's side of looking for new episodes in the background
 * ({@link RefreshWorker}): it says how often to look and at what
 * (src/auto_refresh.ts), and hears which episode's notification was tapped.
 */
@CapacitorPlugin(name = "Refresh")
public class RefreshPlugin extends Plugin {

    /** The app is on screen: the worker leaves refreshing to it. */
    static volatile boolean appShowing = false;

    @Override
    public void load() {
        opened(getActivity().getIntent());
    }

    /** How often to look (minutes; 0 for never), and the shows to look at. */
    @PluginMethod
    public void configure(PluginCall call) {
        RefreshWorker.prefs(getContext()).edit().putString(RefreshWorker.CONFIG, call.getData().toString()).apply();
        RefreshWorker.schedule(getContext());
        call.resolve();
    }

    /**
     * Looks once, now, whatever the schedule: for trying it out (from the
     * web view's developer tools), since Android won't run the scheduled
     * look early. The app has to be out of view, as for any look.
     */
    @PluginMethod
    public void lookNow(PluginCall call) {
        WorkManager.getInstance(getContext()).enqueue(new OneTimeWorkRequest.Builder(RefreshWorker.class).build());
        call.resolve();
    }

    /** The episodes told of in the background. */
    @PluginMethod
    public void told(PluginCall call) {
        JSObject result = new JSObject();
        try {
            result.put("episodes", new JSArray(RefreshWorker.prefs(getContext()).getString(RefreshWorker.TOLD, "[]")));
        } catch (Exception e) {
            result.put("episodes", new JSArray());
        }
        call.resolve(result);
    }

    @Override
    protected void handleOnResume() {
        appShowing = true;
    }

    @Override
    protected void handleOnPause() {
        appShowing = false;
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        opened(intent);
    }

    /** Passes on the episode whose notification opened the app, if one did. */
    private void opened(Intent intent) {
        String episode = intent == null ? null : intent.getStringExtra(RefreshWorker.EXTRA_EPISODE);
        if (episode == null) return;
        // Once: the activity keeps its intent, and may be made again with it.
        intent.removeExtra(RefreshWorker.EXTRA_EPISODE);
        JSObject data = new JSObject();
        data.put("episodeId", episode);
        // Kept until the web app is listening: this may be what started it.
        notifyListeners("open", data, true);
    }
}
