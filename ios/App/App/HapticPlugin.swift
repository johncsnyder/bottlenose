import Capacitor
import UIKit

/// The phone's touch feedback, for the web app to give when it wants
/// (src/haptic.ts): a web view can't give any itself. It is the system's
/// own, so it follows the phone's setting for system haptics.
@objc(HapticPlugin)
class HapticPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "HapticPlugin"
    let jsName = "Haptic"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "grab", returnType: CAPPluginReturnNone),
    ]

    /// Something has been taken hold of: a light tap, as for a thing picked up.
    @objc func grab(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        }
    }
}
