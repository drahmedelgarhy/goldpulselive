import React, { useCallback, useEffect, useState } from 'react';
import { Bell, BellRing, Plus, Trash2 } from 'lucide-react';
import { getIosCountry, IOS_COUNTRIES } from '../countries';
import {
  createServerAlert,
  deleteServerAlert,
  fetchServerAlerts,
  registerIosPushDevice,
  toggleServerAlert,
} from '../api';
import { getIosIdToken } from '../firebaseIos';
import { requestIosPushToken, triggerHaptic } from '../native/bridges';
import { iosStore } from '../store';
import type { CountryGoldSnapshot, EgyptLocalSnapshot, IosLang, ServerPriceAlert } from '../types';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';

interface AlertsScreenProps {
  lang: IosLang;
  countrySlug: string;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
  deviceId: string | null;
  onDeviceRegistered: (id: string) => void;
}

export const AlertsScreen: React.FC<AlertsScreenProps> = ({
  lang,
  countrySlug,
  egypt,
  countryGold,
  deviceId,
  onDeviceRegistered,
}) => {
  const isAr = lang === 'ar';
  const [alerts, setAlerts] = useState<ServerPriceAlert[]>([]);
  const [loading, setLoading] = useState(false);
  const [enabling, setEnabling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [alertCountry, setAlertCountry] = useState(countrySlug);
  const [targetKey, setTargetKey] = useState('21');
  const [condition, setCondition] = useState<'above' | 'below' | 'pct_change' | 'daily_summary'>('below');
  const [targetValue, setTargetValue] = useState('');
  const [pctValue, setPctValue] = useState('2');
  const [summaryHour, setSummaryHour] = useState('10');
  const [repeatMode, setRepeatMode] = useState<'once' | 'daily'>('once');
  const [cooldownMin, setCooldownMin] = useState('60');

  const selectedCountryObj = getIosCountry(alertCountry);

  const currentHintPrice =
    alertCountry === 'egypt' && egypt
      ? targetKey === '24'
        ? egypt.karats.k24.sell
        : targetKey === '22'
        ? egypt.karats.k22.sell
        : targetKey === '18'
        ? egypt.karats.k18.sell
        : targetKey === '14'
        ? egypt.karats.k14.sell
        : targetKey === 'pound'
        ? egypt.karats.goldPound.sell
        : egypt.karats.k21.sell
      : alertCountry === countrySlug && countryGold?.prices
      ? (countryGold.prices as any)[`k${targetKey}`] || countryGold.prices.pound
      : 0;

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    try {
      const authToken = await getIosIdToken().catch(() => undefined);
      const list = await fetchServerAlerts(deviceId, authToken);
      setAlerts(list);
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [deviceId]);

  useEffect(() => {
    void loadAlerts();
  }, [loadAlerts]);

  const handleEnablePush = async () => {
    setEnabling(true);
    setError(null);
    try {
      const token = await requestIosPushToken();
      if (!token) {
        setError(
          isAr
            ? 'يرجى السماح بالإشعارات من إعدادات iPhone ثم المحاولة مرة أخرى.'
            : 'Please allow notifications in iPhone Settings and try again.'
        );
        return;
      }
      const authToken = await getIosIdToken().catch(() => undefined);
      const id = await registerIosPushDevice(token, lang, authToken);
      if (id) {
        iosStore.setDeviceId(id);
        onDeviceRegistered(id);
        void triggerHaptic('medium');
      } else {
        setError(isAr ? 'تعذر تسجيل الجهاز على الخادم حالياً.' : 'Unable to register device right now.');
      }
    } finally {
      setEnabling(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!deviceId) {
      setError(isAr ? 'فعّل الإشعارات أولاً لتستقبل التنبيهات.' : 'Enable notifications first to receive alerts.');
      return;
    }
    try {
      const authToken = await getIosIdToken().catch(() => undefined);
      const targetType = targetKey.includes('/') ? 'asset' : 'karat';
      await createServerAlert(
        {
          country: alertCountry,
          targetType,
          targetKey,
          condition,
          targetValue: condition === 'above' || condition === 'below' ? parseFloat(targetValue) || 0 : 0,
          pctThreshold: condition === 'pct_change' ? parseFloat(pctValue) || 2 : undefined,
          baselinePrice: condition === 'pct_change' && currentHintPrice > 0 ? currentHintPrice : undefined,
          summaryHour: condition === 'daily_summary' ? parseInt(summaryHour, 10) || 10 : undefined,
          repeatMode,
          cooldownMin: parseInt(cooldownMin, 10) || 60,
        },
        deviceId,
        authToken
      );
      setCreating(false);
      setTargetValue('');
      void triggerHaptic('medium');
      await loadAlerts();
    } catch {
      setError(isAr ? 'تأكد من إدخال السعر المستهدف بشكل صحيح.' : 'Please verify your alert target value.');
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {!deviceId && (
        <div className="rounded-[22px] p-4 bg-[#10131B] text-white border border-[#D4AF37]/38 space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[#D4AF37]/18 border border-[#D4AF37]/35 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-[#F4D57A]" />
            </div>
            <div className="space-y-1">
              <div className="text-sm font-black">{isAr ? 'فعّل تنبيهات الأسعار الفورية' : 'Enable Instant Price Alerts'}</div>
              <div className="text-[11.5px] text-[#CBD5E1] leading-relaxed">
                {isAr
                  ? 'نراقب الأسعار على الخادم لحظياً ونرسل لك إشعاراً فور وصول الذهب للسعر الذي تختاره حتى والتطبيق مغلق.'
                  : 'We monitor prices server-side and push an alert the moment your target hits — even when the app is closed.'}
              </div>
            </div>
          </div>
          <button
            type="button"
            disabled={enabling}
            onClick={() => void handleEnablePush()}
            className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black"
          >
            {enabling ? (isAr ? 'جاري التفعيل...' : 'Enabling...') : isAr ? 'السماح بالإشعارات' : 'Allow Notifications'}
          </button>
        </div>
      )}

      {error && (
        <div className="p-3 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      <button
        type="button"
        onClick={() => setCreating((v) => !v)}
        className="w-full py-3 rounded-2xl border border-dashed border-[#D4AF37] text-[#7A580A] dark:text-[#F3D26B] text-xs font-black flex items-center justify-center gap-2 bg-[#D4AF37]/5"
      >
        <Plus className="w-4 h-4" />
        <span>{isAr ? 'إنشاء تنبيه سعر جديد' : 'New Price Alert'}</span>
      </button>

      {creating && (
        <form onSubmit={handleCreate} className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/28 space-y-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'الدولة' : 'Country'}</span>
              <select
                value={alertCountry}
                onChange={(e) => setAlertCountry(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
              >
                {IOS_COUNTRIES.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.flag} {isAr ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'العيار / الأصل' : 'Karat / Asset'}</span>
              <select
                value={targetKey}
                onChange={(e) => setTargetKey(e.target.value)}
                className="w-full px-2.5 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
              >
                <option value="21">{isAr ? 'عيار 21' : '21K Gold'}</option>
                <option value="24">{isAr ? 'عيار 24' : '24K Gold'}</option>
                <option value="22">{isAr ? 'عيار 22' : '22K Gold'}</option>
                <option value="18">{isAr ? 'عيار 18' : '18K Gold'}</option>
                <option value="14">{isAr ? 'عيار 14' : '14K Gold'}</option>
                <option value="pound">{isAr ? 'الجنيه الذهب' : 'Gold Pound'}</option>
                <option value="XAU/USD">{isAr ? 'أونصة الذهب (USD)' : 'Gold Ounce (USD)'}</option>
                <option value="XAG/USD">{isAr ? 'أونصة الفضة (USD)' : 'Silver Ounce (USD)'}</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {([
              { id: 'below', ar: 'عند النزول إلى', en: 'Drops to / below' },
              { id: 'above', ar: 'عند الصعود إلى', en: 'Rises to / above' },
              { id: 'pct_change', ar: 'تغيّر بنسبة %', en: '% Change' },
              { id: 'daily_summary', ar: 'ملخص يومي', en: 'Daily Summary' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setCondition(opt.id)}
                className={`py-2 px-2.5 rounded-xl text-[11px] font-extrabold border ${
                  condition === opt.id
                    ? 'bg-[#12161E] text-[#F3D26B] border-[#D4AF37]'
                    : 'bg-[#F8FAFC] dark:bg-white/5 border-transparent'
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>

          {(condition === 'above' || condition === 'below') && (
            <label className="block space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? `السعر المستهدف (${selectedCountryObj.symbolAr})` : `Target price (${selectedCountryObj.symbolEn})`}
                {currentHintPrice > 0 ? ` · ${isAr ? 'الحالي' : 'Now'}: ${currentHintPrice.toLocaleString('en-US')}` : ''}
              </span>
              <input
                type="number"
                inputMode="decimal"
                required
                dir="ltr"
                value={targetValue}
                onChange={(e) => setTargetValue(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-sm font-black tabular-nums"
              />
            </label>
          )}

          {condition === 'pct_change' && (
            <label className="block space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'نسبة التغير %' : 'Change threshold %'}</span>
              <input
                type="number"
                inputMode="decimal"
                required
                dir="ltr"
                value={pctValue}
                onChange={(e) => setPctValue(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-sm font-black"
              />
            </label>
          )}

          {condition === 'daily_summary' && (
            <label className="block space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'ساعة الإرسال (بتوقيت القاهرة)' : 'Hour (Cairo time)'}</span>
              <select
                value={summaryHour}
                onChange={(e) => setSummaryHour(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
              >
                {[8, 9, 10, 12, 14, 16, 18, 20, 22].map((h) => (
                  <option key={h} value={String(h)}>{`${h}:00`}</option>
                ))}
              </select>
            </label>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'التكرار' : 'Repeat'}</span>
              <select
                value={repeatMode}
                onChange={(e) => setRepeatMode(e.target.value as 'once' | 'daily')}
                className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
              >
                <option value="once">{isAr ? 'مرة واحدة' : 'Once'}</option>
                <option value="daily">{isAr ? 'يتكرر يومياً' : 'Daily'}</option>
              </select>
            </label>
            <label className="space-y-1 text-[11px] font-bold">
              <span className="text-[#64748B] dark:text-[#94A3B8]">{isAr ? 'التهدئة (دقيقة)' : 'Cooldown (min)'}</span>
              <select
                value={cooldownMin}
                onChange={(e) => setCooldownMin(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
              >
                <option value="30">30</option>
                <option value="60">60</option>
                <option value="180">180</option>
                <option value="720">720</option>
              </select>
            </label>
          </div>

          <button type="submit" className="w-full py-2.5 rounded-xl bg-[#D4AF37] text-[#110D03] text-xs font-black">
            {isAr ? 'حفظ وتفعيل التنبيه' : 'Save Alert'}
          </button>
        </form>
      )}

      <div className="space-y-2.5">
        {loading && alerts.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#64748B]">{isAr ? 'جاري التحميل...' : 'Loading...'}</div>
        ) : alerts.length === 0 ? (
          <div className="text-center py-10 text-xs text-[#64748B] dark:text-[#94A3B8] space-y-2">
            <Bell className="w-8 h-8 mx-auto opacity-40" />
            <div>{isAr ? 'لا توجد تنبيهات أسعار مفعّلة حالياً.' : 'No active price alerts yet.'}</div>
          </div>
        ) : (
          alerts.map((a) => {
            const c = getIosCountry(a.country);
            const title =
              a.condition === 'daily_summary'
                ? isAr
                  ? `ملخص يومي ${a.summaryHour ?? 10}:00 — ${c.nameAr}`
                  : `Daily ${a.summaryHour ?? 10}:00 — ${c.nameEn}`
                : a.condition === 'pct_change'
                ? isAr
                  ? `${a.targetKey} · تغيّر ${a.pctThreshold}% — ${c.nameAr}`
                  : `${a.targetKey} · ${a.pctThreshold}% move — ${c.nameEn}`
                : isAr
                ? `${a.targetKey === 'pound' ? 'الجنيه الذهب' : a.targetType === 'karat' ? `عيار ${a.targetKey}` : a.targetKey} ${a.condition === 'above' ? 'أعلى من' : 'أقل من'} ${a.targetValue.toLocaleString('en-US')}`
                : `${a.targetKey} ${a.condition} ${a.targetValue.toLocaleString('en-US')}`;

            return (
              <div key={a.id} className="rounded-2xl p-3.5 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/22 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-extrabold truncate">{c.flag} {title}</div>
                  <div className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                    {a.active ? (isAr ? 'نشط' : 'Active') : isAr ? 'متوقف' : 'Paused'} · {a.repeatMode === 'daily' ? (isAr ? 'يومي' : 'Daily') : isAr ? 'مرة واحدة' : 'Once'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      const authToken = await getIosIdToken().catch(() => undefined);
                      await toggleServerAlert(a.id, !a.active, deviceId, authToken);
                      await loadAlerts();
                    }}
                    className={`px-2.5 py-1 rounded-full text-[10.5px] font-bold ${
                      a.active ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300' : 'bg-black/10 dark:bg-white/10'
                    }`}
                  >
                    {a.active ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تفعيل' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const authToken = await getIosIdToken().catch(() => undefined);
                      await deleteServerAlert(a.id, deviceId, authToken);
                      await loadAlerts();
                    }}
                    className="p-1.5 text-rose-500"
                    aria-label={isAr ? 'حذف' : 'Delete'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <IosNativeAdSlot slotKey="ios:alerts:1" variant="compact" priority={10} />
      <IosNativeAdSlot slotKey="ios:alerts:2" variant="full" priority={9} />
    </div>
  );
};
