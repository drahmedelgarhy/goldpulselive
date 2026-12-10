import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, Calendar, Clock, Radio } from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { ALL_COUNTRIES, TROY_OUNCE_GRAMS, getCountryBySlug } from '../../data/countriesData';
import { economicCalendarService, type EconomicCalendarEvent } from '../../services/economicCalendarService';

export interface LiveRetentionTopBarProps {
  xauUsd: number;
  xauPct: number;
  selectedCountrySlug: string;
  onNavigateCalendar: () => void;
}

const TAB_TICKER_STORAGE_KEY = 'gpl_live_tab_ticker_v1';

interface NextMacroTarget {
  id: string;
  targetMs: number;
  titleAr: string;
  titleEn: string;
  currency: string;
  impact: 'HIGH' | 'MED' | 'LOW';
}

function getNextWeekdaySessionTarget(nowMs: number): NextMacroTarget {
  const probe = new Date(nowMs);
  probe.setUTCHours(13, 30, 0, 0);
  if (probe.getTime() <= nowMs) {
    probe.setUTCDate(probe.getUTCDate() + 1);
  }
  while (probe.getUTCDay() === 0 || probe.getUTCDay() === 6) {
    probe.setUTCDate(probe.getUTCDate() + 1);
  }
  return {
    id: 'macro_ny_session',
    targetMs: probe.getTime(),
    titleAr: 'جلسة البيانات الأمريكية وحركة الذهب',
    titleEn: 'US Macro & NY Gold Session',
    currency: 'USD',
    impact: 'HIGH',
  };
}

function parseEventTimestamp(ev: EconomicCalendarEvent): number | null {
  if (ev.scheduledIso) {
    const ms = Date.parse(ev.scheduledIso);
    if (Number.isFinite(ms)) return ms;
  }
  if (ev.date) {
    const cleanTime = /^\d{1,2}:\d{2}$/.test(String(ev.time || ''))
      ? `${String(ev.time).padStart(5, '0')}:00Z`
      : '13:30:00Z';
    const ms = Date.parse(`${ev.date}T${cleanTime}`);
    if (Number.isFinite(ms)) return ms;
  }
  return null;
}

