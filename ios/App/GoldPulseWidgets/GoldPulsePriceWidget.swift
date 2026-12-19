import WidgetKit
import SwiftUI

private let gpAppGroup = "group.com.goldpulselive.live"
private let gpBgColor = Color(red: 11.0/255.0, green: 14.0/255.0, blue: 17.0/255.0)
private let gpCardColor = Color(red: 21.0/255.0, green: 25.0/255.0, blue: 33.0/255.0)
private let gpGoldColor = Color(red: 212.0/255.0, green: 175.0/255.0, blue: 55.0/255.0)
private let gpMutedColor = Color(red: 148.0/255.0, green: 163.0/255.0, blue: 184.0/255.0)

struct GPCountryMeta {
    let flag: String
    let nameAr: String
    let nameEn: String
    let currencyCode: String
    let symbolAr: String
    let symbolEn: String
    let decimals: Int
}

private func countryMeta(for slug: String) -> GPCountryMeta {
    switch slug {
    case "saudi-arabia": return GPCountryMeta(flag: "🇸🇦", nameAr: "السعودية", nameEn: "Saudi Arabia", currencyCode: "SAR", symbolAr: "ر.س", symbolEn: "SAR", decimals: 2)
    case "uae": return GPCountryMeta(flag: "🇦🇪", nameAr: "الإمارات", nameEn: "UAE", currencyCode: "AED", symbolAr: "د.إ", symbolEn: "AED", decimals: 2)
    case "kuwait": return GPCountryMeta(flag: "🇰🇼", nameAr: "الكويت", nameEn: "Kuwait", currencyCode: "KWD", symbolAr: "د.ك", symbolEn: "KWD", decimals: 2)
    case "qatar": return GPCountryMeta(flag: "🇶🇦", nameAr: "قطر", nameEn: "Qatar", currencyCode: "QAR", symbolAr: "ر.ق", symbolEn: "QAR", decimals: 2)
    case "bahrain": return GPCountryMeta(flag: "🇧🇭", nameAr: "البحرين", nameEn: "Bahrain", currencyCode: "BHD", symbolAr: "د.ب", symbolEn: "BHD", decimals: 2)
    case "oman": return GPCountryMeta(flag: "🇴🇲", nameAr: "عُمان", nameEn: "Oman", currencyCode: "OMR", symbolAr: "ر.ع", symbolEn: "OMR", decimals: 2)
    case "jordan": return GPCountryMeta(flag: "🇯🇴", nameAr: "الأردن", nameEn: "Jordan", currencyCode: "JOD", symbolAr: "د.أ", symbolEn: "JOD", decimals: 2)
    case "iraq": return GPCountryMeta(flag: "🇮🇶", nameAr: "العراق", nameEn: "Iraq", currencyCode: "IQD", symbolAr: "د.ع", symbolEn: "IQD", decimals: 0)
    case "morocco": return GPCountryMeta(flag: "🇲🇦", nameAr: "المغرب", nameEn: "Morocco", currencyCode: "MAD", symbolAr: "د.م", symbolEn: "MAD", decimals: 2)
    case "algeria": return GPCountryMeta(flag: "🇩🇿", nameAr: "الجزائر", nameEn: "Algeria", currencyCode: "DZD", symbolAr: "د.ج", symbolEn: "DZD", decimals: 0)
    case "tunisia": return GPCountryMeta(flag: "🇹🇳", nameAr: "تونس", nameEn: "Tunisia", currencyCode: "TND", symbolAr: "د.ت", symbolEn: "TND", decimals: 2)
    case "libya": return GPCountryMeta(flag: "🇱🇾", nameAr: "ليبيا", nameEn: "Libya", currencyCode: "LYD", symbolAr: "د.ل", symbolEn: "LYD", decimals: 2)
    case "turkey": return GPCountryMeta(flag: "🇹🇷", nameAr: "تركيا", nameEn: "Turkey", currencyCode: "TRY", symbolAr: "ل.ت", symbolEn: "TRY", decimals: 2)
    case "usa": return GPCountryMeta(flag: "🇺🇸", nameAr: "أمريكا", nameEn: "USA", currencyCode: "USD", symbolAr: "$", symbolEn: "USD", decimals: 2)
    case "uk": return GPCountryMeta(flag: "🇬🇧", nameAr: "بريطانيا", nameEn: "UK", currencyCode: "GBP", symbolAr: "£", symbolEn: "GBP", decimals: 2)
    default: return GPCountryMeta(flag: "🇪🇬", nameAr: "مصر", nameEn: "Egypt", currencyCode: "EGP", symbolAr: "ج.م", symbolEn: "EGP", decimals: 0)
    }
}

