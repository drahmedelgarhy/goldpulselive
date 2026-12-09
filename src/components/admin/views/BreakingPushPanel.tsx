import React, { useState, useEffect, useCallback } from 'react';
import {
  Zap,
  Send,
  Clock,
  Smartphone,
  Globe,
  CheckCircle2,
  AlertTriangle,
  Users,
  Link as LinkIcon,
  Eye,
  ShieldAlert,
  RefreshCw,
  X,
  Trash2,
  Search,
  BarChart3,
} from 'lucide-react';
import { notificationHubApi } from '../../../services/signalsService';
import {
  BREAKING_NOTIFICATION_DESTINATIONS,
  DEFAULT_NOTIFICATION_DESTINATION,
  getNotificationDestinationLabel,
  NotificationDestinationOption,
} from '../../../utils/notificationDestinations';

interface BreakingPushPanelProps {
  onSuccessToast: (msg: string) => void;
  onRefreshParent: () => void;
}

const QUICK_BREAKING_TEMPLATES = [
  {
    label: 'هبوط حاد في الذهب',
    title: 'هبوط حاد في أسعار الذهب',
    body: 'تابع أسعار الذهب الآن.',
    destination: '/',
  },
  {
    label: 'صعود قوي في الذهب',
    title: 'ارتفاع ملحوظ في أسعار الذهب الآن',
    body: 'شاهد تحديث عيار 21 و24 والأونصة لحظيًا.',
    destination: '/gold-prices/egypt',
  },
  {
    label: 'حركة الفضة',
    title: 'تحرك جديد في أسعار الفضة اليوم',
    body: 'تابع سعر الفضة عيار 999 و925 الآن.',
    destination: '/silver-prices',
  },
  {
    label: 'تحرك الدولار والفوركس',
    title: 'تحديث فوري لأسعار الدولار والعملات',
    body: 'راجع سعر USD/EGP وأزواج الفوركس الحية.',
    destination: '/forex',
  },
];

const BREAKING_AUDIENCE_OPTIONS = [
  { value: 'all', label: 'جميع المستخدمين والأجهزة النشطة (All)' },
  { value: 'subscribers', label: 'المشتركون المدفوعون فقط (Premium / Paid)' },
  { value: 'free_users', label: 'المستخدمون المجانيون والزوار (Free)' },
  { value: 'tier_gold', label: 'باقة Gold / VIP' },
  { value: 'tier_royal', label: 'باقة Royal فقط' },
  { value: 'custom_uids', label: 'مستخدمون محددون بالاختيار' },
];

