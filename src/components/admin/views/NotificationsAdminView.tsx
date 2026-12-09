import React, { useState, useEffect, useCallback } from 'react';
import {
  Bell,
  Send,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Users,
  Smartphone,
  Globe,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Search,
  Link as LinkIcon,
  Layers,
  X,
  Zap,
  Filter,
  Image as ImageIcon,
  Eye,
  BarChart3,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Newspaper,
} from 'lucide-react';
import { notificationHubApi } from '../../../services/signalsService';
import { ArticleNotificationSenderPanel } from './ArticleNotificationSenderPanel';
import { BreakingPushPanel } from './BreakingPushPanel';

interface NotificationsAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

const HUB_TYPE_OPTIONS: { value: string; label: string; category: string }[] = [
  { value: 'SYSTEM_ANNOUNCEMENT', label: 'إعلانات النظام العامة (SYSTEM_ANNOUNCEMENT)', category: 'system' },
  { value: 'APP_UPDATE', label: 'تحديث جديد للتطبيق (APP_UPDATE)', category: 'system' },
  { value: 'ARTICLE_PUBLISHED', label: 'المقالات والأخبار الجديدة (ARTICLE_PUBLISHED)', category: 'market' },
  { value: 'GOLD_PRICE_45M_ALERT', label: 'تحديث أسعار الذهب كل 45 دقيقة (GOLD_PRICE_45M_ALERT)', category: 'market' },
  { value: 'GOLD_DAILY_REPORT', label: 'التقرير اليومي للذهب (GOLD_DAILY_REPORT)', category: 'market' },
  { value: 'PRICE_ALERT', label: 'تنبيه سعري فوري (PRICE_ALERT)', category: 'market' },
  { value: 'CRYPTO_MOVER', label: 'تحركات العملات الرقمية (CRYPTO_MOVER)', category: 'market' },
  { value: 'SUBSCRIPTION_STATUS', label: 'حالة الاشتراك والتوكنز (SUBSCRIPTION_STATUS)', category: 'account' },
  { value: 'ACCOUNT_SECURITY', label: 'أمان الحساب — إلزامي (ACCOUNT_SECURITY)', category: 'account' },
  { value: 'SIGNAL_NEW', label: 'توصية تداول جديدة (SIGNAL_NEW)', category: 'signals' },
  { value: 'SIGNAL_ACTIVE', label: 'تفعيل دخول توصية (SIGNAL_ACTIVE)', category: 'signals' },
  { value: 'SIGNAL_TP1', label: 'تحقق الهدف الأول TP1 (SIGNAL_TP1)', category: 'signals' },
  { value: 'SIGNAL_TP2', label: 'تحقق الهدف الثاني TP2 (SIGNAL_TP2)', category: 'signals' },
  { value: 'SIGNAL_TP3', label: 'تحقق الهدف الثالث TP3 (SIGNAL_TP3)', category: 'signals' },
  { value: 'SIGNAL_SL', label: 'ضرب وقف الخسارة SL (SIGNAL_SL)', category: 'signals' },
  { value: 'SIGNAL_EXPIRED', label: 'انتهاء صلاحية توصية (SIGNAL_EXPIRED)', category: 'signals' },
  { value: 'SIGNAL_CANCELLED', label: 'إلغاء توصية (SIGNAL_CANCELLED)', category: 'signals' },
  { value: 'SIGNAL_CLOSED', label: 'إغلاق توصية وتثبيت النتيجة (SIGNAL_CLOSED)', category: 'signals' },
];

const AUDIENCE_OPTIONS = [
  { value: 'all', label: 'جميع المستخدمين (All)' },
  { value: 'subscribers', label: 'جميع المشتركين المدفوعين (Paid)' },
  { value: 'tier_gold', label: 'مجموعة باقة Gold / VIP' },
  { value: 'tier_royal', label: 'مجموعة باقة Royal فقط' },
  { value: 'free_users', label: 'المستخدمون المجانيون فقط' },
  { value: 'active_signals', label: 'المشتركون في إشعارات التوصيات' },
  { value: 'custom_uids', label: 'مستخدم / مستخدمون محددون بالاختيار' },
];

const LINK_PRESETS = [
  { label: 'الرئيسية — فتح التطبيق مباشرة', path: '/' },
  { label: 'أسعار الذهب في مصر', path: '/gold-prices/egypt' },
  { label: 'تحليل اتجاه الذهب', path: '/technical-analysis' },
  { label: 'مجتمع نبض الذهب مباشر', path: '/community' },
  { label: 'التوصيات', path: '/signals' },
  { label: 'الأخبار والمقالات', path: '/news' },
  { label: 'محلل الشارت AI', path: '/chart-analyst' },
  { label: 'متاجر الصاغة', path: '/al-sagha/stores' },
];

