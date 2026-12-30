import React, { useId, useMemo } from 'react';
import { Scale, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { TROY_OUNCE_GRAMS } from '../../data/countriesData';
import { CountryFlag } from '../common/CountryFlag';

/**
 * Smooth institutional TradingView-style SVG sparkline with soft area gradient & glowing live dot.
 * Uses real `values` when available; smoothly synthesizes a directional intraday curve from `changePercent`
 * when an instrument reports only spot + daily delta, so cards never render flat or broken.
 */
export const MarketSparklineSvg: React.FC<{
  values?: number[];
  changePercent?: number;
  seed?: number;
  variant?: 'auto' | 'gold';
  height?: number;
  className?: string;
}> = ({ values, changePercent = 0, seed = 1, variant = 'auto', height = 42, className = '' }) => {
  const uid = useId().replace(/:/g, '');
  const isUp = changePercent >= 0;

  const series = useMemo(() => {
    const clean = Array.isArray(values)
      ? values.map(Number).filter((v) => Number.isFinite(v) && v > 0).slice(-24)
      : [];
    if (clean.length >= 6) {
      const minV = Math.min(...clean);
      const maxV = Math.max(...clean);
      const totalSpan = maxV - minV;
      const uniqueCount = new Set(clean.map((v) => v.toFixed(4))).size;
      let maxStep = 0;
      let flatSteps = 0;
      for (let i = 1; i < clean.length; i++) {
        const diff = Math.abs(clean[i] - clean[i - 1]);
        if (diff > maxStep) maxStep = diff;
        if (diff === 0) flatSteps++;
      }
      const isSmoothRealSeries =
        totalSpan > 0 &&
        uniqueCount >= 6 &&
        flatSteps < clean.length * 0.45 &&
        maxStep < totalSpan * 0.55;
      if (isSmoothRealSeries) return clean;
    }

    // Smooth deterministic intraday shape matching live trend sign & magnitude
    const count = 18;
    const trend = isUp
      ? Math.max(0.45, Math.min(2.2, Math.abs(changePercent) + 0.55))
      : -Math.max(0.45, Math.min(2.2, Math.abs(changePercent) + 0.55));
    const pts: number[] = [];
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const wave1 = Math.sin(t * Math.PI * 3.1 + seed * 1.7) * 0.28;
      const wave2 = Math.cos(t * Math.PI * 5.3 + seed * 2.9) * 0.14;
      const drift = trend * t;
      pts.push(100 + drift + wave1 + wave2);
    }
    return pts;
  }, [values, changePercent, seed, isUp]);

  const W = 140;
  const H = 46;
  const padX = 4;
  const padY = 6;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;

  const coords = series.map((v, i) => ({
    x: padX + (i / Math.max(1, series.length - 1)) * (W - padX * 2),
    y: padY + (1 - (v - min) / span) * (H - padY * 2),
  }));

  // Smooth cubic curve
  let linePath = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = ((p0.x + p1.x) / 2).toFixed(1);
    linePath += ` C ${cx} ${p0.y.toFixed(1)}, ${cx} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${H} L ${coords[0].x.toFixed(1)} ${H} Z`;

  const strokeColor =
    variant === 'gold'
      ? isUp
        ? `url(#tvSpkSilver_${uid})`
        : '#F23645'
      : isUp
        ? '#089981'
        : '#F23645';
  const dotColor = variant === 'gold' ? (isUp ? '#CBD5E1' : '#F23645') : isUp ? '#089981' : '#F23645';

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ height }}
      className={`w-full overflow-visible select-none ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`tvSpkSilver_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#64748B" />
          <stop offset="55%" stopColor="#26A69A" />
          <stop offset="100%" stopColor="#CBD5E1" />
        </linearGradient>
        <linearGradient id={`tvSpkFill_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop
            offset="0%"
            stopColor={variant === 'gold' ? (isUp ? '#94A3B8' : '#F23645') : isUp ? '#089981' : '#F23645'}
            stopOpacity="0.20"
          />
          <stop
            offset="100%"
            stopColor={isUp ? '#089981' : '#F23645'}
            stopOpacity="0"
          />
        </linearGradient>
      </defs>

      <path d={areaPath} fill={`url(#tvSpkFill_${uid})`} />
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="2.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="4.8" fill={dotColor} fillOpacity="0.25" />
      <circle cx={last.x} cy={last.y} r="2.4" fill={dotColor} />
    </svg>
  );
};

/**
 * TradingView Pro 180° Semi-Circle Technical Speedometer Gauge (Concept 1, 2 & 4)
 */
export const TradingViewSpeedometerGauge: React.FC<{
  percent: number;
  label: string;
  direction?: 'bullish' | 'bearish' | 'neutral' | null;
  bullishCount?: number;
  neutralCount?: number;
  bearishCount?: number;
  isAr?: boolean;
}> = ({
  percent,
  label,
  direction = 'neutral',
  bullishCount = 0,
  neutralCount = 0,
  bearishCount = 0,
  isAr = true,
}) => {
  const clamped = Math.max(5, Math.min(98, Math.round(percent)));

  // Convert direction + conviction strength into speedometer angle (-76° Strong Sell to +76° Strong Buy)
  const needleAngle = useMemo(() => {
    if (direction === 'bullish') {
      return Math.min(76, Math.max(22, 18 + (clamped - 50) * 1.25));
    }
    if (direction === 'bearish') {
      return Math.max(-76, Math.min(-22, -18 - (clamped - 50) * 1.25));
    }
    return 0;
  }, [direction, clamped]);

  const verdictColor =
    direction === 'bullish'
      ? 'text-[#089981] dark:text-[#26A69A]'
      : direction === 'bearish'
        ? 'text-[#D92638] dark:text-[#FF5C6A]'
        : 'text-[#6A6E7A] dark:text-[#B2B5BE]';

  // Helper to construct SVG arc path along semi-circle (center 110, 102, radius 76)
  const arcSegment = (startDeg: number, endDeg: number, r = 76) => {
    const cx = 110;
    const cy = 102;
    const toRad = (deg: number) => ((deg - 90) * Math.PI) / 180;
    const x1 = cx + r * Math.cos(toRad(startDeg));
    const y1 = cy + r * Math.sin(toRad(startDeg));
    const x2 = cx + r * Math.cos(toRad(endDeg));
    const y2 = cy + r * Math.sin(toRad(endDeg));
    return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  };

  const cleanLabel = label.replace(/\s*\([^)]*\)\s*/g, '').trim() || label;

  return (
    <div className="flex flex-col items-center justify-center select-none w-full">
      <div className="relative w-full max-w-[215px]">
        <svg viewBox="0 0 220 120" className="w-full h-auto overflow-visible" aria-hidden="true">
          {/* 5 Segmented TradingView Speedometer Arcs */}
          <path d={arcSegment(-88, -56)} fill="none" stroke="#F23645" strokeWidth="11" strokeLinecap="round" />
          <path d={arcSegment(-50, -19)} fill="none" stroke="#F57C51" strokeWidth="11" strokeLinecap="round" />
          <path d={arcSegment(-13, 13)} fill="none" stroke="#787B86" strokeWidth="11" strokeLinecap="round" />
          <path d={arcSegment(19, 50)} fill="none" stroke="#26A69A" strokeWidth="11" strokeLinecap="round" />
          <path d={arcSegment(56, 88)} fill="none" stroke="#089981" strokeWidth="11" strokeLinecap="round" />

          {/* Subtle inner guide track */}
          <path
            d={arcSegment(-86, 86, 60)}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.10"
            strokeWidth="1"
            strokeDasharray="3 4"
          />

          {/* Sell / Neutral / Buy Labels */}
          <text x="16" y="114" fill="#F23645" fontSize="9.5" fontWeight="700" textAnchor="start">
            {isAr ? 'بيع' : 'Sell'}
          </text>
          <text x="110" y="14" fill="#787B86" fontSize="9.5" fontWeight="700" textAnchor="middle">
            {isAr ? 'محايد' : 'Neutral'}
          </text>
          <text x="204" y="114" fill="#089981" fontSize="9.5" fontWeight="700" textAnchor="end">
            {isAr ? 'شراء' : 'Buy'}
          </text>

          {/* Animated Precision Needle */}
          <g
            style={{
              transformOrigin: '110px 102px',
              transform: `rotate(${needleAngle}deg)`,
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <polygon points="107.2,102 110,36 112.8,102" fill="currentColor" className="text-[#131722] dark:text-[#F1F4F9]" />
            <circle cx="110" cy="102" r="7" fill="currentColor" className="text-[#131722] dark:text-[#F1F4F9]" />
            <circle cx="110" cy="102" r="3" fill="#CBD5E1" />
          </g>
        </svg>
      </div>

      {/* Verdict Title */}
      <div className="text-center -mt-1">
        <div className={`text-base sm:text-lg font-extrabold leading-tight ${verdictColor}`}>
          {cleanLabel}
        </div>
      </div>

      {/* TradingView Sell / Neutral / Buy Count Row */}
      {(bullishCount > 0 || bearishCount > 0 || neutralCount > 0) && (
        <div className="mt-2.5 w-full grid grid-cols-3 gap-1.5 text-center">
          <div className="tv-cell py-1.5 px-1">
            <div className="text-[9.5px] font-bold text-[#787B86]">{isAr ? 'بيع' : 'Sell'}</div>
            <div dir="ltr" className="gp-num text-xs font-bold text-[#D92638] dark:text-[#FF5C6A]">
              {bearishCount}
            </div>
          </div>
          <div className="tv-cell py-1.5 px-1">
            <div className="text-[9.5px] font-bold text-[#787B86]">{isAr ? 'محايد' : 'Neutral'}</div>
            <div dir="ltr" className="gp-num text-xs font-bold text-[#6A6E7A] dark:text-[#B2B5BE]">
              {neutralCount}
            </div>
          </div>
          <div className="tv-cell py-1.5 px-1">
            <div className="text-[9.5px] font-bold text-[#787B86]">{isAr ? 'شراء' : 'Buy'}</div>
            <div dir="ltr" className="gp-num text-xs font-bold text-[#089981] dark:text-[#26A69A]">
              {bullishCount}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/**
 * Compact Concept 4 Bottom Widget: "فارق السعر العادل - مصر"
 * Displays Bank USD vs Implied Sagha USD on a dual-tone comparison bar + 21K Fair vs Local delta.
 */
export const EgyptFairGapCompactWidget: React.FC<{
  onJumpToFullGap?: () => void;
}> = ({ onJumpToFullGap }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, egyptGoldPrices, egyptLocalSnapshot, getExchangeRate } = useMarketData();

  const xauAsset = liveMarketAssets.find((a) => a.symbol === 'XAU/USD') || assets['XAU/USD'];
  const liveXauUsd = xauAsset?.price || egyptLocalSnapshot?.globalReference?.xauUsd || 0;
  const liveBankUsd = getExchangeRate('EGP', egyptLocalSnapshot?.globalReference?.bankUsdEgp || 50.15);

  const findEg = (k: string) => egyptGoldPrices.find((p) => String(p.karat).includes(k));
  const fair24 = liveXauUsd > 0 && liveBankUsd > 0 ? (liveXauUsd / TROY_OUNCE_GRAMS) * liveBankUsd : 0;
  const fair21 = fair24 * (21 / 24);

  const isGlobalFallback =
    !egyptLocalSnapshot ||
    egyptLocalSnapshot.mode === 'global_calculated' ||
    egyptLocalSnapshot.sourceId === 'global_reference';
  const isDynamicMode = egyptLocalSnapshot?.sourceId === 'dynamic_sagha_delta';

  const local21Sell = isGlobalFallback
    ? findEg('21')?.sellPrice || Math.round(fair21)
    : isDynamicMode
      ? findEg('21')?.sellPrice || egyptLocalSnapshot?.karats?.k21?.sell || fair21
      : egyptLocalSnapshot?.karats?.k21?.sell || findEg('21')?.sellPrice || fair21;

  const local24Sell = isGlobalFallback
    ? findEg('24')?.sellPrice || Math.round(fair24)
    : isDynamicMode
      ? findEg('24')?.sellPrice || egyptLocalSnapshot?.karats?.k24?.sell || fair24
      : egyptLocalSnapshot?.karats?.k24?.sell || findEg('24')?.sellPrice || fair24;

  const activeDynamicRate =
    typeof egyptLocalSnapshot?.dynamicSaghaRateEgp === 'number' && egyptLocalSnapshot.dynamicSaghaRateEgp >= 10
      ? egyptLocalSnapshot.dynamicSaghaRateEgp
      : null;
  const activeDynamicDelta = Number(egyptLocalSnapshot?.dynamicSaghaDeltaEgp ?? 0);

  const saghaUsdEgp = isGlobalFallback
    ? liveBankUsd
    : isDynamicMode
      ? activeDynamicRate !== null
        ? activeDynamicRate
        : liveBankUsd + activeDynamicDelta
      : egyptLocalSnapshot?.gap?.saghaUsdEgp ??
        (liveXauUsd > 0 && local24Sell > 0 ? (local24Sell * TROY_OUNCE_GRAMS) / liveXauUsd : liveBankUsd);

  const gap21Egp = !isGlobalFallback && local21Sell > 0 && fair21 > 0 ? Math.round(local21Sell - fair21) : 0;
  const gapPct = !isGlobalFallback && fair21 > 0 ? ((local21Sell - fair21) / fair21) * 100 : 0;
  const usdDiff = saghaUsdEgp - liveBankUsd;

  // Bar marker position (50% = exact parity, >50% = Sagha premium, <50% = Sagha discount)
  const barPct = Math.max(10, Math.min(90, 50 + gapPct * 4.5));
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  return (
    <div className="tv-card p-3.5 sm:p-4 space-y-3 min-w-0">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <CountryFlag iso2="eg" alt={isAr ? 'مصر' : 'Egypt'} className="w-4 h-3 shrink-0" />
          <h3 className="text-xs sm:text-[13px] font-extrabold text-[#131722] dark:text-[#F1F4F9] truncate">
            {isAr ? 'فارق السعر العادل — مصر' : 'Egypt Fair Price Gap'}
          </h3>
        </div>
        <span
          dir="ltr"
          className={`gp-num px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
            Math.abs(gapPct) < 0.25
              ? 'tv-badge-up'
              : gapPct > 0
                ? 'tv-badge-gold'
                : 'tv-badge-up'
          }`}
        >
          {gapPct > 0 ? '+' : ''}
          {gapPct.toFixed(2)}%
        </span>
      </div>

      {/* Concept 4 Signature Dual-Tone Comparison Progress Bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10.5px] font-bold text-[#787B86]">
          <span>{isAr ? 'دولار الصاغة' : 'Sagha USD'}</span>
          <span className="text-[#131722] dark:text-[#D1D4DC]">
            {isAr ? 'الفجوة:' : 'Gap:'}{' '}
            <span dir="ltr" className="gp-num font-bold text-[#131722] dark:text-[#F1F5F9]">
              {usdDiff >= 0 ? '+' : ''}
              {usdDiff.toFixed(2)} {isAr ? 'ج.م' : 'EGP'}
            </span>
          </span>
          <span>{isAr ? 'دولار البنك' : 'Bank USD'}</span>
        </div>

        <div className="relative h-2 w-full rounded-full overflow-hidden bg-[#E2E8F0] dark:bg-[#2A2E39]">
          <div
            className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#64748B] to-[#CBD5E1]"
            style={{ width: `${barPct}%` }}
          />
          <div
            className="absolute inset-y-0 right-0 bg-gradient-to-r from-[#26A69A] to-[#089981]"
            style={{ width: `${100 - barPct}%` }}
          />
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-[#131722] dark:border-[#0D1017] shadow"
            style={{ left: `${barPct}%` }}
          />
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <span dir="ltr" className="gp-num text-xs font-bold text-[#334155] dark:text-[#E2E8F0]">
            {saghaUsdEgp.toFixed(2)}
          </span>
          <span dir="ltr" className="gp-num text-xs font-bold text-[#089981] dark:text-[#26A69A]">
            {liveBankUsd.toFixed(2)}
          </span>
        </div>
      </div>

      {/* Fair 21K vs Local 21K quick strip */}
      <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[#E0E3EB] dark:border-[#2A2E39]">
        <div className="tv-cell px-2.5 py-1.5">
          <div className="text-[9.5px] font-bold text-[#787B86]">{isAr ? 'عيار 21 العادل' : 'Fair 21K'}</div>
          <div dir="ltr" className="gp-num text-xs font-bold text-[#089981] dark:text-[#26A69A]">
            {fair21 > 0 ? Math.round(fair21).toLocaleString('en-US') : '—'}{' '}
            <span className="text-[9.5px] font-semibold">{isAr ? 'ج.م' : 'EGP'}</span>
          </div>
        </div>
        <div className="tv-cell px-2.5 py-1.5">
          <div className="text-[9.5px] font-bold text-[#787B86]">{isAr ? 'عيار 21 محلياً' : 'Local 21K'}</div>
          <div dir="ltr" className="gp-num text-xs font-bold text-[#131722] dark:text-[#F1F5F9]">
            {local21Sell > 0 ? Math.round(local21Sell).toLocaleString('en-US') : '—'}{' '}
            <span className="text-[9.5px] font-semibold text-[#64748B] dark:text-[#CBD5E1]">
              ({gap21Egp >= 0 ? '+' : ''}
              {gap21Egp})
            </span>
          </div>
        </div>
      </div>

      {onJumpToFullGap && (
        <button
          type="button"
          onClick={onJumpToFullGap}
          className="w-full py-1.5 px-3 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8FAFC] dark:bg-[#1E222D] hover:border-[#94A3B8] dark:hover:border-[#525C73] text-[11px] font-bold text-[#131722] dark:text-[#E2E8F0] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
        >
          <Scale className="w-3.5 h-3.5 text-[#64748B] dark:text-[#94A3B8]" />
          <span>{isAr ? 'تفاصيل الفجوة وضبط دولار الصاغة' : 'Full Gap Breakdown & Sagha Control'}</span>
          <DirArrow className="w-3.5 h-3.5 opacity-75" />
        </button>
      )}
    </div>
  );
};
