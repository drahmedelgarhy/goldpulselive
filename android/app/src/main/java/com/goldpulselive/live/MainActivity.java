package com.goldpulselive.live;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.Plugin;
import java.lang.reflect.Method;

/**
 * GoldPulse Live MainActivity — GMS/HMS-Safe Runtime Bridge
 * Checks GoogleApiAvailability defensively via reflection so Huawei HMS-only
 * devices (without Google Play Services) never crash at startup or auth/push calls.
 */
public class MainActivity extends BridgeActivity {

    private boolean gmsAvailable = false;

    @Override
    @SuppressWarnings("unchecked")
    protected void onCreate(Bundle savedInstanceState) {
        if (!"appgallery".equalsIgnoreCase(BuildConfig.STORE_CHANNEL)) {
            for (String clsName : new String[] {
                "com.goldpulselive.live.ads.GoldPriceAdMobPlugin",
                "com.goldpulselive.live.ads.GoldPriceYandexAdsPlugin",
                "com.goldpulselive.live.billing.GoldPriceBillingPlugin"
            }) {
                try {
                    Class<?> pluginCls = Class.forName(clsName);
                    if (Plugin.class.isAssignableFrom(pluginCls)) {
                        registerPlugin((Class<? extends Plugin>) pluginCls);
                    }
                } catch (Throwable ignored) {
                    // Safe no-op on flavors without GMS plugins
                }
            }
        }
        super.onCreate(savedInstanceState);
        try {
            getWindow().getDecorView().setBackgroundColor(0xFF050608);
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().setBackgroundColor(0xFF050608);
            }
        } catch (Throwable ignored) {
        }
        this.gmsAvailable = detectGooglePlayServicesSafely();
        if (this.gmsAvailable) {
            enableFirebaseAnalyticsSafely();
        }
        injectNativeChannelMetadata();
    }

    @Override
    public void onStart() {
        super.onStart();
        injectNativeChannelMetadata();
    }

    private boolean detectGooglePlayServicesSafely() {
        if ("appgallery".equalsIgnoreCase(BuildConfig.STORE_CHANNEL)) {
            return false;
        }
        try {
            Class<?> apiClass = Class.forName("com.google.android.gms.common.GoogleApiAvailability");
            Method getInstance = apiClass.getMethod("getInstance");
            Object instance = getInstance.invoke(null);
            Method isAvailable = apiClass.getMethod("isGooglePlayServicesAvailable", android.content.Context.class);
            Object result = isAvailable.invoke(instance, this);
            return (result instanceof Integer) && ((Integer) result == 0);
        } catch (Throwable ignored) {
            return false;
        }
    }

    private void enableFirebaseAnalyticsSafely() {
        try {
            Class<?> faClass = Class.forName("com.google.firebase.analytics.FirebaseAnalytics");
            Method getInst = faClass.getMethod("getInstance", android.content.Context.class);
            Object fa = getInst.invoke(null, this);
            Method setEnabled = faClass.getMethod("setAnalyticsCollectionEnabled", boolean.class);
            setEnabled.invoke(fa, true);
        } catch (Throwable ignored) {
        }
    }

    private void injectNativeChannelMetadata() {
        try {
            if (getBridge() == null) return;
            final WebView webView = getBridge().getWebView();
            if (webView == null) return;
            final String channel = BuildConfig.STORE_CHANNEL;
            final boolean gms = this.gmsAvailable;
            final String js = "window.__GOLDPULSE_NATIVE_ENV__={platform:'android',storeChannel:'"
                + channel + "',gmsAvailable:" + gms + ",versionName:'" + BuildConfig.VERSION_NAME + "'};";
            webView.post(() -> {
                try {
                    webView.evaluateJavascript(js, null);
                } catch (Throwable ignored) {
                }
            });
        } catch (Throwable ignored) {
        }
    }
}
