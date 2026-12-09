import React, { useMemo } from 'react';
import {
  ChevronLeft,
  Clock,
  Globe,
  RefreshCw,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';
import {
  TROY_OUNCE_GRAMS,
  formatCountryGoldPrice,
  getCountryBySlug,
} from '../../data/countriesData';

const SILVER_PURITIES = [
  { key: '999', labelAr: 'فضة عيار 999', labelEn: '999 Fine Silver', subAr: 'نقية للسبائك', subEn: 'Investment Bullion', ratio: 0.999, featured: true },
  { key: '925', labelAr: 'فضة عيار 925', labelEn: '925 Sterling', subAr: 'إسترليني — الأكثر رواجًا', subEn: 'Primary Sterling', ratio: 0.925, featured: true },
  { key: '958', labelAr: 'فضة عيار 958', labelEn: '958 Britannia', subAr: 'فضة بريتانيا', subEn: 'Britannia', ratio: 0.958, featured: false },
  { key: '900', labelAr: 'فضة عيار 900', labelEn: '900 Coin Silver', subAr: 'مسكوكات', subEn: 'Coin Silver', ratio: 0.9, featured: false },
  { key: '800', labelAr: 'فضة عيار 800', labelEn: '800 Jewelry', subAr: 'مشغولات وحلي', subEn: 'Jewelry Silver', ratio: 0.8, featured: false },
];

const SILVER_BAR_WEIGHTS = [
  { grams: 5, labelAr: 'سبيكة 5 جم', labelEn: '5g Bar' },
  { grams: 10, labelAr: 'سبيكة 10 جم', labelEn: '10g Bar' },
  { grams: 20, labelAr: 'سبيكة 20 جم', labelEn: '20g Bar' },
  { grams: 50, labelAr: 'سبيكة 50 جم', labelEn: '50g Bar' },
  { grams: 100, labelAr: 'سبيكة 100 جم', labelEn: '100g Bar' },
  { grams: 250, labelAr: 'سبيكة 250 جم', labelEn: '250g Bar' },
  { grams: 500, labelAr: 'سبيكة 500 جم', labelEn: '500g Bar' },
  { grams: 1000, labelAr: 'سبيكة 1 كجم', labelEn: '1kg Bar' },
];

function formatTime(dt: Date | null | undefined, isAr: boolean): string {
  const safe = dt instanceof Date && !Number.isNaN(dt.getTime()) ? dt : new Date();
  try {
    return new Intl.DateTimeFormat(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(safe);
  } catch {
    return safe.toISOString().slice(11, 19);
  }
}

export interface SilverPanelProps {
  selectedCountrySlug?: string;
  effectiveFxRate?: number;
  compact?: boolean;
  onNavigateSilverPage?: () => void;
}

export const HomeSilverDashboardPanel: React.FC<SilverPanelProps> = ({
  selectedCountrySlug = 'egypt',
  effectiveFxRate: fxOverride,
  compact = false,
  onNavigateSilverPage,
}) => {
  const { assets, getExchangeRate, lastUpdated, isLive, refreshData, isLoading } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const country = useMemo(
    () => getCountryBySlug(selectedCountrySlug) || getCountryBySlug('egypt')!,
    [selectedCountrySlug]
  );

  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const xagAsset = assets['XAG/USD'];
  const xagUsd =
    (xagAsset?.price && xagAsset.price > 5 ? xagAsset.price : 0) || Number(ssrLive?.xagUsd || 0);
  const xagChange = xagAsset?.changePercent ?? 0;

  const fxRate =
    fxOverride && fxOverride > 0
      ? fxOverride
      : country.slug === 'egypt'
        ? assets['USD/EGP']?.price || getExchangeRate('EGP', 50.15)
        : getExchangeRate(country.currencyCode, country.defaultExchangeRate);

  const gram999Local = xagUsd > 0 && fxRate > 0 ? (xagUsd * fxRate) / TROY_OUNCE_GRAMS : 0;
  const hasRealSilver = gram999Local > 0;
  const isUp = xagChange >= 0;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="home-silver-market-panel"
      className="space-y-3"
    >
      {/* Silver Spot Summary Strip */}
      <div className="rounded-2xl bg-gradient-to-br from-[#14171D] via-[#0F1116] to-[#0B0C10] border border-[#B8C0CC]/30 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <AssetMiniIcon symbol="XAG/USD" size={24} className="shrink-0" />
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#B8C0CC]">
              {isAr ? 'أونصة الفضة العالمية (XAG/USD)' : 'Global Silver Spot (XAG/USD)'}
            </div>
            <div className="flex items-baseline gap-2" dir="ltr">
              <span className="text-lg sm:text-xl font-black text-[#F5F6F8] gp-num tabular-nums">
                {xagUsd > 0 ? `$${xagUsd.toFixed(2)}` : '—'}
              </span>
              {xagUsd > 0 && (
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-bold gp-num ${
                    isUp ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {`${isUp ? '+' : ''}${xagChange.toFixed(2)}%`}
                </span>
              )}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[#9CA3AF]">
          <span
            className={`px-2 py-0.5 rounded-full border font-bold ${
              isLive
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-white/5 border-white/15 text-[#B8C0CC]'
            }`}
          >
            {isLive ? (isAr ? 'مباشر' : 'Live') : isAr ? 'مرجعي' : 'Ref'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-[#B8C0CC]" />
            <span dir="ltr">{formatTime(lastUpdated, isAr)}</span>
          </span>
        </div>
      </div>

      {/* Silver Purities Grid (999, 925, 958, 900, 800) */}
      <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'} gap-2.5`}>
        {SILVER_PURITIES.map((p) => {
          const mid = hasRealSilver ? gram999Local * p.ratio : 0;
          const sell = mid > 0 ? mid * 1.005 : 0;
          const buy = mid > 0 ? mid * 0.995 : 0;
          return (
            <div
              key={p.key}
              data-testid={`silver-karat-card-${p.key}`}
              className={`rounded-[15px] p-2.5 sm:p-3 border transition flex flex-col justify-between gap-2 ${
                p.featured
                  ? 'bg-gradient-to-br from-[#171A21] via-[#101218] to-[#0A0B0F] border-[#C8D0DC]/40 shadow-[0_6px_18px_rgba(184,192,204,0.08)]'
                  : 'bg-[#101116] border-white/10'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className={`text-[12px] font-black ${p.featured ? 'text-[#E5E9F0]' : 'text-[#D4D7DE]'}`}>
                  {isAr ? p.labelAr : p.labelEn}
                </span>
                <span className="text-[9.5px] font-mono text-[#9CA3AF]" dir="ltr">
                  {p.key}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span dir="ltr" className="gp-mg-num-main text-[18px] sm:text-[20px] font-black text-[#F5F6F8] tabular-nums">
                  {mid > 0 ? formatCountryGoldPrice(mid, country.currencyCode, 2) : '—'}
                </span>
                <span dir="ltr" className="text-[10px] font-bold text-[#B8C0CC]">
                  {country.currencyCode}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-white/10 text-[10px]">
                <div className="rounded-lg bg-white/[0.03] px-1.5 py-1">
                  <div className="text-[9px] text-[#9CA3AF]">{isAr ? 'بيع' : 'Sell'}</div>
                  <div dir="ltr" className="font-mono font-bold text-[#E5E9F0] truncate">
                    {sell > 0 ? formatCountryGoldPrice(sell, country.currencyCode, 2) : '—'}
                  </div>
                </div>
                <div className="rounded-lg bg-white/[0.03] px-1.5 py-1">
                  <div className="text-[9px] text-[#9CA3AF]">{isAr ? 'شراء' : 'Buy'}</div>
                  <div dir="ltr" className="font-mono font-bold text-[#B8C0CC] truncate">
                    {buy > 0 ? formatCountryGoldPrice(buy, country.currencyCode, 2) : '—'}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Silver Bullion Bars (999 Fine Silver Weights) */}
      <div className="rounded-2xl bg-[#0D0E13] border border-white/10 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-black text-[#E5E9F0]">
            <Scale className="w-3.5 h-3.5 text-[#B8C0CC]" />
            <span>{isAr ? `سبائك الفضة النقية (999) في ${country.nameAr}` : `999 Silver Bullion Bars in ${country.nameEn}`}</span>
          </div>
          <span className="text-[9.5px] text-[#8A8F99]">
            {isAr ? 'خام بدون مصنعية' : 'Raw spot value'}
          </span>
        </div>
        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'} gap-2`}>
          {SILVER_BAR_WEIGHTS.map((bar) => {
            const val = hasRealSilver ? gram999Local * 0.999 * bar.grams : 0;
            return (
              <div
                key={bar.grams}
                className="rounded-xl bg-[#12141B] border border-white/8 px-2.5 py-2 flex items-center justify-between gap-2"
              >
                <span className="text-[10.5px] font-bold text-[#C8CBD2]">
                  {isAr ? bar.labelAr : bar.labelEn}
                </span>
                <span dir="ltr" className="text-[11px] font-mono font-black text-[#F5F6F8] tabular-nums">
                  {val > 0 ? `${formatCountryGoldPrice(val, country.currencyCode, 0)} ${country.currencyCode}` : '—'}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Source & Full Silver Page Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8A8F99] pt-0.5">
        <span>
          {isAr
            ? `المصدر: السعر الفوري العالمي للفضة XAG/USD × سعر الصرف (${country.currencyCode})`
            : `Source: Global Spot XAG/USD × Live FX (${country.currencyCode})`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void refreshData()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#111217] border border-white/10 text-[#C8CBD2] hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
          {onNavigateSilverPage && (
            <button
              type="button"
              onClick={onNavigateSilverPage}
              className="inline-flex items-center gap-0.5 font-black text-[#DFBE6F] hover:underline cursor-pointer"
            >
              <span>{isAr ? `صفحة الفضة في ${country.nameAr}` : `Full ${country.nameEn} Silver Page`}</span>
              <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export interface ForexPanelProps {
  compact?: boolean;
  onOpenAssetDetails?: (symbol: string) => void;
  onNavigateForexPage?: () => void;
}

interface ForexDisplayRow {
  symbol: string;
  nameAr: string;
  nameEn: string;
  price: number;
  changePercent: number;
  decimals: number;
  isLive: boolean;
  source: string;
  clickableSymbol?: string;
}

export const HomeForexDashboardPanel: React.FC<ForexPanelProps> = ({
  compact = false,
  onOpenAssetDetails,
  onNavigateForexPage,
}) => {
  const { assets, liveMarketAssets, getExchangeRate, lastUpdated, isLive, refreshData, isLoading } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const forexRows = useMemo<ForexDisplayRow[]>(() => {
    const resolveAsset = (symbol: string) => {
      const detailed = liveMarketAssets.find((a) => a.symbol === symbol);
      const basic = assets[symbol];
      const price =
        (detailed?.price && detailed.price > 0 ? detailed.price : 0) ||
        (basic?.price && basic.price > 0 ? basic.price : 0);
      const changePercent = detailed?.changePercent ?? basic?.changePercent ?? 0;
      const assetLive = Boolean(
        price > 0 && ((detailed as any)?.isLive || (basic && basic.dataStatus !== 'reference' && isLive))
      );
      const source = (basic as any)?.provider || (basic as any)?.source || 'Live FX Feed';
      return { price, changePercent, isLive: assetLive, source };
    };

    const usdEgp = resolveAsset('USD/EGP');
    const effUsdEgp = usdEgp.price > 0 ? usdEgp.price : getExchangeRate('EGP', 0);
    const eurUsd = resolveAsset('EUR/USD');
    const gbpUsd = resolveAsset('GBP/USD');
    const usdJpy = resolveAsset('USD/JPY');
    const usdSar = resolveAsset('USD/SAR');
    const usdAed = resolveAsset('USD/AED');
    const usdKwd = resolveAsset('USD/KWD');

    const rows: ForexDisplayRow[] = [];

    if (effUsdEgp > 0) {
      rows.push({
        symbol: 'USD/EGP',
        nameAr: 'الدولار / الجنيه المصري',
        nameEn: 'US Dollar / Egyptian Pound',
        price: effUsdEgp,
        changePercent: usdEgp.changePercent,
        decimals: 2,
        isLive: usdEgp.isLive,
        source: usdEgp.source,
        clickableSymbol: 'USD/EGP',
      });
    }

    if (eurUsd.price > 0 && effUsdEgp > 0) {
      rows.push({
        symbol: 'EUR/EGP',
        nameAr: 'اليورو / الجنيه المصري',
        nameEn: 'Euro / Egyptian Pound',
        price: eurUsd.price * effUsdEgp,
        changePercent: eurUsd.changePercent + usdEgp.changePercent,
        decimals: 2,
        isLive: eurUsd.isLive && usdEgp.isLive,
        source: 'EUR/USD × USD/EGP',
        clickableSymbol: 'EUR/USD',
      });
    }

    if (gbpUsd.price > 0 && effUsdEgp > 0) {
      rows.push({
        symbol: 'GBP/EGP',
        nameAr: 'الجنيه الإسترليني / المصري',
        nameEn: 'British Pound / Egyptian Pound',
        price: gbpUsd.price * effUsdEgp,
        changePercent: gbpUsd.changePercent + usdEgp.changePercent,
        decimals: 2,
        isLive: gbpUsd.isLive && usdEgp.isLive,
        source: 'GBP/USD × USD/EGP',
        clickableSymbol: 'GBP/USD',
      });
    }

    if (eurUsd.price > 0) {
      rows.push({
        symbol: 'EUR/USD',
        nameAr: 'اليورو / الدولار الأمريكي',
        nameEn: 'Euro / US Dollar',
        price: eurUsd.price,
        changePercent: eurUsd.changePercent,
        decimals: 4,
        isLive: eurUsd.isLive,
        source: eurUsd.source,
        clickableSymbol: 'EUR/USD',
      });
    }

    if (gbpUsd.price > 0) {
      rows.push({
        symbol: 'GBP/USD',
        nameAr: 'الإسترليني / الدولار',
        nameEn: 'British Pound / US Dollar',
        price: gbpUsd.price,
        changePercent: gbpUsd.changePercent,
        decimals: 4,
        isLive: gbpUsd.isLive,
        source: gbpUsd.source,
        clickableSymbol: 'GBP/USD',
      });
    }

    if (usdJpy.price > 0) {
      rows.push({
        symbol: 'USD/JPY',
        nameAr: 'الدولار / الين الياباني',
        nameEn: 'US Dollar / Japanese Yen',
        price: usdJpy.price,
        changePercent: usdJpy.changePercent,
        decimals: 2,
        isLive: usdJpy.isLive,
        source: usdJpy.source,
        clickableSymbol: 'USD/JPY',
      });
    }

    if (usdSar.price > 0) {
      rows.push({
        symbol: 'USD/SAR',
        nameAr: 'الدولار / الريال السعودي',
        nameEn: 'US Dollar / Saudi Riyal',
        price: usdSar.price,
        changePercent: usdSar.changePercent,
        decimals: 3,
        isLive: usdSar.isLive,
        source: usdSar.source,
        clickableSymbol: 'USD/SAR',
      });
    }

    if (usdAed.price > 0) {
      rows.push({
        symbol: 'USD/AED',
        nameAr: 'الدولار / الدرهم الإماراتي',
        nameEn: 'US Dollar / UAE Dirham',
        price: usdAed.price,
        changePercent: usdAed.changePercent,
        decimals: 3,
        isLive: usdAed.isLive,
        source: usdAed.source,
        clickableSymbol: 'USD/AED',
      });
    }

    if (usdKwd.price > 0) {
      rows.push({
        symbol: 'USD/KWD',
        nameAr: 'الدولار / الدينار الكويتي',
        nameEn: 'US Dollar / Kuwaiti Dinar',
        price: usdKwd.price,
        changePercent: usdKwd.changePercent,
        decimals: 4,
        isLive: usdKwd.isLive,
        source: usdKwd.source,
        clickableSymbol: 'USD/KWD',
      });
    }

    return rows;
  }, [assets, liveMarketAssets, getExchangeRate, isLive]);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid="home-forex-market-panel"
      className="space-y-3"
    >
      {/* Forex Summary Header */}
      <div className="rounded-2xl bg-gradient-to-br from-[#0F171A] via-[#0D1116] to-[#090B0E] border border-emerald-500/25 p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Globe className="w-4 h-4 text-emerald-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-[12px] font-black text-[#F5F6F8]">
              {isAr ? 'أسعار الفوركس وأزواج العملات المباشرة' : 'Live Forex & Major Currency Pairs'}
            </div>
            <div className="text-[10px] text-[#9CA3AF]">
              {isAr
                ? `${forexRows.length} أزواج مدعومة من محرك الصرف الحي`
                : `${forexRows.length} live pairs from GoldPulse Live FX engine`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-[#9CA3AF]">
          <span
            className={`px-2 py-0.5 rounded-full border font-bold ${
              isLive
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                : 'bg-white/5 border-white/15 text-[#C8CBD2]'
            }`}
          >
            {isLive ? (isAr ? 'مباشر' : 'Live') : isAr ? 'مرجعي' : 'Ref'}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="w-3 h-3 text-emerald-400" />
            <span dir="ltr">{formatTime(lastUpdated, isAr)}</span>
          </span>
        </div>
      </div>

      {/* Forex Pairs Grid */}
      {forexRows.length === 0 ? (
        <div className="rounded-2xl bg-[#111217] border border-white/10 p-4 text-center text-xs text-[#9CA3AF]">
          {isAr ? 'جارٍ تحميل أسعار الصرف الحية...' : 'Loading live Forex exchange rates...'}
        </div>
      ) : (
        <div className={`grid ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'} gap-2.5`}>
          {forexRows.map((row) => {
            const up = row.changePercent >= 0;
            const isPrimary = row.symbol === 'USD/EGP' || row.symbol === 'EUR/EGP';
            return (
              <button
                key={row.symbol}
                type="button"
                data-testid={`forex-pair-card-${row.symbol.replace('/', '-')}`}
                onClick={() => row.clickableSymbol && onOpenAssetDetails?.(row.clickableSymbol)}
                className={`rounded-[15px] p-2.5 sm:p-3 border text-start transition flex flex-col justify-between gap-2 cursor-pointer hover:border-[#C9A24B]/50 ${
                  isPrimary
                    ? 'bg-gradient-to-br from-[#131817] via-[#0F1215] to-[#0A0B0E] border-emerald-500/35'
                    : 'bg-[#101116] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span dir="ltr" className="text-[12px] font-black text-[#F5F6F8] font-mono truncate">
                    {row.symbol}
                  </span>
                  <span
                    dir="ltr"
                    className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                      up
                        ? 'bg-emerald-500/12 text-emerald-300'
                        : 'bg-rose-500/12 text-rose-300'
                    }`}
                  >
                    {up ? '▲' : '▼'} {`${up ? '+' : ''}${row.changePercent.toFixed(2)}%`}
                  </span>
                </div>

                <div className="text-[10px] font-semibold text-[#9CA3AF] truncate">
                  {isAr ? row.nameAr : row.nameEn}
                </div>

                <div className="flex items-baseline justify-between gap-1 pt-1 border-t border-white/8">
                  <span
                    dir="ltr"
                    className="gp-mg-num-main text-[17px] sm:text-[19px] font-black text-[#F5F6F8] tabular-nums"
                  >
                    {row.price.toLocaleString('en-US', {
                      minimumFractionDigits: row.decimals,
                      maximumFractionDigits: row.decimals,
                    })}
                  </span>
                  <span className="text-[9px] text-[#8A8F99] truncate">
                    {row.isLive ? (isAr ? 'مباشر' : 'Live') : isAr ? 'مرجعي' : 'Ref'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Footer: Source & Full Forex Hub Link */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[#8A8F99] pt-0.5">
        <span>
          {isAr
            ? 'المصدر: مزود أسعار الصرف الفوري العالمي (GoldPulse Live FX Engine)'
            : 'Source: GoldPulse Live Live Interbank FX Engine'}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => void refreshData()}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#111217] border border-white/10 text-[#C8CBD2] hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
          {onNavigateForexPage && (
            <button
              type="button"
              onClick={onNavigateForexPage}
              className="inline-flex items-center gap-0.5 font-black text-[#DFBE6F] hover:underline cursor-pointer"
            >
              <span>{isAr ? 'صفحة الفوركس الكاملة' : 'Full Forex Page'}</span>
              <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
