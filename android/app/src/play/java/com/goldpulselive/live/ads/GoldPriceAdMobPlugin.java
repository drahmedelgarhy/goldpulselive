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
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.text.TextUtils;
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
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.goldpulselive.live.BuildConfig;
import com.google.ads.mediation.admob.AdMobAdapter;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdLoader;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.AdapterResponseInfo;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.ResponseInfo;
import com.google.android.gms.ads.VideoOptions;
import com.google.android.gms.ads.appopen.AppOpenAd;
import com.google.android.gms.ads.initialization.AdapterStatus;
import com.google.android.gms.ads.initialization.InitializationStatus;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.gms.ads.nativead.AdChoicesView;
import com.google.android.gms.ads.nativead.MediaView;
import com.google.android.gms.ads.nativead.NativeAd;
import com.google.android.gms.ads.nativead.NativeAdOptions;
import com.google.android.gms.ads.nativead.NativeAdView;
import com.google.android.gms.ads.rewarded.RewardedAd;
import com.google.android.gms.ads.rewarded.RewardedAdLoadCallback;
import com.google.android.gms.ads.rewarded.ServerSideVerificationOptions;
import com.google.android.gms.ads.rewardedinterstitial.RewardedInterstitialAd;
import com.google.android.gms.ads.rewardedinterstitial.RewardedInterstitialAdLoadCallback;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;
import java.lang.ref.WeakReference;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.json.JSONObject;

/**
 * GoldPulse Live Enterprise 5-Network AdMob + Mediation Engine (Google Play Flavor Only)
 * Strictly isolated for package `com.goldpulselive.live`:
 * - Primary AdMob Bidding + Meta Audience Network + Unity Ads + Liftoff Monetize + Yandex Adapter
 * - 0ms Non-Blocking Cold-Start + Warm-Resume (>= 30s background) App Open Ad
 * - Natural-Navigation ONLY Interstitial (60s cooldown, 22s Engaged Preload, NO forced 35s timer)
 * - StickyBottomAdBar Anchored Adaptive Banner above bottom tab bar
 * - Multi-Slot Clipped In-Content Native Ads (setClipBounds, >= 24dp gap from Sticky Banner, IVT Click Protection)
 * - Rewarded & RewardedInterstitial with Server-Side Verification (SSV)
 */
@CapacitorPlugin(name = "GoldPriceAdMob")
public class GoldPriceAdMobPlugin extends Plugin {

    private static final String LOG_TAG = "GoldPulseLiveAdMob";

    public static final String PROD_APP_ID = "ca-app-pub-6585513721433011~3864588659";
    public static final String DEFAULT_PROD_APP_OPEN_UNIT_ID = "ca-app-pub-6585513721433011/7240295688";
    public static final String DEFAULT_PROD_INTERSTITIAL_UNIT_ID = "ca-app-pub-6585513721433011/3301050679";
    public static final String DEFAULT_PROD_REWARDED_UNIT_ID = "ca-app-pub-6585513721433011/4414105181";
    public static final String DEFAULT_PROD_REWARDED_INTERSTITIAL_UNIT_ID = "ca-app-pub-6585513721433011/3616028835";
    public static final String[] DEFAULT_PROD_NATIVE_UNIT_IDS = new String[] {
        "ca-app-pub-6585513721433011/6717551502",
        "ca-app-pub-6585513721433011/1465224828",
        "ca-app-pub-6585513721433011/6525979814"
    };

    public static final String TEST_BANNER_UNIT_ID = "ca-app-pub-3940256099942544/9214589741";
    public static final String TEST_MEDIUM_RECTANGLE_UNIT_ID = "ca-app-pub-3940256099942544/6300978111";
    public static final String TEST_INTERSTITIAL_UNIT_ID = "ca-app-pub-3940256099942544/1033173712";
    public static final String TEST_REWARDED_UNIT_ID = "ca-app-pub-3940256099942544/5224354917";
    public static final String TEST_REWARDED_INTERSTITIAL_UNIT_ID = "ca-app-pub-3940256099942544/5354046379";
    public static final String TEST_APP_OPEN_UNIT_ID = "ca-app-pub-3940256099942544/9257395921";
    public static final String TEST_NATIVE_UNIT_ID = "ca-app-pub-3940256099942544/2247696110";

    // Forbidden IDs belonging to sibling app day.goldprice.app — NEVER permitted in com.goldpulselive.live
    private static final String[] FORBIDDEN_SIBLING_SUBSTRINGS = new String[] {
        "7012547085",
        "4256792741",
        "8196037759",
        "9820110619",
        "1030420643",
        "9448449216",
        "7621322680",
        "800486893",
        "1630463071663285",
        "6b2bd1a594ad7c1e99d40369",
        "20572516"
    };

    private static final int MAX_CONCURRENT_NATIVE_SLOTS = 3;
    private static final int STICKY_BANNER_NATIVE_SAFETY_GAP_DP = 24;
    private static final long COLD_START_APP_OPEN_WINDOW_MS = 8_500L;
    private static final long APP_OPEN_EXPIRY_MS = 4L * 60L * 60L * 1000L;
    private static final long APP_OPEN_MIN_BACKGROUND_MS = 30_000L;
    private static final long FULLSCREEN_CACHE_MAX_AGE_MS = 55L * 60L * 1000L;
    private static final long BACKOFF_DEFAULT_BASE_MS = 15_000L;
    private static final long BACKOFF_NO_FILL_BASE_MS = 30_000L;
    private static final long BACKOFF_MAX_MS = 300_000L;

    private static volatile WeakReference<GoldPriceAdMobPlugin> activeInstanceRef = new WeakReference<>(null);
    private static volatile boolean mandatoryUpdateBlocking = false;

    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService bgExecutor = Executors.newSingleThreadExecutor();
    private final Map<String, NativeSlotHolder> nativeSlots = new LinkedHashMap<>();
    private final Deque<JSObject> recentMediationAuctions = new ArrayDeque<>();
    private static final int MAX_RECENT_AUCTIONS = 30;

    private FrameLayout overlayHost = null;
    private boolean scrollListenerAttached = false;
    private final AtomicBoolean lifecycleRegistered = new AtomicBoolean(false);
    private Application registeredApplication = null;
    private Application.ActivityLifecycleCallbacks appLifecycleCallbacks = null;
    private int activeStartedActivities = 0;

    private boolean gmsReady = false;
    private final AtomicBoolean sdkInitialized = new AtomicBoolean(false);
    private final AtomicBoolean sdkInitializing = new AtomicBoolean(false);
    private final AtomicBoolean consentEvaluated = new AtomicBoolean(false);
    private ConsentInformation consentInformation = null;

    private volatile boolean testMode = false;
    private volatile boolean nonPersonalizedOnly = false;
    private volatile boolean admobEnabled = true;
    private volatile boolean metaAdsEnabled = true;
    private volatile boolean unityAdsEnabled = true;
    private volatile boolean liftoffAdsEnabled = true;
    private volatile boolean premiumAdFree = false;
    private volatile boolean adsAllowedByRoute = true;
    private volatile boolean isLightTheme = false;
    private volatile boolean imeVisible = false;
    private volatile String currentLanguage = "ar";

    // Runtime-updatable Ad Unit IDs (isolated to com.goldpulselive.live)
    private volatile String runtimeAppOpenUnitId = DEFAULT_PROD_APP_OPEN_UNIT_ID;
    private volatile String runtimeInterstitialUnitId = DEFAULT_PROD_INTERSTITIAL_UNIT_ID;
    private volatile String runtimeBannerUnitId = "";
    private volatile String runtimeMediumRectangleUnitId = "";
    private volatile String runtimeRewardedUnitId = DEFAULT_PROD_REWARDED_UNIT_ID;
    private volatile String runtimeRewardedInterstitialUnitId = DEFAULT_PROD_REWARDED_INTERSTITIAL_UNIT_ID;
    private volatile String[] runtimeNativeUnitIds = DEFAULT_PROD_NATIVE_UNIT_IDS.clone();

    private float cssToPxRatio = 0f;
    private int topClipPx = 0;
    private int bottomClipPx = 0;

    private long pluginLoadedAtElapsedMs = 0L;
    private boolean isActivityResumed = false;
    private volatile boolean isShowingFullscreenAd = false;
    private volatile boolean rewardedFlowActive = false;
    private long appWentBackgroundAtMs = 0L;
    private long lastFullScreenAdShownAtMs = 0L;
    private long lastRewardedCompletedAtMs = 0L;

    // Pacing & Frequency Controls
    private volatile long appOpenCooldownMs = 240_000L;
    private volatile long interstitialCooldownMs = 60_000L;
    private volatile int interstitialMaxPerSession = 8;
    private volatile long rewardedPriorityGraceMs = 90_000L;

    // 1. App Open State
    private AppOpenAd appOpenAd = null;
    private boolean appOpenLoading = false;
    private long appOpenLoadedAtElapsedMs = 0L;
    private int appOpenFailures = 0;
    private long appOpenNextAllowedAtMs = 0L;
    private boolean coldStartAppOpenHandled = false;
    private String appOpenMediationAdapter = "";
    private String appOpenLastStatus = "idle";

    // 2. Sticky Bottom / In-Flow Adaptive Banner State
    private AdView bannerAdView = null;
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
    private long bannerLoadGen = 0L;
    private int bannerFailures = 0;
    private long bannerNextAllowedAtMs = 0L;
    private String bannerSlotKey = "";
    private String bannerVariant = "banner";
    private String bannerMediationAdapter = "";
    private String bannerLastStatus = "idle";

    // 3. Natural-Navigation Interstitial State (NO forced 35s timer!)
    private InterstitialAd interstitialAd = null;
    private boolean interstitialLoading = false;
    private long interstitialLoadedAtMs = 0L;
    private int interstitialFailures = 0;
    private long interstitialNextAllowedAtMs = 0L;
    private int interstitialShownCount = 0;
    private String interstitialMediationAdapter = "";
    private String interstitialLastStatus = "idle";

    // 4. Rewarded Video State
    private RewardedAd rewardedAd = null;
    private boolean rewardedLoading = false;
    private long rewardedLoadedAtMs = 0L;
    private int rewardedFailures = 0;
    private long rewardedNextAllowedAtMs = 0L;
    private final List<Runnable> pendingRewardedCallbacks = new ArrayList<>();
    private String rewardedMediationAdapter = "";
    private String rewardedLastStatus = "idle";

    // 5. Rewarded Interstitial State
    private RewardedInterstitialAd rewardedInterstitialAd = null;
    private boolean rewardedInterstitialLoading = false;
    private long rewardedInterstitialLoadedAtMs = 0L;
    private int rewardedInterstitialFailures = 0;
    private long rewardedInterstitialNextAllowedAtMs = 0L;
    private final List<Runnable> pendingRewardedInterstitialCallbacks = new ArrayList<>();
    private String rewardedInterstitialMediationAdapter = "";
    private String rewardedInterstitialLastStatus = "idle";

    private static final class NativeSlotHolder {
        final String slotKey;
        int unitIndex;
        String variant;
        FrameLayout wrapper;
        NativeAd nativeAd;
        boolean loading = false;
        boolean loaded = false;
        boolean failed = false;
        int anchorViewportLeftPx;
        int anchorViewportTopPx;
        int anchorWebViewScrollXPx;
        int anchorWebViewScrollYPx;
        int widthPx;
        int heightPx;
        int renderedHeightDp;
        boolean themeIsLight;
        String language;
        String winningProvider = "admob";

        NativeSlotHolder(String slotKey, int unitIndex, String variant) {
            this.slotKey = slotKey;
            this.unitIndex = unitIndex;
            this.variant = variant;
        }
    }

    // =========================================================================
    // STATIC HELPERS & CROSS-PLUGIN COORDINATION
    // =========================================================================
    public static boolean isForbiddenSiblingId(@Nullable String rawId) {
        if (rawId == null) return false;
        String clean = rawId.trim();
        if (clean.isEmpty()) return false;
        for (String sub : FORBIDDEN_SIBLING_SUBSTRINGS) {
            if (clean.contains(sub)) return true;
        }
        return false;
    }

    public static boolean isValidAdMobUnitId(@Nullable String unitId) {
        if (unitId == null) return false;
        String clean = unitId.trim();
        if (isForbiddenSiblingId(clean)) return false;
        return clean.matches("^ca-app-pub-\\d{16}/\\d{10}$");
    }

    public static boolean isShowingFullScreenAdStatic() {
        GoldPriceAdMobPlugin inst = activeInstanceRef.get();
        return inst != null && inst.isShowingFullscreenAd;
    }

    public static boolean isPrimaryAdMobActiveStatic() {
        GoldPriceAdMobPlugin inst = activeInstanceRef.get();
        return inst != null && inst.gmsReady && inst.admobEnabled && !inst.premiumAdFree;
    }

    public static void notifyPartnerFullScreenShownStatic() {
        GoldPriceAdMobPlugin inst = activeInstanceRef.get();
        if (inst != null) {
            inst.lastFullScreenAdShownAtMs = System.currentTimeMillis();
        }
    }

    public static void setMandatoryUpdateBlocking(boolean blocking) {
        mandatoryUpdateBlocking = blocking;
        GoldPriceYandexAdsPlugin.setMandatoryUpdateBlocking(blocking);
        GoldPriceAdMobPlugin inst = activeInstanceRef.get();
        if (inst != null && blocking) {
            inst.mainHandler.post(inst::clearAllAdsOnUi);
        }
    }

    public static boolean isEmulatorBuild() {
        String fp = Build.FINGERPRINT != null ? Build.FINGERPRINT.toLowerCase(Locale.US) : "";
        String model = Build.MODEL != null ? Build.MODEL.toLowerCase(Locale.US) : "";
        String product = Build.PRODUCT != null ? Build.PRODUCT.toLowerCase(Locale.US) : "";
        return (
            fp.startsWith("generic") ||
            fp.contains("emulator") ||
            model.contains("google_sdk") ||
            model.contains("emulator") ||
            model.contains("sdk_gphone") ||
            product.contains("sdk_gphone") ||
            product.contains("vbox86p")
        );
    }

    public static boolean isAdActivityName(@Nullable String className) {
        if (className == null || className.isEmpty()) return false;
        return (
            "com.google.android.gms.ads.AdActivity".equals(className) ||
            "com.facebook.ads.AudienceNetworkActivity".equals(className) ||
            className.startsWith("com.unity3d.") ||
            className.startsWith("com.vungle.ads.") ||
            className.startsWith("com.yandex.mobile.ads.") ||
            className.startsWith("com.monetization.ads.")
        );
    }

