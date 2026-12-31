package com.goldpulselive.live.ads;

import android.app.Activity;
import android.app.Application;
import android.content.Context;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.DisplayMetrics;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.TextView;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.goldpulselive.live.BuildConfig;
import com.yandex.mobile.ads.appopenad.AppOpenAd;
import com.yandex.mobile.ads.appopenad.AppOpenAdEventListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoadListener;
import com.yandex.mobile.ads.appopenad.AppOpenAdLoader;
import com.yandex.mobile.ads.banner.BannerAdEventListener;
import com.yandex.mobile.ads.banner.BannerAdSize;
import com.yandex.mobile.ads.banner.BannerAdView;
import com.yandex.mobile.ads.common.AdBindingResult;
import com.yandex.mobile.ads.common.AdError;
import com.yandex.mobile.ads.common.AdRequest;
import com.yandex.mobile.ads.common.AdRequestError;
import com.yandex.mobile.ads.common.AdTheme;
import com.yandex.mobile.ads.common.ImpressionData;
import com.yandex.mobile.ads.common.YandexAds;
import com.yandex.mobile.ads.interstitial.InterstitialAd;
import com.yandex.mobile.ads.interstitial.InterstitialAdEventListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoadListener;
import com.yandex.mobile.ads.interstitial.InterstitialAdLoader;
import com.yandex.mobile.ads.nativeads.MediaView;
import com.yandex.mobile.ads.nativeads.NativeAd;
import com.yandex.mobile.ads.nativeads.NativeAdAssets;
import com.yandex.mobile.ads.nativeads.NativeAdEventListener;
import com.yandex.mobile.ads.nativeads.NativeAdLoadListener;
import com.yandex.mobile.ads.nativeads.NativeAdLoader;
import com.yandex.mobile.ads.nativeads.NativeAdView;
import com.yandex.mobile.ads.nativeads.NativeAdViewBinder;
import com.yandex.mobile.ads.rewarded.Reward;
import com.yandex.mobile.ads.rewarded.RewardedAd;
import com.yandex.mobile.ads.rewarded.RewardedAdEventListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoadListener;
import com.yandex.mobile.ads.rewarded.RewardedAdLoader;
import java.lang.ref.WeakReference;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Official Yandex Mobile Ads SDK 8.8.0 Hybrid Fallback Engine for GoldPulse Live (`com.goldpulselive.live`).
 * Isolated strictly to `play` flavor (`android/app/src/play/java/...`).
 * NEVER reuses any `R-M-20572516-*` units from `day.goldprice.app`!
 * Accepts live `R-M-*` Ad Unit IDs from `/api/ads/runtime-networks-config` so filling AdMob No-Fill
 * slots works immediately once `com.goldpulselive.live` units are added in `/admin`.
 */
@CapacitorPlugin(name = "GoldPriceYandexAds")
public class GoldPriceYandexAdsPlugin extends Plugin {
    private static final String LOG_TAG = "GoldPulseLiveYandex";

    public static final String DEMO_BANNER_UNIT_ID = "demo-banner-yandex";
    public static final String DEMO_NATIVE_UNIT_ID = "demo-native-content-yandex";
    public static final String DEMO_REWARDED_UNIT_ID = "demo-rewarded-yandex";
    public static final String DEMO_INTERSTITIAL_UNIT_ID = "demo-interstitial-yandex";
    public static final String DEMO_APP_OPEN_UNIT_ID = "demo-appopenad-yandex";

    public static final int YANDEX_ERROR_NO_FILL = 4;
    private static final int STICKY_BANNER_NATIVE_SAFETY_GAP_DP = 24;
    public static final long APP_OPEN_CACHE_MAX_AGE_MS = 4L * 60L * 60L * 1000L;
    public static final long APP_OPEN_MIN_BACKGROUND_MS = 30_000L;
    public static final long INTERSTITIAL_CACHE_MAX_AGE_MS = 55L * 60L * 1000L;
    public static final long REWARDED_CACHE_MAX_AGE_MS = 55L * 60L * 1000L;
    public static final long BACKOFF_DEFAULT_BASE_MS = 15_000L;
    public static final long BACKOFF_NO_FILL_BASE_MS = 30_000L;
    public static final long BACKOFF_MAX_MS = 300_000L;

    private static volatile WeakReference<GoldPriceYandexAdsPlugin> activeInstanceRef = new WeakReference<>(null);
    private static volatile boolean mandatoryUpdateBlocking = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService bgExecutor = Executors.newSingleThreadExecutor();
    private final AtomicBoolean sdkInitialized = new AtomicBoolean(false);
    private final AtomicBoolean sdkInitInFlight = new AtomicBoolean(false);
    private final AtomicBoolean lifecycleRegistered = new AtomicBoolean(false);

    private volatile boolean pendingDelegatedColdStartShow = false;
    private volatile long pendingDelegatedColdStartDeadlineMs = 0L;

    private volatile String runtimeAppId = "";
    private volatile String runtimeBannerUnitId = "";
    private volatile String runtimeNativeUnitId = "";
    private volatile String runtimeInterstitialUnitId = "";
    private volatile String runtimeRewardedUnitId = "";
    private volatile String runtimeAppOpenUnitId = "";

    private volatile boolean yandexRuntimeEnabled = true;
    private volatile boolean ownershipVerified = false;
    private volatile boolean useDemoUnits = false;
    private volatile boolean nonPersonalizedOnly = false;
    private volatile boolean adsAllowedByRoute = true;
    private volatile boolean premiumAdFree = false;
    private volatile boolean isLightTheme = false;
    private volatile boolean imeVisible = false;
    private volatile boolean isShowingFullScreenAd = false;
    private volatile boolean rewardedFlowActive = false;
    private volatile String adLabelLanguage = "ar";

    private volatile long runtimeInterstitialCooldownMs = 60_000L;
    private volatile int runtimeInterstitialMaxPerSession = 8;
    private volatile long runtimeAppOpenCooldownMs = 240_000L;
    private volatile long runtimeRewardedGraceMs = 90_000L;

    private FrameLayout adOverlayClipContainer = null;
    private int topClipPx = 0;
    private int bottomClipPx = 0;

    // Banner state
    private BannerAdView bannerAdView = null;
    private FrameLayout bannerWrapper = null;
    private boolean bannerVisible = false;
    private boolean bannerLoaded = false;
    private boolean bannerLoading = false;
    private boolean bannerPinnedBottom = true;
    private int bannerViewportTopPx = 0;
    private int bannerDocLeftPx = 0;
    private int bannerDocTopPx = 0;
    private int bannerWidthDp = 320;
    private int bannerMeasuredHeightDp = 60;
    private long bannerLoadGeneration = 0L;
    private long bannerRequestStartedAtMs = 0L;
    private long bannerLoadedAtMs = 0L;
    private int bannerConsecutiveFailures = 0;
    private long bannerNextAllowedLoadAtMs = 0L;
    private String bannerSlotKey = "";
    private String bannerVariant = "banner";
    private String bannerLastStatus = "idle";

    // Native state
    private NativeAd activeNativeAd = null;
    private NativeAdLoader nativeAdLoader = null;
    private NativeAdView nativeAdView = null;
    private TextView nativeHeadlineRef = null;
    private TextView nativeDomainRef = null;
    private TextView nativeBodyRef = null;
    private TextView nativeBadgeRef = null;
    private Button nativeCtaRef = null;
    private boolean nativeVisible = false;
    private boolean nativeLoaded = false;
    private boolean nativeLoading = false;
    private int nativeDocLeftPx = 0;
    private int nativeDocTopPx = 0;
    private int nativeWidthPx = 0;
    private int nativeMeasuredHeightDp = 228;
    private long nativeLoadGeneration = 0L;
    private long nativeRequestStartedAtMs = 0L;
    private long nativeLoadedAtMs = 0L;
    private int nativeConsecutiveFailures = 0;
    private long nativeNextAllowedLoadAtMs = 0L;
    private String nativeSlotKey = "";
    private String nativeVariant = "native";
    private String nativeLastStatus = "idle";

    // Interstitial, Rewarded, App Open state
    private InterstitialAdLoader interstitialLoader = null;
    private InterstitialAd interstitialAd = null;
    private boolean interstitialLoading = false;
    private long interstitialRequestStartedAtMs = 0L;
    private long interstitialLoadedAtMs = 0L;
    private int interstitialFailures = 0;
    private long interstitialNextAllowedLoadAtMs = 0L;
    private int interstitialShownCount = 0;
    private String interstitialLastStatus = "idle";

    private RewardedAdLoader rewardedLoader = null;
    private RewardedAd rewardedAd = null;
    private boolean rewardedLoading = false;
    private long rewardedRequestStartedAtMs = 0L;
    private long rewardedLoadedAtMs = 0L;
    private int rewardedFailures = 0;
    private long rewardedNextAllowedLoadAtMs = 0L;
    private long lastRewardedCompletedAtMs = 0L;
    private String rewardedLastStatus = "idle";
    private final List<Runnable> pendingRewardedCallbacks = new ArrayList<>();

    private AppOpenAdLoader appOpenLoader = null;
    private AppOpenAd appOpenAd = null;
    private boolean appOpenLoading = false;
    private long appOpenRequestStartedAtMs = 0L;
    private long appOpenLoadedAtMs = 0L;
    private int appOpenFailures = 0;
    private long appOpenNextAllowedLoadAtMs = 0L;
    private String appOpenLastStatus = "idle";

    private long lastFullScreenAdShownAtMs = 0L;
    private long appWentBackgroundAtMs = 0L;
    private int activeStartedCount = 0;

    private static final Pattern REVENUE_USD_PATTERN = Pattern.compile(
        "\"(?:revenueUSD|revenue)\"\\s*:\\s*\"?([0-9]+(?:\\.[0-9]+)?(?:[eE][+-]?[0-9]+)?)\"?"
    );

    public static boolean isValidYandexProdUnit(@Nullable String unitId) {
        if (unitId == null) return false;
        String clean = unitId.trim();
        if (clean.isEmpty() || GoldPriceAdMobPlugin.isForbiddenSiblingId(clean)) return false;
        return clean.matches("^R-M-\\d+-\\d+$");
    }

