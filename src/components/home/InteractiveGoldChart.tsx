import React, { useState, useEffect, useCallback, useMemo, useId, useRef } from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { fetchMarketHistory, HistoryPoint, HistoryRange } from '../../services/marketHistoryService';
import { LineChart, Maximize2, RefreshCw, AlertCircle } from 'lucide-react';

export type ChartMarketSymbol = 'XAU/USD' | 'XAG/USD' | 'BTC/USD' | 'EUR/USD' | 'USD/EGP';

interface ChartAssetMeta {
  symbol: ChartMarketSymbol;
  shortAr: string;
  shortEn: string;
  titleAr: string;
  titleEn: string;
  prefix: string;
  suffixAr: string;
  suffixEn: string;
  decimals: number;
  unit: 'ounce' | 'unit';
}

const CHART_ASSETS: ChartAssetMeta[] = [
  {
    symbol: 'XAU/USD',
    shortAr: 'الذهب',
    shortEn: 'Gold',
    titleAr: 'شارت الذهب العالمي الحي (XAU/USD)',
    titleEn: 'Live Gold Chart (XAU/USD)',
    prefix: '$',
    suffixAr: '',
    suffixEn: '',
    decimals: 2,
    unit: 'ounce',
  },
  {
    symbol: 'XAG/USD',
    shortAr: 'الفضة',
    shortEn: 'Silver',
    titleAr: 'شارت الفضة العالمية الحي (XAG/USD)',
    titleEn: 'Live Silver Chart (XAG/USD)',
    prefix: '$',
    suffixAr: '',
    suffixEn: '',
    decimals: 2,
    unit: 'ounce',
  },
  {
    symbol: 'BTC/USD',
    shortAr: 'البيتكوين',
    shortEn: 'Bitcoin',
    titleAr: 'شارت البيتكوين المباشر (BTC/USD)',
    titleEn: 'Live Bitcoin Chart (BTC/USD)',
    prefix: '$',
    suffixAr: '',
    suffixEn: '',
    decimals: 0,
    unit: 'unit',
  },
  {
    symbol: 'EUR/USD',
    shortAr: 'يورو/دولار',
    shortEn: 'EUR/USD',
    titleAr: 'شارت اليورو / الدولار (EUR/USD)',
    titleEn: 'Live EUR/USD Forex Chart',
    prefix: '',
    suffixAr: '',
    suffixEn: '',
    decimals: 4,
    unit: 'unit',
  },
  {
    symbol: 'USD/EGP',
    shortAr: 'دولار/جنيه',
    shortEn: 'USD/EGP',
    titleAr: 'شارت الدولار / الجنيه المصري (USD/EGP)',
    titleEn: 'Live USD/EGP Forex Chart',
    prefix: '',
    suffixAr: ' ج.م',
    suffixEn: ' EGP',
    decimals: 2,
    unit: 'unit',
  },
];

interface InteractiveGoldChartProps {
  selectedSymbol?: ChartMarketSymbol;
  onSelectSymbol?: (symbol: ChartMarketSymbol) => void;
  onOpenAssetDetails?: (symbol: string) => void;
}

