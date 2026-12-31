import UIKit
import WebKit
import Capacitor
import AppTrackingTransparency
import AdSupport
#if canImport(GoogleMobileAds)
import GoogleMobileAds
#endif
#if canImport(YandexMobileAds)
import YandexMobileAds
#endif

@objc(GPAdMobPlugin)
public class GPAdMobPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPAdMobPlugin"
    public let jsName = "GPAdMob"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "notifyOnboardingReady", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "configureRuntime", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAdFree", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifyTabChanged", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preloadInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showInterstitialIfReady", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "updateStickyBanner", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "hideStickyBanner", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preloadRewarded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showRewarded", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "preloadRewardedInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "showRewardedInterstitial", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncNativeSlots", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearNativeSlots", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "getDiagnostics", returnType: CAPPluginReturnPromise)
    ]

    // Official Production iOS AdMob Units for Gold Pulse Live (ca-app-pub-6585513721433011~7246182469, App ID 6845749095)
    private var appOpenUnitId = "ca-app-pub-6585513721433011/1087968223"
    private var interstitialUnitId = "ca-app-pub-6585513721433011/4014202820"
    private var bannerUnitId = ""
    private var rewardedUnitId = "ca-app-pub-6585513721433011/3277805844"
    private var rewardedInterstitialUnitId = "ca-app-pub-6585513721433011/2199005384"
    private var nativeUnitIds = [
        "ca-app-pub-6585513721433011/5464472133",
        "ca-app-pub-6585513721433011/9074957819",
        "ca-app-pub-6585513721433011/2838308795"
    ]

    // Optional Yandex iOS Hybrid No-Fill Fallback Units (isolated strictly to com.goldpulselive.live)
    private var yandexAppOpenUnitId = ""
    private var yandexInterstitialUnitId = ""
    private var yandexBannerUnitId = ""
    private var yandexRewardedUnitId = ""

    private static let forbiddenSiblingSubstrings: [String] = [
        "7012547085", "4256792741", "8196037759", "9820110619",
        "1030420643", "9448449216", "7621322680", "800486893",
        "1630463071663285", "6b2bd1a594ad7c1e99d40369", "20572516"
    ]

    private static let reviewSafeDefaultsKey = "gp_ios_review_safe_mode"
    private static let stickyBannerSafetyGapPts: CGFloat = 24.0

    private var isSmokeTestMode: Bool {
        let plistVal = Bundle.main.object(forInfoDictionaryKey: "GPSmokeTest") as? String
        return plistVal == "1" || ProcessInfo.processInfo.environment["GP_SMOKE_TEST"] == "1"
    }

    private var isAdFree: Bool = false
    private var admobEnabled: Bool = true
    private var yandexEnabled: Bool = true
    private var orchestratorMode: String = "admob_then_yandex"
    private var iosReviewSafeMode: Bool = true
    private var nonPersonalizedOnly: Bool = false

    private var sdkStarted = false
    private var yandexSdkStarted = false
    private var onboardingReady = false
    private var coldLaunchDate = Date()
    private var coldAppOpenConsumed = false
    private var backgroundEnteredAt: Date?
    private var isAppActive = true
    private var isShowingFullscreenAd = false

    private var lastFullscreenShownAt: Date?
    private var lastRewardedCompletedAt: Date?
    private var appOpenCooldownSec: TimeInterval = 240.0
    private var interstitialCooldownSec: TimeInterval = 60.0
    private var interstitialMaxPerSession: Int = 8
    private var interstitialShownCount: Int = 0
    private let minBackgroundForWarmAppOpenSec: TimeInterval = 30.0
    private let rewardedGraceSec: TimeInterval = 90.0

    // Clipped Native Overlay container + Sticky Bottom Banner container
    private var overlayContainer: PassthroughOverlayView?
    private var stickyBannerContainer: UIView?
    private var stickyBannerWanted: Bool = false
    private var stickyBannerBottomOffsetPts: CGFloat = 62.0
    private var stickyBannerHeightPts: CGFloat = 0.0
    private var stickyBannerWidthPts: CGFloat = 0.0

    private var scrollObservation: NSKeyValueObservation?
    private var topClipPts: CGFloat = 54
    private var bottomClipPts: CGFloat = 76
    private var isDarkTheme: Bool = true
    private var isRtlLayout: Bool = true

    #if canImport(GoogleMobileAds)
    private var appOpenAd: GoogleMobileAds.AppOpenAd?
    private var isLoadingAppOpen = false
    private var interstitialAd: GoogleMobileAds.InterstitialAd?
    private var isLoadingInterstitial = false
    private var rewardedAd: GoogleMobileAds.RewardedAd?
    private var isLoadingRewarded = false
    private var rewardedInterstitialAd: GoogleMobileAds.RewardedInterstitialAd?
    private var isLoadingRewardedInterstitial = false
    private var bannerView: GoogleMobileAds.BannerView?
    private var isLoadingBanner = false
    private var fullscreenDelegateProxy: FullscreenDelegateProxy?
    private var bannerDelegateProxy: BannerDelegateProxy?
    private var slotHolders: [String: NativeSlotHolder] = [:]
    #endif

    #if canImport(YandexMobileAds)
    private var yandexAppOpenLoader: YandexMobileAds.AppOpenAdLoader?
    private var yandexAppOpenAd: YandexMobileAds.AppOpenAd?
    private var yandexInterstitialLoader: YandexMobileAds.InterstitialAdLoader?
    private var yandexInterstitialAd: YandexMobileAds.InterstitialAd?
    private var yandexRewardedLoader: YandexMobileAds.RewardedAdLoader?
    private var yandexRewardedAd: YandexMobileAds.RewardedAd?
    private var yandexBannerView: YandexMobileAds.BannerAdView?
    private var yandexDelegateProxy: YandexDelegateProxy?
    #endif

    override public func load() {
        super.load()
        if isSmokeTestMode { return }

        isAdFree = UserDefaults.standard.bool(forKey: "gp_ios_ad_free_active")
        if UserDefaults.standard.object(forKey: Self.reviewSafeDefaultsKey) != nil {
            iosReviewSafeMode = UserDefaults.standard.bool(forKey: Self.reviewSafeDefaultsKey)
        } else {
            iosReviewSafeMode = true
        }

        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAdFreeNotification(_:)),
            name: Notification.Name("GPAdFreeStatusChanged"),
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleDidEnterBackground),
            name: UIApplication.didEnterBackgroundNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleDidBecomeActive),
            name: UIApplication.didBecomeActiveNotification,
            object: nil
        )

        #if canImport(GoogleMobileAds)
        fullscreenDelegateProxy = FullscreenDelegateProxy(owner: self)
        bannerDelegateProxy = BannerDelegateProxy(owner: self)
        #endif
        #if canImport(YandexMobileAds)
        Task { @MainActor [weak self] in
            guard let self = self else { return }
            self.yandexDelegateProxy = YandexDelegateProxy(owner: self)
        }
        #endif
    }

    deinit {
        scrollObservation?.invalidate()
        NotificationCenter.default.removeObserver(self)
    }

    private static func isValidAdMobUnit(_ raw: String?) -> Bool {
        guard let clean = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !clean.isEmpty else {
            return false
        }
        for sub in forbiddenSiblingSubstrings where clean.contains(sub) {
            return false
        }
        return clean.range(of: #"^ca-app-pub-\d{16}/\d{10}$"#, options: .regularExpression) != nil
    }

    private static func isValidYandexUnit(_ raw: String?) -> Bool {
        guard let clean = raw?.trimmingCharacters(in: .whitespacesAndNewlines), !clean.isEmpty else {
            return false
        }
        for sub in forbiddenSiblingSubstrings where clean.contains(sub) {
            return false
        }
        return clean.range(of: #"^R-M-\d+-\d+$"#, options: .regularExpression) != nil
    }

    private var effectiveInterstitialCooldownSec: TimeInterval {
        return iosReviewSafeMode ? max(120.0, interstitialCooldownSec) : max(30.0, interstitialCooldownSec)
    }

    private var effectiveInterstitialMaxPerSession: Int {
        return iosReviewSafeMode ? min(3, max(1, interstitialMaxPerSession)) : max(1, interstitialMaxPerSession)
    }

    private var allowYandexFallback: Bool {
        return yandexEnabled && (orchestratorMode == "admob_then_yandex" || orchestratorMode == "yandex")
    }

    private var allowPrimaryAdMob: Bool {
        return admobEnabled && orchestratorMode != "yandex"
    }

    @objc private func handleAdFreeNotification(_ note: Notification) {
        let next = UserDefaults.standard.bool(forKey: "gp_ios_ad_free_active")
        applyAdFreeState(next)
    }

    private func applyAdFreeState(_ adFree: Bool) {
        isAdFree = adFree
        UserDefaults.standard.set(adFree, forKey: "gp_ios_ad_free_active")
        if adFree {
            DispatchQueue.main.async { [weak self] in
                self?.destroyAllAds()
            }
        } else if onboardingReady {
            requestAttAndStartSdkIfNeeded()
        }
    }

    private func destroyAllAds() {
        #if canImport(GoogleMobileAds)
        appOpenAd = nil
        interstitialAd = nil
        rewardedAd = nil
        rewardedInterstitialAd = nil
        bannerView?.removeFromSuperview()
        bannerView = nil
        for (_, holder) in slotHolders {
            holder.adView?.removeFromSuperview()
        }
        slotHolders.removeAll()
        #endif
        #if canImport(YandexMobileAds)
        yandexAppOpenAd = nil
        yandexInterstitialAd = nil
        yandexRewardedAd = nil
        yandexBannerView?.removeFromSuperview()
        yandexBannerView = nil
        #endif
        stickyBannerHeightPts = 0
        stickyBannerContainer?.isHidden = true
        overlayContainer?.isHidden = true
        notifyStickyBannerHeight(visible: false, heightPts: 0)
    }

    @objc private func handleDidEnterBackground() {
        isAppActive = false
        if !isShowingFullscreenAd {
            backgroundEnteredAt = Date()
        }
    }

    @objc private func handleDidBecomeActive() {
        isAppActive = true
        guard !isSmokeTestMode, !isAdFree, onboardingReady else { return }
        if let bgDate = backgroundEnteredAt {
            let bgSeconds = Date().timeIntervalSince(bgDate)
            backgroundEnteredAt = nil
            if bgSeconds >= minBackgroundForWarmAppOpenSec && !iosReviewSafeMode {
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) { [weak self] in
                    self?.tryPresentAppOpenAd(isColdStart: false)
                }
            }
        }
    }

    private func requestAttAndStartSdkIfNeeded() {
        guard !isSmokeTestMode, !isAdFree else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.9) { [weak self] in
            guard let self = self, !self.isAdFree else { return }
            if #available(iOS 14.5, *) {
                let status = ATTrackingManager.trackingAuthorizationStatus
                if status == .notDetermined && UIApplication.shared.applicationState == .active {
                    ATTrackingManager.requestTrackingAuthorization { [weak self] authStatus in
                        DispatchQueue.main.async {
                            self?.nonPersonalizedOnly = (authStatus != .authorized)
                            self?.startAdSdksIfNeeded()
                        }
                    }
                    return
                }
                self.nonPersonalizedOnly = (status != .authorized)
            }
            self.startAdSdksIfNeeded()
        }
    }

    private func startAdSdksIfNeeded() {
        guard !isSmokeTestMode, !isAdFree else { return }

        #if canImport(YandexMobileAds)
        if allowYandexFallback && !yandexSdkStarted {
            yandexSdkStarted = true
            YandexMobileAds.YandexAds.setLocationTracking(false)
            YandexMobileAds.YandexAds.setAgeRestricted(false)
            YandexMobileAds.YandexAds.setUserConsent(!nonPersonalizedOnly)
            YandexMobileAds.YandexAds.initializeSDK { [weak self] in
                DispatchQueue.main.async {
                    guard let self = self, !self.isAdFree else { return }
                    if !self.iosReviewSafeMode && Self.isValidYandexUnit(self.yandexAppOpenUnitId) {
                        self.preloadYandexAppOpen()
                    }
                }
            }
        }
        #endif

        #if canImport(GoogleMobileAds)
        if sdkStarted {
            onPrimarySdkReady()
            return
        }
        sdkStarted = true
        GoogleMobileAds.MobileAds.shared.start { [weak self] _ in
            DispatchQueue.main.async {
                self?.onPrimarySdkReady()
            }
        }
        #endif
    }

    private func onPrimarySdkReady() {
        guard !isAdFree else { return }
        // 0ms Cold-Start App Open ONLY when iosReviewSafeMode == false!
        // Interstitial waits for 22s Engaged Preload from JS to maximize Show Rate.
        if !iosReviewSafeMode {
            preloadAppOpenAd(autoPresentColdStart: true)
        }
        reloadPendingNativeSlots()
        if stickyBannerWanted {
            loadStickyBannerIfNeeded()
        }
    }

    #if canImport(GoogleMobileAds)
    private func buildAdMobRequest() -> GoogleMobileAds.Request {
        let req = GoogleMobileAds.Request()
        if nonPersonalizedOnly {
            let extras = GoogleMobileAds.Extras()
            extras.additionalParameters = ["npa": "1"]
            req.register(extras)
        }
        return req
    }
    #endif

    // MARK: - 1. App Open Ad (Cold-Start gated by iosReviewSafeMode + Warm-Resume >= 30s)

    private func preloadAppOpenAd(autoPresentColdStart: Bool) {
        guard !isAdFree, !iosReviewSafeMode else { return }
        #if canImport(GoogleMobileAds)
        if allowPrimaryAdMob && Self.isValidAdMobUnit(appOpenUnitId) {
            guard sdkStarted, appOpenAd == nil, !isLoadingAppOpen else {
                if autoPresentColdStart && appOpenAd != nil && !coldAppOpenConsumed {
                    tryPresentAppOpenAd(isColdStart: true)
                }
                return
            }
            isLoadingAppOpen = true
            GoogleMobileAds.AppOpenAd.load(with: appOpenUnitId, request: buildAdMobRequest()) { [weak self] ad, error in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.isLoadingAppOpen = false
                    if let ad = ad, error == nil, !self.isAdFree, !self.iosReviewSafeMode {
                        ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                        self.appOpenAd = ad
                        if autoPresentColdStart && !self.coldAppOpenConsumed && Date().timeIntervalSince(self.coldLaunchDate) <= 10.0 {
                            self.tryPresentAppOpenAd(isColdStart: true)
                        }
                    } else if self.allowYandexFallback {
                        self.preloadYandexAppOpen(autoPresentColdStart: autoPresentColdStart)
                    }
                }
            }
            return
        }
        #endif
        if allowYandexFallback {
            preloadYandexAppOpen(autoPresentColdStart: autoPresentColdStart)
        }
    }

    private func preloadYandexAppOpen(autoPresentColdStart: Bool = false) {
        #if canImport(YandexMobileAds)
        guard !isAdFree, !iosReviewSafeMode, allowYandexFallback, Self.isValidYandexUnit(yandexAppOpenUnitId) else {
            return
        }
        if yandexAppOpenAd != nil {
            if autoPresentColdStart && !coldAppOpenConsumed {
                tryPresentAppOpenAd(isColdStart: true)
            }
            return
        }
        let loader = yandexAppOpenLoader ?? YandexMobileAds.AppOpenAdLoader()
        yandexAppOpenLoader = loader
        let req = YandexMobileAds.AdRequest(adUnitID: yandexAppOpenUnitId)
        loader.loadAd(with: req) { [weak self] ad, error in
            guard let self = self, let ad = ad, error == nil, !self.isAdFree, !self.iosReviewSafeMode else { return }
            ad.delegate = self.yandexDelegateProxy
            self.yandexAppOpenAd = ad
            if autoPresentColdStart && !self.coldAppOpenConsumed && Date().timeIntervalSince(self.coldLaunchDate) <= 10.0 {
                self.tryPresentAppOpenAd(isColdStart: true)
            }
        }
        #endif
    }

    private func tryPresentAppOpenAd(isColdStart: Bool) {
        guard !isAdFree, !iosReviewSafeMode, isAppActive, !isShowingFullscreenAd else { return }
        if !isColdStart, let last = lastFullscreenShownAt, Date().timeIntervalSince(last) < appOpenCooldownSec {
            return
        }
        guard let rootVC = topRootViewController() else { return }

        #if canImport(GoogleMobileAds)
        if let ad = appOpenAd {
            if isColdStart { coldAppOpenConsumed = true }
            lastFullscreenShownAt = Date()
            isShowingFullscreenAd = true
            appOpenAd = nil
            ad.present(from: rootVC)
            return
        }
        #endif

        #if canImport(YandexMobileAds)
        if allowYandexFallback, let yAd = yandexAppOpenAd {
            if isColdStart { coldAppOpenConsumed = true }
            lastFullscreenShownAt = Date()
            isShowingFullscreenAd = true
            yandexAppOpenAd = nil
            Task { @MainActor in
                yAd.show(from: rootVC)
            }
            return
        }
        #endif

        preloadAppOpenAd(autoPresentColdStart: false)
    }

    // MARK: - 2. Natural-Navigation Interstitial (NO 35s Timer! 22s Engaged Preload + 60s/120s Cooldown)

    private func preloadInterstitialInternal() {
        guard !isAdFree, interstitialShownCount < effectiveInterstitialMaxPerSession else { return }
        #if canImport(GoogleMobileAds)
        if allowPrimaryAdMob && Self.isValidAdMobUnit(interstitialUnitId) {
            guard sdkStarted, interstitialAd == nil, !isLoadingInterstitial else { return }
            isLoadingInterstitial = true
            GoogleMobileAds.InterstitialAd.load(with: interstitialUnitId, request: buildAdMobRequest()) { [weak self] ad, error in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.isLoadingInterstitial = false
                    if let ad = ad, error == nil, !self.isAdFree {
                        ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                        self.interstitialAd = ad
                    } else if self.allowYandexFallback {
                        self.preloadYandexInterstitial()
                    }
                }
            }
            return
        }
        #endif
        if allowYandexFallback {
            preloadYandexInterstitial()
        }
    }

    private func preloadYandexInterstitial() {
        #if canImport(YandexMobileAds)
        guard !isAdFree, allowYandexFallback, Self.isValidYandexUnit(yandexInterstitialUnitId), yandexInterstitialAd == nil else {
            return
        }
        let loader = yandexInterstitialLoader ?? YandexMobileAds.InterstitialAdLoader()
        yandexInterstitialLoader = loader
        let req = YandexMobileAds.AdRequest(adUnitID: yandexInterstitialUnitId)
        loader.loadAd(with: req) { [weak self] ad, error in
            guard let self = self, let ad = ad, error == nil, !self.isAdFree else { return }
            ad.delegate = self.yandexDelegateProxy
            self.yandexInterstitialAd = ad
        }
        #endif
    }

    private func tryPresentNaturalInterstitial() -> (shown: Bool, reason: String) {
        guard !isSmokeTestMode, !isAdFree, isAppActive, !isShowingFullscreenAd else {
            return (false, "blocked_state")
        }
        guard interstitialShownCount < effectiveInterstitialMaxPerSession else {
            return (false, "session_cap_reached")
        }
        if let rwdDate = lastRewardedCompletedAt, Date().timeIntervalSince(rwdDate) < rewardedGraceSec {
            return (false, "rewarded_grace_active")
        }
        if let last = lastFullscreenShownAt, Date().timeIntervalSince(last) < effectiveInterstitialCooldownSec {
            return (false, "cooldown")
        }
        guard let rootVC = topRootViewController() else {
            return (false, "no_root_vc")
        }

        #if canImport(GoogleMobileAds)
        if let ad = interstitialAd {
            lastFullscreenShownAt = Date()
            interstitialShownCount += 1
            isShowingFullscreenAd = true
            interstitialAd = nil
            ad.present(from: rootVC)
            return (true, "shown_admob")
        }
        #endif

        #if canImport(YandexMobileAds)
        if allowYandexFallback, let yAd = yandexInterstitialAd {
            lastFullscreenShownAt = Date()
            interstitialShownCount += 1
            isShowingFullscreenAd = true
            yandexInterstitialAd = nil
            Task { @MainActor in
                yAd.show(from: rootVC)
            }
            return (true, "shown_yandex")
        }
        #endif

        preloadInterstitialInternal()
        return (false, "not_ready")
    }

    // MARK: - 3. Sticky Bottom Adaptive Banner (Liftoff Excluded in AdMob Mediation Group)

    private func ensureStickyBannerContainer() -> UIView? {
        guard let hostView = bridge?.viewController?.view else { return nil }
        if let existing = stickyBannerContainer {
            return existing
        }
        let container = UIView(frame: .zero)
        container.backgroundColor = .clear
        container.clipsToBounds = true
        container.isHidden = true
        hostView.addSubview(container)
        stickyBannerContainer = container
        return container
    }

    private func layoutStickyBannerContainer() {
        guard let hostView = bridge?.viewController?.view,
              let container = stickyBannerContainer else { return }
        if isAdFree || !stickyBannerWanted || stickyBannerHeightPts <= 0 {
            container.isHidden = true
            updateOverlayClipFrame()
            return
        }
        let safeBottom = hostView.safeAreaInsets.bottom
        let width = hostView.bounds.width
        let y = max(0, hostView.bounds.height - safeBottom - stickyBannerBottomOffsetPts - stickyBannerHeightPts)
        container.frame = CGRect(x: 0, y: y, width: width, height: stickyBannerHeightPts)
        container.isHidden = false
        updateOverlayClipFrame()
        repositionNativeSlotViews()
    }

    private func loadStickyBannerIfNeeded() {
        guard !isSmokeTestMode, !isAdFree, stickyBannerWanted,
              let hostView = bridge?.viewController?.view,
              let rootVC = bridge?.viewController else { return }
        let width = max(320.0, hostView.bounds.width)

        #if canImport(GoogleMobileAds)
        if allowPrimaryAdMob && Self.isValidAdMobUnit(bannerUnitId) {
            guard sdkStarted, !isLoadingBanner else { return }
            if bannerView != nil && abs(stickyBannerWidthPts - width) < 16.0 {
                layoutStickyBannerContainer()
                return
            }
            isLoadingBanner = true
            stickyBannerWidthPts = width
            bannerView?.removeFromSuperview()

            let adaptiveSize = GoogleMobileAds.largeAnchoredAdaptiveBanner(width: width)
            let bv = GoogleMobileAds.BannerView(adSize: adaptiveSize)
            bv.adUnitID = bannerUnitId
            bv.rootViewController = rootVC
            bv.delegate = bannerDelegateProxy
            bv.translatesAutoresizingMaskIntoConstraints = false

            if let container = ensureStickyBannerContainer() {
                container.subviews.forEach { $0.removeFromSuperview() }
                container.addSubview(bv)
                NSLayoutConstraint.activate([
                    bv.centerXAnchor.constraint(equalTo: container.centerXAnchor),
                    bv.bottomAnchor.constraint(equalTo: container.bottomAnchor)
                ])
            }
            bannerView = bv
            bv.load(buildAdMobRequest())
            return
        }
        #endif

        loadYandexStickyBannerFallback(width: width)
    }

    fileprivate func loadYandexStickyBannerFallback(width: CGFloat) {
        #if canImport(YandexMobileAds)
        guard !isAdFree, stickyBannerWanted, allowYandexFallback, Self.isValidYandexUnit(yandexBannerUnitId) else {
            stickyBannerHeightPts = 0
            layoutStickyBannerContainer()
            notifyStickyBannerHeight(visible: false, heightPts: 0)
            return
        }
        let unitId = yandexBannerUnitId
        Task { @MainActor [weak self] in
            guard let self = self, !self.isAdFree, self.stickyBannerWanted else { return }
            self.yandexBannerView?.removeFromSuperview()
            let size = YandexMobileAds.BannerAdSize.sticky(containerWidth: width)
            let ybv = YandexMobileAds.BannerAdView(adSize: size)
            ybv.delegate = self.yandexDelegateProxy
            ybv.translatesAutoresizingMaskIntoConstraints = false
            if let container = self.ensureStickyBannerContainer() {
                container.subviews.forEach { $0.removeFromSuperview() }
                container.addSubview(ybv)
                NSLayoutConstraint.activate([
                    ybv.centerXAnchor.constraint(equalTo: container.centerXAnchor),
                    ybv.bottomAnchor.constraint(equalTo: container.bottomAnchor)
                ])
            }
            self.yandexBannerView = ybv
            ybv.loadAd(with: YandexMobileAds.AdRequest(adUnitID: unitId))
        }
        #else
        stickyBannerHeightPts = 0
        layoutStickyBannerContainer()
        notifyStickyBannerHeight(visible: false, heightPts: 0)
        #endif
    }

    fileprivate func onPrimaryBannerLoaded(heightPts: CGFloat) {
        #if canImport(GoogleMobileAds)
        isLoadingBanner = false
        #endif
        stickyBannerHeightPts = max(50.0, heightPts)
        layoutStickyBannerContainer()
        notifyStickyBannerHeight(visible: true, heightPts: stickyBannerHeightPts)
    }

    fileprivate func onPrimaryBannerFailed() {
        #if canImport(GoogleMobileAds)
        isLoadingBanner = false
        #endif
        let width = max(320.0, bridge?.viewController?.view.bounds.width ?? 360.0)
        if allowYandexFallback && Self.isValidYandexUnit(yandexBannerUnitId) {
            loadYandexStickyBannerFallback(width: width)
        } else {
            onYandexBannerFailed()
        }
    }

    fileprivate func onYandexBannerFailed() {
        stickyBannerHeightPts = 0
        layoutStickyBannerContainer()
        notifyStickyBannerHeight(visible: false, heightPts: 0)
    }

    private func notifyStickyBannerHeight(visible: Bool, heightPts: CGFloat) {
        notifyListeners("iosStickyBannerState", data: [
            "visible": visible,
            "height": Double(heightPts)
        ])
    }

    // MARK: - 4. Rewarded Video (0ms Manual CTA + SSV + Yandex Fallback)

    private func preloadRewardedInternal(completion: (() -> Void)? = nil) {
        guard !isAdFree else {
            completion?()
            return
        }
        #if canImport(GoogleMobileAds)
        if allowPrimaryAdMob && Self.isValidAdMobUnit(rewardedUnitId) {
            if rewardedAd != nil {
                completion?()
                return
            }
            guard sdkStarted, !isLoadingRewarded else {
                completion?()
                return
            }
            isLoadingRewarded = true
            GoogleMobileAds.RewardedAd.load(with: rewardedUnitId, request: buildAdMobRequest()) { [weak self] ad, error in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.isLoadingRewarded = false
                    if let ad = ad, error == nil, !self.isAdFree {
                        ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                        self.rewardedAd = ad
                        completion?()
                    } else if self.allowYandexFallback && Self.isValidYandexUnit(self.yandexRewardedUnitId) {
                        self.preloadYandexRewarded(completion: completion)
                    } else {
                        completion?()
                    }
                }
            }
            return
        }
        #endif
        if allowYandexFallback && Self.isValidYandexUnit(yandexRewardedUnitId) {
            preloadYandexRewarded(completion: completion)
        } else {
            completion?()
        }
    }

    private func preloadYandexRewarded(completion: (() -> Void)? = nil) {
        #if canImport(YandexMobileAds)
        guard !isAdFree, allowYandexFallback, Self.isValidYandexUnit(yandexRewardedUnitId) else {
            completion?()
            return
        }
        if yandexRewardedAd != nil {
            completion?()
            return
        }
        let loader = yandexRewardedLoader ?? YandexMobileAds.RewardedAdLoader()
        yandexRewardedLoader = loader
        loader.loadAd(with: YandexMobileAds.AdRequest(adUnitID: yandexRewardedUnitId)) { [weak self] ad, error in
            if let self = self, let ad = ad, error == nil, !self.isAdFree {
                ad.delegate = self.yandexDelegateProxy
                self.yandexRewardedAd = ad
            }
            completion?()
        }
        #else
        completion?()
        #endif
    }

    fileprivate var pendingRewardedCall: CAPPluginCall?
    fileprivate var pendingRewardEarned: Bool = false
    fileprivate var pendingRewardAmount: Int = 0
    fileprivate var pendingRewardType: String = ""

    fileprivate func onFullscreenAdDismissed() {
        isShowingFullscreenAd = false
        lastFullscreenShownAt = Date()
        if let call = pendingRewardedCall {
            pendingRewardedCall = nil
            if pendingRewardEarned {
                lastRewardedCompletedAt = Date()
            }
            call.resolve([
                "shown": true,
                "completed": pendingRewardEarned,
                "rewardAmount": pendingRewardAmount,
                "rewardType": pendingRewardType
            ])
            pendingRewardEarned = false
        }
        if !iosReviewSafeMode {
            DispatchQueue.main.asyncAfter(deadline: .now() + 20.0) { [weak self] in
                self?.preloadAppOpenAd(autoPresentColdStart: false)
            }
        }
        let preloadLead = max(15.0, effectiveInterstitialCooldownSec - 20.0)
        DispatchQueue.main.asyncAfter(deadline: .now() + preloadLead) { [weak self] in
            self?.preloadInterstitialInternal()
        }
    }

    private func topRootViewController() -> UIViewController? {
        if let vc = bridge?.viewController, vc.presentedViewController == nil {
            return vc
        }
        return bridge?.viewController?.presentedViewController ?? bridge?.viewController
    }

    // MARK: - 5. Multi-Slot Clipped In-Content Native Ads (IVT Protection + >= 24pt Sticky Banner Gap)

    private func ensureOverlayContainer() -> PassthroughOverlayView? {
        guard let hostView = bridge?.viewController?.view,
              let webView = bridge?.webView else { return nil }
        if let existing = overlayContainer {
            existing.isHidden = isAdFree
            updateOverlayClipFrame()
            return existing
        }
        let overlay = PassthroughOverlayView(frame: hostView.bounds)
        overlay.clipsToBounds = true
        overlay.backgroundColor = .clear
        hostView.addSubview(overlay)
        overlayContainer = overlay
        updateOverlayClipFrame()

        scrollObservation = webView.scrollView.observe(\.contentOffset, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async {
                self?.repositionNativeSlotViews()
            }
        }
        return overlay
    }

    private func updateOverlayClipFrame() {
        guard let hostView = bridge?.viewController?.view,
              let overlay = overlayContainer else { return }
        let safeTop = hostView.safeAreaInsets.top
        let safeBottom = hostView.safeAreaInsets.bottom
        let isPadLayout = hostView.bounds.width >= 768.0
        let yStart = isPadLayout ? max(safeTop, topClipPts) : (safeTop + topClipPts)

        let baseBottomReserve = isPadLayout
            ? max(safeBottom, bottomClipPts)
            : (safeBottom + max(62.0, bottomClipPts))
        let stickyBannerExtraReserve = (stickyBannerWanted && stickyBannerHeightPts > 0)
            ? (stickyBannerHeightPts + Self.stickyBannerSafetyGapPts)
            : 0.0
        let yEnd = hostView.bounds.height - (baseBottomReserve + stickyBannerExtraReserve)
        let height = max(0, yEnd - yStart)
        overlay.frame = CGRect(x: 0, y: yStart, width: hostView.bounds.width, height: height)
    }

    private func repositionNativeSlotViews() {
        #if canImport(GoogleMobileAds)
        guard let webView = bridge?.webView,
              let overlay = overlayContainer else { return }
        let scrollY = webView.scrollView.contentOffset.y
        let overlayOriginY = overlay.frame.origin.y

        for (_, holder) in slotHolders {
            guard let adView = holder.adView else { continue }
            if !holder.visible || isAdFree {
                adView.isHidden = true
                continue
            }
            let screenY = holder.docY - scrollY
            let localY = screenY - overlayOriginY
            adView.frame = CGRect(
                x: holder.docX,
                y: localY,
                width: max(260, holder.width),
                height: max(136, holder.height)
            )
            adView.isHidden = false
        }
        #endif
    }

    private func reloadPendingNativeSlots() {
        #if canImport(GoogleMobileAds)
        guard sdkStarted, !isAdFree else { return }
        for (_, holder) in slotHolders where holder.nativeAd == nil && !holder.isLoading {
            loadNativeAd(for: holder)
        }
        #endif
    }

    #if canImport(GoogleMobileAds)
    private func loadNativeAd(for holder: NativeSlotHolder) {
        guard sdkStarted, !isAdFree, !holder.isLoading,
              !nativeUnitIds.isEmpty,
              let rootVC = bridge?.viewController else { return }
        let unitId = nativeUnitIds[holder.unitIndex % nativeUnitIds.count]
        guard Self.isValidAdMobUnit(unitId) else { return }

        holder.isLoading = true
        let loader = GoogleMobileAds.AdLoader(
            adUnitID: unitId,
            rootViewController: rootVC,
            adTypes: [.native],
            options: nil
        )
        let delegate = NativeLoaderDelegate(owner: self, slotKey: holder.slotKey)
        holder.loader = loader
        holder.loaderDelegate = delegate
        loader.delegate = delegate
        loader.load(buildAdMobRequest())
    }

    fileprivate func didReceiveNativeAd(_ nativeAd: GoogleMobileAds.NativeAd, forSlot slotKey: String) {
        guard !isAdFree, let holder = slotHolders[slotKey],
              let overlay = ensureOverlayContainer() else { return }
        holder.isLoading = false
        holder.nativeAd = nativeAd

        holder.adView?.removeFromSuperview()
        let card = buildStyledNativeAdView(
            nativeAd: nativeAd,
            compact: holder.height < 185,
            dark: isDarkTheme,
            rtl: isRtlLayout,
            size: CGSize(width: max(280, holder.width), height: max(140, holder.height))
        )
        overlay.addSubview(card)
        holder.adView = card
        repositionNativeSlotViews()
        notifyListeners("iosNativeAdLoaded", data: ["slotKey": slotKey, "filled": true])
    }

    fileprivate func didFailNativeAd(forSlot slotKey: String) {
        guard let holder = slotHolders[slotKey] else { return }
        holder.isLoading = false
        notifyListeners("iosNativeAdLoaded", data: ["slotKey": slotKey, "filled": false])
    }

    private func buildStyledNativeAdView(
        nativeAd: GoogleMobileAds.NativeAd,
        compact: Bool,
        dark: Bool,
        rtl: Bool,
        size: CGSize
    ) -> SafeClickNativeAdView {
        let adView = SafeClickNativeAdView(frame: CGRect(origin: .zero, size: size))
        adView.backgroundColor = dark
            ? UIColor(red: 11/255, green: 14/255, blue: 20/255, alpha: 1.0)
            : UIColor.white
        adView.layer.cornerRadius = 18
        adView.layer.borderWidth = 1
        adView.layer.borderColor = dark
            ? UIColor(red: 212/255, green: 175/255, blue: 55/255, alpha: 0.22).cgColor
            : UIColor(red: 229/255, green: 231/255, blue: 235/255, alpha: 1.0).cgColor
        adView.clipsToBounds = true
        adView.semanticContentAttribute = rtl ? .forceRightToLeft : .forceLeftToRight

        let primaryText = dark
            ? UIColor(red: 248/255, green: 250/255, blue: 252/255, alpha: 1)
            : UIColor(red: 15/255, green: 23/255, blue: 42/255, alpha: 1)
        let secondaryText = dark
            ? UIColor(red: 148/255, green: 163/255, blue: 184/255, alpha: 1)
            : UIColor(red: 100/255, green: 116/255, blue: 139/255, alpha: 1)
        let goldColor = UIColor(red: 212/255, green: 175/255, blue: 55/255, alpha: 1)

        let badge = UILabel()
        badge.text = rtl ? "إعلان" : "Ad"
        badge.font = UIFont.boldSystemFont(ofSize: 9.5)
        badge.textColor = goldColor
        badge.backgroundColor = goldColor.withAlphaComponent(0.14)
        badge.textAlignment = .center
        badge.layer.cornerRadius = 5
        badge.clipsToBounds = true
        badge.translatesAutoresizingMaskIntoConstraints = false

        let iconView = UIImageView()
        iconView.layer.cornerRadius = 10
        iconView.clipsToBounds = true
        iconView.contentMode = .scaleAspectFill
        iconView.translatesAutoresizingMaskIntoConstraints = false
        if let icon = nativeAd.icon?.image {
            iconView.image = icon
        } else {
            iconView.backgroundColor = goldColor.withAlphaComponent(0.15)
        }

        let headline = UILabel()
        headline.text = nativeAd.headline
        headline.font = UIFont.boldSystemFont(ofSize: 13.5)
        headline.textColor = primaryText
        headline.numberOfLines = 1
        headline.textAlignment = rtl ? .right : .left
        headline.translatesAutoresizingMaskIntoConstraints = false

        let body = UILabel()
        body.text = nativeAd.body ?? nativeAd.advertiser ?? ""
        body.font = UIFont.systemFont(ofSize: 11.5)
        body.textColor = secondaryText
        body.numberOfLines = 2
        body.textAlignment = rtl ? .right : .left
        body.translatesAutoresizingMaskIntoConstraints = false

        let cta = UIButton(type: .system)
        cta.setTitle(nativeAd.callToAction ?? (rtl ? "عرض" : "Open"), for: .normal)
        cta.titleLabel?.font = UIFont.boldSystemFont(ofSize: 12)
        cta.setTitleColor(UIColor(red: 5/255, green: 6/255, blue: 8/255, alpha: 1), for: .normal)
        cta.backgroundColor = goldColor
        cta.layer.cornerRadius = 10
        cta.isUserInteractionEnabled = false // NativeAdView processes touches directly
        cta.contentEdgeInsets = UIEdgeInsets(top: 6, left: 12, bottom: 6, right: 12)
        cta.translatesAutoresizingMaskIntoConstraints = false

        adView.addSubview(badge)
        adView.addSubview(iconView)
        adView.addSubview(headline)
        adView.addSubview(body)
        adView.addSubview(cta)

        adView.iconView = iconView
        adView.headlineView = headline
        adView.bodyView = body
        adView.callToActionView = cta

        let hasIcon = nativeAd.icon?.image != nil
        let iconSize: CGFloat = hasIcon ? 40 : 0

        if !compact {
            let media = GoogleMobileAds.MediaView()
            media.mediaContent = nativeAd.mediaContent
            media.layer.cornerRadius = 10
            media.clipsToBounds = true
            media.translatesAutoresizingMaskIntoConstraints = false
            adView.addSubview(media)
            adView.mediaView = media

            NSLayoutConstraint.activate([
                badge.topAnchor.constraint(equalTo: adView.topAnchor, constant: 10),
                badge.leadingAnchor.constraint(equalTo: adView.leadingAnchor, constant: 12),
                badge.widthAnchor.constraint(greaterThanOrEqualToConstant: 34),
                badge.heightAnchor.constraint(equalToConstant: 18),

                iconView.topAnchor.constraint(equalTo: badge.bottomAnchor, constant: 6),
                iconView.leadingAnchor.constraint(equalTo: adView.leadingAnchor, constant: 12),
                iconView.widthAnchor.constraint(equalToConstant: iconSize),
                iconView.heightAnchor.constraint(equalToConstant: iconSize),

                headline.topAnchor.constraint(equalTo: badge.bottomAnchor, constant: 5),
                headline.leadingAnchor.constraint(equalTo: iconView.trailingAnchor, constant: hasIcon ? 10 : 0),
                headline.trailingAnchor.constraint(equalTo: cta.leadingAnchor, constant: -8),

                body.topAnchor.constraint(equalTo: headline.bottomAnchor, constant: 2),
                body.leadingAnchor.constraint(equalTo: headline.leadingAnchor),
                body.trailingAnchor.constraint(equalTo: cta.leadingAnchor, constant: -8),

                cta.centerYAnchor.constraint(equalTo: headline.bottomAnchor),
                cta.trailingAnchor.constraint(equalTo: adView.trailingAnchor, constant: -12),
                cta.heightAnchor.constraint(equalToConstant: 32),

                media.topAnchor.constraint(equalTo: body.bottomAnchor, constant: 8),
                media.leadingAnchor.constraint(equalTo: adView.leadingAnchor, constant: 12),
                media.trailingAnchor.constraint(equalTo: adView.trailingAnchor, constant: -12),
                media.bottomAnchor.constraint(equalTo: adView.bottomAnchor, constant: -10),
                media.heightAnchor.constraint(greaterThanOrEqualToConstant: 120)
            ])
        } else {
            NSLayoutConstraint.activate([
                badge.topAnchor.constraint(equalTo: adView.topAnchor, constant: 10),
                badge.leadingAnchor.constraint(equalTo: adView.leadingAnchor, constant: 12),
                badge.widthAnchor.constraint(greaterThanOrEqualToConstant: 34),
                badge.heightAnchor.constraint(equalToConstant: 18),

                iconView.topAnchor.constraint(equalTo: badge.bottomAnchor, constant: 8),
                iconView.leadingAnchor.constraint(equalTo: adView.leadingAnchor, constant: 12),
                iconView.widthAnchor.constraint(equalToConstant: iconSize),
                iconView.heightAnchor.constraint(equalToConstant: iconSize),

                headline.topAnchor.constraint(equalTo: badge.bottomAnchor, constant: 6),
                headline.leadingAnchor.constraint(equalTo: iconView.trailingAnchor, constant: hasIcon ? 10 : 0),
                headline.trailingAnchor.constraint(equalTo: adView.trailingAnchor, constant: -12),

                body.topAnchor.constraint(equalTo: headline.bottomAnchor, constant: 3),
                body.leadingAnchor.constraint(equalTo: headline.leadingAnchor),
                body.trailingAnchor.constraint(equalTo: cta.leadingAnchor, constant: -10),

                cta.bottomAnchor.constraint(equalTo: adView.bottomAnchor, constant: -12),
                cta.trailingAnchor.constraint(equalTo: adView.trailingAnchor, constant: -12),
                cta.heightAnchor.constraint(equalToConstant: 32)
            ])
        }

        adView.nativeAd = nativeAd
        return adView
    }
    #endif

    // MARK: - Capacitor Plugin Methods

    @objc func notifyOnboardingReady(_ call: CAPPluginCall) {
        onboardingReady = true
        if !isSmokeTestMode && !isAdFree {
            requestAttAndStartSdkIfNeeded()
        }
        call.resolve([
            "ok": true,
            "isAdFree": isAdFree,
            "iosReviewSafeMode": iosReviewSafeMode
        ])
    }

    @objc func configureRuntime(_ call: CAPPluginCall) {
        if let safeMode = call.getBool("iosReviewSafeMode") {
            iosReviewSafeMode = safeMode
            UserDefaults.standard.set(safeMode, forKey: Self.reviewSafeDefaultsKey)
        }
        if let admobOn = call.getBool("admobEnabled") {
            admobEnabled = admobOn
        }
        if let yandexOn = call.getBool("yandexEnabled") {
            yandexEnabled = yandexOn
        }
        if let mode = call.getString("activeMobileOrchestrator"), !mode.isEmpty {
            orchestratorMode = mode
        }
        if let cd = call.getDouble("interstitialCooldownSec"), cd >= 30 {
            interstitialCooldownSec = cd
        }
        if let maxCap = call.getInt("interstitialMaxPerSession"), maxCap >= 1 {
            interstitialMaxPerSession = maxCap
        }
        if let aoCd = call.getDouble("appOpenCooldownSec"), aoCd >= 60 {
            appOpenCooldownSec = aoCd
        }

        if let ao = call.getString("appOpenUnitId"), Self.isValidAdMobUnit(ao) {
            appOpenUnitId = ao
        }
        if let inter = call.getString("interstitialUnitId"), Self.isValidAdMobUnit(inter) {
            interstitialUnitId = inter
        }
        if let b = call.getString("bannerUnitId") {
            bannerUnitId = Self.isValidAdMobUnit(b) ? b : ""
        }
        if let rwd = call.getString("rewardedUnitId") {
            rewardedUnitId = Self.isValidAdMobUnit(rwd) ? rwd : ""
        }
        if let rwdInter = call.getString("rewardedInterstitialUnitId") {
            rewardedInterstitialUnitId = Self.isValidAdMobUnit(rwdInter) ? rwdInter : ""
        }
        var updatedNatives = nativeUnitIds
        if updatedNatives.count >= 3 {
            if let n1 = call.getString("native1UnitId"), Self.isValidAdMobUnit(n1) { updatedNatives[0] = n1 }
            if let n2 = call.getString("native2UnitId"), Self.isValidAdMobUnit(n2) { updatedNatives[1] = n2 }
            if let n3 = call.getString("native3UnitId"), Self.isValidAdMobUnit(n3) { updatedNatives[2] = n3 }
            nativeUnitIds = updatedNatives
        }

        if let yAo = call.getString("yandexAppOpenUnitId") {
            yandexAppOpenUnitId = Self.isValidYandexUnit(yAo) ? yAo : ""
        }
        if let yInter = call.getString("yandexInterstitialUnitId") {
            yandexInterstitialUnitId = Self.isValidYandexUnit(yInter) ? yInter : ""
        }
        if let yBan = call.getString("yandexBannerUnitId") {
            yandexBannerUnitId = Self.isValidYandexUnit(yBan) ? yBan : ""
        }
        if let yRwd = call.getString("yandexRewardedUnitId") {
            yandexRewardedUnitId = Self.isValidYandexUnit(yRwd) ? yRwd : ""
        }

        DispatchQueue.main.async { [weak self] in
            guard let self = self, !self.isSmokeTestMode else { return }
            if !self.admobEnabled && !self.yandexEnabled {
                self.destroyAllAds()
            } else if !self.isAdFree && self.sdkStarted {
                if !self.iosReviewSafeMode && !self.coldAppOpenConsumed && Date().timeIntervalSince(self.coldLaunchDate) <= 10.0 {
                    self.preloadAppOpenAd(autoPresentColdStart: true)
                }
                if self.stickyBannerWanted {
                    self.loadStickyBannerIfNeeded()
                }
            }
        }

        call.resolve([
            "ok": true,
            "iosReviewSafeMode": iosReviewSafeMode,
            "orchestratorMode": orchestratorMode,
            "forced35sTimerRemoved": true
        ])
    }

    @objc func setAdFree(_ call: CAPPluginCall) {
        let next = call.getBool("adFree") ?? false
        applyAdFreeState(next)
        call.resolve(["ok": true, "isAdFree": isAdFree])
    }

    @objc func notifyTabChanged(_ call: CAPPluginCall) {
        let eligible = call.getBool("eligibleForInterstitial") ?? true
        var result: (shown: Bool, reason: String) = (false, "ineligible_tab")
        if eligible && !isSmokeTestMode && !isAdFree {
            DispatchQueue.main.async { [weak self] in
                _ = self?.tryPresentNaturalInterstitial()
            }
            result = (true, "dispatched")
        }
        call.resolve(["ok": true, "dispatched": result.shown, "reason": result.reason])
    }

    @objc func preloadInterstitial(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.preloadInterstitialInternal()
            call.resolve(["ok": true])
        }
    }

    @objc func showInterstitialIfReady(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else {
                call.resolve(["shown": false, "reason": "deallocated"])
                return
            }
            let outcome = self.tryPresentNaturalInterstitial()
            call.resolve(["shown": outcome.shown, "reason": outcome.reason])
        }
    }

    @objc func updateStickyBanner(_ call: CAPPluginCall) {
        let bottomOffset = CGFloat(call.getDouble("bottomOffset") ?? 62.0)
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.stickyBannerWanted = !self.isSmokeTestMode && !self.isAdFree
            self.stickyBannerBottomOffsetPts = max(0, bottomOffset)
            if self.stickyBannerWanted {
                self.loadStickyBannerIfNeeded()
                self.layoutStickyBannerContainer()
            } else {
                self.stickyBannerHeightPts = 0
                self.layoutStickyBannerContainer()
            }
            call.resolve([
                "ok": true,
                "visible": self.stickyBannerWanted && self.stickyBannerHeightPts > 0,
                "height": Double(self.stickyBannerHeightPts)
            ])
        }
    }

    @objc func hideStickyBanner(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.stickyBannerWanted = false
            self.stickyBannerHeightPts = 0
            self.layoutStickyBannerContainer()
            self.notifyStickyBannerHeight(visible: false, heightPts: 0)
            call.resolve(["ok": true, "hidden": true])
        }
    }

    @objc func preloadRewarded(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.preloadRewardedInternal {
                call.resolve(["ok": true])
            }
        }
    }

    private func preloadRewardedInterstitialInternal(completion: (() -> Void)? = nil) {
        guard !isAdFree, !iosReviewSafeMode else {
            completion?()
            return
        }
        #if canImport(GoogleMobileAds)
        if allowPrimaryAdMob && Self.isValidAdMobUnit(rewardedInterstitialUnitId) {
            if rewardedInterstitialAd != nil {
                completion?()
                return
            }
            guard sdkStarted, !isLoadingRewardedInterstitial else {
                completion?()
                return
            }
            isLoadingRewardedInterstitial = true
            GoogleMobileAds.RewardedInterstitialAd.load(with: rewardedInterstitialUnitId, request: buildAdMobRequest()) { [weak self] ad, error in
                DispatchQueue.main.async {
                    guard let self = self else { return }
                    self.isLoadingRewardedInterstitial = false
                    if let ad = ad, error == nil, !self.isAdFree {
                        ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                        self.rewardedInterstitialAd = ad
                    }
                    completion?()
                }
            }
            return
        }
        #endif
        completion?()
    }

    @objc func preloadRewardedInterstitial(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            self?.preloadRewardedInterstitialInternal {
                call.resolve(["ok": true])
            }
        }
    }

    @objc func showRewardedInterstitial(_ call: CAPPluginCall) {
        let userId = call.getString("userId") ?? ""
        let customData = call.getString("customData") ?? ""
        DispatchQueue.main.async { [weak self] in
            guard let self = self, !self.isSmokeTestMode, !self.isAdFree, !self.iosReviewSafeMode, !self.isShowingFullscreenAd else {
                call.resolve(["shown": false, "completed": false, "reason": "blocked_or_review_safe"])
                return
            }
            self.preloadRewardedInterstitialInternal { [weak self] in
                guard let self = self, let rootVC = self.topRootViewController() else {
                    call.resolve(["shown": false, "completed": false, "reason": "no_root_vc"])
                    return
                }
                #if canImport(GoogleMobileAds)
                if let riAd = self.rewardedInterstitialAd {
                    if !userId.isEmpty || !customData.isEmpty {
                        let ssv = GoogleMobileAds.ServerSideVerificationOptions()
                        ssv.userIdentifier = userId
                        ssv.customRewardText = customData
                        riAd.serverSideVerificationOptions = ssv
                    }
                    self.rewardedInterstitialAd = nil
                    self.isShowingFullscreenAd = true
                    self.pendingRewardedCall = call
                    self.pendingRewardEarned = false
                    self.pendingRewardAmount = riAd.adReward.amount.intValue
                    self.pendingRewardType = riAd.adReward.type
                    riAd.present(from: rootVC) { [weak self] in
                        self?.pendingRewardEarned = true
                    }
                    return
                }
                #endif
                call.resolve(["shown": false, "completed": false, "reason": "unconfigured_or_no_fill"])
            }
        }
    }

    @objc func showRewarded(_ call: CAPPluginCall) {
        let userId = call.getString("userId") ?? ""
        let customData = call.getString("customData") ?? ""
        DispatchQueue.main.async { [weak self] in
            guard let self = self, !self.isSmokeTestMode, !self.isAdFree, !self.isShowingFullscreenAd else {
                call.resolve(["shown": false, "completed": false, "reason": "blocked_state"])
                return
            }
            self.preloadRewardedInternal { [weak self] in
                guard let self = self, let rootVC = self.topRootViewController() else {
                    call.resolve(["shown": false, "completed": false, "reason": "no_root_vc"])
                    return
                }
                #if canImport(GoogleMobileAds)
                if let rAd = self.rewardedAd {
                    if !userId.isEmpty || !customData.isEmpty {
                        let ssv = GoogleMobileAds.ServerSideVerificationOptions()
                        ssv.userIdentifier = userId
                        ssv.customRewardText = customData
                        rAd.serverSideVerificationOptions = ssv
                    }
                    self.rewardedAd = nil
                    self.isShowingFullscreenAd = true
                    self.pendingRewardedCall = call
                    self.pendingRewardEarned = false
                    self.pendingRewardAmount = rAd.adReward.amount.intValue
                    self.pendingRewardType = rAd.adReward.type
                    rAd.present(from: rootVC) { [weak self] in
                        self?.pendingRewardEarned = true
                    }
                    return
                }
                #endif
                #if canImport(YandexMobileAds)
                if self.allowYandexFallback, let yRwd = self.yandexRewardedAd {
                    self.yandexRewardedAd = nil
                    self.isShowingFullscreenAd = true
                    self.pendingRewardedCall = call
                    self.pendingRewardEarned = false
                    Task { @MainActor in
                        yRwd.show(from: rootVC)
                    }
                    return
                }
                #endif
                call.resolve(["shown": false, "completed": false, "reason": "unconfigured_or_no_fill"])
            }
        }
    }

    @objc func syncNativeSlots(_ call: CAPPluginCall) {
        guard !isSmokeTestMode, !isAdFree else {
            call.resolve(["ok": true, "suppressed": true])
            return
        }
        let rawSlots = call.getArray("slots") as? [[String: Any]] ?? []
        let theme = call.getString("theme") ?? "dark"
        let rtl = call.getBool("isRtl") ?? true
        let topClip = CGFloat(call.getDouble("topClip") ?? 54.0)
        let bottomClip = CGFloat(call.getDouble("bottomClip") ?? 76.0)

        DispatchQueue.main.async { [weak self] in
            guard let self = self, !self.isAdFree else { return }
            self.isDarkTheme = (theme != "light")
            self.isRtlLayout = rtl
            self.topClipPts = topClip
            self.bottomClipPts = bottomClip
            _ = self.ensureOverlayContainer()

            #if canImport(GoogleMobileAds)
            var activeKeys = Set<String>()
            for (idx, item) in rawSlots.prefix(3).enumerated() {
                guard let key = item["slotKey"] as? String, !key.isEmpty else { continue }
                activeKeys.insert(key)
                let docX = CGFloat((item["docX"] as? NSNumber)?.doubleValue ?? 16.0)
                let docY = CGFloat((item["docY"] as? NSNumber)?.doubleValue ?? 200.0)
                let width = CGFloat((item["width"] as? NSNumber)?.doubleValue ?? 340.0)
                let height = CGFloat((item["height"] as? NSNumber)?.doubleValue ?? 150.0)
                let visible = (item["visible"] as? Bool) ?? true

                let holder = self.slotHolders[key] ?? NativeSlotHolder(slotKey: key, unitIndex: idx)
                holder.unitIndex = idx
                holder.docX = docX
                holder.docY = docY
                holder.width = width
                holder.height = height
                holder.visible = visible
                self.slotHolders[key] = holder

                if holder.nativeAd == nil && !holder.isLoading && self.sdkStarted && self.allowPrimaryAdMob {
                    self.loadNativeAd(for: holder)
                }
            }

            for (existingKey, holder) in self.slotHolders where !activeKeys.contains(existingKey) {
                holder.adView?.removeFromSuperview()
                self.slotHolders.removeValue(forKey: existingKey)
            }
            self.repositionNativeSlotViews()
            #endif
        }
        call.resolve(["ok": true])
    }

    @objc func clearNativeSlots(_ call: CAPPluginCall) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            #if canImport(GoogleMobileAds)
            for (_, holder) in self.slotHolders {
                holder.adView?.removeFromSuperview()
            }
            self.slotHolders.removeAll()
            #endif
        }
        call.resolve(["ok": true])
    }

    @objc func getDiagnostics(_ call: CAPPluginCall) {
        call.resolve([
            "sdkStarted": sdkStarted,
            "yandexSdkStarted": yandexSdkStarted,
            "isAdFree": isAdFree,
            "iosReviewSafeMode": iosReviewSafeMode,
            "orchestratorMode": orchestratorMode,
            "forced35sTimerRemoved": true,
            "stickyBannerSafetyGapPts": Double(Self.stickyBannerSafetyGapPts),
            "stickyBannerHeightPts": Double(stickyBannerHeightPts),
            "appOpenUnitId": appOpenUnitId,
            "interstitialUnitId": interstitialUnitId,
            "bannerUnitId": bannerUnitId,
            "rewardedUnitId": rewardedUnitId,
            "interstitialShownCount": interstitialShownCount
        ])
    }
}

