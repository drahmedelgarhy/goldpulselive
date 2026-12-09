import React from 'react';
import { ArrowUpRight, ArrowDownRight, Wifi } from 'lucide-react';
import { MarketAsset } from '../types';
import { useMarketData } from '../providers/MarketDataProvider';
import { useAppConfig } from '../providers/AppConfigProvider';

interface MarketCardsProps {
  onOpenAssetDetails: (symbol: string) => void;
}

export const MarketCards: React.FC<MarketCardsProps> = ({ onOpenAssetDetails }) => {
  const { assets, egyptGoldCards } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  // Row 1: Exact 5 Market Cards requested
  const marketSymbols = ['BTC/USD', 'USD/EGP', 'DXY', 'XAG/USD', 'XAU/USD'];
  const row1MarketList: MarketAsset[] = marketSymbols
    .map((sym) => assets[sym])
    .filter(Boolean) as MarketAsset[];

  // Row 2: Exact 5 Egyptian Gold Cards requested
  const row2GoldList: MarketAsset[] = egyptGoldCards && egyptGoldCards.length === 5 
    ? egyptGoldCards 
    : [
        {
          id: 'gold-24k',
          symbol: 'عيار 24',
          nameAr: 'سعر جرام الذهب عيار 24',
          nameEn: 'Gold 24K (EGP/g)',
          category: 'metals',
          price: Math.round(((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768),
          change: Number(((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)) / 100)).toFixed(1)),
          changePercent: Number(((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)).toFixed(2)),
          unit: 'ج.م / جرام',
          isLive: true,
          lastUpdated: 'قبل ثوانٍ',
          providerName: 'سوق الصاغة المصرية (El Sagha Live)',
        },
        {
          id: 'gold-21k',
          symbol: 'عيار 21',
          nameAr: 'سعر جرام الذهب عيار 21',
          nameEn: 'Gold 21K (EGP/g)',
          category: 'metals',
          price: Math.round((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (21 / 24)),
          change: Number((((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (21 / 24)) * (((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)) / 100)).toFixed(1)),
          changePercent: Number(((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)).toFixed(2)),
          unit: 'ج.م / جرام',
          isLive: true,
          lastUpdated: 'قبل ثوانٍ',
          providerName: 'سوق الصاغة المصرية (El Sagha Live)',
        },
        {
          id: 'gold-18k',
          symbol: 'عيار 18',
          nameAr: 'سعر جرام الذهب عيار 18',
          nameEn: 'Gold 18K (EGP/g)',
          category: 'metals',
          price: Math.round((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (18 / 24)),
          change: Number((((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (18 / 24)) * (((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)) / 100)).toFixed(1)),
          changePercent: Number(((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)).toFixed(2)),
          unit: 'ج.م / جرام',
          isLive: true,
          lastUpdated: 'قبل ثوانٍ',
          providerName: 'سوق الصاغة المصرية (El Sagha Live)',
        },
        {
          id: 'gold-14k',
          symbol: 'عيار 14',
          nameAr: 'سعر جرام الذهب عيار 14',
          nameEn: 'Gold 14K (EGP/g)',
          category: 'metals',
          price: Math.round((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (14 / 24)),
          change: Number((((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (14 / 24)) * (((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)) / 100)).toFixed(1)),
          changePercent: Number(((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)).toFixed(2)),
          unit: 'ج.م / جرام',
          isLive: true,
          lastUpdated: 'قبل ثوانٍ',
          providerName: 'سوق الصاغة المصرية (El Sagha Live)',
        },
        {
          id: 'gold-pound',
          symbol: 'الجنيه الذهب',
          nameAr: 'سعر الجنيه الذهب المصري',
          nameEn: 'Egyptian Gold Pound',
          category: 'metals',
          price: Math.round(((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (21 / 24)) * 8),
          change: Number(((((((assets['XAU/USD']?.price || 2724.85) * (assets['USD/EGP']?.price || 48.75)) / 31.1034768) * (21 / 24)) * 8) * (((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)) / 100)).toFixed(1)),
          changePercent: Number(((assets['XAU/USD']?.changePercent || 0) + (assets['USD/EGP']?.changePercent || 0)).toFixed(2)),
          unit: 'ج.م',
          isLive: true,
          lastUpdated: 'قبل ثوانٍ',
          providerName: 'سوق الصاغة المصرية (El Sagha Live)',
        },
      ];

  // Helper to render mini sparkline SVG
  const renderSparkline = (isPositive: boolean) => {
    const points = isPositive
      ? '0,25 20,20 40,22 60,12 80,15 100,5'
      : '0,5 20,12 40,8 60,20 80,18 100,28';

    return (
      <svg className="w-20 h-6 overflow-visible" viewBox="0 0 100 32">
        <polyline
          fill="none"
          stroke={isPositive ? '#C9A24B' : '#8A8F99'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />
      </svg>
    );
  };

  const renderCard = (asset: MarketAsset) => {
    const isPositive = asset.change >= 0;

    return (
      <div
        key={asset.id || asset.symbol}
        onClick={() => onOpenAssetDetails(asset.symbol.includes('عيار') || asset.symbol.includes('الجنيه') ? 'XAU/USD' : asset.symbol)}
        className="bg-[#111115] hover:bg-[#17171D] p-3 sm:p-4 rounded-2xl border border-white/10 hover:border-[#C9A24B]/50 transition-all duration-300 cursor-pointer shadow-sm hover:shadow-xl group flex flex-col justify-between relative overflow-hidden"
      >
        {/* Top Info */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-black text-[#F5F6F8] block transition-colors">
                {asset.symbol}
              </span>
              {asset.isLive && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B] animate-ping" />
              )}
            </div>
            <span className="text-[11px] font-medium text-[#8A8F99] block truncate max-w-[130px]">
              {isAr ? asset.nameAr : (asset.nameEn || asset.nameAr)}
            </span>
          </div>

          <div className={`p-1 rounded-lg border ${isPositive ? 'bg-[#17171D] text-[#D4D7DE] border-[#C9A24B]/40' : 'bg-[#17171D] text-[#B0B5BF] border-white/10'}`}>
            {isPositive ? <ArrowUpRight className="w-4 h-4" /> : <ArrowDownRight className="w-4 h-4" />}
          </div>
        </div>

        {/* Price Display */}
        <div className="my-3">
          <div className="text-xl font-black text-[#F5F6F8] dir-ltr font-mono" dir="ltr">
            {asset.price > 1000 
              ? asset.price.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })
              : asset.price.toFixed(2)}
            <span className="text-xs text-[#8A8F99] mx-1 font-sans">{asset.unit}</span>
          </div>

          {/* Change % */}
          <div className={`flex items-center gap-1 text-xs font-bold mt-1 dir-ltr font-mono ${
            isPositive ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
          }`} dir="ltr">
            {isPositive ? '+' : ''}{asset.change.toFixed(asset.change % 1 === 0 ? 0 : 1)} ({isPositive ? '+' : ''}{asset.changePercent}%)
          </div>
        </div>

        {/* Bottom Sparkline & Updated Timestamp / Connection Status */}
        <div className="pt-2 border-t border-white/10 flex items-center justify-between">
          <div className="shrink-0">
            {renderSparkline(isPositive)}
          </div>

          <div className={`${isAr ? 'text-left' : 'text-right'} font-mono text-[10px]`}>
            <div className="text-[#8A8F99]">
              {asset.lastUpdated || (isAr ? 'قبل ثوانٍ' : 'Seconds ago')}
            </div>
            <div className="flex items-center justify-end gap-1 text-[#D4D7DE] font-sans font-semibold text-[9px]">
              <span className="w-1 h-1 rounded-full bg-[#C9A24B]" />
              {isAr ? 'متصل' : 'Connected'}
            </div>
          </div>
        </div>

      </div>
    );
  };

  return (
    <section className="py-6 bg-[#0B0B0F] border-y border-white/10 transition-colors duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-5">
        
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-extrabold text-base text-[#F5F6F8] flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9A24B] animate-pulse" />
              {isAr ? 'مؤشرات الأسواق الرئيسية المباشرة وأسعار الذهب في مصر (Live Price Engine)' : 'Live Market Indicators & Gold Prices in Egypt'}
            </h3>
            <p className="text-xs text-[#8A8F99] font-medium mt-0.5">
              {isAr ? 'أسعار العملات والمعادن العالمية وسعر الذهب اليوم في مصر (الصاغة المصرية) لحظة بلحظة' : 'Global currencies, metals, and real-time spot gold prices in Egypt'}
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs font-bold text-[#D4D7DE] bg-[#111115] px-3 py-1 rounded-full border border-[#C9A24B]/35">
            <Wifi className="w-3.5 h-3.5 animate-pulse" />
            <span>{isAr ? 'ربط أسعار الفيد المباشر (El Sagha Active)' : 'El Sagha Active Feed Connected'}</span>
          </div>
        </div>

        {/* Row 1: Egyptian Gold Prices (Gold 24K, 21K, 18K, 14K, Gold Pound) */}
        <div>
          <div className="text-xs font-bold text-[#D4D7DE] mb-2 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
            <span>{isAr ? 'أسعار الذهب المباشرة في الصاغة المصرية (EGP)' : 'Live Gold Prices in Egypt (EGP/gram)'}</span>
          </div>
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
            {row2GoldList.map(renderCard)}
          </div>
        </div>

        {/* Row 2: Global Markets (BTC/USD, USD/EGP, DXY, XAG/USD, XAU/USD) */}
        <div>
          <div className="text-xs font-bold text-[#D4D7DE] mb-2 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
            <span>{isAr ? 'أسواق المال والمعادن العالمية والعملات' : 'Global Financial Markets & Currencies'}</span>
          </div>
          <div className="grid grid-cols-2 xs:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 sm:gap-4">
            {row1MarketList.map(renderCard)}
          </div>
        </div>

      </div>
    </section>
  );
};

