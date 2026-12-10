package com.goldpulselive.live;

import android.os.Bundle;
import android.webkit.WebView;
import com.getcapacitor.BridgeActivity;
import java.lang.reflect.Method;

/**
 * GoldPulse Live MainActivity — GMS/HMS-Safe Runtime Bridge
 * Checks GoogleApiAvailability defensively via reflection so Huawei HMS-only
 * devices (without Google Play Services) never crash at startup or auth/push calls.
 */
public class MainActivity extends BridgeActivity {

    private boolean gmsAvailable = false;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        this.gmsAvailable = detectGooglePlayServicesSafely();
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
