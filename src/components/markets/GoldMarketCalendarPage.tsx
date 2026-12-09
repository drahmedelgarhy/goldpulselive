import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  RefreshCw,
  Filter,
  Globe,
  Info,
  AlertCircle,
  Clock,
  TrendingUp,
} from 'lucide-react';
import {
  economicCalendarService,
  EconomicCalendarEvent,
} from '../../services/economicCalendarService';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { InContentNativeAd } from '../ads/InContentNativeAd';

export interface GoldMarketCalendarPageProps {
  onNavigateTab?: (tab: string) => void;
}

export const GoldMarketCalendarPage: React.FC<GoldMarketCalendarPageProps> = ({
  onNavigateTab,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [events, setEvents] = useState<EconomicCalendarEvent[]>([]);
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [impactFilter, setImpactFilter] = useState<'ALL' | 'HIGH' | 'MED' | 'LOW'>('ALL');
  const [loading, setLoading] = useState(true);
  const [cachedFlag, setCachedFlag] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const [sourceName, setSourceName] = useState('');

  const loadCalendar = async () => {
    setLoading(true);
    const res = await economicCalendarService.fetchEvents();
    if (res.success && Array.isArray(res.events)) {
      setEvents(res.events);
      setCachedFlag(Boolean(res.cached));
      setUnavailable(Boolean(res.unavailable));
      setSourceName(res.source || '');
    } else {
      setEvents([]);
      setUnavailable(true);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadCalendar();
  }, []);

  useEffect(() => {
    updateHeadMetaData({
      title: isAr
        ? 'التقويم الاقتصادي وتأثير الفائدة والتضخم على الذهب | نبض الذهب مباشر'
        : 'Global Economic Calendar & Gold Impact | نبض الذهب مباشر',
      description: isAr
        ? 'تابع جدول بيانات التضخم CPI، قرارات الفيدرالي، وتقارير الوظائف المؤثرة على أسعار الذهب XAU/USD والعملات.'
        : 'Track upcoming inflation releases, central bank rate decisions, and macro events driving gold prices.',
      canonicalUrl: 'https://goldpulselive.com/calendar',
    });
  }, [isAr]);

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (currencyFilter !== 'ALL' && e.currency !== currencyFilter) return false;
      if (impactFilter !== 'ALL' && e.impact !== impactFilter) return false;
      return true;
    });
  }, [events, currencyFilter, impactFilter]);

  const currencies = ['ALL', 'USD', 'EUR', 'GBP', 'JPY', 'EGP', 'SAR', 'CNY'];

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 pb-12 font-['IBM_Plex_Sans_Arabic',sans-serif]">
      {/* Header Banner */}
      <div className="goldprice-panel rounded-3xl p-6 sm:p-8 border border-white/10">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-xs font-black">
                <Calendar className="w-3.5 h-3.5" />
                <span>{isAr ? 'التقويم الاقتصادي الكلي' : 'Macro Economic Calendar'}</span>
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
                  unavailable
                    ? 'bg-[#111115] border-white/20 text-[#B0B5BF]'
                    : cachedFlag
                    ? 'bg-[#111115] border-[#C9A24B]/35 text-[#D4D7DE]'
                    : 'bg-[#111115] border-[#C9A24B]/45 text-[#F5F6F8]'
                }`}
              >
                {loading
                  ? isAr ? 'جاري التحديث...' : 'Loading...'
                  : unavailable
                  ? isAr ? 'غير متاح' : 'Unavailable'
                  : cachedFlag
                  ? isAr ? 'مخزن مؤقتاً' : 'Cached Schedule'
                  : isAr ? 'جدول اقتصادي محدّث' : 'Live Schedule'}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {isAr ? 'أجندة البيانات الاقتصادية المحركة لأسعار الذهب' : 'Gold-Moving Macro Releases & Central Bank Calendar'}
            </h1>
            <p className="text-xs sm:text-sm text-[#D4D7DE] max-w-3xl">
              {isAr
                ? 'عرض شفاف لمواعيد المؤشرات المجدولة (الفائدة، التضخم CPI، التوظيف NFP) مع توضيح آلية تأثير كل خبر على الذهب والدولار دون اختلاق أرقام فعلية قبل صدورها الرسمي.'
                : 'Transparent release schedule covering interest rates, CPI inflation, and employment data with gold transmission guides — actual prints remain pending until official release.'}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void loadCalendar()}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث الجدول' : 'Refresh'}</span>
            </button>
            {onNavigateTab && (
              <button
                type="button"
                onClick={() => onNavigateTab('news')}
                className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black cursor-pointer"
              >
                {isAr ? 'مركز الأخبار' : 'News Hub'}
              </button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="mt-5 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {currencies.map((cur) => (
              <button
                key={cur}
                type="button"
                onClick={() => setCurrencyFilter(cur)}
                className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                  currencyFilter === cur
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'bg-[#0A0A0D] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                {cur === 'ALL' ? (isAr ? 'كل العملات' : 'All Currencies') : cur}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#8A8F99]" />
            {(['ALL', 'HIGH', 'MED', 'LOW'] as const).map((imp) => (
              <button
                key={imp}
                type="button"
                onClick={() => setImpactFilter(imp)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-black border cursor-pointer ${
                  impactFilter === imp
                    ? 'bg-[#C9A24B] border-[#C9A24B] text-[#050506]'
                    : 'bg-[#0A0A0D] border-white/10 text-[#8A8F99]'
                }`}
              >
                {imp === 'ALL' ? (isAr ? 'كل التأثيرات' : 'All Impact') : imp}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar In-Content Ad Slot #1 (After Opening Schedule Overview & Filters) */}
      <InContentNativeAd
        slotKey="page:calendar:slot-1"
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={8}
      />

      {/* Events Table */}
      <div className="goldprice-panel rounded-3xl border border-white/10 overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-xs text-[#8A8F99] flex flex-col items-center gap-2">
            <RefreshCw className="w-6 h-6 text-[#D4D7DE] animate-spin" />
            <span>{isAr ? 'جاري جلب الأجندة الاقتصادية...' : 'Fetching macro schedule...'}</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-2">
            <AlertCircle className="w-8 h-8 text-[#D4D7DE] mx-auto" />
            <p className="text-sm font-bold text-white">
              {isAr ? 'لا توجد أحداث تطابق الفلتر المحدد حالياً.' : 'No scheduled events match your active filters.'}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {filtered.map((ev) => {
              const impactBadge =
                ev.impact === 'HIGH'
                  ? 'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/50'
                  : ev.impact === 'MED'
                  ? 'bg-[#111115] text-[#D4D7DE] border-white/20'
                  : 'bg-[#0A0A0D] text-[#8A8F99] border-white/10';

              return (
                <div key={ev.id} className="p-4 sm:p-5 hover:bg-white/[0.02] transition space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3 flex-wrap">
                      <span className="px-2.5 py-1 rounded-lg bg-[#0A0A0D] border border-white/15 font-mono text-xs font-black text-[#D4D7DE]">
                        {ev.currency}
                      </span>
                      <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black ${impactBadge}`}>
                        {ev.impact}
                      </span>
                      <span className="text-xs font-mono text-[#8A8F99] flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                        {ev.date} • {ev.time} UTC
                      </span>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-mono">
                      <div>
                        <span className="text-[#8A8F99] font-sans mr-1">{isAr ? 'التقدير:' : 'Est:'}</span>
                        <span className="text-[#D4D7DE] font-bold">{ev.forecast || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[#8A8F99] font-sans mr-1">{isAr ? 'السابق:' : 'Prev:'}</span>
                        <span className="text-[#B0B5BF]">{ev.previous || '—'}</span>
                      </div>
                      <div>
                        <span className="text-[#8A8F99] font-sans mr-1">{isAr ? 'الفعلي:' : 'Actual:'}</span>
                        <span className="text-[#F5F6F8] font-black">{ev.actual || (isAr ? 'قيد الانتظار' : 'Pending')}</span>
                      </div>
                    </div>
                  </div>

                  <h3 className="text-sm sm:text-base font-black text-white">{ev.eventAr}</h3>

                  {(ev.goldImpactHintAr || ev.goldImpactHintEn) && (
                    <div className="flex items-start gap-2 text-xs text-[#D4D7DE] bg-[#0A0A0D] border border-white/10 rounded-xl p-3">
                      <TrendingUp className="w-4 h-4 text-[#D4D7DE] shrink-0 mt-0.5" />
                      <span>{isAr ? ev.goldImpactHintAr : ev.goldImpactHintEn || ev.goldImpactHintAr}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Calendar In-Content Ad Slot #2 (After Economic Events List) */}
      <InContentNativeAd
        slotKey="page:calendar:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native"
        priority={6}
      />

      {/* Transparency Footer */}
      <div className="goldprice-panel rounded-2xl p-4 border border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs text-[#8A8F99]">
        <div className="flex items-center gap-2">
          <Info className="w-4 h-4 text-[#B0B5BF] shrink-0" />
          <span>
            {isAr
              ? 'الأرقام الفعلية لا تُعرض قبل الصدور الرسمي من البنوك المركزية أو الجهات الإحصائية؛ البيانات الحالية إرشادية للجدولة والتحليل الكلي.'
              : 'Pending official prints are never fabricated ahead of central bank/statistical releases.'}
          </span>
        </div>
        {sourceName && <span className="font-mono text-[11px]">{sourceName}</span>}
      </div>
    </div>
  );
};
