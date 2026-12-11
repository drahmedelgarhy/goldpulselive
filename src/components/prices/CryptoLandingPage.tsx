import React, { useState, useEffect } from 'react';
import {
  Coins,
  TrendingUp,
  TrendingDown,
  Search,
  Zap,
  ChevronLeft,
  RefreshCw,
  BarChart2,
  ShieldCheck,
  Layers,
  AlertTriangle,
} from 'lucide-react';
import { DetailedMarketAsset } from '../../data/marketsData';
import { marketDataService, CryptoDataResponse } from '../../services/marketDataService';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { normalizeCoin, fmtBig } from '../crypto/CryptocurrenciesHubPage';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface CryptoLandingPageProps {
  assets?: DetailedMarketAsset[];
  onSelectAsset: (assetId: string) => void;
  onNavigateHome?: () => void;
  onNavigateTab?: (tabId: string, slug?: string) => void;
}

// Complete rich crypto list definition
export const CRYPTO_ASSETS_FULL = [
  {
    id: 'btcusd',
    symbol: 'BTC',
    nameAr: 'بيتكوين',
    nameEn: 'Bitcoin',
    coingeckoId: 'bitcoin',
    logo: 'https://assets.coingecko.com/coins/images/1/large/bitcoin.png',
    price: 94850.00,
    changePercent: 2.32,
    marketCap: '$1.86T',
    volume: '$38.4B',
    tvSymbol: 'BINANCE:BTCUSDT',
    rank: 1,
    ath: '$108,900',
    atl: '$67.81',
    supply: '19.8M / 21M',
    desc: 'العملة الرقمية الأولى والأكبر في العالم ومخزن القيمة الرقمي الرائد.'
  },
  {
    id: 'ethusd',
    symbol: 'ETH',
    nameAr: 'إيثيريوم',
    nameEn: 'Ethereum',
    coingeckoId: 'ethereum',
    logo: 'https://assets.coingecko.com/coins/images/279/large/ethereum.png',
    price: 3420.50,
    changePercent: 3.39,
    marketCap: '$412B',
    volume: '$19.2B',
    tvSymbol: 'BINANCE:ETHUSDT',
    rank: 2,
    ath: '$4,878.26',
    atl: '$0.43',
    supply: '120.4M',
    desc: 'المنصة العالمية الأولى للعقود الذكية والتطبيقات اللامركزية (DeFi).'
  },
  {
    id: 'solusd',
    symbol: 'SOL',
    nameAr: 'سولانا',
    nameEn: 'Solana',
    coingeckoId: 'solana',
    logo: 'https://assets.coingecko.com/coins/images/4128/large/solana.png',
    price: 198.40,
    changePercent: 5.68,
    marketCap: '$93.5B',
    volume: '$8.4B',
    tvSymbol: 'BINANCE:SOLUSDT',
    rank: 3,
    ath: '$259.96',
    atl: '$0.50',
    supply: '471M',
    desc: 'شبكة بلوكشين فائقة السرعة من الطبقة الأولى ذات رسوم تداول شبه معدومة.'
  },
  {
    id: 'bnbusd',
    symbol: 'BNB',
    nameAr: 'بي إن بي',
    nameEn: 'BNB',
    coingeckoId: 'binancecoin',
    logo: 'https://assets.coingecko.com/coins/images/825/large/bnb-icon2_2x.png',
    price: 645.20,
    changePercent: 1.15,
    marketCap: '$94.1B',
    volume: '$1.8B',
    tvSymbol: 'BINANCE:BNBUSDT',
    rank: 4,
    ath: '$717.48',
    atl: '$0.039',
    supply: '145.8M',
    desc: 'العملة الرقمية المعتمدة لشبكة BNB Chain ومنصة بينانس العالمية.'
  },
  {
    id: 'xrpusd',
    symbol: 'XRP',
    nameAr: 'ريبل',
    nameEn: 'XRP',
    coingeckoId: 'ripple',
    logo: 'https://assets.coingecko.com/coins/images/44/large/xrp-symbol-white-128.png',
    price: 2.15,
    changePercent: 12.45,
    marketCap: '$122.8B',
    volume: '$14.2B',
    tvSymbol: 'BINANCE:XRPUSDT',
    rank: 5,
    ath: '$3.84',
    atl: '$0.0026',
    supply: '57.1B / 100B',
    desc: 'شبكة تسوية التحويلات المالية الدولية السريعة والمصرفية بين البنوك.'
  },
  {
    id: 'adausd',
    symbol: 'ADA',
    nameAr: 'كاردانو',
    nameEn: 'Cardano',
    coingeckoId: 'cardano',
    logo: 'https://assets.coingecko.com/coins/images/975/large/cardano.png',
    price: 0.88,
    changePercent: -1.20,
    marketCap: '$31.2B',
    volume: '$2.1B',
    tvSymbol: 'BINANCE:ADAUSDT',
    rank: 6,
    ath: '$3.09',
    atl: '$0.019',
    supply: '35.7B / 45B',
    desc: 'منصة بلوكشين مبنية على أبحاث علمية محكمة وبنية أمان رياضية صلبة.'
  },
  {
    id: 'dogeusd',
    symbol: 'DOGE',
    nameAr: 'دوجكوين',
    nameEn: 'Dogecoin',
    coingeckoId: 'dogecoin',
    logo: 'https://assets.coingecko.com/coins/images/5/large/dogecoin.png',
    price: 0.36,
    changePercent: 4.80,
    marketCap: '$52.8B',
    volume: '$5.6B',
    tvSymbol: 'BINANCE:DOGEUSDT',
    rank: 7,
    ath: '$0.731',
    atl: '$0.000086',
    supply: '146.8B',
    desc: 'عملة الميم الأولى والأشهر عالمياً المدعومة مجتمعياً ومن إيلون ماسك.'
  },
  {
    id: 'avaxusd',
    symbol: 'AVAX',
    nameAr: 'أفالانش',
    nameEn: 'Avalanche',
    coingeckoId: 'avalanche-2',
    logo: 'https://assets.coingecko.com/coins/images/12559/large/Avalanche_Circle_RedWhite_Trans.png',
    price: 38.50,
    changePercent: 6.12,
    marketCap: '$15.8B',
    volume: '$1.2B',
    tvSymbol: 'BINANCE:AVAXUSDT',
    rank: 8,
    ath: '$144.96',
    atl: '$2.80',
    supply: '410M / 720M',
    desc: 'منصة العقود الذكية عالية الأداء وسريعة الإنهاء للمؤسسات المالي.'
  },
  {
    id: 'linkusd',
    symbol: 'LINK',
    nameAr: 'شين لينك',
    nameEn: 'Chainlink',
    coingeckoId: 'chainlink',
    logo: 'https://assets.coingecko.com/coins/images/877/large/chainlink-new-logo.png',
    price: 18.20,
    changePercent: 2.85,
    marketCap: '$11.4B',
    volume: '$890M',
    tvSymbol: 'BINANCE:LINKUSDT',
    rank: 9,
    ath: '$52.70',
    atl: '$0.148',
    supply: '626M / 1B',
    desc: 'شبكة الأوراكل (Oracles) اللامركزية الأولى التي تربط البلوكشين بالبيانات الحقيقية.'
  },
  {
    id: 'dotusd',
    symbol: 'DOT',
    nameAr: 'بولكادوت',
    nameEn: 'Polkadot',
    coingeckoId: 'polkadot',
    logo: 'https://assets.coingecko.com/coins/images/12171/large/polkadot.png',
    price: 7.95,
    changePercent: -0.80,
    marketCap: '$11.2B',
    volume: '$420M',
    tvSymbol: 'BINANCE:DOTUSDT',
    rank: 10,
    ath: '$54.98',
    atl: '$2.70',
    supply: '1.4B',
    desc: 'بروتوكول شبكات البلوكشين المتعددة والمترابطة (Parachains).'
  },
  {
    id: 'tonusd',
    symbol: 'TON',
    nameAr: 'تون كوين',
    nameEn: 'Toncoin',
    coingeckoId: 'the-open-network',
    logo: 'https://assets.coingecko.com/coins/images/17980/large/ton_symbol.png',
    price: 6.20,
    changePercent: 3.10,
    marketCap: '$15.6B',
    volume: '$680M',
    tvSymbol: 'BINANCE:TONUSDT',
    rank: 11,
    ath: '$8.25',
    atl: '$0.51',
    supply: '2.5B',
    desc: 'شبكة البلوكشين اللامركزية المرتبطة بتطبيق التليجرام عالمياً.'
  },
  {
    id: 'suiusd',
    symbol: 'SUI',
    nameAr: 'سوي',
    nameEn: 'Sui',
    coingeckoId: 'sui',
    logo: 'https://assets.coingecko.com/coins/images/26375/large/sui-ocean-square.png',
    price: 3.45,
    changePercent: 8.90,
    marketCap: '$9.8B',
    volume: '$1.4B',
    tvSymbol: 'BINANCE:SUIUSDT',
    rank: 12,
    ath: '$3.92',
    atl: '$0.36',
    supply: '2.8B / 10B',
    desc: 'بلوكشين جديد للطبقة الأولى مبني بلغة Move للمؤشرات والتطبيقات فائقة السرعة.'
  }
];

