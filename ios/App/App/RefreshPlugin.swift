import Capacitor

/// The web app's side of looking for new episodes in the background
/// (`BackgroundRefresh`): it says how often to look and at what
/// (src/auto_refresh.ts).
///
/// Which episode's notification was tapped isn't heard here, as it is in the
/// Android app: the notifications plugin tells the web app of that, as for
/// the notifications the web app makes itself.
@objc(RefreshPlugin)
class RefreshPlugin: CAPPlugin, CAPBridgedPlugin {
    let identifier = "RefreshPlugin"
    let jsName = "Refresh"
    let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "configure", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "lookNow", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "told", returnType: CAPPluginReturnPromise),
    ]

    /// How often to look (minutes; 0 for never), and the shows to look at.
    @objc func configure(_ call: CAPPluginCall) {
        BackgroundRefresh.configure(call.dictionaryRepresentation as? [String: Any] ?? [:])
        call.resolve()
    }

    /// Looks once, now, whatever the schedule and with the app in view: for
    /// trying it out (from the web view's developer tools), since iOS won't
    /// run the scheduled look early.
    @objc func lookNow(_ call: CAPPluginCall) {
        Task {
            await BackgroundRefresh.look(whatever: true)
            call.resolve()
        }
    }

    /// The episodes told of in the background.
    @objc func told(_ call: CAPPluginCall) {
        call.resolve(["episodes": BackgroundRefresh.toldEpisodes()])
    }
}
