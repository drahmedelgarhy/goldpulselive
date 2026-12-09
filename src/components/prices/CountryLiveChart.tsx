import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { TrendingUp, RefreshCw, AlertCircle } from 'lucide-react';
import { CountryData } from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { fetchMarketHistory, HistoryPoint, HistoryRange } from '../../services/marketHistoryService';

interface CountryLiveChartProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  spotPriceUsd: number;
  exchangeRate: number;
}

export const CountryLiveChart: React.FC<CountryLiveChartProps> = ({
  country,
  metalType,
  spotPriceUsd,
  exchangeRate,
}) => {
  const { isLive } = useMarketData();
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';
  const [timeframe, setTimeframe] = useState<HistoryRange>('1M');
  const [hoveredPoint, setHoveredPoint] = useState<{ x: number; price: number; time: string } | null>(null);
  const [rawPoints, setRawPoints] = useState<HistoryPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [cachedFlag, setCachedFlag] = useState(false);
  const [staleFlag, setStaleFlag] = useState(false);
  const [sourceName, setSourceName] = useState('');

  const metalLabel = metalType === 'gold' ? (isAr ? 'الذهب' : 'Gold') : (isAr ? 'الفضة' : 'Silver');
  const unitLabel =
    metalType === 'gold'
      ? isAr
        ? 'جرام عيار 24'
        : '24K Gram'
      : isAr
        ? 'جرام عيار 999'
        : '999 Fine Gram';
  const currencyUnit = isAr ? country.symbolNative : country.currencyCode;
  const countryName = isAr ? country.nameAr : country.nameEn;
  const currencyName = isAr ? country.currencyNameAr : country.currencyNameEn;
  const dateLocale = isAr ? 'ar-EG-u-nu-latn' : 'en-US';
  const symbol = metalType === 'gold' ? 'XAU/USD' : 'XAG/USD';

  // Base price in local currency per gram
  const baseGramPrice = (spotPriceUsd * exchangeRate) / 31.1034768;

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setHoveredPoint(null);
    const res = await fetchMarketHistory({
      symbol,
      range: timeframe,
      currency: 'USD',
      unit: 'ounce',
    });

    if (res.success && Array.isArray(res.points) && res.points.length > 0) {
      setRawPoints(res.points);
      setCachedFlag(Boolean(res.cached));
      setStaleFlag(Boolean(res.stale));
      setSourceName(res.source || '');
      setUnavailable(false);
    } else {
      setRawPoints([]);
      setCachedFlag(Boolean(res.cached));
      setStaleFlag(Boolean(res.stale));
      setSourceName('');
      setUnavailable(true);
    }
    setLoading(false);
  }, [symbol, timeframe]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const chartData = useMemo(() => {
    if (!rawPoints.length) return [];

    const mapped = rawPoints.map((pt) => {
      const gramLocal = (pt.close * exchangeRate) / 31.1034768;
      const d = new Date(pt.timestamp);
      let label = '';
      if (timeframe === '1D') {
        label = d.toLocaleTimeString(dateLocale, { hour: '2-digit', minute: '2-digit' });
      } else if (timeframe === '1Y' || timeframe === 'ALL') {
        label = d.toLocaleDateString(dateLocale, { month: 'short', year: '2-digit' });
      } else {
        label = d.toLocaleDateString(dateLocale, { month: 'short', day: 'numeric' });
      }
      return { price: gramLocal, label };
    });

    if (isLive && baseGramPrice > 0 && mapped.length > 0) {
      mapped[mapped.length - 1] = {
        price: baseGramPrice,
        label: isAr ? 'الآن' : 'Now',
      };
    }

    return mapped;
  }, [rawPoints, exchangeRate, timeframe, isLive, baseGramPrice, dateLocale, isAr]);

  const minPrice = useMemo(
    () => (chartData.length ? Math.min(...chartData.map((d) => d.price)) : 0),
    [chartData]
  );
  const maxPrice = useMemo(
    () => (chartData.length ? Math.max(...chartData.map((d) => d.price)) : 1),
    [chartData]
  );
  const range = maxPrice - minPrice || 1;

  const svgWidth = 800;
  const svgHeight = 220;
  const paddingY = 25;

  const svgPoints = useMemo(() => {
    const denom = Math.max(1, chartData.length - 1);
    return chartData.map((d, index) => {
      const x = (index / denom) * svgWidth;
      const normalizedY = (d.price - minPrice) / range;
      const y = svgHeight - paddingY - normalizedY * (svgHeight - paddingY * 2);
      return { x, y, price: d.price, label: d.label };
    });
  }, [chartData, minPrice, range]);

  const pathD = useMemo(() => {
    if (svgPoints.length === 0) return '';
    return svgPoints.reduce((acc, point, i) => {
      return i === 0 ? `M ${point.x},${point.y}` : `${acc} L ${point.x},${point.y}`;
    }, '');
  }, [svgPoints]);

  const areaD = useMemo(() => {
    if (svgPoints.length === 0) return '';
    const firstX = svgPoints[0].x;
    const lastX = svgPoints[svgPoints.length - 1].x;
    return `${pathD} L ${lastX},${svgHeight} L ${firstX},${svgHeight} Z`;
  }, [pathD, svgPoints]);

  const startPrice = chartData[0]?.price || baseGramPrice;
  const endPrice = chartData[chartData.length - 1]?.price || baseGramPrice;
  const priceDiff = endPrice - startPrice;
  const percentDiff = startPrice > 0 ? (priceDiff / startPrice) * 100 : 0;
  const isPositive = priceDiff >= 0;

  const timeframes: { id: HistoryRange; label: string }[] = [
    { id: '1D', label: '1D' },
    { id: '1W', label: '1W' },
    { id: '1M', label: '1M' },
    { id: '6M', label: '6M' },
    { id: '1Y', label: '1Y' },
    { id: 'ALL', label: 'ALL' },
  ];

  const badge = loading
    ? { text: isAr ? 'جاري التحميل...' : 'Loading...', cls: 'bg-[#111115] border-white/15 text-[#D4D7DE]', dot: 'bg-[#8A8F99] animate-pulse' }
    : unavailable || chartData.length === 0
    ? { text: isAr ? 'غير متاح' : 'Unavailable', cls: 'bg-[#111115] border-white/15 text-[#8A8F99]', dot: 'bg-[#8A8F99]' }
    : staleFlag
    ? { text: isAr ? 'بيانات قديمة (Stale)' : 'Stale Data', cls: 'bg-[#111115] border-white/15 text-[#B0B5BF]', dot: 'bg-[#8A8F99]' }
    : cachedFlag || !isLive
    ? { text: isAr ? 'بيانات مخزنة (Cached)' : 'Cached Data', cls: 'bg-[#111115] border-white/15 text-[#D4D7DE]', dot: 'bg-[#B0B5BF]' }
    : { text: isAr ? 'مباشر Live' : 'Live', cls: 'bg-[#17171D] border-[#C9A24B]/40 text-[#D4D7DE]', dot: 'bg-[#C9A24B] animate-pulse' };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="bg-[#0B0B0F] rounded-2xl border border-white/10 p-5 space-y-4 shadow-sm transition-colors">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div>
          <div className="flex items-center flex-wrap gap-2 mb-1">
            <div className="p-1.5 rounded-lg bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE]">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2 className="text-base sm:text-lg font-black text-white">
              {isAr
                ? `الرسم البياني للسعر (${metalLabel} في ${countryName})`
                : `${metalLabel} Price Chart in ${countryName}`}
            </h2>
            <span className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${badge.cls}`}>
              <span className={`w-2 h-2 rounded-full ${badge.dot}`} />
              <span>{badge.text}</span>
            </span>
          </div>

          <p className="text-xs text-[#8A8F99]">
            {isAr ? (
              <>
                سلسلة السعر التاريخية الحقيقية لـ <strong className="text-[#D4D7DE]">{unitLabel}</strong> بـ{' '}
                {currencyName} ({currencyUnit})
                {sourceName ? ` • المصدر: ${sourceName}` : ''}
              </>
            ) : (
              <>
                Verified historical price series for <strong className="text-[#D4D7DE]">{unitLabel}</strong> in{' '}
                {currencyName} ({currencyUnit})
                {sourceName ? ` • Source: ${sourceName}` : ''}
              </>
            )}
          </p>
        </div>

        {/* Timeframe Switcher */}
        <div className="flex items-center gap-1 bg-[#111115] p-1 rounded-xl border border-white/10 text-xs font-bold w-full sm:w-auto justify-between sm:justify-start">
          {timeframes.map((tf) => (
            <button
              key={tf.id}
              type="button"
              onClick={() => setTimeframe(tf.id)}
              className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer ${
                timeframe === tf.id
                  ? 'bg-[#C9A24B] text-[#050506] font-black shadow-sm'
                  : 'text-[#8A8F99] hover:text-white'
              }`}
            >
              {tf.label}
            </button>
          ))}
        </div>
      </div>

      {/* Chart Stats summary */}
      <div className="flex items-center justify-between text-xs px-1">
        <div className="flex items-center gap-3">
          <div className="text-xl sm:text-2xl font-black font-mono text-white dir-ltr">
            {baseGramPrice > 0 ? (
              <>
                {baseGramPrice.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })}
                <span className="text-xs font-sans text-[#B0B5BF] mx-1">{currencyUnit}</span>
              </>
            ) : (
              '—'
            )}
          </div>

          {!loading && !unavailable && chartData.length > 0 && (
            <div
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg font-bold font-mono text-xs border ${
                isPositive
                  ? 'bg-emerald-500/12 text-emerald-400 border-emerald-500/35'
                  : 'bg-rose-500/12 text-rose-400 border-rose-500/35'
              }`}
            >
              <span>{isPositive ? '▲ +' : '▼ '}{percentDiff.toFixed(2)}%</span>
              <span>({isPositive ? '+' : ''}{priceDiff.toFixed(2)} {currencyUnit})</span>
            </div>
          )}
        </div>

        {!loading && !unavailable && chartData.length > 0 && (
          <div className="hidden sm:flex items-center gap-4 text-[#8A8F99] text-[11px] font-mono">
            <span>{isAr ? 'أعلى:' : 'High:'} {maxPrice.toFixed(2)}</span>
            <span>{isAr ? 'أدنى:' : 'Low:'} {minPrice.toFixed(2)}</span>
          </div>
        )}
      </div>

      {/* SVG Interactive Chart Canvas */}
      <div
        className="relative w-full h-[220px] pt-2 select-none"
        onMouseLeave={() => setHoveredPoint(null)}
      >
        {loading ? (
          <div className="w-full h-full rounded-xl bg-[#111115] border border-white/10 flex flex-col items-center justify-center gap-2 text-xs text-[#8A8F99]">
            <RefreshCw className="w-5 h-5 animate-spin text-[#D4D7DE]" />
            <span>{isAr ? 'جاري تحميل البيانات التاريخية...' : 'Loading historical market data...'}</span>
          </div>
        ) : unavailable || svgPoints.length === 0 ? (
          <div className="w-full h-full rounded-xl bg-[#111115] border border-white/15 flex flex-col items-center justify-center gap-2.5 text-center px-4">
            <AlertCircle className="w-6 h-6 text-[#D4D7DE]" />
            <p className="text-xs font-bold text-[#D4D7DE]">
              {isAr
                ? `البيانات التاريخية غير متاحة حالياً لهذا الإطار الزمني (${timeframe}).`
                : `Historical data is currently unavailable for this timeframe (${timeframe}).`}
            </p>
            <button
              type="button"
              onClick={() => void loadHistory()}
              className="px-4 py-1.5 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black cursor-pointer transition"
            >
              {isAr ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        ) : (
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-full overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={`chart-grad-${metalType}`} x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={metalType === 'gold' ? (isLight ? '#CFA140' : '#D4A847') : isLight ? '#7E8491' : '#B4B9C4'}
                  stopOpacity="0.32"
                />
                <stop
                  offset="100%"
                  stopColor={metalType === 'gold' ? (isLight ? '#CFA140' : '#D4A847') : isLight ? '#7E8491' : '#B4B9C4'}
                  stopOpacity="0.0"
                />
              </linearGradient>
            </defs>

            <line x1="0" y1={paddingY} x2={svgWidth} y2={paddingY} stroke={isLight ? 'rgba(166,128,48,0.18)' : 'rgba(255,255,255,0.10)'} strokeDasharray="3 3" />
            <line x1="0" y1={svgHeight / 2} x2={svgWidth} y2={svgHeight / 2} stroke={isLight ? 'rgba(166,128,48,0.18)' : 'rgba(255,255,255,0.10)'} strokeDasharray="3 3" />
            <line x1="0" y1={svgHeight - paddingY} x2={svgWidth} y2={svgHeight - paddingY} stroke={isLight ? 'rgba(166,128,48,0.18)' : 'rgba(255,255,255,0.10)'} strokeDasharray="3 3" />

            <path d={areaD} fill={`url(#chart-grad-${metalType})`} />

            <path
              d={pathD}
              fill="none"
              stroke={metalType === 'gold' ? (isLight ? '#B8892D' : '#D4A847') : isLight ? '#646B78' : '#D6DAE2'}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {hoveredPoint && (
              <>
                <line
                  x1={hoveredPoint.x}
                  y1={0}
                  x2={hoveredPoint.x}
                  y2={svgHeight}
                  stroke="#C9A24B"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={hoveredPoint.x}
                  cy={svgPoints.find((p) => p.x === hoveredPoint.x)?.y || 0}
                  r="6"
                  fill="#C9A24B"
                  stroke="#050506"
                  strokeWidth="2"
                />
              </>
            )}

            {svgPoints.map((pt, idx) => (
              <rect
                key={idx}
                x={pt.x - svgWidth / (svgPoints.length * 2)}
                y={0}
                width={svgWidth / svgPoints.length}
                height={svgHeight}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredPoint({ x: pt.x, price: pt.price, time: pt.label })}
              />
            ))}
          </svg>
        )}

        {hoveredPoint && (
          <div
            className="absolute top-2 pointer-events-none bg-[#111115] text-white border border-[#C9A24B]/40 px-3 py-1.5 rounded-xl shadow-xl text-xs font-mono z-10 -translate-x-1/2 transition-all"
            style={{ left: `${(hoveredPoint.x / svgWidth) * 100}%` }}
          >
            <div className="text-[10px] text-[#8A8F99]">{hoveredPoint.time}</div>
            <div className="font-extrabold text-white">
              {hoveredPoint.price.toFixed(2)} {country.symbolNative}
            </div>
          </div>
        )}
      </div>

      {chartData.length > 0 && (
        <div className="flex items-center justify-between text-[11px] text-[#8A8F99] border-t border-white/10 pt-2 font-mono">
          <span>{chartData[0]?.label}</span>
          <span>{chartData[Math.floor(chartData.length / 2)]?.label}</span>
          <span>{chartData[chartData.length - 1]?.label}</span>
        </div>
      )}
    </div>
  );
};
