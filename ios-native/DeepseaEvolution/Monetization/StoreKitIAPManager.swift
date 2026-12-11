import Foundation
#if canImport(StoreKit)
import StoreKit
#endif

/// Result of an Apple StoreKit 2 diamond recharge purchase.
public enum StoreKitPurchaseOutcome: Sendable, Equatable {
    case purchased(tierId: String, transactionId: UInt64)
    case userCancelled
    case pendingApproval
    case productUnavailable(productId: String)
    case verificationFailed
    case failed(message: String)
}

/// Production Apple StoreKit 2 Consumable Diamond IAP Manager.
/// - Maps all 6 `rechargeTiers` in `shared/configs/ads_and_monetization_config.json` to App Store Connect product IDs (`com.deepsea.evolution.diamond_pack_*`).
/// - Listens to `Transaction.updates` and `Transaction.unfinished` on app launch so interrupted, Ask-to-Buy, or backgrounded purchases are automatically verified, credited once, and `transaction.finish()`-ed.
/// - Enforces persistent transaction deduplication (`hs_ios_iap_credited_tx_v1`) so a StoreKit transaction ID can never credit diamonds twice.
/// - In `#if DEBUG` (Xcode Simulator without StoreKit Configuration active), supports deterministic local StoreKit sandbox simulation when `Product.products(for:)` returns empty.
@MainActor
public final class StoreKitIAPManager: ObservableObject {
    public static let shared = StoreKitIAPManager()

    public static let productPrefix = "com.deepsea.evolution."

    @Published public private(set) var isLoadingProducts: Bool = false
    @Published public private(set) var isPurchasingTierId: String? = nil
    @Published public private(set) var localizedPricesByTierId: [String: String] = [:]
    @Published public private(set) var storeProductsLoaded: Bool = false

    #if canImport(StoreKit)
    private var productsByProductId: [String: Product] = [:]
    private var updatesListenerTask: Task<Void, Never>? = nil
    #endif

    private let userDefaults: UserDefaults
    private let creditedTransactionsKey: String
    private var creditedTransactionIds: Set<UInt64> = []

    /// Callback invoked on `@MainActor` whenever an asynchronous `Transaction.updates` or `Transaction.unfinished`
    /// consumable diamond transaction is verified outside of an active button tap.
    public var onUnfinishedTransactionVerified: ((_ tierId: String, _ transactionId: UInt64) -> Void)?

    public convenience init() {
        self.init(userDefaults: .standard, storageKey: "hs_ios_iap_credited_tx_v1")
    }

    public init(userDefaults: UserDefaults, storageKey: String = "hs_ios_iap_credited_tx_v1") {
        self.userDefaults = userDefaults
        self.creditedTransactionsKey = storageKey
        loadCreditedTransactions()
    }

    // MARK: - Product ID Mapping

    /// Converts config `tier.id` (e.g. `"diamond_pack_60"`) to App Store Connect product ID (`"com.deepsea.evolution.diamond_pack_60"`).
    public nonisolated static func appleProductId(for tier: DiamondRechargeTierConfig) -> String {
        if let explicit = tier.appleProductId, !explicit.isEmpty {
            return explicit
        }
        if tier.id.hasPrefix(productPrefix) {
            return tier.id
        }
        return "\(productPrefix)\(tier.id)"
    }

    public nonisolated static func tierId(forAppleProductId productId: String, tiers: [DiamondRechargeTierConfig]) -> String? {
        for tier in tiers {
            if appleProductId(for: tier) == productId || tier.id == productId {
                return tier.id
            }
        }
        if productId.hasPrefix(productPrefix) {
            let stripped = String(productId.dropFirst(productPrefix.count))
            if tiers.contains(where: { $0.id == stripped }) {
                return stripped
            }
        }
        return nil
    }

    public nonisolated static func allConfiguredAppleProductIds(tiers: [DiamondRechargeTierConfig]) -> [String] {
        tiers.map { appleProductId(for: $0) }
    }

    // MARK: - Transaction Deduplication Ledger

    private func loadCreditedTransactions() {
        if let saved = userDefaults.array(forKey: creditedTransactionsKey) as? [NSNumber] {
            creditedTransactionIds = Set(saved.map { $0.uint64Value })
        }
    }

    private func persistCreditedTransactions() {
        // Keep the most recent 500 transaction IDs bounded in UserDefaults
        let list = Array(creditedTransactionIds).sorted().suffix(500).map { NSNumber(value: $0) }
        userDefaults.set(list, forKey: creditedTransactionsKey)
    }

    public func isTransactionCredited(_ transactionId: UInt64) -> Bool {
        creditedTransactionIds.contains(transactionId)
    }

    public func markTransactionCredited(_ transactionId: UInt64) {
        guard transactionId > 0 else { return }
        creditedTransactionIds.insert(transactionId)
        persistCreditedTransactions()
    }

    // MARK: - StoreKit 2 Lifecycle & Product Loading

