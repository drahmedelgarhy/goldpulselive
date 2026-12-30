import UIKit
import WebKit
import Capacitor
import AppTrackingTransparency
import AdSupport
#if canImport(GoogleMobileAds)
import GoogleMobileAds
#endif

@objc(GPAdMobPlugin)
public class GPAdMobPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPAdMobPlugin"
    public let jsName = "GPAdMob"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "notifyOnboardingReady", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "setAdFree", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "notifyTabChanged", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "syncNativeSlots", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "clearNativeSlots", returnType: CAPPluginReturnPromise)
    ]

    // Official Production iOS AdMob Units for Gold Pulse Live (ca-app-pub-6585513721433011~7246182469)
    private let appOpenUnitId = "ca-app-pub-6585513721433011/1087968223"
    private let interstitialUnitId = "ca-app-pub-6585513721433011/4014202820"
    private let nativeUnitIds = [
        "ca-app-pub-6585513721433011/5464472133",
        "ca-app-pub-6585513721433011/9074957819",
        "ca-app-pub-6585513721433011/2838308795"
    ]

    private var isSmokeTestMode: Bool {
        let plistVal = Bundle.main.object(forInfoDictionaryKey: "GPSmokeTest") as? String
        return plistVal == "1" || ProcessInfo.processInfo.environment["GP_SMOKE_TEST"] == "1"
    }

    private var isAdFree: Bool = false
    private var sdkStarted = false
    private var onboardingReady = false
    private var coldLaunchDate = Date()
    private var coldAppOpenConsumed = false
    private var wasInBackground = false
    private var isAppActive = true
    private var isShowingFullscreenAd = false

    private var lastAppOpenShownAt: Date?
    private var lastInterstitialShownAt: Date?
    private let fullscreenCooldownSec: TimeInterval = 60.0
    private let firstInterstitialUsageSec: Int = 35
    private var activeUsageSeconds: Int = 0
    private var first35sInterstitialShown = false
    private var usageTimer: Timer?

    // Overlay container clipped between sticky top header and bottom tab bar
    private var overlayContainer: PassthroughOverlayView?
    private var scrollObservation: NSKeyValueObservation?
    private var topClipPts: CGFloat = 54
    private var bottomClipPts: CGFloat = 76
    private var isDarkTheme: Bool = false
    private var isRtlLayout: Bool = true

    #if canImport(GoogleMobileAds)
    private var appOpenAd: GADAppOpenAd?
    private var isLoadingAppOpen = false
    private var interstitialAd: GADInterstitialAd?
    private var isLoadingInterstitial = false
    private var fullscreenDelegateProxy: FullscreenDelegateProxy?
    private var slotHolders: [String: NativeSlotHolder] = [:]
    #endif

    override public func load() {
        super.load()
        if isSmokeTestMode { return }

        isAdFree = UserDefaults.standard.bool(forKey: "gp_ios_ad_free_active")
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
        #endif

        DispatchQueue.main.async { [weak self] in
            self?.startUsageTicker()
        }
    }

    deinit {
        usageTimer?.invalidate()
        scrollObservation?.invalidate()
        NotificationCenter.default.removeObserver(self)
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
        for (_, holder) in slotHolders {
            holder.adView?.removeFromSuperview()
        }
        slotHolders.removeAll()
        #endif
        overlayContainer?.isHidden = true
    }

    @objc private func handleDidEnterBackground() {
        isAppActive = false
        wasInBackground = true
    }

    @objc private func handleDidBecomeActive() {
        isAppActive = true
        guard !isSmokeTestMode, !isAdFree, onboardingReady else { return }
        if wasInBackground {
            wasInBackground = false
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
                self?.tryPresentAppOpenAd(isColdStart: false)
            }
        }
    }

    private func startUsageTicker() {
        usageTimer?.invalidate()
        usageTimer = Timer.scheduledTimer(withTimeInterval: 1.0, repeats: true) { [weak self] _ in
            guard let self = self else { return }
            guard !self.isSmokeTestMode, !self.isAdFree, self.onboardingReady else { return }
            guard self.isAppActive, !self.isShowingFullscreenAd else { return }

            self.activeUsageSeconds += 1
            if !self.first35sInterstitialShown && self.activeUsageSeconds >= self.firstInterstitialUsageSec {
                self.tryPresentInterstitialAd(isTimed35sTrigger: true)
            }
        }
    }

    private func requestAttAndStartSdkIfNeeded() {
        guard !isSmokeTestMode, !isAdFree else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) { [weak self] in
            guard let self = self, !self.isAdFree else { return }
            if #available(iOS 14.5, *) {
                let status = ATTrackingManager.trackingAuthorizationStatus
                if status == .notDetermined && UIApplication.shared.applicationState == .active {
                    ATTrackingManager.requestTrackingAuthorization { [weak self] _ in
                        DispatchQueue.main.async {
                            self?.startGoogleMobileAdsIfNeeded()
                        }
                    }
                    return
                }
            }
            self.startGoogleMobileAdsIfNeeded()
        }
    }

    private func startGoogleMobileAdsIfNeeded() {
        guard !isSmokeTestMode, !isAdFree else { return }
        #if canImport(GoogleMobileAds)
        if sdkStarted {
            preloadAppOpenAd()
            preloadInterstitialAd()
            reloadPendingNativeSlots()
            return
        }
        sdkStarted = true
        GADMobileAds.sharedInstance().start { [weak self] _ in
            DispatchQueue.main.async {
                guard let self = self, !self.isAdFree else { return }
                self.preloadAppOpenAd()
                self.preloadInterstitialAd()
                self.reloadPendingNativeSlots()
            }
        }
        #endif
    }

    // MARK: - App Open & Preloaded 35s Interstitial

    private func preloadAppOpenAd() {
        #if canImport(GoogleMobileAds)
        guard !isAdFree, sdkStarted, appOpenAd == nil, !isLoadingAppOpen else { return }
        isLoadingAppOpen = true
        GADAppOpenAd.load(withAdUnitID: appOpenUnitId, request: GADRequest()) { [weak self] ad, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.isLoadingAppOpen = false
                guard error == nil, let ad = ad, !self.isAdFree else { return }
                ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                self.appOpenAd = ad

                // Cold launch App Open (within first 14s of session)
                if !self.coldAppOpenConsumed && Date().timeIntervalSince(self.coldLaunchDate) <= 14.0 {
                    self.tryPresentAppOpenAd(isColdStart: true)
                }
            }
        }
        #endif
    }

    private func tryPresentAppOpenAd(isColdStart: Bool) {
        #if canImport(GoogleMobileAds)
        guard !isAdFree, isAppActive, !isShowingFullscreenAd else { return }
        if let last = lastAppOpenShownAt, Date().timeIntervalSince(last) < fullscreenCooldownSec {
            return
        }
        if let lastInt = lastInterstitialShownAt, Date().timeIntervalSince(lastInt) < 20.0 {
            return
        }
        guard let ad = appOpenAd, let rootVC = topRootViewController() else {
            preloadAppOpenAd()
            return
        }
        if isColdStart { coldAppOpenConsumed = true }
        lastAppOpenShownAt = Date()
        isShowingFullscreenAd = true
        appOpenAd = nil
        ad.present(fromRootViewController: rootVC)
        #endif
    }

    private func preloadInterstitialAd() {
        #if canImport(GoogleMobileAds)
        guard !isAdFree, sdkStarted, interstitialAd == nil, !isLoadingInterstitial else { return }
        isLoadingInterstitial = true
        GADInterstitialAd.load(withAdUnitID: interstitialUnitId, request: GADRequest()) { [weak self] ad, error in
            DispatchQueue.main.async {
                guard let self = self else { return }
                self.isLoadingInterstitial = false
                guard error == nil, let ad = ad, !self.isAdFree else { return }
                ad.fullScreenContentDelegate = self.fullscreenDelegateProxy
                self.interstitialAd = ad

                if !self.first35sInterstitialShown && self.activeUsageSeconds >= self.firstInterstitialUsageSec {
                    self.tryPresentInterstitialAd(isTimed35sTrigger: true)
                }
            }
        }
        #endif
    }

    private func tryPresentInterstitialAd(isTimed35sTrigger: Bool) {
        #if canImport(GoogleMobileAds)
        guard !isAdFree, isAppActive, !isShowingFullscreenAd else { return }
        if !isTimed35sTrigger && activeUsageSeconds < firstInterstitialUsageSec {
            return
        }
        if let last = lastInterstitialShownAt, Date().timeIntervalSince(last) < fullscreenCooldownSec {
            return
        }
        if let lastOpen = lastAppOpenShownAt, Date().timeIntervalSince(lastOpen) < 15.0 {
            return
        }
        guard let ad = interstitialAd, let rootVC = topRootViewController() else {
            preloadInterstitialAd()
            return
        }
        if isTimed35sTrigger { first35sInterstitialShown = true }
        lastInterstitialShownAt = Date()
        isShowingFullscreenAd = true
        interstitialAd = nil
        ad.present(fromRootViewController: rootVC)
        #endif
    }

    fileprivate func onFullscreenAdDismissed() {
        isShowingFullscreenAd = false
        preloadAppOpenAd()
        preloadInterstitialAd()
    }

    private func topRootViewController() -> UIViewController? {
        if let vc = bridge?.viewController, vc.presentedViewController == nil {
            return vc
        }
        return bridge?.viewController?.presentedViewController ?? bridge?.viewController
    }

    // MARK: - Multi-Slot Scroll-Synchronized Native Ads (2-3 per Screen)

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
        let yEnd = hostView.bounds.height - (isPadLayout ? max(safeBottom, bottomClipPts) : (safeBottom + max(62.0, bottomClipPts)))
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
              let rootVC = bridge?.viewController else { return }
        holder.isLoading = true
        let unitId = nativeUnitIds[holder.unitIndex % nativeUnitIds.count]
        let loader = GADAdLoader(
            adUnitID: unitId,
            rootViewController: rootVC,
            adTypes: [.native],
            options: nil
        )
        let delegate = NativeLoaderDelegate(owner: self, slotKey: holder.slotKey)
        holder.loader = loader
        holder.loaderDelegate = delegate
        loader.delegate = delegate
        loader.load(GADRequest())
    }

    fileprivate func didReceiveNativeAd(_ nativeAd: GADNativeAd, forSlot slotKey: String) {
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
        nativeAd: GADNativeAd,
        compact: Bool,
        dark: Bool,
        rtl: Bool,
        size: CGSize
    ) -> GADNativeAdView {
        let adView = GADNativeAdView(frame: CGRect(origin: .zero, size: size))
        adView.backgroundColor = dark
            ? UIColor(red: 21/255, green: 25/255, blue: 33/255, alpha: 1.0)
            : UIColor.white
        adView.layer.cornerRadius = 18
        adView.layer.borderWidth = 1
        adView.layer.borderColor = dark
            ? UIColor(white: 1.0, alpha: 0.10).cgColor
            : UIColor(red: 229/255, green: 231/255, blue: 235/255, alpha: 1.0).cgColor
        adView.clipsToBounds = true
        adView.semanticContentAttribute = rtl ? .forceRightToLeft : .forceLeftToRight

        let primaryText = dark ? UIColor(red: 241/255, green: 245/255, blue: 249/255, alpha: 1) : UIColor(red: 19/255, green: 23/255, blue: 34/255, alpha: 1)
        let secondaryText = dark ? UIColor(red: 148/255, green: 163/255, blue: 184/255, alpha: 1) : UIColor(red: 100/255, green: 116/255, blue: 139/255, alpha: 1)
        let goldColor = UIColor(red: 212/255, green: 175/255, blue: 55/255, alpha: 1)

        // Ad attribution badge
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
        cta.setTitleColor(UIColor(red: 17/255, green: 13/255, blue: 3/255, alpha: 1), for: .normal)
        cta.backgroundColor = goldColor
        cta.layer.cornerRadius = 10
        cta.isUserInteractionEnabled = false // GADNativeAdView handles touch directly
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
            let media = GADMediaView()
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
        call.resolve(["ok": true, "isAdFree": isAdFree])
    }

    @objc func setAdFree(_ call: CAPPluginCall) {
        let next = call.getBool("adFree") ?? false
        applyAdFreeState(next)
        call.resolve(["ok": true, "isAdFree": isAdFree])
    }

    @objc func notifyTabChanged(_ call: CAPPluginCall) {
        if !isSmokeTestMode && !isAdFree && first35sInterstitialShown {
            DispatchQueue.main.async { [weak self] in
                self?.tryPresentInterstitialAd(isTimed35sTrigger: false)
            }
        }
        call.resolve(["ok": true])
    }

    @objc func syncNativeSlots(_ call: CAPPluginCall) {
        guard !isSmokeTestMode, !isAdFree else {
            call.resolve(["ok": true, "suppressed": true])
            return
        }
        let rawSlots = call.getArray("slots") as? [[String: Any]] ?? []
        let theme = call.getString("theme") ?? "light"
        let rtl = call.getBool("isRtl") ?? true
        let topClip = CGFloat(call.getDouble("topClip") ?? 54.0)
        let bottomClip = CGFloat(call.getDouble("bottomClip") ?? 76.0)

        DispatchQueue.main.async { [weak self] in
            guard let self = self, !self.isAdFree else { return }
            self.isDarkTheme = (theme == "dark")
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

                if holder.nativeAd == nil && !holder.isLoading && self.sdkStarted {
                    self.loadNativeAd(for: holder)
                }
            }

            // Remove unmounted slots from previous tabs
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
}

