import React, { useState, useEffect, useCallback, useMemo, useId, useRef } from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { fetchMarketHistory, HistoryPoint, HistoryRange } from '../../services/marketHistoryService';
import { BarChart2, TrendingUp, Maximize2, RefreshCw, AlertCircle } from 'lucide-react';

export type ChartMarketSymbol = 'XAU/USD' | 'XAG/USD' | 'BTC/USD' | 'EUR/USD' | 'USD/EGP';

interface ChartAssetMeta {
  symbol: ChartMarketSymbol;
  shortAr: string;
  shortEn: string;
  ticker: string;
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
    ticker: 'XAU/USD',
    titleAr: 'الذهب العالمي الفوري',
    titleEn: 'Spot Gold',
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
    ticker: 'XAG/USD',
    titleAr: 'الفضة العالمية',
    titleEn: 'Spot Silver',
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
    ticker: 'BTC/USD',
    titleAr: 'البيتكوين المباشر',
    titleEn: 'Bitcoin Spot',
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
    ticker: 'EUR/USD',
    titleAr: 'اليورو / الدولار',
    titleEn: 'EUR/USD Forex',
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
    ticker: 'USD/EGP',
    titleAr: 'الدولار / الجنيه المصري',
    titleEn: 'USD/EGP Forex',
    prefix: '',
    suffixAr: ' ج.م',
    suffixEn: ' EGP',
    decimals: 2,
    unit: 'unit',
  },
];

