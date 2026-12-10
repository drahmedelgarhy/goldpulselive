import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, BellRing, Plus, Sparkles, TrendingDown, TrendingUp, X } from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';
import { ALL_COUNTRIES, TROY_OUNCE_GRAMS, getCountryBySlug } from '../../data/countriesData';
import {
  priceAlertsService,
  type AlertTriggerEvent,
  type SmartPriceAlert,
} from '../../services/priceAlertsService';

export interface SmartOpportunityAlertsBarProps {
  selectedCountrySlug: string;
  xauUsd: number;
  rsiValue?: number | null;
  onOpenCustomAlert: () => void;
}

export const SmartOpportunityAlertsBar: React.FC<SmartOpportunityAlertsBarProps> = ({
  selectedCountrySlug,
  xauUsd,
  onOpenCustomAlert,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { egyptGoldPrices, getExchangeRate } = useMarketData();

  const [alerts, setAlerts] = useState<SmartPriceAlert[]>(() => priceAlertsService.getAlerts());
  const [recentTrigger, setRecentTrigger] = useState<AlertTriggerEvent | null>(null);
  const lastSeenTrigIdRef = useRef<string>(
    priceAlertsService.getTriggerHistory()[0]?.id || ''
  );

  useEffect(() => {
    return priceAlertsService.subscribe(() => {
      setAlerts(priceAlertsService.getAlerts());
      const latest = priceAlertsService.getTriggerHistory()[0];
      if (latest && latest.id !== lastSeenTrigIdRef.current) {
        lastSeenTrigIdRef.current = latest.id;
        setRecentTrigger(latest);
      }
    });
  }, []);

  const countryInfo = useMemo(
    () => getCountryBySlug(selectedCountrySlug) || ALL_COUNTRIES[0],
    [selectedCountrySlug]
  );
  const isEgypt = countryInfo.slug === 'egypt';
  const primaryKarat = isEgypt ? '21K' : '24K';

  const currentCountryGram = useMemo(() => {
    const gramUsd24 = xauUsd > 0 ? xauUsd / TROY_OUNCE_GRAMS : 0;
    if (isEgypt) {
      const m21 = egyptGoldPrices.find((p) => String(p.karat).includes('21'))?.sellPrice;
      if (m21 && m21 > 0) return m21;
    }
    const fx = getExchangeRate(countryInfo.currencyCode, countryInfo.defaultExchangeRate);
    return gramUsd24 * fx * (isEgypt ? 21 / 24 : 1);
  }, [countryInfo, isEgypt, xauUsd, egyptGoldPrices, getExchangeRate]);

  const presets = useMemo(() => {
    const dipTarget = currentCountryGram > 0 ? Number((currentCountryGram * 0.985).toFixed(2)) : 0;
    const countrySymbol = `GOLD-${countryInfo.slug.toUpperCase()}-${primaryKarat}`;

    return [
      {
        id: 'fair_gap',
        icon: Sparkles,
        labelAr: '🎯 فرصة السعر العادل (مصر)',
        labelEn: '🎯 Egypt Fair Price Parity',
        symbol: 'SAGHA-FAIR-GAP-EGP',
        assetName: isAr ? 'فجوة السعر العادل (مصر)' : 'Egypt Fair Price Gap',
        condition: 'below' as const,
        targetPrice: 0,
        currency: 'EGP',
        countrySlug: 'egypt',
        karat: undefined,
        note: 'preset:fair_gap',
      },
      {
        id: 'country_dip',
        icon: TrendingDown,
        labelAr: `📉 اقتناص هبوط -1.5% (${countryInfo.nameAr})`,
        labelEn: `📉 -1.5% Dip Alert (${countryInfo.nameEn})`,
        symbol: countrySymbol,
        assetName: isAr
          ? `ذهب ${countryInfo.nameAr} (${primaryKarat})`
          : `${countryInfo.nameEn} Gold (${primaryKarat})`,
        condition: 'below' as const,
        targetPrice: dipTarget,
        currency: countryInfo.currencyCode,
        countrySlug: countryInfo.slug,
        karat: primaryKarat,
        note: `preset:dip_${countryInfo.slug}`,
      },
      {
        id: 'xau_up',
        icon: TrendingUp,
        labelAr: '🚀 اختراق الأونصة +$25',
        labelEn: '🚀 Gold Breakout +$25',
        symbol: 'XAU/USD',
        assetName: 'XAU/USD Spot Gold',
        condition: 'above' as const,
        targetPrice: xauUsd > 0 ? Math.round(xauUsd + 25) : 0,
        currency: 'USD',
        countrySlug: undefined,
        karat: undefined,
        note: 'preset:xau_breakout_25',
      },
      {
        id: 'xau_down',
        icon: TrendingDown,
        labelAr: '⚡ هبوط الأونصة -$25',
        labelEn: '⚡ Gold Dip -$25',
        symbol: 'XAU/USD',
        assetName: 'XAU/USD Spot Gold',
        condition: 'below' as const,
        targetPrice: xauUsd > 0 ? Math.round(Math.max(100, xauUsd - 25)) : 0,
        currency: 'USD',
        countrySlug: undefined,
        karat: undefined,
        note: 'preset:xau_dip_25',
      },
    ];
  }, [countryInfo, primaryKarat, currentCountryGram, xauUsd, isAr]);

  const togglePreset = async (preset: (typeof presets)[number]) => {
    const existing = alerts.find(
      (a) =>
        a.active &&
        (a.note === preset.note || (a.symbol === preset.symbol && a.condition === preset.condition))
    );
    if (existing) {
      await priceAlertsService.deleteAlert(existing.id);
      return;
    }

    if (preset.symbol !== 'SAGHA-FAIR-GAP-EGP' && preset.targetPrice <= 0) return;
    await priceAlertsService.ensureWebPushPermission().catch(() => false);
    await priceAlertsService.createAlert({
      assetId: preset.symbol,
      symbol: preset.symbol,
      assetName: preset.assetName,
      targetPrice: preset.targetPrice,
      condition: preset.condition,
      countrySlug: preset.countrySlug,
      karat: preset.karat,
      currency: preset.currency,
      cooldownMinutes: 60,
      channels: ['in_app', 'web_push'],
      note: preset.note,
    });
  };

  const activeAlertsCount = alerts.filter((a) => a.active).length;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="gpl-crystal-slab !rounded-2xl p-3 sm:p-4 space-y-2.5 min-w-0 max-w-full"
    >
      {/* Live Trigger Toast */}
      {recentTrigger && (
        <div className="rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-3 py-2 flex items-center justify-between gap-2 text-xs font-black text-emerald-900 dark:text-emerald-200">
          <div className="flex items-center gap-2 min-w-0">
            <BellRing className="w-4 h-4 shrink-0 text-emerald-600 animate-bounce" />
            <span className="truncate">
              {recentTrigger.title}: {recentTrigger.message}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setRecentTrigger(null)}
            aria-label={isAr ? 'إغلاق التنبيه' : 'Dismiss alert'}
            className="p-0.5 hover:opacity-75 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-black text-[#18181B] dark:text-[#F4F4F6]">
            <Bell className="w-3 h-3" />
            <span>{isAr ? 'تنبيهات فرص الشراء الذكية (بضغطة زر)' : '1-Tap Smart Opportunity Alerts'}</span>
          </span>
          {activeAlertsCount > 0 && (
            <span className="gpl-emerald-gem px-2 py-0.5 rounded-full text-[10px] font-black">
              {isAr ? `${activeAlertsCount} تنبيه نشط` : `${activeAlertsCount} active`}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onOpenCustomAlert}
          className="gpl-crystal-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold text-[#18181B] dark:text-[#FFFDF7] cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>{isAr ? 'تنبيه مخصص' : 'Custom Alert'}</span>
        </button>
      </div>

      {/* 4 One-Click Smart Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        {presets.map((p) => {
          const isActive = alerts.some(
            (a) =>
              a.active &&
              (a.note === p.note || (a.symbol === p.symbol && a.condition === p.condition))
          );
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => void togglePreset(p)}
              aria-pressed={isActive}
              className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold transition cursor-pointer inline-flex items-center gap-1.5 ${
                isActive
                  ? 'gpl-gold3d-pill ring-1 ring-emerald-500/50'
                  : 'gpl-crystal-pill text-[#2B2926] dark:text-[#DDD2BA] hover:border-[#18181B]/40'
              }`}
            >
              <span>{isAr ? p.labelAr : p.labelEn}</span>
              {isActive && <span className="text-[9.5px] opacity-90">✓</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default SmartOpportunityAlertsBar;
