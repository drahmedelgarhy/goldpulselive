import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Newspaper,
  Send,
  CheckCircle2,
  AlertTriangle,
  Smartphone,
  Globe,
  Users,
  RefreshCw,
  Search,
  ExternalLink,
  Clock,
  ShieldCheck,
  Bell,
  X,
  Image as ImageIcon,
  History,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { notificationHubApi } from '../../../services/signalsService';

export interface ArticleNotificationSenderPanelProps {
  onSuccessToast: (msg: string) => void;
  onRefreshParent?: () => void;
}

type AudienceMode = 'both' | 'app_only' | 'web_only';

interface AdminArticleItem {
  id: string;
  slug: string;
  title: string;
  titleEn?: string;
  shortDescription: string;
  featuredImage?: string;
  category?: string;
  kind?: string;
  link: string;
  url: string;
  publishedAt: string | null;
  notificationStatus: {
    alreadyNotified: boolean;
    notifiedAt: string | null;
    notifiedUserCount: number;
    lastCampaignId: string | null;
    historyCount: number;
  };
}

interface ArticleEstimate {
  articleId: string;
  slug: string;
  link: string;
  audienceMode: AudienceMode;
  expectedRecipients: number;
  eligibleAndroidDevices: number;
  eligibleWebPushSubscribers: number;
  eligibleInAppUsers: number;
  alreadyNotifiedTotal: number;
  alreadyNotifiedSkipped: number;
  optedOutSkipped: number;
  noPushSubscriptionSkipped: number;
  fcmConfigured: boolean;
  vapidConfigured: boolean;
  activeFcmDevicesTotal: number;
  activeWebPushTotal: number;
}

interface ArticleHistoryRow {
  id: string;
  campaignId: string;
  articleId: string;
  slug: string;
  articleTitle: string;
  notificationTitle: string;
  notificationBody: string;
  link: string;
  audienceMode: AudienceMode;
  source: string;
  actor: string;
  sentAt: string;
  status: string;
  targeted: number;
  succeeded: number;
  androidSucceeded: number;
  webPushSucceeded: number;
  inAppDelivered: number;
  failed: number;
  invalidTokensCleaned: number;
  opened: number;
}

const AUDIENCE_CARDS: Array<{
  mode: AudienceMode;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  {
    mode: 'both',
    title: 'مستخدمو التطبيق والموقع معًا',
    subtitle: 'Android (FCM) + الموقع (Web Push) + مركز الإشعارات',
    icon: <Users className="w-4 h-4 text-[#C9A24B]" />,
  },
  {
    mode: 'app_only',
    title: 'جميع المشتركين في إشعارات التطبيق',
    subtitle: 'أجهزة Android المسجلة عبر FCM فقط',
    icon: <Smartphone className="w-4 h-4 text-[#C9A24B]" />,
  },
  {
    mode: 'web_only',
    title: 'جميع المشتركين في إشعارات الموقع',
    subtitle: 'متصفحات الويب المشتركة عبر Web Push فقط',
    icon: <Globe className="w-4 h-4 text-[#C9A24B]" />,
  },
];

