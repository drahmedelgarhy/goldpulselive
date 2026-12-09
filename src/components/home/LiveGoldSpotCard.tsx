import React, { useState } from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { RefreshCw, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';

interface LiveGoldSpotCardProps {
  onOpenDetails?: () => void;
  onOpenSilverDetails?: () => void;
}

export const LiveGoldSpotCard: React.FC<LiveGoldSpotCardProps> = ({
  onOpenDetails,
  onOpenSilverDetails,
}) => {
  const { assets, liveMarketAssets, lastUpdated, refreshData } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [isRefreshing, setIsRefreshing] = useState(false);

  const detailedGold = liveMarketAssets.find((a) => a.symbol === 'XAU/USD');
  const detailedSilver = liveMarketAssets.find((a) => a.symbol === 'XAG/USD');
  const silverBasic = assets['XAG/USD'];
  const silverPrice = detailedSilver?.price ?? silverBasic?.price ?? 0;
  const silverPct = detailedSilver?.changePercent ?? silverBasic?.changePercent ?? 0;
  const gold = assets['XAU/USD'] || {
    price: 2739.8,
    change: 22.9,
    changePercent: 0.84,
  };

  const price = detailedGold?.price ?? gold.price ?? 2739.8;
  const changePct = detailedGold?.changePercent ?? gold.changePercent ?? 0.84;
  const changeAbs = detailedGold?.change ?? gold.change ?? Number(((price * changePct) / 100).toFixed(2));
  const isUp = changePct >= 0;
  const absPct = Math.abs(changePct).toFixed(2);
  const absDelta = Math.abs(changeAbs).toFixed(2);

  const handleRefresh = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsRefreshing(true);
    try {
      await refreshData();
    } finally {
      setTimeout(() => setIsRefreshing(false), 600);
    }
  };

  const formattedTime = lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const basicSparkline = assets['XAU/USD']?.sparkline;
  const hasRealSparkline = Array.isArray(basicSparkline) && basicSparkline.length >= 4;
  const spark = hasRealSparkline ? (basicSparkline as number[]) : [];

  const min = spark.length ? Math.min(...spark) : 0;
  const max = spark.length ? Math.max(...spark) : 1;
  const range = max - min || 1;
  const pts = spark.length
    ? spark
        .map((v, i) => {
          const x = (i / (spark.length - 1)) * 120;
          const y = 52 - ((v - min) / range) * 42 - 5;
          return `${x.toFixed(1)},${y.toFixed(1)}`;
        })
        .join(' ')
    : '';
  const area = pts ? `${pts} 120,56 0,56` : '';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      onClick={onOpenDetails}
      className="goldprice-panel-gold p-4 sm:p-5 flex-1 flex flex-col justify-between cursor-pointer group hover:brightness-105 transition-all min-w-0"
    >
      {/* Top Header with 3D Gold Ingot */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#C9A24B]/25">
        <div className="flex items-center gap-2 min-w-0">
          <AssetMiniIcon symbol="XAU/USD" size={28} className="shrink-0" />
          <span className="text-base font-black text-[#F5F6F8] truncate">
            {isAr ? 'سعر الذهب الآن' : 'Gold Price Now'}
          </span>
        </div>
        <span className="text-[11px] font-bold text-[#D4D7DE] bg-[#111115] border border-white/15 px-2.5 py-0.5 rounded-full font-mono shrink-0">
          XAU/USD
        </span>
      </div>

      {/* Main Price + Mini Area Sparkline */}
      <div className="my-4 flex items-center justify-between gap-3" dir="ltr">
        <div className="min-w-0">
          <div className="text-2xl xl:text-[30px] font-semibold text-[#F5F6F8] gp-num gp-num-primary tabular-nums font-sans group-hover:text-[#E6CE8A] transition-colors">
            {price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div dir={isAr ? 'rtl' : 'ltr'} className="text-xs font-bold text-[#B0B5BF] mt-1">
            {isAr ? 'دولار / أونصة' : 'USD / Troy Ounce'}
          </div>
        </div>

        {/* Verified Sparkline or Clean Baseline */}
        {hasRealSparkline ? (
          <svg width="96" height="54" viewBox="0 0 120 56" className="shrink-0 overflow-visible" aria-hidden="true">
            <defs>
              <linearGradient id="spotCardGoldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#C9A24B" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#C9A24B" stopOpacity="0" />
              </linearGradient>
            </defs>
            <polygon points={area} fill="url(#spotCardGoldGrad)" />
            <polyline
              points={pts}
              fill="none"
              stroke="#DFBE6F"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : (
          <div className="shrink-0 flex flex-col items-end justify-center gap-1.5 w-[96px]" aria-hidden="true">
            <svg width="96" height="24" viewBox="0 0 96 24" className="overflow-visible">
              <line x1="0" y1="12" x2="96" y2="12" stroke="rgba(212,215,222,0.28)" strokeWidth="1.5" strokeDasharray="3 3" />
              <circle cx="92" cy="12" r="3" fill="#C9A24B" />
            </svg>
            <span dir={isAr ? 'rtl' : 'ltr'} className="text-[9.5px] font-bold text-[#8A8F99] whitespace-nowrap">
              {isAr ? 'بانتظار نقاط الرسم' : 'Awaiting plot pts'}
            </span>
          </div>
        )}
      </div>

      {/* Gold / Silver Change Pill */}
      <div
        dir="ltr"
        className={`w-full py-2 px-3 rounded-xl flex items-center justify-center gap-2 font-black text-xs sm:text-[13px] tabular-nums font-sans border ${
          isUp
            ? 'bg-[#16130C] text-[#E6CE8A] border-[#C9A24B]/45'
            : 'bg-[#141418] text-[#D4D7DE] border-white/25'
        }`}
      >
        {isUp ? <ArrowUpRight className="w-4 h-4 shrink-0" /> : <ArrowDownRight className="w-4 h-4 shrink-0" />}
        <span>
          {isUp ? '+' : '-'}
          {absPct}% ({isUp ? '+' : '-'}
          {absDelta})
        </span>
      </div>

      {/* Live Silver Spot Companion Row */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (onOpenSilverDetails) onOpenSilverDetails();
        }}
        className="mt-2.5 w-full px-3 py-2 rounded-xl bg-[#111115]/95 hover:bg-[#171820] border border-white/12 hover:border-[#C9A24B]/45 flex items-center justify-between gap-2 cursor-pointer transition"
      >
        <span className="flex items-center gap-2 min-w-0">
          <AssetMiniIcon symbol="XAG/USD" size={20} className="shrink-0" />
          <span className="text-xs font-extrabold text-[#D4D7DE] truncate">
            {isAr ? 'سعر الفضة العالمي (XAG)' : 'Global Silver (XAG)'}
          </span>
        </span>
        <span dir="ltr" className="flex items-center gap-1.5 font-mono text-xs font-black text-[#F5F6F8] shrink-0">
          <span>{silverPrice > 0 ? `$${silverPrice.toFixed(2)}` : '—'}</span>
          {silverPrice > 0 && (
            <span className={silverPct >= 0 ? 'text-emerald-400 text-[10.5px]' : 'text-rose-400 text-[10.5px]'}>
              {silverPct >= 0 ? '+' : ''}
              {silverPct.toFixed(2)}%
            </span>
          )}
        </span>
      </button>

      {/* Bottom Timestamp + Refresh Action */}
      <div className="pt-3 mt-3 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-[#B0B5BF]">
        <span>
          {isAr
            ? `آخر تحديث: اليوم ${formattedTime} (بتوقيت القاهرة)`
            : `Updated: Today ${formattedTime} (Cairo)`}
        </span>
        <button
          type="button"
          onClick={handleRefresh}
          aria-label={isAr ? 'تحديث السعر' : 'Refresh rate'}
          className="p-1.5 rounded-lg bg-[#111115] border border-white/15 hover:border-[#C9A24B]/60 text-[#DFBE6F] transition cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
        </button>
      </div>
    </div>
  );
};
