export type IosLang = 'ar' | 'en';
export type IosTheme = 'light' | 'dark';
export type IosTab = 'prices' | 'calculators' | 'portfolio' | 'alerts' | 'settings';
export type KaratKey = '24' | '22' | '21' | '18' | '14';

export interface IosCountry {
  slug: string;
  iso2: string;
  nameAr: string;
  nameEn: string;
  flag: string;
  currencyCode: string;
  symbolAr: string;
  symbolEn: string;
  defaultKarat: KaratKey;
  decimals: number;
  defaultFx: number;
}

export interface MetalsSnapshot {
  goldOunceUsd: number;
  silverOunceUsd: number;
  platinumOunceUsd?: number;
  currencies?: Record<string, number>;
  lastUpdated: string;
  activeProvider?: string;
}

export interface EgyptLocalSnapshot {
  success: boolean;
  mode: string;
  karats: {
    k24: { sell: number; buy: number; spread?: number };
    k22: { sell: number; buy: number; spread?: number };
    k21: { sell: number; buy: number; spread?: number };
    k18: { sell: number; buy: number; spread?: number };
    k14: { sell: number; buy: number; spread?: number };
    goldPound: { sell: number; buy: number; spread?: number };
  };
  globalReference: {
    xauUsd: number;
    bankUsdEgp: number;
    k24: number;
    k22: number;
    k21: number;
    k18: number;
    k14: number;
    goldPound: number;
    updatedAt: string;
  };
  gap: {
    isVerifiedLocal: boolean;
    gap24Egp: number;
    gap21Egp: number;
    gapPercent: number;
    saghaUsdEgp: number;
    saghaDollarDeltaEgp: number;
  };
  providerUpdatedAt: string;
}

export interface CountryGoldSnapshot {
  ok: boolean;
  country: {
    slug: string;
    nameAr: string;
    nameEn: string;
    currencyCode: string;
    symbolNative: string;
  };
  currency: string;
  fxRate: number;
  spotUsdPerOunce: number;
  prices: {
    k24: number;
    k22: number;
    k21: number;
    k18: number;
    k14: number;
    pound: number;
    ounce: number;
  };
  updatedAt: string;
}

export interface HistoryPoint {
  time: string;
  price: number;
}

export interface LocalPortfolioItem {
  id: string;
  label: string;
  karat: KaratKey;
  grams: number;
  buyPricePerGram: number;
  countrySlug: string;
  currency: string;
  purchasedAt: string;
}

export interface ServerPriceAlert {
  id: string;
  country: string;
  targetType: 'karat' | 'asset';
  targetKey: string; // '24' | '22' | '21' | '18' | '14' | 'pound' | 'XAU/USD' | 'XAG/USD' | 'BTC/USD'
  condition: 'above' | 'below' | 'pct_change' | 'daily_summary';
  targetValue: number;
  pctThreshold?: number;
  baselinePrice?: number;
  summaryHour?: number;
  repeatMode: 'once' | 'daily';
  cooldownMin: number;
  active: boolean;
  lastTriggeredAt?: string | null;
  createdAt: string;
}

export interface IosAuthUser {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  providerIds: string[];
}
