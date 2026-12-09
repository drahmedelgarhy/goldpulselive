import { EgyptGoldPrice } from '../types';

export class EgyptGoldService {
  public calculatePrices(xauUsd: number, usdEgp: number): EgyptGoldPrice[] {
    // 1 Ounce = 31.1034768 grams of 24k gold
    const gram24kUsd = xauUsd / 31.1034768;
    // Local Egyptian market premium / tariff multiplier (~2.8% local tariff/supply adjustment)
    const localFactor = 1.028;
    
    const price24kBuy = Math.round(gram24kUsd * usdEgp * localFactor);
    const price24kSell = Math.round(price24kBuy * 0.992); // ~0.8% buy/sell spread

    const price22kBuy = Math.round(price24kBuy * (22 / 24));
    const price22kSell = Math.round(price24kSell * (22 / 24));

    const price21kBuy = Math.round(price24kBuy * (21 / 24));
    const price21kSell = Math.round(price24kSell * (21 / 24));

    const price18kBuy = Math.round(price24kBuy * (18 / 24));
    const price18kSell = Math.round(price24kSell * (18 / 24));

    const price14kBuy = Math.round(price24kBuy * (14 / 24));
    const price14kSell = Math.round(price24kSell * (14 / 24));

    const price12kBuy = Math.round(price24kBuy * (12 / 24));
    const price12kSell = Math.round(price24kSell * (12 / 24));

    const price9kBuy = Math.round(price24kBuy * (9 / 24));
    const price9kSell = Math.round(price24kSell * (9 / 24));

    const poundBuy = price21kBuy * 8;
    const poundSell = price21kSell * 8;

    const ounceEgpBuy = Math.round(xauUsd * usdEgp * localFactor);
    const ounceEgpSell = Math.round(ounceEgpBuy * 0.995);

    return [
      {
        karat: '24',
        nameAr: 'عيار 24 (الأعلى نقاءً)',
        buyPrice: price24kBuy,
        sellPrice: price24kSell,
        change: +25,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '22',
        nameAr: 'عيار 22',
        buyPrice: price22kBuy,
        sellPrice: price22kSell,
        change: +22,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '21',
        nameAr: 'عيار 21 (الأكثر مبيعاً في مصر)',
        buyPrice: price21kBuy,
        sellPrice: price21kSell,
        change: +20,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '18',
        nameAr: 'عيار 18 (المشغولات الحديثة)',
        buyPrice: price18kBuy,
        sellPrice: price18kSell,
        change: +15,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '14',
        nameAr: 'عيار 14 (الاقتصادي)',
        buyPrice: price14kBuy,
        sellPrice: price14kSell,
        change: +10,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '12',
        nameAr: 'عيار 12',
        buyPrice: price12kBuy,
        sellPrice: price12kSell,
        change: +8,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: '9',
        nameAr: 'عيار 9',
        buyPrice: price9kBuy,
        sellPrice: price9kSell,
        change: +6,
        unit: 'ج.م / جرام',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: 'pound',
        nameAr: 'الجنيه الذهب (8 جرام عيار 21)',
        buyPrice: poundBuy,
        sellPrice: poundSell,
        change: +160,
        unit: 'ج.م / جنيه ذهب',
        lastUpdated: 'تحديث مباشر',
      },
      {
        karat: 'ounce',
        nameAr: 'أونصة الذهب بالسوق المصري',
        buyPrice: ounceEgpBuy,
        sellPrice: ounceEgpSell,
        change: +850,
        unit: 'ج.م / أونصة',
        lastUpdated: 'تحديث مباشر',
      },
    ];
  }
}

export const egyptGoldService = new EgyptGoldService();
