import React from 'react';
import {
  Globe,
  Coins,
  BarChart2,
  Cpu,
  Calculator,
  TrendingUp,
  Bitcoin,
  Activity,
  ChevronLeft,
  ChevronRight,
  Smartphone,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { ga4Service } from '../../services/ga4Service';

interface HomepageForexAndHubsSectionProps {
  onNavigatePath: (path: string) => void;
  onOpenAssetDetails?: (symbol: string) => void;
}

const HOMEPAGE_FOREX_SPECS = [
  { symbol: 'USD/EGP', slug: 'usd-egp', nameAr: 'الدولار / الجنيه المصري', nameEn: 'US Dollar / Egyptian Pound', decimals: 2, fallbackFxCode: 'EGP', fallback: 49.5 },
  { symbol: 'EUR/USD', slug: 'eur-usd', nameAr: 'اليورو / الدولار الأمريكي', nameEn: 'Euro / US Dollar', decimals: 4, fallbackFxCode: 'EUR_INV', fallback: 1.0845 },
  { symbol: 'GBP/USD', slug: 'gbp-usd', nameAr: 'الإسترليني / الدولار', nameEn: 'British Pound / US Dollar', decimals: 4, fallbackFxCode: 'GBP_INV', fallback: 1.296 },
  { symbol: 'USD/SAR', slug: 'usd-sar', nameAr: 'الدولار / الريال السعودي', nameEn: 'US Dollar / Saudi Riyal', decimals: 4, fallbackFxCode: 'SAR', fallback: 3.75 },
  { symbol: 'USD/AED', slug: 'usd-aed', nameAr: 'الدولار / الدرهم الإماراتي', nameEn: 'US Dollar / UAE Dirham', decimals: 4, fallbackFxCode: 'AED', fallback: 3.6725 },
  { symbol: 'USD/KWD', slug: 'usd-kwd', nameAr: 'الدولار / الدينار الكويتي', nameEn: 'US Dollar / Kuwaiti Dinar', decimals: 4, fallbackFxCode: 'KWD', fallback: 0.307 },
  { symbol: 'USD/JPY', slug: 'usd-jpy', nameAr: 'الدولار / الين الياباني', nameEn: 'US Dollar / Japanese Yen', decimals: 2, fallbackFxCode: 'JPY', fallback: 154.2 },
  { symbol: 'USD/CHF', slug: 'usd-chf', nameAr: 'الدولار / الفرنك السويسري', nameEn: 'US Dollar / Swiss Franc', decimals: 4, fallbackFxCode: 'CHF', fallback: 0.885 },
];

export const HomepageForexAndHubsSection: React.FC<HomepageForexAndHubsSectionProps> = ({
  onNavigatePath,
}) => {
  const { assets, getExchangeRate, isLive } = useMarketData();
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const navigate = (path: string, sourceSurface: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    ga4Service.trackInternalNavigation(path, sourceSurface);
    onNavigatePath(path);
  };

  const platformHubs = [
    {
      path: '/gold-prices/egypt',
      icon: Coins,
      titleAr: 'أسعار الذهب اليوم في مصر',
      titleEn: 'Live Gold Prices',
      subAr: 'عيار 24 و21 و18 والجنيه الذهب في 64 دولة',
      subEn: 'Egypt & 64 countries live karats',
    },
    {
      path: '/gold-index',
      icon: Activity,
      titleAr: 'مؤشر الذهب',
      titleEn: 'Gold Index',
      subAr: 'مؤشر الذهب العالمي ومؤشر الذهب في مصر',
      subEn: 'Global XAU & Egypt Gold Index',
    },
    {
      path: '/silver-prices',
      icon: Coins,
      titleAr: 'أسعار الفضة',
      titleEn: 'Silver Prices',
      subAr: 'عيار 999 و925 الاسترليني والأونصة',
      subEn: '999, 925 sterling & spot silver',
    },
    {
      path: '/forex',
      icon: Globe,
      titleAr: 'أسعار الفوركس والعملات',
      titleEn: 'Forex & Currencies',
      subAr: 'أزواج العملات الرئيسية والعربية لحظيًا',
      subEn: 'Live major & Arab currency pairs',
    },
    {
      path: '/cryptocurrencies',
      icon: Bitcoin,
      titleAr: 'العملات الرقمية',
      titleEn: 'Cryptocurrencies',
      subAr: 'سعر البيتكوين والإيثيريوم وسوق الكريبتو',
      subEn: 'Bitcoin, Ethereum & live market cap',
    },
    {
      path: '/prices/gold-spot',
      icon: BarChart2,
      titleAr: 'الرسوم البيانية',
      titleEn: 'Live Market Charts',
      subAr: 'الشارت التفاعلي للأوقية والعملات',
      subEn: 'Interactive XAU/USD & FX charts',
    },
    {
      path: '/chart-analyst',
      icon: Cpu,
      titleAr: 'التحليل الذكي',
      titleEn: 'AI Chart Analyst',
      subAr: 'تحليل الشارت وتحديد مستويات السيولة',
      subEn: 'AI structure, support & resistance',
    },
    {
      path: '/tools',
      icon: Calculator,
      titleAr: 'الأدوات والحاسبات',
      titleEn: 'Calculators & Tools',
      subAr: 'حاسبة الذهب والمصنعية والزكاة والفوركس',
      subEn: '15 gold, making-fee & FX calculators',
    },
  ];

  return (
    <section dir={dir} className="space-y-6">
      {/* Live Forex & Currency Exchange Section */}
      <div className="goldprice-panel rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-white/10">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-black text-[#DFBE6F]">
              <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-emerald-400 animate-pulse' : 'bg-[#C9A24B]'}`} />
              <span>
                {isLive
                  ? isAr
                    ? 'بيانات فوركس وصرف حيّة'
                    : 'Live FX Feed Connected'
                  : isAr
                  ? 'بيانات مرجعية مخزّنة لحين التحديث'
                  : 'Reference Feed (Updating)'}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
              {isAr ? 'أسعار الفوركس وأزواج العملات لحظة بلحظة' : 'Live Forex Rates & Major Currency Pairs'}
            </h2>
            <p className="text-xs text-[#B0B5BF]">
              {isAr
                ? 'تابع أسعار الصرف الحقيقية لأهم أزواج الفوركس والدولار مقابل العملات العربية وتأثيرها المباشر على الذهب.'
                : 'Track verified global Forex quotes alongside USD parity across major Arab and international currencies.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <a
              href={buildLocalizedPath('/forex', language)}
              onClick={navigate('/forex', 'home_forex_header')}
              className="goldprice-btn-gold px-4 py-2.5 rounded-xl text-xs font-black flex items-center gap-1.5"
            >
              <span>{isAr ? 'قسم الفوركس الكامل' : 'Full Forex Hub'}</span>
              <Chevron className="w-4 h-4 text-[#050506]" />
            </a>
            <a
              href={buildLocalizedPath('/app', language)}
              onClick={navigate('/app', 'home_app_cta')}
              className="goldprice-btn-dark px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-1.5"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#DFBE6F]" />
              <span>{isAr ? 'حمّل التطبيق' : 'Get App'}</span>
            </a>
          </div>
        </div>

        <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {HOMEPAGE_FOREX_SPECS.map((spec) => {
            const live = assets[spec.symbol];
            let price = live?.price;
            if (!price || price <= 0) {
              if (spec.fallbackFxCode === 'EUR_INV') price = 1 / getExchangeRate('EUR', 0.922);
              else if (spec.fallbackFxCode === 'GBP_INV') price = 1 / getExchangeRate('GBP', 0.772);
              else price = getExchangeRate(spec.fallbackFxCode, spec.fallback);
            }
            const pct = live?.changePercent ?? 0;
            const isUp = pct >= 0;

            return (
              <a
                key={spec.slug}
                href={buildLocalizedPath(`/forex/${spec.slug}`, language)}
                onClick={navigate(`/forex/${spec.slug}`, 'home_forex_grid')}
                className="rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-3.5 transition flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-[#DFBE6F] font-mono">{spec.symbol}</span>
                  <span
                    className={`text-[10.5px] font-bold tabular-nums font-mono ${
                      pct === 0 ? 'text-[#8A8F99]' : isUp ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {pct >= 0 ? '+' : ''}
                    {pct.toFixed(2)}%
                  </span>
                </div>
                <div className="text-base sm:text-lg font-black text-[#F5F6F8] tabular-nums font-mono">
                  {price.toFixed(spec.decimals)}
                </div>
                <div dir={isAr ? 'rtl' : 'ltr'} className="text-[11px] font-semibold text-[#8A8F99] truncate">
                  {isAr ? spec.nameAr : spec.nameEn}
                </div>
              </a>
            );
          })}
        </div>
      </div>

      {/* Organized 8-Pillar Financial Platform Directory (Crawlable Links) */}
      <div className="goldprice-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8] flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#DFBE6F]" />
            <span>{isAr ? 'منظومة أسواق GoldPulse Live المالية الشاملة' : 'GoldPulse Live Integrated Global Markets Architecture'}</span>
          </h2>
          <a
            href={buildLocalizedPath('/articles', language)}
            onClick={navigate('/articles', 'home_pillars_articles')}
            className="text-xs font-black text-[#DFBE6F] hover:underline flex items-center gap-1"
          >
            <span>{isAr ? 'مكتبة المقالات والأدلة (34 مقالاً)' : 'Financial Knowledge Hub (34 Guides)'}</span>
            <Chevron className="w-3.5 h-3.5" />
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {platformHubs.map((hub) => {
            const Icon = hub.icon;
            return (
              <a
                key={hub.path}
                href={buildLocalizedPath(hub.path, language)}
                onClick={navigate(hub.path, 'home_platform_hubs')}
                className="group rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-4 transition flex items-start gap-3"
              >
                <div className="p-2.5 rounded-xl bg-[#16130C] border border-[#C9A24B]/30 text-[#DFBE6F] shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs sm:text-sm font-black text-[#F5F6F8] group-hover:text-[#DFBE6F] transition truncate">
                    {isAr ? hub.titleAr : hub.titleEn}
                  </div>
                  <p className="text-[11px] text-[#8A8F99] mt-0.5 line-clamp-2">
                    {isAr ? hub.subAr : hub.subEn}
                  </p>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
};