    public static void setMandatoryUpdateBlocking(boolean blocking) {
        mandatoryUpdateBlocking = blocking;
        GoldPriceYandexAdsPlugin inst = activeInstanceRef.get();
        if (inst != null && blocking) {
            inst.mainHandler.post(inst::clearAllCachedAdsOnUi);
        }
    }

    public static void onWebViewScrolledStatic(int scrollY) {
        GoldPriceYandexAdsPlugin inst = activeInstanceRef.get();
        if (inst != null && inst.yandexRuntimeEnabled) {
            inst.repositionInFlowViewsWithScrollY(scrollY);
        }
    }

    public static void onPrimaryAdMobAppOpenFailedStatic(boolean isColdStart) {
        GoldPriceYandexAdsPlugin inst = activeInstanceRef.get();
        if (inst == null || !inst.yandexRuntimeEnabled) return;
        inst.mainHandler.post(() -> {
            if (
                !inst.isEffectiveAdsAllowed() ||
                inst.imeVisible ||
                inst.isShowingFullScreenAd ||
                GoldPriceAdMobPlugin.isShowingFullScreenAdStatic()
            ) {
                return;
            }
            if (inst.resolveEffectiveUnitId("app_open").isEmpty()) return;
            if (isColdStart) {
                if (inst.appOpenAd != null) {
                    inst.showReadyAppOpenNow(true);
                } else {
                    inst.pendingDelegatedColdStartShow = true;
                    inst.pendingDelegatedColdStartDeadlineMs = System.currentTimeMillis() + 6_500L;
                    inst.preloadAppOpenInternal();
                }
            } else {
                inst.maybeShowAppOpenOnWarmResume();
            }
        });
    }

    @Override
    public void load() {
        super.load();
        activeInstanceRef = new WeakReference<>(this);
        Context ctx = getContext();
        useDemoUnits = isAppDebuggable(ctx) || GoldPriceAdMobPlugin.isEmulatorBuild();
        registerAppLifecycleCallbacksIfNeeded();
    }

    private boolean isEffectiveAdsAllowed() {
        return (
            BuildConfig.ENABLE_YANDEX_ADS &&
            !mandatoryUpdateBlocking &&
            !premiumAdFree &&
            yandexRuntimeEnabled &&
            adsAllowedByRoute
        );
    }

    private String resolveEffectiveUnitId(@NonNull String format) {
        String key = format.trim().toLowerCase(Locale.US);
        switch (key) {
            case "banner":
            case "medium_rectangle":
            case "mrec":
                if (useDemoUnits) return DEMO_BANNER_UNIT_ID;
                return isValidYandexProdUnit(runtimeBannerUnitId) ? runtimeBannerUnitId : "";
            case "native":
            case "native_banner":
                if (useDemoUnits) return DEMO_NATIVE_UNIT_ID;
                return isValidYandexProdUnit(runtimeNativeUnitId) ? runtimeNativeUnitId : "";
            case "rewarded":
            case "rewarded_video":
                if (useDemoUnits) return DEMO_REWARDED_UNIT_ID;
                return isValidYandexProdUnit(runtimeRewardedUnitId) ? runtimeRewardedUnitId : "";
            case "interstitial":
                if (useDemoUnits) return DEMO_INTERSTITIAL_UNIT_ID;
                return isValidYandexProdUnit(runtimeInterstitialUnitId) ? runtimeInterstitialUnitId : "";
            case "app_open":
            case "appopen":
                if (useDemoUnits) return DEMO_APP_OPEN_UNIT_ID;
                return isValidYandexProdUnit(runtimeAppOpenUnitId) ? runtimeAppOpenUnitId : "";
            default:
                return "";
        }
    }

    private void applyUnitOverridesFromCall(@NonNull PluginCall call) {
        String appId = call.getString("appId", null);
        if (appId != null && !GoldPriceAdMobPlugin.isForbiddenSiblingId(appId)) {
            runtimeAppId = appId.trim();
        }
        String b = call.getString("bannerUnitId", null);
        if (b != null) runtimeBannerUnitId = isValidYandexProdUnit(b) ? b.trim() : "";
        String n = call.getString("nativeUnitId", null);
        if (n != null) runtimeNativeUnitId = isValidYandexProdUnit(n) ? n.trim() : "";
        String inter = call.getString("interstitialUnitId", null);
        if (inter != null) runtimeInterstitialUnitId = isValidYandexProdUnit(inter) ? inter.trim() : "";
        String rwd = call.getString("rewardedUnitId", null);
        if (rwd != null) runtimeRewardedUnitId = isValidYandexProdUnit(rwd) ? rwd.trim() : "";
        String ao = call.getString("appOpenUnitId", null);
        if (ao != null) runtimeAppOpenUnitId = isValidYandexProdUnit(ao) ? ao.trim() : "";
    }

    private boolean hasAnyConfiguredUnit() {
        return (
            useDemoUnits ||
            !resolveEffectiveUnitId("banner").isEmpty() ||
            !resolveEffectiveUnitId("native").isEmpty() ||
            !resolveEffectiveUnitId("interstitial").isEmpty() ||
            !resolveEffectiveUnitId("rewarded").isEmpty() ||
            !resolveEffectiveUnitId("app_open").isEmpty()
        );
    }

    @PluginMethod
    public void initialize(PluginCall call) {
        final Context ctx = getContext();
        if (ctx == null) {
            call.reject("Android context unavailable");
            return;
        }
        boolean requestedTestMode = Boolean.TRUE.equals(call.getBoolean("testMode", false));
        ownershipVerified = Boolean.TRUE.equals(call.getBoolean("ownershipVerified", false));
        yandexRuntimeEnabled = Boolean.TRUE.equals(call.getBoolean("yandexEnabled", true));
        nonPersonalizedOnly = Boolean.TRUE.equals(call.getBoolean("nonPersonalizedOnly", false));
        isLightTheme = Boolean.TRUE.equals(call.getBoolean("isLightTheme", false));
        adsAllowedByRoute = Boolean.TRUE.equals(call.getBoolean("adsAllowed", true));
        premiumAdFree = Boolean.TRUE.equals(call.getBoolean("premiumAdFree", false));
        adLabelLanguage = GoldPriceAdMobPlugin.normalizeAdLanguage(call.getString("language", "ar"));

        runtimeInterstitialCooldownMs = Math.max(30L, call.getInt("interstitialCooldownSec", 60)) * 1000L;
        runtimeInterstitialMaxPerSession = Math.max(1, call.getInt("interstitialMaxPerSession", 8));
        runtimeAppOpenCooldownMs = Math.max(60L, call.getInt("appOpenCooldownSec", 240)) * 1000L;
        runtimeRewardedGraceMs = Math.max(30L, call.getInt("rewardedGraceSec", 90)) * 1000L;

        useDemoUnits = isAppDebuggable(ctx) || GoldPriceAdMobPlugin.isEmulatorBuild() || requestedTestMode;
        applyUnitOverridesFromCall(call);

        if (!BuildConfig.ENABLE_YANDEX_ADS || !yandexRuntimeEnabled || !hasAnyConfiguredUnit()) {
            mainHandler.post(() -> call.resolve(buildDiagnosticsJson()));
            return;
        }

        ensureSdkInitializedAsync(ctx, () -> call.resolve(buildDiagnosticsJson()));
    }

    private void ensureSdkInitializedAsync(@NonNull Context ctx, @Nullable Runnable onReady) {
        mainHandler.post(() -> {
            attachOverlayIfNeeded();
            applyYandexPrivacySettings();
            if (sdkInitialized.get()) {
                if (onReady != null) onReady.run();
                return;
            }
            if (!sdkInitInFlight.compareAndSet(false, true)) {
                if (onReady != null) mainHandler.postDelayed(onReady, 500L);
                return;
            }
            final AtomicBoolean callbackFired = new AtomicBoolean(false);
            mainHandler.postDelayed(() -> {
                if (callbackFired.compareAndSet(false, true) && onReady != null) {
                    onReady.run();
                }
            }, 5_000L);

            bgExecutor.execute(() -> {
                try {
                    YandexAds.initialize(ctx.getApplicationContext(), () -> {
                        sdkInitInFlight.set(false);
                        sdkInitialized.set(true);
                        mainHandler.postDelayed(() -> {
                            if (isEffectiveAdsAllowed() && !resolveEffectiveUnitId("app_open").isEmpty()) {
                                preloadAppOpenInternal();
                            }
                        }, 200L);
                        if (callbackFired.compareAndSet(false, true) && onReady != null) {
                            mainHandler.post(onReady);
                        }
                    });
                } catch (Throwable t) {
                    sdkInitInFlight.set(false);
                    if (callbackFired.compareAndSet(false, true) && onReady != null) {
                        mainHandler.post(onReady);
                    }
                }
            });
        });
    }

    private void applyYandexPrivacySettings() {
        try {
            YandexAds.setLocationTracking(false);
            YandexAds.setAgeRestricted(false);
            YandexAds.setUserConsent(!nonPersonalizedOnly);
        } catch (Throwable ignored) {}
    }

