import React from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { TrendingUp, TrendingDown } from 'lucide-react';

interface TopLiveTickerProps {
  onSelectAsset?: (symbol: string) => void;
  onOpenAssetDetails?: (symbol: string) => void;
}

export const TopLiveTicker: React.FC<TopLiveTickerProps> = ({
  onSelectAsset,
  onOpenAssetDetails,
}) => {
  const { liveMarketAssets, assets, egyptGoldPrices, getExchangeRate } = useMarketData();
  const { language, resolvedTheme } = useAppConfig();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const handleSelect = (symbol: string) => {
    if (onOpenAssetDetails) onOpenAssetDetails(symbol);
    else onSelectAsset?.(symbol);
  };

  const xau = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const xag = liveMarketAssets.find((a) => a.symbol === 'XAG/USD') || assets['XAG/USD'];
  const xauPrice = xau?.price || 0;
  const xauPct = xau?.changePercent ?? 0;
  const xagPrice = xag?.price || 0;
  const xagPct = xag?.changePercent ?? 0;

  const egpRate = getExchangeRate('EGP', 50.15);
  const sarRate = getExchangeRate('SAR', 3.75);
  const aedRate = getExchangeRate('AED', 3.6725);

  const eg21Obj = egyptGoldPrices.find((p) => String(p.karat).includes('21'));
  const eg21 = eg21Obj?.sellPrice || (xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * egpRate * (21 / 24) : 0);
  const ksa24 = xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * sarRate : 0;
  const uae24 = xauPrice > 0 ? (xauPrice / TROY_OUNCE_GRAMS) * aedRate : 0;

  const items = [
    {
      key: 'XAU/USD',
      label: isAr ? 'أونصة الذهب' : 'Gold Spot',
      value: xauPrice > 0 ? `$${xauPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
      pct: xauPct,
      clickable: true,
    },
    {
      key: 'EG21',
      label: isAr ? 'مصر 21K' : 'Egypt 21K',
      value: eg21 > 0 ? `${Math.round(eg21).toLocaleString('en-US')} ${isAr ? 'ج.م' : 'EGP'}` : '—',
      pct: xauPct,
      clickable: false,
    },
    {
      key: 'KSA24',
      label: isAr ? 'السعودية 24K' : 'Saudi 24K',
      value: ksa24 > 0 ? `${ksa24.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${isAr ? 'ر.س' : 'SAR'}` : '—',
      pct: xauPct,
      clickable: false,
    },
    {
      key: 'UAE24',
      label: isAr ? 'الإمارات 24K' : 'UAE 24K',
      value: uae24 > 0 ? `${uae24.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${isAr ? 'د.إ' : 'AED'}` : '—',
      pct: xauPct,
      clickable: false,
    },
    {
      key: 'XAG/USD',
      label: isAr ? 'الفضة XAG' : 'Silver',
      value: xagPrice > 0 ? `$${xagPrice.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—',
      pct: xagPct,
      clickable: true,
    },
    {
      key: 'USD/EGP',
      label: 'USD/EGP',
      value: egpRate.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
      pct: assets['USD/EGP']?.changePercent ?? 0,
      clickable: true,
    },
  ];

  return (
    <div className="w-full relative z-40">
      <div className="h-[2.5px] w-full gpl-gold-bar" />
      <div
        className={`w-full border-b backdrop-blur-2xl transition-colors ${
          isLight
            ? 'bg-white/65 border-white/90 shadow-[0_1px_0_rgba(190,178,152,0.22)] text-[#18181B]'
            : 'bg-[#15120D]/85 border-[#D4AF37]/20 text-[#FAF6EC]'
        }`}
      >
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-9 flex items-center gap-3 overflow-x-auto no-scrollbar">
          <div className="gpl-gold3d-pill inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold shrink-0">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-85" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-600" />
            </span>
            <span>{isAr ? 'مباشر' : 'LIVE'}</span>
          </div>

          <div className="flex items-center gap-4 sm:gap-6 shrink-0">
            {items.map((item) => {
              const isUp = item.pct >= 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => item.clickable && handleSelect(item.key)}
                  className={`inline-flex items-center gap-2 text-xs whitespace-nowrap shrink-0 transition-opacity ${
                    item.clickable ? 'cursor-pointer hover:opacity-75' : 'cursor-default'
                  }`}
                >
                  <span className={isLight ? 'text-[#66635C] font-semibold' : 'text-[#C2B69B] font-semibold'}>
                    {item.label}
                  </span>
                  <span
                    dir="ltr"
                    className={`gp-num font-bold ${isLight ? 'text-[#18181B]' : 'text-[#FFFDF7]'}`}
                  >
                    {item.value}
                  </span>
                  <span
                    dir="ltr"
                    className={`gp-num inline-flex items-center gap-0.5 text-[11px] font-bold ${
                      isUp ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    {isUp ? '+' : ''}
                    {item.pct.toFixed(2)}%
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TopLiveTicker;
