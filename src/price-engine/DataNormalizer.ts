import { MarketAsset, EgyptGoldKarat, EgyptianGoldPackage } from '../types';

export class DataNormalizer {
  public static normalizeAsset(
    existing: MarketAsset | undefined,
    symbol: string,
    rawPrice: number,
    metadata: {
      nameAr?: string;
      nameEn?: string;
      category?: 'metals' | 'forex' | 'crypto' | 'indices';
      unit?: string;
      bid?: number;
      ask?: number;
      open?: number;
      high?: number;
      low?: number;
      prevClose?: number;
      changePercent?: number;
      volume?: string;
      providerName?: string;
    } = {}
  ): MarketAsset {
    // Decimal precision logic: Forex majors 4 decimals, crypto/metals 2 decimals
    const isForexMajor = symbol.includes('EUR') || symbol.includes('GBP') || symbol.includes('JPY') || symbol.includes('CHF') || symbol.includes('AUD') || symbol.includes('CAD') || symbol.includes('NZD');
    const decimals = isForexMajor ? 4 : rawPrice < 100 && !symbol.includes('XAG') ? 2 : 2;

    const roundedPrice = Number(rawPrice.toFixed(decimals));
    let prevClose = metadata.prevClose ?? existing?.prevClose;
    let diff = existing?.change || 0;
    let changePercent = existing?.changePercent || 0;

    if (prevClose !== undefined && prevClose > 0) {
      diff = Number((roundedPrice - prevClose).toFixed(decimals));
      changePercent = Number(((diff / prevClose) * 100).toFixed(2));
    } else if (typeof metadata.changePercent === 'number' && Number.isFinite(metadata.changePercent)) {
      changePercent = Number(metadata.changePercent.toFixed(2));
      if (changePercent !== -100 && roundedPrice > 0) {
        prevClose = Number((roundedPrice / (1 + changePercent / 100)).toFixed(decimals));
        diff = Number((roundedPrice - prevClose).toFixed(decimals));
      }
    }

    const now = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    // Generate/update mini sparkline
    let sparkline = existing?.sparkline ? [...existing.sparkline] : [roundedPrice];
    sparkline.push(roundedPrice);
    if (sparkline.length > 12) sparkline.shift();

    return {
      id: existing?.id || symbol.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      symbol,
      nameAr: existing?.nameAr || metadata.nameAr || symbol,
      nameEn: existing?.nameEn || metadata.nameEn || symbol,
      category: existing?.category || metadata.category || 'metals',
      price: roundedPrice,
      bid: metadata.bid ?? existing?.bid,
      ask: metadata.ask ?? existing?.ask,
      open: metadata.open ?? existing?.open,
      high: metadata.high ?? existing?.high,
      low: metadata.low ?? existing?.low,
      prevClose: prevClose,
      change: Number(diff.toFixed(decimals)),
      changePercent,
      volume: metadata.volume || existing?.volume,
      unit: existing?.unit || metadata.unit || 'USD',
      sparkline,
      updatedAt: now,
      lastUpdated: 'منذ ثوانٍ',
      lastTickEpochMs: Date.now(),
      dataStatus: 'live',
      isLive: true,
      providerName: metadata.providerName || existing?.providerName || 'Live API Feed',
    };
  }

