import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  IosLang,
  IosTheme,
  KaratKey,
  LocalPortfolioItem,
  MetalsSnapshot,
} from './types';

const KEYS = {
  lang: 'gp_ios_lang',
  theme: 'gp_ios_theme_v2',
  country: 'gp_ios_country',
  karat: 'gp_ios_karat',
  onboarded: 'gp_ios_onboarded',
  deviceId: 'gp_ios_push_device_id',
  portfolio: 'gp_ios_local_portfolio_v1',
  cacheMetals: 'gp_ios_cache_metals',
  cacheEgypt: 'gp_ios_cache_egypt',
  cacheCountryPrefix: 'gp_ios_cache_country_',
  faceIdEnabled: 'gp_ios_faceid_enabled',
};

function readStr(key: string, fallback = ''): string {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStr(key: string, val: string): void {
  try {
    localStorage.setItem(key, val);
  } catch {
    // ignore quota errors
  }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, val: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore
  }
}

export const iosStore = {
  getLang: (): IosLang => (readStr(KEYS.lang, 'ar') === 'en' ? 'en' : 'ar'),
  setLang: (v: IosLang) => writeStr(KEYS.lang, v),

  getTheme: (): IosTheme => (readStr(KEYS.theme, 'dark') === 'light' ? 'light' : 'dark'),
  setTheme: (v: IosTheme) => writeStr(KEYS.theme, v),

  getCountry: (): string => readStr(KEYS.country, 'egypt') || 'egypt',
  setCountry: (v: string) => writeStr(KEYS.country, v),

  getKarat: (): KaratKey => {
    const k = readStr(KEYS.karat, '21');
    return k === '24' || k === '22' || k === '21' || k === '18' || k === '14' ? k : '21';
  },
  setKarat: (v: KaratKey) => writeStr(KEYS.karat, v),

  isOnboarded: (): boolean => readStr(KEYS.onboarded, '0') === '1',
  setOnboarded: () => writeStr(KEYS.onboarded, '1'),

  getDeviceId: (): string | null => readStr(KEYS.deviceId) || null,
  setDeviceId: (v: string) => writeStr(KEYS.deviceId, v),

  isFaceIdEnabled: (): boolean => readStr(KEYS.faceIdEnabled, '1') === '1',
  setFaceIdEnabled: (v: boolean) => writeStr(KEYS.faceIdEnabled, v ? '1' : '0'),

  getPortfolio: (): LocalPortfolioItem[] => readJson<LocalPortfolioItem[]>(KEYS.portfolio, []),
  setPortfolio: (items: LocalPortfolioItem[]) => writeJson(KEYS.portfolio, items),

  getCachedMetals: (): MetalsSnapshot | null => readJson<MetalsSnapshot | null>(KEYS.cacheMetals, null),
  setCachedMetals: (m: MetalsSnapshot) => writeJson(KEYS.cacheMetals, m),

  getCachedEgypt: (): EgyptLocalSnapshot | null => readJson<EgyptLocalSnapshot | null>(KEYS.cacheEgypt, null),
  setCachedEgypt: (e: EgyptLocalSnapshot) => writeJson(KEYS.cacheEgypt, e),

  getCachedCountry: (slug: string): CountryGoldSnapshot | null =>
    readJson<CountryGoldSnapshot | null>(`${KEYS.cacheCountryPrefix}${slug}`, null),
  setCachedCountry: (slug: string, c: CountryGoldSnapshot) =>
    writeJson(`${KEYS.cacheCountryPrefix}${slug}`, c),
};
