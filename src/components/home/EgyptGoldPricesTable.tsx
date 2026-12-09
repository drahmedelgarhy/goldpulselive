import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { ChevronLeft, ShieldAlert } from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';
import { CountrySelectorDropdown } from './CountrySelectorDropdown';
import {
  CountryGoldApiQuote,
  TAX_STAMP_DISCLAIMER_AR,
  TROY_OUNCE_GRAMS,
  fetchCountryGoldQuote,
  fetchGlobalFxRates,
  formatCountryGoldPrice,
  getCountryBySlug,
} from '../../data/countriesData';

interface EgyptGoldPricesTableProps {
  onNavigateToEgypt?: () => void;
  onNavigateToCountry?: (slug: string) => void;
  initialCountrySlug?: string;
}

const ALL_KARAT_SPECS = [
  { karat: '24K', short: '24', nameAr: 'عيار 24', nameEn: '24K Gold', ratio: 1 },
  { karat: '22K', short: '22', nameAr: 'عيار 22', nameEn: '22K Gold', ratio: 22 / 24 },
  {
    karat: '21K',
    short: '21',
    nameAr: 'عيار 21',
    nameEn: '21K Gold',
    ratio: 21 / 24,
    isHighlighted21k: true,
  },
  { karat: '18K', short: '18', nameAr: 'عيار 18', nameEn: '18K Gold', ratio: 18 / 24 },
  { karat: '14K', short: '14', nameAr: 'عيار 14', nameEn: '14K Gold', ratio: 14 / 24 },
  { karat: '12K', short: '12', nameAr: 'عيار 12', nameEn: '12K Gold', ratio: 12 / 24 },
  { karat: '9K', short: '9', nameAr: 'عيار 9', nameEn: '9K Gold', ratio: 9 / 24 },
];

