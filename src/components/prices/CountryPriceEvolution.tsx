import React, { useEffect, useState } from 'react';
import { Clock, TrendingUp, TrendingDown } from 'lucide-react';
import { CountryData } from '../../data/countriesData';
import { fetchMarketHistory, HistoryRange } from '../../services/marketHistoryService';
import { useAppConfig } from '../../providers/AppConfigProvider';

interface CountryPriceEvolutionProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  spotPriceUsd: number;
  exchangeRate: number;
}

interface PeriodMetric {
  range: HistoryRange;
  periodAr: string;
  periodEn: string;
  loading: boolean;
  unavailable: boolean;
  cached: boolean;
  percent: number;
  diff: number;
  sparkline: number[];
}

const PERIOD_SPECS: { range: HistoryRange; periodAr: string; periodEn: string }[] = [
  { range: '1D', periodAr: 'تغير اليوم (24h)', periodEn: 'Today (24h)' },
  { range: '1W', periodAr: 'تغير الأسبوع (7D)', periodEn: 'Weekly (7D)' },
  { range: '1M', periodAr: 'تغير الشهر (30D)', periodEn: 'Monthly (30D)' },
  { range: '1Y', periodAr: 'تغير السنة (365D)', periodEn: 'Yearly (365D)' },
];

