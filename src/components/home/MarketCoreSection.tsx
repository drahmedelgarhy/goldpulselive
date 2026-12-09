import React, { useState } from 'react';
import { Globe, Info, ShieldAlert } from 'lucide-react';
import { EgyptGoldPricesTable } from './EgyptGoldPricesTable';
import { InteractiveGoldChart } from './InteractiveGoldChart';
import { LiveGoldSpotCard } from './LiveGoldSpotCard';
import { SeoInternalLinksMesh } from '../common/SeoInternalLinksMesh';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';
import { TAX_STAMP_DISCLAIMER_AR } from '../../data/countriesData';
import {
  marketSwitcherInterstitial,
  type HomepageMarketTab,
} from '../../services/marketSwitcherInterstitial';
import {
  HomeForexDashboardPanel,
  HomeSilverDashboardPanel,
} from './HomeMarketSwitcherPanels';

interface MarketCoreSectionProps {
  onNavigateToEgypt: () => void;
  onOpenAssetDetails: (symbol: string) => void;
  onNavigate?: (path: string) => void;
}

export const MarketCoreSection: React.FC<MarketCoreSectionProps> = ({
  onNavigateToEgypt,
  onOpenAssetDetails,
  onNavigate,
}) => {
  const { language, t } = useAppConfig();
  const { assets, getExchangeRate, isLoading } = useMarketData();
  const isAr = language === 'ar';

  const [activeMarket, setActiveMarket] = useState<HomepageMarketTab>('gold');

  const xau = assets['XAU/USD'];
  const xag = assets['XAG/USD'];
  const usdEgp = assets['USD/EGP'];
  const xauPrice = xau?.price || 0;
  const xagPrice = xag?.price || 0;
  const usdEgpPrice = usdEgp?.price || getExchangeRate('EGP', 0);

  const taxDisclaimerText = t('taxDisclaimer', { defaultValue: TAX_STAMP_DISCLAIMER_AR });

  const handleSwitchMarket = (next: HomepageMarketTab) => {
    if (next === activeMarket) return;
    const prev = activeMarket;
    setActiveMarket(next);
    marketSwitcherInterstitial.onMarketSwitched({
      from: prev,
      to: next,
      isLoadingOrError: Boolean(isLoading || xauPrice <= 0),
    });
  };

  return (
    <div className="w-full max-w-full min-w-0 space-y-4">
      {/* 3-Market Interactive Switcher (Gold [Default] | Silver | Forex) */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid="desktop-market-switcher"
        role="tablist"
        aria-label={isAr ? 'لوحة التبديل بين الأسواق الرئيسية' : 'Main Markets Switcher'}
        className="grid grid-cols-3 gap-3"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'gold'}
          data-testid="desktop-market-switcher-gold"
          onClick={() => handleSwitchMarket('gold')}
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
            activeMarket === 'gold'
              ? 'goldprice-panel-gold border-[#DFBE6F]/70 ring-1 ring-[#DFBE6F]/35 shadow-[0_10px_28px_rgba(201,162,75,0.18)]'
              : 'goldprice-panel border-white/10 hover:border-[#C9A24B]/45 opacity-85 hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AssetMiniIcon symbol="XAU/USD" size={28} className="shrink-0" />
            <div className="text-start min-w-0">
              <div className="text-sm font-black text-[#F8E7B9] truncate">
                {isAr ? 'الذهب — Gold' : 'Gold — الذهب'}
              </div>
              <div className="text-[11px] text-[#B0B5BF] truncate">
                {isAr ? 'الأسعار في مصر والعالم (الافتراضي)' : 'Egypt & Global Spot (Default)'}
              </div>
            </div>
          </div>
          <div dir="ltr" className="text-end shrink-0">
            <div className="text-sm font-black text-[#F5F6F8] font-mono tabular-nums">
              {xauPrice > 0 ? `$${xauPrice.toFixed(2)}` : '—'}
            </div>
            <div className={`text-[10.5px] font-bold ${(xau?.changePercent ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {xauPrice > 0 ? `${(xau?.changePercent ?? 0) >= 0 ? '+' : ''}${(xau?.changePercent ?? 0).toFixed(2)}%` : 'XAU/USD'}
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'silver'}
          data-testid="desktop-market-switcher-silver"
          onClick={() => handleSwitchMarket('silver')}
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
            activeMarket === 'silver'
              ? 'bg-gradient-to-br from-[#1B1F28] via-[#12151C] to-[#0B0D12] border-[#C8D0DC]/65 ring-1 ring-[#C8D0DC]/35 shadow-[0_10px_28px_rgba(200,208,220,0.12)]'
              : 'goldprice-panel border-white/10 hover:border-[#C8D0DC]/45 opacity-85 hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <AssetMiniIcon symbol="XAG/USD" size={28} className="shrink-0" />
            <div className="text-start min-w-0">
              <div className="text-sm font-black text-[#F5F6F8] truncate">
                {isAr ? 'الفضة — Silver' : 'Silver — الفضة'}
              </div>
              <div className="text-[11px] text-[#B0B5BF] truncate">
                {isAr ? 'عيارات الفضة (999–800) والسبائك' : 'Silver Purities (999–800) & Bars'}
              </div>
            </div>
          </div>
          <div dir="ltr" className="text-end shrink-0">
            <div className="text-sm font-black text-[#F5F6F8] font-mono tabular-nums">
              {xagPrice > 0 ? `$${xagPrice.toFixed(2)}` : '—'}
            </div>
            <div className={`text-[10.5px] font-bold ${(xag?.changePercent ?? 0) >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {xagPrice > 0 ? `${(xag?.changePercent ?? 0) >= 0 ? '+' : ''}${(xag?.changePercent ?? 0).toFixed(2)}%` : 'XAG/USD'}
            </div>
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeMarket === 'forex'}
          data-testid="desktop-market-switcher-forex"
          onClick={() => handleSwitchMarket('forex')}
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 cursor-pointer transition-all ${
            activeMarket === 'forex'
              ? 'bg-gradient-to-br from-[#0F1E1A] via-[#0D1415] to-[#090C0E] border-emerald-400/60 ring-1 ring-emerald-400/35 shadow-[0_10px_28px_rgba(16,185,129,0.14)]'
              : 'goldprice-panel border-white/10 hover:border-emerald-400/45 opacity-85 hover:opacity-100'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <Globe className="w-4 h-4 text-emerald-300" />
            </span>
            <div className="text-start min-w-0">
              <div className="text-sm font-black text-emerald-200 truncate">
                {isAr ? 'أسعار الفوركس | Forex' : 'Forex Exchange Rates'}
              </div>
              <div className="text-[11px] text-[#B0B5BF] truncate">
                {isAr ? 'USD/EGP وEUR/EGP وأزواج العملات' : 'USD/EGP, EUR/EGP & Major Pairs'}
              </div>
            </div>
          </div>
          <div dir="ltr" className="text-end shrink-0">
            <div className="text-sm font-black text-[#F5F6F8] font-mono tabular-nums">
              {usdEgpPrice > 0 ? usdEgpPrice.toFixed(2) : '—'}
            </div>
            <div className="text-[10.5px] font-bold text-emerald-400">
              USD/EGP
            </div>
          </div>
        </button>
      </div>

      {/* Moved Compact Disclaimer Strip Directly Above the Market Prices Dashboard */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid="desktop-market-disclaimer-bar"
        className="rounded-2xl bg-[#0D0E12] border border-[#C9A24B]/28 px-4 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2 text-xs"
      >
        <div className="flex items-center gap-2 font-bold text-[#DFBE6F] shrink-0">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>{taxDisclaimerText}</span>
        </div>
        <div className="flex items-center gap-1.5 text-[11.5px] text-[#D4D7DE]">
          <Info className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
          <span>
            {isAr
              ? 'الأسعار المعروضة هي الأسعار الرسمية العالمية، وقد تزيد الأسعار المحلية بمبلغ من 100 إلى 250 جنيهًا نتيجة الفجوة السعرية التي تضيفها الصاغة.'
              : 'Displayed rates reflect official global spot benchmarks; local retail prices may vary due to local market spread.'}
          </span>
        </div>
      </div>

      {/* Active Market Dashboard Body (ZERO Reload / ZERO Navigation) */}
      {activeMarket === 'silver' ? (
        <section className="goldprice-panel p-5">
          <HomeSilverDashboardPanel
            selectedCountrySlug="egypt"
            onNavigateSilverPage={() => onNavigate?.('/silver-prices/egypt')}
          />
        </section>
      ) : activeMarket === 'forex' ? (
        <section className="goldprice-panel p-5">
          <HomeForexDashboardPanel
            onOpenAssetDetails={onOpenAssetDetails}
            onNavigateForexPage={() => onNavigate?.('/forex')}
          />
        </section>
      ) : (
        <section
          dir="ltr"
          className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch"
        >
          {/* Left Column: Egypt Gold Table 24K..9K */}
          <div className="lg:col-span-5 xl:col-span-4 flex flex-col min-w-0">
            <EgyptGoldPricesTable onNavigateToEgypt={onNavigateToEgypt} />
          </div>

          {/* Center Column: Interactive Gold Chart */}
          <div className="lg:col-span-7 xl:col-span-5 flex flex-col min-w-0">
            <InteractiveGoldChart onOpenAssetDetails={onOpenAssetDetails} />
          </div>

          {/* Right Column: Live Gold & Silver Spot Price Card */}
          <div className="lg:col-span-12 xl:col-span-3 flex flex-col min-w-0">
            <LiveGoldSpotCard
              onOpenDetails={() => onOpenAssetDetails('XAU/USD')}
              onOpenSilverDetails={() => onOpenAssetDetails('XAG/USD')}
            />
          </div>
        </section>
      )}

      {/* Localized internal SEO links mesh */}
      <div className="w-full max-w-full min-w-0 overflow-hidden">
        <SeoInternalLinksMesh onNavigate={onNavigate} />
      </div>
    </div>
  );
};