    @PluginMethod
    public void setConfig(PluginCall call) {
        Boolean nextEnabled = call.getBoolean("yandexEnabled", null);
        if (nextEnabled != null) yandexRuntimeEnabled = nextEnabled;
        Boolean nextVerified = call.getBoolean("ownershipVerified", null);
        if (nextVerified != null) ownershipVerified = nextVerified;
        Boolean nextPremium = call.getBoolean("premiumAdFree", null);
        if (nextPremium != null) premiumAdFree = nextPremium;

        Integer interCd = call.getInt("interstitialCooldownSec", null);
        if (interCd != null) runtimeInterstitialCooldownMs = Math.max(30L, interCd) * 1000L;
        Integer interMax = call.getInt("interstitialMaxPerSession", null);
        if (interMax != null) runtimeInterstitialMaxPerSession = Math.max(1, interMax);
        Integer appOpenCd = call.getInt("appOpenCooldownSec", null);
        if (appOpenCd != null) runtimeAppOpenCooldownMs = Math.max(60L, appOpenCd) * 1000L;
        Integer rwdGrace = call.getInt("rewardedGraceSec", null);
        if (rwdGrace != null) runtimeRewardedGraceMs = Math.max(30L, rwdGrace) * 1000L;

        applyUnitOverridesFromCall(call);
        Context ctx = getContext();

        mainHandler.post(() -> {
            if (!isEffectiveAdsAllowed()) {
                clearAllCachedAdsOnUi();
                call.resolve(buildDiagnosticsJson());
            } else if (ctx != null && hasAnyConfiguredUnit() && !sdkInitialized.get()) {
                ensureSdkInitializedAsync(ctx, () -> call.resolve(buildDiagnosticsJson()));
            } else {
                call.resolve(buildDiagnosticsJson());
            }
        });
    }

    @PluginMethod
    public void updateConsentPreferences(PluginCall call) {
        nonPersonalizedOnly = Boolean.TRUE.equals(call.getBoolean("nonPersonalizedOnly", false));
        mainHandler.post(() -> {
            applyYandexPrivacySettings();
            call.resolve(new JSObject().put("nonPersonalizedOnly", nonPersonalizedOnly));
        });
    }

    @PluginMethod
    public void setRouteAndOverlayState(PluginCall call) {
        adsAllowedByRoute = Boolean.TRUE.equals(call.getBoolean("adsAllowed", true));
        isLightTheme = Boolean.TRUE.equals(call.getBoolean("isLightTheme", false));
        int nextTopDp = Math.max(0, call.getInt("topClipDp", 0));
        int nextBottomDp = Math.max(0, call.getInt("bottomClipDp", 0));
        String lang = call.getString("language", null);
        if (lang != null) adLabelLanguage = GoldPriceAdMobPlugin.normalizeAdLanguage(lang);

        mainHandler.post(() -> {
            float density = getDensity();
            topClipPx = Math.round(nextTopDp * density);
            bottomClipPx = Math.round(nextBottomDp * density);
            updateOverlayClipBoundsOnUi();
            if (!isEffectiveAdsAllowed()) {
                setBannerVisibilityOnUi(false);
                setNativeVisibilityOnUi(false);
            } else {
                applyThemeToNativeAdView();
                repositionInFlowViewsOnUi();
            }
            call.resolve(buildDiagnosticsJson());
        });
    }