struct CachedPricesPayload: Codable {
    let country: String?
    let karat: String?
    let currency: String?
    let k24: Double?
    let k22: Double?
    let k21: Double?
    let k18: Double?
    let k14: Double?
    let pound: Double?
    let xauUsd: Double?
    let xagUsd: Double?
    let fxRate: Double?
    let updatedAt: String?
}

struct EgyptLocalAPIResponse: Codable {
    struct KaratSide: Codable { let sell: Double }
    struct Karats: Codable {
        let k24: KaratSide
        let k21: KaratSide
        let k18: KaratSide
    }
    struct Ref: Codable {
        let xauUsd: Double
        let bankUsdEgp: Double
    }
    let karats: Karats
    let globalReference: Ref
    let providerUpdatedAt: String?
}

struct CountryGoldAPIResponse: Codable {
    struct Prices: Codable {
        let k24: Double
        let k21: Double
        let k18: Double
    }
    let currency: String
    let fxRate: Double
    let spotUsdPerOunce: Double
    let prices: Prices
    let updatedAt: String?
}

struct GoldPriceEntry: TimelineEntry {
    let date: Date
    let countrySlug: String
    let selectedKarat: String
    let lang: String
    let currency: String
    let k24: Double
    let k21: Double
    let k18: Double
    let xauUsd: Double
    let fxRate: Double
    let updatedTimeText: String

    var isAr: Bool { lang != "en" }
    var meta: GPCountryMeta { countryMeta(for: countrySlug) }

    var selectedPrice: Double {
        switch selectedKarat {
        case "24": return k24
        case "18": return k18
        default: return k21
        }
    }

    var karatLabel: String {
        isAr ? "عيار \(selectedKarat)" : "\(selectedKarat)K"
    }

    var currencyLabel: String {
        isAr ? meta.symbolAr : (currency.isEmpty ? meta.symbolEn : currency)
    }
}

private func formatPrice(_ value: Double, decimals: Int) -> String {
    guard value.isFinite, value > 0 else { return "—" }
    let f = NumberFormatter()
    f.numberStyle = .decimal
    f.locale = Locale(identifier: "en_US")
    f.minimumFractionDigits = decimals
    f.maximumFractionDigits = decimals
    return f.string(from: NSNumber(value: value)) ?? "—"
}

private func formatTimeLabel(iso: String?, fallback: Date, isAr: Bool) -> String {
    let date: Date
    if let iso = iso, !iso.isEmpty {
        let p = ISO8601DateFormatter()
        p.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let d = p.date(from: iso) {
            date = d
        } else {
            let p2 = ISO8601DateFormatter()
            date = p2.date(from: iso) ?? fallback
        }
    } else {
        date = fallback
    }
    let out = DateFormatter()
    out.locale = Locale(identifier: isAr ? "ar_EG" : "en_US")
    out.dateFormat = "HH:mm"
    return out.string(from: date)
}

struct GoldPriceProvider: TimelineProvider {
    private func loadCachedEntry() -> GoldPriceEntry {
        let defaults = UserDefaults(suiteName: gpAppGroup)
        let country = defaults?.string(forKey: "selectedCountry") ?? "egypt"
        let karat = defaults?.string(forKey: "selectedKarat") ?? "21"
        let lang = defaults?.string(forKey: "selectedLang") ?? "ar"
        let meta = countryMeta(for: country)

        var k24 = 0.0
        var k21 = 0.0
        var k18 = 0.0
        var xau = 0.0
        var fx = 0.0
        var currency = meta.currencyCode
        var updatedIso: String? = nil

        if let raw = defaults?.string(forKey: "lastPricesJson"),
           let data = raw.data(using: .utf8),
           let decoded = try? JSONDecoder().decode(CachedPricesPayload.self, from: data) {
            k24 = decoded.k24 ?? 0
            k21 = decoded.k21 ?? 0
            k18 = decoded.k18 ?? 0
            xau = decoded.xauUsd ?? 0
            fx = decoded.fxRate ?? 0
            if let c = decoded.currency, !c.isEmpty { currency = c }
            updatedIso = decoded.updatedAt
        }

        let now = Date()
        return GoldPriceEntry(
            date: now,
            countrySlug: country,
            selectedKarat: karat,
            lang: lang,
            currency: currency,
            k24: k24,
            k21: k21,
            k18: k18,
            xauUsd: xau,
            fxRate: fx,
            updatedTimeText: formatTimeLabel(iso: updatedIso, fallback: now, isAr: lang != "en")
        )
    }

    func placeholder(in context: Context) -> GoldPriceEntry {
        GoldPriceEntry(
            date: Date(),
            countrySlug: "egypt",
            selectedKarat: "21",
            lang: "ar",
            currency: "EGP",
            k24: 6732,
            k21: 5891,
            k18: 5049,
            xauUsd: 3657.85,
            fxRate: 54.15,
            updatedTimeText: "12:00"
        )
    }