export const NotificationsAdminView: React.FC<NotificationsAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<'breaking_push' | 'article_push' | 'compose' | 'campaigns' | 'gold_alert' | 'subscribers' | 'logs' | 'queue'>('breaking_push');

  // Compose Form State
  const [type, setType] = useState('SYSTEM_ANNOUNCEMENT');
  const [audience, setAudience] = useState('all');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [image, setImage] = useState('');
  const [link, setLink] = useState('/');
  const [channels, setChannels] = useState<{ in_app: boolean; web_push: boolean; mobile_push: boolean }>({
    in_app: true,
    web_push: true,
    mobile_push: true,
  });
  const [mirrorToGlobalFeed, setMirrorToGlobalFeed] = useState(true);
  const [scheduledAt, setScheduledAt] = useState('');
  const [repeat, setRepeat] = useState<'none' | 'daily' | 'weekly'>('none');
  const [selectedUsers, setSelectedUsers] = useState<{ id: string; fullName: string; email: string }[]>([]);
  const [userSearchQuery, setUserSearchQuery] = useState('');
  const [userSearchResults, setUserSearchResults] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [isTestingSelf, setIsTestingSelf] = useState(false);
  const [lastDispatchResult, setLastDispatchResult] = useState<any | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Backend Hub Data State
  const [stats, setStats] = useState<any | null>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [logChannelFilter, setLogChannelFilter] = useState('');
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [queue, setQueue] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [goldAlertData, setGoldAlertData] = useState<any | null>(null);
  const [goldIntervalInput, setGoldIntervalInput] = useState<number>(45);
  const [retryingCampaignId, setRetryingCampaignId] = useState<string | null>(null);
  const [runningGoldNow, setRunningGoldNow] = useState(false);
  const [subscribersData, setSubscribersData] = useState<any | null>(null);
  const [subSearch, setSubSearch] = useState('');
  const [debouncedSubSearch, setDebouncedSubSearch] = useState('');
  const [subStatusFilter, setSubStatusFilter] = useState('all');
  const [isLoadingData, setIsLoadingData] = useState(false);

  // Single-Device Safe Test + FCM Validation + SQLite WAL Health
  const [activeDevices, setActiveDevices] = useState<any[]>([]);
  const [selectedTestDeviceId, setSelectedTestDeviceId] = useState('');
  const [manualTestFcmToken, setManualTestFcmToken] = useState('');
  const [isTestingDevice, setIsTestingDevice] = useState(false);
  const [testDeviceResult, setTestDeviceResult] = useState<any | null>(null);
  const [isValidatingFcm, setIsValidatingFcm] = useState(false);
  const [fcmValidationReport, setFcmValidationReport] = useState<any | null>(null);
  const [storageHealth, setStorageHealth] = useState<any | null>(null);
  const [isCreatingBackup, setIsCreatingBackup] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSubSearch(subSearch), 250);
    return () => window.clearTimeout(t);
  }, [subSearch]);

  const loadAllHubData = useCallback(async () => {
    setIsLoadingData(true);
    try {
      const [s, l, q, subs, cmpRes, goldRes, devRes, storageRes] = await Promise.all([
        notificationHubApi.stats(),
        notificationHubApi.logs({
          limit: '120',
          ...(logChannelFilter ? { channel: logChannelFilter } : {}),
          ...(logStatusFilter ? { status: logStatusFilter } : {}),
        }),
        notificationHubApi.queue(),
        notificationHubApi.subscribers({ q: debouncedSubSearch, status: subStatusFilter }),
        notificationHubApi.campaigns(),
        notificationHubApi.goldAlertSchedule(),
        notificationHubApi.devices(),
        notificationHubApi.storageHealth(),
      ]);
      setStats(s);
      setLogs(l);
      setQueue(q);
      setSubscribersData(subs);
      setCampaigns(cmpRes?.campaigns || []);
      setGoldAlertData(goldRes);
      if (devRes?.devices) {
        setActiveDevices(devRes.devices);
        setSelectedTestDeviceId((prev) => prev || devRes.devices.find((d: any) => d.isAdminDevice)?.id || '');
      }
      if (storageRes?.storage) {
        setStorageHealth(storageRes.storage);
      }
      if (goldRes?.config?.intervalMinutes) {
        setGoldIntervalInput(goldRes.config.intervalMinutes);
      }
    } finally {
      setIsLoadingData(false);
    }
  }, [logChannelFilter, logStatusFilter, debouncedSubSearch, subStatusFilter]);

  useEffect(() => {
    void loadAllHubData();
  }, [loadAllHubData]);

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

  const toggleChannel = (key: 'in_app' | 'web_push' | 'mobile_push') => {
    setChannels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const addSelectedUser = (u: { id: string; fullName: string; email: string }) => {
    setSelectedUsers((prev) => (prev.some((x) => x.id === u.id) ? prev : [...prev, u]));
  };

  const removeSelectedUser = (uid: string) => {
    setSelectedUsers((prev) => prev.filter((x) => x.id !== uid));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLastDispatchResult(null);

    if (!title.trim() || !body.trim()) {
      setErrorMsg('يرجى إدخال عنوان ومحتوى الإشعار.');
      return;
    }

    const activeChannels = (Object.entries(channels) as ['in_app' | 'web_push' | 'mobile_push', boolean][])
      .filter(([, enabled]) => enabled)
      .map(([k]) => k);
    if (activeChannels.length === 0) {
      setErrorMsg('يرجى تفعيل قناة إرسال واحدة على الأقل (داخل التطبيق أو Web Push أو Android FCM).');
      return;
    }

    if (audience === 'custom_uids' && selectedUsers.length === 0) {
      setErrorMsg('يرجى اختيار مستخدم واحد على الأقل من قائمة البحث.');
      return;
    }

    setIsSending(true);
    try {
      const res = await notificationHubApi.send({
        type,
        audience,
        uids: audience === 'custom_uids' ? selectedUsers.map((u) => u.id) : undefined,
        channels: activeChannels,
        title: title.trim(),
        body: body.trim(),
        image: image.trim() || undefined,
        link: link.trim() || '/signals',
        mirrorToGlobalFeed: mirrorToGlobalFeed && type === 'SYSTEM_ANNOUNCEMENT',
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
        repeat,
      });

      setLastDispatchResult(res);
      if (res?.success) {
        if (res.scheduled) {
          onSuccessToast(`تمت جدولة الإشعار بنجاح (${res.runAt})`);
        } else if (res.deduped) {
          onSuccessToast('تم منع التكرار تلقائيًا (إشعار مطابق أُرسل خلال نافذة منع التكرار).');
        } else {
          const hl = res.honestLifecycle || {};
          onSuccessToast(
            `تم الإرسال: المستهدفون ${res.targeted ?? 0} · Push Sent ${hl.sentToProvider ?? 0} · In-App ${hl.inAppDelivered ?? 0} · فشل ${res.failed ?? 0}`
          );
        }
        setTitle('');
        setBody('');
        setImage('');
        await loadAllHubData();
      } else {
        setErrorMsg(res?.error || 'تعذر تنفيذ الإرسال عبر الخادم.');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleTestSelf = async () => {
    setErrorMsg(null);
    setIsTestingSelf(true);
    try {
      const res = await notificationHubApi.testSelf({
        title: title.trim() || 'اختبار إشعارات GoldPulse Live الإداري',
        body: body.trim() || 'تم إرسال هذا الإشعار التجريبي للتحقق الفعلي من صندوق الإشعارات وWeb Push وFCM.',
        link: link.trim() || '/dashboard/notifications',
      });
      setLastDispatchResult(res);
      if (res?.success) {
        onSuccessToast(`تم إرسال إشعار الاختبار لحسابك (التوصيل: ${res?.delivered ?? 0})`);
        await loadAllHubData();
      } else {
        setErrorMsg(res?.error || 'فشل إرسال الإشعار الاختباري.');
      }
    } finally {
      setIsTestingSelf(false);
    }
  };

  const handleTestSingleDevice = async () => {
    setErrorMsg(null);
    setTestDeviceResult(null);
    setIsTestingDevice(true);
    try {
      const res = await notificationHubApi.testDevice({
        ...(manualTestFcmToken.trim()
          ? { token: manualTestFcmToken.trim() }
          : selectedTestDeviceId
          ? { deviceTokenId: selectedTestDeviceId }
          : {}),
        title: title.trim() || 'اختبار إشعار GoldPulse Live لجهازي',
        body: body.trim() || 'إشعار تجريبي مرسل لهاتفك فقط عبر FCM HTTP v1 (بدون إرسال لأي مستخدم آخر).',
        image: image.trim() || undefined,
        link: link.trim() || '/technical-analysis',
      });
      setTestDeviceResult(res);
      if (res?.success) {
        onSuccessToast(`✓ تم إرسال إشعار تجريبي لجهازك فقط (HTTP ${res.httpStatus ?? 200})`);
        await loadAllHubData();
      } else {
        setErrorMsg(
          res?.errorMessage || res?.error || `فشل إرسال FCM (HTTP ${res?.httpStatus ?? '—'} · ${res?.errorCode || res?.reason || 'unknown'})`
        );
      }
    } finally {
      setIsTestingDevice(false);
    }
  };

  const handleValidateFcm = async () => {
    setIsValidatingFcm(true);
    try {
      const res = await notificationHubApi.validateFcm(manualTestFcmToken.trim() || undefined);
      setFcmValidationReport(res?.report || res);
      if (res?.success) {
        onSuccessToast('✓ فحص FCM (validate_only) ناجح: HTTP 200 OK والصلاحيات سليمة 100% دون إرسال أي إشعار.');
      } else {
        setErrorMsg(
          `فشل فحص FCM: HTTP ${res?.report?.httpStatus ?? '—'} · ${res?.report?.errorCode || res?.error || 'error'} — ${res?.report?.errorMessage || ''}`
        );
      }
    } finally {
      setIsValidatingFcm(false);
    }
  };

  const handleManualStorageBackup = async () => {
    setIsCreatingBackup(true);
    try {
      const res = await notificationHubApi.storageBackup();
      if (res?.success) {
        onSuccessToast(`تم إنشاء نسخة احتياطية سليمة لقاعدة إشعارات SQLite (${res.backup?.backupPath || 'OK'}).`);
        await loadAllHubData();
      } else {
        setErrorMsg(res?.error || 'تعذر إنشاء النسخة الاحتياطية.');
      }
    } finally {
      setIsCreatingBackup(false);
    }
  };

  const handleRetryFailedCampaign = async (campaignId: string) => {
    setRetryingCampaignId(campaignId);
    try {
      const r = await notificationHubApi.retryFailedCampaign(campaignId);
      if (r?.success) {
        onSuccessToast(`إعادة المحاولة للفاشلين فقط: تم استرداد ${r.recovered ?? 0} من أصل ${r.retried ?? 0}`);
        await loadAllHubData();
      }
    } finally {
      setRetryingCampaignId(null);
    }
  };

  const handleCancelCampaign = async (campaignId: string) => {
    const r = await notificationHubApi.cancelCampaign(campaignId);
    if (r?.success) {
      onSuccessToast('تم إلغاء الحملة المجدولة.');
      await loadAllHubData();
    }
  };

  const handleToggleGoldAlert = async (enabled: boolean) => {
    const r = await notificationHubApi.updateGoldAlertSchedule({ enabled });
    if (r?.success) {
      onSuccessToast(enabled ? 'تم تفعيل تذكير الذهب الدوري ("تابع أسعار الذهب الآن").' : 'تم إيقاف تذكير الذهب الدوري مؤقتًا.');
      await loadAllHubData();
    }
  };

  const handleToggleMarketingType = async (
    typeKey: 'GOLD_PRICE_45M_ALERT' | 'SIGNAL_NEW' | 'ARTICLE_PUBLISHED' | 'SIGNAL_UPDATES',
    nextVal: boolean,
    labelAr: string
  ) => {
    const r = await notificationHubApi.updateGoldAlertSchedule({
      ...(typeKey === 'GOLD_PRICE_45M_ALERT' ? { enabled: nextVal } : {}),
      enabledTypes: { [typeKey]: nextVal },
    });
    if (r?.success) {
      onSuccessToast(`${nextVal ? 'تم تفعيل' : 'تم إيقاف'} ${labelAr}.`);
      await loadAllHubData();
    }
  };

  const handleSaveGoldInterval = async (overrideMinutes?: number) => {
    const raw = overrideMinutes !== undefined ? overrideMinutes : goldIntervalInput;
    const iv = Math.max(15, Math.min(720, Number(raw || 45)));
    setGoldIntervalInput(iv);
    const r = await notificationHubApi.updateGoldAlertSchedule({ intervalMinutes: iv });
    if (r?.success) {
      onSuccessToast(`تم حفظ الفترة الزمنية لتذكير الذهب: كل ${iv} دقيقة.`);
      await loadAllHubData();
    }
  };

  const handleRunGoldNow = async () => {
    setRunningGoldNow(true);
    try {
      const r = await notificationHubApi.runGoldAlertNow();
      if (r?.sent) {
        onSuccessToast('تم إرسال إشعار "تابع أسعار الذهب الآن" بنجاح.');
      } else {
        onSuccessToast(`حالة الإرسال (${r?.status || 'skipped'}): ${r?.reason || 'تحقق من المشتركين أو إعدادات FCM'}`);
      }
      await loadAllHubData();
    } finally {
      setRunningGoldNow(false);
    }
  };

  const handleRevokeSubscriber = async (kind: 'web_push' | 'fcm', id: string) => {
    const ok = await notificationHubApi.revokeSubscriber(kind, id);
    if (ok) {
      onSuccessToast('تم إلغاء تفعيل الاشتراك/التوكن بنجاح.');
      await loadAllHubData();
    }
  };

  const handlePruneExpired = async () => {
    const res = await notificationHubApi.pruneExpiredSubscribers();
    if (res?.success) {
      onSuccessToast(
        `تم تنظيف ${res.removedWebPush ?? 0} اشتراك ويب منتهٍ و${res.removedFcm ?? 0} توكن جهاز غير صالح.`
      );
      await loadAllHubData();
    }
  };

  const handleCancelQueued = async (id: string) => {
    if (await notificationHubApi.cancelQueued(id)) {
      onSuccessToast('تم إلغاء الإشعار المجدول.');
      await loadAllHubData();
    }
  };

  const readiness = stats?.readiness;
  const subSummary = subscribersData?.summary;

  return (
    <div dir="rtl" className="space-y-6">
      {/* Header & Readiness KPI Strip */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#111115] border border-[#C9A24B]/45 flex items-center justify-center shrink-0">
              <Bell className="w-5 h-5 text-[#C9A24B]" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                مركز الإشعارات | Notifications Center
              </h2>
              <p className="text-xs text-[#8A8F99]">
                إرسال إشعارات المقالات والتنبيهات عبر تطبيق Android (FCM) والموقع (Web Push) ومركز إشعارات المستخدم مع حماية كاملة من التكرار
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <button
              type="button"
              onClick={() => void handleValidateFcm()}
              disabled={isValidatingFcm}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-emerald-500/35 text-xs font-extrabold text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isValidatingFcm ? 'جارٍ فحص FCM...' : 'فحص اتصال FCM (validate_only)'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleManualStorageBackup()}
              disabled={isCreatingBackup}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/35 text-xs font-extrabold text-[#C9A24B] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>{isCreatingBackup ? 'جارٍ النسخ...' : 'نسخ احتياطي SQLite'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadAllHubData()}
              disabled={isLoadingData}
              className="px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/12 text-xs font-extrabold text-[#F5F6F8] inline-flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#C9A24B] ${isLoadingData ? 'animate-spin' : ''}`} />
              <span>تحديث البيانات</span>
            </button>
          </div>
        </div>

        {(fcmValidationReport || storageHealth) && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5 text-[11px]">
            {storageHealth && (
              <div className="rounded-xl bg-[#111115] border border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-[#D4D7DE]">
                  محرك التخزين: <span className="font-mono text-emerald-400">SQLite ({storageHealth.journalMode || 'WAL'})</span>
                </span>
                <span className="font-mono text-[#8A8F99]">
                  Active FCM: {storageHealth.counts?.fcmTokensActive ?? 0}/{storageHealth.counts?.fcmTokensTotal ?? 0} · Campaigns: {storageHealth.counts?.campaigns ?? 0} · Logs: {storageHealth.counts?.deliveryLogs ?? 0}
                </span>
              </div>
            )}
            {fcmValidationReport && (
              <div
                className={`rounded-xl px-3.5 py-2.5 border font-mono ${
                  fcmValidationReport.ok
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-400'
                }`}
              >
                {fcmValidationReport.ok
                  ? `✓ FCM validate_only HTTP ${fcmValidationReport.httpStatus ?? 200} (${fcmValidationReport.projectId || 'goldprice-55a8f'}) — ${fcmValidationReport.providerMessageId || 'OK'}`
                  : `✗ FCM HTTP ${fcmValidationReport.httpStatus ?? '—'} [${fcmValidationReport.errorCode || 'ERR'}]: ${fcmValidationReport.errorMessage || fcmValidationReport.reason || 'failed'}`}
              </div>
            )}
          </div>
        )}

        {/* Live KPIs & Honest Channel Readiness */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#8A8F99]">
              <span>Web Push (المتصفح)</span>
              <Globe className="w-3.5 h-3.5 text-[#C9A24B]" />
            </div>
            <div className="text-xl font-black font-mono text-[#F5F6F8]">
              {subSummary?.activeWebPush ?? readiness?.channels?.web_push?.activeSubscriptions ?? 0}
              <span className="text-[11px] font-bold text-[#8A8F99] ms-1">مشترك نشط</span>
            </div>
            <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
              {readiness?.channels?.web_push?.ready ? '✓ VAPID RFC 8291 جاهز' : 'غير مهيأ'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#8A8F99]">
              <span>Android / iOS FCM</span>
              <Smartphone className="w-3.5 h-3.5 text-[#C9A24B]" />
            </div>
            <div className="text-xl font-black font-mono text-[#F5F6F8]">
              {subSummary?.activeFcm ?? readiness?.channels?.mobile_push?.activeDevices ?? 0}
              <span className="text-[11px] font-bold text-[#8A8F99] ms-1">جهاز مسجل</span>
            </div>
            <div
              className={`text-[10px] font-bold ${
                readiness?.channels?.mobile_push?.ready
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {readiness?.channels?.mobile_push?.ready
                ? '✓ FCM HTTP v1 مفعّل'
                : '⚠ أضف FIREBASE_SERVICE_ACCOUNT_JSON في .env'}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#8A8F99]">
              <span>Sent / Delivered / Opened</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
            </div>
            <div className="text-lg font-black font-mono text-[#F5F6F8]">
              {(stats?.byStatus?.sent ?? 0) + (stats?.byStatus?.delivered ?? 0)}
            </div>
            <div className="text-[10px] font-bold text-[#8A8F99]">
              Sent(Push): {stats?.byStatus?.sent ?? 0} · InApp/Confirmed: {stats?.byStatus?.delivered ?? 0} · Failed: {stats?.byStatus?.failed ?? 0}
            </div>
          </div>

          <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 space-y-1">
            <div className="flex items-center justify-between text-[11px] font-bold text-[#8A8F99]">
              <span>إجمالي المستخدمين</span>
              <Users className="w-3.5 h-3.5 text-[#C9A24B]" />
            </div>
            <div className="text-xl font-black font-mono text-[#F5F6F8]">
              {stats?.totalUsers ?? 0}
            </div>
            <div className="text-[10px] font-bold text-[#8A8F99]">
              مجدول بالانتظار: {stats?.queue?.scheduled ?? 0}
            </div>
          </div>
        </div>

        {/* Navigation Sub-Tabs */}
        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
          {(
            [
              {
                id: 'breaking_push',
                label: 'إشعار عاجل مستقل (بدون مقال)',
                icon: <Zap className="w-3.5 h-3.5" />,
              },
              {
                id: 'article_push',
                label: 'إرسال إشعار بمقال جديد',
                icon: <Newspaper className="w-3.5 h-3.5" />,
              },
              {
                id: 'gold_alert',
                label: `الإشعارات التلقائية والفترة (${goldAlertData?.config?.intervalMinutes ?? 45}د)`,
                icon: <Zap className="w-3.5 h-3.5" />,
              },
              { id: 'compose', label: 'إرسال إشعار يدوي عام', icon: <Send className="w-3.5 h-3.5" /> },
              {
                id: 'subscribers',
                label: `الأجهزة والمشتركون (${(subSummary?.activeWebPush ?? 0) + (subSummary?.activeFcm ?? 0)})`,
                icon: <Smartphone className="w-3.5 h-3.5" />,
              },
              { id: 'campaigns', label: `سجل الحملات (${campaigns.length})`, icon: <BarChart3 className="w-3.5 h-3.5" /> },
              { id: 'logs', label: `سجل الإرسال (${stats?.totalLogs ?? logs.length})`, icon: <Layers className="w-3.5 h-3.5" /> },
              { id: 'queue', label: `الجدولة (${queue.length})`, icon: <Clock className="w-3.5 h-3.5" /> },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-2 transition cursor-pointer border ${
                activeTab === tab.id
                  ? 'goldprice-btn-gold text-[#070709] border-transparent'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/12 hover:border-[#C9A24B]/50'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================
          TAB -1: STANDALONE BREAKING PUSH NOTIFICATIONS (NO ARTICLE)
         ============================================================ */}
      {activeTab === 'breaking_push' && (
        <BreakingPushPanel
          onSuccessToast={onSuccessToast}
          onRefreshParent={() => void loadAllHubData()}
        />
      )}

      {/* ============================================================
          TAB 0: SEND NEW ARTICLE NOTIFICATION (MANUAL + AUTO TOGGLE)
         ============================================================ */}
      {activeTab === 'article_push' && (
        <ArticleNotificationSenderPanel
          onSuccessToast={onSuccessToast}
          onRefreshParent={() => void loadAllHubData()}
        />
      )}

      {/* ============================================================
          TAB 1: COMPOSE & SEND
         ============================================================ */}
      {activeTab === 'compose' && (
        <form onSubmit={handleSend} className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] block">نوع الإشعار (Event Type)</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              >
                {HUB_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-[#D4D7DE] block">الفئة المستهدفة (Audience)</label>
              <select
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              >
                {AUDIENCE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Targeted Specific User Picker */}
          {audience === 'custom_uids' && (
            <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-[#F5F6F8]">اختيار مستخدم محدد (بالاسم أو البريد أو UID)</span>
                <span className="text-[11px] font-bold text-[#C9A24B]">
                  المختارون: {selectedUsers.length}
                </span>
              </div>

              {selectedUsers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedUsers.map((u) => (
                    <span
                      key={u.id}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#17171D] border border-[#C9A24B]/50 text-[11px] font-bold text-[#F5F6F8]"
                    >
                      <span>{u.fullName} ({u.email || u.id})</span>
                      <button
                        type="button"
                        onClick={() => removeSelectedUser(u.id)}
                        className="text-[#8A8F99] hover:text-rose-500 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}

              <div className="relative">
                <Search className="w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={userSearchQuery}
                  onChange={(e) => setUserSearchQuery(e.target.value)}
                  placeholder="ابحث بالبريد الإلكتروني أو اسم المستخدم..."
                  className="w-full ps-9 pe-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/12 text-xs text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
                />
              </div>

              <div className="max-h-44 overflow-y-auto divide-y divide-white/8 rounded-xl border border-white/10 bg-[#0B0B0E]">
                {userSearchResults.length === 0 ? (
                  <div className="p-3 text-center text-[11px] text-[#8A8F99]">لا توجد نتائج مطابقة</div>
                ) : (
                  userSearchResults.map((u) => {
                    const isSelected = selectedUsers.some((x) => x.id === u.id);
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => (isSelected ? removeSelectedUser(u.id) : addSelectedUser(u))}
                        className="w-full px-3 py-2 flex items-center justify-between gap-2 text-start hover:bg-white/5 transition cursor-pointer text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-[#F5F6F8] truncate">
                            {u.fullName} <span className="text-[#8A8F99] font-normal">({u.email})</span>
                          </div>
                          <div className="text-[10px] text-[#8A8F99] font-mono">
                            {u.id} · {u.membershipPlan}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {u.hasWebPush && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold">
                              Web
                            </span>
                          )}
                          {u.hasFcm && (
                            <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-bold">
                              FCM
                            </span>
                          )}
                          <span className="text-[11px] font-black text-[#C9A24B]">
                            {isSelected ? '✓ مختار' : '+ اختيار'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* Title & Body */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#D4D7DE] block">عنوان الإشعار</label>
            <input
              type="text"
              maxLength={140}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: تحديث عاجل لأسعار الذهب عيار 21 الآن في مصر"
              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-sm font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#D4D7DE] block">نص الإشعار</label>
            <textarea
              rows={3}
              maxLength={600}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="اكتب محتوى الإشعار بوضوح للمستخدمين..."
              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-sm text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none resize-y"
            />
          </div>

          {/* Optional Image URL */}
          <div className="space-y-1.5">
            <label className="text-xs font-extrabold text-[#D4D7DE] flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span>رابط صورة الإشعار (اختياري — Web Push / Android BigPicture)</span>
            </label>
            <input
              type="url"
              dir="ltr"
              maxLength={500}
              value={image}
              onChange={(e) => setImage(e.target.value)}
              placeholder="https://goldpulselive.com/assets/news-cover.jpg"
              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-mono text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
            />
          </div>

          {/* Live Notification Preview Card */}
          <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-black text-[#D4D7DE]">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>معاينة حية للإشعار قبل الإرسال (Android & Web Push Preview)</span>
              </span>
              <span className="font-mono text-[10px] text-[#8A8F99]">{type}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Mobile Preview */}
              <div className="rounded-xl bg-[#070709] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-[#8A8F99]">
                  <span>Android Push</span>
                  <span className="font-mono">{link || '/signals'}</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <img src="/icon-192.png" alt="GoldPulse Live" className="w-8 h-8 rounded-lg object-cover shrink-0 border border-white/10" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-black text-[#F5F6F8] truncate">
                      {title.trim() || 'عنوان الإشعار يظهر هنا'}
                    </div>
                    <div className="text-[11px] text-[#D4D7DE] line-clamp-2">
                      {body.trim() || 'محتوى الإشعار والملخص يظهران هنا للمستخدمين المشتركين.'}
                    </div>
                  </div>
                </div>
                {image.trim() && (
                  <img
                    src={image.trim()}
                    alt="Notification cover preview"
                    className="w-full h-24 object-cover rounded-lg border border-white/10"
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                  />
                )}
              </div>

              {/* Web Browser Preview */}
              <div className="rounded-xl bg-[#070709] border border-white/10 p-3 space-y-2">
                <div className="flex items-center justify-between text-[10px] text-[#8A8F99]">
                  <span>Chrome / Edge Web Push</span>
                  <span>goldpulselive.com</span>
                </div>
                <div className="flex items-start gap-2.5">
                  <img src="/icon-192.png" alt="GoldPulse Live" className="w-9 h-9 rounded-md object-cover shrink-0" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-xs font-black text-[#F5F6F8] truncate">
                      {title.trim() || 'تابع تحديث سعر الذهب الآن'}
                    </div>
                    <div className="text-[11px] text-[#B0B5BF] line-clamp-2">
                      {body.trim() || 'معاينة شكل تنبيه المتصفح مع التوجيه المباشر عند النقر.'}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Click Link + Presets */}
          <div className="space-y-2">
            <label className="text-xs font-extrabold text-[#D4D7DE] flex items-center gap-1.5">
              <LinkIcon className="w-3.5 h-3.5 text-[#C9A24B]" />
              <span>الرابط عند الضغط على الإشعار (Deep Link / Route)</span>
            </label>
            <input
              type="text"
              dir="ltr"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              placeholder="/gold-prices/egypt"
              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/12 text-xs font-mono text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
            />
            <div className="flex flex-wrap gap-1.5">
              {LINK_PRESETS.map((p) => (
                <button
                  key={p.path}
                  type="button"
                  onClick={() => setLink(p.path)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    link === p.path
                      ? 'bg-[#17171D] text-[#C9A24B] border-[#C9A24B]'
                      : 'bg-[#111115] text-[#8A8F99] border-white/10 hover:text-[#F5F6F8]'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {/* Channels + Scheduling */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-white/10">
            <div className="space-y-2">
              <div className="text-xs font-extrabold text-[#D4D7DE]">قنوات التوصيل (مع احترام موافقة كل مستخدم)</div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: 'in_app', label: 'داخل التطبيق (In-App)' },
                    { key: 'web_push', label: 'إشعار المتصفح (Web Push)' },
                    { key: 'mobile_push', label: 'تطبيق Android (FCM)' },
                  ] as const
                ).map((ch) => (
                  <label
                    key={ch.key}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                      channels[ch.key]
                        ? 'bg-[#17171D] border-[#C9A24B]/60 text-[#F5F6F8]'
                        : 'bg-[#111115] border-white/10 text-[#8A8F99]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={channels[ch.key]}
                      onChange={() => toggleChannel(ch.key)}
                      className="accent-[#C9A24B]"
                    />
                    <span>{ch.label}</span>
                  </label>
                ))}
              </div>
              {type === 'SYSTEM_ANNOUNCEMENT' && (
                <label className="inline-flex items-center gap-2 text-xs text-[#8A8F99] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={mirrorToGlobalFeed}
                    onChange={(e) => setMirrorToGlobalFeed(e.target.checked)}
                    className="accent-[#C9A24B]"
                  />
                  <span>عرض الإعلان أيضًا في جرس الإشعارات العام للنظام</span>
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-[#D4D7DE] block">جدولة لاحقة (اختياري)</label>
                <input
                  type="datetime-local"
                  value={scheduledAt}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs text-[#F5F6F8]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-[#D4D7DE] block">التكرار</label>
                <select
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8]"
                >
                  <option value="none">مرة واحدة</option>
                  <option value="daily">يوميًا</option>
                  <option value="weekly">أسبوعيًا</option>
                </select>
              </div>
            </div>
          </div>

          {/* Consent Compliance Note */}
          <div className="rounded-xl bg-[#111115] border border-white/10 p-3 flex items-start gap-2 text-[11px] text-[#8A8F99]">
            <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
            <span>
              يطبق الخادم سياسة الموافقة الصارمة (Opt-In): لن يُرسل Web Push أو FCM لأي مستخدم لم يفعّل الإشعارات أو أوقف هذا النوع من الإعدادات، باستثناء إشعارات أمان الحساب الإلزامية (`ACCOUNT_SECURITY`).
            </span>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/35 px-4 py-2.5 text-xs font-bold text-rose-500 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {lastDispatchResult && (
            <div className="rounded-xl bg-[#111115] border border-[#C9A24B]/45 p-3.5 text-xs space-y-1">
              <div className="font-black text-[#F5F6F8]">
                نتيجة آخر إرسال ({lastDispatchResult.campaignId || lastDispatchResult.dispatchId || lastDispatchResult.queueId || 'OK'}):
              </div>
              <div className="font-mono text-[11px] text-[#D4D7DE]">
                {lastDispatchResult.scheduled
                  ? `Scheduled -> ${lastDispatchResult.runAt}`
                  : lastDispatchResult.deduped
                  ? 'Deduped (identical message within dedupe window)'
                  : `Targeted: ${lastDispatchResult.targeted ?? 0} | Sent(Push): ${lastDispatchResult.honestLifecycle?.sentToProvider ?? 0} | InApp: ${lastDispatchResult.honestLifecycle?.inAppDelivered ?? 0} | OptedOut: ${lastDispatchResult.optedOut ?? 0} | Failed: ${lastDispatchResult.failed ?? 0}`}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              disabled={isSending}
              className="px-6 py-3 rounded-xl text-sm font-black text-[#070709] goldprice-btn-gold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-4 h-4" />
              <span>{isSending ? 'جارٍ الإرسال...' : scheduledAt ? 'جدولة الإشعار الآن' : 'إرسال الإشعار الآن'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleTestSelf()}
              disabled={isTestingSelf}
              className="px-4 py-3 rounded-xl text-xs font-extrabold bg-[#111115] hover:bg-[#17171D] text-[#C9A24B] border border-[#C9A24B]/45 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Zap className="w-4 h-4" />
              <span>{isTestingSelf ? 'جارٍ الاختبار...' : 'إرسال اختباري لحسابي'}</span>
            </button>
          </div>

          {/* Dedicated Single-Device Safe FCM Test Box (Zero Broadcast!) */}
          <div className="rounded-2xl bg-[#111115] border border-emerald-500/30 p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-black text-emerald-400">
                <Smartphone className="w-4 h-4" />
                <span>اختبار إشعار FCM على جهازي فقط (Send Test to My Device — بدون Broadcast)</span>
              </div>
              <span className="text-[10px] font-mono text-[#8A8F99]">
                Single Token Only · Google FCM HTTP v1
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <select
                value={selectedTestDeviceId}
                onChange={(e) => setSelectedTestDeviceId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/12 text-xs font-bold text-[#F5F6F8] focus:border-emerald-400 focus:outline-none"
              >
                <option value="">اختر جهازك المسجل تلقائيًا ({activeDevices.length} جهاز نشط)</option>
                {activeDevices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.isAdminDevice ? '★ جهازي — ' : ''}
                    {d.userName} ({d.platform.toUpperCase()} · {d.maskedToken})
                  </option>
                ))}
              </select>
              <input
                type="text"
                dir="ltr"
                value={manualTestFcmToken}
                onChange={(e) => setManualTestFcmToken(e.target.value)}
                placeholder="أو الصق FCM Token يدويًا لهاتفك فقط (اختياري)"
                className="w-full px-3 py-2 rounded-xl bg-[#0B0B0E] border border-white/12 text-xs font-mono text-[#F5F6F8] focus:border-emerald-400 focus:outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isTestingDevice}
                onClick={() => void handleTestSingleDevice()}
                className="px-4 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-xs font-black text-emerald-400 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>{isTestingDevice ? 'جارٍ الإرسال لهاتفك...' : 'إرسال إشعار تجريبي لجهازي فقط'}</span>
              </button>
              <span className="text-[11px] text-[#8A8F99]">
                يرسل العنوان والمحتوى والصورة والرابط أعلاه لجهاز واحد فقط ويعرض رد Google الحرفي.
              </span>
            </div>
            {testDeviceResult && (
              <div
                className={`rounded-xl px-3.5 py-2.5 border font-mono text-[11px] break-all ${
                  testDeviceResult.success
                    ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                    : 'bg-rose-500/10 border-rose-500/35 text-rose-300'
                }`}
              >
                {testDeviceResult.success
                  ? `✓ OK (HTTP ${testDeviceResult.httpStatus ?? 200}) · MessageId: ${testDeviceResult.providerMessageId || '—'} · Link: ${testDeviceResult.payloadSent?.link || '/'}`
                  : `✗ FAILED (HTTP ${testDeviceResult.httpStatus ?? '—'}) · Code: ${testDeviceResult.errorCode || testDeviceResult.reason || 'unknown'} · ${testDeviceResult.errorMessage || testDeviceResult.error || ''}${testDeviceResult.invalidTokenCleaned ? ' [تم تنظيف التوكن المنتهي]' : ''}`}
              </div>
            )}
          </div>
        </form>
      )}

      {/* ============================================================
          TAB 1B: CAMPAIGNS HISTORY & RETRY FAILED ONLY
         ============================================================ */}
      {activeTab === 'campaigns' && (
        <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[#F5F6F8]">سجل الحملات والتحليلات وإعادة محاولة الفاشلين فقط ({campaigns.length})</h3>
              <p className="text-[11px] text-[#8A8F99]">
                فصل دقيق بين الإرسال المقبول من المزود (Sent) والتأكيد الفعلي أو الفتح (Delivered / Opened) مع منع التكرار على الناجحين.
              </p>
            </div>
          </div>

          {campaigns.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111115] border border-white/10 text-center text-xs text-[#8A8F99]">
              لا توجد حملات مسجلة حتى الآن.
            </div>
          ) : (
            <div className="space-y-3">
              {campaigns.map((cmp) => (
                <div key={cmp.campaignId} className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2.5 text-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                            cmp.status === 'Sent'
                              ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                              : cmp.status === 'Partial'
                              ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                              : cmp.status === 'Failed'
                              ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                              : cmp.status === 'NoRecipients'
                              ? 'bg-slate-500/20 text-slate-300 border-slate-500/40'
                              : 'bg-[#17171D] text-[#D4D7DE] border-white/15'
                          }`}
                        >
                          {cmp.status === 'NoRecipients' ? 'NoRecipients (0 مستلم)' : cmp.status}
                        </span>
                        <span className="font-mono text-[10px] text-[#C9A24B]">{cmp.type}</span>
                        <span className="font-mono text-[10px] text-[#8A8F99]">{cmp.campaignId}</span>
                      </div>
                      <div className="font-black text-[#F5F6F8] text-sm truncate">{cmp.title}</div>
                      <div className="text-[11px] text-[#8A8F99] truncate">{cmp.body}</div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {cmp.status === 'Scheduled' && (
                        <button
                          type="button"
                          onClick={() => void handleCancelCampaign(cmp.campaignId)}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/30 text-[11px] font-bold cursor-pointer"
                        >
                          إلغاء الجدولة
                        </button>
                      )}
                      {(cmp.counts?.failed ?? 0) > 0 && (
                        <button
                          type="button"
                          disabled={retryingCampaignId === cmp.campaignId}
                          onClick={() => void handleRetryFailedCampaign(cmp.campaignId)}
                          className="px-3 py-1.5 rounded-xl bg-[#17171D] hover:border-[#C9A24B] border border-[#C9A24B]/45 text-[#C9A24B] text-[11px] font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>
                            {retryingCampaignId === cmp.campaignId
                              ? 'جارٍ إعادة المحاولة...'
                              : `إعادة محاولة الفاشلة فقط (${cmp.counts.failed})`}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 pt-2 border-t border-white/8 font-mono text-[11px] text-[#D4D7DE]">
                    <span>Targeted: {cmp.counts?.targeted ?? 0}</span>
                    <span>Sent(Push): {cmp.counts?.sent ?? 0}</span>
                    <span>Delivered(InApp/Confirmed): {cmp.counts?.delivered ?? 0}</span>
                    <span>Opened: {cmp.counts?.opened ?? 0} ({cmp.ctrPct ?? 0}% CTR)</span>
                    <span>Failed: {cmp.counts?.failed ?? 0}</span>
                    <span>OptedOut: {cmp.counts?.optedOut ?? 0}</span>
                  </div>

                  {Array.isArray(cmp.failedTargets) && cmp.failedTargets.length > 0 && (
                    <div className="text-[11px] font-mono text-rose-400">
                      أسباب الفشل: {cmp.failedTargets.slice(0, 5).map((f: any) => `${f.channel}:${f.reason}`).join(' | ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ============================================================
          TAB 1C: SIMPLIFIED MARKETING NOTIFICATIONS & INTERVAL CONTROLS
         ============================================================ */}
      {activeTab === 'gold_alert' && (
        <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-black text-[#F5F6F8]">
                إدارة الإشعارات التسويقية التلقائية والفترة الزمنية (FCM & Web Push)
              </h3>
              <p className="text-xs text-[#8A8F99] mt-1">
                إشعارات تسويقية مبسطة هدفها إعادة المستخدم لفتح تطبيق نبض الذهب مباشر مباشرة (تذكير دوري للذهب كل {goldAlertData?.config?.intervalMinutes ?? 45} دقيقة + توصية جديدة + مقال جديد).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleGoldAlert(!(goldAlertData?.config?.enabled ?? true))}
                className={`px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 border cursor-pointer ${
                  goldAlertData?.config?.enabled !== false
                    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                    : 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                }`}
              >
                {goldAlertData?.config?.enabled !== false ? <PauseCircle className="w-4 h-4" /> : <PlayCircle className="w-4 h-4" />}
                <span>{goldAlertData?.config?.enabled !== false ? 'تذكير الذهب مفعل — إيقاف مؤقت' : 'تذكير الذهب متوقف — تفعيل'}</span>
              </button>

              <button
                type="button"
                disabled={runningGoldNow}
                onClick={() => void handleRunGoldNow()}
                className="px-4 py-2 rounded-xl goldprice-btn-gold text-[#070709] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Zap className="w-4 h-4" />
                <span>{runningGoldNow ? 'جارٍ الإرسال...' : 'إرسال "تابع أسعار الذهب الآن" فوراً'}</span>
              </button>
            </div>
          </div>

          {/* 3 Core Marketing Notification Type Toggles + Secondary Signal Updates */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {[
              {
                key: 'GOLD_PRICE_45M_ALERT' as const,
                title: '1. تذكير أسعار الذهب الدوري ("تابع أسعار الذهب الآن")',
                desc: `يرسل Push تلقائي كل ${goldAlertData?.config?.intervalMinutes ?? 45} دقيقة ويفتح تطبيق نبض الذهب مباشر مباشرة دون ربطه بحركة السعر.`,
                enabled:
                  goldAlertData?.config?.enabled !== false &&
                  goldAlertData?.config?.enabledTypes?.GOLD_PRICE_45M_ALERT !== false,
              },
              {
                key: 'SIGNAL_NEW' as const,
                title: '2. إشعار نشر إشارة تداول جديدة (SIGNAL_NEW)',
                desc: 'يرسل Push تلقائي عند نشر كل إشارة تداول جديدة ويفتح التطبيق مباشرة على الإشارة.',
                enabled: goldAlertData?.config?.enabledTypes?.SIGNAL_NEW !== false,
              },
              {
                key: 'ARTICLE_PUBLISHED' as const,
                title: '3. إشعار نشر مقال أو خبر جديد (ARTICLE_PUBLISHED)',
                desc: 'يرسل Push تلقائي عند أول نشر لأي مقال جديد ويفتح التطبيق مباشرة.',
                enabled: goldAlertData?.config?.enabledTypes?.ARTICLE_PUBLISHED !== false,
              },
              {
                key: 'SIGNAL_UPDATES' as const,
                title: '4. إشعارات متابعة الصفقات الثانوية (أهداف / إغلاق)',
                desc: 'تحكم اختياري في إشعارات تحديثات الصفقات بعد نشرها (TP / SL / إلغاء).',
                enabled: goldAlertData?.config?.enabledTypes?.SIGNAL_UPDATES !== false,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="rounded-2xl bg-[#111115] border border-white/10 p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="font-black text-[#F5F6F8] text-xs">{item.title}</div>
                  <div className="text-[11px] text-[#8A8F99] leading-relaxed">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleToggleMarketingType(item.key, !item.enabled, item.title)}
                  className={`px-3 py-1.5 rounded-xl text-[11px] font-black border shrink-0 cursor-pointer transition ${
                    item.enabled
                      ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/35'
                      : 'bg-[#0B0B0E] text-[#8A8F99] border-white/12 hover:border-[#C9A24B]/45'
                  }`}
                >
                  {item.enabled ? 'مفعّل ✓' : 'متوقف'}
                </button>
              </div>
            ))}
          </div>

          {/* Interval Control & Status Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2.5">
              <div className="text-[#8A8F99] font-bold">الفترة الزمنية لتذكير الذهب (بالدقائق)</div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={15}
                  max={720}
                  value={goldIntervalInput}
                  onChange={(e) => setGoldIntervalInput(Number(e.target.value))}
                  className="w-24 px-3 py-1.5 rounded-xl bg-[#0B0B0E] border border-white/12 font-mono font-bold text-[#F5F6F8]"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveGoldInterval()}
                  className="px-3 py-1.5 rounded-xl bg-[#17171D] border border-[#C9A24B]/45 text-[#C9A24B] font-bold cursor-pointer"
                >
                  حفظ الفترة
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[30, 45, 60, 90, 120].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => void handleSaveGoldInterval(m)}
                    className={`px-2 py-1 rounded-lg font-mono text-[10px] font-bold border cursor-pointer ${
                      (goldAlertData?.config?.intervalMinutes ?? 45) === m
                        ? 'bg-[#C9A24B] text-[#070709] border-transparent'
                        : 'bg-[#0B0B0E] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40'
                    }`}
                  >
                    {m}د
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-1">
              <div className="text-[#8A8F99] font-bold">الإرسال التلقائي القادم</div>
              <div className="font-mono text-sm font-black text-[#F5F6F8]">
                {goldAlertData?.nextRunAt
                  ? new Date(goldAlertData.nextRunAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })
                  : 'متوقف حاليًا'}
              </div>
              <div className="text-[11px] text-[#8A8F99]">
                العنوان: <span className="text-[#C9A24B] font-bold">تابع أسعار الذهب الآن</span>
              </div>
            </div>

            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-1">
              <div className="text-[#8A8F99] font-bold">حالة آخر تشغيل للجدولة</div>
              <div className="font-mono text-sm font-black text-[#C9A24B]">
                {goldAlertData?.config?.lastRunStatus || 'idle'}
              </div>
              <div className="text-[11px] text-[#8A8F99]">
                {goldAlertData?.config?.lastSkipReason ||
                  (goldAlertData?.config?.lastAlertSentAt
                    ? `آخر إرسال: ${new Date(goldAlertData.config.lastAlertSentAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}`
                    : 'في انتظار أول دورة')}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-xs">
              <thead className="bg-[#111115] border-b border-white/10 text-[#8A8F99]">
                <tr>
                  <th className="py-2.5 px-3 text-start">الوقت</th>
                  <th className="py-2.5 px-3 text-start">الحالة</th>
                  <th className="py-2.5 px-3 text-start">رقم الحملة</th>
                  <th className="py-2.5 px-3 text-start">النوع / المصدر</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {(goldAlertData?.config?.runHistory || []).slice(0, 20).map((rh: any, idx: number) => (
                  <tr key={idx}>
                    <td className="py-2 px-3 font-mono text-[11px] text-[#8A8F99]">
                      {rh.at ? new Date(rh.at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                    </td>
                    <td className="py-2 px-3 font-mono font-bold text-[#F5F6F8]">{rh.status}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-[#C9A24B]">{rh.campaignId || '—'}</td>
                    <td className="py-2 px-3 font-mono text-[11px] text-[#D4D7DE]">{rh.reason || rh.source || 'periodic_marketing_reminder'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 2: SUBSCRIBERS & DEVICE TOKENS MANAGEMENT
         ============================================================ */}
      {activeTab === 'subscribers' && (
        <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 start-3 pointer-events-none" />
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="بحث بالبريد أو UID..."
                  className="ps-8 pe-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs text-[#F5F6F8]"
                />
              </div>
              <select
                value={subStatusFilter}
                onChange={(e) => setSubStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8]"
              >
                <option value="all">كل الحالات</option>
                <option value="active">نشط فقط</option>
                <option value="expired">منتهٍ</option>
                <option value="unsubscribed">ملغي</option>
                <option value="unregistered">غير مسجل (FCM)</option>
              </select>
            </div>

            <button
              type="button"
              onClick={() => void handlePruneExpired()}
              className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-rose-500/35 text-xs font-bold text-rose-500 inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>تنظيف التوكنز والاشتراكات المنتهية</span>
            </button>
          </div>

          {/* Web Push Subscriptions Table */}
          <div className="space-y-2">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#C9A24B]" />
              <span>اشتراكات متصفح Web Push ({subscribersData?.webPush?.length ?? 0})</span>
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-xs">
                <thead className="bg-[#111115] border-b border-white/10 text-[#8A8F99]">
                  <tr>
                    <th className="py-2.5 px-3 text-start">المستخدم</th>
                    <th className="py-2.5 px-3 text-start">الرابط (Endpoint)</th>
                    <th className="py-2.5 px-3 text-start">الحالة</th>
                    <th className="py-2.5 px-3 text-start">آخر تحديث</th>
                    <th className="py-2.5 px-3 text-start">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {(subscribersData?.webPush || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#8A8F99]">
                        لا توجد اشتراكات Web Push مسجلة في هذا التصنيف.
                      </td>
                    </tr>
                  ) : (
                    (subscribersData?.webPush || []).map((s: any) => (
                      <tr key={s.id} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#F5F6F8]">{s.userName}</div>
                          <div className="text-[10px] text-[#8A8F99] font-mono">{s.userEmail || s.uid}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#D4D7DE]" dir="ltr">
                          {s.endpointPreview}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              s.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#8A8F99]">
                          {new Date(s.updatedAt).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' })}
                        </td>
                        <td className="py-2.5 px-3">
                          {s.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeSubscriber('web_push', s.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[11px] font-bold cursor-pointer"
                            >
                              إلغاء الاشتراك
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Android / iOS FCM Device Tokens Table */}
          <div className="space-y-2 pt-2">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#C9A24B]" />
              <span>أجهزة تطبيق Android / iOS المسجلة عبر FCM ({subscribersData?.fcmDevices?.length ?? 0})</span>
            </h3>
            <div className="overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-xs">
                <thead className="bg-[#111115] border-b border-white/10 text-[#8A8F99]">
                  <tr>
                    <th className="py-2.5 px-3 text-start">المستخدم</th>
                    <th className="py-2.5 px-3 text-start">المنصة</th>
                    <th className="py-2.5 px-3 text-start">التوكن (Preview)</th>
                    <th className="py-2.5 px-3 text-start">الحالة</th>
                    <th className="py-2.5 px-3 text-start">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/8">
                  {(subscribersData?.fcmDevices || []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[#8A8F99]">
                        لا توجد أجهزة FCM مسجلة في هذا التصنيف.
                      </td>
                    </tr>
                  ) : (
                    (subscribersData?.fcmDevices || []).map((d: any) => (
                      <tr key={d.id} className="hover:bg-white/[0.03]">
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-[#F5F6F8]">{d.userName}</div>
                          <div className="text-[10px] text-[#8A8F99] font-mono">{d.userEmail || d.uid}</div>
                        </td>
                        <td className="py-2.5 px-3 uppercase font-mono font-bold text-[#C9A24B]">{d.platform}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-[#D4D7DE]" dir="ltr">
                          {d.tokenPreview}
                        </td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              d.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                                : 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                            }`}
                          >
                            {d.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {d.status === 'active' && (
                            <button
                              type="button"
                              onClick={() => void handleRevokeSubscriber('fcm', d.id)}
                              className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[11px] font-bold cursor-pointer"
                            >
                              إلغاء التوكن
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 3: DELIVERY LOGS
         ============================================================ */}
      {activeTab === 'logs' && (
        <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Filter className="w-4 h-4 text-[#C9A24B]" />
            <select
              value={logChannelFilter}
              onChange={(e) => setLogChannelFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8]"
            >
              <option value="">كل القنوات</option>
              <option value="in_app">In-App</option>
              <option value="web_push">Web Push</option>
              <option value="mobile_push">Mobile FCM</option>
            </select>
            <select
              value={logStatusFilter}
              onChange={(e) => setLogStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl bg-[#111115] border border-white/12 text-xs font-bold text-[#F5F6F8]"
            >
              <option value="">كل الحالات</option>
              <option value="sent">sent (Push Accepted)</option>
              <option value="delivered">delivered (InApp/Confirmed)</option>
              <option value="opened">opened</option>
              <option value="completed">completed</option>
              <option value="failed">failed</option>
              <option value="skipped">skipped</option>
              <option value="retry_scheduled">retry_scheduled</option>
              <option value="deduped">deduped</option>
            </select>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-xs">
              <thead className="bg-[#111115] border-b border-white/10 text-[#8A8F99]">
                <tr>
                  <th className="py-2.5 px-3 text-start">الوقت</th>
                  <th className="py-2.5 px-3 text-start">النوع</th>
                  <th className="py-2.5 px-3 text-start">القناة / الجمهور</th>
                  <th className="py-2.5 px-3 text-start">الحالة</th>
                  <th className="py-2.5 px-3 text-start">التفاصيل / السبب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {logs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#8A8F99]">
                      لا توجد سجلات توصيل في هذا التصنيف.
                    </td>
                  </tr>
                ) : (
                  logs.map((l, idx) => (
                    <tr key={l.id || idx} className="hover:bg-white/[0.03]">
                      <td className="py-2.5 px-3 font-mono text-[11px] text-[#8A8F99] whitespace-nowrap">
                        {l.at ? new Date(l.at).toLocaleString('ar-EG', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-[#F5F6F8]">{l.type}</td>
                      <td className="py-2.5 px-3 font-mono text-[#D4D7DE]">
                        {l.channel || l.audience || 'dispatch'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            l.status === 'delivered' || l.status === 'completed'
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30'
                              : l.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30'
                              : 'bg-[#17171D] text-[#D4D7DE] border-white/15'
                          }`}
                        >
                          {l.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[#D4D7DE] max-w-md truncate" title={l.providerErrorMessage || l.reason || l.title || ''}>
                        {l.title
                          ? `${l.title} ${l.counts ? `(sent:${l.counts.sent ?? 0}, delivered:${l.counts.delivered ?? 0}, optedOut:${l.counts.optedOut ?? 0}, failed:${l.counts.failed ?? 0})` : ''}`
                          : [
                              l.httpStatus ? `HTTP ${l.httpStatus}` : '',
                              l.providerErrorCode || '',
                              l.providerErrorMessage || l.reason || l.uid || '—',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ============================================================
          TAB 4: SCHEDULED QUEUE
         ============================================================ */}
      {activeTab === 'queue' && (
        <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-4">
          <h3 className="text-sm font-black text-[#F5F6F8]">الإشعارات المجدولة وإعادة المحاولات ({queue.length})</h3>
          {queue.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#111115] border border-white/10 text-center text-xs text-[#8A8F99]">
              قائمة الانتظار فارغة حاليًا.
            </div>
          ) : (
            <div className="space-y-2">
              {queue.map((q) => (
                <div
                  key={q.id}
                  className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-black text-[#F5F6F8] truncate">{q.title || q.type}</div>
                    <div className="text-[11px] font-mono text-[#8A8F99]">
                      {q.kind} · {q.type} · تشغيل في: {new Date(q.runAt).toLocaleString('ar-EG')} · تكرار: {q.repeat || 'none'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleCancelQueued(q.id)}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 font-bold cursor-pointer shrink-0"
                  >
                    إلغاء
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
