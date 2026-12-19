import Foundation
import Capacitor
#if canImport(WidgetKit)
import WidgetKit
#endif

@objc(GPWidgetBridge)
public class GPWidgetBridge: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPWidgetBridge"
    public let jsName = "GPWidgetBridge"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setSelection", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setLastPrices", returnType: CAPPluginReturnPromise)
    ]

    private let suiteName = "group.com.goldpulselive.live"

    @objc func setSelection(_ call: CAPPluginCall) {
        let country = call.getString("country") ?? "egypt"
        let karat = call.getString("karat") ?? "21"
        let lang = call.getString("lang") ?? "ar"

        if let defaults = UserDefaults(suiteName: suiteName) {
            defaults.set(country, forKey: "selectedCountry")
            defaults.set(karat, forKey: "selectedKarat")
            defaults.set(lang, forKey: "selectedLang")
            defaults.synchronize()
        }
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        #endif
        call.resolve(["ok": true])
    }

    @objc func setLastPrices(_ call: CAPPluginCall) {
        let json = call.getString("json") ?? "{}"
        if let defaults = UserDefaults(suiteName: suiteName) {
            defaults.set(json, forKey: "lastPricesJson")
            defaults.set(Date().timeIntervalSince1970, forKey: "lastPricesUpdatedAt")
            defaults.synchronize()
        }
        #if canImport(WidgetKit)
        if #available(iOS 14.0, *) {
            WidgetCenter.shared.reloadAllTimelines()
        }
        #endif
        call.resolve(["ok": true])
    }
}