private final class PassthroughOverlayView: UIView {
    override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        let hit = super.hitTest(point, with: event)
        return hit === self ? nil : hit
    }
}

#if canImport(GoogleMobileAds)
private final class NativeSlotHolder {
    let slotKey: String
    var unitIndex: Int
    var docX: CGFloat = 16
    var docY: CGFloat = 200
    var width: CGFloat = 340
    var height: CGFloat = 150
    var visible: Bool = true
    var isLoading: Bool = false
    var nativeAd: GADNativeAd?
    var adView: GADNativeAdView?
    var loader: GADAdLoader?
    var loaderDelegate: NativeLoaderDelegate?

    init(slotKey: String, unitIndex: Int) {
        self.slotKey = slotKey
        self.unitIndex = unitIndex
    }
}

private final class FullscreenDelegateProxy: NSObject, GADFullScreenContentDelegate {
    weak var owner: GPAdMobPlugin?
    init(owner: GPAdMobPlugin) {
        self.owner = owner
    }

    func adDidDismissFullScreenContent(_ ad: GADFullScreenPresentingAd) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onFullscreenAdDismissed()
        }
    }

    func ad(_ ad: GADFullScreenPresentingAd, didFailToPresentFullScreenContentWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            self?.owner?.onFullscreenAdDismissed()
        }
    }
}

private final class NativeLoaderDelegate: NSObject, GADNativeAdLoaderDelegate {
    weak var owner: GPAdMobPlugin?
    let slotKey: String

    init(owner: GPAdMobPlugin, slotKey: String) {
        self.owner = owner
        self.slotKey = slotKey
    }

    func adLoader(_ adLoader: GADAdLoader, didReceive nativeAd: GADNativeAd) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.owner?.didReceiveNativeAd(nativeAd, forSlot: self.slotKey)
        }
    }

    func adLoader(_ adLoader: GADAdLoader, didFailToReceiveAdWithError error: Error) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.owner?.didFailNativeAd(forSlot: self.slotKey)
        }
    }
}
#endif
