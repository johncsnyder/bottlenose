package app.bottlenose;

import android.view.HapticFeedbackConstants;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * The phone's touch feedback, for the web app to give when it wants
 * (src/haptic.ts). It is the system's own (what a long press gives), so it
 * follows the phone's setting for touch feedback and needs no permission.
 */
@CapacitorPlugin(name = "Haptic")
public class HapticPlugin extends Plugin {

    /** Something has been taken hold of. */
    @PluginMethod(returnType = PluginMethod.RETURN_NONE)
    public void grab(PluginCall call) {
        getActivity().runOnUiThread(() -> getBridge().getWebView().performHapticFeedback(HapticFeedbackConstants.LONG_PRESS));
    }
}