function formatDateAr(iso?: string | null): string {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('ar-EG', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function audienceLabelAr(mode: AudienceMode): string {
  if (mode === 'app_only') return 'التطبيق فقط (Android FCM)';
  if (mode === 'web_only') return 'الموقع فقط (Web Push)';
  return 'التطبيق والموقع معًا';
}

function statusBadgeAr(status: string): { label: string; cls: string } {
  const s = String(status || '').toLowerCase();
  if (s === 'sent') return { label: 'مُرسل بنجاح', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35' };
  if (s === 'partial') return { label: 'مُرسل (جزئي)', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' };
  if (s === 'failed') return { label: 'فشل', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/35' };
  if (s === 'norecipients') return { label: 'لا يوجد مستلمون جدد', cls: 'bg-white/10 text-[#B0B5BF] border-white/15' };
  return { label: status || 'مكتمل', cls: 'bg-[#C9A24B]/15 text-[#DFBE6F] border-[#C9A24B]/35' };
}

export const ArticleNotificationSenderPanel: React.FC<ArticleNotificationSenderPanelProps> = ({
  onSuccessToast,
  onRefreshParent,
}) => {
  const [articles, setArticles] = useState<AdminArticleItem[]>([]);
  const [history, setHistory] = useState<ArticleHistoryRow[]>([]);
  const [autoEnabled, setAutoEnabled] = useState<boolean>(true);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isTogglingAuto, setIsTogglingAuto] = useState<boolean>(false);

  // Selection & Composer State
  const [articleSearch, setArticleSearch] = useState<string>('');
  const [selectedArticleId, setSelectedArticleId] = useState<string>('');
  const [notifTitle, setNotifTitle] = useState<string>('');
  const [notifBody, setNotifBody] = useState<string>('');
  const [audienceMode, setAudienceMode] = useState<AudienceMode>('both');

  // Live Estimate State
  const [estimate, setEstimate] = useState<ArticleEstimate | null>(null);
  const [isEstimating, setIsEstimating] = useState<boolean>(false);

  // Confirmation & Send Result State
  const [isConfirmOpen, setIsConfirmOpen] = useState<boolean>(false);
  const [isSending, setIsSending] = useState<boolean>(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [lastSendResult, setLastSendResult] = useState<any | null>(null);

  const loadArticlesAndHistory = useCallback(async () => {
    setIsLoading(true);
    try {
      const [artRes, histRes] = await Promise.all([
        notificationHubApi.adminArticles(),
        notificationHubApi.articlePushHistory(),
      ]);
      if (artRes?.success) {
        const list: AdminArticleItem[] = artRes.articles || [];
        setArticles(list);
        setAutoEnabled(artRes.autoArticleNotificationsEnabled !== false);
        setSelectedArticleId((prev) => {
          if (prev && list.some((a) => a.id === prev)) return prev;
          return list[0]?.id || '';
        });
      }
      if (histRes?.success) {
        setHistory(histRes.history || []);
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadArticlesAndHistory();
  }, [loadArticlesAndHistory]);

  const selectedArticle = useMemo(
    () => articles.find((a) => a.id === selectedArticleId) || null,
    [articles, selectedArticleId]
  );

  // Auto-populate notification title & body whenever user picks a different article
  useEffect(() => {
    if (!selectedArticle) return;
    setNotifTitle(`أخبار الذهب | ${selectedArticle.title}`.slice(0, 120));
    setNotifBody(
      (
        selectedArticle.shortDescription ||
        'اقرأ التفاصيل الكاملة والتحليل الفوري الآن على منصة نبض الذهب مباشر.'
      ).slice(0, 220)
    );
    setSendError(null);
  }, [selectedArticle?.id]);

  // Fetch live expected recipient count whenever article or audience changes
  useEffect(() => {
    if (!selectedArticle) {
      setEstimate(null);
      return;
    }
    let cancelled = false;
    setIsEstimating(true);
    void notificationHubApi
      .estimateArticlePush(selectedArticle.id, audienceMode)
      .then((res) => {
        if (!cancelled && res?.success && res.estimate) {
          setEstimate(res.estimate);
        }
      })
      .finally(() => {
        if (!cancelled) setIsEstimating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedArticle?.id, audienceMode, lastSendResult?.sentAt]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    if (!q) return articles;
    return articles.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.slug.toLowerCase().includes(q) ||
        (a.shortDescription || '').toLowerCase().includes(q)
    );
  }, [articles, articleSearch]);

  const handleToggleAutoPublish = async () => {
    setIsTogglingAuto(true);
    try {
      const nextVal = !autoEnabled;
      const res = await notificationHubApi.setAutoArticleNotifications(nextVal);
      if (res?.success) {
        setAutoEnabled(Boolean(res.autoArticleNotificationsEnabled));
        onSuccessToast(
          nextVal
            ? 'تم تفعيل الإرسال التلقائي لإشعارات المقالات الجديدة (ARTICLE_PUBLISHED).'
            : 'تم إيقاف الإرسال التلقائي للمقالات الجديدة مؤقتًا (يمكنك الإرسال يدويًا في أي وقت).'
        );
        onRefreshParent?.();
      }
    } finally {
      setIsTogglingAuto(false);
    }
  };

  const handleConfirmSendNow = async () => {
    if (!selectedArticle) return;
    if (!notifTitle.trim() || !notifBody.trim()) {
      setSendError('يرجى كتابة عنوان الإشعار ونصه قبل الإرسال.');
      setIsConfirmOpen(false);
      return;
    }
    setIsSending(true);
    setSendError(null);
    try {
      const res = await notificationHubApi.sendArticlePush({
        articleId: selectedArticle.id,
        slug: selectedArticle.slug,
        title: notifTitle.trim(),
        body: notifBody.trim(),
        audienceMode,
        confirmed: true,
      });
      setIsConfirmOpen(false);
      if (!res?.success) {
        setSendError(res?.message || res?.error || 'تعذر إرسال إشعار المقال.');
        return;
      }
      setLastSendResult(res);
      if (res.alreadyFullyNotified || res.skipped) {
        onSuccessToast(
          'تم التحقق من السجل: جميع المستخدمين المؤهلين استلموا إشعار هذا المقال مسبقًا (منع التكرار مفعّل).'
        );
      } else {
        onSuccessToast(
          `تم إرسال إشعار المقال بنجاح إلى ${res.summary?.succeeded ?? 0} مشترك Push (${res.summary?.inAppDelivered ?? 0} مركز إشعارات).`
        );
      }
      await loadArticlesAndHistory();
      onRefreshParent?.();
    } catch (e: any) {
      setIsConfirmOpen(false);
      setSendError(e?.message || 'حدث خطأ غير متوقع أثناء إرسال الإشعار.');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-6" data-testid="article-notification-sender-panel">
      {/* Top Banner: Automatic ARTICLE_PUBLISHED Control */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-[#C9A24B]/35 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-black text-[#DFBE6F]">
            <Bell className="w-4 h-4" />
            <span>إرسال إشعار بمقال جديد — الإرسال اليدوي + التلقائي</span>
          </div>
          <p className="text-xs text-[#B0B5BF] leading-relaxed max-w-3xl">
            اختر أي مقال منشور، عدّل عنوان ونص الإشعار، راجع المعاينة وعدد المستلمين المتوقع، ثم أرسل فورًا عبر تطبيق Android (FCM) والموقع (Web Push) ومركز إشعارات المستخدم مع حماية كاملة ضد التكرار.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            data-testid="toggle-auto-article-notifications-btn"
            disabled={isTogglingAuto}
            onClick={() => void handleToggleAutoPublish()}
            className={`px-4 py-2.5 rounded-2xl border text-xs font-black inline-flex items-center gap-2 transition cursor-pointer ${
              autoEnabled
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
            }`}
          >
            {autoEnabled ? <ToggleRight className="w-4 h-4" /> : <ToggleLeft className="w-4 h-4" />}
            <span>
              {autoEnabled
                ? 'الإرسال التلقائي للمقالات الجديدة: مفعّل'
                : 'الإرسال التلقائي للمقالات الجديدة: متوقف'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void loadArticlesAndHistory()}
            className="px-3.5 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/12 text-xs font-bold text-[#D4D7DE] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>تحديث القائمة</span>
          </button>
        </div>
      </div>

      {/* Main 2-Column Composer + Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Right Column (7 cols): Article Selection, Text Editor, Audience */}
        <div className="xl:col-span-7 rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-5">
          {/* Step 1: Select Published Article */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-black text-[#F5F6F8] flex items-center gap-2">
                <Newspaper className="w-4 h-4 text-[#C9A24B]" />
                <span>1. اختر مقالًا منشورًا من قائمة المقالات ({articles.length})</span>
              </label>
              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-[#8A8F99] absolute start-3 top-2.5" />
                <input
                  type="text"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder="ابحث بعنوان المقال أو الرابط..."
                  className="w-full ps-8 pe-3 py-1.5 rounded-xl bg-[#111115] border border-white/12 text-[11px] text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
                />
              </div>
            </div>

            <select
              data-testid="article-push-select"
              value={selectedArticleId}
              onChange={(e) => setSelectedArticleId(e.target.value)}
              className="w-full px-3.5 py-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
            >
              {filteredArticles.length === 0 && <option value="">لا توجد مقالات منشورة مطابقة</option>}
              {filteredArticles.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.notificationStatus.alreadyNotified
                    ? `[مُرسل مسبقًا لـ ${art.notificationStatus.notifiedUserCount}] `
                    : '[جديد - لم يُرسل] '}
                  {art.title}
                </option>
              ))}
            </select>

            {selectedArticle && (
              <div className="rounded-2xl bg-[#111115] border border-white/10 p-3.5 flex flex-col sm:flex-row items-start gap-3">
                {selectedArticle.featuredImage ? (
                  <img
                    src={selectedArticle.featuredImage}
                    alt={selectedArticle.title}
                    className="w-full sm:w-24 h-20 object-cover rounded-xl border border-white/10 shrink-0"
                  />
                ) : (
                  <div className="w-24 h-20 rounded-xl bg-[#050506] border border-white/10 flex items-center justify-center shrink-0">
                    <ImageIcon className="w-6 h-6 text-[#8A8F99]" />
                  </div>
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                        selectedArticle.notificationStatus.alreadyNotified
                          ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                          : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                      }`}
                    >
                      {selectedArticle.notificationStatus.alreadyNotified
                        ? `سبق إرساله لـ ${selectedArticle.notificationStatus.notifiedUserCount} مستخدم`
                        : 'لم يُرسل إشعاره بعد'}
                    </span>
                    <span className="text-[10px] text-[#8A8F99]">
                      تاريخ النشر: {formatDateAr(selectedArticle.publishedAt)}
                    </span>
                  </div>
                  <div className="text-xs font-black text-[#F5F6F8] line-clamp-2">{selectedArticle.title}</div>
                  <a
                    href={selectedArticle.link}
                    target="_blank"
                    rel="noreferrer"
                    dir="ltr"
                    className="inline-flex items-center gap-1 text-[11px] font-mono text-[#DFBE6F] hover:underline break-all"
                  >
                    <span>{selectedArticle.url}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Edit Notification Title & Body */}
          <div className="space-y-3">
            <div className="text-xs font-black text-[#F5F6F8]">2. تعديل عنوان الإشعار ونصه قبل الإرسال</div>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#B0B5BF]">
                <label htmlFor="article-notif-title">عنوان الإشعار</label>
                <span className="font-mono text-[#8A8F99]">{notifTitle.length} / 140</span>
              </div>
              <input
                id="article-notif-title"
                data-testid="article-push-title-input"
                type="text"
                maxLength={140}
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="مثال: أخبار الذهب | اختبار أمريكي حاسم اليوم"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#B0B5BF]">
                <label htmlFor="article-notif-body">نص الإشعار</label>
                <span className="font-mono text-[#8A8F99]">{notifBody.length} / 240</span>
              </div>
              <textarea
                id="article-notif-body"
                data-testid="article-push-body-input"
                rows={3}
                maxLength={240}
                value={notifBody}
                onChange={(e) => setNotifBody(e.target.value)}
                placeholder="اكتب ملخصًا مشوّقًا وواضحًا يشجّع القارئ على فتح المقال..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-xs font-medium text-[#F5F6F8] leading-relaxed focus:border-[#C9A24B] focus:outline-none"
              />
            </div>
          </div>

          {/* Step 3: Audience Selection */}
          <div className="space-y-2.5">
            <div className="text-xs font-black text-[#F5F6F8]">3. اختيار الجمهور المستهدف</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {AUDIENCE_CARDS.map((card) => {
                const selected = audienceMode === card.mode;
                return (
                  <button
                    key={card.mode}
                    type="button"
                    data-testid={`article-audience-${card.mode}`}
                    onClick={() => setAudienceMode(card.mode)}
                    className={`p-3.5 rounded-2xl border text-start transition cursor-pointer space-y-1 ${
                      selected
                        ? 'bg-[#C9A24B]/15 border-[#C9A24B] text-[#F5F6F8] shadow-md'
                        : 'bg-[#111115] border-white/10 text-[#D4D7DE] hover:border-[#C9A24B]/45'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      {card.icon}
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          selected ? 'border-[#C9A24B] bg-[#C9A24B]' : 'border-white/30'
                        }`}
                      >
                        {selected && <span className="w-1.5 h-1.5 rounded-full bg-[#050506]" />}
                      </span>
                    </div>
                    <div className="text-xs font-black leading-snug">{card.title}</div>
                    <div className="text-[10.5px] text-[#8A8F99] leading-relaxed">{card.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {sendError && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{sendError}</span>
            </div>
          )}

          {/* Action Bar */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[11px] text-[#8A8F99] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>يتم منع إرسال الإشعار المكرر لنفس المقال ولنفس المستخدم تلقائيًا.</span>
            </div>

            <button
              type="button"
              data-testid="article-push-open-confirm-btn"
              disabled={!selectedArticle || !notifTitle.trim() || !notifBody.trim() || isSending}
              onClick={() => setIsConfirmOpen(true)}
              className="px-6 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs inline-flex items-center gap-2 shadow-lg transition cursor-pointer disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>إرسال الآن</span>
            </button>
          </div>
        </div>

        {/* Left Column (5 cols): Arabic Preview + Live Expected Recipients + Last Result */}
        <div className="xl:col-span-5 space-y-5">
          {/* Arabic Live Preview */}
          <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-4">
            <div className="text-xs font-black text-[#F5F6F8] flex items-center justify-between">
              <span>معاينة الإشعار بالعربية (قبل الإرسال)</span>
              <span className="text-[10px] font-bold text-[#DFBE6F] px-2 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/30">
                Android & Web Push
              </span>
            </div>

            {/* Realistic Mobile Notification Preview */}
            <div className="rounded-2xl bg-[#14151B] border border-white/12 p-4 shadow-xl space-y-2.5">
              <div className="flex items-center justify-between text-[10px] text-[#8A8F99]">
                <div className="flex items-center gap-1.5 font-bold text-[#DFBE6F]">
                  <img
                    src="/icon-192.png"
                    alt="GoldPulse Live"
                    className="w-4 h-4 rounded-sm"
                  />
                  <span>GoldPulse Live • أسعار الذهب</span>
                </div>
                <span>الآن</span>
              </div>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="text-xs font-black text-[#F5F6F8] leading-snug">
                    {notifTitle || 'عنوان الإشعار سيظهر هنا...'}
                  </div>
                  <div className="text-[11px] text-[#B0B5BF] leading-relaxed line-clamp-3">
                    {notifBody || 'نص الإشعار سيظهر هنا...'}
                  </div>
                </div>
                {selectedArticle?.featuredImage && (
                  <img
                    src={selectedArticle.featuredImage}
                    alt=""
                    className="w-12 h-12 rounded-xl object-cover border border-white/10 shrink-0"
                  />
                )}
              </div>
              {selectedArticle && (
                <div dir="ltr" className="text-[10px] font-mono text-[#8A8F99] truncate pt-1 border-t border-white/5">
                  {selectedArticle.url}
                </div>
              )}
            </div>
          </div>

          {/* Expected Recipients Live Breakdown */}
          <div
            data-testid="article-push-estimate-card"
            className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8]">عدد المستلمين المتوقع قبل الإرسال</span>
              {isEstimating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#C9A24B]" />}
            </div>

            <div className="rounded-2xl bg-[#111115] border border-[#C9A24B]/35 p-4 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold text-[#B0B5BF]">المستلمون الجدد المؤهلون الآن</div>
                <div className="text-[10px] text-[#8A8F99]">{audienceLabelAr(audienceMode)}</div>
              </div>
              <div
                data-testid="article-expected-recipients-count"
                className="text-3xl font-black font-mono text-[#DFBE6F]"
              >
                {estimate?.expectedRecipients ?? 0}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-[11px]">
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[#8A8F99] font-bold">تطبيق Android (FCM)</div>
                <div className="text-base font-black font-mono text-[#F5F6F8]">
                  {estimate?.eligibleAndroidDevices ?? 0}
                  <span className="text-[10px] font-normal text-[#8A8F99] ms-1">
                    / {estimate?.activeFcmDevicesTotal ?? 0} نشط
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[#8A8F99] font-bold">الموقع (Web Push)</div>
                <div className="text-base font-black font-mono text-[#F5F6F8]">
                  {estimate?.eligibleWebPushSubscribers ?? 0}
                  <span className="text-[10px] font-normal text-[#8A8F99] ms-1">
                    / {estimate?.activeWebPushTotal ?? 0} نشط
                  </span>
                </div>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[#8A8F99] font-bold">استلموا المقال مسبقًا (محميون من التكرار)</div>
                <div className="text-base font-black font-mono text-amber-300">
                  {estimate?.alreadyNotifiedSkipped ?? 0}
                </div>
              </div>
              <div className="rounded-xl bg-[#111115] border border-white/10 p-3">
                <div className="text-[#8A8F99] font-bold">أوقفوا إشعارات المقالات (خصوصية)</div>
                <div className="text-base font-black font-mono text-[#B0B5BF]">
                  {estimate?.optedOutSkipped ?? 0}
                </div>
              </div>
            </div>

            {estimate && estimate.expectedRecipients === 0 && estimate.alreadyNotifiedSkipped > 0 && (
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 leading-relaxed">
                هذا المقال تم إرساله بالفعل لجميع المشتركين المؤهلين حاليًا ({estimate.alreadyNotifiedSkipped} مستخدم/جهاز). لن يتم إرسال إشعارات مكررة لنفس المستخدمين.
              </div>
            )}
          </div>

          {/* Post-Send Result Card */}
          {lastSendResult && (
            <div
              data-testid="article-push-result-card"
              className="rounded-3xl bg-emerald-500/10 border border-emerald-500/40 p-5 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-black text-emerald-300">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>نتيجة الإرسال الفعلية</span>
                </div>
                <span className="text-[10px] font-mono text-emerald-200">
                  {formatDateAr(lastSendResult.sentAt)}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">المستهدفون</div>
                  <div className="text-base font-black font-mono text-[#F5F6F8]">
                    {lastSendResult.summary?.targeted ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">نجاح Push</div>
                  <div className="text-base font-black font-mono text-emerald-300">
                    {lastSendResult.summary?.succeeded ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">الإخفاقات</div>
                  <div className="text-base font-black font-mono text-rose-300">
                    {lastSendResult.summary?.failed ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">Android FCM</div>
                  <div className="text-sm font-black font-mono text-[#F5F6F8]">
                    {lastSendResult.summary?.androidSucceeded ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">Web Push</div>
                  <div className="text-sm font-black font-mono text-[#F5F6F8]">
                    {lastSendResult.summary?.webPushSucceeded ?? 0}
                  </div>
                </div>
                <div className="rounded-xl bg-[#050506]/70 p-2.5 border border-white/10">
                  <div className="text-[#8A8F99]">Tokens منظّفة</div>
                  <div className="text-sm font-black font-mono text-amber-300">
                    {lastSendResult.summary?.invalidTokensCleaned ?? 0}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Article Notifications Delivery History Table */}
      <div className="rounded-3xl bg-[#0B0B0E] border border-white/12 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
            <History className="w-4 h-4 text-[#C9A24B]" />
            <span>سجل إشعارات المقالات المرسلة ({history.length})</span>
          </div>
          <span className="text-[11px] text-[#8A8F99]">
            يعرض جميع إشعارات المقالات (التلقائية واليدوية) وحالة التنفيذ الفعلية
          </span>
        </div>

        {history.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#8A8F99] rounded-2xl bg-[#111115] border border-white/10">
            لا توجد إشعارات مقالات مسجّلة حتى الآن.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-[#8A8F99]">
                  <th className="py-2.5 px-3 text-start">المقال / الإشعار</th>
                  <th className="py-2.5 px-3 text-start">الطريقة</th>
                  <th className="py-2.5 px-3 text-start">الجمهور</th>
                  <th className="py-2.5 px-3 text-start">المستهدفون</th>
                  <th className="py-2.5 px-3 text-start">النجاح (Android / Web / Inbox)</th>
                  <th className="py-2.5 px-3 text-start">فشل / تنظيف</th>
                  <th className="py-2.5 px-3 text-start">الحالة</th>
                  <th className="py-2.5 px-3 text-start">وقت الإرسال</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {history.map((row) => {
                  const badge = statusBadgeAr(row.status);
                  const isManual = row.source.includes('manual');
                  return (
                    <tr key={row.id} className="hover:bg-white/[0.02]">
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-black text-[#F5F6F8] line-clamp-1">{row.notificationTitle}</div>
                        <a
                          href={row.link}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10.5px] text-[#DFBE6F] hover:underline inline-flex items-center gap-1 mt-0.5"
                        >
                          <span className="line-clamp-1">{row.articleTitle}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isManual
                              ? 'bg-[#C9A24B]/15 border-[#C9A24B]/35 text-[#DFBE6F]'
                              : 'bg-sky-500/15 border-sky-500/35 text-sky-300'
                          }`}
                        >
                          {isManual ? 'يدوي من الإدارة' : 'تلقائي عند النشر'}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[11px] text-[#D4D7DE]">
                        {audienceLabelAr(row.audienceMode)}
                      </td>
                      <td className="py-3 px-3 font-mono font-bold text-[#F5F6F8]">{row.targeted}</td>
                      <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span className="text-emerald-300 font-black">{row.succeeded}</span>
                        <span className="text-[#8A8F99] ms-1">
                          (📱{row.androidSucceeded} · 🌐{row.webPushSucceeded} · 🔔{row.inAppDelivered})
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] whitespace-nowrap">
                        <span className={row.failed > 0 ? 'text-rose-300 font-bold' : 'text-[#8A8F99]'}>
                          {row.failed}
                        </span>
                        <span className="text-[#8A8F99]"> / 🧹{row.invalidTokensCleaned}</span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${badge.cls}`}>
                          {badge.label}
                        </span>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-[11px] text-[#B0B5BF]">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#8A8F99]" />
                          {formatDateAr(row.sentAt)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal Before Real Send */}
      {isConfirmOpen && selectedArticle && (
        <div
          onClick={() => !isSending && setIsConfirmOpen(false)}
          className="fixed inset-0 z-[90] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            dir="rtl"
            onClick={(e) => e.stopPropagation()}
            data-testid="article-push-confirm-modal"
            className="w-full max-w-lg rounded-3xl bg-[#0B0B0E] border border-[#C9A24B]/50 p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
                <AlertTriangle className="w-5 h-5 text-[#C9A24B]" />
                <span>تأكيد إرسال إشعار المقال الآن</span>
              </div>
              <button
                type="button"
                disabled={isSending}
                onClick={() => setIsConfirmOpen(false)}
                className="p-1.5 rounded-xl bg-[#111115] text-[#8A8F99] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2 text-xs">
              <div>
                <span className="text-[#8A8F99]">عنوان الإشعار: </span>
                <strong className="text-[#F5F6F8]">{notifTitle}</strong>
              </div>
              <div>
                <span className="text-[#8A8F99]">نص الإشعار: </span>
                <span className="text-[#D4D7DE]">{notifBody}</span>
              </div>
              <div>
                <span className="text-[#8A8F99]">الرابط المستهدف: </span>
                <span dir="ltr" className="font-mono text-[#DFBE6F]">{selectedArticle.url}</span>
              </div>
              <div>
                <span className="text-[#8A8F99]">الجمهور: </span>
                <strong className="text-[#F5F6F8]">{audienceLabelAr(audienceMode)}</strong>
              </div>
              <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                <span className="text-[#B0B5BF] font-bold">عدد المستلمين الجدد المتوقع:</span>
                <span className="text-lg font-black font-mono text-[#DFBE6F]">
                  {estimate?.expectedRecipients ?? 0}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isSending}
                onClick={() => setIsConfirmOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE] cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                data-testid="article-push-confirm-submit-btn"
                disabled={isSending}
                onClick={() => void handleConfirmSendNow()}
                className="px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSending ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>جاري الإرسال الفعلي...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>تأكيد وإرسال الآن</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