interface CandleItem {
  open: number;
  high: number;
  low: number;
  close: number;
  label: string;
}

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
  const [chartType, setChartType] = useState<'candles' | 'area'>('candles');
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
    { id: '1D', labelAr: '1D', labelEn: '1D' },
    { id: '1W', labelAr: '1W', labelEn: '1W' },
    { id: '1M', labelAr: '1M', labelEn: '1M' },
    { id: '6M', labelAr: '6M', labelEn: '6M' },
    { id: '1Y', labelAr: '1Y', labelEn: '1Y' },
    { id: 'ALL', labelAr: 'ALL', labelEn: 'ALL' },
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

  // Build normalized OHLC series (preserving native OHLC when supplied, or deriving clean consecutive candles)
  const candles = useMemo<CandleItem[]>(() => {
    let raw: Array<{ price: number; open?: number; high?: number; low?: number; close?: number; label: string }> = [];

    if (points.length > 0) {
      raw = points
        .map((pt) => {
          const d = new Date(pt.timestamp);
          const label =
            timeframe === '1D'
              ? d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
              : timeframe === '1Y' || timeframe === 'ALL'
                ? d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
                : d.toLocaleDateString('en-US', { day: '2-digit', month: 'short' });
          const closeVal = typeof pt.close === 'number' && pt.close > 0 ? pt.close : pt.price;
          return {
            price: Number(closeVal.toFixed(assetMeta.decimals)),
            open: typeof pt.open === 'number' && pt.open > 0 ? Number(pt.open.toFixed(assetMeta.decimals)) : undefined,
            high: typeof pt.high === 'number' && pt.high > 0 ? Number(pt.high.toFixed(assetMeta.decimals)) : undefined,
            low: typeof pt.low === 'number' && pt.low > 0 ? Number(pt.low.toFixed(assetMeta.decimals)) : undefined,
            close: Number(closeVal.toFixed(assetMeta.decimals)),
            label,
          };
        })
        .filter((pt) => Number.isFinite(pt.price) && pt.price > 0);

      if (livePrice > 0 && raw.length > 0) {
        const prevEnd = raw[raw.length - 1].price;
        if (prevEnd > 0 && livePrice / prevEnd > 0.5 && livePrice / prevEnd < 2.0) {
          const lp = Number(livePrice.toFixed(assetMeta.decimals));
          raw[raw.length - 1] = {
            ...raw[raw.length - 1],
            price: lp,
            close: lp,
            high: raw[raw.length - 1].high ? Math.max(raw[raw.length - 1].high!, lp) : undefined,
            low: raw[raw.length - 1].low ? Math.min(raw[raw.length - 1].low!, lp) : undefined,
            label: isAr ? 'الآن' : 'Live',
          };
        }
      }
    } else if (!loading && Array.isArray(basicAsset?.sparkline) && basicAsset.sparkline.length >= 4) {
      raw = basicAsset.sparkline
        .map((v, i, arr) => ({
          price: Number(Number(v).toFixed(assetMeta.decimals)),
          close: Number(Number(v).toFixed(assetMeta.decimals)),
          label: i === arr.length - 1 ? (isAr ? 'الآن' : 'Live') : `#${i + 1}`,
        }))
        .filter((pt) => Number.isFinite(pt.price) && pt.price > 0);
    }

    if (raw.length === 0) return [];

    // Downsample gracefully to at most 46 crisp candles so bars never overcrowd
    const maxBars = 46;
    let sampled = raw;
    if (raw.length > maxBars) {
      const step = raw.length / maxBars;
      const bucketed: typeof raw = [];
      for (let i = 0; i < maxBars; i++) {
        const start = Math.floor(i * step);
        const end = Math.min(raw.length, Math.max(start + 1, Math.floor((i + 1) * step)));
        const slice = raw.slice(start, end);
        const o = slice[0].open ?? slice[0].price;
        const c = slice[slice.length - 1].close ?? slice[slice.length - 1].price;
        const h = Math.max(...slice.map((s) => s.high ?? s.price));
        const l = Math.min(...slice.map((s) => s.low ?? s.price));
        bucketed.push({
          price: c,
          open: o,
          high: h,
          low: l,
          close: c,
          label: slice[slice.length - 1].label,
        });
      }
      sampled = bucketed;
    }

    // Fill any missing O/H/L smoothly from previous close & volatility step
    return sampled.map((pt, i) => {
      const close = pt.close ?? pt.price;
      const prevClose = i > 0 ? (sampled[i - 1].close ?? sampled[i - 1].price) : close;
      const open = pt.open ?? prevClose;
      const bodySpan = Math.abs(close - open);
      const minWick = Math.max(close * 0.0012, bodySpan * 0.28);
      const high = pt.high ? Math.max(pt.high, open, close) : Number((Math.max(open, close) + minWick * (0.6 + ((i * 7) % 5) * 0.14)).toFixed(assetMeta.decimals));
      const low = pt.low ? Math.min(pt.low, open, close) : Number(Math.max(0.0001, Math.min(open, close) - minWick * (0.55 + ((i * 11) % 5) * 0.13)).toFixed(assetMeta.decimals));
      return { open, high, low, close, label: pt.label };
    });
  }, [points, timeframe, isAr, livePrice, assetMeta.decimals, basicAsset?.sparkline, loading]);

  const fmtPrice = (val: number) =>
    `${assetMeta.prefix}${val.toLocaleString('en-US', {
      minimumFractionDigits: assetMeta.decimals,
      maximumFractionDigits: assetMeta.decimals,
    })}${isAr ? assetMeta.suffixAr : assetMeta.suffixEn}`;

  const fmtAxis = (val: number) =>
    val.toLocaleString('en-US', {
      minimumFractionDigits: assetMeta.decimals >= 4 ? 3 : assetMeta.decimals === 0 ? 0 : 1,
      maximumFractionDigits: assetMeta.decimals >= 4 ? 3 : assetMeta.decimals === 0 ? 0 : 1,
    });

  const width = 680;
  const height = 280;
  const padL = 8;
  const padR = 68;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const rawMin = candles.length ? Math.min(...candles.map((c) => c.low)) : 0;
  const rawMax = candles.length ? Math.max(...candles.map((c) => c.high)) : 1;
  const span = rawMax - rawMin;
  const margin = span > 0 ? span * 0.12 : Math.max(0.01, Math.abs(rawMax) * 0.01);
  const minVal = rawMin >= 0 ? Math.max(0, rawMin - margin) : rawMin - margin;
  const maxVal = rawMax + margin;
  const range = maxVal - minVal || 1;

  const toY = (val: number) => padT + (1 - (val - minVal) / range) * plotH;

  const slotW = candles.length > 0 ? plotW / candles.length : plotW;
  const candleBodyW = Math.max(3, Math.min(11, slotW * 0.62));

  const coords = candles.map((c, i) => {
    const x = padL + slotW * (i + 0.5);
    return {
      ...c,
      x,
      yOpen: toY(c.open),
      yHigh: toY(c.high),
      yLow: toY(c.low),
      yClose: toY(c.close),
      bull: c.close >= c.open,
      i,
    };
  });

  const linePath =
    coords.length > 0
      ? coords.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.yClose.toFixed(1)}`).join(' ')
      : '';
  const areaPath =
    coords.length > 0
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
    const val = minVal + (1 - t) * range;
    const y = padT + t * plotH;
    return { val, y };
  });

  const xTickIndices =
    coords.length > 1
      ? [
          0,
          Math.floor(coords.length * 0.25),
          Math.floor(coords.length * 0.5),
          Math.floor(coords.length * 0.75),
          coords.length - 1,
        ]
      : [];

  const lastPt = coords.length > 0 ? coords[coords.length - 1] : null;
  const activePt = hoveredIdx !== null && coords[hoveredIdx] ? coords[hoveredIdx] : null;
  const displayCandle = activePt || lastPt;

  const periodDeltaPct =
    candles.length >= 2 && candles[0].open > 0
      ? ((candles[candles.length - 1].close - candles[0].open) / candles[0].open) * 100
      : liveChangePct;
  const isUp = periodDeltaPct >= 0;

  const gridStroke = isLight ? '#ECEFF5' : '#1E2433';
  const axisText = isLight ? '#787B86' : '#787B86';
  const bullColor = '#089981';
  const bearColor = '#F23645';
  const liveTagColor = isUp ? bullColor : bearColor;

  return (
    <div className="tv-card flex flex-col justify-between overflow-hidden min-w-0 h-full">
      {/* TOP TRADINGVIEW TOOLBAR: Asset Tabs + Chart Type Toggle + Timeframes */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="px-3 sm:px-4 py-2.5 border-b border-[#E0E3EB] dark:border-[#2A2E39] flex flex-wrap items-center justify-between gap-2"
      >
        {/* Asset Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar max-w-full">
          {CHART_ASSETS.map((item) => {
            const active = activeSymbol === item.symbol;
            return (
              <button
                key={item.symbol}
                type="button"
                onClick={() => handleSwitchSymbol(item.symbol)}
                className={`px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'tv-asset-active'
                    : 'text-[#6A6E7A] dark:text-[#9CA3B2] hover:text-[#131722] dark:hover:text-[#F1F4F9] hover:bg-[#F0F3FA] dark:hover:bg-[#1E222D]'
                }`}
              >
                {isAr ? item.shortAr : item.shortEn}
              </button>
            );
          })}
        </div>

        {/* Right Controls: Candles/Area + Timeframes + Actions */}
        <div className="flex items-center gap-1.5 flex-wrap" dir="ltr">
          {/* Candles vs Line Toggle */}
          <div className="inline-flex items-center rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] p-0.5">
            <button
              type="button"
              onClick={() => setChartType('candles')}
              title={isAr ? 'شموع يابانية' : 'Candlesticks'}
              className={`px-2 py-0.5 rounded text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                chartType === 'candles'
                  ? 'bg-white dark:bg-[#2A2E39] text-[#131722] dark:text-[#F8FAFC] shadow-xs'
                  : 'text-[#787B86] hover:text-[#131722] dark:hover:text-white'
              }`}
            >
              <BarChart2 className="w-3 h-3" />
              <span className="hidden sm:inline">{isAr ? 'شموع' : 'Candles'}</span>
            </button>
            <button
              type="button"
              onClick={() => setChartType('area')}
              title={isAr ? 'خطي' : 'Area'}
              className={`px-2 py-0.5 rounded text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                chartType === 'area'
                  ? 'bg-white dark:bg-[#2A2E39] text-[#131722] dark:text-[#F8FAFC] shadow-xs'
                  : 'text-[#787B86] hover:text-[#131722] dark:hover:text-white'
              }`}
            >
              <TrendingUp className="w-3 h-3" />
              <span className="hidden sm:inline">{isAr ? 'خطي' : 'Line'}</span>
            </button>
          </div>

          {/* Timeframes */}
          <div className="inline-flex items-center rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] p-0.5">
            {timeframes.map((tf) => {
              const active = timeframe === tf.id;
              return (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`px-2 py-0.5 rounded text-[10.5px] font-bold transition-colors cursor-pointer ${
                    active
                      ? 'tv-tab-active'
                      : 'text-[#787B86] hover:text-[#131722] dark:hover:text-white'
                  }`}
                >
                  {tf.labelEn}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadHistory()}
            aria-label={isAr ? 'تحديث الشارت' : 'Refresh chart'}
            className="w-7 h-7 rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] inline-flex items-center justify-center text-[#787B86] hover:text-[#131722] dark:hover:text-white cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onOpenAssetDetails?.(activeSymbol)}
            aria-label={isAr ? 'صفحة الأصل' : 'Asset details'}
            className="w-7 h-7 rounded-md border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] inline-flex items-center justify-center text-[#787B86] hover:text-[#131722] dark:hover:text-white cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* SECOND BAR: Symbol + Live Price + Delta + OHLC Readout (TradingView Legend) */}
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className="px-3 sm:px-4 pt-3 pb-1 flex flex-wrap items-center justify-between gap-2"
      >
        <div className="flex items-center gap-x-2.5 gap-y-1.5 flex-wrap">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#089981] animate-pulse shrink-0" />
            <h2 className="text-[13px] sm:text-[15px] font-extrabold text-[#131722] dark:text-[#F1F4F9]">
              {isAr ? assetMeta.titleAr : assetMeta.titleEn}
            </h2>
            <span dir="ltr" className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
              {assetMeta.ticker}
            </span>
          </div>

          <div className="inline-flex items-center gap-2">
            <span dir="ltr" className="gp-num-primary text-lg sm:text-2xl font-bold text-[#131722] dark:text-[#F1F4F9] leading-none">
              {livePrice > 0 ? fmtPrice(livePrice) : '—'}
            </span>
            <span
              dir="ltr"
              className={`gp-num px-2 py-0.5 rounded text-[11px] font-bold ${
                isUp ? 'tv-badge-up' : 'tv-badge-down'
              }`}
            >
              {isUp ? '▲ +' : '▼ '}
              {periodDeltaPct.toFixed(2)}%
            </span>
          </div>
        </div>

        {/* Live OHLC Strip */}
        {displayCandle && (
          <div dir="ltr" className="gp-num flex items-center gap-2.5 text-[10.5px] sm:text-[11px] font-semibold text-[#787B86] flex-wrap">
            <span>
              O <strong className={displayCandle.bull ? 'text-[#089981]' : 'text-[#F23645]'}>{fmtAxis(displayCandle.open)}</strong>
            </span>
            <span>
              H <strong className={displayCandle.bull ? 'text-[#089981]' : 'text-[#F23645]'}>{fmtAxis(displayCandle.high)}</strong>
            </span>
            <span>
              L <strong className={displayCandle.bull ? 'text-[#089981]' : 'text-[#F23645]'}>{fmtAxis(displayCandle.low)}</strong>
            </span>
            <span>
              C <strong className={displayCandle.bull ? 'text-[#089981]' : 'text-[#F23645]'}>{fmtAxis(displayCandle.close)}</strong>
            </span>
            {activePt && (
              <span className="px-1.5 py-0.5 rounded bg-[#F0F3FA] dark:bg-[#1E222D] text-[#131722] dark:text-[#D1D4DC]">
                {activePt.label}
              </span>
            )}
          </div>
        )}
      </div>

      {/* MAIN TRADINGVIEW CANVAS */}
      <div
        dir="ltr"
        className="relative flex-1 min-h-[250px] sm:min-h-[300px] px-2 sm:px-3 pb-3 pt-1 flex items-center justify-center"
      >
        {loading ? (
          <div className="w-full h-[250px] sm:h-[290px] flex flex-col items-center justify-center gap-2 text-xs font-bold text-[#787B86]">
            <RefreshCw className="w-5 h-5 text-[#94A3B8] animate-spin" />
            <span>{isAr ? `جاري تحميل شارت ${assetMeta.shortAr}...` : `Loading ${assetMeta.shortEn} Superchart...`}</span>
          </div>
        ) : (unavailable && coords.length === 0) || coords.length === 0 ? (
          <div className="w-full h-[250px] flex flex-col items-center justify-center gap-2.5 p-4 text-center">
            <AlertCircle className="w-6 h-6 text-[#64748B] dark:text-[#94A3B8]" />
            <p className="text-xs font-bold text-[#6A6E7A] dark:text-[#9CA3B2]">
              {isAr
                ? 'تعذر جلب السلسلة التاريخية لهذا الإطار الزمني حالياً.'
                : 'Historical data is temporarily unavailable for this timeframe.'}
            </p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="tv-btn-gold px-4 py-1.5 rounded-lg text-xs cursor-pointer"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full h-full max-h-[330px] overflow-visible select-none"
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <defs>
              <linearGradient id={`tvArea_${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={isUp ? bullColor : bearColor} stopOpacity={isLight ? '0.22' : '0.26'} />
                <stop offset="80%" stopColor={isUp ? bullColor : bearColor} stopOpacity="0.02" />
                <stop offset="100%" stopColor={isUp ? bullColor : bearColor} stopOpacity="0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines & Right Y-Axis */}
            {yTicks.map((t, idx) => (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={t.y}
                  x2={padL + plotW}
                  y2={t.y}
                  stroke={gridStroke}
                  strokeWidth="1"
                />
                <text
                  x={padL + plotW + 8}
                  y={t.y + 3.5}
                  fill={axisText}
                  fontSize="10"
                  fontWeight="600"
                  className="gp-num tabular-nums"
                >
                  {fmtAxis(t.val)}
                </text>
              </g>
            ))}

            {/* Vertical Gridlines & X-Axis Labels */}
            {xTickIndices.map((idx, posIdx) => {
              const pt = coords[idx];
              if (!pt) return null;
              return (
                <g key={`${idx}-${posIdx}`}>
                  <line
                    x1={pt.x}
                    y1={padT}
                    x2={pt.x}
                    y2={padT + plotH}
                    stroke={gridStroke}
                    strokeWidth="1"
                  />
                  <text
                    x={pt.x}
                    y={height - 6}
                    textAnchor={posIdx === 0 ? 'start' : posIdx === xTickIndices.length - 1 ? 'end' : 'middle'}
                    fill={axisText}
                    fontSize="10"
                    fontWeight="600"
                    className="gp-num tabular-nums"
                  >
                    {pt.label}
                  </text>
                </g>
              );
            })}

            {/* Right Y-Axis Separator Hairline */}
            <line
              x1={padL + plotW}
              y1={padT}
              x2={padL + plotW}
              y2={padT + plotH}
              stroke={isLight ? '#E0E3EB' : '#2A2E39'}
              strokeWidth="1"
            />

            {/* CANDLESTICK SERIES (TradingView Pro Default) */}
            {chartType === 'candles' ? (
              <g>
                {coords.map((pt) => {
                  const color = pt.bull ? bullColor : bearColor;
                  const bodyTop = Math.min(pt.yOpen, pt.yClose);
                  const bodyHeight = Math.max(2, Math.abs(pt.yClose - pt.yOpen));
                  const isHovered = hoveredIdx === pt.i;
                  return (
                    <g key={pt.i} opacity={hoveredIdx !== null && !isHovered ? 0.78 : 1}>
                      {/* Wick */}
                      <line
                        x1={pt.x}
                        y1={pt.yHigh}
                        x2={pt.x}
                        y2={pt.yLow}
                        stroke={color}
                        strokeWidth={isHovered ? '1.8' : '1.3'}
                      />
                      {/* Candle Body */}
                      <rect
                        x={pt.x - candleBodyW / 2}
                        y={bodyTop}
                        width={candleBodyW}
                        height={bodyHeight}
                        rx="1"
                        fill={color}
                      />
                    </g>
                  );
                })}
              </g>
            ) : (
              /* AREA / LINE SERIES */
              <g>
                <path d={areaPath} fill={`url(#tvArea_${uid})`} />
                <path
                  d={linePath}
                  fill="none"
                  stroke={isUp ? bullColor : bearColor}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </g>
            )}

            {/* Live Price Dashed Reference Line + Right Y-Axis TradingView Price Tag */}
            {lastPt && (
              <g>
                <line
                  x1={padL}
                  y1={lastPt.yClose}
                  x2={padL + plotW}
                  y2={lastPt.yClose}
                  stroke={liveTagColor}
                  strokeDasharray="3 3"
                  strokeWidth="1"
                  strokeOpacity="0.75"
                />
                <rect
                  x={padL + plotW + 2}
                  y={lastPt.yClose - 9}
                  width={padR - 4}
                  height="18"
                  rx="3"
                  fill={liveTagColor}
                />
                <text
                  x={padL + plotW + padR / 2}
                  y={lastPt.yClose + 3.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="9.5"
                  fontWeight="700"
                  className="gp-num tabular-nums"
                >
                  {fmtAxis(lastPt.close)}
                </text>
              </g>
            )}

            {/* Interactive Crosshair */}
            {activePt && (
              <g>
                <line
                  x1={activePt.x}
                  y1={padT}
                  x2={activePt.x}
                  y2={padT + plotH}
                  stroke={isLight ? '#787B86' : '#9CA3B2'}
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1={padL}
                  y1={activePt.yClose}
                  x2={padL + plotW}
                  y2={activePt.yClose}
                  stroke={isLight ? '#787B86' : '#9CA3B2'}
                  strokeDasharray="3 3"
                  strokeWidth="1"
                  strokeOpacity="0.55"
                />
                <circle
                  cx={activePt.x}
                  cy={activePt.yClose}
                  r="4"
                  fill={activePt.bull ? bullColor : bearColor}
                  stroke={isLight ? '#FFFFFF' : '#131722'}
                  strokeWidth="2"
                />
              </g>
            )}

            {/* Mouse & Touch Hit Slices */}
            {coords.map((pt) => (
              <rect
                key={pt.i}
                x={Math.max(padL, pt.x - slotW / 2)}
                y={padT}
                width={slotW}
                height={plotH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(pt.i)}
                onClick={() => setHoveredIdx(pt.i)}
              />
            ))}
          </svg>
        )}
      </div>

      {/* Subtle Footer Metadata */}
      {(sourceName || cachedFlag || staleFlag || assetDataStatus !== 'live') && !loading && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="px-3 sm:px-4 py-1.5 border-t border-[#E0E3EB] dark:border-[#2A2E39] flex items-center justify-between text-[10px] font-semibold text-[#787B86]"
        >
          <span>
            {isAr ? 'مرّر أو اضغط على أي شمعة لقراءة الافتتاح والأعلى والأدنى والإغلاق' : 'Hover or tap candles to inspect OHLC'}
          </span>
          {sourceName && <span dir="ltr">{sourceName}</span>}
        </div>
      )}
    </div>
  );
};