    // =========================================================================
    // 1. BANNER FALLBACK
    // =========================================================================
    @PluginMethod
    public void updateBannerSlot(PluginCall call) {
        final String unitId = resolveEffectiveUnitId("banner");
        if (!isEffectiveAdsAllowed() || imeVisible || unitId.isEmpty()) {
            mainHandler.post(() -> setBannerVisibilityOnUi(false));
            call.resolve(new JSObject().put("visible", false).put("status", unitId.isEmpty() ? "unconfigured" : "hidden"));
            return;
        }
        int viewportLeftDp = Math.max(0, call.getInt("viewportLeftDp", 0));
        int viewportTopDp = call.getInt("viewportTopDp", 0);
        Integer docLeftDpObj = call.getInt("docLeftDp", null);
        Integer docTopDpObj = call.getInt("docTopDp", null);
        int requestedWidthDp = Math.max(200, call.getInt("widthDp", 320));
        int topClipDpVal = Math.max(0, call.getInt("topClipDp", 0));
        int bottomClipDpVal = Math.max(0, call.getInt("bottomClipDp", 0));
        String slotKey = GoldPriceAdMobPlugin.normalizeSlotKey(call.getString("slotKey", null));
        String requestedVariant = GoldPriceAdMobPlugin.normalizeBannerVariant(call.getString("variant", null));
        boolean requestedPinnedBottom = Boolean.TRUE.equals(call.getBoolean("pinnedBottom", true));

        mainHandler.post(() -> {
            attachOverlayIfNeeded();
            if (adOverlayClipContainer == null || getBridge() == null || getBridge().getWebView() == null) {
                call.resolve(new JSObject().put("visible", false));
                return;
            }
            float density = getDensity();
            WebView wv = getBridge().getWebView();
            int availableWidthDp = wv.getWidth() > 0 ? Math.max(200, Math.round(wv.getWidth() / density)) : requestedWidthDp;
            int widthDp = Math.min(requestedWidthDp, availableWidthDp);

            topClipPx = Math.round(topClipDpVal * density);
            bottomClipPx = Math.round(bottomClipDpVal * density);
            updateOverlayClipBoundsOnUi();

            int webScrollY = wv.getScrollY();
            bannerPinnedBottom = requestedPinnedBottom;
            bannerViewportTopPx = Math.round(viewportTopDp * density);
            bannerDocLeftPx = docLeftDpObj != null ? Math.max(0, Math.round(docLeftDpObj * density)) : Math.round(viewportLeftDp * density);
            bannerDocTopPx = docTopDpObj != null ? Math.round(docTopDpObj * density) : (bannerViewportTopPx + webScrollY);
            bannerVisible = true;

            ensureBannerCreatedAndLoaded(widthDp, slotKey, requestedVariant);
            repositionInFlowViewsOnUi();
            JSObject out = buildDiagnosticsJson();
            out.put("visible", bannerLoaded && isEffectiveAdsAllowed() && !imeVisible);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void hideBannerSlot(PluginCall call) {
        mainHandler.post(() -> setBannerVisibilityOnUi(false));
        call.resolve(new JSObject().put("hidden", true));
    }

    private void ensureBannerCreatedAndLoaded(int widthDp, @NonNull String incomingSlotKey, @NonNull String cleanVariant) {
        Activity activity = getActivity();
        String adUnit = resolveEffectiveUnitId(cleanVariant);
        if (activity == null || adOverlayClipContainer == null || !sdkInitialized.get() || adUnit.isEmpty() || !isNetworkConnected(activity)) {
            return;
        }
        boolean variantChanged = !cleanVariant.equals(bannerVariant);
        boolean slotChanged = GoldPriceAdMobPlugin.shouldReloadForSlotKey(bannerSlotKey, incomingSlotKey);
        boolean widthChanged = !"medium_rectangle".equals(cleanVariant) && Math.abs(bannerWidthDp - widthDp) > 24;

        if (bannerAdView != null && bannerLoaded && !variantChanged && !widthChanged && !slotChanged) {
            emitSafeEvent(
                "bannerAdLoaded",
                new JSObject()
                    .put("adUnitId", adUnit)
                    .put("slotKey", bannerSlotKey)
                    .put("variant", bannerVariant)
                    .put("renderedHeightDp", bannerMeasuredHeightDp)
                    .put("mediationAdapter", "yandex")
            );
            return;
        }
        if (bannerLoading && !variantChanged && !widthChanged) return;
        long nowMs = System.currentTimeMillis();
        if (bannerNextAllowedLoadAtMs > nowMs && bannerAdView == null) return;

        destroyBannerInternal();
        boolean isMrec = "medium_rectangle".equals(cleanVariant) && widthDp >= 300;
        bannerWidthDp = widthDp;
        bannerVariant = isMrec ? "medium_rectangle" : "banner";
        if (!incomingSlotKey.isEmpty()) bannerSlotKey = incomingSlotKey;

        final long reqGen = ++bannerLoadGeneration;
        final String loadSlotKey = bannerSlotKey;
        final String loadVariant = bannerVariant;
        final BannerAdSize targetSize = isMrec ? BannerAdSize.inline(activity, 300, 250) : BannerAdSize.sticky(activity, widthDp);

        bannerWrapper = new FrameLayout(activity);
        bannerAdView = new BannerAdView(activity);
        bannerAdView.setAdSize(targetSize);
        bannerAdView.setBannerAdEventListener(new BannerAdEventListener() {
            @Override
            public void onAdLoaded() {
                if (reqGen != bannerLoadGeneration) return;
                bannerLoading = false;
                bannerConsecutiveFailures = 0;
                bannerNextAllowedLoadAtMs = 0L;
                bannerLoaded = true;
                bannerLoadedAtMs = System.currentTimeMillis();
                bannerLastStatus = "loaded";
                int hDp = targetSize.getHeight(activity) > 0 ? targetSize.getHeight(activity) : (isMrec ? 250 : 60);
                bannerMeasuredHeightDp = hDp;
                boolean showNow = bannerVisible && isEffectiveAdsAllowed() && !imeVisible;
                if (bannerWrapper != null) {
                    bannerWrapper.setAlpha(showNow ? 1f : 0f);
                    bannerWrapper.setVisibility(showNow ? View.VISIBLE : View.GONE);
                }
                emitSafeEvent(
                    "bannerAdLoaded",
                    new JSObject()
                        .put("adUnitId", adUnit)
                        .put("slotKey", loadSlotKey)
                        .put("variant", loadVariant)
                        .put("renderedHeightDp", hDp)
                        .put("mediationAdapter", "yandex")
                );
                repositionInFlowViewsOnUi();
            }

            @Override
            public void onAdFailedToLoad(@NonNull AdRequestError error) {
                if (reqGen != bannerLoadGeneration) return;
                bannerLoading = false;
                bannerLoaded = false;
                bannerConsecutiveFailures += 1;
                bannerNextAllowedLoadAtMs =
                    System.currentTimeMillis() + GoldPriceAdMobPlugin.computeFailureBackoffMs(bannerConsecutiveFailures, error.getCode());
                bannerLastStatus = "failed:" + error.getCode();
                if (bannerWrapper != null) bannerWrapper.setVisibility(View.GONE);
                emitSafeEvent(
                    "bannerAdFailed",
                    new JSObject()
                        .put("message", error.getDescription())
                        .put("code", error.getCode())
                        .put("slotKey", loadSlotKey)
                        .put("variant", loadVariant)
                );
            }

            @Override
            public void onAdClicked() {}

            @Override
            public void onImpression(@Nullable ImpressionData impressionData) {
                if (reqGen != bannerLoadGeneration) return;
                double rev = parseRevenueUsd(impressionData != null ? impressionData.getRawData() : null, adUnit);
                emitDiagnostic("ad_impression_recorded", loadVariant, adUnit, loadSlotKey, rev, null);
            }
        });

        bannerWrapper.addView(bannerAdView, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        FrameLayout.LayoutParams wrapLp = new FrameLayout.LayoutParams(
            Math.round(widthDp * getDensity()),
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        wrapLp.gravity = Gravity.TOP | Gravity.LEFT;
        wrapLp.leftMargin = bannerDocLeftPx;
        adOverlayClipContainer.addView(bannerWrapper, wrapLp);
        bannerWrapper.setAlpha(0f);
        bannerWrapper.setVisibility(View.VISIBLE);

        bannerLoading = true;
        bannerRequestStartedAtMs = nowMs;
        bannerLastStatus = "loading";
        bannerAdView.loadAd(buildYandexAdRequest(adUnit));
    }

    private void setBannerVisibilityOnUi(boolean visible) {
        bannerVisible = visible && isEffectiveAdsAllowed();
        if (bannerWrapper != null) {
            boolean showNow = bannerVisible && bannerLoaded && !imeVisible;
            bannerWrapper.setAlpha(showNow ? 1f : 0f);
            bannerWrapper.setVisibility(showNow ? View.VISIBLE : View.GONE);
        }
    }

    private void destroyBannerInternal() {
        bannerLoading = false;
        bannerLoaded = false;
        if (bannerAdView != null) {
            try {
                bannerAdView.destroy();
            } catch (Throwable ignored) {}
            bannerAdView = null;
        }
        if (bannerWrapper != null && bannerWrapper.getParent() instanceof ViewGroup) {
            ((ViewGroup) bannerWrapper.getParent()).removeView(bannerWrapper);
        }
        bannerWrapper = null;
    }

    // =========================================================================
    // 2. NATIVE FALLBACK (IVT Click Protection + >= 24dp Gap)
    // =========================================================================
    @PluginMethod
    public void updateNativeSlot(PluginCall call) {
        final String unitId = resolveEffectiveUnitId("native");
        if (!isEffectiveAdsAllowed() || imeVisible || unitId.isEmpty()) {
            mainHandler.post(() -> setNativeVisibilityOnUi(false));
            call.resolve(new JSObject().put("visible", false).put("status", unitId.isEmpty() ? "unconfigured" : "hidden"));
            return;
        }
        String requestedVariant = GoldPriceAdMobPlugin.normalizeNativeVariant(call.getString("variant", null));
        int viewportLeftDp = Math.max(0, call.getInt("viewportLeftDp", 0));
        int viewportTopDp = call.getInt("viewportTopDp", 0);
        Integer docLeftDpObj = call.getInt("docLeftDp", null);
        Integer docTopDpObj = call.getInt("docTopDp", null);
        int requestedWidthDp = Math.max(200, call.getInt("widthDp", 320));
        int topClipDpVal = Math.max(0, call.getInt("topClipDp", 0));
        int bottomClipDpVal = Math.max(0, call.getInt("bottomClipDp", 0));
        String slotKey = GoldPriceAdMobPlugin.normalizeSlotKey(call.getString("slotKey", null));
        String incomingLang = call.getString("language", null);

        mainHandler.post(() -> {
            if (incomingLang != null) adLabelLanguage = GoldPriceAdMobPlugin.normalizeAdLanguage(incomingLang);
            attachOverlayIfNeeded();
            if (adOverlayClipContainer == null || getBridge() == null || getBridge().getWebView() == null) {
                call.resolve(new JSObject().put("visible", false));
                return;
            }
            float density = getDensity();
            WebView wv = getBridge().getWebView();
            int availableWidthDp = wv.getWidth() > 0 ? Math.max(200, Math.round(wv.getWidth() / density)) : requestedWidthDp;
            int widthDp = Math.min(requestedWidthDp, availableWidthDp);

            topClipPx = Math.round(topClipDpVal * density);
            bottomClipPx = Math.round(bottomClipDpVal * density);
            updateOverlayClipBoundsOnUi();

            int webScrollY = wv.getScrollY();
            nativeDocLeftPx = docLeftDpObj != null ? Math.max(0, Math.round(docLeftDpObj * density)) : Math.round(viewportLeftDp * density);
            nativeDocTopPx = docTopDpObj != null ? Math.round(docTopDpObj * density) : (Math.round(viewportTopDp * density) + webScrollY);
            nativeWidthPx = Math.round(widthDp * density);
            nativeVisible = true;

            ensureNativeLoaded(slotKey, requestedVariant);
            repositionInFlowViewsOnUi();
            JSObject out = buildDiagnosticsJson();
            out.put("visible", nativeLoaded && isEffectiveAdsAllowed() && !imeVisible);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void hideNativeSlot(PluginCall call) {
        mainHandler.post(() -> setNativeVisibilityOnUi(false));
        call.resolve(new JSObject().put("hidden", true));
    }

    private void ensureNativeLoaded(@NonNull String incomingSlotKey, @NonNull String cleanVariant) {
        Activity activity = getActivity();
        String adUnit = resolveEffectiveUnitId(cleanVariant);
        if (activity == null || adOverlayClipContainer == null || !sdkInitialized.get() || adUnit.isEmpty() || !isNetworkConnected(activity)) {
            return;
        }
        boolean slotChanged = GoldPriceAdMobPlugin.shouldReloadForSlotKey(nativeSlotKey, incomingSlotKey);
        if (nativeLoaded && nativeAdView != null && !slotChanged) {
            applyThemeToNativeAdView();
            emitSafeEvent(
                "nativeAdLoaded",
                new JSObject()
                    .put("adUnitId", adUnit)
                    .put("slotKey", nativeSlotKey)
                    .put("variant", cleanVariant)
                    .put("renderedHeightDp", nativeMeasuredHeightDp)
                    .put("mediationAdapter", "yandex")
            );
            return;
        }
        if (nativeLoading) return;
        long nowMs = System.currentTimeMillis();
        if (nativeNextAllowedLoadAtMs > nowMs && !nativeLoaded) return;

        if (slotChanged) destroyNativeInternal();
        nativeVariant = cleanVariant;
        if (!incomingSlotKey.isEmpty()) nativeSlotKey = incomingSlotKey;

        final long reqGen = ++nativeLoadGeneration;
        final String loadSlotKey = nativeSlotKey;
        final String loadVariant = cleanVariant;
        nativeLoading = true;
        nativeRequestStartedAtMs = nowMs;
        nativeLastStatus = "loading";

        nativeAdLoader = new NativeAdLoader(activity);
        nativeAdLoader.loadAd(buildYandexAdRequest(adUnit), new NativeAdLoadListener() {
            @Override
            public void onAdLoaded(@NonNull NativeAd ad) {
                if (reqGen != nativeLoadGeneration || activity.isDestroyed() || activity.isFinishing()) return;
                mainHandler.post(() -> {
                    nativeLoading = false;
                    int boundHeightDp = bindYandexNativeAdToCard(activity, ad, loadVariant, adUnit, loadSlotKey, reqGen);
                    if (boundHeightDp <= 0) {
                        nativeLoaded = false;
                        nativeLastStatus = "bind_failed";
                        return;
                    }
                    nativeConsecutiveFailures = 0;
                    nativeNextAllowedLoadAtMs = 0L;
                    nativeMeasuredHeightDp = boundHeightDp;
                    nativeLoaded = true;
                    nativeLoadedAtMs = System.currentTimeMillis();
                    nativeLastStatus = "loaded";
                    if (nativeAdView != null) {
                        nativeAdView.setVisibility(nativeVisible && isEffectiveAdsAllowed() && !imeVisible ? View.VISIBLE : View.GONE);
                    }
                    emitSafeEvent(
                        "nativeAdLoaded",
                        new JSObject()
                            .put("adUnitId", adUnit)
                            .put("slotKey", loadSlotKey)
                            .put("variant", loadVariant)
                            .put("renderedHeightDp", boundHeightDp)
                            .put("mediationAdapter", "yandex")
                    );
                });
            }

            @Override
            public void onAdFailedToLoad(@NonNull AdRequestError error) {
                if (reqGen != nativeLoadGeneration) return;
                nativeLoading = false;
                nativeLoaded = false;
                nativeConsecutiveFailures += 1;
                nativeNextAllowedLoadAtMs =
                    System.currentTimeMillis() + GoldPriceAdMobPlugin.computeFailureBackoffMs(nativeConsecutiveFailures, error.getCode());
                nativeLastStatus = "failed:" + error.getCode();
                emitSafeEvent(
                    "nativeAdFailed",
                    new JSObject()
                        .put("message", error.getDescription())
                        .put("code", error.getCode())
                        .put("slotKey", loadSlotKey)
                        .put("variant", loadVariant)
                );
            }
        });
    }

    private int bindYandexNativeAdToCard(
        @NonNull Activity activity,
        @NonNull NativeAd ad,
        @NonNull String variant,
        @NonNull String adUnit,
        @NonNull String slotKey,
        long reqGen
    ) {
        destroyNativeInternal();
        activeNativeAd = ad;
        float density = getDensity();
        int pad = Math.round(9f * density);

        NativeAdView root = new NativeAdView(activity);
        root.setPadding(pad, pad, pad, pad);

        LinearLayout col = new LinearLayout(activity);
        col.setOrientation(LinearLayout.VERTICAL);
        root.addView(col, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        LinearLayout metaRow = new LinearLayout(activity);
        metaRow.setOrientation(LinearLayout.HORIZONTAL);
        metaRow.setGravity(Gravity.CENTER_VERTICAL);
        col.addView(metaRow, new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));

        TextView badgeView = new TextView(activity);
        badgeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9f);
        badgeView.setTypeface(Typeface.DEFAULT_BOLD);
        badgeView.setPadding(Math.round(5f * density), Math.round(1f * density), Math.round(5f * density), Math.round(1f * density));
        LinearLayout.LayoutParams badgeLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        badgeLp.rightMargin = Math.round(5f * density);
        metaRow.addView(badgeView, badgeLp);

        TextView sponsoredView = new TextView(activity);
        sponsoredView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
        sponsoredView.setMaxLines(1);
        metaRow.addView(sponsoredView, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView ageView = new TextView(activity);
        ageView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
        ageView.setPadding(Math.round(4f * density), 0, Math.round(4f * density), 0);
        metaRow.addView(ageView);

        ImageView feedbackView = new ImageView(activity);
        int fbSize = Math.round(18f * density);
        metaRow.addView(feedbackView, new LinearLayout.LayoutParams(fbSize, fbSize));

        LinearLayout headerRow = new LinearLayout(activity);
        headerRow.setOrientation(LinearLayout.HORIZONTAL);
        headerRow.setGravity(Gravity.CENTER_VERTICAL);
        LinearLayout.LayoutParams hrLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        hrLp.topMargin = Math.round(4f * density);
        col.addView(headerRow, hrLp);

        ImageView iconView = new ImageView(activity);
        int iconSize = Math.round(34f * density);
        LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(iconSize, iconSize);
        iconLp.rightMargin = Math.round(8f * density);
        iconView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        headerRow.addView(iconView, iconLp);

        ImageView faviconView = new ImageView(activity);
        int favSize = Math.round(16f * density);
        LinearLayout.LayoutParams favLp = new LinearLayout.LayoutParams(favSize, favSize);
        favLp.rightMargin = Math.round(4f * density);
        headerRow.addView(faviconView, favLp);

        LinearLayout titleCol = new LinearLayout(activity);
        titleCol.setOrientation(LinearLayout.VERTICAL);
        headerRow.addView(titleCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

        TextView titleView = new TextView(activity);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12.5f);
        titleView.setTypeface(Typeface.DEFAULT_BOLD);
        titleView.setMaxLines(1);
        titleCol.addView(titleView);

        TextView domainView = new TextView(activity);
        domainView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f);
        domainView.setMaxLines(1);
        titleCol.addView(domainView);

        TextView bodyView = new TextView(activity);
        bodyView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f);
        bodyView.setMaxLines(2);
        LinearLayout.LayoutParams bodyLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        bodyLp.topMargin = Math.round(4f * density);
        col.addView(bodyView, bodyLp);

        MediaView mediaView = new MediaView(activity);
        boolean isCompact = "native_banner".equals(variant);
        NativeAdAssets assets = ad.getAdAssets();
        boolean hasMediaOrImg = assets != null && (assets.getMedia() != null || assets.getImage() != null);
        int mediaHeightPx = (isCompact && !hasMediaOrImg) ? Math.round(48f * density) : Math.round(122f * density);
        LinearLayout.LayoutParams mediaLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            mediaHeightPx
        );
        mediaLp.topMargin = Math.round(5f * density);
        col.addView(mediaView, mediaLp);

        LinearLayout extraRow = new LinearLayout(activity);
        extraRow.setOrientation(LinearLayout.HORIZONTAL);
        col.addView(extraRow);
        TextView priceView = new TextView(activity);
        priceView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f);
        extraRow.addView(priceView);
        TextView reviewCountView = new TextView(activity);
        reviewCountView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f);
        extraRow.addView(reviewCountView);

        TextView warningView = new TextView(activity);
        warningView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 9.5f);
        warningView.setMaxLines(2);
        col.addView(warningView);

        Button ctaView = new Button(activity);
        ctaView.setAllCaps(false);
        ctaView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        ctaView.setTypeface(Typeface.DEFAULT_BOLD);
        ctaView.setMinHeight(Math.round(34f * density));
        LinearLayout.LayoutParams ctaLp = new LinearLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.WRAP_CONTENT
        );
        ctaLp.topMargin = Math.round(6f * density);
        col.addView(ctaView, ctaLp);

        NativeAdViewBinder binder = new NativeAdViewBinder.Builder(root)
            .setSponsoredView(sponsoredView)
            .setAgeView(ageView)
            .setFeedbackView(feedbackView)
            .setIconView(iconView)
            .setFaviconView(faviconView)
            .setTitleView(titleView)
            .setDomainView(domainView)
            .setBodyView(bodyView)
            .setMediaView(mediaView)
            .setPriceView(priceView)
            .setReviewCountView(reviewCountView)
            .setWarningView(warningView)
            .setCallToActionView(ctaView)
            .build();

        AdBindingResult bindResult = ad.bindNativeAd(binder);
        if (bindResult instanceof AdBindingResult.Failure) {
            return -1;
        }

        ad.setNativeAdEventListener(new NativeAdEventListener() {
            @Override
            public void onAdClicked() {}

            @Override
            public void onImpression(@Nullable ImpressionData impressionData) {
                if (reqGen != nativeLoadGeneration) return;
                double rev = parseRevenueUsd(impressionData != null ? impressionData.getRawData() : null, adUnit);
                emitDiagnostic("ad_impression_recorded", variant, adUnit, slotKey, rev, null);
            }
        });

        // IVT Protection: disable background/body clicks while keeping CTA, title, icon & media interactive
        root.setOnClickListener(null);
        root.setClickable(false);
        badgeView.setOnClickListener(null);
        badgeView.setClickable(false);
        bodyView.setOnClickListener(null);
        bodyView.setClickable(false);
        domainView.setOnClickListener(null);
        domainView.setClickable(false);
        warningView.setOnClickListener(null);
        warningView.setClickable(false);

        nativeAdView = root;
        nativeHeadlineRef = titleView;
        nativeDomainRef = domainView;
        nativeBodyRef = bodyView;
        nativeBadgeRef = badgeView;
        nativeCtaRef = ctaView;
        applyThemeToNativeAdView();

        int w = nativeWidthPx > 0 ? nativeWidthPx : Math.round(320 * density);
        int measuredHeightDp = isCompact ? 96 : 228;
        try {
            int wSpec = View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY);
            int hSpec = View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED);
            root.measure(wSpec, hSpec);
            if (root.getMeasuredHeight() > 0) {
                measuredHeightDp = Math.max(84, (int) Math.ceil(root.getMeasuredHeight() / density) + 2);
            }
        } catch (Throwable ignored) {}