export const InteractiveGoldChart: React.FC<InteractiveGoldChartProps> = ({
  selectedSymbol,
  onSelectSymbol,
  onOpenAssetDetails,
}) => {
  const uid = useId().replace(/:/g, '');
  const { assets, liveMarketAssets, getExchangeRate, isLive } = useMarketData();
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [internalSymbol, setInternalSymbol] = useState<ChartMarketSymbol>(selectedSymbol || 'XAU/USD');
  const activeSymbol = selectedSymbol || internalSymbol;

  useEffect(() => {
    if (selectedSymbol) setInternalSymbol(selectedSymbol);
  }, [selectedSymbol]);

  const handleSwitchSymbol = (sym: ChartMarketSymbol) => {
    setInternalSymbol(sym);
    onSelectSymbol?.(sym);
  };

  const assetMeta = CHART_ASSETS.find((a) => a.symbol === activeSymbol) || CHART_ASSETS[0];

  const [timeframe, setTimeframe] = useState<HistoryRange>('1M');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [points, setPoints] = useState<HistoryPoint[]>([]);
  const [sourceName, setSourceName] = useState<string>('');
  const [cachedFlag, setCachedFlag] = useState(false);
  const [staleFlag, setStaleFlag] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [loading, setLoading] = useState(true);

  const detailedAsset = liveMarketAssets.find((a) => a.symbol === activeSymbol);
  const basicAsset = assets[activeSymbol];
  const livePrice =
    (detailedAsset?.price && detailedAsset.price > 0 ? detailedAsset.price : 0) ||
    (basicAsset?.price && basicAsset.price > 0 ? basicAsset.price : 0) ||
    (activeSymbol === 'USD/EGP' ? getExchangeRate('EGP', 50.15) : 0);
  const liveChangePct = detailedAsset?.changePercent ?? basicAsset?.changePercent ?? 0;
  const assetDataStatus = basicAsset?.dataStatus ?? (isLive ? 'live' : 'cached');

  const timeframes: { id: HistoryRange; labelAr: string; labelEn: string }[] = [
    { id: '1D', labelAr: 'يوم', labelEn: '1D' },
    { id: '1W', labelAr: 'أسبوع', labelEn: '1W' },
    { id: '1M', labelAr: 'شهر', labelEn: '1M' },
    { id: '6M', labelAr: '6 أشهر', labelEn: '6M' },
    { id: '1Y', labelAr: 'سنة', labelEn: '1Y' },
    { id: 'ALL', labelAr: 'الكل', labelEn: 'ALL' },
  ];

  const reqIdRef = useRef(0);

  const loadHistory = useCallback(async () => {
    const reqId = ++reqIdRef.current;
    const requestedSymbol = activeSymbol;
    setLoading(true);
    setHoveredIdx(null);
    const res = await fetchMarketHistory({
      symbol: requestedSymbol,
      range: timeframe,
      currency: 'USD',
      unit: assetMeta.unit,
    });

    if (reqId !== reqIdRef.current) return;

    const returnedSym = (res.symbol || requestedSymbol).toUpperCase();
    if (
      res.success &&
      returnedSym === requestedSymbol.toUpperCase() &&
      Array.isArray(res.points) &&
      res.points.length > 0
    ) {
      setPoints(res.points);
      setSourceName(res.source || '');
      setCachedFlag(Boolean(res.cached));
      setStaleFlag(Boolean(res.stale));
      setUnavailable(false);
    } else {
      setPoints([]);
      setSourceName('');
      setCachedFlag(Boolean(res.cached));
      setStaleFlag(Boolean(res.stale));
      setUnavailable(true);
    }
    setLoading(false);
  }, [activeSymbol, assetMeta.unit, timeframe]);

  useEffect(() => {
    setPoints([]);
    void loadHistory();
  }, [loadHistory]);

  const series = useMemo(() => {
    if (points.length > 0) {
      const mapped = points
        .map((pt) => {
          const d = new Date(pt.timestamp);
          const label =
            timeframe === '1D'
              ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
              : timeframe === '1Y' || timeframe === 'ALL'
                ? d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
                : d.toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
          const rawP = typeof pt.close === 'number' && pt.close > 0 ? pt.close : pt.price;
          return {
            price: Number(rawP.toFixed(assetMeta.decimals)),
            label,
          };
        })
        .filter((pt) => Number.isFinite(pt.price) && pt.price > 0);

      if (livePrice > 0 && mapped.length > 0) {
        const prevEnd = mapped[mapped.length - 1].price;
        if (prevEnd > 0 && livePrice / prevEnd > 0.5 && livePrice / prevEnd < 2.0) {
          mapped[mapped.length - 1] = {
            price: Number(livePrice.toFixed(assetMeta.decimals)),
            label: isAr ? 'الآن' : 'Live',
          };
        }
      }
      return mapped;
    }

    // Fallback to live asset sparkline only when not loading and sparkline exists
    const spark = !loading ? basicAsset?.sparkline : undefined;
    if (Array.isArray(spark) && spark.length >= 4) {
      return spark
        .map((v, i) => ({
          price: Number(Number(v).toFixed(assetMeta.decimals)),
          label: i === spark.length - 1 ? (isAr ? 'الآن' : 'Live') : `#${i + 1}`,
        }))
        .filter((pt) => Number.isFinite(pt.price) && pt.price > 0);
    }

    return [];
  }, [points, timeframe, isAr, livePrice, assetMeta.decimals, basicAsset?.sparkline, loading]);

  const fmtPrice = (val: number) =>
    `${assetMeta.prefix}${val.toLocaleString('en-US', {
      minimumFractionDigits: assetMeta.decimals,
      maximumFractionDigits: assetMeta.decimals,
    })}${isAr ? assetMeta.suffixAr : assetMeta.suffixEn}`;

  const width = 560;
  const height = 220;
  const padL = 10;
  const padR = 58;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const prices = series.map((s) => s.price);
  const rawMin = prices.length ? Math.min(...prices) : 0;
  const rawMax = prices.length ? Math.max(...prices) : 1;
  const span = rawMax - rawMin;
  const margin = span > 0 ? span * 0.14 : Math.max(0.01, Math.abs(rawMax) * 0.01);
  const minVal = rawMin >= 0 ? Math.max(0, rawMin - margin) : rawMin - margin;
  const maxVal = rawMax + margin;
  const range = maxVal - minVal || 1;

  const coords = series.map((pt, i) => {
    const denom = Math.max(1, series.length - 1);
    const x = padL + (i / denom) * plotW;
    const y = padT + (1 - (pt.price - minVal) / range) * plotH;
    return { ...pt, x, y, i };
  });

  const linePath =
    coords.length > 0
      ? coords.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.33, 0.66, 1].map((t) => {
    const val = minVal + (1 - t) * range;
    const y = padT + t * plotH;
    return { val, y };
  });

  const xTickIndices =
    coords.length > 1
      ? [0, Math.floor(coords.length * 0.33), Math.floor(coords.length * 0.66), coords.length - 1]
      : [];
  const lastPt = coords.length > 0 ? coords[coords.length - 1] : null;
  const activePt = hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null;

  const periodDeltaPct =
    prices.length >= 2 && prices[0] > 0
      ? ((prices[prices.length - 1] - prices[0]) / prices[0]) * 100
      : liveChangePct;
  const isUp = periodDeltaPct >= 0;

  return (
    <div className="gpl-crystal-slab p-3.5 sm:p-5 flex-1 flex flex-col justify-between overflow-hidden min-w-0 space-y-3">
      {/* Asset Switcher Pills Row (Gold · Silver · Bitcoin · EUR/USD · USD/EGP) */}
      <div dir={isAr ? 'rtl' : 'ltr'} className="flex items-center gap-1.5 flex-wrap pb-2.5 border-b border-[#D5CFC2]/50 dark:border-white/10">
        {CHART_ASSETS.map((item) => {
          const active = activeSymbol === item.symbol;
          return (
            <button
              key={item.symbol}
              type="button"
              onClick={() => handleSwitchSymbol(item.symbol)}
              className={`px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-black transition cursor-pointer ${
                active
                  ? 'gpl-gold3d-btn'
                  : 'gpl-crystal-pill text-[#2B2926] dark:text-[#DDD2BA]'
              }`}
            >
              {isAr ? item.shortAr : item.shortEn}
            </button>
          );
        })}
      </div>

      {/* Top Info Bar: Active Market Title + Live Price + Controls */}
      <div dir={isAr ? 'rtl' : 'ltr'} className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <LineChart className="w-4 h-4 text-[#9E731C] shrink-0" />
            <h2 className="text-xs sm:text-[15px] font-black text-[#141416] dark:text-[#FFFDF7]">
              {isAr ? assetMeta.titleAr : assetMeta.titleEn}
            </h2>
          </div>
          <div className="flex items-center gap-2 mt-1 flex-wrap">
            <span dir="ltr" className="gp-num-primary text-xl sm:text-2xl font-black text-[#141416] dark:text-[#FFFDF7] leading-none">
              {livePrice > 0 ? fmtPrice(livePrice) : '—'}
            </span>
            <span
              dir="ltr"
              className={`gp-num px-2 py-0.5 rounded-full text-[10.5px] font-black ${
                isUp ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
              }`}
            >
              {isUp ? '+' : ''}
              {periodDeltaPct.toFixed(2)}%
            </span>
            {prices.length >= 2 && (
              <span dir="ltr" className="gp-num text-[10.5px] font-bold text-[#6E6A62]">
                H: {fmtPrice(rawMax)} · L: {fmtPrice(rawMin)}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {sourceName && (
            <span className="hidden md:inline-block text-[10px] font-bold text-[#7A756D]">
              {sourceName}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadHistory()}
            aria-label={isAr ? 'تحديث الشارت' : 'Refresh chart'}
            className="gpl-crystal-pill w-8 h-8 rounded-full inline-flex items-center justify-center text-[#7B5610] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenAssetDetails?.(activeSymbol)}
            aria-label={isAr ? 'صفحة الأصل' : 'Asset details'}
            className="gpl-crystal-pill w-8 h-8 rounded-full inline-flex items-center justify-center text-[#7B5610] cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Timeframe Selector Strip */}
      <div dir={isAr ? 'rtl' : 'ltr'} className="flex items-center justify-center flex-wrap gap-1.5">
        {timeframes.map((tf) => {
          const active = timeframe === tf.id;
          return (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTimeframe(tf.id)}
              className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition cursor-pointer ${
                active
                  ? 'gpl-gold3d-pill'
                  : 'gpl-crystal-pill text-[#524F4A] dark:text-[#C8BC9F]'
              }`}
            >
              {isAr ? tf.labelAr : tf.labelEn}
            </button>
          );
        })}
      </div>

      {/* Interactive SVG Area Chart */}
      <div dir="ltr" className="relative flex-1 min-h-[200px] flex items-center justify-center rounded-2xl bg-white/50 dark:bg-white/[0.03] border border-white/85 dark:border-white/10 p-2">
        {loading ? (
          <div className="w-full h-[200px] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#6E6A62]">
            <RefreshCw className="w-5 h-5 text-[#B58522] animate-spin" />
            <span>{isAr ? `جاري تحميل شارت ${assetMeta.shortAr}...` : `Loading ${assetMeta.shortEn} chart...`}</span>
          </div>
        ) : (unavailable && coords.length === 0) || coords.length === 0 ? (
          <div className="w-full h-[200px] flex flex-col items-center justify-center gap-2.5 p-4 text-center">
            <AlertCircle className="w-6 h-6 text-[#9E731C]" />
            <p className="text-xs font-bold text-[#524F4A] dark:text-[#DDD2BA]">
              {isAr
                ? 'تعذر جلب السلسلة التاريخية لهذا الإطار الزمني حالياً.'
                : 'Historical data is temporarily unavailable for this timeframe.'}
            </p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="gpl-gold3d-btn px-4 py-1.5 rounded-full text-xs cursor-pointer"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-full max-h-[250px] overflow-visible select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={`chartArea_${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isLight ? '#18181B' : '#F4F4F6'} stopOpacity={isLight ? '0.16' : '0.24'} />
                <stop offset="68%" stopColor={isLight ? '#18181B' : '#A1A1AA'} stopOpacity={isLight ? '0.06' : '0.08'} />
                <stop offset="100%" stopColor={isLight ? '#FFFFFF' : '#050506'} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Dashed Gridlines & Y-Axis Labels */}
            {yTicks.map((t, idx) => (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={t.y}
                  x2={padL + plotW}
                  y2={t.y}
                  stroke={isLight ? 'rgba(24,24,27,0.12)' : 'rgba(244,244,246,0.12)'}
                  strokeDasharray="3 4"
                  strokeWidth="1"
                />
                <text
                  x={padL + plotW + 6}
                  y={t.y + 4}
                  fill={isLight ? '#52525B' : '#A1A1AA'}
                  fontSize="10"
                  fontWeight="700"
                  className="gp-num tabular-nums"
                >
                  {t.val.toLocaleString('en-US', {
                    minimumFractionDigits: assetMeta.decimals >= 4 ? 3 : assetMeta.decimals === 0 ? 0 : 1,
                    maximumFractionDigits: assetMeta.decimals >= 4 ? 3 : assetMeta.decimals === 0 ? 0 : 1,
                  })}
                </text>
              </g>
            ))}

            {/* X-Axis Labels */}
            {xTickIndices.map((idx, posIdx) => {
              const pt = coords[idx];
              if (!pt) return null;
              return (
                <text
                  key={idx}
                  x={pt.x}
                  y={height - 5}
                  textAnchor={posIdx === 0 ? 'start' : posIdx === xTickIndices.length - 1 ? 'end' : 'middle'}
                  fill={isLight ? '#52525B' : '#A1A1AA'}
                  fontSize="10"
                  fontWeight="700"
                  className="gp-num tabular-nums"
                >
                  {pt.label}
                </text>
              );
            })}

            {/* Translucent Obsidian Area Fill */}
            <path d={areaPath} fill={`url(#chartArea_${uid})`} />

            {/* Smooth High-Contrast Curve */}
            <path
              d={linePath}
              fill="none"
              stroke={isLight ? '#18181B' : '#F4F4F6'}
              strokeWidth="2.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Interactive Hover / Tap Guide */}
            {activePt && (
              <g>
                <line
                  x1={activePt.x}
                  y1={padT}
                  x2={activePt.x}
                  y2={padT + plotH}
                  stroke={isLight ? 'rgba(24,24,27,0.45)' : 'rgba(244,244,246,0.45)'}
                  strokeDasharray="3 3"
                />
                <circle
                  cx={activePt.x}
                  cy={activePt.y}
                  r="5.5"
                  fill={isLight ? '#FFFFFF' : '#18181B'}
                  stroke={isLight ? '#18181B' : '#F4F4F6'}
                  strokeWidth="2.5"
                />
              </g>
            )}

            {/* Terminal Live Beacon */}
            {lastPt && (
              <>
                <circle
                  cx={lastPt.x}
                  cy={lastPt.y}
                  r="9"
                  fill={isLight ? 'rgba(24,24,27,0.18)' : 'rgba(244,244,246,0.22)'}
                />
                <circle
                  cx={lastPt.x}
                  cy={lastPt.y}
                  r="4.8"
                  fill={isLight ? '#18181B' : '#F4F4F6'}
                  stroke={isLight ? '#FFFFFF' : '#18181B'}
                  strokeWidth="2"
                />
              </>
            )}

            {/* Interactive Mouse + Touch Hit Slices */}
            {coords.map((pt) => (
              <rect
                key={pt.i}
                x={Math.max(padL, pt.x - plotW / coords.length / 2)}
                y={padT}
                width={plotW / coords.length}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(pt.i)}
                onClick={() => setHoveredIdx(pt.i)}
              />
            ))}
          </svg>
        )}

        {/* Crystal Floating Tooltip */}
        {activePt && (
          <div className="pointer-events-none absolute top-2 left-2 gpl-crystal-pill !border-[#18181B]/35 dark:!border-white/25 rounded-xl px-2.5 py-1 flex items-center gap-2 text-xs">
            <span className="gp-num font-black text-[#141416] dark:text-[#FFFDF7]">
              {fmtPrice(activePt.price)}
            </span>
            <span className="text-[10.5px] font-bold text-[#18181B] dark:text-[#E4E4E7]">{activePt.label}</span>
          </div>
        )}
      </div>

      {/* Subtle status footer */}
      {(cachedFlag || staleFlag || assetDataStatus !== 'live') && !loading && (
        <div className="text-[10px] font-semibold text-[#7A756D] text-center">
          {isAr ? 'اضغط أو مرر على الشارت لمعرفة السعر في أي تاريخ' : 'Hover or tap chart points to inspect historical prices'}
        </div>
      )}
    </div>
  );
};
