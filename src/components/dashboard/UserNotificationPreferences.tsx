import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Save,
  CheckCircle2,
  ShieldCheck,
  AlertTriangle,
  Zap,
  Smartphone,
  Globe,
  Radio,
  Check,
  Loader2,
} from 'lucide-react';
import { pushNotificationService } from '../../services/pushNotificationService';
import { notificationHubApi, HubTypeInfo } from '../../services/signalsService';
import { UserProfile } from '../../types/dashboard';

interface UserNotificationPreferencesProps {
  user?: UserProfile;
}

const CATEGORY_LABELS: Record<string, string> = {
  community: 'مجتمع نبض الذهب مباشر',
  signals: 'التوصيات الحية',
  market: 'الأسواق والتقارير',
  system: 'إعلانات المنصة',
  account: 'أمان الحساب',
};

const SIGNAL_TYPES = [
  'SIGNAL_NEW',
  'SIGNAL_ACTIVE',
  'SIGNAL_TP1',
  'SIGNAL_TP2',
  'SIGNAL_TP3',
  'SIGNAL_SL',
  'SIGNAL_EXPIRED',
  'SIGNAL_CLOSED',
];

/** Honest readiness indicator: shows exact cryptographic status & credentials, never assumes. */
export const PushReadinessBadge: React.FC<{ readiness?: any | null; compact?: boolean }> = ({ readiness, compact }) => {
  if (!readiness) {
    return (
      <span className="text-[10px] text-[#8A8F99]">حالة قناة الإشعارات: غير معروفة (تعذر الاتصال بالخادم)</span>
    );
  }

  const webPush = readiness.webPush || {};
  const fcm = readiness.fcm || {};
  const verifiedDeliveries = readiness.externalPushVerifiedCount ?? 0;

  return (
    <div className="rounded-2xl border border-white/10 bg-[#050506] p-4 text-[11px] space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="font-black text-[#F5F6F8] flex items-center gap-1.5">
          <Radio className="w-3.5 h-3.5 text-[#D4D7DE]" />
          حالة محرك الإشعارات الخارجية (شفافية كاملة)
        </span>
        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
            webPush.ready
              ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35'
              : 'bg-[#141418] text-[#B0B5BF] border-white/15'
          }`}
        >
          {webPush.ready ? 'VAPID مشفر وجاهز' : 'غير مهيأ'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] text-[#D4D7DE]">
        <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10 space-y-1">
          <div className="text-[#8A8F99] font-bold flex items-center gap-1">
            <Globe className="w-3 h-3 text-[#D4D7DE]" /> إشعارات المتصفح (Web Push)
          </div>
          <div>مصدر المفاتيح: <span className="font-mono text-[#D4D7DE]">{webPush.keySource || 'server_generated_vapid'}</span></div>
          <div>اشتراكات مسجلة بنقطة اتصال: <span className="font-bold text-[#F5F6F8]">{webPush.subscribersWithEndpoint ?? 0}</span></div>
          <div>التسليمات الخارجية الموثقة (HTTP 2xx): <span className="font-bold text-[#F5F6F8]">{verifiedDeliveries}</span></div>
          {verifiedDeliveries === 0 && (
            <div className="text-[9px] text-[#B0B5BF] font-medium">
              * المفاتيح مهيأة بنجاح. لم يتم رصد تسليم حقيقي لأجهزة فعلية حتى الآن.
            </div>
          )}
        </div>

        <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10 space-y-1">
          <div className="text-[#8A8F99] font-bold flex items-center gap-1">
            <Smartphone className="w-3 h-3 text-[#D4D7DE]" /> إشعارات الهواتف (FCM)
          </div>
          <div>
            بيانات الاعتماد:{' '}
            <span className={fcm.credentialsConfigured ? 'text-[#F5F6F8] font-bold' : 'text-[#8A8F99]'}>
              {fcm.credentialsConfigured ? 'مهيأة على الخادم' : 'غير متوفرة في البيئة'}
            </span>
          </div>
          <div>الأجهزة المسجلة: <span className="font-bold text-[#F5F6F8]">{fcm.registeredDevicesCount ?? 0}</span></div>
          <div className="text-[9px] text-[#8A8F99]">
            {fcm.credentialsConfigured
              ? 'جاهزة لتسليم الإشعارات الفورية لتطبيقات Android و iOS.'
              : 'يعتمد تطبيق الهاتف على التنبيهات المباشرة داخل التطبيق لحين ربط مفاتيح Firebase.'}
          </div>
        </div>
      </div>
    </div>
  );
};

export const UserNotificationPreferences: React.FC<UserNotificationPreferencesProps> = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [types, setTypes] = useState<HubTypeInfo[]>([]);
  const [channels, setChannels] = useState<{ in_app: boolean; web_push: boolean; mobile_push: boolean }>({
    in_app: true,
    web_push: false,
    mobile_push: false,
  });
  const [readiness, setReadiness] = useState<any | null>(null);
  const [browserPermission, setBrowserPermission] = useState<'granted' | 'denied' | 'default' | 'unsupported'>('default');
  const [activatingWebPush, setActivatingWebPush] = useState(false);
  const [webPushStatusMsg, setWebPushStatusMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const data = await notificationHubApi.preferences();
    if (data) {
      setTypes(data.types);
      setChannels({
        in_app: data.channels?.in_app !== false,
        web_push: data.channels?.web_push === true,
        mobile_push: data.channels?.mobile_push === true,
      });
      setReadiness(data.readiness);
      setError(null);
    } else {
      setError('تعذر تحميل تفضيلات الإشعارات. سجّل الدخول وحاول مرة أخرى.');
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setBrowserPermission(Notification.permission as any);
    } else {
      setBrowserPermission('unsupported');
    }
    load();
  }, [load]);

  const toggleType = (type: string) => {
    setTypes((prev) => prev.map((t) => (t.type === type && !t.mandatory ? { ...t, enabled: !t.enabled } : t)));
  };

  const allSignalsEnabled = SIGNAL_TYPES.every((t) => types.find((x) => x.type === t)?.enabled);

  const toggleAllSignals = () => {
    const nextState = !allSignalsEnabled;
    setTypes((prev) =>
      prev.map((t) => (SIGNAL_TYPES.includes(t.type) ? { ...t, enabled: nextState } : t))
    );
  };

  const handleActivateWebPush = async () => {
    setActivatingWebPush(true);
    setWebPushStatusMsg(null);
    try {
      const res = await pushNotificationService.subscribeBrowserToWebPush();
      if (res.success) {
        setChannels((c) => ({ ...c, web_push: true }));
        setWebPushStatusMsg('تم تفعيل وتوثيق اشتراك المتصفح بنجاح');
        if (typeof Notification !== 'undefined') {
          setBrowserPermission(Notification.permission as any);
        }
        await load();
      } else {
        setWebPushStatusMsg(`تعذر تفعيل إشعارات المتصفح: ${res.error || 'يرجى مراجعة إذن المتصفح'}`);
      }
    } catch (err: any) {
      setWebPushStatusMsg(`تعذر التفعيل: ${err?.message || 'خطأ أثناء تسجيل الاشتراك'}`);
    } finally {
      setActivatingWebPush(false);
    }
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    const body = {
      types: Object.fromEntries(types.filter((t) => !t.mandatory).map((t) => [t.type, !!t.enabled])),
      channels,
    };
    const res = await notificationHubApi.savePreferences(body);
    if (res?.success) {
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } else {
      setError('تعذر حفظ التفضيلات.');
    }
    setSaving(false);
  };

  const grouped = ['community', 'signals', 'market', 'system', 'account'].map((cat) => ({
    cat,
    items: types.filter((t) => t.category === cat),
  }));

  if (loading) {
    return (
      <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/10 text-[#8A8F99] text-xs flex items-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin text-[#D4D7DE]" />
        <span>جاري تحميل التفضيلات...</span>
      </div>
    );
  }

  return (
    <div className="p-6 rounded-3xl bg-[#0A0A0D] border border-white/10 space-y-6 shadow-xl dir-rtl font-sans">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
            <Bell className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-black text-[#F5F6F8]">تفضيلات الإشعارات الموحدة</h3>
            <p className="text-[11px] text-[#8A8F99]">
              موافقة صريحة: لا تصلك أي إشعارات توصيات إلا بعد تفعيلها برغبتك.
            </p>
          </div>
        </div>

        {/* Quick Consent Toggle for all 8 SIGNAL_* types */}
        <button
          type="button"
          onClick={toggleAllSignals}
          className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black transition cursor-pointer self-start sm:self-auto border ${
            allSignalsEnabled
              ? 'bg-[#111115] text-[#D4D7DE] border-white/20 hover:bg-[#17171D]'
              : 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35 hover:bg-[#17171D]'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{allSignalsEnabled ? 'تعطيل جميع إشعارات التوصيات' : 'تفعيل إشعارات التوصيات (دفعة واحدة)'}</span>
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-[11px] text-[#F5F6F8] bg-[#111115] border border-white/20 rounded-xl p-3">
          <AlertTriangle className="w-4 h-4 shrink-0 text-[#D4D7DE]" />
          <span>{error}</span>
        </div>
      )}

      {/* Category Groups */}
      {grouped.map(({ cat, items }) =>
        items.length === 0 ? null : (
          <div key={cat} className="space-y-2.5">
            <h4 className="text-[11px] font-black text-[#D4D7DE] flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
              {CATEGORY_LABELS[cat]}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {items.map((t) => (
                <label
                  key={t.type}
                  className={`flex items-center justify-between gap-3 p-3 rounded-xl border text-xs transition ${
                    t.enabled ? 'bg-[#111115] border-[#C9A24B]/35' : 'bg-[#050506] border-white/10'
                  } ${t.mandatory ? 'opacity-90' : 'cursor-pointer hover:border-[#C9A24B]/50'}`}
                >
                  <span className="space-y-0.5">
                    <span className="font-bold text-[#F5F6F8] block">{t.labelAr}</span>
                    <span className="text-[10px] text-[#8A8F99] font-mono">{t.type}</span>
                    {t.mandatory && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-[#D4D7DE]">
                        <ShieldCheck className="w-3 h-3" /> إلزامي لأمان حسابك
                      </span>
                    )}
                  </span>
                  <input
                    type="checkbox"
                    checked={!!t.enabled}
                    disabled={t.mandatory}
                    onChange={() => toggleType(t.type)}
                    className="w-4 h-4 accent-[#C9A24B] cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </div>
        )
      )}

      {/* Channels Configuration */}
      <div className="space-y-3 pt-2 border-t border-white/10">
        <h4 className="text-[11px] font-black text-[#D4D7DE]">قنوات الاستلام المتاحة</h4>

        {/* 1. In-App */}
        <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#050506] border border-white/10 text-xs cursor-pointer">
          <span className="space-y-0.5">
            <span className="font-bold text-[#F5F6F8] block">صندوق الإشعارات الداخلي (In-App)</span>
            <span className="text-[10px] text-[#8A8F99]">تنبيهات فورية بمركز الإشعارات داخل المنصة.</span>
          </span>
          <input
            type="checkbox"
            checked={channels.in_app}
            onChange={() => setChannels((c) => ({ ...c, in_app: !c.in_app }))}
            className="w-4 h-4 accent-[#C9A24B]"
          />
        </label>

        {/* 2. Web Push */}
        <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="space-y-0.5">
              <span className="font-bold text-[#F5F6F8] block">إشعارات المتصفح المشفرة (Web Push)</span>
              <span className="text-[10px] text-[#8A8F99]">
                تسليم فوري ومباشر على سطح المكتب والجوال حتى لو كانت النافذة مغلقة.
              </span>
            </span>
            <input
              type="checkbox"
              checked={channels.web_push}
              onChange={() => setChannels((c) => ({ ...c, web_push: !c.web_push }))}
              className="w-4 h-4 accent-[#C9A24B] cursor-pointer"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-white/10">
            <button
              type="button"
              onClick={handleActivateWebPush}
              disabled={activatingWebPush}
              className="px-3 py-1.5 rounded-lg bg-[#111115] border border-[#C9A24B]/35 text-[11px] font-bold text-[#F5F6F8] hover:bg-[#17171D] transition cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {activatingWebPush ? <Loader2 className="w-3 h-3 animate-spin" /> : <Globe className="w-3 h-3" />}
              <span>تفعيل وتوثيق إشعارات هذا المتصفح</span>
            </button>
            <span className="text-[10px] text-[#8A8F99]">
              إذن المتصفح الحالي:{' '}
              <span className="font-bold text-[#F5F6F8]">
                {browserPermission === 'granted'
                  ? 'مفعل'
                  : browserPermission === 'denied'
                  ? 'محظور'
                  : 'بانتظار الإذن'}
              </span>
            </span>
          </div>

          {webPushStatusMsg && (
            <div className="text-[10px] text-[#F5F6F8] font-medium bg-[#111115] border border-[#C9A24B]/35 p-2 rounded-lg">
              {webPushStatusMsg}
            </div>
          )}
        </div>

        {/* 3. Mobile Push */}
        <label className="flex items-center justify-between p-3.5 rounded-xl bg-[#050506] border border-white/10 text-xs cursor-pointer">
          <span className="space-y-0.5">
            <span className="font-bold text-[#F5F6F8] block">إشعارات تطبيقات الهواتف الذكية (Mobile Push)</span>
            <span className="text-[10px] text-[#8A8F99]">
              تنبيهات فورية لتطبيقات Android و iOS عبر Firebase Cloud Messaging.
            </span>
          </span>
          <input
            type="checkbox"
            checked={channels.mobile_push}
            onChange={() => setChannels((c) => ({ ...c, mobile_push: !c.mobile_push }))}
            className="w-4 h-4 accent-[#C9A24B] cursor-pointer"
          />
        </label>

        {/* Real Readiness Badge */}
        <PushReadinessBadge readiness={readiness} />
      </div>

      {/* Save Button */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          <span>{saving ? 'جارٍ الحفظ...' : 'حفظ التفضيلات'}</span>
        </button>
        {saved && (
          <span className="flex items-center gap-1 text-[#F5F6F8] text-xs font-bold animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" /> تم الحفظ بنجاح
          </span>
        )}
      </div>
    </div>
  );
};
