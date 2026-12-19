import type { CountryGoldSnapshot, EgyptLocalSnapshot, KaratKey } from './types';

export interface DerivedKaratRow {
  key: '24' | '22' | '21' | '18' | '14' | 'pound';
  labelAr: string;
  labelEn: string;
  sell: number;
  buy: number | null;
  featured?: boolean;
}

export function deriveDisplayKarats(params: {
  countrySlug: string;
  egypt: EgyptLocalSnapshot | null;
  egyptMode: 'sagha' | 'official';
  countryGold: CountryGoldSnapshot | null;
  favoriteKarat: KaratKey;
}): DerivedKaratRow[] {
  const { countrySlug, egypt, egyptMode, countryGold, favoriteKarat } = params;
  const isEgypt = countrySlug === 'egypt';

  if (isEgypt && egypt) {
    if (egyptMode === 'sagha') {
      return [
        { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: egypt.karats.k24.sell, buy: egypt.karats.k24.buy },
        { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: egypt.karats.k21.sell, buy: egypt.karats.k21.buy, featured: true },
        { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: egypt.karats.k22.sell, buy: egypt.karats.k22.buy },
        { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: egypt.karats.k18.sell, buy: egypt.karats.k18.buy },
        { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: egypt.karats.k14.sell, buy: egypt.karats.k14.buy },
        { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: egypt.karats.goldPound.sell, buy: egypt.karats.goldPound.buy },
      ];
    }
    return [
      { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: egypt.globalReference.k24, buy: null },
      { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: egypt.globalReference.k21, buy: null, featured: true },
      { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: egypt.globalReference.k22, buy: null },
      { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: egypt.globalReference.k18, buy: null },
      { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: egypt.globalReference.k14, buy: null },
      { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: egypt.globalReference.goldPound, buy: null },
    ];
  }

  if (countryGold?.prices) {
    return [
      { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: countryGold.prices.k24, buy: null, featured: favoriteKarat === '24' },
      { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: countryGold.prices.k21, buy: null, featured: favoriteKarat === '21' },
      { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: countryGold.prices.k22, buy: null, featured: favoriteKarat === '22' },
      { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: countryGold.prices.k18, buy: null, featured: favoriteKarat === '18' },
      { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: countryGold.prices.k14, buy: null, featured: favoriteKarat === '14' },
      { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: countryGold.prices.pound, buy: null },
    ];
  }

  return [];
}

export function extractKaratSellPrice(params: {
  countrySlug: string;
  targetKey: string;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
}): number | null {
  const rows = deriveDisplayKarats({
    countrySlug: params.countrySlug,
    egypt: params.egypt,
    egyptMode: 'sagha',
    countryGold: params.countryGold,
    favoriteKarat: '21',
  });
  const hit = rows.find((r) => r.key === params.targetKey);
  if (!hit || !Number.isFinite(hit.sell) || hit.sell <= 0) return null;
  return hit.sell;
}