export const CryptoLandingPage: React.FC<CryptoLandingPageProps> = ({
  onSelectAsset,
  onNavigateHome,
  onNavigateTab,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [searchTerm, setSearchTerm] = useState('');
  const [cryptoResponse, setCryptoResponse] = useState<CryptoDataResponse | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalUrl = `${base}${buildLocalizedPath('/cryptocurrencies', language)}`;
    updateHeadMetaData({
      title: isAr
        ? 'أسعار العملات الرقمية والمشفرة اليوم — تحديث مباشر'
        : 'Live Cryptocurrency Prices & Market Cap Today',
      description: isAr
        ? 'تابع أسعار البيتكوين، الإيثيريوم، سولانا والعملات الرقمية القيادية لحظياً بالدولار مع القيمة السوقية وحجم التداول 24 ساعة.'
        : 'Track live Bitcoin, Ethereum, Solana, and top cryptocurrency prices, 24h changes, and market capitalizations.',
      canonicalUrl,
      lang: language,
      keywords: [
        'أسعار العملات الرقمية اليوم',
        'سعر البيتكوين اليوم',
        'سعر الإيثيريوم',
        'العملات المشفرة مباشر',
        'live crypto prices',
        'Bitcoin price USD',
      ],
      schemas: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', language)}` },
            { '@type': 'ListItem', position: 2, name: isAr ? 'العملات الرقمية' : 'Cryptocurrencies', item: canonicalUrl },
          ],
        },
      ],
    });
  }, [language, isAr]);

  const fetchCrypto = async (force = false) => {
    setIsUpdating(true);
    try {
      const data = await marketDataService.getCryptoData(force);
      setCryptoResponse(data);
    } catch (e) {
      console.warn('Crypto service error:', e);
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    fetchCrypto();

    const unsubscribe = marketDataService.subscribe((category, data) => {
      if (category === 'crypto') {
        setCryptoResponse(data);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const { getLiveAssets } = useMarketData();

  const [apiCoins, setApiCoins] = useState<any[] | null>(null);
  useEffect(() => {
    let alive = true;
    fetch('/api/markets/cryptocurrencies?limit=24&sort=market_cap')
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        const list: any[] = Array.isArray(d) ? d : d.items || d.coins || d.data || [];
        if (!alive || !list.length) return;
        setApiCoins(
          list.map((c: any, i: number) => {
            const n = normalizeCoin(c, i);
            const fallback = CRYPTO_ASSETS_FULL.find((f) => f.coingeckoId === n.slug || f.symbol === n.symbol);
            return {
              id: n.slug,
              slug: n.slug,
              symbol: n.symbol,
              nameAr: c.nameAr || fallback?.nameAr || n.name,
              nameEn: n.name,
              coingeckoId: n.slug,
              logo: n.logo || fallback?.logo,
              price: n.price,
              changePercent: n.change24h,
              marketCap: fmtBig(n.marketCap),
              volume: fmtBig(n.volume24h),
              rank: n.rank,
              desc: c.description || c.desc || fallback?.desc || '',
            };
          })
        );
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const openCoin = (slug: string) => {
    const path = buildLocalizedPath(`/cryptocurrencies/${slug}`, language);
    window.history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate'));
  };

  const rawCryptoItems = apiCoins && apiCoins.length > 0
    ? apiCoins
    : cryptoResponse?.items && cryptoResponse.items.length > 0 ? cryptoResponse.items : CRYPTO_ASSETS_FULL;
  const cryptoItems = getLiveAssets(rawCryptoItems);

  const filteredCryptos = cryptoItems.filter((c: any) => {
    const term = searchTerm.toLowerCase().trim();
    return !term || c.nameAr?.includes(term) || c.nameEn?.toLowerCase().includes(term) || c.symbol?.toLowerCase().includes(term);
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs text-[#8A8F99] font-medium pt-2">
        <button onClick={() => onNavigateTab ? onNavigateTab('prices') : onNavigateHome?.()} className="hover:text-white transition cursor-pointer">
          {isAr ? 'الرئيسية' : 'Home'}
        </button>
        <span>/</span>
        <span className="text-white font-bold">{isAr ? 'العملات المشفرة' : 'Cryptocurrencies'}</span>
      </nav>

      {/* Offline Fallback Banner if Active */}
      {cryptoResponse?.isFallback && (
        <div className="bg-[#111115] border border-[#C9A24B]/30 p-4 rounded-2xl flex items-center justify-between text-[#D4D7DE] text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
            <span className="font-bold">يتم عرض آخر تحديث متاح للأسعار الرقمية. الخادم يستمر بالتحديث التلقائي المباشر.</span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/30 font-mono text-[10px] font-bold">
            Provider: {cryptoResponse.activeProvider}
          </span>
        </div>
      )}

      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <Coins className="w-4 h-4 text-[#D4D7DE]" />
              <span>العملات المشفرة والرقمية المباشرة (Market Data Service)</span>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[#D4D7DE] bg-[#111115] px-3 py-1.5 rounded-full border border-[#C9A24B]/35">
              <span className="w-2 h-2 rounded-full bg-[#C9A24B] animate-pulse" />
              <span>{cryptoResponse ? new Date(cryptoResponse.lastUpdated).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US') : '—'}</span>
              <button onClick={() => fetchCrypto(true)} className="hover:rotate-180 transition-transform p-0.5 cursor-pointer" title="تحديث حقيقي الآن">
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            أسعار العملات المشفرة المباشرة والتحليلات الرقمية
          </h1>

          <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed max-w-3xl">
            متابعة دقيقة ومباشرة لأسعار البيتكوين، الإيثيريوم، سولانا، والعملات الرقمية القيادية بأسعار حية حقيقية. اختر أي عملة للانتقال إلى صفحة الهبوط المستقلة والتحليل الفني الشامل الخاص بها.
          </p>

          {/* Search Bar */}
          <div className="relative max-w-md pt-2">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8F99]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث عن عملة مشفرة (رمز، اسم بالعربي أو الإنجليزي)..."
              className="w-full pl-4 pr-11 py-3 bg-[#111115] border border-white/15 rounded-2xl text-xs sm:text-sm text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/60 transition shadow-inner"
            />
          </div>
        </div>
      </div>

      <InContentNativeAd
        slotKey="page:crypto-landing:slot-1"
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={8}
      />

      {/* Grid of Crypto Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {filteredCryptos.map((coin: any) => {
          const livePrice = coin.price;
          const liveChange = coin.changePercent || 0;
          const isPositive = liveChange >= 0;
          const coinSlug = coin.slug || coin.coingeckoId || coin.id;

          return (
            <div
              key={coin.id}
              className="group relative bg-[#0B0B0F] rounded-3xl p-5 border border-white/10 hover:border-[#C9A24B]/50 transition-all duration-300 hover:shadow-xl flex flex-col justify-between overflow-hidden"
            >
              {/* Card Top Header */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={coin.logo}
                      alt={coin.nameAr}
                      className="w-10 h-10 rounded-full object-contain bg-[#111115] p-1 border border-white/10 shrink-0"
                      onError={(e) => {
                        (e.target as HTMLElement).style.display = 'none';
                      }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm text-white transition">
                          {coin.nameAr}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#111115] text-[#D4D7DE] border border-white/10">
                          {coin.symbol}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#8A8F99] font-sans">
                        {coin.nameEn}
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30">
                    #{coin.rank}
                  </span>
                </div>

                {/* Price Display */}
                <div className="mb-4 bg-[#111115] p-3 rounded-2xl border border-white/10">
                  <div className="text-xs text-[#8A8F99] mb-1">السعر المباشر الحقيقي</div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-black font-mono text-white">
                      ${livePrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold font-mono border ${
                        isPositive
                          ? 'bg-[#17171D] text-[#D4D7DE] border-[#C9A24B]/35'
                          : 'bg-[#0B0B0F] text-[#8A8F99] border-white/15'
                      }`}
                    >
                      {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {isPositive ? '+' : ''}{liveChange.toFixed(2)}%
                    </span>
                  </div>
                </div>

                {/* Key Metrics */}
                <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                  <div className="bg-[#111115] p-2 rounded-xl border border-white/10">
                    <span className="text-[10px] text-[#8A8F99] block">القيمة السوقية</span>
                    <span className="font-bold font-mono text-[#D4D7DE]">{coin.marketCap}</span>
                  </div>
                  <div className="bg-[#111115] p-2 rounded-xl border border-white/10">
                    <span className="text-[10px] text-[#8A8F99] block">حجم التداول 24h</span>
                    <span className="font-bold font-mono text-[#D4D7DE]">{coin.volume}</span>
                  </div>
                </div>

                <p className="text-[11px] text-[#8A8F99] leading-relaxed line-clamp-2 mb-4">
                  {coin.desc}
                </p>
              </div>

              {/* Action Button */}
              <button
                onClick={() => (coinSlug ? openCoin(coinSlug) : onSelectAsset(coin.symbol || coin.id))}
                className="w-full py-2.5 px-4 rounded-xl bg-[#111115] hover:bg-[#C9A24B] text-white hover:text-[#050506] border border-white/10 hover:border-[#C9A24B] text-xs font-bold transition duration-200 flex items-center justify-center gap-2 group-hover:shadow-md cursor-pointer"
              >
                <span>عرض التفاصيل والتحليل</span>
                <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
              </button>
            </div>
          );
        })}
      </div>

      <InContentNativeAd
        slotKey="page:crypto-landing:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* General Crypto Educational & Guide Section */}
      <div className="bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">
              دليل الاستثمار والتداول في العملات الرقمية
            </h2>
            <p className="text-xs text-[#8A8F99]">
              أساسيات الأمان والتحليل قبل الاستثمار في سوق الأصول المشفرة
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
              <span>بيانات أسعار استرشادية فقط</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              تُعرض أسعار الأصول الرقمية لأغراض المتابعة المعلوماتية والتحليل السوقي اللحظي فقط ولا يقدم التطبيق خدمات تداول أو حفظ أصول.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />
              <span>إدارة المخاطر والتقلبات</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              تتميز سوق الرقميات بالتقلبات السعرية العالية. لا تستثمر سوى ما يمكنك تحمّل خسارته وتجنب الرافعة المالية المفرطة.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#D4D7DE]" />
              <span>متابعة التحديثات اللحظية</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              نوفر لك عبر منصة نبض الذهب مباشر تحديثات حية للأسعار الرسمية المباشرة مدعومة بالرسوم البيانية التفاعلية من TradingView.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