  // Calculate local Egyptian Gold prices dynamically from live Spot Gold (XAU/USD) & USD/EGP rate
  // Supports live Dynamic Sagha Dollar Offset vs official Bank USD/EGP + configurable 21K buy/sell spread
  public static calculateEgyptGold(
    goldSpotUSD: number,
    usdEgpRate: number,
    goldSpotChangePercent: number = 0,
    usdEgpChangePercent: number = 0,
    options?: { saghaDollarRateEgp?: number | null; saghaDollarDeltaEgp?: number; saghaBuySpread21Egp?: number }
  ): {
    karats: EgyptGoldKarat[];
    packages: EgyptianGoldPackage[];
    goldCards: MarketAsset[];
  } {
    // International Troy Ounce = 31.1034768 grams of 24K pure gold
    const ounceGramWeight = 31.1034768;
    const explicitRate =
      options?.saghaDollarRateEgp !== null &&
      options?.saghaDollarRateEgp !== undefined &&
      Number.isFinite(Number(options.saghaDollarRateEgp)) &&
      Number(options.saghaDollarRateEgp) >= 10
        ? Number(options.saghaDollarRateEgp)
        : null;
    const saghaDelta = Number.isFinite(Number(options?.saghaDollarDeltaEgp))
      ? Number(options?.saghaDollarDeltaEgp)
      : 0;
    const effectiveUsdEgp = explicitRate !== null ? explicitRate : Math.max(1, usdEgpRate + saghaDelta);
    const sp21 =
      options?.saghaBuySpread21Egp !== undefined && Number.isFinite(Number(options.saghaBuySpread21Egp))
        ? Math.max(0, Math.round(Number(options.saghaBuySpread21Egp)))
        : 20;
    const sp24 = Math.round((sp21 * 24) / 21);
    const sp22 = Math.round((sp21 * 22) / 21);
    const sp18 = Math.round((sp21 * 18) / 21);
    const sp14 = Math.round((sp21 * 14) / 21);
    const sp12 = Math.round((sp21 * 12) / 21);
    const sp9 = Math.round((sp21 * 9) / 21);

    // Pure 24K Gram base price in EGP (All 7 standardized Egyptian karats: 24, 22, 21, 18, 14, 12, 9)
    const gram24Price = (goldSpotUSD * effectiveUsdEgp) / ounceGramWeight;
    const gram22Price = gram24Price * (22 / 24);
    const gram21Price = gram24Price * (21 / 24);
    const gram18Price = gram24Price * (18 / 24);
    const gram14Price = gram24Price * (14 / 24);
    const gram12Price = gram24Price * (12 / 24);
    const gram9Price = gram24Price * (9 / 24);

    const goldPoundPrice = gram21Price * 8; // 8 grams of 21K

    // Net combined change percent
    const combinedChangePercent = Number((goldSpotChangePercent + usdEgpChangePercent).toFixed(2));

    // Buy/Sell spreads typical in Egyptian jewelers market (configurable from Admin Sagha Dollar Offset)
    const nowTime = new Date().toLocaleTimeString('ar-EG-u-nu-latn', { hour: '2-digit', minute: '2-digit' });
    const nowEpoch = Date.now();

    const karats: EgyptGoldKarat[] = [
      {
        karat: '24',
        nameAr: 'عيار 24 (الذهب النقي)',
        nameEn: '24K Gold (999.9)',
        sellPrice: Math.round(gram24Price),
        buyPrice: Math.max(0, Math.round(gram24Price - sp24)),
        change: Number((gram24Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 80,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '22',
        nameAr: 'عيار 22',
        nameEn: '22K Gold (916)',
        sellPrice: Math.round(gram22Price),
        buyPrice: Math.max(0, Math.round(gram22Price - sp22)),
        change: Number((gram22Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 75,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '21',
        nameAr: 'عيار 21 (الأكثر مبيعاً في مصر)',
        nameEn: '21K Gold (875)',
        sellPrice: Math.round(gram21Price),
        buyPrice: Math.max(0, Math.round(gram21Price - sp21)),
        change: Number((gram21Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 60,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '18',
        nameAr: 'عيار 18',
        nameEn: '18K Gold (750)',
        sellPrice: Math.round(gram18Price),
        buyPrice: Math.max(0, Math.round(gram18Price - sp18)),
        change: Number((gram18Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 90,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '14',
        nameAr: 'عيار 14',
        nameEn: '14K Gold (585)',
        sellPrice: Math.round(gram14Price),
        buyPrice: Math.max(0, Math.round(gram14Price - sp14)),
        change: Number((gram14Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 110,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '12',
        nameAr: 'عيار 12',
        nameEn: '12K Gold (500)',
        sellPrice: Math.round(gram12Price),
        buyPrice: Math.max(0, Math.round(gram12Price - sp12)),
        change: Number((gram12Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 115,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
      {
        karat: '9',
        nameAr: 'عيار 9',
        nameEn: '9K Gold (375)',
        sellPrice: Math.round(gram9Price),
        buyPrice: Math.max(0, Math.round(gram9Price - sp9)),
        change: Number((gram9Price * (combinedChangePercent / 100)).toFixed(1)),
        makingFeeAvg: 120,
        unit: 'جنيه / جرام',
        lastUpdated: nowTime,
      },
    ];

    // Local BTC & Sovereign bullion packages calculation (11 standard weights + Sovereign Coin)
    const goldPoundWeight = 8; // Sovereign = 8 grams 21K
    const goldPoundSell = Math.round(gram21Price * goldPoundWeight);
    const goldPoundBuy = Math.max(0, Math.round((gram21Price - sp21) * goldPoundWeight));

    const packages: EgyptianGoldPackage[] = [
      {
        id: 'btc-sovereign-pound',
        nameAr: 'الجنيه الذهب (8 جرام عيار 21)',
        nameEn: 'Egyptian Gold Pound (8g 21K)',
        weightGrams: 8,
        sellPrice: goldPoundSell + 450,
        buyPrice: goldPoundBuy,
        type: 'pound',
      },
      {
        id: 'btc-bar-1g',
        nameAr: 'سبيكة ذهب عيار 24 (1 جرام)',
        nameEn: '24K Gold Bar 1g',
        weightGrams: 1,
        sellPrice: Math.round(gram24Price + 140),
        buyPrice: Math.round(gram24Price - 25),
        type: 'bar',
      },
      {
        id: 'btc-bar-2.5g',
        nameAr: 'سبيكة ذهب عيار 24 (2.5 جرام)',
        nameEn: '24K Gold Bar 2.5g',
        weightGrams: 2.5,
        sellPrice: Math.round(gram24Price * 2.5 + 240),
        buyPrice: Math.round((gram24Price - 25) * 2.5),
        type: 'bar',
      },
      {
        id: 'btc-bar-5g',
        nameAr: 'سبيكة ذهب عيار 24 (5 جرام)',
        nameEn: '24K Gold Bar 5g',
        weightGrams: 5,
        sellPrice: Math.round(gram24Price * 5 + 320),
        buyPrice: Math.round((gram24Price - 25) * 5),
        type: 'bar',
      },
      {
        id: 'btc-bar-10g',
        nameAr: 'سبيكة ذهب عيار 24 (10 جرام)',
        nameEn: '24K Gold Bar 10g',
        weightGrams: 10,
        sellPrice: Math.round(gram24Price * 10 + 600),
        buyPrice: Math.round((gram24Price - 25) * 10),
        type: 'bar',
      },
      {
        id: 'btc-bar-20g',
        nameAr: 'سبيكة ذهب عيار 24 (20 جرام)',
        nameEn: '24K Gold Bar 20g',
        weightGrams: 20,
        sellPrice: Math.round(gram24Price * 20 + 950),
        buyPrice: Math.round((gram24Price - 25) * 20),
        type: 'bar',
      },
      {
        id: 'btc-bar-31g',
        nameAr: 'سبيكة أونصة ذهب عيار 24 (31.1 جرام)',
        nameEn: '24K Gold Ounce Bar 31.1g',
        weightGrams: 31.1,
        sellPrice: Math.round(gram24Price * 31.1035 + 1200),
        buyPrice: Math.round((gram24Price - 25) * 31.1035),
        type: 'bar',
      },
      {
        id: 'btc-bar-50g',
        nameAr: 'سبيكة ذهب عيار 24 (50 جرام)',
        nameEn: '24K Gold Bar 50g',
        weightGrams: 50,
        sellPrice: Math.round(gram24Price * 50 + 1800),
        buyPrice: Math.round((gram24Price - 25) * 50),
        type: 'bar',
      },
      {
        id: 'btc-bar-100g',
        nameAr: 'سبيكة ذهب عيار 24 (100 جرام)',
        nameEn: '24K Gold Bar 100g',
        weightGrams: 100,
        sellPrice: Math.round(gram24Price * 100 + 3200),
        buyPrice: Math.round((gram24Price - 25) * 100),
        type: 'bar',
      },
      {
        id: 'btc-bar-250g',
        nameAr: 'سبيكة ذهب عيار 24 (250 جرام)',
        nameEn: '24K Gold Bar 250g',
        weightGrams: 250,
        sellPrice: Math.round(gram24Price * 250 + 6200),
        buyPrice: Math.round((gram24Price - 25) * 250),
        type: 'bar',
      },
      {
        id: 'btc-bar-500g',
        nameAr: 'سبيكة ذهب عيار 24 (500 جرام)',
        nameEn: '24K Gold Bar 500g',
        weightGrams: 500,
        sellPrice: Math.round(gram24Price * 500 + 9500),
        buyPrice: Math.round((gram24Price - 25) * 500),
        type: 'bar',
      },
      {
        id: 'btc-bar-1000g',
        nameAr: 'سبيكة ذهب عيار 24 (1 كيلوجرام)',
        nameEn: '24K Gold Bar 1 Kilogram',
        weightGrams: 1000,
        sellPrice: Math.round(gram24Price * 1000 + 15000),
        buyPrice: Math.round((gram24Price - 25) * 1000),
        type: 'bar',
      },
    ];

    const goldCards: MarketAsset[] = [
      {
        id: 'gold-24k',
        symbol: 'عيار 24',
        nameAr: 'سعر جرام الذهب عيار 24',
        nameEn: 'Gold 24K (EGP/g)',
        category: 'metals',
        price: Math.round(gram24Price),
        change: Number((gram24Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-22k',
        symbol: 'عيار 22',
        nameAr: 'سعر جرام الذهب عيار 22',
        nameEn: 'Gold 22K (EGP/g)',
        category: 'metals',
        price: Math.round(gram22Price),
        change: Number((gram22Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-21k',
        symbol: 'عيار 21',
        nameAr: 'سعر جرام الذهب عيار 21',
        nameEn: 'Gold 21K (EGP/g)',
        category: 'metals',
        price: Math.round(gram21Price),
        change: Number((gram21Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-18k',
        symbol: 'عيار 18',
        nameAr: 'سعر جرام الذهب عيار 18',
        nameEn: 'Gold 18K (EGP/g)',
        category: 'metals',
        price: Math.round(gram18Price),
        change: Number((gram18Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-14k',
        symbol: 'عيار 14',
        nameAr: 'سعر جرام الذهب عيار 14',
        nameEn: 'Gold 14K (EGP/g)',
        category: 'metals',
        price: Math.round(gram14Price),
        change: Number((gram14Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-12k',
        symbol: 'عيار 12',
        nameAr: 'سعر جرام الذهب عيار 12',
        nameEn: 'Gold 12K (EGP/g)',
        category: 'metals',
        price: Math.round(gram12Price),
        change: Number((gram12Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-9k',
        symbol: 'عيار 9',
        nameAr: 'سعر جرام الذهب عيار 9',
        nameEn: 'Gold 9K (EGP/g)',
        category: 'metals',
        price: Math.round(gram9Price),
        change: Number((gram9Price * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م / جرام',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
      {
        id: 'gold-pound',
        symbol: 'الجنيه الذهب',
        nameAr: 'سعر الجنيه الذهب المصري',
        nameEn: 'Egyptian Gold Pound',
        category: 'metals',
        price: Math.round(goldPoundPrice),
        change: Number((goldPoundPrice * (combinedChangePercent / 100)).toFixed(1)),
        changePercent: combinedChangePercent,
        unit: 'ج.م',
        currency: 'EGP',
        isLive: true,
        dataStatus: 'live',
        lastTickEpochMs: nowEpoch,
        updatedAt: nowTime,
        lastUpdated: 'قبل ثوانٍ',
        providerName: 'السعر الاسترشادي المحسوب (XAU/USD × سعر الصرف)',
      },
    ];

    return { karats, packages, goldCards };
  }
}
