import Foundation
import StoreKit
import Capacitor

public extension Notification.Name {
    static let gpAdFreeStatusChanged = Notification.Name("GPAdFreeStatusChanged")
}

@available(iOS 15.0, *)
@objc(GPStoreKitPlugin)
public class GPStoreKitPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "GPStoreKitPlugin"
    public let jsName = "GPStoreKit"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getProductsAndStatus", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "purchase", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "restorePurchases", returnType: CAPPluginReturnPromise)
    ]

    public static let adFreeDefaultsKey = "gp_ios_ad_free_active"
    public static let monthlyProductId = "com.goldpulselive.pro.monthly"
    public static let yearlyProductId = "com.goldpulselive.pro.yearly"
    private let productIds = [monthlyProductId, yearlyProductId]
    private var updatesTask: Task<Void, Never>?

    override public func load() {
        super.load()
        updatesTask = Task { [weak self] in
            for await verification in Transaction.updates {
                guard let self = self else { return }
                if case .verified(let tx) = verification {
                    await tx.finish()
                    _ = await self.refreshEntitlementState()
                }
            }
        }
        Task { [weak self] in
            _ = await self?.refreshEntitlementState()
        }
    }

    deinit {
        updatesTask?.cancel()
    }

    private func refreshEntitlementState() async -> (isAdFree: Bool, productId: String?, expiresAtMs: Double?, jws: String?) {
        var activeProduct: String? = nil
        var latestExpiryMs: Double? = nil
        var latestJws: String? = nil
        let now = Date()

        for await result in Transaction.currentEntitlements {
            guard case .verified(let tx) = result else { continue }
            guard productIds.contains(tx.productID) else { continue }
            if tx.revocationDate != nil { continue }
            if let exp = tx.expirationDate, exp <= now { continue }

            let expMs = (tx.expirationDate?.timeIntervalSince1970 ?? (now.timeIntervalSince1970 + 86400 * 30)) * 1000.0
            if latestExpiryMs == nil || expMs > (latestExpiryMs ?? 0) {
                activeProduct = tx.productID
                latestExpiryMs = expMs
                latestJws = result.jwsRepresentation
            }
        }

        let entitled = activeProduct != nil
        let prev = UserDefaults.standard.bool(forKey: Self.adFreeDefaultsKey)
        UserDefaults.standard.set(entitled, forKey: Self.adFreeDefaultsKey)
        if prev != entitled {
            DispatchQueue.main.async {
                NotificationCenter.default.post(
                    name: .gpAdFreeStatusChanged,
                    object: nil,
                    userInfo: ["isAdFree": entitled]
                )
            }
        }
        return (entitled, activeProduct, latestExpiryMs, latestJws)
    }

    @objc func getProductsAndStatus(_ call: CAPPluginCall) {
        Task {
            let status = await refreshEntitlementState()
            var productsPayload: [[String: Any]] = []
            do {
                let storeProducts = try await Product.products(for: productIds)
                for p in storeProducts {
                    productsPayload.append([
                        "productId": p.id,
                        "displayName": p.displayName,
                        "description": p.description,
                        "displayPrice": p.displayPrice,
                        "price": NSDecimalNumber(decimal: p.price).doubleValue
                    ])
                }
            } catch {
                // Non-fatal if products are pending first App Store review approval
            }

            var res: [String: Any] = [
                "isAdFree": status.isAdFree,
                "products": productsPayload
            ]
            if let pid = status.productId { res["activeProductId"] = pid }
            if let exp = status.expiresAtMs { res["expiresAtMs"] = exp }
            if let jws = status.jws { res["jwsRepresentation"] = jws }
            call.resolve(res)
        }
    }

    @objc func purchase(_ call: CAPPluginCall) {
        guard let productId = call.getString("productId"), productIds.contains(productId) else {
            call.resolve([
                "ok": false,
                "status": "invalid_product",
                "message": "Invalid subscription product identifier"
            ])
            return
        }

        Task {
            do {
                let products = try await Product.products(for: [productId])
                guard let product = products.first else {
                    call.resolve([
                        "ok": false,
                        "status": "product_unavailable",
                        "message": "Subscription product is currently being activated on the App Store."
                    ])
                    return
                }

                let purchaseResult = try await product.purchase()
                switch purchaseResult {
                case .success(let verification):
                    switch verification {
                    case .verified(let tx):
                        await tx.finish()
                        let status = await refreshEntitlementState()
                        var out: [String: Any] = [
                            "ok": true,
                            "status": "purchased",
                            "isAdFree": true,
                            "productId": tx.productID,
                            "jwsRepresentation": verification.jwsRepresentation
                        ]
                        if let exp = status.expiresAtMs { out["expiresAtMs"] = exp }
                        call.resolve(out)
                    case .unverified(_, let err):
                        call.resolve([
                            "ok": false,
                            "status": "unverified",
                            "message": err.localizedDescription
                        ])
                    }
                case .userCancelled:
                    call.resolve([
                        "ok": false,
                        "status": "cancelled"
                    ])
                case .pending:
                    call.resolve([
                        "ok": false,
                        "status": "pending"
                    ])
                @unknown default:
                    call.resolve([
                        "ok": false,
                        "status": "unknown"
                    ])
                }
            } catch {
                call.resolve([
                    "ok": false,
                    "status": "error",
                    "message": error.localizedDescription
                ])
            }
        }
    }

    @objc func restorePurchases(_ call: CAPPluginCall) {
        Task {
            do {
                try await AppStore.sync()
                let status = await refreshEntitlementState()
                var out: [String: Any] = [
                    "ok": true,
                    "isAdFree": status.isAdFree
                ]
                if let pid = status.productId { out["activeProductId"] = pid }
                if let exp = status.expiresAtMs { out["expiresAtMs"] = exp }
                if let jws = status.jws { out["jwsRepresentation"] = jws }
                call.resolve(out)
            } catch {
                call.resolve([
                    "ok": false,
                    "isAdFree": UserDefaults.standard.bool(forKey: Self.adFreeDefaultsKey),
                    "message": error.localizedDescription
                ])
            }
        }
    }
}
