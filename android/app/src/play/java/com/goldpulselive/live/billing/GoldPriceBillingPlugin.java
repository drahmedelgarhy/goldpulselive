package com.goldpulselive.live.billing;

import android.app.Activity;
import androidx.annotation.NonNull;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.ConsumeParams;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryProductDetailsResult;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "GoldPriceBilling")
public class GoldPriceBillingPlugin extends Plugin implements PurchasesUpdatedListener {

    private BillingClient billingClient;
    private final Map<String, ProductDetails> cachedDetails = new ConcurrentHashMap<>();
    private PluginCall pendingLaunchCall = null;
    private String pendingLaunchProductType = "subs";

    @Override
    public void load() {
        super.load();
        ensureClientInitialized();
    }

    private synchronized void ensureClientInitialized() {
        if (billingClient != null) return;
        billingClient = BillingClient.newBuilder(getContext())
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder().enableOneTimeProducts().build()
            )
            .build();
    }

    private void runConnected(@NonNull Runnable onReady, @NonNull Runnable onFailed) {
        ensureClientInitialized();
        if (billingClient.isReady()) {
            onReady.run();
            return;
        }
        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    onReady.run();
                } else {
                    onFailed.run();
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                // Reconnects automatically on next call
            }
        });
    }

    @PluginMethod
    public void isBillingAvailable(PluginCall call) {
        runConnected(
            () -> {
                BillingResult subSupport = billingClient.isFeatureSupported(
                    BillingClient.FeatureType.SUBSCRIPTIONS
                );
                JSObject ret = new JSObject();
                ret.put("available", true);
                ret.put(
                    "subscriptionsSupported",
                    subSupport.getResponseCode() == BillingClient.BillingResponseCode.OK
                );
                ret.put("billingLibraryVersion", "8.0.0");
                call.resolve(ret);
            },
            () -> {
                JSObject ret = new JSObject();
                ret.put("available", false);
                ret.put("subscriptionsSupported", false);
                ret.put("errorCode", "billing_unavailable");
                ret.put("message", "Google Play Billing unavailable on this device");
                call.resolve(ret);
            }
        );
    }

    @PluginMethod
    public void queryProducts(PluginCall call) {
        JSArray inappArr = call.getArray("inappIds", new JSArray());
        JSArray subsArr = call.getArray("subsIds", new JSArray());

        List<String> inappIds = toStringList(inappArr);
        List<String> subsIds = toStringList(subsArr);

        runConnected(
            () -> {
                JSArray combined = new JSArray();
                int tasks = (inappIds.isEmpty() ? 0 : 1) + (subsIds.isEmpty() ? 0 : 1);
                if (tasks == 0) {
                    JSObject ret = new JSObject();
                    ret.put("products", combined);
                    call.resolve(ret);
                    return;
                }
                AtomicInteger remaining = new AtomicInteger(tasks);

                if (!inappIds.isEmpty()) {
                    queryType(inappIds, BillingClient.ProductType.INAPP, combined, () -> {
                        if (remaining.decrementAndGet() == 0) {
                            JSObject ret = new JSObject();
                            ret.put("products", combined);
                            call.resolve(ret);
                        }
                    });
                }
                if (!subsIds.isEmpty()) {
                    queryType(subsIds, BillingClient.ProductType.SUBS, combined, () -> {
                        if (remaining.decrementAndGet() == 0) {
                            JSObject ret = new JSObject();
                            ret.put("products", combined);
                            call.resolve(ret);
                        }
                    });
                }
            },
            () -> {
                JSObject ret = new JSObject();
                ret.put("products", new JSArray());
                call.resolve(ret);
            }
        );
    }

    private void queryType(
        List<String> ids,
        String productType,
        JSArray outArray,
        Runnable onDone
    ) {
        List<QueryProductDetailsParams.Product> prodList = new ArrayList<>();
        for (String id : ids) {
            if (id == null || id.trim().isEmpty()) continue;
            prodList.add(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(id.trim())
                    .setProductType(productType)
                    .build()
            );
        }
        if (prodList.isEmpty()) {
            onDone.run();
            return;
        }
        QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
            .setProductList(prodList)
            .build();

        billingClient.queryProductDetailsAsync(params, (BillingResult result, QueryProductDetailsResult detailsResult) -> {
            List<ProductDetails> detailsList = detailsResult != null ? detailsResult.getProductDetailsList() : null;
            if (result.getResponseCode() == BillingClient.BillingResponseCode.OK && detailsList != null) {
                synchronized (outArray) {
                    for (ProductDetails pd : detailsList) {
                        cachedDetails.put(pd.getProductId(), pd);
                        outArray.put(serializeProductDetails(pd, productType));
                    }
                }
            }
            onDone.run();
        });
    }

    private JSObject serializeProductDetails(ProductDetails pd, String productType) {
        JSObject obj = new JSObject();
        obj.put("productId", pd.getProductId());
        obj.put("productType", productType);
        obj.put("title", pd.getTitle());
        obj.put("description", pd.getDescription());

        if (BillingClient.ProductType.INAPP.equals(productType)) {
            ProductDetails.OneTimePurchaseOfferDetails otp = pd.getOneTimePurchaseOfferDetails();
            if (otp != null) {
                obj.put("formattedPrice", otp.getFormattedPrice());
                obj.put("priceCurrencyCode", otp.getPriceCurrencyCode());
                obj.put("priceAmountMicros", otp.getPriceAmountMicros());
            }
        } else {
            JSArray offersArr = new JSArray();
            List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
            if (offers != null) {
                for (ProductDetails.SubscriptionOfferDetails offer : offers) {
                    JSObject o = new JSObject();
                    o.put("offerToken", offer.getOfferToken());
                    o.put("basePlanId", offer.getBasePlanId());
                    if (offer.getOfferId() != null) {
                        o.put("offerId", offer.getOfferId());
                    }
                    List<ProductDetails.PricingPhase> phases = offer.getPricingPhases().getPricingPhaseList();
                    if (phases != null && !phases.isEmpty()) {
                        ProductDetails.PricingPhase recurringPhase = phases.get(phases.size() - 1);
                        o.put("formattedPrice", recurringPhase.getFormattedPrice());
                        o.put("priceCurrencyCode", recurringPhase.getPriceCurrencyCode());
                        o.put("priceAmountMicros", recurringPhase.getPriceAmountMicros());
                        o.put("billingPeriod", recurringPhase.getBillingPeriod());
                        if (!obj.has("formattedPrice")) {
                            obj.put("formattedPrice", recurringPhase.getFormattedPrice());
                            obj.put("priceCurrencyCode", recurringPhase.getPriceCurrencyCode());
                            obj.put("priceAmountMicros", recurringPhase.getPriceAmountMicros());
                        }
                    }
                    offersArr.put(o);
                }
            }
            obj.put("subscriptionOffers", offersArr);
        }
        return obj;
    }

    @PluginMethod
    public void launchPurchase(PluginCall call) {
        final String productId = call.getString("productId", "");
        final String productType = call.getString("productType", "subs");
        final String basePlanId = call.getString("basePlanId", "");
        final String explicitOfferToken = call.getString("offerToken", "");
        final String obfuscatedAccountId = call.getString("obfuscatedAccountId", "");
        final String obfuscatedProfileId = call.getString("obfuscatedProfileId", "");

        if (productId == null || productId.trim().isEmpty()) {
            JSObject err = new JSObject();
            err.put("status", "product_not_found");
            err.put("message", "Missing productId");
            call.resolve(err);
            return;
        }

        runConnected(
            () -> {
                ProductDetails existing = cachedDetails.get(productId);
                if (existing != null) {
                    launchWithDetails(
                        call,
                        existing,
                        productType,
                        basePlanId,
                        explicitOfferToken,
                        obfuscatedAccountId,
                        obfuscatedProfileId
                    );
                    return;
                }
                String sdkType = "inapp".equalsIgnoreCase(productType)
                    ? BillingClient.ProductType.INAPP
                    : BillingClient.ProductType.SUBS;
                QueryProductDetailsParams params = QueryProductDetailsParams.newBuilder()
                    .setProductList(
                        Collections.singletonList(
                            QueryProductDetailsParams.Product.newBuilder()
                                .setProductId(productId)
                                .setProductType(sdkType)
                                .build()
                        )
                    )
                    .build();
                billingClient.queryProductDetailsAsync(params, (BillingResult res, QueryProductDetailsResult detailsResult) -> {
                    List<ProductDetails> list = detailsResult != null ? detailsResult.getProductDetailsList() : null;
                    if (res.getResponseCode() != BillingClient.BillingResponseCode.OK || list == null || list.isEmpty()) {
                        JSObject out = new JSObject();
                        out.put("status", "product_not_found");
                        out.put("message", res.getDebugMessage());
                        call.resolve(out);
                        return;
                    }
                    ProductDetails pd = list.get(0);
                    cachedDetails.put(pd.getProductId(), pd);
                    launchWithDetails(
                        call,
                        pd,
                        productType,
                        basePlanId,
                        explicitOfferToken,
                        obfuscatedAccountId,
                        obfuscatedProfileId
                    );
                });
            },
            () -> {
                JSObject out = new JSObject();
                out.put("status", "billing_unavailable");
                out.put("message", "Google Play Billing disconnected");
                call.resolve(out);
            }
        );
    }

    private void launchWithDetails(
        PluginCall call,
        ProductDetails pd,
        String productType,
        String basePlanId,
        String explicitOfferToken,
        String obfuscatedAccountId,
        String obfuscatedProfileId
    ) {
        Activity activity = getActivity();
        if (activity == null) {
            JSObject out = new JSObject();
            out.put("status", "billing_init_error");
            out.put("message", "Activity unavailable");
            call.resolve(out);
            return;
        }

        BillingFlowParams.ProductDetailsParams.Builder prodParamBuilder =
            BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(pd);

        if (!"inapp".equalsIgnoreCase(productType)) {
            String chosenToken = explicitOfferToken;
            if ((chosenToken == null || chosenToken.isEmpty()) && pd.getSubscriptionOfferDetails() != null) {
                for (ProductDetails.SubscriptionOfferDetails offer : pd.getSubscriptionOfferDetails()) {
                    if (basePlanId != null && !basePlanId.isEmpty() && basePlanId.equals(offer.getBasePlanId())) {
                        chosenToken = offer.getOfferToken();
                        if (offer.getOfferId() == null) break;
                    }
                }
                if ((chosenToken == null || chosenToken.isEmpty()) && !pd.getSubscriptionOfferDetails().isEmpty()) {
                    chosenToken = pd.getSubscriptionOfferDetails().get(0).getOfferToken();
                }
            }
            if (chosenToken == null || chosenToken.isEmpty()) {
                JSObject out = new JSObject();
                out.put("status", "item_unavailable");
                out.put("message", "No active subscription offer found for " + pd.getProductId());
                call.resolve(out);
                return;
            }
            prodParamBuilder.setOfferToken(chosenToken);
        }

        BillingFlowParams.Builder flowBuilder = BillingFlowParams.newBuilder()
            .setProductDetailsParamsList(Collections.singletonList(prodParamBuilder.build()));
        if (obfuscatedAccountId != null && !obfuscatedAccountId.isEmpty()) {
            flowBuilder.setObfuscatedAccountId(obfuscatedAccountId);
        }
        if (obfuscatedProfileId != null && !obfuscatedProfileId.isEmpty()) {
            flowBuilder.setObfuscatedProfileId(obfuscatedProfileId);
        }

        pendingLaunchCall = call;
        pendingLaunchProductType = productType;

        activity.runOnUiThread(() -> {
            BillingResult launchRes = billingClient.launchBillingFlow(activity, flowBuilder.build());
            if (launchRes.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                pendingLaunchCall = null;
                JSObject out = new JSObject();
                out.put("status", mapResponseCode(launchRes.getResponseCode()));
                out.put("message", launchRes.getDebugMessage());
                call.resolve(out);
            }
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        PluginCall activeCall = pendingLaunchCall;
        String pType = pendingLaunchProductType;
        pendingLaunchCall = null;

        if (code == BillingClient.BillingResponseCode.OK && purchases != null && !purchases.isEmpty()) {
            Purchase p = purchases.get(0);
            JSObject serialized = serializePurchase(p, pType);
            JSObject eventPayload = new JSObject();
            eventPayload.put("status", "purchased");
            eventPayload.put("purchase", serialized);
            notifyListeners("purchaseUpdated", eventPayload);

            if (activeCall != null) {
                JSObject out = new JSObject();
                out.put(
                    "status",
                    p.getPurchaseState() == Purchase.PurchaseState.PENDING ? "pending" : "purchased"
                );
                out.put("purchase", serialized);
                activeCall.resolve(out);
            }
            return;
        }

        if (activeCall != null) {
            JSObject out = new JSObject();
            out.put("status", mapResponseCode(code));
            out.put("message", billingResult.getDebugMessage());
            activeCall.resolve(out);
        }
    }

    @PluginMethod
    public void queryOwnedPurchases(PluginCall call) {
        runConnected(
            () -> {
                JSArray all = new JSArray();
                AtomicInteger rem = new AtomicInteger(2);
                billingClient.queryPurchasesAsync(
                    QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
                    (res, list) -> {
                        if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
                            synchronized (all) {
                                for (Purchase p : list) all.put(serializePurchase(p, "subs"));
                            }
                        }
                        if (rem.decrementAndGet() == 0) {
                            JSObject out = new JSObject();
                            out.put("purchases", all);
                            call.resolve(out);
                        }
                    }
                );
                billingClient.queryPurchasesAsync(
                    QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                    (res, list) -> {
                        if (res.getResponseCode() == BillingClient.BillingResponseCode.OK && list != null) {
                            synchronized (all) {
                                for (Purchase p : list) all.put(serializePurchase(p, "inapp"));
                            }
                        }
                        if (rem.decrementAndGet() == 0) {
                            JSObject out = new JSObject();
                            out.put("purchases", all);
                            call.resolve(out);
                        }
                    }
                );
            },
            () -> {
                JSObject out = new JSObject();
                out.put("purchases", new JSArray());
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void acknowledgePurchase(PluginCall call) {
        String token = call.getString("purchaseToken", "");
        if (token == null || token.isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }
        runConnected(
            () -> billingClient.acknowledgePurchase(
                AcknowledgePurchaseParams.newBuilder().setPurchaseToken(token).build(),
                (res) -> {
                    JSObject out = new JSObject();
                    out.put("ok", res.getResponseCode() == BillingClient.BillingResponseCode.OK);
                    call.resolve(out);
                }
            ),
            () -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                call.resolve(out);
            }
        );
    }

    @PluginMethod
    public void consumePurchase(PluginCall call) {
        String token = call.getString("purchaseToken", "");
        if (token == null || token.isEmpty()) {
            JSObject out = new JSObject();
            out.put("ok", false);
            call.resolve(out);
            return;
        }
        runConnected(
            () -> billingClient.consumeAsync(
                ConsumeParams.newBuilder().setPurchaseToken(token).build(),
                (res, outToken) -> {
                    JSObject out = new JSObject();
                    out.put("ok", res.getResponseCode() == BillingClient.BillingResponseCode.OK);
                    call.resolve(out);
                }
            ),
            () -> {
                JSObject out = new JSObject();
                out.put("ok", false);
                call.resolve(out);
            }
        );
    }

    private JSObject serializePurchase(Purchase p, String productType) {
        JSObject obj = new JSObject();
        List<String> prods = p.getProducts();
        JSArray arr = new JSArray();
        for (String s : prods) arr.put(s);
        obj.put("productId", prods.isEmpty() ? "" : prods.get(0));
        obj.put("products", arr);
        obj.put("productType", productType);
        obj.put("purchaseToken", p.getPurchaseToken());
        obj.put("orderId", p.getOrderId());
        obj.put("packageName", p.getPackageName());
        obj.put("purchaseTime", p.getPurchaseTime());
        obj.put("isAcknowledged", p.isAcknowledged());
        obj.put("isAutoRenewing", p.isAutoRenewing());
        obj.put("quantity", p.getQuantity());
        int st = p.getPurchaseState();
        obj.put(
            "purchaseState",
            st == Purchase.PurchaseState.PURCHASED
                ? "purchased"
                : st == Purchase.PurchaseState.PENDING ? "pending" : "unspecified"
        );
        if (p.getAccountIdentifiers() != null) {
            obj.put("obfuscatedAccountId", p.getAccountIdentifiers().getObfuscatedAccountId());
            obj.put("obfuscatedProfileId", p.getAccountIdentifiers().getObfuscatedProfileId());
        }
        return obj;
    }

    private String mapResponseCode(int code) {
        switch (code) {
            case BillingClient.BillingResponseCode.USER_CANCELED:
                return "cancelled";
            case BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED:
                return "already_owned";
            case BillingClient.BillingResponseCode.ITEM_UNAVAILABLE:
                return "item_unavailable";
            case BillingClient.BillingResponseCode.FEATURE_NOT_SUPPORTED:
                return "feature_not_supported";
            case BillingClient.BillingResponseCode.SERVICE_DISCONNECTED:
            case BillingClient.BillingResponseCode.SERVICE_UNAVAILABLE:
            case BillingClient.BillingResponseCode.NETWORK_ERROR:
                return "network_retryable";
            case BillingClient.BillingResponseCode.BILLING_UNAVAILABLE:
                return "billing_unavailable";
            case BillingClient.BillingResponseCode.DEVELOPER_ERROR:
                return "developer_error";
            default:
                return "error";
        }
    }

    private List<String> toStringList(JSArray array) {
        List<String> out = new ArrayList<>();
        if (array == null) return out;
        try {
            for (int i = 0; i < array.length(); i++) {
                String v = array.optString(i, "");
                if (v != null && !v.trim().isEmpty()) {
                    out.add(v.trim());
                }
            }
        } catch (Throwable ignored) {
        }
        return out;
    }
}