private final class PassthroughOverlayView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
    }
}

#if canImport(GoogleMobileAds)
/// IVT-Safe NativeAdView that restricts clickable touch targets strictly to CTA, Headline, Icon, MediaView, and AdChoices.
private final class SafeClickNativeAdView: GoogleMobileAds.NativeAdView {
    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool {
        guard super.point(inside: point, with: event) else { return false }
        let allowedViews: [UIView?] = [
            callToActionView,
            headlineView,
            iconView,
            mediaView,
            adChoicesView
        ]
        for candidate in allowedViews {
            guard let view = candidate, !view.isHidden, view.alpha > 0.01 else { continue }
            let localPoint = convert(point, to: view)
            if view.bounds.insetBy(dx: -4, dy: -4).contains(localPoint) {
                return true
            }
        }
        return false
    }
}

private final class NativeSlotHolder {
    let slotKey: String
    var unitIndex: Int
    var docX: CGFloat = 16
    var docY: CGFloat = 200
    var width: CGFloat = 340
    var height: CGFloat = 150
    var visible: Bool = true
    var isLoading: Bool = false
    var nativeAd: GoogleMobileAds.NativeAd?
    var adView: SafeClickNativeAdView?
    var loader: GoogleMobileAds.AdLoader?
    var loaderDelegate: NativeLoaderDelegate?