export const BreakingPushPanel: React.FC<BreakingPushPanelProps> = ({
  onSuccessToast,
  onRefreshParent,
}) => {
  const [destinations, setDestinations] = useState<NotificationDestinationOption[]>(
    BREAKING_NOTIFICATION_DESTINATIONS
  );
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [destination, setDestination] = useState(DEFAULT_NOTIFICATION_DESTINATION);
  const [audience, setAudience] = useState('all');
  const [audienceMode, setAudienceMode] = useState<'both' | 'app_only' | 'web_only'>('both');
  const [includeInApp, setIncludeInApp] = useState(true);
  const [deliveryMode, setDeliveryMode] = useState<'immediate' | 'scheduled'>('immediate');
  const [scheduledAt, setScheduledAt] = useState('');

  // Custom user search
  const [selectedUsers, setSelectedUsers] = useState<{ id: string; fullName: string; email: string }[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);

  // Estimate, History & Result State
  const [estimate, setEstimate] = useState<any | null>(null);
  const [loadingEstimate, setLoadingEstimate] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [totals, setTotals] = useState<any | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Confirmation & Submission
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<any | null>(null);

  const loadDestinationsAndHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const [destRes, histRes] = await Promise.all([
        notificationHubApi.breakingDestinations(),
        notificationHubApi.breakingHistory(),
      ]);
      if (destRes?.destinations?.length) {
        setDestinations(destRes.destinations);
      }
      if (histRes?.success) {
        setHistory(histRes.history || []);
        setTotals(histRes.totals || null);
      }
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const loadEstimate = useCallback(async () => {
    setLoadingEstimate(true);
    try {
      const res = await notificationHubApi.breakingEstimate({
        audience,
        audienceMode,
        uids: audience === 'custom_uids' ? selectedUsers.map((u) => u.id) : undefined,
        includeInApp,
      });
      if (res?.success) {
        setEstimate(res.estimate);
      }
    } finally {
      setLoadingEstimate(false);
    }
  }, [audience, audienceMode, selectedUsers, includeInApp]);

  useEffect(() => {
    void loadDestinationsAndHistory();
  }, [loadDestinationsAndHistory]);

  useEffect(() => {
    void loadEstimate();
  }, [loadEstimate]);

  useEffect(() => {
    if (audience !== 'custom_uids') return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      const rows = await notificationHubApi.searchUsers(userSearchQuery);
      if (!cancelled) setUserSearchResults(rows);
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [audience, userSearchQuery]);

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!title.trim() || title.trim().length < 2) {
      setErrorMsg('يرجى إدخال عنوان الإشعار العاجل (حرفان على الأقل).');
      return;
    }
    if (audience === 'custom_uids' && selectedUsers.length === 0) {
      setErrorMsg('يرجى اختيار مستخدم واحد على الأقل عند تحديد جمهور مخصص.');
      return;
    }
    if (deliveryMode === 'scheduled') {
      if (!scheduledAt) {
        setErrorMsg('يرجى تحديد تاريخ ووقت الجدولة.');
        return;
      }
      const ms = Date.parse(scheduledAt);
      if (!Number.isFinite(ms) || ms <= Date.now() + 10_000) {
        setErrorMsg('يجب أن يكون وقت الجدولة في المستقبل.');
        return;
      }
    }
    setShowConfirmModal(true);
  };

  const handleConfirmedSend = async () => {
    setShowConfirmModal(false);
    setErrorMsg(null);
    setLastResult(null);
    setIsSending(true);
    try {
      const res = await notificationHubApi.breakingSend({
        title: title.trim(),
        body: body.trim(),
        destination,
        audience,
        audienceMode,
        uids: audience === 'custom_uids' ? selectedUsers.map((u) => u.id) : undefined,
        includeInApp,
        scheduledAt: deliveryMode === 'scheduled' && scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        confirmed: true,
      });
      setLastResult(res);

      if (res?.scheduled) {
        onSuccessToast(`تمت جدولة الإشعار العاجل بنجاح (${new Date(res.runAt).toLocaleString('ar-EG')}).`);
        setTitle('');
        setBody('');
        setScheduledAt('');
      } else if (res?.deliverySucceeded) {
        onSuccessToast(res.message || 'تم إرسال الإشعار العاجل بنجاح.');
        setTitle('');
        setBody('');
      } else {
        setErrorMsg(
          res?.message ||
            res?.fcmErrorSummary?.errorMessage ||
            res?.error ||
            'لم ينجح التسليم الفعلي للإشعار. راجع تفاصيل الخطأ أدناه.'
        );
      }

      await Promise.all([loadDestinationsAndHistory(), loadEstimate()]);
      onRefreshParent();
    } finally {
      setIsSending(false);
    }
  };

  const handleCancelScheduled = async (campaignId: string) => {
    setCancellingId(campaignId);
    try {
      const res = await notificationHubApi.breakingCancelScheduled(campaignId);
      if (res?.success) {
        onSuccessToast('تم إلغاء الإشعار العاجل المجدول بنجاح.');
        await loadDestinationsAndHistory();
        onRefreshParent();
      } else {
        setErrorMsg(res?.error || 'تعذر إلغاء الإشعار المجدول.');
      }
    } finally {
      setCancellingId(null);
    }
  };

  const fcmReady = estimate?.readiness?.channels?.mobile_push?.ready === true;

  return (
    <div className="space-y-5" dir="rtl">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#17130A] via-[#0E0E12] to-[#0B0B0E] border border-[#C9A24B]/35 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/40 text-[11px] font-black text-[#DFBE6F]">
            <Zap className="w-3.5 h-3.5" />
            <span>نظام الإشعارات العاجلة المستقلة (بدون مقال)</span>
          </div>
          <h3 className="text-base sm:text-lg font-black text-[#F5F6F8]">
            إرسال إشعار فوري قصير ومستقل للمستخدمين — مباشر أو مجدول
          </h3>
          <p className="text-xs text-[#9EA4B0] leading-relaxed">
            أرسل تنبيهات سريعة لحركة السوق (مثل: هبوط حاد في أسعار الذهب) دون الحاجة لإنشاء مقال، مع اختيار صفحة الوجهة عند النقر ومعاينة حية وتقارير تسليم دقيقة.
          </p>
        </div>

        {/* Live Estimate Mini Summary */}
        <div className="grid grid-cols-3 gap-2 shrink-0 min-w-[270px]">
          <div className="rounded-2xl bg-[#111115] border border-white/10 px-3 py-2 text-center">
            <div className="text-[10px] font-bold text-[#8A8F99]">أجهزة Android</div>
            <div className="text-base font-black font-mono text-[#DFBE6F]">
              {loadingEstimate ? '…' : estimate?.eligibleAndroidDevices ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[#111115] border border-white/10 px-3 py-2 text-center">
            <div className="text-[10px] font-bold text-[#8A8F99]">Web Push</div>
            <div className="text-base font-black font-mono text-[#F5F6F8]">
              {loadingEstimate ? '…' : estimate?.eligibleWebPushDevices ?? 0}
            </div>
          </div>
          <div className="rounded-2xl bg-[#111115] border border-white/10 px-3 py-2 text-center">
            <div className="text-[10px] font-bold text-[#8A8F99]">معطّلون مستبعدون</div>
            <div className="text-base font-black font-mono text-amber-400">
              {loadingEstimate ? '…' : estimate?.optedOutCount ?? 0}
            </div>
          </div>
        </div>
      </div>

      {/* Quick Templates */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-[#8A8F99]">قوالب سريعة:</span>
        {QUICK_BREAKING_TEMPLATES.map((tpl) => (
          <button
            key={tpl.label}
            type="button"
            onClick={() => {
              setTitle(tpl.title);
              setBody(tpl.body);
              setDestination(tpl.destination);
            }}
            className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#191920] border border-white/10 hover:border-[#C9A24B]/45 text-[11px] font-bold text-[#D4D7DE] transition cursor-pointer"
          >
            {tpl.label}
          </button>
        ))}
      </div>

      {/* Main Grid: Form + Live Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Form Column */}
        <form
          onSubmit={handleOpenConfirm}
          className="xl:col-span-7 rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-4"
        >
          {/* Title (Required) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-[#F5F6F8]">
                عنوان الإشعار العاجل <span className="text-rose-400">*</span>
              </label>
              <span className="text-[10px] font-mono text-[#8A8F99]">{title.length} / 140</span>
            </div>
            <input
              type="text"
              maxLength={140}
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: هبوط حاد في أسعار الذهب"
              className="w-full px-4 py-3 rounded-xl bg-[#111115] border border-white/15 text-sm font-bold text-[#F5F6F8] placeholder-[#6B707B] focus:border-[#C9A24B] focus:outline-none"
            />
          </div>

          {/* Optional Short Message */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                رسالة قصيرة <span className="text-[11px] font-normal text-[#8A8F99]">(اختياري — يمكن تركها فارغة)</span>
              </label>
              <span className="text-[10px] font-mono text-[#8A8F99]">{body.length} / 300</span>
            </div>
            <textarea
              rows={2}
              maxLength={300}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="مثال: تابع أسعار الذهب الآن."
              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-medium text-[#F5F6F8] placeholder-[#6B707B] focus:border-[#C9A24B] focus:outline-none resize-none"
            />
          </div>

          {/* Destination & Audience */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] flex items-center gap-1.5">
                <LinkIcon className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>وجهة النقر عند فتح الإشعار</span>
              </label>
              <select
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              >
                {destinations.map((d) => (
                  <option key={d.id} value={d.path}>
                    {d.labelAr} ({d.path})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>الجمهور المستهدف</span>
              </label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              >
                {BREAKING_AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Custom User Selector when audience === custom_uids */}
          {audience === 'custom_uids' && (
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute top-3 right-3" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="ابحث بالاسم أو البريد لإضافة مستخدمين..."
                  className="w-full pr-9 pl-3 py-2 rounded-xl bg-[#09090B] border border-white/10 text-xs text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
                />
              </div>
              {userSearchResults.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1">
                  {userSearchResults.slice(0, 8).map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() =>
                        setSelectedUsers((prev) =>
                          prev.some((x) => x.id === u.id)
                            ? prev
                            : [...prev, { id: u.id, fullName: u.fullName || u.name || u.email, email: u.email }]
                        )
                      }
                      className="w-full text-right px-2.5 py-1.5 rounded-lg hover:bg-white/5 text-[11px] text-[#D4D7DE] flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-bold">{u.fullName || u.name || u.email}</span>
                      <span className="font-mono text-[#8A8F99]">{u.email}</span>
                    </button>
                  ))}
                </div>
              )}
              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {selectedUsers.map((u) => (
                    <span
                      key={u.id}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[11px] font-bold text-[#DFBE6F]"
                    >
                      <span>{u.fullName}</span>
                      <button
                        type="button"
                        onClick={() => setSelectedUsers((prev) => prev.filter((x) => x.id !== u.id))}
                        className="hover:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Platform Delivery Mode + In-App Toggle */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] block">قنوات الدفع المستهدفة</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'both', label: 'التطبيق + الويب' },
                    { id: 'app_only', label: 'التطبيق فقط' },
                    { id: 'web_only', label: 'الويب فقط' },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setAudienceMode(m.id)}
                    className={`py-2 px-2 rounded-xl text-[11px] font-black border transition cursor-pointer ${
                      audienceMode === m.id
                        ? 'bg-[#C9A24B]/20 border-[#C9A24B] text-[#DFBE6F]'
                        : 'bg-[#111115] border-white/10 text-[#9EA4B0] hover:border-white/25'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] block">توقيت الإرسال</label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMode('immediate')}
                  className={`py-2 px-3 rounded-xl text-[11px] font-black border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    deliveryMode === 'immediate'
                      ? 'bg-[#C9A24B]/20 border-[#C9A24B] text-[#DFBE6F]'
                      : 'bg-[#111115] border-white/10 text-[#9EA4B0]'
                  }`}
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>إرسال فوري</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeliveryMode('scheduled')}
                  className={`py-2 px-3 rounded-xl text-[11px] font-black border inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    deliveryMode === 'scheduled'
                      ? 'bg-[#C9A24B]/20 border-[#C9A24B] text-[#DFBE6F]'
                      : 'bg-[#111115] border-white/10 text-[#9EA4B0]'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>جدولة لاحقًا</span>
                </button>
              </div>
            </div>
          </div>

          {deliveryMode === 'scheduled' && (
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] block">تاريخ ووقت الإرسال المجدول</label>
              <input
                type="datetime-local"
                required
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/40 text-xs font-mono text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>
          )}

          <label className="flex items-center gap-2 text-xs text-[#C8CDD6] cursor-pointer select-none pt-1">
            <input
              type="checkbox"
              checked={includeInApp}
              onChange={(e) => setIncludeInApp(e.target.checked)}
              className="rounded border-white/20 bg-[#111115] accent-[#C9A24B]"
            />
            <span>إضافة الإشعار أيضًا إلى صندوق الإشعارات داخل التطبيق للحسابات المسجلة</span>
          </label>

          {errorMsg && (
            <div className="rounded-2xl bg-rose-500/10 border border-rose-500/35 px-4 py-3 text-xs font-bold text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastResult && (
            <div
              className={`rounded-2xl border px-4 py-3.5 text-xs space-y-1.5 ${
                lastResult.scheduled
                  ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                  : lastResult.deliverySucceeded
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                  : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
              }`}
            >
              <div className="font-black flex items-center gap-1.5">
                {lastResult.deliverySucceeded || lastResult.scheduled ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
                <span>
                  الحالة الفعلية: {lastResult.status} — {lastResult.message || (lastResult.scheduled ? 'تمت الجدولة' : '')}
                </span>
              </div>
              {!lastResult.scheduled && (
                <div className="font-mono text-[11px] opacity-90 flex flex-wrap gap-x-4 gap-y-1">
                  <span>Android: {lastResult.androidSucceeded ?? 0}</span>
                  <span>Web Push: {lastResult.webPushSucceeded ?? 0}</span>
                  <span>In-App: {lastResult.inAppDelivered ?? 0}</span>
                  <span>فاشل: {lastResult.failed ?? 0}</span>
                  <span>معطّلون مستبعدون: {lastResult.optedOut ?? 0}</span>
                  <span>توكنز غير صالحة حُذفت: {lastResult.invalidTokensCleaned ?? 0}</span>
                </div>
              )}
            </div>
          )}

          <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] text-[#8A8F99]">
              * لا يتطلب وجود مقال ولا يُنشئ أي مقال جديد — يحترم اختيار المستخدمين الذين عطّلوا الإشعارات.
            </span>
            <button
              type="submit"
              disabled={isSending || !title.trim()}
              className="px-6 py-3 rounded-xl goldprice-btn-gold text-[#070709] text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {deliveryMode === 'scheduled' ? <Clock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              <span>
                {isSending
                  ? 'جارٍ التنفيذ...'
                  : deliveryMode === 'scheduled'
                  ? 'مراجعة وتأكيد الجدولة'
                  : 'مراجعة وتأكيد الإرسال الآن'}
              </span>
            </button>
          </div>
        </form>

        {/* Live Preview & Readiness Column */}
        <div className="xl:col-span-5 space-y-4">
          {/* Realistic Push Preview Card */}
          <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8] inline-flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-[#DFBE6F]" />
                <span>معاينة الإشعار على هاتف المستخدم</span>
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 text-[#9EA4B0]">
                Android / Web Push
              </span>
            </div>

            <div className="rounded-2xl bg-[#16171D] border border-white/12 p-4 shadow-xl space-y-2">
              <div className="flex items-center justify-between text-[10px] text-[#9EA4B0]">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/goldprice/goldprice-gp-icon-sm.webp"
                    alt="GoldPulse Live"
                    className="w-5 h-5 rounded-md border border-[#DFBE6F]/40 object-cover"
                  />
                  <span className="font-black text-[#DFBE6F]">منصة اسعار الذهب · GoldPulse Live</span>
                </div>
                <span>الآن</span>
              </div>
              <div className="text-sm font-black text-[#F5F6F8] leading-snug break-words">
                {title.trim() || 'هبوط حاد في أسعار الذهب'}
              </div>
              {body.trim() ? (
                <div className="text-xs text-[#C8CDD6] leading-relaxed break-words">{body.trim()}</div>
              ) : (
                <div className="text-[11px] italic text-[#6B707B]">
                  (إشعار بعنوان فقط بدون نص إضافي)
                </div>
              )}
              <div className="pt-2 border-t border-white/8 flex items-center justify-between text-[10px]">
                <span className="text-[#8A8F99]">عند النقر يفتح مباشرة:</span>
                <span className="font-bold text-[#DFBE6F] font-mono">
                  {getNotificationDestinationLabel(destination, 'ar')} ({destination})
                </span>
              </div>
            </div>

            {/* Honest FCM Readiness Box */}
            <div
              className={`rounded-2xl border p-3.5 text-[11px] space-y-1 ${
                fcmReady
                  ? 'bg-emerald-500/8 border-emerald-500/30 text-emerald-300'
                  : 'bg-amber-500/8 border-amber-500/30 text-amber-200'
              }`}
            >
              <div className="font-black flex items-center gap-1.5">
                <Smartphone className="w-3.5 h-3.5" />
                <span>
                  {fcmReady
                    ? 'قناة Firebase FCM HTTP v1 مهيأة وجاهزة للإرسال'
                    : 'تنبيه: بيانات اعتماد Firebase FCM غير مهيأة في هذه البيئة المحلية'}
                </span>
              </div>
              <div className="text-[10px] opacity-90">
                سيتم احتساب حالات النجاح والفشل الفعلية لكل جهاز على حدة، ولن يُبلّغ عن نجاح التسليم إلا بعد تأكيد مزوّد الدفع (HTTP 2xx).
              </div>
            </div>
          </div>

          {/* Summary Stats Card */}
          {totals && (
            <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3">
              <div className="text-xs font-black text-[#F5F6F8] inline-flex items-center gap-1.5">
                <BarChart3 className="w-4 h-4 text-[#DFBE6F]" />
                <span>إحصاءات الإشعارات العاجلة المستقلة</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">حملات ناجحة</div>
                  <div className="text-base font-black font-mono text-emerald-400">{totals.totalSentCampaigns}</div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">مجدولة</div>
                  <div className="text-base font-black font-mono text-amber-400">{totals.scheduledCount}</div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">دفع خارجي ناجح</div>
                  <div className="text-base font-black font-mono text-[#DFBE6F]">{totals.externalPushDelivered}</div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">إخفاقات</div>
                  <div className="text-base font-black font-mono text-rose-400">{totals.failedDeliveries}</div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">توكنز منظّفة</div>
                  <div className="text-base font-black font-mono text-[#D4D7DE]">{totals.invalidTokensCleaned}</div>
                </div>
                <div className="rounded-xl bg-[#111115] border border-white/8 p-2.5">
                  <div className="text-[10px] text-[#8A8F99]">مرات الفتح</div>
                  <div className="text-base font-black font-mono text-sky-400">{totals.opened}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* History & Delivery Statistics Table */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h4 className="text-sm font-black text-[#F5F6F8]">سجل الإشعارات العاجلة المستقلة وإحصاءات التسليم</h4>
          <button
            type="button"
            onClick={() => void loadDestinationsAndHistory()}
            disabled={loadingHistory}
            className="px-3 py-1.5 rounded-xl bg-[#111115] border border-white/12 text-[11px] font-bold text-[#D4D7DE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#DFBE6F] ${loadingHistory ? 'animate-spin' : ''}`} />
            <span>تحديث السجل</span>
          </button>
        </div>

        {history.length === 0 ? (
          <div className="text-center py-8 text-xs text-[#8A8F99]">
            لا توجد إشعارات عاجلة مستقلة مرسلة أو مجدولة بعد.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#8A8F99]">
                  <th className="py-2.5 px-3">الإشعار والوجهة</th>
                  <th className="py-2.5 px-3">الحالة</th>
                  <th className="py-2.5 px-3">النتائج الفعلية</th>
                  <th className="py-2.5 px-3">الوقت</th>
                  <th className="py-2.5 px-3">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/6">
                {history.map((item) => (
                  <tr key={item.campaignId} className="hover:bg-white/[0.02]">
                    <td className="py-3 px-3 space-y-1 max-w-[300px]">
                      <div className="font-black text-[#F5F6F8] break-words">{item.title}</div>
                      {item.body && <div className="text-[11px] text-[#9EA4B0] break-words">{item.body}</div>}
                      <div className="text-[10px] font-mono text-[#DFBE6F]">
                        الوجهة: {getNotificationDestinationLabel(item.destination, 'ar')} ({item.destination})
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                          item.status === 'Sent'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                            : item.status === 'Partial'
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            : item.status === 'Scheduled'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/35'
                            : item.status === 'Failed'
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/35'
                            : 'bg-white/10 text-[#9EA4B0] border-white/15'
                        }`}
                      >
                        {item.status}
                      </span>
                      {item.errorSummary && (
                        <div className="text-[10px] text-rose-300 mt-1 font-mono max-w-[200px] truncate" title={item.errorSummary.errorMessage}>
                          {item.errorSummary.errorCode}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-[#D4D7DE] space-y-0.5">
                      <div>
                        Android: <span className="text-emerald-400 font-bold">{item.androidSucceeded}</span> · Web:{' '}
                        <span className="text-emerald-400 font-bold">{item.webPushSucceeded}</span> · InApp:{' '}
                        <span>{item.inAppDelivered}</span>
                      </div>
                      <div className="text-[10px] text-[#8A8F99]">
                        فاشل: <span className={item.failed > 0 ? 'text-rose-400 font-bold' : ''}>{item.failed}</span> ·
                        مستبعد (معطّل): {item.optedOut} · منظّف: {item.invalidTokensCleaned} · فتح: {item.opened}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono text-[10px] text-[#9EA4B0] whitespace-nowrap">
                      {item.status === 'Scheduled' && item.scheduledAt
                        ? `مجدول: ${new Date(item.scheduledAt).toLocaleString('ar-EG')}`
                        : new Date(item.completedAt || item.createdAt).toLocaleString('ar-EG')}
                    </td>
                    <td className="py-3 px-3">
                      {item.status === 'Scheduled' ? (
                        <button
                          type="button"
                          disabled={cancellingId === item.campaignId}
                          onClick={() => void handleCancelScheduled(item.campaignId)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-[10px] font-black text-rose-300 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>إلغاء</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#6B707B]">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[120] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#0D0E12] border border-[#C9A24B]/45 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-black text-[#F5F6F8] inline-flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#DFBE6F]" />
                <span>تأكيد {deliveryMode === 'scheduled' ? 'جدولة' : 'إرسال'} الإشعار العاجل</span>
              </h4>
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="text-[#8A8F99] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#14151B] border border-white/10 p-4 space-y-2 text-xs">
              <div>
                <span className="text-[#8A8F99]">العنوان: </span>
                <span className="font-black text-[#F5F6F8]">{title.trim()}</span>
              </div>
              <div>
                <span className="text-[#8A8F99]">الرسالة: </span>
                <span className="text-[#D4D7DE]">{body.trim() || '(بدون نص إضافي — عنوان فقط)'}</span>
              </div>
              <div>
                <span className="text-[#8A8F99]">وجهة النقر: </span>
                <span className="font-bold text-[#DFBE6F]">
                  {getNotificationDestinationLabel(destination, 'ar')} ({destination})
                </span>
              </div>
              <div>
                <span className="text-[#8A8F99]">التوقيت: </span>
                <span className="font-bold text-[#F5F6F8]">
                  {deliveryMode === 'scheduled' && scheduledAt
                    ? `مجدول في ${new Date(scheduledAt).toLocaleString('ar-EG')}`
                    : 'إرسال فوري الآن'}
                </span>
              </div>
              <div className="pt-2 border-t border-white/10 font-mono text-[11px] text-[#C8CDD6]">
                المؤهلون: Android {estimate?.eligibleAndroidDevices ?? 0} · Web {estimate?.eligibleWebPushDevices ?? 0} · مستبعدون (معطّلون): {estimate?.optedOutCount ?? 0}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2.5 rounded-xl bg-[#16171D] border border-white/12 text-xs font-bold text-[#D4D7DE] cursor-pointer"
              >
                تراجع
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmedSend()}
                className="px-5 py-2.5 rounded-xl goldprice-btn-gold text-[#070709] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>نعم، {deliveryMode === 'scheduled' ? 'تأكيد الجدولة' : 'إرسال الآن'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
