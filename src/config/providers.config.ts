// Data Provider Configuration File
export interface ProviderConfig {
  id: string;
  name: string;
  type: 'primary' | 'secondary' | 'emergency';
  endpoint?: string;
  enabled: boolean;
  timeoutMs: number;
}

export interface ChannelConfig {
  channelName: string;
  refreshIntervalMs: number;
  cacheTtlMs: number;
  maxRetryAttempts: number;
  retryDelayMs: number;
  providers: ProviderConfig[];
}

export const PROVIDER_CONFIG: Record<string, ChannelConfig> = {
  marketData: {
    channelName: 'أسعار الأسواق العالمية والمعادن (Spot Gold & Forex)',
    refreshIntervalMs: 5000,
    cacheTtlMs: 15000,
    maxRetryAttempts: 3,
    retryDelayMs: 1000,
    providers: [
      { id: 'goldapi', name: 'GoldAPI.io Live', type: 'primary', enabled: true, timeoutMs: 3000 },
      { id: 'metalsdev', name: 'MetalsDev Stream', type: 'secondary', enabled: true, timeoutMs: 4000 },
      { id: 'local_engine', name: 'GoldPulse Realtime Engine', type: 'emergency', enabled: true, timeoutMs: 1000 },
    ],
  },
  egyptGold: {
    channelName: 'أسعار الذهب والمصاغ بمصر (الصاغة المصرية)',
    refreshIntervalMs: 10000,
    cacheTtlMs: 30000,
    maxRetryAttempts: 3,
    retryDelayMs: 1000,
    providers: [
      { id: 'egypt_sagha_feed', name: 'تغذية الصاغة المباشرة', type: 'primary', enabled: true, timeoutMs: 3000 },
      { id: 'egypt_market_mirror', name: 'خادم الصاغة الاحتياطي', type: 'secondary', enabled: true, timeoutMs: 4000 },
      { id: 'egypt_calc_engine', name: 'المحرك الآلي لتسعير الذهب المصري', type: 'emergency', enabled: true, timeoutMs: 1000 },
    ],
  },
  news: {
    channelName: 'الأخبار والتقارير الاقتصادية المباشرة',
    refreshIntervalMs: 30000,
    cacheTtlMs: 60000,
    maxRetryAttempts: 2,
    retryDelayMs: 1500,
    providers: [
      { id: 'financial_news_wire', name: 'أسلاك الأخبار المالية العالمية', type: 'primary', enabled: true, timeoutMs: 4000 },
      { id: 'rss_aggregator', name: 'مجمع الأخبار الاحتياطي', type: 'secondary', enabled: true, timeoutMs: 5000 },
      { id: 'local_news_store', name: 'مستودع الأخبار المحلي', type: 'emergency', enabled: true, timeoutMs: 1000 },
    ],
  },
  economicCalendar: {
    channelName: 'الأجندة الاقتصادية والقرارات للنوادي المركزية',
    refreshIntervalMs: 60000,
    cacheTtlMs: 120000,
    maxRetryAttempts: 2,
    retryDelayMs: 2000,
    providers: [
      { id: 'econ_calendar_api', name: 'المفكرة الاقتصادية المباشرة', type: 'primary', enabled: true, timeoutMs: 4000 },
      { id: 'econ_calendar_mirror', name: 'المرآة الاحتياطية للمفكرة', type: 'secondary', enabled: true, timeoutMs: 5000 },
      { id: 'local_calendar_store', name: 'المفكرة المحلية للطوارئ', type: 'emergency', enabled: true, timeoutMs: 1000 },
    ],
  },
};