export const EgyptGoldPricesTable: React.FC<EgyptGoldPricesTableProps> = ({
  onNavigateToEgypt,
  onNavigateToCountry,
  initialCountrySlug = 'egypt',
}) => {
  const { assets, egyptGoldPrices, getExchangeRate, lastUpdated, isLive } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [selectedSlug, setSelectedSlug] = useState<string>(initialCountrySlug || 'egypt');
  const [apiQuote, setApiQuote] = useState<CountryGoldApiQuote | null>(null);
  const [apiFxRates, setApiFxRates] = useState<Record<string, number> | null>(null);

  const selectedCountry = useMemo(
    () => getCountryBySlug(selectedSlug) || getCountryBySlug('egypt')!,
    [selectedSlug]
  );
  const isEgypt = selectedCountry.slug === 'egypt';

  // Fetch genuine USD-based FX & country gold pricing from backend router
  useEffect(() => {
    let cancelled = false;
    setApiQuote(null);

    fetchCountryGoldQuote(selectedCountry.slug).then((q) => {
      if (!cancelled && q) setApiQuote(q);
    });

    if (!isEgypt) {
      fetchGlobalFxRates().then((rates) => {
        if (!cancelled && rates) setApiFxRates(rates);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [selectedCountry.slug, isEgypt]);

  const ssrLive =
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket) || null;
  const rawSpot = assets['XAU/USD']?.price;
  const liveGoldSpotUsd =
    typeof rawSpot === 'number' && rawSpot > 500 ? rawSpot : Number(ssrLive?.xauUsd || 0);
  const apiSpotUsd = apiQuote?.spotUsd && apiQuote.spotUsd > 500 ? apiQuote.spotUsd : 0;
  const effectiveSpotUsd = !isEgypt
    ? apiSpotUsd || liveGoldSpotUsd
    : liveGoldSpotUsd > 500
      ? liveGoldSpotUsd
      : apiSpotUsd;

  // Genuine USD -> Local Currency FX Rate (NEVER converting non-Egypt countries via EGP!)
  const effectiveFxRate = useMemo(() => {
    if (isEgypt) {
      return assets['USD/EGP']?.price || getExchangeRate('EGP', selectedCountry.defaultExchangeRate);
    }
    if (apiQuote?.fxRate && apiQuote.fxRate > 0) {
      return apiQuote.fxRate;
    }
    const code = selectedCountry.currencyCode.toUpperCase();
    if (code === 'USD') return 1.0;
    if (apiFxRates?.[code] && apiFxRates[code] > 0) {
      return apiFxRates[code];
    }
    return getExchangeRate(code, selectedCountry.defaultExchangeRate);
  }, [isEgypt, assets, getExchangeRate, selectedCountry, apiQuote, apiFxRates]);

  const gram24SpotLocal = (effectiveSpotUsd * effectiveFxRate) / TROY_OUNCE_GRAMS;

  const rows = useMemo(() => {
    return ALL_KARAT_SPECS.map((spec) => {
      if (isEgypt) {
        const liveMatch = egyptGoldPrices.find((p) => {
          const kNorm = String(p.karat || '').replace(/[^0-9]/g, '');
          return kNorm === spec.short;
        });

        const buy = liveMatch?.buyPrice
          ? Math.round(liveMatch.buyPrice)
          : Math.round(gram24SpotLocal * spec.ratio);
        const sell = liveMatch?.sellPrice
          ? Math.round(liveMatch.sellPrice)
          : Math.round(gram24SpotLocal * spec.ratio + Math.max(12, Math.round(25 * spec.ratio)));

        return {
          ...spec,
          buy,
          sell,
        };
      }

      // Non-Egypt country: strictly computed from international XAU/USD * country FX rate
      const apiKarat = apiQuote?.karats?.[spec.karat];
      const midPrice =
        apiKarat?.price && apiKarat.price > 0 ? apiKarat.price : gram24SpotLocal * spec.ratio;
      const buy =
        apiKarat?.buy && apiKarat.buy > 0 ? apiKarat.buy : midPrice * 0.9965;
      const sell =
        apiKarat?.sell && apiKarat.sell > 0 ? apiKarat.sell : midPrice * 1.0035;

      return {
        ...spec,
        buy,
        sell,
      };
    });
  }, [isEgypt, egyptGoldPrices, gram24SpotLocal, apiQuote]);

  const navigateToCountryPage = useCallback(
    (e?: React.MouseEvent) => {
      if (e) e.preventDefault();
      if (onNavigateToCountry) {
        onNavigateToCountry(selectedCountry.slug);
        return;
      }
      if (isEgypt && onNavigateToEgypt) {
        onNavigateToEgypt();
        return;
      }
      if (typeof window !== 'undefined') {
        const targetPath = `/gold-prices/${selectedCountry.slug}`;
        if (window.location.pathname !== targetPath) {
          window.history.pushState(null, '', targetPath);
        }
        window.dispatchEvent(new PopStateEvent('popstate'));
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [onNavigateToCountry, isEgypt, onNavigateToEgypt, selectedCountry.slug]
  );

  const timeLabel = lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const taxDisclaimerText = t('taxDisclaimer', {
    defaultValue: TAX_STAMP_DISCLAIMER_AR,
  });

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="goldprice-panel p-4 flex-1 flex flex-col justify-between relative"
    >
      {/* Clipped Decorative Backdrop Header */}
      <div className="pointer-events-none absolute inset-0 rounded-[1.25rem] overflow-hidden">
        <div className="absolute top-0 inset-x-0 h-20 opacity-20">
            <img
            src={
              isEgypt
                ? '/assets/goldprice/pyramids-sphinx-sm.webp'
                : '/assets/goldprice/processed/earth-globe-clean-sm.webp'
            }
            alt=""
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-center opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0B0B0F]/70 to-[#0B0B0F]" />
        </div>
      </div>

      {/* Card Header + Searchable Ordered Country Selector */}
      <div className="relative z-30 flex items-center justify-between gap-2 pb-3 border-b border-white/10">
        <div className="flex items-center gap-2 min-w-0">
          {isEgypt ? (
            <AssetMiniIcon symbol="USD/EGP" size={26} className="shrink-0" />
          ) : (
            <span
              className="w-7 h-7 rounded-full bg-[#111115] border border-white/15 flex items-center justify-center text-base leading-none shrink-0"
              aria-hidden="true"
            >
              {selectedCountry.flag}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="text-[14.5px] sm:text-[15px] font-black text-[#F5F6F8] leading-tight truncate">
              {isAr
                ? `أسعار الذهب في ${selectedCountry.nameAr}`
                : `Gold Prices in ${selectedCountry.nameEn}`}
            </h2>
            <p className="text-[10.5px] text-[#8A8F99] font-semibold mt-0.5 truncate">
              {isLive
                ? isAr
                  ? `تحديث لحظي • ${timeLabel}`
                  : `Spot • ${timeLabel}`
                : isAr
                ? `بيانات مرجعية • ${timeLabel}`
                : `Reference • ${timeLabel}`}
              {!isEgypt && (
                <span className="font-mono text-[#8A8F99]">
                  {` • 1$=${
                    effectiveFxRate < 2
                      ? effectiveFxRate.toFixed(3)
                      : effectiveFxRate.toFixed(2)
                  }`}
                </span>
              )}
            </p>
          </div>
        </div>

        <CountrySelectorDropdown
          selectedSlug={selectedCountry.slug}
          onSelectCountry={setSelectedSlug}
          compact
          align="end"
          className="shrink-0"
        />
      </div>

      {/* Complete 7-Karat Table (24K..9K with Institutional 3D Gold Highlight Frame on 21K) */}
      <div className="relative z-10 overflow-x-auto my-2.5 flex-1">
        <table className="w-full text-center border-collapse">
          <thead>
            <tr className="text-[11px] font-bold text-[#8A8F99] border-b border-white/10">
              <th className={`py-2 px-2 ${isAr ? 'text-right' : 'text-left'}`}>
                {isAr ? 'العيار' : 'Karat'}
              </th>
              <th className="py-2 px-2">
                {isAr
                  ? `سعر البيع (${selectedCountry.symbolNative})`
                  : `Sell (${selectedCountry.currencyCode})`}
              </th>
              <th className="py-2 px-2">
                {isAr
                  ? `سعر الشراء (${selectedCountry.symbolNative})`
                  : `Buy (${selectedCountry.currencyCode})`}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10 text-xs sm:text-[13px]">
            {rows.map((r) => (
              <tr
                key={r.karat}
                onClick={navigateToCountryPage}
                className={`cursor-pointer transition-colors ${
                  r.isHighlighted21k
                    ? 'goldprice-table-row-21k font-black text-[#F5F6F8]'
                    : 'hover:bg-white/[0.04] text-[#D4D7DE] font-bold'
                }`}
              >
                <td className={`py-2 px-2.5 gp-mixed-num ${isAr ? 'text-right' : 'text-left'}`}>
                  <span
                    className={
                      r.isHighlighted21k ? 'text-[#E6CE8A] font-semibold' : ''
                    }
                  >
                    {isAr ? r.nameAr : r.nameEn}
                  </span>
                </td>
                <td className={`py-2 px-2 gp-num tabular-nums font-sans ${r.isHighlighted21k ? 'gp-num-primary' : ''}`}>
                  <span className={r.isHighlighted21k ? 'text-[#E6CE8A] font-semibold' : 'text-[#F5F6F8]'}>
                    {r.sell > 0
                      ? formatCountryGoldPrice(
                          r.sell,
                          selectedCountry.currencyCode,
                          selectedCountry.currencyDecimals
                        )
                      : '—'}
                  </span>
                </td>
                <td className="py-2 px-2 gp-num tabular-nums font-sans">
                  <span className={r.isHighlighted21k ? 'text-[#F5F6F8] font-medium' : 'text-[#B0B5BF]'}>
                    {r.buy > 0
                      ? formatCountryGoldPrice(
                          r.buy,
                          selectedCountry.currencyCode,
                          selectedCountry.currencyDecimals
                        )
                      : '—'}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mandatory Tax & Stamp Duty Notice */}
      <div className="relative z-10 mb-2.5 px-2.5 py-1.5 rounded-xl bg-[#111115]/90 border border-white/10 flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#D4D7DE] text-center">
        <ShieldAlert className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
        <span>{taxDisclaimerText}</span>
      </div>

      {/* Bottom Details Link to /gold-prices/:slug */}
      <a
        href={`/gold-prices/${selectedCountry.slug}`}
        onClick={navigateToCountryPage}
        className="relative z-10 w-full py-2.5 px-4 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/50 text-xs font-extrabold text-[#F5F6F8] hover:text-[#DFBE6F] transition-all flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <span>
          {isAr
            ? `تفاصيل أسعار الذهب في ${selectedCountry.nameAr}`
            : `Full ${selectedCountry.nameEn} Gold Details`}
        </span>
        <ChevronLeft className={`w-4 h-4 ${isAr ? '' : 'rotate-180'}`} />
      </a>
    </div>
  );
};
