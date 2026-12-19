import Foundation
import LocalAuthentication
import Capacitor

@objc(GPBiometric)
public class GPBiometric: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPBiometric"
    public let jsName = "GPBiometric"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "isAvailable", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "authenticate", returnType: CAPPluginReturnPromise)
    ]

    @objc func isAvailable(_ call: CAPPluginCall) {
        let ctx = LAContext()
        var error: NSError?
        let canEval = ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error)
        if !canEval {
            call.resolve(["biometryType": "none"])
            return
        }
        switch ctx.biometryType {
        case .faceID:
            call.resolve(["biometryType": "faceID"])
        case .touchID:
            call.resolve(["biometryType": "touchID"])
        default:
            call.resolve(["biometryType": "none"])
        }
    }

    @objc func authenticate(_ call: CAPPluginCall) {
        let reason = call.getString("reason") ?? "Unlock Gold Portfolio"
        let ctx = LAContext()
        var error: NSError?
        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
            call.resolve(["ok": true])
            return
        }
        ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, _ in
            DispatchQueue.main.async {
                call.resolve(["ok": success])
            }
        }
    }
}