    public static boolean isTransientSystemOrAuthActivity(@Nullable String className) {
        if (className == null || className.isEmpty()) return false;
        String lower = className.toLowerCase(Locale.US);
        return (
            lower.contains("googleapiactivity") ||
            lower.contains("signin") ||
            lower.contains("credential") ||
            lower.contains("billing") ||
            lower.contains("customtabs")
        );
    }

    public static String normalizeAdLanguage(@Nullable String lang) {
        return lang != null && "en".equalsIgnoreCase(lang.trim()) ? "en" : "ar";
    }

    public static String normalizeSlotKey(@Nullable String slotKey) {
        return slotKey == null ? "" : slotKey.trim();
    }

    public static String normalizeBannerVariant(@Nullable String variant) {
        if (variant == null) return "banner";
        String v = variant.trim().toLowerCase(Locale.US);
        return ("medium_rectangle".equals(v) || "mrec".equals(v)) ? "medium_rectangle" : "banner";
    }

    public static String normalizeNativeVariant(@Nullable String variant) {
        if (variant == null) return "native";
        String v = variant.trim().toLowerCase(Locale.US);
        return "native_banner".equals(v) ? "native_banner" : "native";
    }

    public static boolean shouldReloadForSlotKey(@Nullable String currentSlotKey, @Nullable String incomingSlotKey) {
        String next = normalizeSlotKey(incomingSlotKey);
        if (next.isEmpty()) return false;
        return !next.equals(normalizeSlotKey(currentSlotKey));
    }

    public static String sanitizeDiagnosticMessage(@Nullable String msg) {
        if (msg == null) return "";
        String clean = msg.replaceAll("[\\r\\n\\t]+", " ").trim();
        return clean.length() > 180 ? clean.substring(0, 180) : clean;
    }

    public static String resolveWinningProviderName(@Nullable String adapterClassName) {
        if (adapterClassName == null || adapterClassName.isEmpty()) return "admob";
        String lower = adapterClassName.toLowerCase(Locale.US);
        if (lower.contains("facebook") || lower.contains("audiencenetwork")) return "meta";
        if (lower.contains("unity")) return "unity";
        if (lower.contains("vungle") || lower.contains("liftoff")) return "liftoff";
        if (lower.contains("yandex") || lower.contains("monetization.ads")) return "yandex";
        return "admob";
    }

    public static long computeFailureBackoffMs(int consecutiveFailures, int errorCode) {
        if (consecutiveFailures <= 0) return 0L;
        long base = (errorCode == AdRequest.ERROR_CODE_NO_FILL) ? BACKOFF_NO_FILL_BASE_MS : BACKOFF_DEFAULT_BASE_MS;
        int shift = Math.min(4, Math.max(0, consecutiveFailures - 1));
        return Math.min(BACKOFF_MAX_MS, base * (1L << shift));
    }

    // =========================================================================
    // PLUGIN LIFECYCLE
    // =========================================================================
    @Override
    public void load() {
        super.load();
        activeInstanceRef = new WeakReference<>(this);
        pluginLoadedAtElapsedMs = SystemClock.elapsedRealtime();
        Activity activity = getActivity();
        if (activity == null) return;

        cssToPxRatio = activity.getResources().getDisplayMetrics().density;
        gmsReady = isGmsAvailable(activity);
        testMode = isAppDebuggable(activity) || isEmulatorBuild();
        if (!gmsReady) return;

        isActivityResumed = true;
        registerAppLifecycleCallbacksIfNeeded(activity);
        ensureOverlayHostAndScrollListener();
        startNonBlockingConsentAndSdkInit();
    }

    @Override
    protected void handleOnResume() {
        super.handleOnResume();
        isActivityResumed = true;
        mainHandler.post(this::repositionAllOverlaysOnUi);
    }

    @Override
    protected void handleOnPause() {
        isActivityResumed = false;
        super.handleOnPause();
    }

    @Override
    protected void handleOnDestroy() {
        mainHandler.post(this::clearAllAdsOnUi);
        super.handleOnDestroy();
    }

    private void registerAppLifecycleCallbacksIfNeeded(@NonNull Activity activity) {
        Application app = activity.getApplication();
        if (app == null || !lifecycleRegistered.compareAndSet(false, true)) return;
        registeredApplication = app;
        activeStartedActivities = 1;
        appLifecycleCallbacks = new Application.ActivityLifecycleCallbacks() {
            @Override
            public void onActivityCreated(@NonNull Activity act, @Nullable Bundle savedInstanceState) {}

            @Override
            public void onActivityStarted(@NonNull Activity act) {
                String cls = act.getClass().getName();
                if (isAdActivityName(cls) || isTransientSystemOrAuthActivity(cls)) return;
                boolean returningFromBg = activeStartedActivities == 0 && appWentBackgroundAtMs > 0L;
                activeStartedActivities += 1;
                if (returningFromBg) {
                    final long bgDurationMs = Math.max(0L, System.currentTimeMillis() - appWentBackgroundAtMs);
                    appWentBackgroundAtMs = 0L;
                    if (bgDurationMs >= APP_OPEN_MIN_BACKGROUND_MS) {
                        mainHandler.postDelayed(() -> {
                            if (isEffectiveAdsAllowed() && isActivityResumed && !isShowingFullscreenAd && !imeVisible) {
                                boolean shown = showAppOpenAdIfReady("warm_resume");
                                if (!shown) {
                                    GoldPriceYandexAdsPlugin.onPrimaryAdMobAppOpenFailedStatic(false);
                                }
                            }
                        }, 180L);
                    }
                }
            }

            @Override
            public void onActivityResumed(@NonNull Activity act) {}

            @Override
            public void onActivityPaused(@NonNull Activity act) {}

            @Override
            public void onActivityStopped(@NonNull Activity act) {
                String cls = act.getClass().getName();
                if (isAdActivityName(cls) || isTransientSystemOrAuthActivity(cls)) return;
                activeStartedActivities = Math.max(0, activeStartedActivities - 1);
                if (activeStartedActivities == 0 && !act.isChangingConfigurations() && !isShowingFullscreenAd) {
                    appWentBackgroundAtMs = System.currentTimeMillis();
                }
            }

            @Override
            public void onActivitySaveInstanceState(@NonNull Activity act, @Nullable Bundle outState) {}

            @Override
            public void onActivityDestroyed(@NonNull Activity act) {}
        };
        app.registerActivityLifecycleCallbacks(appLifecycleCallbacks);
    }

