import React from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface TopLiveTickerProps {
  onSelectAsset?: (symbol: string) => void;
  onOpenAssetDetails?: (symbol: string) => void;
  onNavigateToGold?: (slug: string) => void;
}

/**
 * TradingView Pro Slim Institutional Market Ticker Tape (Desktop & Tablet)
 * Hidden on mobile (< sm) to preserve the ultra-clean Concept 4 mobile shell.
 */
export const TopLiveTicker: React.FC<TopLiveTickerProps> = ({
  onSelectAsset,
  onOpenAssetDetails,
  onNavigateToGold,
}) => {
  const { liveMarketAssets, assets, egyptGoldPrices, getExchangeRate } = useMarketData();
  const { language, resolvedTheme } = useAppConfig();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const handleSelect = (symbol: string, countrySlug?: string) => {
    if (countrySlug && onNavigateToGold) {
      onNavigateToGold(countrySlug);
      return;
    }
    if (onOpenAssetDetails) onOpenAssetDetails(symbol);
    else onSelectAsset?.(symbol);
  };

  const xau = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const xag = liveMarketAssets.find((a) => a.symbol === 'XAG/USD') || assets['XAG/USD'];
  const btc = liveMarketAssets.find((a) => a.symbol === 'BTC/USD') || assets['BTC/USD'];
  const eur = liveMarketAssets.find((a) => a.symbol === 'EUR/USD') || assets['EUR/USD'];

  const xauPrice = xau?.price || 0;
  const xauPct = xau?.changePercent ?? 0;
  const xagPrice = xag?.price || 0;
  const xagPct = xag?.changePercent ?? 0;
  const btcPrice = btc?.price || 0;
  const btcPct = btc?.changePercent ?? 0;
  const eurPrice = eur?.price || 0;
  const eurPct = eur?.changePercent ?? 0;

  const egpRate = getExchangeRate('EGP', 50.15);
  const sarRate = getExchangeRate('SAR', 3.75);
  const aedRate = getExchangeRate('AED', 3.6725);

  const eg21Obj = egyptGoldPrices.find((p) => String(p.karat).includes('21'));
  const eg21 = eg21Obj?.sellPrice || (xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0);
  const ksa24 = xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * sarRate : 0;
  const uae24 = xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * aedRate : 0;

  const items: Array<{
    key: string;
    label: string;
    value: string;
    pct: number;
    clickable: boolean;
    countrySlug?: string;
    highlight?: boolean;
  }> = [
    {
      key: 'XAU/USD',
      label: 'XAU/USD',
      value: xauPrice > 0 ? `$${xauPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
      pct: xauPct,
      clickable: true,
      highlight: true,
    },
    {
      key: 'EG21',
      label: isAr ? 'مصر 21K' : 'EGY 21K',
      value: eg21 > 0 ? `${Math.round(eg21).toLocaleString('en-US')} ${isAr ? 'ج.م' : 'EGP'}` : '—',
      pct: xauPct,
      clickable: true,
      countrySlug: 'egypt',
    },
    {
      key: 'KSA24',
      label: isAr ? 'السعودية 24K' : 'KSA 24K',
      value: ksa24 > 0 ? `${ksa24.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${isAr ? 'ر.س' : 'SAR'}` : '—',
      pct: xauPct,
      clickable: true,
      countrySlug: 'saudi-arabia',
    },
    {
      key: 'UAE24',
      label: isAr ? 'الإمارات 24K' : 'UAE 24K',
      value: uae24 > 0 ? `${uae24.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} ${isAr ? 'د.إ' : 'AED'}` : '—',
      pct: xauPct,
      clickable: true,
      countrySlug: 'uae',
    },
    {
      key: 'XAG/USD',
      label: 'XAG/USD',
      value: xagPrice > 0 ? `$${xagPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
      pct: xagPct,
      clickable: true,
    },
    {
      key: 'BTC/USD',
      label: 'BTC/USD',
      value: btcPrice > 0 ? `$${Math.round(btcPrice).toLocaleString('en-US')}` : '—',
      pct: btcPct,
      clickable: true,
    },
    {
      key: 'USD/EGP',
      label: 'USD/EGP',
      value: egpRate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      pct: assets['USD/EGP']?.changePercent ?? 0,
      clickable: true,
    },
    ...(eurPrice > 0
      ? [
          {
            key: 'EUR/USD',
            label: 'EUR/USD',
            value: eurPrice.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 }),
            pct: eurPct,
            clickable: true,
          },
        ]
      : []),
  ];

  return (
    <div
      className={`hidden sm:block w-full relative z-40 border-b transition-colors ${
        isLight
          ? 'bg-[#F8F9FD] border-[#E0E3EB] text-[#131722]'
          : 'bg-[#0B0E11] border-[#2A2E39] text-[#D1D4DC]'
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-3 sm:px-5 lg:px-6 h-8 flex items-center gap-3 overflow-x-auto no-scrollbar">
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#089981]/12 border border-[#089981]/30 text-[10px] font-bold text-[#089981] dark:text-[#26A69A] shrink-0">
          <span className="relative flex h-1.5 w-1.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#089981] opacity-75" />
            <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#089981]" />
          </span>
          <span>{isAr ? 'مباشر' : 'LIVE'}</span>
        </span>

        <div className="flex items-center divide-x rtl:divide-x-reverse divide-[#E0E3EB] dark:divide-[#2A2E39] shrink-0">
          {items.map((item) => {
            const isUp = item.pct >= 0;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => item.clickable && handleSelect(item.key, item.countrySlug)}
                className={`inline-flex items-center gap-1.5 px-3 first:ps-0 text-[11.5px] whitespace-nowrap shrink-0 transition-opacity ${
                  item.clickable ? 'cursor-pointer hover:opacity-80' : 'cursor-default'
                }`}
              >
                <span
                  className={`font-bold ${
                    item.highlight
                      ? isLight
                        ? 'text-[#131722]'
                        : 'text-[#F1F5F9]'
                      : isLight
                        ? 'text-[#6A6E7A]'
                        : 'text-[#8C919E]'
                  }`}
                >
                  {item.label}
                </span>
                <span
                  dir="ltr"
                  className={`gp-num font-semibold ${isLight ? 'text-[#131722]' : 'text-[#F1F4F9]'}`}
                >
                  {item.value}
                </span>
                <span
                  dir="ltr"
                  className={`gp-num inline-flex items-center gap-0.5 text-[10.5px] font-semibold ${
                    isUp ? 'text-[#089981] dark:text-[#26A69A]' : 'text-[#D92638] dark:text-[#FF5C6A]'
                  }`}
                >
                  {isUp ? <TrendingUp className="w-2.5 h-2.5" /> : <TrendingDown className="w-2.5 h-2.5" />}
                  {isUp ? '+' : ''}
                  {item.pct.toFixed(2)}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default TopLiveTicker;