    public func bootstrapStoreKitIfNeeded() {
        #if canImport(StoreKit)
        if updatesListenerTask == nil {
            updatesListenerTask = Task { [weak self] in
                for await verificationResult in Transaction.updates {
                    guard let self = self else { return }
                    await self.handleAsyncTransactionVerification(verificationResult)
                }
            }
        }
        Task { [weak self] in
            guard let self = self else { return }
            await self.loadProductsIfNeeded()
            await self.processUnfinishedTransactions()
        }
        #endif
    }

    public func loadProductsIfNeeded(forceReload: Bool = false) async {
        #if canImport(StoreKit)
        if isLoadingProducts { return }
        if storeProductsLoaded && !forceReload { return }
        isLoadingProducts = true
        defer { isLoadingProducts = false }

        let tiers = GameRules.getDiamondRechargeTiers()
        let productIds = Self.allConfiguredAppleProductIds(tiers: tiers)
        guard !productIds.isEmpty else { return }

        do {
            let storeProducts = try await Product.products(for: productIds)
            var nextProducts: [String: Product] = [:]
            var nextPrices: [String: String] = [:]

            for product in storeProducts {
                nextProducts[product.id] = product
                if let matchedTierId = Self.tierId(forAppleProductId: product.id, tiers: tiers) {
                    nextPrices[matchedTierId] = product.displayPrice
                }
            }
            self.productsByProductId = nextProducts
            self.localizedPricesByTierId = nextPrices
            self.storeProductsLoaded = !storeProducts.isEmpty
        } catch {
            #if DEBUG
            print("[StoreKitIAP] Product fetch warning: \(error.localizedDescription)")
            #endif
        }
        #endif
    }

    /// Returns the localized App Store price (e.g. `"$0.99"` / `"¥6.00"`) if StoreKit products are loaded, or falls back to the localized i18n price string.
    public func displayPrice(for tier: DiamondRechargeTierConfig, fallbackPrice: String) -> String {
        if let livePrice = localizedPricesByTierId[tier.id], !livePrice.isEmpty {
            return livePrice
        }
        return fallbackPrice
    }

    // MARK: - Purchase & Unfinished Transaction Processing

    public func purchaseDiamondTier(_ tier: DiamondRechargeTierConfig) async -> StoreKitPurchaseOutcome {
        guard isPurchasingTierId == nil else {
            return .failed(message: "PURCHASE_IN_PROGRESS")
        }
        isPurchasingTierId = tier.id
        defer { isPurchasingTierId = nil }

        let productId = Self.appleProductId(for: tier)

        #if canImport(StoreKit)
        if productsByProductId[productId] == nil {
            await loadProductsIfNeeded(forceReload: true)
        }

        if let product = productsByProductId[productId] {
            do {
                let result = try await product.purchase()
                switch result {
                case .success(let verification):
                    switch verification {
                    case .verified(let transaction):
                        let txId = transaction.id
                        await transaction.finish()
                        return .purchased(tierId: tier.id, transactionId: txId)
                    case .unverified(_, _):
                        return .verificationFailed
                    }
                case .userCancelled:
                    return .userCancelled
                case .pending:
                    return .pendingApproval
                @unknown default:
                    return .failed(message: "UNKNOWN_STOREKIT_RESULT")
                }
            } catch {
                return .failed(message: error.localizedDescription)
            }
        }
        #endif

        #if DEBUG
        // In local DEBUG / Simulator runs when App Store Connect products are not yet registered on the device,
        // synthesize a unique debug transaction ID so developer testing of the 6 recharge tiers works seamlessly.
        let syntheticTxId = UInt64(Date().timeIntervalSince1970 * 1000) &+ UInt64.random(in: 1...9999)
        return .purchased(tierId: tier.id, transactionId: syntheticTxId)
        #else
        return .productUnavailable(productId: productId)
        #endif
    }

    public func syncAndRestoreTransactions() async -> Int {
        var recoveredCount = 0
        #if canImport(StoreKit)
        do {
            try await AppStore.sync()
        } catch {
            #if DEBUG
            print("[StoreKitIAP] AppStore.sync warning: \(error.localizedDescription)")
            #endif
        }
        recoveredCount = await processUnfinishedTransactions()
        #endif
        return recoveredCount
    }

    #if canImport(StoreKit)
    @discardableResult
    private func processUnfinishedTransactions() async -> Int {
        var count = 0
        for await verificationResult in Transaction.unfinished {
            let handled = await handleAsyncTransactionVerification(verificationResult)
            if handled { count += 1 }
        }
        return count
    }

    @discardableResult
    private func handleAsyncTransactionVerification(_ verificationResult: VerificationResult<Transaction>) async -> Bool {
        guard case .verified(let transaction) = verificationResult else {
            return false
        }
        let tiers = GameRules.getDiamondRechargeTiers()
        guard let matchedTierId = Self.tierId(forAppleProductId: transaction.productID, tiers: tiers) else {
            return false
        }
        let txId = transaction.id
        if !isTransactionCredited(txId) {
            onUnfinishedTransactionVerified?(matchedTierId, txId)
        }
        await transaction.finish()
        return true
    }
    #endif
}
