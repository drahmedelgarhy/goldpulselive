// Enterprise Market Data Providers Configuration
// Single source of truth for all data provider specifications, keys, priority chains, rate limits, and timeouts.

export interface MarketProviderSpec {
  id: string;
  name: string;
  category: 'metals' | 'crypto' | 'stocks';
  role: 'primary' | 'secondary' | 'emergency';
  baseUrl: string;
  apiKeyEnvName?: string;
  timeoutMs: number;
  rateLimitPerMin: number;
  retryCount: number;
  priority: number;
  enabled: boolean;
  notes?: string;
}

export interface CategoryProviderChain {
  category: 'metals' | 'crypto' | 'stocks';
  titleAr: string;
  cacheTtlSeconds: number;
  autoRefreshIntervalMs: number;
  providers: MarketProviderSpec[];
}

export const MARKET_PROVIDERS_CONFIG: Record<'metals' | 'crypto' | 'stocks', CategoryProviderChain> = {
  metals: {
    category: 'metals',
    titleAr: 'الذهب والمعادن الثمينة (Spot Gold & Silver)',
    cacheTtlSeconds: 15,
    autoRefreshIntervalMs: 15000,
    providers: [
      {
        id: 'goldapi',
        name: 'GoldAPI.io Live',
        category: 'metals',
        role: 'primary',
        baseUrl: 'https://www.goldapi.io/api',
        apiKeyEnvName: 'GOLDAPI_KEY',
        timeoutMs: 3000,
        rateLimitPerMin: 60,
        retryCount: 2,
        priority: 1,
        enabled: true,
        notes: 'أسعار الذهب والفضة الفورية من البورصات العالمية',
      },
      {
        id: 'metalsdev',
        name: 'Metals.dev Stream',
        category: 'metals',
        role: 'secondary',
        baseUrl: 'https://api.metals.dev/v1',
        apiKeyEnvName: 'METALSDEV_KEY',
        timeoutMs: 4000,
        rateLimitPerMin: 100,
        retryCount: 2,
        priority: 2,
        enabled: true,
        notes: 'مزود احتياطي للمعادن مع تغطية العملات الأجنبية',
      },
      {
        id: 'open_er_metals',
        name: 'Global Currency & Metal Exchange',
        category: 'metals',
        role: 'emergency',
        baseUrl: 'https://open.er-api.com/v6/latest/USD',
        timeoutMs: 5000,
        rateLimitPerMin: 300,
        retryCount: 3,
        priority: 3,
        enabled: true,
        notes: 'مزود الطوارئ المفتوح للعملات والمعادن',
      },
    ],
  },
  crypto: {
    category: 'crypto',
    titleAr: 'العملات المشفرة والأصول الرقمية',
    cacheTtlSeconds: 10,
    autoRefreshIntervalMs: 10000,
    providers: [
      {
        id: 'coingecko_pro',
        name: 'CoinGecko Enterprise/Public',
        category: 'crypto',
        role: 'primary',
        baseUrl: 'https://api.coingecko.com/api/v3',
        apiKeyEnvName: 'COINGECKO_API_KEY',
        timeoutMs: 4000,
        rateLimitPerMin: 30,
        retryCount: 2,
        priority: 1,
        enabled: true,
        notes: 'بيانات شاملا للعملات الرقمية والقيم السوقية والاحصائيات',
      },
      {
        id: 'binance_rest',
        name: 'Binance Global API + WS Stream',
        category: 'crypto',
        role: 'secondary',
        baseUrl: 'https://api.binance.com/api/v3',
        timeoutMs: 3000,
        rateLimitPerMin: 1200,
        retryCount: 2,
        priority: 2,
        enabled: true,
        notes: 'أسعار التداول المباشرة وأحجام التداول 24h من أكبر منصة عالمية',
      },
      {
        id: 'coinmarketcap_api',
        name: 'CoinMarketCap / CryptoCompare API',
        category: 'crypto',
        role: 'emergency',
        baseUrl: 'https://min-api.cryptocompare.com/data',
        apiKeyEnvName: 'COINMARKETCAP_API_KEY',
        timeoutMs: 5000,
        rateLimitPerMin: 100,
        retryCount: 3,
        priority: 3,
        enabled: true,
        notes: 'مزود الطوارئ للعملات المشفرة',
      },
    ],
  },
  stocks: {
    category: 'stocks',
    titleAr: 'الأسهم العالمية والشركات المدرجة',
    cacheTtlSeconds: 30,
    autoRefreshIntervalMs: 20000,
    providers: [
      {
        id: 'twelvedata',
        name: 'Twelve Data Enterprise',
        category: 'stocks',
        role: 'primary',
        baseUrl: 'https://api.twelvedata.com',
        apiKeyEnvName: 'TWELVEDATA_API_KEY',
        timeoutMs: 4000,
        rateLimitPerMin: 500,
        retryCount: 2,
        priority: 1,
        enabled: true,
        notes: 'أسعار الأسهم ومؤشرات البورصات الأمريكية والعالمية',
      },
      {
        id: 'finnhub',
        name: 'Finnhub Stock API',
        category: 'stocks',
        role: 'secondary',
        baseUrl: 'https://finnhub.io/api/v1',
        apiKeyEnvName: 'FINNHUB_API_KEY',
        timeoutMs: 4000,
        rateLimitPerMin: 60,
        retryCount: 2,
        priority: 2,
        enabled: true,
        notes: 'بيانات الأسهم والبيانات المالية ومكررات الربحية',
      },
      {
        id: 'yahoo_proxy',
        name: 'Yahoo Finance Global Proxy',
        category: 'stocks',
        role: 'emergency',
        baseUrl: 'https://query1.finance.yahoo.com/v7/finance/quote',
        timeoutMs: 6000,
        rateLimitPerMin: 200,
        retryCount: 3,
        priority: 3,
        enabled: true,
        notes: 'مزود الطوارئ لأسهم الشركات العالمية',
      },
    ],
  },
};