export const CountryPriceEvolution: React.FC<CountryPriceEvolutionProps> = ({
  country,
  metalType,
  exchangeRate,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const metalLabel = metalType === 'gold' ? (isAr ? 'الذهب' : 'Gold') : (isAr ? 'الفضة' : 'Silver');
  const countryName = isAr ? country.nameAr : country.nameEn;
  const currencyUnit = isAr ? country.symbolNative : country.currencyCode;
  const symbol = metalType === 'gold' ? 'XAU/USD' : 'XAG/USD';

  const [metrics, setMetrics] = useState<PeriodMetric[]>(() =>
    PERIOD_SPECS.map((s) => ({
      range: s.range,
      periodAr: s.periodAr,
      periodEn: s.periodEn,
      loading: true,
      unavailable: false,
      cached: false,
      percent: 0,
      diff: 0,
      sparkline: [],
    }))
  );

  useEffect(() => {
    let active = true;
    setMetrics(
      PERIOD_SPECS.map((s) => ({
        range: s.range,
        periodAr: s.periodAr,
        periodEn: s.periodEn,
        loading: true,
        unavailable: false,
        cached: false,
        percent: 0,
        diff: 0,
        sparkline: [],
      }))
    );

    void Promise.all(
      PERIOD_SPECS.map(async (spec) => {
        const res = await fetchMarketHistory({
          symbol,
          range: spec.range,
          currency: 'USD',
          unit: 'ounce',
        });

        if (!res.success || !res.points || res.points.length < 2) {
          return {
            range: spec.range,
            periodAr: spec.periodAr,
            periodEn: spec.periodEn,
            loading: false,
            unavailable: true,
            cached: Boolean(res.cached),
            percent: 0,
            diff: 0,
            sparkline: [],
          } as PeriodMetric;
        }

        const localSeries = res.points.map((pt) => (pt.close * exchangeRate) / 31.1034768);
        const first = localSeries[0];
        const last = localSeries[localSeries.length - 1];
        const diff = last - first;
        const percent = first > 0 ? (diff / first) * 100 : 0;

        // Sample up to 14 evenly spaced points for crisp sparkline SVG
        const step = Math.max(1, Math.floor(localSeries.length / 14));
        const sparkline = localSeries.filter((_, idx) => idx % step === 0 || idx === localSeries.length - 1);

        return {
          range: spec.range,
          periodAr: spec.periodAr,
          periodEn: spec.periodEn,
          loading: false,
          unavailable: false,
          cached: Boolean(res.cached),
          percent,
          diff,
          sparkline,
        } as PeriodMetric;
      })
    ).then((resolved) => {
      if (active) setMetrics(resolved);
    });

    return () => {
      active = false;
    };
  }, [symbol, exchangeRate]);

  const anyCached = metrics.some((m) => !m.loading && !m.unavailable && m.cached);

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="bg-[#0B0B0F] rounded-2xl border border-white/10 p-5 space-y-4 shadow-sm transition-colors">
      <div className="flex items-center justify-between border-b border-white/10 pb-3 gap-2 flex-wrap">
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <Clock className="w-5 h-5 text-[#D4D7DE]" />
          <span>
            {isAr
              ? `تطور سعر ${metalLabel} في ${countryName} خلال الفترات الزمنية`
              : `${metalLabel} Price Performance in ${countryName}`}
          </span>
        </h3>
        <span className="text-xs text-[#8A8F99] font-medium">
          {anyCached
            ? isAr
              ? 'سجل تاريخي مخزن مؤقتاً'
              : 'Cached historical series'
            : isAr
              ? 'سلسلة تاريخية حقيقية'
              : 'Verified historical series'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {metrics.map((ev) => {
          const isUp = ev.diff >= 0;
          const maxVal = ev.sparkline.length ? Math.max(...ev.sparkline) : 1;
          const minVal = ev.sparkline.length ? Math.min(...ev.sparkline) : 0;
          const range = maxVal - minVal || 1;

          return (
            <div
              key={ev.range}
              className="p-4 rounded-xl bg-[#111115] border border-white/10 space-y-2 hover:border-[#C9A24B]/45 transition"
            >
              <div className="flex items-center justify-between text-xs text-[#8A8F99]">
                <span>{isAr ? ev.periodAr : ev.periodEn}</span>
                {ev.loading ? (
                  <span className="text-[10px] text-[#D4D7DE] font-bold">
                    {isAr ? 'جاري التحميل...' : 'Loading...'}
                  </span>
                ) : ev.unavailable ? (
                  <span className="text-[10px] text-[#8A8F99] font-bold">
                    {isAr ? 'غير متاح' : 'Unavailable'}
                  </span>
                ) : (
                  <span
                    className={`flex items-center gap-1 font-bold font-mono px-2 py-0.5 rounded border ${
                      isUp ? 'bg-[#17171D] text-[#D4D7DE] border-[#C9A24B]/35' : 'bg-[#0B0B0F] text-[#B0B5BF] border-white/15'
                    }`}
                  >
                    {isUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                    <span>{isUp ? '+' : ''}{ev.percent.toFixed(2)}%</span>
                  </span>
                )}
              </div>

              {ev.loading ? (
                <div className="h-12 rounded-lg bg-[#17171D] animate-pulse" />
              ) : ev.unavailable || ev.sparkline.length < 2 ? (
                <div className="text-xs text-[#8A8F99] py-3">
                  {isAr ? 'بيانات الفترة غير متوفرة حالياً' : 'Period data currently unavailable'}
                </div>
              ) : (
                <>
                  <div className="text-lg font-black text-white font-mono dir-ltr flex items-baseline justify-between">
                    <span>
                      {isUp ? '+' : ''}{ev.diff.toFixed(2)}{' '}
                      <span className="text-xs font-sans text-[#B0B5BF]">{currencyUnit}</span>
                    </span>
                  </div>

                  <div className="h-8 w-full pt-1">
                    <svg viewBox="0 0 100 30" className="w-full h-full overflow-visible">
                      <path
                        d={ev.sparkline.reduce((acc, val, idx) => {
                          const x = (idx / (ev.sparkline.length - 1)) * 100;
                          const y = 30 - ((val - minVal) / range) * 26;
                          return idx === 0 ? `M ${x},${y}` : `${acc} L ${x},${y}`;
                        }, '')}
                        fill="none"
                        stroke={isUp ? '#C9A24B' : '#8A8F99'}
                        strokeWidth="2"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
