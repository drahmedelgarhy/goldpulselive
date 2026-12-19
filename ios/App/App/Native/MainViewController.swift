import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        if #available(iOS 14.0, *) {
            bridge?.registerPluginInstance(GPWidgetBridge())
        }
        bridge?.registerPluginInstance(GPBiometric())
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        let smokeFlag = Bundle.main.object(forInfoDictionaryKey: "GPSmokeTest") as? String
        if smokeFlag == "1" || ProcessInfo.processInfo.environment["GP_SMOKE_TEST"] == "1" {
            // If onboarding is showing on fresh simulator install, tap the primary CTA to exercise live Prices screen too
            DispatchQueue.main.asyncAfter(deadline: .now() + 4.0) { [weak self] in
                guard let webView = self?.webView else { return }
                let clickJs = """
                (function(){
                  var btns = document.querySelectorAll('button');
                  for (var i = 0; i < btns.length; i++) {
                    var t = (btns[i].innerText || '').trim();
                    if (t.indexOf('ابدأ متابعة الأسعار') !== -1 || t.indexOf('Start Tracking Live Prices') !== -1) {
                      btns[i].click();
                      return 'CLICKED_ONBOARDING';
                    }
                  }
                  return 'ALREADY_ON_HOME';
                })();
                """
                webView.evaluateJavaScript(clickJs) { res, _ in
                    NSLog("GP_SMOKE_STEP: \(res ?? "nil")")
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 18.0) { [weak self] in
                guard let webView = self?.webView else {
                    NSLog("GP_SMOKE: NO_WEBVIEW")
                    return
                }
                webView.evaluateJavaScript("document.body ? (document.body.innerText || '') : ''") { result, error in
                    if let error = error {
                        NSLog("GP_SMOKE: JS_EVAL_ERROR \(error.localizedDescription)")
                        return
                    }
                    let raw = (result as? String ?? "").replacingOccurrences(of: "\n", with: " | ")
                    let clipped = String(raw.prefix(1800))
                    NSLog("GP_SMOKE: \(clipped)")
                }
            }
        }
    }
}
