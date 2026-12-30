import Foundation
import Capacitor
#if canImport(FirebaseAnalytics)
import FirebaseAnalytics
#endif

@objc(GPAnalyticsPlugin)
public class GPAnalyticsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPAnalyticsPlugin"
    public let jsName = "GPAnalytics"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "logScreen", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "logEvent", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setUserId", returnType: CAPPluginReturnPromise)
    ]

    @objc func logScreen(_ call: CAPPluginCall) {
        let screenName = call.getString("screenName") ?? "home"
        let screenClass = call.getString("screenClass") ?? "IosShell"
        #if canImport(FirebaseAnalytics)
        Analytics.logEvent(AnalyticsEventScreenView, parameters: [
            AnalyticsParameterScreenName: screenName,
            AnalyticsParameterScreenClass: screenClass
        ])
        #endif
        call.resolve(["ok": true])
    }

    @objc func logEvent(_ call: CAPPluginCall) {
        let name = call.getString("name") ?? "app_interaction"
        let rawParams = call.getObject("params") ?? [:]
        #if canImport(FirebaseAnalytics)
        var cleanParams: [String: Any] = [:]
        for (k, v) in rawParams {
            if let s = v as? String {
                cleanParams[k] = String(s.prefix(100))
            } else if let n = v as? NSNumber {
                cleanParams[k] = n
            }
        }
        Analytics.logEvent(name, parameters: cleanParams)
        #endif
        call.resolve(["ok": true])
    }

    @objc func setUserId(_ call: CAPPluginCall) {
        let uid = call.getString("userId")
        #if canImport(FirebaseAnalytics)
        Analytics.setUserID((uid?.isEmpty == false) ? uid : nil)
        #endif
        call.resolve(["ok": true])
    }
}