        if (adOverlayClipContainer != null) {
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT);
            lp.gravity = Gravity.TOP | Gravity.LEFT;
            lp.leftMargin = nativeDocLeftPx;
            adOverlayClipContainer.addView(nativeAdView, lp);
            nativeAdView.setVisibility(nativeVisible && isEffectiveAdsAllowed() && !imeVisible ? View.VISIBLE : View.GONE);
            repositionInFlowViewsOnUi();
        }
        return measuredHeightDp;
    }

    private void applyThemeToNativeAdView() {
        if (nativeAdView == null) return;
        float density = getDensity();
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(16f * density);
        if (isLightTheme) {
            cardBg.setColor(Color.parseColor("#FFFFFF"));
            cardBg.setStroke(Math.max(1, Math.round(1f * density)), Color.parseColor("#E2E8F0"));
        } else {
            cardBg.setColor(Color.parseColor("#0B0E14"));
            cardBg.setStroke(Math.max(1, Math.round(1f * density)), Color.parseColor("#33D4AF37"));
        }
        nativeAdView.setBackground(cardBg);

        if (nativeHeadlineRef != null) {
            nativeHeadlineRef.setTextColor(Color.parseColor(isLightTheme ? "#0F172A" : "#F8FAFC"));
        }
        if (nativeDomainRef != null) {
            nativeDomainRef.setTextColor(Color.parseColor(isLightTheme ? "#64748B" : "#8A8F99"));
        }
        if (nativeBodyRef != null) {
            nativeBodyRef.setTextColor(Color.parseColor(isLightTheme ? "#475569" : "#94A3B8"));
        }
        if (nativeBadgeRef != null) {
            GradientDrawable badgeBg = new GradientDrawable();
            badgeBg.setCornerRadius(6f * density);
            badgeBg.setColor(Color.parseColor(isLightTheme ? "#FEF3C7" : "#26D4AF37"));
            nativeBadgeRef.setBackground(badgeBg);
            nativeBadgeRef.setTextColor(Color.parseColor(isLightTheme ? "#78350F" : "#F5D061"));
            nativeBadgeRef.setText("ar".equals(adLabelLanguage) ? "إعلان" : "Ad");
        }
        if (nativeCtaRef != null) {
            GradientDrawable ctaBg = new GradientDrawable();
            ctaBg.setCornerRadius(10f * density);
            ctaBg.setColor(Color.parseColor("#D4AF37"));
            nativeCtaRef.setBackground(ctaBg);
            nativeCtaRef.setTextColor(Color.parseColor("#050608"));
        }
    }

    private void setNativeVisibilityOnUi(boolean visible) {
        nativeVisible = visible && isEffectiveAdsAllowed();
        if (nativeAdView != null) {
            nativeAdView.setVisibility(nativeVisible && nativeLoaded && !imeVisible ? View.VISIBLE : View.GONE);
        }
    }

    private void destroyNativeInternal() {
        nativeLoaded = false;
        if (nativeAdLoader != null) {
            try {
                nativeAdLoader.cancelLoading();
            } catch (Throwable ignored) {}
            nativeAdLoader = null;
        }
        if (nativeAdView != null && nativeAdView.getParent() instanceof ViewGroup) {
            ((ViewGroup) nativeAdView.getParent()).removeView(nativeAdView);
        }
        nativeAdView = null;
        activeNativeAd = null;
    }

    // =========================================================================
    // 3. INTERSTITIAL FALLBACK
    // =========================================================================
    @PluginMethod
    public void preloadInterstitial(PluginCall call) {
        mainHandler.post(() -> {
            preloadInterstitialInternal();
            long now = System.currentTimeMillis();
            boolean ready = interstitialAd != null && (now - interstitialLoadedAtMs) < INTERSTITIAL_CACHE_MAX_AGE_MS;
            call.resolve(new JSObject().put("ready", ready).put("status", interstitialLastStatus));
        });
    }

    private void preloadInterstitialInternal() {
        Context ctx = getContext();
        String adUnit = resolveEffectiveUnitId("interstitial");
        if (ctx == null || adUnit.isEmpty() || !sdkInitialized.get() || !isEffectiveAdsAllowed() || !isNetworkConnected(ctx)) {
            if (adUnit.isEmpty()) interstitialLastStatus = "unconfigured";
            return;
        }
        long now = System.currentTimeMillis();
        if (interstitialLoading || (interstitialAd != null && (now - interstitialLoadedAtMs) < INTERSTITIAL_CACHE_MAX_AGE_MS)) {
            return;
        }
        if (interstitialNextAllowedLoadAtMs > now || interstitialShownCount >= runtimeInterstitialMaxPerSession) {
            return;
        }

        interstitialLoading = true;
        interstitialRequestStartedAtMs = now;
        interstitialLastStatus = "loading";
        if (interstitialLoader == null) {
            interstitialLoader = new InterstitialAdLoader(ctx.getApplicationContext());
        }
        interstitialLoader.loadAd(buildYandexAdRequest(adUnit), new InterstitialAdLoadListener() {
            @Override
            public void onAdLoaded(@NonNull InterstitialAd ad) {
                interstitialLoading = false;
                interstitialFailures = 0;
                interstitialNextAllowedLoadAtMs = 0L;
                interstitialAd = ad;
                interstitialLoadedAtMs = System.currentTimeMillis();
                interstitialLastStatus = "ready";
            }

            @Override
            public void onAdFailedToLoad(@NonNull AdRequestError error) {
                interstitialLoading = false;
                interstitialAd = null;
                interstitialFailures += 1;
                interstitialNextAllowedLoadAtMs =
                    System.currentTimeMillis() + GoldPriceAdMobPlugin.computeFailureBackoffMs(interstitialFailures, error.getCode());
                interstitialLastStatus = "failed:" + error.getCode();
            }
        });
    }

    @PluginMethod
    public void showInterstitialIfReady(final PluginCall call) {
        mainHandler.post(() -> {
            Activity activity = getActivity();
            final String adUnit = resolveEffectiveUnitId("interstitial");
            long now = System.currentTimeMillis();
            if (
                activity == null ||
                adUnit.isEmpty() ||
                !isEffectiveAdsAllowed() ||
                imeVisible ||
                isShowingFullScreenAd ||
                rewardedFlowActive ||
                GoldPriceAdMobPlugin.isShowingFullScreenAdStatic() ||
                interstitialAd == null ||
                (now - interstitialLoadedAtMs) >= INTERSTITIAL_CACHE_MAX_AGE_MS
            ) {
                call.resolve(new JSObject().put("shown", false).put("reason", adUnit.isEmpty() ? "unconfigured" : "not_ready"));
                return;
            }
            if (lastFullScreenAdShownAtMs > 0L && (now - lastFullScreenAdShownAtMs) < runtimeInterstitialCooldownMs) {
                call.resolve(new JSObject().put("shown", false).put("reason", "cooldown"));
                return;
            }
            if (lastRewardedCompletedAtMs > 0L && (now - lastRewardedCompletedAtMs) < runtimeRewardedGraceMs) {
                call.resolve(new JSObject().put("shown", false).put("reason", "rewarded_grace"));
                return;
            }

            InterstitialAd adToShow = interstitialAd;
            interstitialAd = null;
            isShowingFullScreenAd = true;
            final AtomicBoolean callResolved = new AtomicBoolean(false);

            adToShow.setAdEventListener(new InterstitialAdEventListener() {
                @Override
                public void onAdShown() {
                    interstitialShownCount += 1;
                    lastFullScreenAdShownAtMs = System.currentTimeMillis();
                    GoldPriceAdMobPlugin.notifyPartnerFullScreenShownStatic();
                    emitSafeEvent("interstitialAdShown", new JSObject().put("adUnitId", adUnit));
                }

                @Override
                public void onAdFailedToShow(@NonNull AdError adError) {
                    isShowingFullScreenAd = false;
                    if (callResolved.compareAndSet(false, true)) {
                        call.resolve(new JSObject().put("shown", false).put("reason", adError.getDescription()));
                    }
                }

                @Override
                public void onAdDismissed() {
                    isShowingFullScreenAd = false;
                    lastFullScreenAdShownAtMs = System.currentTimeMillis();
                    if (callResolved.compareAndSet(false, true)) {
                        call.resolve(new JSObject().put("shown", true).put("dismissed", true).put("adUnitId", adUnit));
                    }
                }

                @Override
                public void onAdClicked() {}

                @Override
                public void onAdImpression(@Nullable ImpressionData impressionData) {
                    double rev = parseRevenueUsd(impressionData != null ? impressionData.getRawData() : null, adUnit);
                    emitDiagnostic("ad_impression_recorded", "interstitial", adUnit, "natural_navigation", rev, null);
                }
            });
            adToShow.show(activity);
        });
    }

    // =========================================================================
    // 4. REWARDED FALLBACK (3-Step Non-Token Verified)
    // =========================================================================
    @PluginMethod
    public void preloadRewarded(PluginCall call) {
        mainHandler.post(() -> {
            preloadRewardedInternal(null);
            long now = System.currentTimeMillis();
            boolean ready = rewardedAd != null && (now - rewardedLoadedAtMs) < REWARDED_CACHE_MAX_AGE_MS;
            call.resolve(new JSObject().put("ready", ready).put("status", rewardedLastStatus));
        });
    }

    private void preloadRewardedInternal(@Nullable Runnable onDone) {
        Context ctx = getContext();
        String adUnit = resolveEffectiveUnitId("rewarded");
        if (ctx == null || adUnit.isEmpty() || !sdkInitialized.get() || !isEffectiveAdsAllowed() || !isNetworkConnected(ctx)) {
            if (adUnit.isEmpty()) rewardedLastStatus = "unconfigured";
            if (onDone != null) onDone.run();
            return;
        }
        long now = System.currentTimeMillis();
        if (rewardedAd != null && (now - rewardedLoadedAtMs) < REWARDED_CACHE_MAX_AGE_MS) {
            if (onDone != null) onDone.run();
            return;
        }
        if (onDone != null) pendingRewardedCallbacks.add(onDone);
        if (rewardedLoading) return;

        rewardedLoading = true;
        rewardedRequestStartedAtMs = now;
        rewardedLastStatus = "loading";
        if (rewardedLoader == null) {
            rewardedLoader = new RewardedAdLoader(ctx.getApplicationContext());
        }
        rewardedLoader.loadAd(buildYandexAdRequest(adUnit), new RewardedAdLoadListener() {
            @Override
            public void onAdLoaded(@NonNull RewardedAd ad) {
                rewardedLoading = false;
                rewardedFailures = 0;
                rewardedNextAllowedLoadAtMs = 0L;
                rewardedAd = ad;
                rewardedLoadedAtMs = System.currentTimeMillis();
                rewardedLastStatus = "loaded";
                flushRewardedCallbacks();
            }

            @Override
            public void onAdFailedToLoad(@NonNull AdRequestError error) {
                rewardedLoading = false;
                rewardedAd = null;
                rewardedFailures += 1;
                rewardedNextAllowedLoadAtMs =
                    System.currentTimeMillis() + GoldPriceAdMobPlugin.computeFailureBackoffMs(rewardedFailures, error.getCode());
                rewardedLastStatus = "failed:" + error.getCode();
                flushRewardedCallbacks();
            }
        });
    }

    private void flushRewardedCallbacks() {
        List<Runnable> copy = new ArrayList<>(pendingRewardedCallbacks);
        pendingRewardedCallbacks.clear();
        for (Runnable r : copy) {
            try {
                r.run();
            } catch (Throwable ignored) {}
        }
    }

    @PluginMethod
    public void showRewardedVideo(final PluginCall call) {
        final String sessionNonce = call.getString("sessionNonce", "");
        mainHandler.post(() -> {
            final Activity activity = getActivity();
            final String adUnit = resolveEffectiveUnitId("rewarded");
            if (activity == null || adUnit.isEmpty() || !isEffectiveAdsAllowed() || isShowingFullScreenAd || GoldPriceAdMobPlugin.isShowingFullScreenAdStatic()) {
                call.resolve(
                    new JSObject()
                        .put("shown", false)
                        .put("adImpression", false)
                        .put("completed", false)
                        .put("reason", adUnit.isEmpty() ? "unconfigured" : "blocked_state")
                        .put("adUnitId", adUnit)
                );
                return;
            }
            Runnable present = () -> {
                if (rewardedAd == null) {
                    call.resolve(
                        new JSObject()
                            .put("shown", false)
                            .put("adImpression", false)
                            .put("completed", false)
                            .put("reason", rewardedLastStatus)
                            .put("adUnitId", adUnit)
                    );
                    return;
                }
                RewardedAd adToShow = rewardedAd;
                rewardedAd = null;
                isShowingFullScreenAd = true;
                rewardedFlowActive = true;
                final AtomicBoolean sawShown = new AtomicBoolean(false);
                final AtomicBoolean sawImpression = new AtomicBoolean(false);
                final AtomicBoolean sawRewarded = new AtomicBoolean(false);
                final AtomicBoolean callResolved = new AtomicBoolean(false);
                final int[] amt = new int[] { 0 };
                final String[] rType = new String[] { "" };

                adToShow.setAdEventListener(new RewardedAdEventListener() {
                    @Override
                    public void onAdShown() {
                        sawShown.set(true);
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        GoldPriceAdMobPlugin.notifyPartnerFullScreenShownStatic();
                    }

                    @Override
                    public void onAdFailedToShow(@NonNull AdError adError) {
                        isShowingFullScreenAd = false;
                        rewardedFlowActive = false;
                        if (callResolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", false)
                                    .put("adImpression", false)
                                    .put("completed", false)
                                    .put("reason", adError.getDescription())
                                    .put("adUnitId", adUnit)
                            );
                        }
                    }

                    @Override
                    public void onAdDismissed() {
                        isShowingFullScreenAd = false;
                        rewardedFlowActive = false;
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        boolean verified = sawShown.get() && sawImpression.get() && sawRewarded.get();
                        if (verified) lastRewardedCompletedAtMs = lastFullScreenAdShownAtMs;
                        if (callResolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", sawShown.get())
                                    .put("adImpression", sawImpression.get())
                                    .put("completed", verified)
                                    .put("rewardAmount", amt[0])
                                    .put("rewardType", rType[0])
                                    .put("adUnitId", adUnit)
                                    .put("sessionNonce", sessionNonce)
                                    .put("ssvSupported", false)
                            );
                        }
                    }

                    @Override
                    public void onAdClicked() {}

                    @Override
                    public void onAdImpression(@Nullable ImpressionData impressionData) {
                        sawImpression.set(true);
                        double rev = parseRevenueUsd(impressionData != null ? impressionData.getRawData() : null, adUnit);
                        emitDiagnostic("ad_impression_recorded", "rewarded", adUnit, "rewarded_cta", rev, null);
                    }

                    @Override
                    public void onRewarded(@NonNull Reward reward) {
                        sawRewarded.set(true);
                        amt[0] = reward.getAmount();
                        rType[0] = reward.getType() != null ? reward.getType() : "";
                    }
                });

                adToShow.show(activity);
            };

            if (rewardedAd != null && (System.currentTimeMillis() - rewardedLoadedAtMs) < REWARDED_CACHE_MAX_AGE_MS) {
                present.run();
            } else {
                preloadRewardedInternal(present);
            }
        });
    }

    // =========================================================================
    // 5. APP OPEN FALLBACK
    // =========================================================================
    private void registerAppLifecycleCallbacksIfNeeded() {
        Activity activity = getActivity();
        if (activity == null) return;
        Application app = activity.getApplication();
        if (app == null || !lifecycleRegistered.compareAndSet(false, true)) return;
        activeStartedCount = 1;
        app.registerActivityLifecycleCallbacks(new Application.ActivityLifecycleCallbacks() {
            @Override
            public void onActivityCreated(@NonNull Activity act, @Nullable Bundle savedInstanceState) {}

            @Override
            public void onActivityStarted(@NonNull Activity act) {
                String cls = act.getClass().getName();
                if (GoldPriceAdMobPlugin.isAdActivityName(cls) || GoldPriceAdMobPlugin.isTransientSystemOrAuthActivity(cls)) return;
                boolean wasInBg = activeStartedCount == 0 && appWentBackgroundAtMs > 0L;
                activeStartedCount += 1;
                if (wasInBg && yandexRuntimeEnabled && !GoldPriceAdMobPlugin.isPrimaryAdMobActiveStatic()) {
                    mainHandler.post(() -> maybeShowAppOpenOnWarmResume());
                }
            }

            @Override
            public void onActivityResumed(@NonNull Activity act) {}

            @Override
            public void onActivityPaused(@NonNull Activity act) {}

            @Override
            public void onActivityStopped(@NonNull Activity act) {
                String cls = act.getClass().getName();
                if (GoldPriceAdMobPlugin.isAdActivityName(cls) || GoldPriceAdMobPlugin.isTransientSystemOrAuthActivity(cls)) return;
                activeStartedCount = Math.max(0, activeStartedCount - 1);
                if (activeStartedCount == 0 && !act.isChangingConfigurations()) {
                    appWentBackgroundAtMs = System.currentTimeMillis();
                }
            }

            @Override
            public void onActivitySaveInstanceState(@NonNull Activity act, @Nullable Bundle outState) {}

            @Override
            public void onActivityDestroyed(@NonNull Activity act) {}
        });
    }

    @PluginMethod
    public void preloadAppOpen(PluginCall call) {
        mainHandler.post(() -> {
            preloadAppOpenInternal();
            call.resolve(new JSObject().put("ready", appOpenAd != null).put("status", appOpenLastStatus));
        });
    }

    private void preloadAppOpenInternal() {
        Context ctx = getContext();
        String adUnit = resolveEffectiveUnitId("app_open");
        if (ctx == null || adUnit.isEmpty() || !sdkInitialized.get() || !isEffectiveAdsAllowed() || !isNetworkConnected(ctx)) {
            if (adUnit.isEmpty()) appOpenLastStatus = "unconfigured";
            return;
        }
        long now = System.currentTimeMillis();
        if (appOpenLoading || (appOpenAd != null && (now - appOpenLoadedAtMs) < APP_OPEN_CACHE_MAX_AGE_MS)) return;
        if (appOpenNextAllowedLoadAtMs > now) return;

        appOpenLoading = true;
        appOpenRequestStartedAtMs = now;
        appOpenLastStatus = "loading";
        if (appOpenLoader == null) {
            appOpenLoader = new AppOpenAdLoader(ctx.getApplicationContext());
        }
        appOpenLoader.loadAd(buildYandexAdRequest(adUnit), new AppOpenAdLoadListener() {
            @Override
            public void onAdLoaded(@NonNull AppOpenAd ad) {
                appOpenLoading = false;
                appOpenFailures = 0;
                appOpenNextAllowedLoadAtMs = 0L;
                appOpenAd = ad;
                appOpenLoadedAtMs = System.currentTimeMillis();
                appOpenLastStatus = "loaded";
                emitSafeEvent("appOpenAdLoaded", new JSObject().put("adUnitId", adUnit));
                if (
                    pendingDelegatedColdStartShow &&
                    appOpenLoadedAtMs <= pendingDelegatedColdStartDeadlineMs &&
                    isEffectiveAdsAllowed() &&
                    !imeVisible &&
                    !GoldPriceAdMobPlugin.isShowingFullScreenAdStatic()
                ) {
                    pendingDelegatedColdStartShow = false;
                    mainHandler.post(() -> showReadyAppOpenNow(true));
                } else {
                    pendingDelegatedColdStartShow = false;
                }
            }

            @Override
            public void onAdFailedToLoad(@NonNull AdRequestError error) {
                appOpenLoading = false;
                appOpenAd = null;
                appOpenFailures += 1;
                appOpenNextAllowedLoadAtMs =
                    System.currentTimeMillis() + GoldPriceAdMobPlugin.computeFailureBackoffMs(appOpenFailures, error.getCode());
                appOpenLastStatus = "failed:" + error.getCode();
            }
        });
    }

    private boolean maybeShowAppOpenOnWarmResume() {
        Activity activity = getActivity();
        if (activity == null || !isEffectiveAdsAllowed() || imeVisible || isShowingFullScreenAd || GoldPriceAdMobPlugin.isShowingFullScreenAdStatic()) {
            return false;
        }
        long now = System.currentTimeMillis();
        long bgMs = appWentBackgroundAtMs > 0L ? Math.max(0L, now - appWentBackgroundAtMs) : 0L;
        if (bgMs < APP_OPEN_MIN_BACKGROUND_MS && !GoldPriceAdMobPlugin.isPrimaryAdMobActiveStatic()) return false;
        if (lastFullScreenAdShownAtMs > 0L && (now - lastFullScreenAdShownAtMs) < runtimeAppOpenCooldownMs) return false;
        if (appOpenAd == null || (now - appOpenLoadedAtMs) >= APP_OPEN_CACHE_MAX_AGE_MS) {
            appOpenAd = null;
            preloadAppOpenInternal();
            return false;
        }
        return showReadyAppOpenNow(false);
    }

    private boolean showReadyAppOpenNow(boolean isColdStartDelegated) {
        Activity activity = getActivity();
        String adUnit = resolveEffectiveUnitId("app_open");
        if (
            activity == null ||
            adUnit.isEmpty() ||
            appOpenAd == null ||
            !isEffectiveAdsAllowed() ||
            imeVisible ||
            isShowingFullScreenAd ||
            GoldPriceAdMobPlugin.isShowingFullScreenAdStatic()
        ) {
            return false;
        }
        long now = System.currentTimeMillis();
        if (!isColdStartDelegated && lastFullScreenAdShownAtMs > 0L && (now - lastFullScreenAdShownAtMs) < runtimeAppOpenCooldownMs) {
            return false;
        }

        AppOpenAd adToShow = appOpenAd;
        appOpenAd = null;
        isShowingFullScreenAd = true;
        if (!isColdStartDelegated) appWentBackgroundAtMs = 0L;

        adToShow.setAdEventListener(new AppOpenAdEventListener() {
            @Override
            public void onAdShown() {
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                GoldPriceAdMobPlugin.notifyPartnerFullScreenShownStatic();
                emitSafeEvent("appOpenAdShown", new JSObject().put("adUnitId", adUnit));
            }

            @Override
            public void onAdFailedToShow(@NonNull AdError adError) {
                isShowingFullScreenAd = false;
            }

            @Override
            public void onAdDismissed() {
                isShowingFullScreenAd = false;
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                emitSafeEvent("appOpenAdDismissed", new JSObject());
            }

            @Override
            public void onAdClicked() {}

            @Override
            public void onAdImpression(@Nullable ImpressionData impressionData) {
                double rev = parseRevenueUsd(impressionData != null ? impressionData.getRawData() : null, adUnit);
                emitDiagnostic("ad_impression_recorded", "app_open", adUnit, "app_open", rev, null);
            }
        });
        adToShow.show(activity);
        return true;
    }

    @PluginMethod
    public void debugTriggerAppOpenCheck(PluginCall call) {
        mainHandler.post(() -> {
            boolean shown = maybeShowAppOpenOnWarmResume();
            JSObject out = buildDiagnosticsJson();
            out.put("shown", shown);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void getDiagnostics(PluginCall call) {
        mainHandler.post(() -> call.resolve(buildDiagnosticsJson()));
    }

    // =========================================================================
    // OVERLAY CLIPPING & HELPERS
    // =========================================================================
    private void attachOverlayIfNeeded() {
        if (getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        Activity activity = getActivity();
        if (webView == null || activity == null) return;

        if (adOverlayClipContainer == null || adOverlayClipContainer.getParent() != webView.getParent()) {
            if (webView.getParent() instanceof ViewGroup) {
                ViewGroup parent = (ViewGroup) webView.getParent();
                adOverlayClipContainer = new FrameLayout(activity);
                adOverlayClipContainer.setClipChildren(true);
                adOverlayClipContainer.setClipToPadding(true);
                adOverlayClipContainer.setClickable(false);
                adOverlayClipContainer.setFocusable(false);

                ViewGroup.MarginLayoutParams lp = new ViewGroup.MarginLayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                );
                lp.topMargin = topClipPx;
                lp.bottomMargin = bottomClipPx;
                int wvIndex = parent.indexOfChild(webView);
                parent.addView(adOverlayClipContainer, wvIndex + 1, lp);
            }
        }
    }

    private void updateOverlayClipBoundsOnUi() {
        if (adOverlayClipContainer == null || getBridge() == null || getBridge().getWebView() == null) return;
        WebView wv = getBridge().getWebView();
        int sysNavBottomPx = 0;
        WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(wv);
        if (rootInsets != null) {
            imeVisible = rootInsets.isVisible(WindowInsetsCompat.Type.ime());
            sysNavBottomPx = rootInsets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom;
        }
        int effectiveTop = Math.max(0, wv.getTop()) + topClipPx;
        int minBottomNavReservePx = Math.round(52f * getDensity()) + sysNavBottomPx;
        int effectiveBottom = bottomClipPx > 0 ? Math.max(bottomClipPx, sysNavBottomPx) : minBottomNavReservePx;

        ViewGroup.LayoutParams rawLp = adOverlayClipContainer.getLayoutParams();
        if (rawLp instanceof ViewGroup.MarginLayoutParams) {
            ViewGroup.MarginLayoutParams mlp = (ViewGroup.MarginLayoutParams) rawLp;
            mlp.topMargin = effectiveTop;
            mlp.bottomMargin = effectiveBottom;
            adOverlayClipContainer.setLayoutParams(mlp);
        }
    }

    private void repositionInFlowViewsOnUi() {
        int scrollY = (getBridge() != null && getBridge().getWebView() != null) ? getBridge().getWebView().getScrollY() : 0;
        repositionInFlowViewsWithScrollY(scrollY);
    }

    private void repositionInFlowViewsWithScrollY(int scrollY) {
        if (adOverlayClipContainer == null) return;
        boolean bannerShowingNow = bannerWrapper != null && bannerVisible && bannerLoaded && isEffectiveAdsAllowed() && !imeVisible;
        float bannerTargetY = 0f;
        if (bannerShowingNow) {
            bannerTargetY = bannerPinnedBottom
                ? (float) Math.max(0, bannerViewportTopPx - topClipPx)
                : (float) (bannerDocTopPx - scrollY - topClipPx);
            bannerWrapper.setTranslationY(bannerTargetY);
        }
        if (nativeAdView != null && nativeVisible && nativeLoaded && isEffectiveAdsAllowed() && !imeVisible) {
            float nativeTargetY = (float) (nativeDocTopPx - scrollY - topClipPx);
            nativeAdView.setTranslationY(nativeTargetY);
            if (bannerShowingNow && bannerPinnedBottom && bannerWrapper.getVisibility() == View.VISIBLE) {
                int minGapPx = Math.max(24, Math.round(STICKY_BANNER_NATIVE_SAFETY_GAP_DP * getDensity()));
                int maxAllowedNativeBottom = Math.round(bannerTargetY) - minGapPx;
                int nativeHeight = nativeAdView.getHeight() > 0 ? nativeAdView.getHeight() : Math.max(0, nativeAdView.getMeasuredHeight());
                int nativeTop = Math.round(nativeTargetY);
                if (nativeHeight > 0 && (nativeTop + nativeHeight) > maxAllowedNativeBottom) {
                    int visibleClipBottom = Math.max(0, maxAllowedNativeBottom - nativeTop);
                    int clipW = nativeAdView.getWidth() > 0 ? nativeAdView.getWidth() : Math.max(1, nativeWidthPx);
                    nativeAdView.setClipBounds(new Rect(0, 0, clipW, visibleClipBottom));
                } else {
                    nativeAdView.setClipBounds(null);
                }
            } else {
                nativeAdView.setClipBounds(null);
            }
        }
    }

    private void clearAllCachedAdsOnUi() {
        destroyBannerInternal();
        destroyNativeInternal();
        interstitialAd = null;
        rewardedAd = null;
        appOpenAd = null;
        if (adOverlayClipContainer != null) adOverlayClipContainer.setVisibility(View.GONE);
    }

    private AdRequest buildYandexAdRequest(@NonNull String adUnitId) {
        return new AdRequest.Builder(adUnitId)
            .setPreferredTheme(isLightTheme ? AdTheme.LIGHT : AdTheme.DARK)
            .build();
    }

    private double parseRevenueUsd(@Nullable String rawJson, @NonNull String unitId) {
        if (useDemoUnits || !ownershipVerified || unitId.startsWith("demo-") || rawJson == null) return 0.0d;
        try {
            Matcher m = REVENUE_USD_PATTERN.matcher(rawJson);
            if (!m.find()) return 0.0d;
            double rev = Double.parseDouble(m.group(1));
            if (!Double.isFinite(rev) || rev <= 0.0d || rev > 50.0d) return 0.0d;
            return Math.round(rev * 1_000_000.0d) / 1_000_000.0d;
        } catch (Throwable ignored) {
            return 0.0d;
        }
    }

    private void emitDiagnostic(
        @NonNull String eventType,
        @NonNull String format,
        @NonNull String adUnitId,
        @NonNull String placement,
        double revenueUsd,
        @Nullable String safeMsg
    ) {
        try {
            JSObject diag = new JSObject();
            diag.put("eventType", eventType);
            diag.put("format", format);
            diag.put("adUnitId", adUnitId);
            diag.put("placement", placement);
            diag.put("appVersion", BuildConfig.VERSION_NAME);
            diag.put("network", "yandex");
            diag.put("networkPartner", "yandex");
            diag.put("isTestAds", useDemoUnits || !ownershipVerified);
            diag.put("revenueUsd", revenueUsd);
            diag.put("timestamp", System.currentTimeMillis());
            if (safeMsg != null) diag.put("safeMessage", GoldPriceAdMobPlugin.sanitizeDiagnosticMessage(safeMsg));
            emitSafeEvent("adLifecycleDiagnostic", diag);
        } catch (Throwable ignored) {}
    }

    private void emitSafeEvent(@NonNull String eventName, @NonNull JSObject payload) {
        try {
            notifyListeners(eventName, payload);
        } catch (Throwable ignored) {}
    }

    private JSObject buildDiagnosticsJson() {
        Context ctx = getContext();
        JSObject obj = new JSObject();
        obj.put("provider", "yandex");
        obj.put("appId", runtimeAppId);
        obj.put("sdkVersion", safeLibraryVersion());
        obj.put("initialized", sdkInitialized.get());
        obj.put("sdkReady", sdkInitialized.get());
        obj.put("yandexRuntimeEnabled", yandexRuntimeEnabled);
        obj.put("ownershipVerified", ownershipVerified);
        obj.put("isTestAds", useDemoUnits || !ownershipVerified);
        obj.put("isDebuggable", isAppDebuggable(ctx));
        obj.put("isEmulator", GoldPriceAdMobPlugin.isEmulatorBuild());
        obj.put("nonPersonalizedOnly", nonPersonalizedOnly);
        obj.put("adsAllowedByRoute", adsAllowedByRoute);
        obj.put("premiumAdFree", premiumAdFree);
        obj.put("ssvSupported", false);
        obj.put("allowUnverifiedTokenRewards", false);

        obj.put("bannerUnitId", resolveEffectiveUnitId("banner"));
        obj.put("nativeUnitId", resolveEffectiveUnitId("native"));
        obj.put("rewardedUnitId", resolveEffectiveUnitId("rewarded"));
        obj.put("interstitialUnitId", resolveEffectiveUnitId("interstitial"));
        obj.put("appOpenUnitId", resolveEffectiveUnitId("app_open"));

        obj.put("bannerVisible", bannerVisible && bannerLoaded);
        obj.put("bannerLoaded", bannerLoaded);
        obj.put("bannerStatus", bannerLastStatus);
        obj.put("bannerSlotKey", bannerSlotKey);
        obj.put("bannerVariant", bannerVariant);
        obj.put("nativeVisible", nativeVisible && nativeLoaded);
        obj.put("nativeLoaded", nativeLoaded);
        obj.put("nativeStatus", nativeLastStatus);
        obj.put("nativeSlotKey", nativeSlotKey);
        obj.put("nativeVariant", nativeVariant);
        obj.put("interstitialReady", interstitialAd != null);
        obj.put("interstitialStatus", interstitialLastStatus);
        obj.put("interstitialShownCount", interstitialShownCount);
        obj.put("rewardedReady", rewardedAd != null);
        obj.put("rewardedStatus", rewardedLastStatus);
        obj.put("appOpenReady", appOpenAd != null);
        obj.put("appOpenStatus", appOpenLastStatus);
        return obj;
    }

    private String safeLibraryVersion() {
        try {
            String v = YandexAds.getLibraryVersion();
            return v != null ? v : "8.8.0";
        } catch (Throwable ignored) {
            return "8.8.0";
        }
    }

    private float getDensity() {
        Context ctx = getContext();
        if (ctx == null) return 1f;
        DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
        return dm != null && dm.density > 0f ? dm.density : 1f;
    }

    private boolean isAppDebuggable(@Nullable Context ctx) {
        if (ctx == null) return BuildConfig.DEBUG;
        try {
            return (ctx.getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        } catch (Throwable ignored) {
            return BuildConfig.DEBUG;
        }
    }

    private boolean isNetworkConnected(@Nullable Context ctx) {
        if (ctx == null) return false;
        try {
            ConnectivityManager cm = (ConnectivityManager) ctx.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) return true;
            Network active = cm.getActiveNetwork();
            if (active == null) return false;
            NetworkCapabilities caps = cm.getNetworkCapabilities(active);
            return caps != null && caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        } catch (Throwable ignored) {
            return true;
        }
    }
}