function formatCountdown(diffMs: number): string {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86_400);
  const hours = Math.floor((totalSec % 86_400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
}

export const LiveRetentionTopBar: React.FC<LiveRetentionTopBarProps> = ({
  xauUsd,
  xauPct,
  selectedCountrySlug,
  onNavigateCalendar,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { egyptGoldPrices, getExchangeRate } = useMarketData();

  const [tabTickerEnabled, setTabTickerEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return localStorage.getItem(TAB_TICKER_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [events, setEvents] = useState<EconomicCalendarEvent[]>([]);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const initialTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'نبض الذهب مباشر'
  );

  // Tick every 1 second for smooth macro countdown
  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Load economic calendar events on mount
  useEffect(() => {
    let active = true;
    economicCalendarService
      .fetchEvents()
      .then((res) => {
        if (active && Array.isArray(res?.events)) {
          setEvents(res.events);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Persist tab ticker preference
  const toggleTabTicker = () => {
    setTabTickerEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(TAB_TICKER_STORAGE_KEY, next ? 'true' : 'false');
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  const countryInfo = useMemo(
    () => getCountryBySlug(selectedCountrySlug) || ALL_COUNTRIES[0],
    [selectedCountrySlug]
  );

  const primaryLocalGram = useMemo(() => {
    const gramUsd24 = xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0;
    if (countryInfo.slug === 'egypt') {
      const match21 = egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice;
      if (match21 && match21 > 0) return match21;
      const egpRate = getExchangeRate('EGP', countryInfo.defaultExchangeRate);
      return gramUsd24 * egpRate * (21 / 24);
    }
    const fx = getExchangeRate(countryInfo.currencyCode, countryInfo.defaultExchangeRate);
    return gramUsd24 * fx;
  }, [countryInfo, xauUsd, egyptGoldPrices, getExchangeRate]);

  // Live Browser Tab Title Ticker
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (!tabTickerEnabled || xauUsd <= 0) {
      if (initialTitleRef.current) {
        document.title = initialTitleRef.current;
      }
      return;
    }

    const arrow = xauPct >= 0 ? '▲' : '▼';
    const isEgypt = countryInfo.slug === 'egypt';
    const decimals = isEgypt ? 0 : (countryInfo.currencyDecimals ?? 2);
    const formattedLocal =
      primaryLocalGram > 0
        ? primaryLocalGram.toLocaleString('en-US', {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })
        : '—';

    document.title = isAr
      ? `${arrow} $${xauUsd.toFixed(1)} | ${countryInfo.nameAr} ${isEgypt ? '21' : '24'}: ${formattedLocal} ${countryInfo.symbolNative} — نبض الذهب`
      : `${arrow} $${xauUsd.toFixed(1)} | ${countryInfo.nameEn} ${isEgypt ? '21K' : '24K'}: ${formattedLocal} ${countryInfo.currencyCode} — GoldPulse`;
  }, [tabTickerEnabled, xauUsd, xauPct, countryInfo, primaryLocalGram, isAr]);

  // Restore original document title on unmount (e.g., navigating away from homepage)
  useEffect(() => {
    const savedTitle = initialTitleRef.current;
    return () => {
      if (typeof document !== 'undefined' && savedTitle) {
        document.title = savedTitle;
      }
    };
  }, []);

  // Resolve next upcoming HIGH (or MED) economic event
  const nextMacro: NextMacroTarget = useMemo(() => {
    const candidates: NextMacroTarget[] = [];
    for (const ev of events) {
      const ms = parseEventTimestamp(ev);
      if (ms !== null && ms > nowMs) {
        const upImpact = String(ev.impact || 'MED').toUpperCase();
        const impact: 'HIGH' | 'MED' | 'LOW' =
          upImpact === 'HIGH' ? 'HIGH' : upImpact === 'LOW' ? 'LOW' : 'MED';
        candidates.push({
          id: ev.id,
          targetMs: ms,
          titleAr: ev.eventAr || ev.eventEn || 'بيان اقتصادي مرتقب',
          titleEn: ev.eventEn || ev.eventAr || 'Upcoming Macro Release',
          currency: ev.currency || 'USD',
          impact,
        });
      }
    }
    candidates.sort((a, b) => a.targetMs - b.targetMs);
    const highFirst = candidates.find((c) => c.impact === 'HIGH');
    if (highFirst) return highFirst;
    const medFirst = candidates.find((c) => c.impact === 'MED');
    if (medFirst) return medFirst;
    return getNextWeekdaySessionTarget(nowMs);
  }, [events, nowMs]);

  const remainingText = formatCountdown(nextMacro.targetMs - nowMs);
  const DirArrow = isAr ? ArrowUpLeft : ArrowUpRight;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="gpl-crystal-slab !rounded-2xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 min-w-0 max-w-full"
    >
      {/* Next Gold-Moving Macro Countdown */}
      <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
        <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-black text-[#18181B] dark:text-[#F4F4F6] shrink-0">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-ping" />
          <Calendar className="w-3 h-3 shrink-0" />
          <span>{isAr ? 'حدث مؤثر على الذهب' : 'GOLD MACRO'}</span>
        </span>

        <span className="text-[11px] sm:text-xs font-extrabold text-[#141416] dark:text-[#FFFDF7] truncate max-w-[240px] sm:max-w-[340px]">
          {isAr ? nextMacro.titleAr : nextMacro.titleEn}
        </span>

        <span
          dir="ltr"
          className="gp-num tabular-nums inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#18181B]/[0.07] dark:bg-white/10 text-[11px] font-black text-[#141416] dark:text-[#FFFDF7] shrink-0"
        >
          <Clock className="w-3 h-3 shrink-0" />
          <span>{remainingText}</span>
        </span>

        <button
          type="button"
          onClick={onNavigateCalendar}
          className="gpl-crystal-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold text-[#18181B] dark:text-[#E4E4E7] hover:underline cursor-pointer shrink-0"
        >
          <span>{isAr ? 'الأجندة' : 'Calendar'}</span>
          <DirArrow className="w-3 h-3" />
        </button>
      </div>

      {/* Live Browser Tab Ticker Toggle */}
      <button
        type="button"
        onClick={toggleTabTicker}
        aria-pressed={tabTickerEnabled}
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] font-black transition cursor-pointer shrink-0 ${
          tabTickerEnabled
            ? 'gpl-gold3d-pill'
            : 'gpl-crystal-pill text-[#52525B] dark:text-[#D4D4D8]'
        }`}
      >
        <Radio className={`w-3 h-3 shrink-0 ${tabTickerEnabled ? 'animate-pulse' : ''}`} />
        <span>
          {isAr
            ? tabTickerEnabled
              ? 'السعر الحي بالتبويب: مفعل'
              : 'السعر الحي بالتبويب: متوقف'
            : tabTickerEnabled
              ? 'Live Tab Price: ON'
              : 'Live Tab Price: OFF'}
        </span>
      </button>
    </div>
  );
};

export default LiveRetentionTopBar;