    init(slotKey: String, unitIndex: Int) {
        self.slotKey = slotKey
        self.unitIndex = unitIndex
    }
}

private final class FullscreenDelegateProxy: NSObject, GoogleMobileAds.FullScreenContentDelegate {
    weak var owner: GPAdMobPlugin?
    init(owner: GPAdMobPlugin) {
        self.owner = owner
    }

    func adDidDismissFullScreenContent(_ ad: GoogleMobileAds.FullScreenPresentingAd) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onFullscreenAdDismissed()
        }
    }

    func ad(_ ad: GoogleMobileAds.FullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onFullscreenAdDismissed()
        }
    }
}

private final class BannerDelegateProxy: NSObject, GoogleMobileAds.BannerViewDelegate {
    weak var owner: GPAdMobPlugin?
    init(owner: GPAdMobPlugin) {
        self.owner = owner
    }

    func bannerViewDidReceiveAd(_ bannerView: GoogleMobileAds.BannerView) {
        let h = max(50.0, GoogleMobileAds.cgSize(for: bannerView.adSize).height)
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onPrimaryBannerLoaded(heightPts: h)
        }
    }

    func bannerView(_ bannerView: GoogleMobileAds.BannerView, didFailToReceiveAdWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onPrimaryBannerFailed()
        }
    }
}

