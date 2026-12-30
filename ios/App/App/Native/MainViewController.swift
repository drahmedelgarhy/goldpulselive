import UIKit
import Capacitor

class MainViewController: CAPBridgeViewController {
    override func viewDidLoad() {
        super.viewDidLoad()
        let obsidian = UIColor(red: 5.0/255.0, green: 6.0/255.0, blue: 8.0/255.0, alpha: 1.0)
        view.backgroundColor = obsidian
        webView?.backgroundColor = obsidian
        webView?.scrollView.backgroundColor = obsidian
        webView?.isOpaque = false
    }

    override open func capacitorDidLoad() {
        super.capacitorDidLoad()
        if #available(iOS 14.0, *) {
            bridge?.registerPluginInstance(GPWidgetBridge())
        }
        bridge?.registerPluginInstance(GPBiometric())
        bridge?.registerPluginInstance(GPAnalyticsPlugin())
        if #available(iOS 15.0, *) {
            bridge?.registerPluginInstance(GPStoreKitPlugin())
        }
        bridge?.registerPluginInstance(GPAdMobPlugin())
    }

    private func writeSmokeFile(_ text: String) {
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("gp_smoke.txt")
        try? text.write(to: url, atomically: true, encoding: .utf8)
    }

    private var smokeStarted = false
    private var smokeSteps: [String] = []

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        let smokeFlag = Bundle.main.object(forInfoDictionaryKey: "GPSmokeTest") as? String
        if (smokeFlag == "1" || ProcessInfo.processInfo.environment["GP_SMOKE_TEST"] == "1") && !smokeStarted {
            smokeStarted = true
            smokeSteps = []
            runSmokeClickAttempt(attempt: 1, maxAttempts: 14)
        }
    }

    private func runSmokeClickAttempt(attempt: Int, maxAttempts: Int) {
        let delay: TimeInterval = 2.5
        DispatchQueue.main.asyncAfter(deadline: .now() + delay) { [weak self] in
            guard let self = self else { return }
            guard let webView = self.webView else {
                self.smokeSteps.append("A\(attempt):NO_WEBVIEW")
                if attempt < maxAttempts {
                    self.runSmokeClickAttempt(attempt: attempt + 1, maxAttempts: maxAttempts)
                } else {
                    self.scheduleSmokeCapture(after: 25.0)
                }
                return
            }
            let clickJs = """
            (function(){
              var txt = document.body ? (document.body.innerText || '') : '';
              var btns = document.querySelectorAll('button');
              for (var i = 0; i < btns.length; i++) {
                var t = (btns[i].innerText || '').trim();
                if (t.indexOf('ابدأ متابعة الأسعار') !== -1 || t.indexOf('Start Tracking Live Prices') !== -1) {
                  btns[i].click();
                  return 'CLICKED_ONBOARDING';
                }
              }
              if (txt.indexOf('عيار 21') !== -1 || txt.indexOf('21K') !== -1) {
                return 'HAS_PRICES';
              }
              return 'NOT_READY_BTNS_' + btns.length;
            })();
            """
            webView.evaluateJavaScript(clickJs) { res, err in
                let label = err != nil ? "ERR:\(err!.localizedDescription)" : String(describing: res ?? "nil")
                self.smokeSteps.append("A\(attempt):\(label)")
                NSLog("GP_SMOKE_STEP: %@", self.smokeSteps.joined(separator: ","))
                if label == "CLICKED_ONBOARDING" || label == "HAS_PRICES" || attempt >= maxAttempts {
                    self.scheduleSmokeCapture(after: 25.0)
                } else {
                    self.runSmokeClickAttempt(attempt: attempt + 1, maxAttempts: maxAttempts)
                }
            }
        }
    }

    private func scheduleSmokeCapture(after seconds: TimeInterval) {
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds) { [weak self] in
            guard let self = self else { return }
            let prefix = "STEPS=\(self.smokeSteps.joined(separator: ",")) | "
            guard let webView = self.webView else {
                NSLog("GP_SMOKE: NO_WEBVIEW")
                self.writeSmokeFile(prefix + "NO_WEBVIEW")
                return
            }
            webView.evaluateJavaScript("document.body ? (document.body.innerText || '') : ''") { result, error in
                if let error = error {
                    let msg = prefix + "JS_EVAL_ERROR \(error.localizedDescription)"
                    NSLog("GP_SMOKE: %@", msg)
                    self.writeSmokeFile(msg)
                    return
                }
                let raw = (result as? String ?? "").replacingOccurrences(of: "\n", with: " | ")
                let clipped = prefix + String(raw.prefix(1800))
                NSLog("GP_SMOKE: %@", clipped)
                self.writeSmokeFile(clipped)
            }
        }
    }
}