    func getSnapshot(in context: Context, completion: @escaping (GoldPriceEntry) -> Void) {
        if context.isPreview {
            completion(placeholder(in: context))
            return
        }
        completion(loadCachedEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<GoldPriceEntry>) -> Void) {
        let cached = loadCachedEntry()
        let nextRefresh = Calendar.current.date(byAdding: .minute, value: 15, to: Date()) ?? Date().addingTimeInterval(900)

        let urlString: String
        if cached.countrySlug == "egypt" {
            urlString = "https://goldpulselive.com/api/markets/egypt-local-gold"
        } else {
            let enc = cached.countrySlug.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed) ?? "egypt"
            urlString = "https://goldpulselive.com/api/markets/gold-country/\(enc)"
        }

        guard let url = URL(string: urlString) else {
            completion(Timeline(entries: [cached], policy: .after(nextRefresh)))
            return
        }

        let cfg = URLSessionConfiguration.ephemeral
        cfg.timeoutIntervalForRequest = 8
        cfg.timeoutIntervalForResource = 8
        let session = URLSession(configuration: cfg)

        session.dataTask(with: url) { data, response, _ in
            defer { session.finishTasksAndInvalidate() }
            let now = Date()
            guard let http = response as? HTTPURLResponse, (200...299).contains(http.statusCode), let data = data else {
                completion(Timeline(entries: [cached], policy: .after(nextRefresh)))
                return
            }

            if cached.countrySlug == "egypt",
               let eg = try? JSONDecoder().decode(EgyptLocalAPIResponse.self, from: data) {
                let entry = GoldPriceEntry(
                    date: now,
                    countrySlug: "egypt",
                    selectedKarat: cached.selectedKarat,
                    lang: cached.lang,
                    currency: "EGP",
                    k24: eg.karats.k24.sell,
                    k21: eg.karats.k21.sell,
                    k18: eg.karats.k18.sell,
                    xauUsd: eg.globalReference.xauUsd,
                    fxRate: eg.globalReference.bankUsdEgp,
                    updatedTimeText: formatTimeLabel(iso: eg.providerUpdatedAt, fallback: now, isAr: cached.isAr)
                )
                completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
                return
            }

            if let cg = try? JSONDecoder().decode(CountryGoldAPIResponse.self, from: data) {
                let entry = GoldPriceEntry(
                    date: now,
                    countrySlug: cached.countrySlug,
                    selectedKarat: cached.selectedKarat,
                    lang: cached.lang,
                    currency: cg.currency,
                    k24: cg.prices.k24,
                    k21: cg.prices.k21,
                    k18: cg.prices.k18,
                    xauUsd: cg.spotUsdPerOunce,
                    fxRate: cg.fxRate,
                    updatedTimeText: formatTimeLabel(iso: cg.updatedAt, fallback: now, isAr: cached.isAr)
                )
                completion(Timeline(entries: [entry], policy: .after(nextRefresh)))
                return
            }

            completion(Timeline(entries: [cached], policy: .after(nextRefresh)))
        }.resume()
    }
}

struct GoldPulseWidgetEntryView: View {
    @Environment(\.widgetFamily) var family
    var entry: GoldPriceEntry

    var body: some View {
        Group {
            switch family {
            case .systemMedium:
                mediumView
            case .accessoryRectangular:
                accessoryRectView
            case .accessoryInline:
                accessoryInlineView
            case .accessoryCircular:
                accessoryCircularView
            default:
                smallView
            }
        }
        .environment(\.layoutDirection, entry.isAr ? .rightToLeft : .leftToRight)
        .widgetURL(URL(string: "goldpulselive://prices"))
    }