    private boolean isGmsAvailable(Context ctx) {
        try {
            return GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(ctx) == ConnectionResult.SUCCESS;
        } catch (Throwable t) {
            return false;
        }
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

    private boolean isEffectiveAdsAllowed() {
        return !mandatoryUpdateBlocking && gmsReady && admobEnabled && !premiumAdFree && adsAllowedByRoute;
    }

    // =========================================================================
    // NON-BLOCKING UMP 4.0 + OFF-MAIN-THREAD MEDIATION SDK INITIALIZATION
    // =========================================================================
    private void startNonBlockingConsentAndSdkInit() {
        final Activity activity = getActivity();
        if (activity == null || !gmsReady) return;

        try {
            consentInformation = UserMessagingPlatform.getConsentInformation(activity);
            ConsentRequestParameters params = new ConsentRequestParameters.Builder().build();
            consentInformation.requestConsentInfoUpdate(
                activity,
                params,
                () -> {
                    consentEvaluated.set(true);
                    if (consentInformation != null && consentInformation.isConsentFormAvailable()) {
                        UserMessagingPlatform.loadAndShowConsentFormIfRequired(activity, formError -> {
                            startMobileAdsSdkOffMainThread();
                        });
                    } else {
                        startMobileAdsSdkOffMainThread();
                    }
                },
                requestError -> {
                    consentEvaluated.set(true);
                    startMobileAdsSdkOffMainThread();
                }
            );
            // Fast-path: if UMP already cached consent from previous launch, initialize MobileAds at 0ms
            if (consentInformation.canRequestAds()) {
                consentEvaluated.set(true);
                startMobileAdsSdkOffMainThread();
            }
        } catch (Throwable t) {
            consentEvaluated.set(true);
            startMobileAdsSdkOffMainThread();
        }
    }

    private void configurePartnerPrivacyFlags(@NonNull Context ctx, boolean limitedDataUse) {
        // 1. Meta Audience Network
        if (BuildConfig.ENABLE_META_AUDIENCE_NETWORK && metaAdsEnabled && !premiumAdFree) {
            try {
                Class<?> adSettingsCls = Class.forName("com.facebook.ads.AdSettings");
                adSettingsCls.getMethod("setTestMode", boolean.class).invoke(null, testMode);
                if (limitedDataUse) {
                    adSettingsCls
                        .getMethod("setDataProcessingOptions", String[].class, int.class, int.class)
                        .invoke(null, (Object) new String[] { "LDU" }, 0, 0);
                } else {
                    adSettingsCls
                        .getMethod("setDataProcessingOptions", String[].class)
                        .invoke(null, (Object) new String[] {});
                }
            } catch (Throwable ignored) {}
        }

        // 2. Unity Ads
        if (BuildConfig.ENABLE_UNITY_MEDIATION && unityAdsEnabled && !premiumAdFree) {
            try {
                Class<?> metaDataCls = Class.forName("com.unity3d.ads.metadata.MetaData");
                Object privacyMeta = metaDataCls.getConstructor(Context.class).newInstance(ctx);
                metaDataCls.getMethod("set", String.class, Object.class).invoke(privacyMeta, "privacy.consent", !limitedDataUse);
                metaDataCls.getMethod("commit").invoke(privacyMeta);
            } catch (Throwable ignored) {}
        }

        // 3. Liftoff Monetize (Vungle)
        if (BuildConfig.ENABLE_LIFTOFF_MEDIATION && liftoffAdsEnabled && !premiumAdFree) {
            try {
                Class<?> vunglePrivacy = Class.forName("com.vungle.ads.VunglePrivacySettings");
                vunglePrivacy.getMethod("setGDPRStatus", boolean.class, String.class).invoke(null, !limitedDataUse, "1.0.0");
                vunglePrivacy.getMethod("setCCPAStatus", boolean.class).invoke(null, !limitedDataUse);
            } catch (Throwable ignored) {}
        }
    }

    private void startMobileAdsSdkOffMainThread() {
        if (sdkInitialized.get() || !sdkInitializing.compareAndSet(false, true)) return;
        final Activity activity = getActivity();
        if (activity == null) {
            sdkInitializing.set(false);
            return;
        }
        final Context appCtx = activity.getApplicationContext();
        final long startMs = SystemClock.elapsedRealtime();

        bgExecutor.execute(() -> {
            try {
                configurePartnerPrivacyFlags(appCtx, nonPersonalizedOnly);
                MobileAds.initialize(appCtx, initializationStatus -> {
                    sdkInitializing.set(false);
                    sdkInitialized.set(true);
                    long initLatency = Math.max(0L, SystemClock.elapsedRealtime() - startMs);
                    logAdapterStatusSummary(initializationStatus, initLatency);

                    mainHandler.post(() -> {
                        if (admobEnabled && !premiumAdFree && !mandatoryUpdateBlocking) {
                            // 0ms Cold-Start App Open load ONLY (Interstitial waits for 22s Engaged Preload!)
                            loadAppOpenAd(true);
                            // Load any native or sticky banner slots already mounted on screen
                            for (NativeSlotHolder holder : nativeSlots.values()) {
                                if (!holder.loaded && !holder.loading && !holder.failed) {
                                    loadNativeForSlotOnUi(holder);
                                }
                            }
                            if (bannerVisible && !bannerLoaded && !bannerLoading) {
                                ensureBannerCreatedAndLoadedOnUi(bannerWidthDp, bannerSlotKey, bannerVariant);
                            }
                        }
                    });
                });
            } catch (Throwable t) {
                sdkInitializing.set(false);
                Log.w(LOG_TAG, "MobileAds.initialize error: " + t.getMessage());
            }
        });
    }

    private void logAdapterStatusSummary(@Nullable InitializationStatus status, long initLatencyMs) {
        if (status == null) return;
        try {
            Map<String, AdapterStatus> map = status.getAdapterStatusMap();
            StringBuilder sb = new StringBuilder("Mediation initialized in ").append(initLatencyMs).append("ms: ");
            if (map != null) {
                for (Map.Entry<String, AdapterStatus> e : map.entrySet()) {
                    AdapterStatus s = e.getValue();
                    sb.append(e.getKey())
                        .append("=")
                        .append(s != null ? s.getInitializationState().name() : "UNKNOWN")
                        .append("; ");
                }
            }
            Log.i(LOG_TAG, sb.toString());
        } catch (Throwable ignored) {}
    }

    private AdRequest buildAdRequest() {
        AdRequest.Builder builder = new AdRequest.Builder();
        if (nonPersonalizedOnly) {
            Bundle extras = new Bundle();
            extras.putString("npa", "1");
            builder.addNetworkExtrasBundle(AdMobAdapter.class, extras);
        }
        return builder.build();
    }

    private String getEffectiveAppOpenUnitId() {
        if (testMode) return TEST_APP_OPEN_UNIT_ID;
        return isValidAdMobUnitId(runtimeAppOpenUnitId) ? runtimeAppOpenUnitId : "";
    }

    private String getEffectiveInterstitialUnitId() {
        if (testMode) return TEST_INTERSTITIAL_UNIT_ID;
        return isValidAdMobUnitId(runtimeInterstitialUnitId) ? runtimeInterstitialUnitId : "";
    }

    private String getEffectiveBannerUnitId(@NonNull String variant) {
        if ("medium_rectangle".equals(variant)) {
            if (testMode) return TEST_MEDIUM_RECTANGLE_UNIT_ID;
            if (isValidAdMobUnitId(runtimeMediumRectangleUnitId)) return runtimeMediumRectangleUnitId;
        }
        if (testMode) return TEST_BANNER_UNIT_ID;
        return isValidAdMobUnitId(runtimeBannerUnitId) ? runtimeBannerUnitId : "";
    }

    private String getEffectiveRewardedUnitId() {
        if (testMode) return TEST_REWARDED_UNIT_ID;
        return isValidAdMobUnitId(runtimeRewardedUnitId) ? runtimeRewardedUnitId : "";
    }

    private String getEffectiveRewardedInterstitialUnitId() {
        if (testMode) return TEST_REWARDED_INTERSTITIAL_UNIT_ID;
        return isValidAdMobUnitId(runtimeRewardedInterstitialUnitId) ? runtimeRewardedInterstitialUnitId : "";
    }

    private String getEffectiveNativeUnitId(int unitIndex) {
        if (testMode) return TEST_NATIVE_UNIT_ID;
        String[] units = runtimeNativeUnitIds;
        if (units == null || units.length == 0) return "";
        int safeIdx = Math.abs(unitIndex) % units.length;
        String candidate = units[safeIdx];
        return isValidAdMobUnitId(candidate) ? candidate : "";
    }

    // =========================================================================
    // 1. APP OPEN AD (0ms Cold-Start + >= 30s Background Warm-Resume)
    // =========================================================================
    private boolean isAppOpenFresh() {
        return appOpenAd != null && (SystemClock.elapsedRealtime() - appOpenLoadedAtElapsedMs) < APP_OPEN_EXPIRY_MS;
    }

    private void loadAppOpenAd(final boolean autoShowForColdStart) {
        if (!gmsReady || !sdkInitialized.get() || !admobEnabled || premiumAdFree || mandatoryUpdateBlocking) {
            return;
        }
        if (isAppOpenFresh()) {
            if (autoShowForColdStart && !coldStartAppOpenHandled) {
                showAppOpenAdIfReady("cold_start_cached");
            }
            return;
        }
        if (appOpenLoading) return;
        long nowWall = System.currentTimeMillis();
        if (!autoShowForColdStart && appOpenNextAllowedAtMs > nowWall) return;

        final Activity activity = getActivity();
        if (activity == null || !isNetworkConnected(activity)) return;

        final String unitId = getEffectiveAppOpenUnitId();
        if (unitId.isEmpty()) {
            appOpenLastStatus = "unconfigured";
            if (autoShowForColdStart && !coldStartAppOpenHandled) {
                coldStartAppOpenHandled = true;
                GoldPriceYandexAdsPlugin.onPrimaryAdMobAppOpenFailedStatic(true);
            }
            return;
        }

        appOpenLoading = true;
        appOpenLastStatus = "loading";
        final long reqStart = SystemClock.elapsedRealtime();
        emitLifecycle("ad_request_started", "appOpen", unitId, "app_open", "admob", 0L, null, null);

        AppOpenAd.load(
            activity.getApplicationContext(),
            unitId,
            buildAdRequest(),
            new AppOpenAd.AppOpenAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull AppOpenAd ad) {
                    appOpenLoading = false;
                    appOpenFailures = 0;
                    appOpenNextAllowedAtMs = 0L;
                    appOpenAd = ad;
                    appOpenLoadedAtElapsedMs = SystemClock.elapsedRealtime();
                    appOpenMediationAdapter = extractWinningAdapterClass(ad.getResponseInfo());
                    String provider = resolveWinningProviderName(appOpenMediationAdapter);
                    appOpenLastStatus = "ready";
                    long latency = Math.max(0L, appOpenLoadedAtElapsedMs - reqStart);
                    recordAuctionOutcome("app_open", unitId, true, ad.getResponseInfo(), null);
                    emitLifecycle("ad_load_succeeded", "appOpen", unitId, "app_open", provider, latency, null, null);

                    if (autoShowForColdStart && !coldStartAppOpenHandled) {
                        long sinceLaunch = SystemClock.elapsedRealtime() - pluginLoadedAtElapsedMs;
                        if (sinceLaunch <= COLD_START_APP_OPEN_WINDOW_MS && isActivityResumed && !isShowingFullscreenAd) {
                            showAppOpenAdIfReady("cold_start");
                        } else {
                            coldStartAppOpenHandled = true;
                        }
                    }
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    appOpenLoading = false;
                    appOpenAd = null;
                    appOpenFailures += 1;
                    appOpenNextAllowedAtMs =
                        System.currentTimeMillis() + computeFailureBackoffMs(appOpenFailures, loadAdError.getCode());
                    appOpenLastStatus = "failed:" + loadAdError.getCode();
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("app_open", unitId, false, null, loadAdError);
                    emitLifecycle(
                        loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                        "appOpen",
                        unitId,
                        "app_open",
                        "admob",
                        latency,
                        String.valueOf(loadAdError.getCode()),
                        loadAdError.getMessage()
                    );
                    if (autoShowForColdStart && !coldStartAppOpenHandled) {
                        coldStartAppOpenHandled = true;
                        GoldPriceYandexAdsPlugin.onPrimaryAdMobAppOpenFailedStatic(true);
                    }
                }
            }
        );
    }

    private boolean showAppOpenAdIfReady(final String trigger) {
        final Activity activity = getActivity();
        if (
            activity == null ||
            activity.isFinishing() ||
            isShowingFullscreenAd ||
            rewardedFlowActive ||
            !isEffectiveAdsAllowed() ||
            imeVisible
        ) {
            return false;
        }
        if (!isAppOpenFresh()) {
            appOpenAd = null;
            loadAppOpenAd(false);
            return false;
        }
        long nowWall = System.currentTimeMillis();
        boolean isColdStart = trigger != null && trigger.startsWith("cold_start");
        if (!isColdStart && lastFullScreenAdShownAtMs > 0L && (nowWall - lastFullScreenAdShownAtMs) < appOpenCooldownMs) {
            return false;
        }

        final AppOpenAd adToShow = appOpenAd;
        appOpenAd = null;
        coldStartAppOpenHandled = true;
        isShowingFullscreenAd = true;
        final String unitId = getEffectiveAppOpenUnitId();
        final String provider = resolveWinningProviderName(appOpenMediationAdapter);

        adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                isShowingFullscreenAd = true;
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                appOpenLastStatus = "shown";
                hideOverlaysTemporarilyOnUi(true);
                emitLifecycle("ad_impression_recorded", "appOpen", unitId, trigger, provider, 0L, null, null);
                JSObject ev = new JSObject();
                ev.put("trigger", trigger);
                ev.put("adUnitId", unitId);
                ev.put("mediationAdapter", provider);
                notifyListeners("appOpenAdShown", ev);
            }

            @Override
            public void onAdDismissedFullScreenContent() {
                isShowingFullscreenAd = false;
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                appOpenLastStatus = "dismissed";
                hideOverlaysTemporarilyOnUi(false);
                repositionAllOverlaysOnUi();
                emitLifecycle("ad_dismissed", "appOpen", unitId, trigger, provider, 0L, null, null);
                notifyListeners("appOpenAdDismissed", new JSObject());
                // Pre-warm next App Open Ad after 20s delay for future warm resumes
                mainHandler.postDelayed(() -> loadAppOpenAd(false), 20_000L);
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                isShowingFullscreenAd = false;
                appOpenLastStatus = "show_failed";
                hideOverlaysTemporarilyOnUi(false);
                repositionAllOverlaysOnUi();
                emitLifecycle(
                    "ad_show_failed",
                    "appOpen",
                    unitId,
                    trigger,
                    provider,
                    0L,
                    String.valueOf(adError.getCode()),
                    adError.getMessage()
                );
                mainHandler.postDelayed(() -> loadAppOpenAd(false), 20_000L);
            }
        });

        adToShow.show(activity);
        return true;
    }

    // =========================================================================
    // 2. STICKY BOTTOM ADAPTIVE BANNER (Liftoff Excluded in AdMob Mediation Group)
    // =========================================================================
    private void ensureBannerCreatedAndLoadedOnUi(
        int widthDp,
        @NonNull String incomingSlotKey,
        @NonNull String cleanVariant
    ) {
        final Activity activity = getActivity();
        if (
            activity == null ||
            overlayHost == null ||
            !sdkInitialized.get() ||
            !isEffectiveAdsAllowed() ||
            !isNetworkConnected(activity)
        ) {
            return;
        }
        final String unitId = getEffectiveBannerUnitId(cleanVariant);
        if (unitId.isEmpty()) {
            bannerLastStatus = "unconfigured";
            destroyBannerOnUi();
            JSObject failEv = new JSObject();
            failEv.put("slotKey", incomingSlotKey);
            failEv.put("variant", cleanVariant);
            failEv.put("code", AdRequest.ERROR_CODE_NO_FILL);
            failEv.put("message", "banner_unit_unconfigured");
            notifyListeners("bannerAdFailed", failEv);
            return;
        }

        boolean variantChanged = !cleanVariant.equals(bannerVariant);
        boolean slotChanged = shouldReloadForSlotKey(bannerSlotKey, incomingSlotKey);
        boolean widthChanged = !"medium_rectangle".equals(cleanVariant) && Math.abs(bannerWidthDp - widthDp) > 24;

        if (bannerAdView != null && bannerLoaded && !variantChanged && !widthChanged && !slotChanged) {
            JSObject ev = new JSObject();
            ev.put("adUnitId", unitId);
            ev.put("slotKey", bannerSlotKey);
            ev.put("variant", bannerVariant);
            ev.put("renderedHeightDp", bannerMeasuredHeightDp);
            ev.put("mediationAdapter", resolveWinningProviderName(bannerMediationAdapter));
            notifyListeners("bannerAdLoaded", ev);
            return;
        }
        if (bannerLoading && !variantChanged && !widthChanged) {
            return;
        }
        long nowMs = System.currentTimeMillis();
        if (bannerNextAllowedAtMs > nowMs && bannerAdView == null) {
            return;
        }

        destroyBannerOnUi();
        boolean useMrec = "medium_rectangle".equals(cleanVariant) && widthDp >= 300;
        bannerWidthDp = widthDp;
        bannerVariant = useMrec ? "medium_rectangle" : "banner";
        if (!incomingSlotKey.isEmpty()) bannerSlotKey = incomingSlotKey;

        final long reqGen = ++bannerLoadGen;
        final String loadSlotKey = bannerSlotKey;
        final String loadVariant = bannerVariant;
        final AdSize adSize = useMrec
            ? AdSize.MEDIUM_RECTANGLE
            : AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(activity, widthDp);
        final long reqStart = SystemClock.elapsedRealtime();

        bannerWrapper = new FrameLayout(activity);
        bannerWrapper.setClickable(false);
        bannerAdView = new AdView(activity);
        bannerAdView.setAdUnitId(unitId);
        bannerAdView.setAdSize(adSize);
        bannerAdView.setAdListener(new AdListener() {
            @Override
            public void onAdLoaded() {
                if (reqGen != bannerLoadGen) return;
                bannerLoading = false;
                bannerLoaded = true;
                bannerFailures = 0;
                bannerNextAllowedAtMs = 0L;
                bannerLastStatus = "loaded";
                bannerMediationAdapter = extractWinningAdapterClass(bannerAdView.getResponseInfo());
                String provider = resolveWinningProviderName(bannerMediationAdapter);
                int hDp = adSize.getHeight() > 0 ? adSize.getHeight() : (useMrec ? 250 : 60);
                bannerMeasuredHeightDp = hDp;

                long lat = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                recordAuctionOutcome(loadVariant, unitId, true, bannerAdView.getResponseInfo(), null);
                emitLifecycle("ad_load_succeeded", loadVariant, unitId, loadSlotKey, provider, lat, null, null);

                repositionAllOverlaysOnUi();

                JSObject ev = new JSObject();
                ev.put("adUnitId", unitId);
                ev.put("slotKey", loadSlotKey);
                ev.put("variant", loadVariant);
                ev.put("renderedHeightDp", hDp);
                ev.put("mediationAdapter", provider);
                notifyListeners("bannerAdLoaded", ev);
            }

            @Override
            public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                if (reqGen != bannerLoadGen) return;
                bannerLoading = false;
                bannerLoaded = false;
                bannerFailures += 1;
                bannerNextAllowedAtMs =
                    System.currentTimeMillis() + computeFailureBackoffMs(bannerFailures, loadAdError.getCode());
                bannerLastStatus = "failed:" + loadAdError.getCode();
                if (bannerWrapper != null) {
                    bannerWrapper.setVisibility(View.GONE);
                }
                long lat = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                recordAuctionOutcome(loadVariant, unitId, false, null, loadAdError);
                emitLifecycle(
                    loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                    loadVariant,
                    unitId,
                    loadSlotKey,
                    "admob",
                    lat,
                    String.valueOf(loadAdError.getCode()),
                    loadAdError.getMessage()
                );
                repositionAllOverlaysOnUi();

                JSObject ev = new JSObject();
                ev.put("slotKey", loadSlotKey);
                ev.put("variant", loadVariant);
                ev.put("code", loadAdError.getCode());
                ev.put("errorCode", loadAdError.getCode());
                ev.put("message", loadAdError.getMessage());
                notifyListeners("bannerAdFailed", ev);
            }

            @Override
            public void onAdImpression() {
                if (reqGen != bannerLoadGen) return;
                String provider = resolveWinningProviderName(bannerMediationAdapter);
                emitLifecycle("ad_impression_recorded", loadVariant, unitId, loadSlotKey, provider, 0L, null, null);
            }
        });

        FrameLayout.LayoutParams adLp = new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.WRAP_CONTENT,
            ViewGroup.LayoutParams.WRAP_CONTENT,
            Gravity.CENTER_HORIZONTAL
        );
        bannerWrapper.addView(bannerAdView, adLp);
        overlayHost.addView(bannerWrapper, new FrameLayout.LayoutParams(
            dpToPx(activity, widthDp),
            ViewGroup.LayoutParams.WRAP_CONTENT
        ));
        bannerWrapper.setVisibility(View.INVISIBLE);

        bannerLoading = true;
        bannerLastStatus = "loading";
        emitLifecycle("ad_request_started", loadVariant, unitId, loadSlotKey, "admob", 0L, null, null);
        bannerAdView.loadAd(buildAdRequest());
    }

    private void destroyBannerOnUi() {
        bannerLoading = false;
        bannerLoaded = false;
        if (bannerAdView != null) {
            try {
                bannerAdView.destroy();
            } catch (Throwable ignored) {}
            bannerAdView = null;
        }
        if (bannerWrapper != null && overlayHost != null) {
            try {
                overlayHost.removeView(bannerWrapper);
            } catch (Throwable ignored) {}
        }
        bannerWrapper = null;
    }

    // =========================================================================
    // 3. NATURAL-NAVIGATION INTERSTITIAL (22s Engaged Preload, 60s Cooldown)
    // =========================================================================
    private boolean isInterstitialFresh() {
        return interstitialAd != null && (System.currentTimeMillis() - interstitialLoadedAtMs) < FULLSCREEN_CACHE_MAX_AGE_MS;
    }

    private void preloadInterstitialInternal() {
        if (!gmsReady || !sdkInitialized.get() || !admobEnabled || premiumAdFree || mandatoryUpdateBlocking) {
            return;
        }
        if (interstitialLoading || isInterstitialFresh()) return;
        if (interstitialShownCount >= interstitialMaxPerSession) return;
        long nowMs = System.currentTimeMillis();
        if (interstitialNextAllowedAtMs > nowMs) return;

        final Activity activity = getActivity();
        if (activity == null || !isNetworkConnected(activity)) return;

        final String unitId = getEffectiveInterstitialUnitId();
        if (unitId.isEmpty()) {
            interstitialLastStatus = "unconfigured";
            return;
        }

        interstitialLoading = true;
        interstitialLastStatus = "loading";
        final long reqStart = SystemClock.elapsedRealtime();
        emitLifecycle("ad_request_started", "interstitial", unitId, "engaged_preload", "admob", 0L, null, null);

        InterstitialAd.load(
            activity.getApplicationContext(),
            unitId,
            buildAdRequest(),
            new InterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull InterstitialAd ad) {
                    interstitialLoading = false;
                    interstitialFailures = 0;
                    interstitialNextAllowedAtMs = 0L;
                    interstitialAd = ad;
                    interstitialLoadedAtMs = System.currentTimeMillis();
                    interstitialMediationAdapter = extractWinningAdapterClass(ad.getResponseInfo());
                    String provider = resolveWinningProviderName(interstitialMediationAdapter);
                    interstitialLastStatus = "ready";
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("interstitial", unitId, true, ad.getResponseInfo(), null);
                    emitLifecycle("ad_load_succeeded", "interstitial", unitId, "engaged_preload", provider, latency, null, null);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    interstitialLoading = false;
                    interstitialAd = null;
                    interstitialFailures += 1;
                    interstitialNextAllowedAtMs =
                        System.currentTimeMillis() + computeFailureBackoffMs(interstitialFailures, loadAdError.getCode());
                    interstitialLastStatus = "failed:" + loadAdError.getCode();
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("interstitial", unitId, false, null, loadAdError);
                    emitLifecycle(
                        loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                        "interstitial",
                        unitId,
                        "engaged_preload",
                        "admob",
                        latency,
                        String.valueOf(loadAdError.getCode()),
                        loadAdError.getMessage()
                    );
                }
            }
        );
    }

    private void showInterstitialInternal(final String placement, @Nullable final PluginCall optionalCall) {
        final Activity activity = getActivity();
        long nowMs = System.currentTimeMillis();

        if (
            activity == null ||
            activity.isFinishing() ||
            !isActivityResumed ||
            isShowingFullscreenAd ||
            rewardedFlowActive ||
            imeVisible ||
            !isEffectiveAdsAllowed()
        ) {
            if (optionalCall != null) {
                JSObject res = new JSObject();
                res.put("shown", false);
                res.put("reason", "blocked_state");
                optionalCall.resolve(res);
            }
            return;
        }
        if (interstitialShownCount >= interstitialMaxPerSession) {
            if (optionalCall != null) {
                optionalCall.resolve(new JSObject().put("shown", false).put("reason", "session_cap_reached"));
            }
            return;
        }
        if (lastRewardedCompletedAtMs > 0L && (nowMs - lastRewardedCompletedAtMs) < rewardedPriorityGraceMs) {
            if (optionalCall != null) {
                optionalCall.resolve(new JSObject().put("shown", false).put("reason", "rewarded_grace_active"));
            }
            return;
        }
        if (lastFullScreenAdShownAtMs > 0L && (nowMs - lastFullScreenAdShownAtMs) < interstitialCooldownMs) {
            if (optionalCall != null) {
                optionalCall.resolve(new JSObject().put("shown", false).put("reason", "cooldown"));
            }
            return;
        }
        if (!isInterstitialFresh()) {
            interstitialAd = null;
            if (!interstitialLoading) {
                preloadInterstitialInternal();
            }
            if (optionalCall != null) {
                optionalCall.resolve(new JSObject().put("shown", false).put("reason", "not_ready"));
            }
            return;
        }

        final InterstitialAd adToShow = interstitialAd;
        interstitialAd = null;
        isShowingFullscreenAd = true;
        final String unitId = getEffectiveInterstitialUnitId();
        final String provider = resolveWinningProviderName(interstitialMediationAdapter);
        final AtomicBoolean resolved = new AtomicBoolean(false);

        adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
            @Override
            public void onAdShowedFullScreenContent() {
                isShowingFullscreenAd = true;
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                interstitialShownCount++;
                interstitialLastStatus = "shown";
                hideOverlaysTemporarilyOnUi(true);
                emitLifecycle("ad_impression_recorded", "interstitial", unitId, placement, provider, 0L, null, null);
                JSObject ev = new JSObject();
                ev.put("placement", placement);
                ev.put("adUnitId", unitId);
                ev.put("mediationAdapter", provider);
                notifyListeners("interstitialAdShown", ev);
            }

            @Override
            public void onAdDismissedFullScreenContent() {
                isShowingFullscreenAd = false;
                lastFullScreenAdShownAtMs = System.currentTimeMillis();
                interstitialLastStatus = "dismissed";
                hideOverlaysTemporarilyOnUi(false);
                repositionAllOverlaysOnUi();
                emitLifecycle("ad_dismissed", "interstitial", unitId, placement, provider, 0L, null, null);
                if (optionalCall != null && resolved.compareAndSet(false, true)) {
                    JSObject res = new JSObject();
                    res.put("shown", true);
                    res.put("dismissed", true);
                    res.put("adUnitId", unitId);
                    res.put("mediationAdapter", provider);
                    optionalCall.resolve(res);
                }
                // Schedule next engaged preload 20s before cooldown expires so Show Rate stays high
                long preloadDelay = Math.max(15_000L, interstitialCooldownMs - 20_000L);
                mainHandler.postDelayed(() -> preloadInterstitialInternal(), preloadDelay);
            }

            @Override
            public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                isShowingFullscreenAd = false;
                interstitialLastStatus = "show_failed";
                hideOverlaysTemporarilyOnUi(false);
                repositionAllOverlaysOnUi();
                emitLifecycle(
                    "ad_show_failed",
                    "interstitial",
                    unitId,
                    placement,
                    provider,
                    0L,
                    String.valueOf(adError.getCode()),
                    adError.getMessage()
                );
                if (optionalCall != null && resolved.compareAndSet(false, true)) {
                    optionalCall.resolve(new JSObject().put("shown", false).put("reason", "show_failed"));
                }
            }
        });

        adToShow.show(activity);
    }

    // =========================================================================
    // 4. REWARDED & REWARDED INTERSTITIAL (0ms Manual CTA + SSV Support)
    // =========================================================================
    private boolean isRewardedFresh() {
        return rewardedAd != null && (System.currentTimeMillis() - rewardedLoadedAtMs) < FULLSCREEN_CACHE_MAX_AGE_MS;
    }

    private void preloadRewardedInternal(@Nullable Runnable onDone) {
        if (!gmsReady || !sdkInitialized.get() || !admobEnabled || premiumAdFree || mandatoryUpdateBlocking) {
            if (onDone != null) onDone.run();
            return;
        }
        if (isRewardedFresh()) {
            if (onDone != null) onDone.run();
            return;
        }
        final Activity activity = getActivity();
        final String unitId = getEffectiveRewardedUnitId();
        if (activity == null || unitId.isEmpty() || !isNetworkConnected(activity)) {
            rewardedLastStatus = unitId.isEmpty() ? "unconfigured" : "offline";
            if (onDone != null) onDone.run();
            return;
        }
        if (onDone != null) {
            pendingRewardedCallbacks.add(onDone);
        }
        if (rewardedLoading) return;

        rewardedLoading = true;
        rewardedLastStatus = "loading";
        final long reqStart = SystemClock.elapsedRealtime();
        emitLifecycle("ad_request_started", "rewarded", unitId, "rewarded_cta", "admob", 0L, null, null);

        RewardedAd.load(
            activity.getApplicationContext(),
            unitId,
            buildAdRequest(),
            new RewardedAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedAd ad) {
                    rewardedLoading = false;
                    rewardedFailures = 0;
                    rewardedNextAllowedAtMs = 0L;
                    rewardedAd = ad;
                    rewardedLoadedAtMs = System.currentTimeMillis();
                    rewardedMediationAdapter = extractWinningAdapterClass(ad.getResponseInfo());
                    String provider = resolveWinningProviderName(rewardedMediationAdapter);
                    rewardedLastStatus = "ready";
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("rewarded", unitId, true, ad.getResponseInfo(), null);
                    emitLifecycle("ad_load_succeeded", "rewarded", unitId, "rewarded_cta", provider, latency, null, null);
                    flushCallbacks(pendingRewardedCallbacks);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    rewardedLoading = false;
                    rewardedAd = null;
                    rewardedFailures += 1;
                    rewardedNextAllowedAtMs =
                        System.currentTimeMillis() + computeFailureBackoffMs(rewardedFailures, loadAdError.getCode());
                    rewardedLastStatus = "failed:" + loadAdError.getCode();
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("rewarded", unitId, false, null, loadAdError);
                    emitLifecycle(
                        loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                        "rewarded",
                        unitId,
                        "rewarded_cta",
                        "admob",
                        latency,
                        String.valueOf(loadAdError.getCode()),
                        loadAdError.getMessage()
                    );
                    flushCallbacks(pendingRewardedCallbacks);
                }
            }
        );
    }

    private boolean isRewardedInterstitialFresh() {
        return (
            rewardedInterstitialAd != null &&
            (System.currentTimeMillis() - rewardedInterstitialLoadedAtMs) < FULLSCREEN_CACHE_MAX_AGE_MS
        );
    }

    private void preloadRewardedInterstitialInternal(@Nullable Runnable onDone) {
        if (!gmsReady || !sdkInitialized.get() || !admobEnabled || premiumAdFree || mandatoryUpdateBlocking) {
            if (onDone != null) onDone.run();
            return;
        }
        if (isRewardedInterstitialFresh()) {
            if (onDone != null) onDone.run();
            return;
        }
        final Activity activity = getActivity();
        final String unitId = getEffectiveRewardedInterstitialUnitId();
        if (activity == null || unitId.isEmpty() || !isNetworkConnected(activity)) {
            rewardedInterstitialLastStatus = unitId.isEmpty() ? "unconfigured" : "offline";
            if (onDone != null) onDone.run();
            return;
        }
        if (onDone != null) {
            pendingRewardedInterstitialCallbacks.add(onDone);
        }
        if (rewardedInterstitialLoading) return;

        rewardedInterstitialLoading = true;
        rewardedInterstitialLastStatus = "loading";
        final long reqStart = SystemClock.elapsedRealtime();
        emitLifecycle("ad_request_started", "rewardedInterstitial", unitId, "rewarded_interstitial", "admob", 0L, null, null);

        RewardedInterstitialAd.load(
            activity.getApplicationContext(),
            unitId,
            buildAdRequest(),
            new RewardedInterstitialAdLoadCallback() {
                @Override
                public void onAdLoaded(@NonNull RewardedInterstitialAd ad) {
                    rewardedInterstitialLoading = false;
                    rewardedInterstitialFailures = 0;
                    rewardedInterstitialNextAllowedAtMs = 0L;
                    rewardedInterstitialAd = ad;
                    rewardedInterstitialLoadedAtMs = System.currentTimeMillis();
                    rewardedInterstitialMediationAdapter = extractWinningAdapterClass(ad.getResponseInfo());
                    String provider = resolveWinningProviderName(rewardedInterstitialMediationAdapter);
                    rewardedInterstitialLastStatus = "ready";
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("rewarded_interstitial", unitId, true, ad.getResponseInfo(), null);
                    emitLifecycle("ad_load_succeeded", "rewardedInterstitial", unitId, "rewarded_interstitial", provider, latency, null, null);
                    flushCallbacks(pendingRewardedInterstitialCallbacks);
                }

                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    rewardedInterstitialLoading = false;
                    rewardedInterstitialAd = null;
                    rewardedInterstitialFailures += 1;
                    rewardedInterstitialNextAllowedAtMs =
                        System.currentTimeMillis() +
                        computeFailureBackoffMs(rewardedInterstitialFailures, loadAdError.getCode());
                    rewardedInterstitialLastStatus = "failed:" + loadAdError.getCode();
                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("rewarded_interstitial", unitId, false, null, loadAdError);
                    emitLifecycle(
                        loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                        "rewardedInterstitial",
                        unitId,
                        "rewarded_interstitial",
                        "admob",
                        latency,
                        String.valueOf(loadAdError.getCode()),
                        loadAdError.getMessage()
                    );
                    flushCallbacks(pendingRewardedInterstitialCallbacks);
                }
            }
        );
    }

    private void flushCallbacks(@NonNull List<Runnable> list) {
        List<Runnable> copy = new ArrayList<>(list);
        list.clear();
        for (Runnable r : copy) {
            try {
                r.run();
            } catch (Throwable ignored) {}
        }
    }

    // =========================================================================
    // 5. MULTI-SLOT CLIPPED IN-CONTENT NATIVE ADS (IVT Protection + >= 24dp Gap)
    // =========================================================================
    private void ensureOverlayHostAndScrollListener() {
        final Activity activity = getActivity();
        if (activity == null || getBridge() == null) return;
        final WebView webView = getBridge().getWebView();
        if (webView == null) return;

        mainHandler.post(() -> {
            ViewGroup parent = (ViewGroup) webView.getParent();
            if (parent == null) return;
            if (overlayHost == null) {
                overlayHost = new FrameLayout(activity);
                overlayHost.setLayoutParams(new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                ));
                overlayHost.setClickable(false);
                overlayHost.setFocusable(false);
                parent.addView(overlayHost);
            }
            if (!scrollListenerAttached) {
                scrollListenerAttached = true;
                webView.setOnScrollChangeListener((v, scrollX, scrollY, oldScrollX, oldScrollY) -> {
                    repositionAllOverlaysOnUi();
                    GoldPriceYandexAdsPlugin.onWebViewScrolledStatic(scrollY);
                });
            }
        });
    }

    private float resolveCssToPx(int viewportWidthCss) {
        Activity activity = getActivity();
        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null && webView.getWidth() > 0 && viewportWidthCss > 0) {
            float ratio = (float) webView.getWidth() / (float) viewportWidthCss;
            if (ratio >= 0.75f && ratio <= 6.0f) {
                cssToPxRatio = ratio;
                return ratio;
            }
        }
        if (cssToPxRatio > 0f) return cssToPxRatio;
        return activity != null ? activity.getResources().getDisplayMetrics().density : 2.75f;
    }

    private int dpToPx(Context ctx, float dp) {
        return Math.round(TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            dp,
            ctx.getResources().getDisplayMetrics()
        ));
    }

    private void hideOverlaysTemporarilyOnUi(boolean hide) {
        if (overlayHost != null) {
            overlayHost.setVisibility(hide ? View.INVISIBLE : View.VISIBLE);
        }
    }

    private void destroySlotHolderOnUi(NativeSlotHolder holder) {
        if (holder == null) return;
        if (holder.wrapper != null && overlayHost != null) {
            try {
                overlayHost.removeView(holder.wrapper);
            } catch (Throwable ignored) {}
            holder.wrapper = null;
        }
        if (holder.nativeAd != null) {
            try {
                holder.nativeAd.destroy();
            } catch (Throwable ignored) {}
            holder.nativeAd = null;
        }
        holder.loaded = false;
        holder.loading = false;
    }

    private void destroyAllNativeSlotsOnUi() {
        for (NativeSlotHolder h : new ArrayList<>(nativeSlots.values())) {
            destroySlotHolderOnUi(h);
        }
        nativeSlots.clear();
    }

    private void clearAllAdsOnUi() {
        destroyBannerOnUi();
        destroyAllNativeSlotsOnUi();
        appOpenAd = null;
        interstitialAd = null;
        rewardedAd = null;
        rewardedInterstitialAd = null;
        if (overlayHost != null) {
            overlayHost.setVisibility(View.INVISIBLE);
        }
    }

    private void repositionAllOverlaysOnUi() {
        if (overlayHost == null || getBridge() == null) return;
        WebView webView = getBridge().getWebView();
        Activity activity = getActivity();
        if (webView == null || activity == null) return;

        WindowInsetsCompat rootInsets = ViewCompat.getRootWindowInsets(webView);
        if (rootInsets != null) {
            imeVisible = rootInsets.isVisible(WindowInsetsCompat.Type.ime());
        }

        boolean globallyAllowed = isEffectiveAdsAllowed() && !isShowingFullscreenAd && !imeVisible;
        if (!globallyAllowed) {
            overlayHost.setVisibility(View.INVISIBLE);
            return;
        }
        overlayHost.setVisibility(View.VISIBLE);

        int currentScrollX = webView.getScrollX();
        int currentScrollY = webView.getScrollY();
        int hostHeight = overlayHost.getHeight() > 0 ? overlayHost.getHeight() : webView.getHeight();
        int visibleTop = Math.max(0, topClipPx);
        int visibleBottom = Math.max(visibleTop, hostHeight - Math.max(0, bottomClipPx));

        // 1. Position StickyBottomAdBar / In-Flow Banner first
        boolean stickyBannerShowing = false;
        int stickyBannerTopPx = visibleBottom;
        if (bannerWrapper != null) {
            if (bannerVisible && bannerLoaded) {
                int bannerH = bannerWrapper.getHeight() > 0
                    ? bannerWrapper.getHeight()
                    : dpToPx(activity, bannerMeasuredHeightDp);
                int targetY = bannerPinnedBottom
                    ? (bannerViewportTopPx > 0 ? bannerViewportTopPx : Math.max(visibleTop, visibleBottom - bannerH))
                    : (bannerDocTopPx - currentScrollY);
                bannerWrapper.setTranslationX(bannerDocLeftPx);
                bannerWrapper.setTranslationY(targetY);
                bannerWrapper.setVisibility(View.VISIBLE);
                if (bannerPinnedBottom) {
                    stickyBannerShowing = true;
                    stickyBannerTopPx = targetY;
                }
            } else {
                bannerWrapper.setVisibility(View.GONE);
            }
        }

        // Enforce >= 24dp (>= 24px) hardware clip clearance above StickyBottomAdBar!
        int nativeMaxBottom = visibleBottom;
        if (stickyBannerShowing) {
            int safetyGapPx = Math.max(24, dpToPx(activity, STICKY_BANNER_NATIVE_SAFETY_GAP_DP));
            nativeMaxBottom = Math.min(nativeMaxBottom, Math.max(visibleTop, stickyBannerTopPx - safetyGapPx));
        }

        // 2. Position & Hardware-Clip Multi-Slot In-Content Native Ads
        for (NativeSlotHolder holder : nativeSlots.values()) {
            if (holder.wrapper == null || !holder.loaded) {
                if (holder.wrapper != null) holder.wrapper.setVisibility(View.INVISIBLE);
                continue;
            }

            int screenX = holder.anchorViewportLeftPx - (currentScrollX - holder.anchorWebViewScrollXPx);
            int screenY = holder.anchorViewportTopPx - (currentScrollY - holder.anchorWebViewScrollYPx);
            int slotBottom = screenY + holder.heightPx;

            if (slotBottom <= visibleTop + 4 || screenY >= nativeMaxBottom - 4 || holder.widthPx < 120 || holder.heightPx < 70) {
                holder.wrapper.setVisibility(View.INVISIBLE);
                continue;
            }

            FrameLayout.LayoutParams lp = (FrameLayout.LayoutParams) holder.wrapper.getLayoutParams();
            if (lp == null || lp.width != holder.widthPx || lp.height != holder.heightPx) {
                lp = new FrameLayout.LayoutParams(holder.widthPx, holder.heightPx);
                holder.wrapper.setLayoutParams(lp);
            }
            holder.wrapper.setTranslationX(screenX);
            holder.wrapper.setTranslationY(screenY);

            int clipTop = Math.max(0, visibleTop - screenY);
            int clipBottom = Math.min(holder.heightPx, nativeMaxBottom - screenY);
            if (clipBottom <= clipTop + 4) {
                holder.wrapper.setVisibility(View.INVISIBLE);
            } else {
                if (clipTop > 0 || clipBottom < holder.heightPx) {
                    holder.wrapper.setClipBounds(new Rect(0, clipTop, holder.widthPx, clipBottom));
                } else {
                    holder.wrapper.setClipBounds(null);
                }
                holder.wrapper.setVisibility(View.VISIBLE);
            }
        }
    }

    private NativeAdView buildStyledNativeAdView(Context ctx, NativeAd ad, boolean light, String lang, String variant) {
        boolean isAr = !"en".equalsIgnoreCase(lang);
        boolean isCompact = "native_banner".equalsIgnoreCase(variant);

        NativeAdView adView = new NativeAdView(ctx);
        adView.setLayoutDirection(isAr ? View.LAYOUT_DIRECTION_RTL : View.LAYOUT_DIRECTION_LTR);

        // Obsidian OLED (#0B0E14 + 24K Gold border) in Dark Mode; clean white in Light Mode
        GradientDrawable cardBg = new GradientDrawable();
        cardBg.setCornerRadius(dpToPx(ctx, 16f));
        cardBg.setColor(light ? Color.parseColor("#FFFFFF") : Color.parseColor("#0B0E14"));
        cardBg.setStroke(dpToPx(ctx, 1f), light ? Color.parseColor("#E2E8F0") : Color.parseColor("#33D4AF37"));
        adView.setBackground(cardBg);

        int pad = dpToPx(ctx, 10f);
        LinearLayout root = new LinearLayout(ctx);
        root.setOrientation(isCompact ? LinearLayout.HORIZONTAL : LinearLayout.VERTICAL);
        root.setPadding(pad, pad, pad, pad);
        root.setGravity(Gravity.CENTER_VERTICAL);
        adView.addView(root, new FrameLayout.LayoutParams(
            ViewGroup.LayoutParams.MATCH_PARENT,
            ViewGroup.LayoutParams.MATCH_PARENT
        ));

        AdChoicesView choicesView = new AdChoicesView(ctx);
        adView.setAdChoicesView(choicesView);

        MediaView mediaView = new MediaView(ctx);
        mediaView.setImageScaleType(ImageView.ScaleType.CENTER_CROP);
        adView.setMediaView(mediaView);

        TextView adBadge = new TextView(ctx);
        adBadge.setText(isAr ? "إعلان" : "Ad");
        adBadge.setTextSize(TypedValue.COMPLEX_UNIT_SP, 10f);
        adBadge.setTypeface(Typeface.DEFAULT_BOLD);
        adBadge.setTextColor(light ? Color.parseColor("#78350F") : Color.parseColor("#F5D061"));
        GradientDrawable badgeBg = new GradientDrawable();
        badgeBg.setCornerRadius(dpToPx(ctx, 5f));
        badgeBg.setColor(light ? Color.parseColor("#FEF3C7") : Color.parseColor("#26D4AF37"));
        adBadge.setBackground(badgeBg);
        adBadge.setPadding(dpToPx(ctx, 6f), dpToPx(ctx, 2f), dpToPx(ctx, 6f), dpToPx(ctx, 2f));

        ImageView iconView = new ImageView(ctx);
        iconView.setScaleType(ImageView.ScaleType.CENTER_CROP);
        adView.setIconView(iconView);

        TextView headlineView = new TextView(ctx);
        headlineView.setTextSize(TypedValue.COMPLEX_UNIT_SP, isCompact ? 13f : 14f);
        headlineView.setTypeface(Typeface.DEFAULT_BOLD);
        headlineView.setTextColor(light ? Color.parseColor("#0F172A") : Color.parseColor("#F8FAFC"));
        headlineView.setMaxLines(1);
        headlineView.setEllipsize(TextUtils.TruncateAt.END);
        adView.setHeadlineView(headlineView);

        TextView bodyView = new TextView(ctx);
        bodyView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 11.5f);
        bodyView.setTextColor(light ? Color.parseColor("#475569") : Color.parseColor("#94A3B8"));
        bodyView.setMaxLines(2);
        bodyView.setEllipsize(TextUtils.TruncateAt.END);
        adView.setBodyView(bodyView);

        Button ctaButton = new Button(ctx);
        ctaButton.setAllCaps(false);
        ctaButton.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f);
        ctaButton.setTypeface(Typeface.DEFAULT_BOLD);
        ctaButton.setTextColor(Color.parseColor("#050608"));
        GradientDrawable ctaBg = new GradientDrawable();
        ctaBg.setCornerRadius(dpToPx(ctx, 10f));
        ctaBg.setColor(Color.parseColor("#D4AF37"));
        ctaButton.setBackground(ctaBg);
        ctaButton.setMinimumHeight(0);
        ctaButton.setMinHeight(0);
        ctaButton.setPadding(dpToPx(ctx, 12f), dpToPx(ctx, 6f), dpToPx(ctx, 12f), dpToPx(ctx, 6f));
        adView.setCallToActionView(ctaButton);

        if (isCompact) {
            int mediaBox = dpToPx(ctx, 120f);
            LinearLayout.LayoutParams mediaLp = new LinearLayout.LayoutParams(mediaBox, mediaBox);
            mediaLp.setMarginEnd(dpToPx(ctx, 10f));
            root.addView(mediaView, mediaLp);

            LinearLayout rightCol = new LinearLayout(ctx);
            rightCol.setOrientation(LinearLayout.VERTICAL);
            rightCol.setClickable(false);
            root.addView(rightCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));

            LinearLayout topBar = new LinearLayout(ctx);
            topBar.setOrientation(LinearLayout.HORIZONTAL);
            topBar.setGravity(Gravity.CENTER_VERTICAL);
            topBar.setClickable(false);
            topBar.addView(adBadge);
            View spacer = new View(ctx);
            spacer.setClickable(false);
            topBar.addView(spacer, new LinearLayout.LayoutParams(0, 1, 1f));
            topBar.addView(choicesView, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ));
            rightCol.addView(topBar);

            LinearLayout.LayoutParams hLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            hLp.topMargin = dpToPx(ctx, 4f);
            rightCol.addView(headlineView, hLp);

            LinearLayout.LayoutParams bLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            );
            bLp.topMargin = dpToPx(ctx, 2f);
            rightCol.addView(bodyView, bLp);

            LinearLayout.LayoutParams ctaLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                dpToPx(ctx, 34f)
            );
            ctaLp.topMargin = dpToPx(ctx, 6f);
            rightCol.addView(ctaButton, ctaLp);
        } else {
            LinearLayout headerRow = new LinearLayout(ctx);
            headerRow.setOrientation(LinearLayout.HORIZONTAL);
            headerRow.setGravity(Gravity.CENTER_VERTICAL);
            headerRow.setClickable(false);

            int iconSize = dpToPx(ctx, 36f);
            LinearLayout.LayoutParams iconLp = new LinearLayout.LayoutParams(iconSize, iconSize);
            iconLp.setMarginEnd(dpToPx(ctx, 8f));
            headerRow.addView(iconView, iconLp);

            LinearLayout titleCol = new LinearLayout(ctx);
            titleCol.setOrientation(LinearLayout.VERTICAL);
            titleCol.setClickable(false);
            LinearLayout badgeRow = new LinearLayout(ctx);
            badgeRow.setOrientation(LinearLayout.HORIZONTAL);
            badgeRow.setGravity(Gravity.CENTER_VERTICAL);
            badgeRow.setClickable(false);
            badgeRow.addView(adBadge);
            titleCol.addView(badgeRow);
            titleCol.addView(headlineView);
            headerRow.addView(titleCol, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f));
            headerRow.addView(choicesView);
            root.addView(headerRow, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ));

            LinearLayout.LayoutParams mediaLp = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            );
            mediaLp.topMargin = dpToPx(ctx, 7f);
            mediaLp.bottomMargin = dpToPx(ctx, 7f);
            root.addView(mediaView, mediaLp);

            LinearLayout bottomRow = new LinearLayout(ctx);
            bottomRow.setOrientation(LinearLayout.HORIZONTAL);
            bottomRow.setGravity(Gravity.CENTER_VERTICAL);
            bottomRow.setClickable(false);
            LinearLayout.LayoutParams bodyLp = new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f);
            bodyLp.setMarginEnd(dpToPx(ctx, 8f));
            bottomRow.addView(bodyView, bodyLp);
            bottomRow.addView(ctaButton, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                dpToPx(ctx, 36f)
            ));
            root.addView(bottomRow, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ));
        }

        headlineView.setText(ad.getHeadline() != null ? ad.getHeadline() : "");
        if (ad.getBody() != null && !ad.getBody().trim().isEmpty()) {
            bodyView.setText(ad.getBody());
            bodyView.setVisibility(View.VISIBLE);
        } else {
            bodyView.setVisibility(View.GONE);
        }
        if (ad.getIcon() != null && ad.getIcon().getDrawable() != null) {
            iconView.setImageDrawable(ad.getIcon().getDrawable());
            iconView.setVisibility(View.VISIBLE);
        } else {
            iconView.setVisibility(View.GONE);
        }
        if (ad.getCallToAction() != null && !ad.getCallToAction().trim().isEmpty()) {
            ctaButton.setText(ad.getCallToAction());
            ctaButton.setVisibility(View.VISIBLE);
        } else {
            ctaButton.setVisibility(View.GONE);
        }
        if (ad.getMediaContent() != null) {
            mediaView.setMediaContent(ad.getMediaContent());
        }

        adView.setNativeAd(ad);

        // IVT Protection: Restrict clicks strictly to CTA button, Headline, Icon, and MediaView ONLY!
        adView.setOnClickListener(null);
        adView.setClickable(false);
        root.setOnClickListener(null);
        root.setClickable(false);
        adBadge.setOnClickListener(null);
        adBadge.setClickable(false);
        bodyView.setOnClickListener(null);
        bodyView.setClickable(false);

        return adView;
    }

    private void loadNativeForSlotOnUi(final NativeSlotHolder holder) {
        final Activity activity = getActivity();
        if (
            activity == null ||
            overlayHost == null ||
            holder.loading ||
            holder.loaded ||
            !sdkInitialized.get() ||
            !isNetworkConnected(activity)
        ) {
            return;
        }
        final String unitId = getEffectiveNativeUnitId(holder.unitIndex);
        if (unitId.isEmpty()) {
            holder.failed = true;
            return;
        }

        holder.loading = true;
        holder.failed = false;
        final long reqStart = SystemClock.elapsedRealtime();
        emitLifecycle("ad_request_started", "native", unitId, holder.slotKey, "admob", 0L, null, null);

        VideoOptions videoOptions = new VideoOptions.Builder().setStartMuted(true).build();
        NativeAdOptions adOptions = new NativeAdOptions.Builder()
            .setVideoOptions(videoOptions)
            .setAdChoicesPlacement(NativeAdOptions.ADCHOICES_TOP_RIGHT)
            .build();

        AdLoader adLoader = new AdLoader.Builder(activity, unitId)
            .forNativeAd(nativeAd -> {
                mainHandler.post(() -> {
                    NativeSlotHolder active = nativeSlots.get(holder.slotKey);
                    if (active != holder || activity.isFinishing() || activity.isDestroyed()) {
                        nativeAd.destroy();
                        return;
                    }
                    if (holder.nativeAd != null) {
                        holder.nativeAd.destroy();
                    }
                    holder.nativeAd = nativeAd;
                    holder.loading = false;
                    holder.loaded = true;
                    holder.failed = false;
                    holder.themeIsLight = isLightTheme;
                    holder.language = currentLanguage;
                    holder.renderedHeightDp = "native_banner".equalsIgnoreCase(holder.variant) ? 142 : 246;
                    String adapterCls = extractWinningAdapterClass(nativeAd.getResponseInfo());
                    holder.winningProvider = resolveWinningProviderName(adapterCls);

                    if (holder.wrapper == null) {
                        holder.wrapper = new FrameLayout(activity);
                        holder.wrapper.setClickable(false);
                        overlayHost.addView(holder.wrapper, new FrameLayout.LayoutParams(
                            Math.max(120, holder.widthPx),
                            Math.max(90, holder.heightPx)
                        ));
                    } else {
                        holder.wrapper.removeAllViews();
                    }

                    NativeAdView view = buildStyledNativeAdView(
                        activity,
                        nativeAd,
                        isLightTheme,
                        currentLanguage,
                        holder.variant
                    );
                    holder.wrapper.addView(view, new FrameLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT
                    ));

                    repositionAllOverlaysOnUi();

                    long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                    recordAuctionOutcome("native", unitId, true, nativeAd.getResponseInfo(), null);
                    emitLifecycle("ad_load_succeeded", "native", unitId, holder.slotKey, holder.winningProvider, latency, null, null);
                    JSObject ev = new JSObject();
                    ev.put("slotKey", holder.slotKey);
                    ev.put("adUnitId", unitId);
                    ev.put("variant", holder.variant);
                    ev.put("renderedHeightDp", holder.renderedHeightDp);
                    ev.put("mediationAdapter", holder.winningProvider);
                    notifyListeners("nativeAdLoaded", ev);
                });
            })
            .withAdListener(new AdListener() {
                @Override
                public void onAdFailedToLoad(@NonNull LoadAdError loadAdError) {
                    mainHandler.post(() -> {
                        holder.loading = false;
                        holder.loaded = false;
                        holder.failed = true;
                        if (holder.wrapper != null) {
                            holder.wrapper.setVisibility(View.INVISIBLE);
                        }
                        long latency = Math.max(0L, SystemClock.elapsedRealtime() - reqStart);
                        recordAuctionOutcome("native", unitId, false, null, loadAdError);
                        emitLifecycle(
                            loadAdError.getCode() == AdRequest.ERROR_CODE_NO_FILL ? "no_fill" : "ad_load_failed",
                            "native",
                            unitId,
                            holder.slotKey,
                            "admob",
                            latency,
                            String.valueOf(loadAdError.getCode()),
                            loadAdError.getMessage()
                        );
                        JSObject ev = new JSObject();
                        ev.put("slotKey", holder.slotKey);
                        ev.put("adUnitId", unitId);
                        ev.put("variant", holder.variant);
                        ev.put("code", loadAdError.getCode());
                        ev.put("errorCode", loadAdError.getCode());
                        ev.put("message", loadAdError.getMessage());
                        notifyListeners("nativeAdFailed", ev);
                    });
                }

                @Override
                public void onAdImpression() {
                    emitLifecycle("ad_impression_recorded", "native", unitId, holder.slotKey, holder.winningProvider, 0L, null, null);
                }
            })
            .withNativeAdOptions(adOptions)
            .build();

        adLoader.loadAd(buildAdRequest());
    }

    // =========================================================================
    // MEDIATION DIAGNOSTICS & TELEMETRY
    // =========================================================================
    private static String extractWinningAdapterClass(@Nullable ResponseInfo info) {
        if (info == null) return "";
        AdapterResponseInfo loaded = info.getLoadedAdapterResponseInfo();
        if (loaded != null && loaded.getAdapterClassName() != null && !loaded.getAdapterClassName().isEmpty()) {
            return loaded.getAdapterClassName();
        }
        String cls = info.getMediationAdapterClassName();
        return cls != null ? cls : "";
    }

    private void recordAuctionOutcome(
        @NonNull String format,
        @NonNull String adUnitId,
        boolean loaded,
        @Nullable ResponseInfo responseInfo,
        @Nullable LoadAdError loadError
    ) {
        try {
            ResponseInfo effective = responseInfo != null
                ? responseInfo
                : (loadError != null ? loadError.getResponseInfo() : null);
            String winningAdapter = extractWinningAdapterClass(effective);
            String winningProvider = loaded ? resolveWinningProviderName(winningAdapter) : "none";
            JSArray adaptersArr = new JSArray();
            if (effective != null && effective.getAdapterResponses() != null) {
                for (AdapterResponseInfo ar : effective.getAdapterResponses()) {
                    if (ar == null) continue;
                    JSObject item = new JSObject();
                    item.put("adapterClass", ar.getAdapterClassName());
                    item.put("adSourceName", ar.getAdSourceName());
                    item.put("latencyMs", ar.getLatencyMillis());
                    if (ar.getAdError() != null) {
                        item.put("errorCode", ar.getAdError().getCode());
                        item.put("errorMessage", sanitizeDiagnosticMessage(ar.getAdError().getMessage()));
                    } else {
                        item.put("status", "filled");
                    }
                    adaptersArr.put(item);
                }
            }
            JSObject entry = new JSObject();
            entry.put("ts", System.currentTimeMillis());
            entry.put("format", format);
            entry.put("adUnitId", adUnitId);
            entry.put("loaded", loaded);
            entry.put("winningAdapter", winningAdapter);
            entry.put("winningProvider", winningProvider);
            entry.put("adapterResponses", adaptersArr);
            synchronized (recentMediationAuctions) {
                recentMediationAuctions.addFirst(entry);
                while (recentMediationAuctions.size() > MAX_RECENT_AUCTIONS) {
                    recentMediationAuctions.removeLast();
                }
            }
        } catch (Throwable ignored) {}
    }

    private void emitLifecycle(
        String eventType,
        String format,
        String adUnitId,
        String placement,
        String networkPartner,
        long latencyMs,
        @Nullable String errorCode,
        @Nullable String safeMessage
    ) {
        try {
            JSObject ev = new JSObject();
            ev.put("eventType", eventType);
            ev.put("format", format);
            ev.put("adUnitId", adUnitId);
            ev.put("placement", placement != null ? placement : "");
            ev.put("appVersion", BuildConfig.VERSION_NAME);
            ev.put("network", "admob");
            ev.put("networkPartner", networkPartner != null ? networkPartner : "admob");
            ev.put("isTestAds", testMode);
            ev.put("timestamp", System.currentTimeMillis());
            ev.put("requestToResponseMs", latencyMs);
            if (errorCode != null) ev.put("errorCode", errorCode);
            String cleanMsg = sanitizeDiagnosticMessage(safeMessage);
            if (!cleanMsg.isEmpty()) ev.put("safeMessage", cleanMsg);
            notifyListeners("adLifecycleDiagnostic", ev);
        } catch (Throwable ignored) {}
    }

    private void applyDynamicUnitOverrides(@NonNull PluginCall call) {
        String nextBanner = call.getString("bannerUnitId", null);
        if (nextBanner != null && (nextBanner.trim().isEmpty() || isValidAdMobUnitId(nextBanner))) {
            runtimeBannerUnitId = nextBanner.trim();
        }
        String nextMrec = call.getString("mediumRectangleUnitId", null);
        if (nextMrec != null && (nextMrec.trim().isEmpty() || isValidAdMobUnitId(nextMrec))) {
            runtimeMediumRectangleUnitId = nextMrec.trim();
        }
        String nextInter = call.getString("interstitialUnitId", null);
        if (nextInter != null && isValidAdMobUnitId(nextInter)) {
            runtimeInterstitialUnitId = nextInter.trim();
        }
        String nextAppOpen = call.getString("appOpenUnitId", null);
        if (nextAppOpen != null && isValidAdMobUnitId(nextAppOpen)) {
            runtimeAppOpenUnitId = nextAppOpen.trim();
        }
        String nextRewarded = call.getString("rewardedUnitId", null);
        if (nextRewarded != null && (nextRewarded.trim().isEmpty() || isValidAdMobUnitId(nextRewarded))) {
            runtimeRewardedUnitId = nextRewarded.trim();
        }
        String nextRewardedInter = call.getString("rewardedInterstitialUnitId", null);
        if (nextRewardedInter != null && (nextRewardedInter.trim().isEmpty() || isValidAdMobUnitId(nextRewardedInter))) {
            runtimeRewardedInterstitialUnitId = nextRewardedInter.trim();
        }
        String n1 = call.getString("native1UnitId", null);
        String n2 = call.getString("native2UnitId", null);
        String n3 = call.getString("native3UnitId", null);
        if (n1 != null || n2 != null || n3 != null) {
            String[] updated = runtimeNativeUnitIds.clone();
            if (updated.length >= 1 && isValidAdMobUnitId(n1)) updated[0] = n1.trim();
            if (updated.length >= 2 && isValidAdMobUnitId(n2)) updated[1] = n2.trim();
            if (updated.length >= 3 && isValidAdMobUnitId(n3)) updated[2] = n3.trim();
            runtimeNativeUnitIds = updated;
        }
    }

    private JSObject buildDiagnosticsPayload() {
        Activity act = getActivity();
        JSObject d = new JSObject();
        d.put("appId", PROD_APP_ID);
        d.put("initialized", sdkInitialized.get() || sdkInitializing.get());
        d.put("sdkReady", sdkInitialized.get());
        d.put("isTestAds", testMode);
        d.put("isDebuggable", isAppDebuggable(act));
        d.put("isEmulator", isEmulatorBuild());
        d.put("nonPersonalizedOnly", nonPersonalizedOnly);
        d.put("adsAllowedByRoute", adsAllowedByRoute);
        d.put("canRequestAds", gmsReady && admobEnabled && !premiumAdFree);
        d.put("bannerUnitId", getEffectiveBannerUnitId("banner"));
        d.put("interstitialUnitId", getEffectiveInterstitialUnitId());
        d.put("configuredProdInterstitialUnitId", runtimeInterstitialUnitId);
        d.put("rewardedUnitId", getEffectiveRewardedUnitId());
        d.put("rewardedInterstitialUnitId", getEffectiveRewardedInterstitialUnitId());
        d.put("appOpenUnitId", getEffectiveAppOpenUnitId());
        d.put("nativeUnitId", getEffectiveNativeUnitId(0));
        d.put("nativeBannerUnitId", getEffectiveNativeUnitId(1));
        d.put("hasDedicatedMediumRectangleUnit", !getEffectiveBannerUnitId("medium_rectangle").isEmpty());
        d.put("hasDedicatedNativeBannerUnit", true);
        d.put("supportsSlotKeys", true);
        d.put("supportsMultiNativeSlots", true);
        d.put("pluginApiVersion", 4);
        d.put("forced35sTimerRemoved", true);
        d.put("stickyBannerSafetyGapDp", STICKY_BANNER_NATIVE_SAFETY_GAP_DP);

        d.put("bannerVisible", bannerVisible && bannerLoaded);
        d.put("bannerLoaded", bannerLoaded);
        d.put("bannerStatus", bannerLastStatus);
        d.put("bannerSlotKey", bannerSlotKey);
        d.put("bannerVariant", bannerVariant);

        boolean anyNativeLoaded = false;
        for (NativeSlotHolder h : nativeSlots.values()) {
            if (h.loaded) {
                anyNativeLoaded = true;
                break;
            }
        }
        d.put("nativeVisible", anyNativeLoaded && adsAllowedByRoute);
        d.put("nativeLoaded", anyNativeLoaded);
        d.put("nativeStatus", anyNativeLoaded ? "loaded" : "idle");
        d.put("activeNativeSlotCount", nativeSlots.size());

        d.put("interstitialReady", isInterstitialFresh());
        d.put("interstitialStatus", interstitialLastStatus);
        d.put("interstitialShownCount", interstitialShownCount);
        d.put("rewardedReady", isRewardedFresh());
        d.put("rewardedStatus", rewardedLastStatus);
        d.put("rewardedInterstitialReady", isRewardedInterstitialFresh());
        d.put("rewardedInterstitialStatus", rewardedInterstitialLastStatus);
        d.put("appOpenReady", isAppOpenFresh());
        d.put("appOpenStatus", appOpenLastStatus);

        d.put("admobRuntimeEnabled", admobEnabled);
        d.put("metaAdsEnabled", metaAdsEnabled);
        d.put("unityAdsEnabled", unityAdsEnabled);
        d.put("liftoffAdsEnabled", liftoffAdsEnabled);
        d.put("liftoffExcludeBanner", true);
        d.put("premiumAdFree", premiumAdFree);

        JSArray auctions = new JSArray();
        synchronized (recentMediationAuctions) {
            for (JSObject item : recentMediationAuctions) {
                auctions.put(item);
            }
        }
        d.put("recentMediationAuctions", auctions);
        return d;
    }

    // =========================================================================
    // CAPACITOR PLUGIN METHODS
    // =========================================================================
    @PluginMethod
    public void initialize(PluginCall call) {
        Activity act = getActivity();
        boolean explicitTest = Boolean.TRUE.equals(call.getBoolean("testMode", false));
        testMode = isAppDebuggable(act) || isEmulatorBuild() || explicitTest;
        nonPersonalizedOnly = Boolean.TRUE.equals(call.getBoolean("nonPersonalizedOnly", false));
        isLightTheme = Boolean.TRUE.equals(call.getBoolean("isLightTheme", false));
        adsAllowedByRoute = Boolean.TRUE.equals(call.getBoolean("adsAllowed", true));
        currentLanguage = normalizeAdLanguage(call.getString("language", "ar"));
        admobEnabled = Boolean.TRUE.equals(call.getBoolean("admobEnabled", true));
        metaAdsEnabled = Boolean.TRUE.equals(call.getBoolean("metaEnabled", true));
        unityAdsEnabled = Boolean.TRUE.equals(call.getBoolean("unityEnabled", true));
        liftoffAdsEnabled = Boolean.TRUE.equals(call.getBoolean("liftoffEnabled", true));
        premiumAdFree = Boolean.TRUE.equals(call.getBoolean("premiumAdFree", false));

        interstitialCooldownMs = Math.max(30, call.getInt("interstitialCooldownSec", 60)) * 1000L;
        interstitialMaxPerSession = Math.max(1, call.getInt("interstitialMaxPerSession", 8));
        appOpenCooldownMs = Math.max(60, call.getInt("appOpenCooldownSec", 240)) * 1000L;
        rewardedPriorityGraceMs = Math.max(30, call.getInt("rewardedGraceSec", 90)) * 1000L;

        applyDynamicUnitOverrides(call);
        ensureOverlayHostAndScrollListener();
        startNonBlockingConsentAndSdkInit();
        mainHandler.post(this::repositionAllOverlaysOnUi);
        call.resolve(buildDiagnosticsPayload());
    }

    @PluginMethod
    public void setAdNetworkConfig(PluginCall call) {
        if (call.hasOption("admobEnabled")) {
            admobEnabled = Boolean.TRUE.equals(call.getBoolean("admobEnabled", true));
        }
        if (call.hasOption("metaEnabled")) {
            metaAdsEnabled = Boolean.TRUE.equals(call.getBoolean("metaEnabled", true));
        }
        if (call.hasOption("unityEnabled")) {
            unityAdsEnabled = Boolean.TRUE.equals(call.getBoolean("unityEnabled", true));
        }
        if (call.hasOption("liftoffEnabled")) {
            liftoffAdsEnabled = Boolean.TRUE.equals(call.getBoolean("liftoffEnabled", true));
        }
        if (call.hasOption("premiumAdFree")) {
            premiumAdFree = Boolean.TRUE.equals(call.getBoolean("premiumAdFree", false));
        }
        if (call.hasOption("interstitialCooldownSec")) {
            interstitialCooldownMs = Math.max(30, call.getInt("interstitialCooldownSec", 60)) * 1000L;
        }
        if (call.hasOption("interstitialMaxPerSession")) {
            interstitialMaxPerSession = Math.max(1, call.getInt("interstitialMaxPerSession", 8));
        }
        if (call.hasOption("appOpenCooldownSec")) {
            appOpenCooldownMs = Math.max(60, call.getInt("appOpenCooldownSec", 240)) * 1000L;
        }
        if (call.hasOption("rewardedGraceSec")) {
            rewardedPriorityGraceMs = Math.max(30, call.getInt("rewardedGraceSec", 90)) * 1000L;
        }
        applyDynamicUnitOverrides(call);

        mainHandler.post(() -> {
            if (!admobEnabled || premiumAdFree) {
                clearAllAdsOnUi();
            } else {
                repositionAllOverlaysOnUi();
            }
            call.resolve(buildDiagnosticsPayload());
        });
    }

    @PluginMethod
    public void setMetaAdsEnabled(PluginCall call) {
        metaAdsEnabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
        call.resolve(buildDiagnosticsPayload());
    }

    @PluginMethod
    public void updateConsentPreferences(PluginCall call) {
        nonPersonalizedOnly = Boolean.TRUE.equals(call.getBoolean("nonPersonalizedOnly", false));
        Activity act = getActivity();
        if (act != null) {
            bgExecutor.execute(() -> configurePartnerPrivacyFlags(act.getApplicationContext(), nonPersonalizedOnly));
        }
        call.resolve(new JSObject().put("nonPersonalizedOnly", nonPersonalizedOnly));
    }

    @PluginMethod
    public void showPrivacyOptionsForm(PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.resolve(new JSObject().put("shown", false).put("reason", "no_activity"));
            return;
        }
        mainHandler.post(() -> {
            try {
                UserMessagingPlatform.showPrivacyOptionsForm(activity, formError -> {
                    JSObject r = new JSObject();
                    r.put("shown", formError == null);
                    if (formError != null) r.put("reason", formError.getMessage());
                    call.resolve(r);
                });
            } catch (Throwable t) {
                call.resolve(new JSObject().put("shown", false).put("reason", "not_required"));
            }
        });
    }

    @PluginMethod
    public void updateBannerSlot(PluginCall call) {
        if (!gmsReady) {
            call.resolve(new JSObject().put("visible", false));
            return;
        }
        ensureOverlayHostAndScrollListener();

        final int viewportLeftCss = Math.max(0, call.getInt("viewportLeftDp", 0));
        final int viewportTopCss = call.getInt("viewportTopDp", 0);
        final Integer docLeftCssObj = call.getInt("docLeftDp", null);
        final Integer docTopCssObj = call.getInt("docTopDp", null);
        final int requestedWidthDp = Math.max(200, call.getInt("widthDp", 320));
        final int topClipCss = Math.max(0, call.getInt("topClipDp", 0));
        final int bottomClipCss = Math.max(0, call.getInt("bottomClipDp", 0));
        final String slotKey = normalizeSlotKey(call.getString("slotKey", "sticky:bottom"));
        final String variant = normalizeBannerVariant(call.getString("variant", "banner"));
        final boolean pinnedBottom = Boolean.TRUE.equals(call.getBoolean("pinnedBottom", true));

        mainHandler.post(() -> {
            if (!isEffectiveAdsAllowed() || imeVisible || overlayHost == null) {
                bannerVisible = false;
                if (bannerWrapper != null) bannerWrapper.setVisibility(View.GONE);
                call.resolve(new JSObject().put("visible", false));
                return;
            }

            float ratio = resolveCssToPx(0);
            topClipPx = Math.round(topClipCss * ratio);
            bottomClipPx = Math.round(bottomClipCss * ratio);

            WebView wv = getBridge() != null ? getBridge().getWebView() : null;
            int webScrollY = wv != null ? wv.getScrollY() : 0;
            int availableWidthDp = (wv != null && wv.getWidth() > 0)
                ? Math.max(200, Math.round(wv.getWidth() / ratio))
                : requestedWidthDp;
            int widthDp = Math.min(requestedWidthDp, availableWidthDp);

            bannerPinnedBottom = pinnedBottom;
            bannerViewportTopPx = Math.round(viewportTopCss * ratio);
            bannerDocLeftPx = docLeftCssObj != null
                ? Math.max(0, Math.round(docLeftCssObj * ratio))
                : Math.round(viewportLeftCss * ratio);
            bannerDocTopPx = docTopCssObj != null
                ? Math.round(docTopCssObj * ratio)
                : (bannerViewportTopPx + webScrollY);
            bannerVisible = true;

            ensureBannerCreatedAndLoadedOnUi(widthDp, slotKey, variant);
            repositionAllOverlaysOnUi();

            JSObject out = buildDiagnosticsPayload();
            out.put("visible", bannerVisible && bannerLoaded);
            call.resolve(out);
        });
    }

    @PluginMethod
    public void hideBannerSlot(PluginCall call) {
        mainHandler.post(() -> {
            bannerVisible = false;
            if (bannerWrapper != null) {
                bannerWrapper.setVisibility(View.GONE);
            }
            repositionAllOverlaysOnUi();
            call.resolve(new JSObject().put("hidden", true));
        });
    }

    @PluginMethod
    public void syncNativeSlots(final PluginCall call) {
        if (!gmsReady) {
            call.resolve(new JSObject().put("activeCount", 0));
            return;
        }
        ensureOverlayHostAndScrollListener();

        final boolean nextAllowed = Boolean.TRUE.equals(call.getBoolean("adsAllowed", adsAllowedByRoute));
        final boolean nextLight = Boolean.TRUE.equals(call.getBoolean("isLightTheme", isLightTheme));
        final String nextLang = normalizeAdLanguage(call.getString("language", currentLanguage));
        final int viewportWidthCss = call.getInt("viewportWidthDp", 360);
        final int topClipCss = call.getInt("topClipDp", 0);
        final int bottomClipCss = call.getInt("bottomClipDp", 0);
        final JSArray slotsArr = call.getArray("slots", new JSArray());

        mainHandler.post(() -> {
            boolean themeOrLangChanged = (nextLight != isLightTheme) || !nextLang.equals(currentLanguage);
            adsAllowedByRoute = nextAllowed;
            isLightTheme = nextLight;
            currentLanguage = nextLang;

            float ratio = resolveCssToPx(viewportWidthCss);
            topClipPx = Math.max(0, Math.round(topClipCss * ratio));
            bottomClipPx = Math.max(0, Math.round(bottomClipCss * ratio));

            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            int currentWebScrollX = webView != null ? webView.getScrollX() : 0;
            int currentWebScrollY = webView != null ? webView.getScrollY() : 0;

            Set<String> keepKeys = new HashSet<>();
            List<JSONObject> parsedSlots = new ArrayList<>();
            try {
                List<Object> rawList = slotsArr.toList();
                for (int i = 0; i < rawList.size() && parsedSlots.size() < MAX_CONCURRENT_NATIVE_SLOTS; i++) {
                    Object item = rawList.get(i);
                    if (item instanceof JSONObject) {
                        JSONObject obj = (JSONObject) item;
                        String key = obj.optString("slotKey", "").trim();
                        if (!key.isEmpty()) {
                            keepKeys.add(key);
                            parsedSlots.add(obj);
                        }
                    }
                }
            } catch (Throwable ignored) {}

            for (String existingKey : new ArrayList<>(nativeSlots.keySet())) {
                if (!keepKeys.contains(existingKey)) {
                    NativeSlotHolder removed = nativeSlots.remove(existingKey);
                    destroySlotHolderOnUi(removed);
                }
            }

            for (int i = 0; i < parsedSlots.size(); i++) {
                JSONObject obj = parsedSlots.get(i);
                String key = obj.optString("slotKey", "").trim();
                int unitIdx = obj.optInt("unitIndex", i);
                String variant = obj.optString("variant", "native");
                double vpLeftCss = obj.optDouble("viewportLeftDp", 0.0);
                double vpTopCss = obj.optDouble("viewportTopDp", 0.0);
                double widthCss = obj.optDouble("widthDp", 320.0);
                double heightCss = obj.optDouble("heightDp", "native_banner".equalsIgnoreCase(variant) ? 142.0 : 246.0);

                NativeSlotHolder holder = nativeSlots.get(key);
                if (holder == null) {
                    holder = new NativeSlotHolder(key, unitIdx, variant);
                    nativeSlots.put(key, holder);
                } else {
                    holder.unitIndex = unitIdx;
                    holder.variant = variant;
                }

                holder.anchorViewportLeftPx = Math.round((float) vpLeftCss * ratio);
                holder.anchorViewportTopPx = Math.round((float) vpTopCss * ratio);
                holder.anchorWebViewScrollXPx = currentWebScrollX;
                holder.anchorWebViewScrollYPx = currentWebScrollY;
                holder.widthPx = Math.max(120, Math.round((float) widthCss * ratio));
                holder.heightPx = Math.max(80, Math.round((float) heightCss * ratio));

                if (
                    holder.loaded &&
                    holder.nativeAd != null &&
                    holder.wrapper != null &&
                    (themeOrLangChanged || holder.themeIsLight != isLightTheme || !currentLanguage.equals(holder.language))
                ) {
                    Activity act = getActivity();
                    if (act != null) {
                        holder.themeIsLight = isLightTheme;
                        holder.language = currentLanguage;
                        holder.wrapper.removeAllViews();
                        NativeAdView restyled = buildStyledNativeAdView(
                            act,
                            holder.nativeAd,
                            isLightTheme,
                            currentLanguage,
                            holder.variant
                        );
                        holder.wrapper.addView(restyled, new FrameLayout.LayoutParams(
                            ViewGroup.LayoutParams.MATCH_PARENT,
                            ViewGroup.LayoutParams.MATCH_PARENT
                        ));
                    }
                }

                if (!holder.loaded && !holder.loading && !holder.failed && isEffectiveAdsAllowed()) {
                    loadNativeForSlotOnUi(holder);
                }
            }

            repositionAllOverlaysOnUi();
            call.resolve(new JSObject().put("activeCount", nativeSlots.size()));
        });
    }

    @PluginMethod
    public void updateNativeSlot(final PluginCall call) {
        if (!gmsReady) {
            call.resolve(new JSObject().put("visible", false));
            return;
        }
        ensureOverlayHostAndScrollListener();

        final String key = normalizeSlotKey(call.getString("slotKey", "default:native"));
        final String variant = normalizeNativeVariant(call.getString("variant", "native"));
        final int vpLeftCss = Math.max(0, call.getInt("viewportLeftDp", 0));
        final int vpTopCss = call.getInt("viewportTopDp", 0);
        final int widthCss = Math.max(200, call.getInt("widthDp", 320));
        final int heightCss = Math.max(96, call.getInt("heightDp", "native_banner".equals(variant) ? 142 : 246));
        final int topClipCss = Math.max(0, call.getInt("topClipDp", 0));
        final int bottomClipCss = Math.max(0, call.getInt("bottomClipDp", 0));
        final String incomingLang = call.getString("language", null);

        mainHandler.post(() -> {
            if (incomingLang != null) currentLanguage = normalizeAdLanguage(incomingLang);
            float ratio = resolveCssToPx(0);
            topClipPx = Math.round(topClipCss * ratio);
            bottomClipPx = Math.round(bottomClipCss * ratio);

            WebView webView = getBridge() != null ? getBridge().getWebView() : null;
            int currentWebScrollX = webView != null ? webView.getScrollX() : 0;
            int currentWebScrollY = webView != null ? webView.getScrollY() : 0;

            NativeSlotHolder holder = nativeSlots.get(key);
            if (holder == null) {
                if (nativeSlots.size() >= MAX_CONCURRENT_NATIVE_SLOTS) {
                    String oldestKey = nativeSlots.keySet().iterator().next();
                    destroySlotHolderOnUi(nativeSlots.remove(oldestKey));
                }
                holder = new NativeSlotHolder(key, nativeSlots.size(), variant);
                nativeSlots.put(key, holder);
            } else {
                holder.variant = variant;
            }
            holder.anchorViewportLeftPx = Math.round(vpLeftCss * ratio);
            holder.anchorViewportTopPx = Math.round(vpTopCss * ratio);
            holder.anchorWebViewScrollXPx = currentWebScrollX;
            holder.anchorWebViewScrollYPx = currentWebScrollY;
            holder.widthPx = Math.max(120, Math.round(widthCss * ratio));
            holder.heightPx = Math.max(80, Math.round(heightCss * ratio));

            if (!holder.loaded && !holder.loading && !holder.failed && isEffectiveAdsAllowed()) {
                loadNativeForSlotOnUi(holder);
            }
            repositionAllOverlaysOnUi();
            call.resolve(new JSObject().put("visible", holder.loaded));
        });
    }

    @PluginMethod
    public void hideNativeSlot(PluginCall call) {
        mainHandler.post(() -> {
            destroyAllNativeSlotsOnUi();
            call.resolve(new JSObject().put("hidden", true));
        });
    }

    @PluginMethod
    public void setRouteAndOverlayState(PluginCall call) {
        final boolean nextAllowed = Boolean.TRUE.equals(call.getBoolean("adsAllowed", true));
        final boolean nextLight = Boolean.TRUE.equals(call.getBoolean("isLightTheme", isLightTheme));
        final int topClipCss = call.getInt("topClipDp", 0);
        final int bottomClipCss = call.getInt("bottomClipDp", 0);
        final String lang = call.getString("language", currentLanguage);

        mainHandler.post(() -> {
            adsAllowedByRoute = nextAllowed;
            isLightTheme = nextLight;
            currentLanguage = normalizeAdLanguage(lang);
            float ratio = resolveCssToPx(0);
            topClipPx = Math.max(0, Math.round(topClipCss * ratio));
            bottomClipPx = Math.max(0, Math.round(bottomClipCss * ratio));
            repositionAllOverlaysOnUi();
            call.resolve(buildDiagnosticsPayload());
        });
    }

    @PluginMethod
    public void preloadInterstitial(PluginCall call) {
        mainHandler.post(() -> {
            preloadInterstitialInternal();
            JSObject r = new JSObject();
            r.put("ready", isInterstitialFresh());
            r.put("status", interstitialLastStatus);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void showInterstitialIfReady(final PluginCall call) {
        mainHandler.post(() -> showInterstitialInternal("natural_navigation", call));
    }

    @PluginMethod
    public void preloadRewarded(PluginCall call) {
        mainHandler.post(() -> {
            preloadRewardedInternal(null);
            call.resolve(new JSObject().put("ready", isRewardedFresh()).put("status", rewardedLastStatus));
        });
    }

    @PluginMethod
    public void showRewardedVideo(final PluginCall call) {
        final String userId = call.getString("userId", "");
        final String customData = call.getString("customData", "");
        mainHandler.post(() -> {
            final Activity activity = getActivity();
            final String unitId = getEffectiveRewardedUnitId();
            if (activity == null || unitId.isEmpty() || !isEffectiveAdsAllowed() || isShowingFullscreenAd) {
                call.resolve(
                    new JSObject()
                        .put("shown", false)
                        .put("completed", false)
                        .put("reason", unitId.isEmpty() ? "unconfigured" : "blocked_state")
                        .put("adUnitId", unitId)
                );
                return;
            }
            Runnable present = () -> {
                if (!isRewardedFresh() || rewardedAd == null) {
                    call.resolve(
                        new JSObject()
                            .put("shown", false)
                            .put("completed", false)
                            .put("reason", rewardedLastStatus)
                            .put("adUnitId", unitId)
                    );
                    return;
                }
                final RewardedAd adToShow = rewardedAd;
                rewardedAd = null;
                isShowingFullscreenAd = true;
                rewardedFlowActive = true;
                final String provider = resolveWinningProviderName(rewardedMediationAdapter);
                final AtomicBoolean sawShown = new AtomicBoolean(false);
                final AtomicBoolean sawEarned = new AtomicBoolean(false);
                final AtomicBoolean resolved = new AtomicBoolean(false);
                final int[] rewardAmt = new int[] { 0 };
                final String[] rewardType = new String[] { "" };

                if (!userId.isEmpty() || !customData.isEmpty()) {
                    ServerSideVerificationOptions ssv = new ServerSideVerificationOptions.Builder()
                        .setUserId(userId)
                        .setCustomData(customData)
                        .build();
                    adToShow.setServerSideVerificationOptions(ssv);
                }

                adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdShowedFullScreenContent() {
                        sawShown.set(true);
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        hideOverlaysTemporarilyOnUi(true);
                        emitLifecycle("ad_impression_recorded", "rewarded", unitId, "rewarded_cta", provider, 0L, null, null);
                    }

                    @Override
                    public void onAdDismissedFullScreenContent() {
                        isShowingFullscreenAd = false;
                        rewardedFlowActive = false;
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        if (sawEarned.get()) {
                            lastRewardedCompletedAtMs = lastFullScreenAdShownAtMs;
                        }
                        hideOverlaysTemporarilyOnUi(false);
                        repositionAllOverlaysOnUi();
                        emitLifecycle("ad_dismissed", "rewarded", unitId, "rewarded_cta", provider, 0L, null, null);
                        if (resolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", sawShown.get())
                                    .put("completed", sawEarned.get())
                                    .put("rewardAmount", rewardAmt[0])
                                    .put("rewardType", rewardType[0])
                                    .put("adUnitId", unitId)
                                    .put("mediationAdapter", provider)
                            );
                        }
                    }

                    @Override
                    public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                        isShowingFullscreenAd = false;
                        rewardedFlowActive = false;
                        hideOverlaysTemporarilyOnUi(false);
                        repositionAllOverlaysOnUi();
                        if (resolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", false)
                                    .put("completed", false)
                                    .put("reason", adError.getMessage())
                                    .put("adUnitId", unitId)
                            );
                        }
                    }
                });

                adToShow.show(activity, rewardItem -> {
                    sawEarned.set(true);
                    rewardAmt[0] = rewardItem.getAmount();
                    rewardType[0] = rewardItem.getType() != null ? rewardItem.getType() : "";
                });
            };

            if (isRewardedFresh()) {
                present.run();
            } else {
                // 0ms manual user CTA fast load!
                preloadRewardedInternal(present);
            }
        });
    }

    @PluginMethod
    public void preloadRewardedInterstitial(PluginCall call) {
        mainHandler.post(() -> {
            preloadRewardedInterstitialInternal(null);
            call.resolve(
                new JSObject()
                    .put("ready", isRewardedInterstitialFresh())
                    .put("status", rewardedInterstitialLastStatus)
            );
        });
    }

    @PluginMethod
    public void showRewardedInterstitial(final PluginCall call) {
        final String userId = call.getString("userId", "");
        final String customData = call.getString("customData", "");
        mainHandler.post(() -> {
            final Activity activity = getActivity();
            final String unitId = getEffectiveRewardedInterstitialUnitId();
            if (activity == null || unitId.isEmpty() || !isEffectiveAdsAllowed() || isShowingFullscreenAd) {
                call.resolve(
                    new JSObject()
                        .put("shown", false)
                        .put("completed", false)
                        .put("reason", unitId.isEmpty() ? "unconfigured" : "blocked_state")
                        .put("adUnitId", unitId)
                );
                return;
            }
            Runnable present = () -> {
                if (!isRewardedInterstitialFresh() || rewardedInterstitialAd == null) {
                    call.resolve(
                        new JSObject()
                            .put("shown", false)
                            .put("completed", false)
                            .put("reason", rewardedInterstitialLastStatus)
                            .put("adUnitId", unitId)
                    );
                    return;
                }
                final RewardedInterstitialAd adToShow = rewardedInterstitialAd;
                rewardedInterstitialAd = null;
                isShowingFullscreenAd = true;
                rewardedFlowActive = true;
                final String provider = resolveWinningProviderName(rewardedInterstitialMediationAdapter);
                final AtomicBoolean sawShown = new AtomicBoolean(false);
                final AtomicBoolean sawEarned = new AtomicBoolean(false);
                final AtomicBoolean resolved = new AtomicBoolean(false);
                final int[] rewardAmt = new int[] { 0 };
                final String[] rewardType = new String[] { "" };

                if (!userId.isEmpty() || !customData.isEmpty()) {
                    ServerSideVerificationOptions ssv = new ServerSideVerificationOptions.Builder()
                        .setUserId(userId)
                        .setCustomData(customData)
                        .build();
                    adToShow.setServerSideVerificationOptions(ssv);
                }

                adToShow.setFullScreenContentCallback(new FullScreenContentCallback() {
                    @Override
                    public void onAdShowedFullScreenContent() {
                        sawShown.set(true);
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        hideOverlaysTemporarilyOnUi(true);
                        emitLifecycle("ad_impression_recorded", "rewardedInterstitial", unitId, "rewarded_interstitial", provider, 0L, null, null);
                    }

                    @Override
                    public void onAdDismissedFullScreenContent() {
                        isShowingFullscreenAd = false;
                        rewardedFlowActive = false;
                        lastFullScreenAdShownAtMs = System.currentTimeMillis();
                        if (sawEarned.get()) {
                            lastRewardedCompletedAtMs = lastFullScreenAdShownAtMs;
                        }
                        hideOverlaysTemporarilyOnUi(false);
                        repositionAllOverlaysOnUi();
                        emitLifecycle("ad_dismissed", "rewardedInterstitial", unitId, "rewarded_interstitial", provider, 0L, null, null);
                        if (resolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", sawShown.get())
                                    .put("completed", sawEarned.get())
                                    .put("rewardAmount", rewardAmt[0])
                                    .put("rewardType", rewardType[0])
                                    .put("adUnitId", unitId)
                                    .put("mediationAdapter", provider)
                            );
                        }
                    }

                    @Override
                    public void onAdFailedToShowFullScreenContent(@NonNull AdError adError) {
                        isShowingFullscreenAd = false;
                        rewardedFlowActive = false;
                        hideOverlaysTemporarilyOnUi(false);
                        repositionAllOverlaysOnUi();
                        if (resolved.compareAndSet(false, true)) {
                            call.resolve(
                                new JSObject()
                                    .put("shown", false)
                                    .put("completed", false)
                                    .put("reason", adError.getMessage())
                                    .put("adUnitId", unitId)
                            );
                        }
                    }
                });

                adToShow.show(activity, rewardItem -> {
                    sawEarned.set(true);
                    rewardAmt[0] = rewardItem.getAmount();
                    rewardType[0] = rewardItem.getType() != null ? rewardItem.getType() : "";
                });
            };

            if (isRewardedInterstitialFresh()) {
                present.run();
            } else {
                preloadRewardedInterstitialInternal(present);
            }
        });
    }

    @PluginMethod
    public void getDiagnostics(PluginCall call) {
        call.resolve(buildDiagnosticsPayload());
    }

    @PluginMethod
    public void getMediationDiagnosticsSnapshot(PluginCall call) {
        call.resolve(buildDiagnosticsPayload());
    }

    @PluginMethod
    public void openAdInspector(PluginCall call) {
        final Activity activity = getActivity();
        if (activity == null) {
            call.resolve(new JSObject().put("opened", false));
            return;
        }
        mainHandler.post(() -> {
            MobileAds.openAdInspector(activity, error -> {
                JSObject r = new JSObject();
                r.put("opened", error == null);
                if (error != null) r.put("error", error.getMessage());
                call.resolve(r);
            });
        });
    }

    @PluginMethod
    public void debugTriggerAppOpenCheck(PluginCall call) {
        mainHandler.post(() -> {
            boolean shown = showAppOpenAdIfReady("manual_check");
            JSObject r = buildDiagnosticsPayload();
            r.put("shown", shown);
            call.resolve(r);
        });
    }
}
