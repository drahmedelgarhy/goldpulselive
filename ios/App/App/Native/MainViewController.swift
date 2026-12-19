import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override var preferredStatusBarStyle: UIStatusBarStyle {
        return .lightContent
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 11.0/255.0, green: 14.0/255.0, blue: 20.0/255.0, alpha: 1.0)
        webView?.backgroundColor = view.backgroundColor
        webView?.isOpaque = false
    }

    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        if #available(iOS 14.0, *) {
            bridge?.registerPluginInstance(GPWidgetBridge())
        }
        bridge?.registerPluginInstance(GPBiometric())
    }

    private func writeSmokeFile(_ text: String) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("gp_smoke.txt")
        try? text.write(to: url, atomically: true, encoding: .utf8)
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
                    NSLog("GP_SMOKE_STEP: %@", String(describing: res ?? "nil"))
                }
            }
            DispatchQueue.main.asyncAfter(deadline: .now() + 18.0) { [weak self] in
                guard let webView = self?.webView else {
                    NSLog("GP_SMOKE: NO_WEBVIEW")
                    self?.writeSmokeFile("NO_WEBVIEW")
                    return
                }
                webView.evaluateJavaScript("document.body ? (document.body.innerText || '') : ''") { result, error in
                    if let error = error {
                        let msg = "JS_EVAL_ERROR \(error.localizedDescription)"
                        NSLog("GP_SMOKE: %@", msg)
                        self?.writeSmokeFile(msg)
                        return
                    }
                    let raw = (result as? String ?? "").replacingOccurrences(of: "\n", with: " | ")
                    let clipped = String(raw.prefix(1800))
                    NSLog("GP_SMOKE: %@", clipped)
                    self?.writeSmokeFile(clipped)
                }
            }
        }
    }
}