    private var smallView: some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 4) {
                Text(entry.meta.flag)
                    .font(.caption)
                Text(entry.isAr ? entry.meta.nameAr : entry.meta.nameEn)
                    .font(.caption2.weight(.bold))
                    .foregroundColor(.white)
                    .lineLimit(1)
                Spacer(minLength: 0)
            }

            Text(entry.karatLabel)
                .font(.caption2.weight(.heavy))
                .foregroundColor(gpGoldColor)

            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(formatPrice(entry.selectedPrice, decimals: entry.meta.decimals))
                    .font(.system(size: 23, weight: .black, design: .rounded))
                    .foregroundColor(.white)
                    .minimumScaleFactor(0.6)
                    .lineLimit(1)
                Text(entry.currencyLabel)
                    .font(.system(size: 10, weight: .bold))
                    .foregroundColor(gpMutedColor)
            }

            Spacer(minLength: 2)

            Text("XAU $\(formatPrice(entry.xauUsd, decimals: 0))")
                .font(.system(size: 10, weight: .semibold, design: .rounded))
                .foregroundColor(Color.white.opacity(0.82))
                .lineLimit(1)

            Text(entry.isAr ? "تحديث \(entry.updatedTimeText)" : "Upd \(entry.updatedTimeText)")
                .font(.system(size: 9, weight: .medium))
                .foregroundColor(gpMutedColor)
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private var mediumView: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                HStack(spacing: 5) {
                    Text(entry.meta.flag)
                    Text(entry.isAr ? "نبض الذهب · \(entry.meta.nameAr)" : "GoldPulse · \(entry.meta.nameEn)")
                        .font(.caption.weight(.heavy))
                        .foregroundColor(.white)
                        .lineLimit(1)
                }
                Spacer()
                Text(entry.updatedTimeText)
                    .font(.system(size: 10, weight: .semibold))
                    .foregroundColor(gpMutedColor)
            }

            HStack(spacing: 6) {
                karatCell(label: entry.isAr ? "عيار 24" : "24K", price: entry.k24, highlight: entry.selectedKarat == "24")
                karatCell(label: entry.isAr ? "عيار 21" : "21K", price: entry.k21, highlight: entry.selectedKarat == "21")
                karatCell(label: entry.isAr ? "عيار 18" : "18K", price: entry.k18, highlight: entry.selectedKarat == "18")
            }

            HStack {
                Text("XAU/USD: $\(formatPrice(entry.xauUsd, decimals: 2))")
                    .font(.system(size: 10.5, weight: .bold, design: .rounded))
                    .foregroundColor(Color.white.opacity(0.88))
                Spacer()
                if entry.fxRate > 0 {
                    Text("USD/\(entry.meta.currencyCode): \(formatPrice(entry.fxRate, decimals: entry.meta.currencyCode == "IQD" ? 0 : 2))")
                        .font(.system(size: 10.5, weight: .semibold, design: .rounded))
                        .foregroundColor(gpMutedColor)
                }
            }
        }
        .padding(12)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
    }

    private func karatCell(label: String, price: Double, highlight: Bool) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(label)
                .font(.system(size: 10, weight: .heavy))
                .foregroundColor(highlight ? gpGoldColor : gpMutedColor)
            Text(formatPrice(price, decimals: entry.meta.decimals))
                .font(.system(size: 15, weight: .black, design: .rounded))
                .foregroundColor(.white)
                .minimumScaleFactor(0.65)
                .lineLimit(1)
            Text(entry.currencyLabel)
                .font(.system(size: 9, weight: .semibold))
                .foregroundColor(gpMutedColor)
        }
        .padding(.horizontal, 8)
        .padding(.vertical, 6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(highlight ? gpGoldColor.opacity(0.16) : gpCardColor)
        .cornerRadius(10)
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .stroke(highlight ? gpGoldColor.opacity(0.8) : Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    private var accessoryRectView: some View {
        VStack(alignment: .leading, spacing: 2) {
            Text("\(entry.karatLabel) · \(entry.isAr ? entry.meta.nameAr : entry.meta.nameEn)")
                .font(.caption2.weight(.bold))
            Text("\(formatPrice(entry.selectedPrice, decimals: entry.meta.decimals)) \(entry.currencyLabel)")
                .font(.headline.weight(.black))
                .minimumScaleFactor(0.7)
                .lineLimit(1)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private var accessoryInlineView: some View {
        Text("\(entry.karatLabel): \(formatPrice(entry.selectedPrice, decimals: entry.meta.decimals)) \(entry.currencyLabel)")
    }

    private var accessoryCircularView: some View {
        VStack(spacing: 1) {
            Text("\(entry.selectedKarat)K")
                .font(.system(size: 10, weight: .black))
            Text(formatPrice(entry.selectedPrice, decimals: 0))
                .font(.system(size: 11, weight: .bold, design: .rounded))
                .minimumScaleFactor(0.5)
                .lineLimit(1)
        }
    }
}

struct GoldPulsePriceWidget: Widget {
    let kind: String = "GoldPulsePrice"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: GoldPriceProvider()) { entry in
            if #available(iOS 17.0, *) {
                GoldPulseWidgetEntryView(entry: entry)
                    .containerBackground(for: .widget) {
                        gpBgColor
                    }
            } else {
                GoldPulseWidgetEntryView(entry: entry)
                    .background(gpBgColor)
            }
        }
        .configurationDisplayName("نبض الذهب مباشر")
        .description("تابع سعر عيارك المفضل والذهب العالمي مباشرة على الشاشة الرئيسية وشاشة القفل.")
        .supportedFamilies([
            .systemSmall,
            .systemMedium,
            .accessoryRectangular,
            .accessoryInline,
            .accessoryCircular,
        ])
    }
}