private final class NativeLoaderDelegate: NSObject, GoogleMobileAds.NativeAdLoaderDelegate {
    weak var owner: GPAdMobPlugin?
    let slotKey: String

    init(owner: GPAdMobPlugin, slotKey: String) {
        self.owner = owner
        self.slotKey = slotKey
    }

    func adLoader(_ adLoader: GoogleMobileAds.AdLoader, didReceive nativeAd: GoogleMobileAds.NativeAd) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.owner?.didReceiveNativeAd(nativeAd, forSlot: self.slotKey)
        }
    }

    func adLoader(_ adLoader: GoogleMobileAds.AdLoader, didFailToReceiveAdWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.owner?.didFailNativeAd(forSlot: self.slotKey)
        }
    }
}
#endif

#if canImport(YandexMobileAds)
@MainActor
private final class YandexDelegateProxy: NSObject,
    YandexMobileAds.AppOpenAdDelegate,
    YandexMobileAds.InterstitialAdDelegate,
    YandexMobileAds.RewardedAdDelegate,
    YandexMobileAds.BannerAdViewDelegate
{
    weak var owner: GPAdMobPlugin?
    init(owner: GPAdMobPlugin) {
        self.owner = owner
    }

    func appOpenAd(_ appOpenAd: YandexMobileAds.AppOpenAd, didFailToShow error: any Error) {
        owner?.onFullscreenAdDismissed()
    }
    func appOpenAdDidShow(_ appOpenAd: YandexMobileAds.AppOpenAd) {}
    func appOpenAdDidDismiss(_ appOpenAd: YandexMobileAds.AppOpenAd) {
        owner?.onFullscreenAdDismissed()
    }
    func appOpenAdDidClick(_ appOpenAd: YandexMobileAds.AppOpenAd) {}
    func appOpenAd(_ appOpenAd: YandexMobileAds.AppOpenAd, didTrackImpression impressionData: (any YandexMobileAds.ImpressionData)?) {}

    func interstitialAd(_ interstitialAd: YandexMobileAds.InterstitialAd, didFailToShow error: any Error) {
        owner?.onFullscreenAdDismissed()
    }
    func interstitialAdDidShow(_ interstitialAd: YandexMobileAds.InterstitialAd) {}
    func interstitialAdDidDismiss(_ interstitialAd: YandexMobileAds.InterstitialAd) {
        owner?.onFullscreenAdDismissed()
    }
    func interstitialAdDidClick(_ interstitialAd: YandexMobileAds.InterstitialAd) {}
    func interstitialAd(_ interstitialAd: YandexMobileAds.InterstitialAd, didTrackImpression impressionData: (any YandexMobileAds.ImpressionData)?) {}

    func rewardedAd(_ rewardedAd: YandexMobileAds.RewardedAd, didReward reward: any YandexMobileAds.Reward) {
        owner?.pendingRewardEarned = true
        owner?.pendingRewardAmount = reward.amount
        owner?.pendingRewardType = reward.type
    }
    func rewardedAd(_ rewardedAd: YandexMobileAds.RewardedAd, didFailToShow error: any Error) {
        owner?.onFullscreenAdDismissed()
    }
    func rewardedAdDidShow(_ rewardedAd: YandexMobileAds.RewardedAd) {}
    func rewardedAdDidDismiss(_ rewardedAd: YandexMobileAds.RewardedAd) {
        owner?.onFullscreenAdDismissed()
    }
    func rewardedAdDidClick(_ rewardedAd: YandexMobileAds.RewardedAd) {}
    func rewardedAd(_ rewardedAd: YandexMobileAds.RewardedAd, didTrackImpression impressionData: (any YandexMobileAds.ImpressionData)?) {}

    func bannerAdViewDidLoad(_ bannerAdView: YandexMobileAds.BannerAdView) {
        let h = max(50.0, bannerAdView.adContentSize().height)
        owner?.onPrimaryBannerLoaded(heightPts: h)
    }
    func bannerAdViewDidFailLoading(_ bannerAdView: YandexMobileAds.BannerAdView, error: any Error) {
        owner?.onYandexBannerFailed()
    }
    func bannerAdViewDidClick(_ bannerAdView: YandexMobileAds.BannerAdView) {}
    func bannerAdView(_ bannerAdView: YandexMobileAds.BannerAdView, didTrackImpression impressionData: (any YandexMobileAds.ImpressionData)?) {}
}
#endif
