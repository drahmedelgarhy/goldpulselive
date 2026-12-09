import React from 'react';
import { Activity, TrendingUp, Globe, Calculator, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface GoldIndexPageProps {
  onNavigatePath: (path: string) => void;
}

const INDEX_CURRENCIES = [
  { slug: 'usa', nameAr: 'الولايات المتحدة', nameEn: 'United States', code: 'USD', fallback: 1, decimals: 2 },
  { slug: 'egypt', nameAr: 'مصر (مؤشر الذهب في مصر)', nameEn: 'Egypt Gold Index', code: 'EGP', fallback: 49.5, decimals: 0 },
  { slug: 'saudi-arabia', nameAr: 'السعودية', nameEn: 'Saudi Arabia', code: 'SAR', fallback: 3.75, decimals: 2 },
  { slug: 'uae', nameAr: 'الإمارات', nameEn: 'UAE', code: 'AED', fallback: 3.6725, decimals: 2 },
  { slug: 'kuwait', nameAr: 'الكويت', nameEn: 'Kuwait', code: 'KWD', fallback: 0.307, decimals: 3 },
  { slug: 'europe', nameAr: 'أوروبا وألمانيا', nameEn: 'Europe / Germany', code: 'EUR', fallback: 0.92, decimals: 2 },
  { slug: 'uk', nameAr: 'المملكة المتحدة', nameEn: 'United Kingdom', code: 'GBP', fallback: 0.77, decimals: 2 },
];

export const GoldIndexPage: React.FC<GoldIndexPageProps> = ({ onNavigatePath }) => {
  const { assets, marketPulseScore, marketPulseLabel, getExchangeRate, isLive } = useMarketData();
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const ssrSpotUsd = Number(
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket?.xauUsd) || 0
  );
  const xauUsd = assets['XAU/USD']?.price || ssrSpotUsd || 0;
  const xauPct = assets['XAU/USD']?.changePercent ?? 0;
  const dxy = assets['DXY']?.price || 104.25;
  const usdEgp = assets['USD/EGP']?.price || getExchangeRate('EGP', 49.5);
  const gram24Usd = xauUsd / TROY_OUNCE_GRAMS;
  const gram21Egp = (gram24Usd * usdEgp * 21) / 24;

  const navigate = (path: string) => (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigatePath(path);
  };

  return (
    <div dir={dir} className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-6 animate-fadeIn">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#8A8F99]">
        <a href={buildLocalizedPath('/', language)} onClick={navigate('/')} className="hover:text-[#F5F6F8]">
          {isAr ? 'الرئيسية' : 'Home'}
        </a>
        <Chevron className="w-3.5 h-3.5" />
        <span className="text-[#DFBE6F] font-bold">{isAr ? 'مؤشر الذهب' : 'Gold Index'}</span>
      </nav>

      <section className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#16130C] border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F]">
            <Activity className="w-4 h-4" />
            <span>{isLive ? (isAr ? 'قراءة فورية لمؤشر الذهب' : 'Live Gold Index Feed') : isAr ? 'قراءة مرجعية' : 'Reference Index'}</span>
          </span>
          <span className="text-xs font-mono text-[#B0B5BF]">XAU/USD &bull; DXY &bull; Multi-FX Parity</span>
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
          {isAr ? 'مؤشر الذهب العالمي ومؤشر الذهب في مصر لحظة بلحظة' : 'GoldPulse Live Global & Egypt Gold Index'}
        </h1>

        <p className="text-sm text-[#C8CBD2] leading-relaxed">
          {isAr
            ? 'يرصد مؤشر الذهب أداء المعدن الأصفر مقابل الدولار الأمريكي واليورو والجنيه المصري وسلة العملات الرئيسية، مع مقارنة مباشرة بحركة مؤشر الدولار DXY وزخم السوق.'
            : 'Tracks spot gold performance across USD, EUR, EGP, SAR, AED, KWD, and GBP alongside US Dollar Index (DXY) inverse pressure and market momentum.'}
        </p>

        <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-2">
          <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/45 p-4">
            <div className="text-xs text-[#8A8F99] font-bold">Global Spot Gold (XAU/USD)</div>
            <div className="text-2xl font-black text-[#DFBE6F] font-mono mt-1">${xauUsd.toFixed(2)}</div>
            <div className={`text-xs font-mono font-bold mt-0.5 ${xauPct >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {xauPct >= 0 ? '+' : ''}
              {xauPct.toFixed(2)}% (24h)
            </div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-4">
            <div className="text-xs text-[#8A8F99] font-bold">Egypt 21K Raw Index (EGP/g)</div>
            <div className="text-2xl font-black text-[#F5F6F8] font-mono mt-1">
              {Math.round(gram21Egp).toLocaleString('en-US')} EGP
            </div>
            <div className="text-xs text-[#8A8F99] mt-0.5">USD/EGP: {usdEgp.toFixed(2)}</div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-4">
            <div className="text-xs text-[#8A8F99] font-bold">US Dollar Index (DXY)</div>
            <div className="text-2xl font-black text-[#F5F6F8] font-mono mt-1">{dxy.toFixed(2)}</div>
            <div className="text-xs text-[#8A8F99] mt-0.5">{isAr ? 'علاقة عكسية تاريخية مع XAU' : 'Inverse benchmark vs. Gold'}</div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-4">
            <div className="text-xs text-[#8A8F99] font-bold">Market Momentum Score</div>
            <div className="text-2xl font-black text-[#DFBE6F] font-mono mt-1">{marketPulseScore}/100</div>
            <div className="text-xs text-[#C8CBD2] mt-0.5">{marketPulseLabel}</div>
          </div>
        </div>
      </section>

      <InContentNativeAd
        slotKey="page:gold-index:slot-1"
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      <section className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-black text-[#F5F6F8] flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#DFBE6F]" />
          <span>{isAr ? 'مؤشر جرام عيار 24 وعيار 21 والأونصة بالعملات الرئيسية' : 'Multi-Currency Gold Spot Index Table'}</span>
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[#8A8F99]">
                <th className="py-3 px-3 text-start">{isAr ? 'السوق' : 'Market'}</th>
                <th className="py-3 px-3 text-start">{isAr ? 'العملة' : 'Currency'}</th>
                <th className="py-3 px-3 text-start">{isAr ? 'عيار 24 / جم' : '24K / g'}</th>
                <th className="py-3 px-3 text-start">{isAr ? 'عيار 21 / جم' : '21K / g'}</th>
                <th className="py-3 px-3 text-start">{isAr ? 'الأونصة' : '1 Troy Oz'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {INDEX_CURRENCIES.map((cur) => {
                const fx = getExchangeRate(cur.code, cur.fallback);
                const ozLocal = xauUsd * fx;
                const g24 = ozLocal / TROY_OUNCE_GRAMS;
                const g21 = (g24 * 21) / 24;
                return (
                  <tr key={cur.slug} className="hover:bg-white/[0.03]">
                    <td className="py-3 px-3 font-black">
                      <a
                        href={buildLocalizedPath(`/gold-prices/${cur.slug}`, language)}
                        onClick={navigate(`/gold-prices/${cur.slug}`)}
                        className="text-[#F5F6F8] hover:text-[#DFBE6F]"
                      >
                        {isAr ? cur.nameAr : cur.nameEn}
                      </a>
                    </td>
                    <td className="py-3 px-3 font-mono text-[#DFBE6F]">{cur.code}</td>
                    <td className="py-3 px-3 font-mono font-bold text-[#F5F6F8]">
                      {g24.toLocaleString('en-US', { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals })}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#D4D7DE]">
                      {g21.toLocaleString('en-US', { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals })}
                    </td>
                    <td className="py-3 px-3 font-mono text-[#B0B5BF]">
                      {ozLocal.toLocaleString('en-US', { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals })}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-2.5 pt-2">
          <a
            href={buildLocalizedPath('/articles/how-to-read-gold-index', language)}
            onClick={navigate('/articles/how-to-read-gold-index')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#16130C] border border-[#C9A24B]/40 text-xs font-black text-[#DFBE6F]"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{isAr ? 'كيف تقرأ مؤشر الذهب؟' : 'How to Read the Gold Index'}</span>
          </a>
          <a
            href={buildLocalizedPath('/gold-prices/egypt', language)}
            onClick={navigate('/gold-prices/egypt')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE]"
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{isAr ? 'أسعار الذهب في مصر الآن' : 'Egypt Gold Prices'}</span>
          </a>
          <a
            href={buildLocalizedPath('/tools', language)}
            onClick={navigate('/tools')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE]"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>{isAr ? 'حاسبة الذهب' : 'Gold Calculator'}</span>
          </a>
        </div>
      </section>

      <InContentNativeAd
        slotKey="page:gold-index:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};
