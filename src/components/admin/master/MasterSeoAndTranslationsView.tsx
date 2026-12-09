import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  Globe,
  KeyRound,
  Languages,
  Lock,
  Plus,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { MASTER_UI, SUPPORTED_LANGUAGES_14, masterApiFetch } from './masterApiClient';

interface MasterSeoAndTranslationsViewProps {
  initialTab?: 'reports' | 'intelligence' | 'seo' | 'translations';
  onSuccessToast?: (msg: string) => void;
}

const emptySeoForm = () => ({
  id: '',
  routePath: '/',
  locale: 'ar',
  title: 'GoldPulse Live | أسعار الذهب اليوم في مصر والدول العربية لحظة بلحظة',
  metaDescription:
    'تابع أسعار الذهب اليوم عيار 24 و21 و18 لحظة بلحظة في مصر والسعودية والإمارات مع تحليلات الفضة والعملات.',
  canonicalUrl: 'https://goldpulselive.com/',
  robots: 'index, follow',
  ogTitle: '',
  ogDescription: '',
  ogImage: '/og-goldpulselive.png',
  twitterTitle: '',
  twitterDescription: '',
  schemaType: 'WebPage',
  structuredDataJson: '',
  keywordsText: 'سعر الذهب اليوم, عيار 21, GoldPulse Live',
});

export const MasterSeoAndTranslationsView: React.FC<MasterSeoAndTranslationsViewProps> = ({
  initialTab = 'reports',
  onSuccessToast,
}) => {
  const resolveDefaultTab = (t?: 'reports' | 'intelligence' | 'seo' | 'translations'): 'reports' | 'intelligence' | 'seo' | 'translations' =>
    t === 'translations' ? 'translations' : t === 'intelligence' ? 'intelligence' : t === 'seo' ? 'seo' : 'reports';

  const [activeTab, setActiveTab] = useState<'reports' | 'intelligence' | 'seo' | 'translations'>(() => resolveDefaultTab(initialTab));
  useEffect(() => {
    setActiveTab(resolveDefaultTab(initialTab));
  }, [initialTab]);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // =========================================================================
  // 0. GOOGLE ANALYTICS 4 + SEARCH CONSOLE REPORTS (SUPER ADMIN ONLY)
  // =========================================================================
  const [googleReport, setGoogleReport] = useState<any>(null);
  const [googleLoading, setGoogleLoading] = useState<boolean>(false);
  const [googleVerifying, setGoogleVerifying] = useState<boolean>(false);
  const [googleForbidden, setGoogleForbidden] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadGoogleReports = useCallback(async (verifyLive = false) => {
    if (verifyLive) setGoogleVerifying(true);
    else setGoogleLoading(true);
    setErrorMsg(null);
    setGoogleForbidden(false);
    try {
      const res = await masterApiFetch<any>(
        verifyLive ? '/seo/google-verify' : '/seo/google-integration',
        verifyLive ? { method: 'POST', body: {} } : undefined
      );
      setGoogleReport(res);
      if (verifyLive) {
        onSuccessToast?.(`تم فحص ربط Google (${res?.gsc?.status || 'checked'}) بنجاح`);
      }
    } catch (err: any) {
      const msg = String(err?.message || '');
      if (msg.includes('403') || msg.includes('Super Admin') || msg.includes('صلاحية')) {
        setGoogleForbidden(true);
      } else {
        setErrorMsg(msg || 'تعذر تحميل حالة ربط Google Search Console و GA4.');
      }
    } finally {
      setGoogleLoading(false);
      setGoogleVerifying(false);
    }
  }, [onSuccessToast]);

  const handleCopyText = (value: string, id: string) => {
    if (!value) return;
    navigator.clipboard?.writeText(value);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  // =========================================================================
  // 1. SEO MANAGEMENT STATE
  // =========================================================================
  const [seoStore, setSeoStore] = useState<any>(null);
  const [seoForm, setSeoForm] = useState<any>(emptySeoForm());
  const [seoSaving, setSeoSaving] = useState<boolean>(false);

  // =========================================================================
  // 2. TRANSLATION MANAGEMENT (14 LANGUAGES) STATE
  // =========================================================================
  const [entries, setEntries] = useState<any[]>([]);
  const [selectedLang, setSelectedLang] = useState<string>('en');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [editingTexts, setEditingTexts] = useState<Record<string, string>>({});
  const [newKeyOpen, setNewKeyOpen] = useState<boolean>(false);
  const [newKeyForm, setNewKeyForm] = useState({
    key: '',
    namespace: 'common',
    sourceAr: '',
    sourceEn: '',
  });
  const [transBusy, setTransBusy] = useState<boolean>(false);

  const loadSeo = useCallback(async () => {
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ seo: any }>('/seo');
      setSeoStore(res.seo);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل إعدادات SEO.');
    }
  }, []);

  const loadTranslations = useCallback(async () => {
    setTransBusy(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (selectedLang) params.set('language', selectedLang);
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (searchQuery.trim()) params.set('search', searchQuery.trim());
      const res = await masterApiFetch<{ entries: any[] }>(
        `/translations?${params.toString()}`
      );
      setEntries(res.entries || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل مفاتيح الترجمة.');
    } finally {
      setTransBusy(false);
    }
  }, [selectedLang, statusFilter, searchQuery]);

  // =========================================================================
  // 0.5 SEO INTELLIGENCE & COMPLIANCE AUDITOR (SERVER-BACKED)
  // =========================================================================
  const [intelligenceReport, setIntelligenceReport] = useState<any>(null);
  const [intelLoading, setIntelLoading] = useState<boolean>(false);
  const [intelFilter, setIntelFilter] = useState<'all' | 'issues' | 'pass' | 'not_configured'>('all');
  const [submittingSitemap, setSubmittingSitemap] = useState<boolean>(false);
  const [sitemapSubmitResult, setSitemapSubmitResult] = useState<{ ok: boolean; message: string } | null>(null);

  const loadSeoIntelligence = useCallback(async () => {
    setIntelLoading(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<{ success: boolean; report: any }>('/seo/intelligence');
      setIntelligenceReport(res?.report || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تشغيل فحص ذكاء السيو والامتثال.');
    } finally {
      setIntelLoading(false);
    }
  }, []);

  const handleSubmitSitemapToGsc = async () => {
    setSubmittingSitemap(true);
    setSitemapSubmitResult(null);
    try {
      const res = await masterApiFetch<{ success: boolean; result: { ok: boolean; message: string } }>(
        '/seo/submit-sitemap',
        { method: 'POST', body: { sitemapUrl: 'https://goldpulselive.com/sitemap.xml' } }
      );
      if (res?.result) {
        setSitemapSubmitResult(res.result);
        onSuccessToast?.(res.result.message);
      }
    } catch (err: any) {
      setSitemapSubmitResult({
        ok: false,
        message: err?.message || 'تعذر تقديم الخريطة عبر Search Console API.',
      });
    } finally {
      setSubmittingSitemap(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') void loadGoogleReports(false);
    if (activeTab === 'intelligence') void loadSeoIntelligence();
    if (activeTab === 'seo') void loadSeo();
    if (activeTab === 'translations') void loadTranslations();
  }, [activeTab, loadGoogleReports, loadSeoIntelligence, loadSeo, loadTranslations]);

  // SEO Actions
  const handleSaveSeo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSeoSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...seoForm,
        id: seoForm.id || undefined,
        keywords: String(seoForm.keywordsText || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      await masterApiFetch('/seo', {
        method: 'POST',
        body: payload,
      });
      onSuccessToast?.('تم حفظ إعدادات السيو للمسار بنجاح');
      setSeoForm(emptySeoForm());
      await loadSeo();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ إعدادات السيو.');
    } finally {
      setSeoSaving(false);
    }
  };

  const handleDeleteSeo = async (id: string) => {
    try {
      await masterApiFetch(`/seo/${id}`, { method: 'DELETE' });
      onSuccessToast?.('تم حذف تخصيص SEO');
      await loadSeo();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حذف تخصيص السيو.');
    }
  };

  // Translation completeness across all 14 languages (honest calculation)
  const languageStats = useMemo(() => {
    const totalKeys = entries.length;
    return SUPPORTED_LANGUAGES_14.map((lang) => {
      if (lang.code === 'ar') {
        const filled = entries.filter((e) => Boolean(e.sourceAr?.trim())).length;
        const pct = totalKeys > 0 ? Math.round((filled / totalKeys) * 100) : 0;
        return { ...lang, pct, ready: filled, total: totalKeys };
      }
      const ready = entries.filter((e) => {
        const st = e.translations?.[lang.code]?.status;
        return (
          Boolean(e.translations?.[lang.code]?.text?.trim()) &&
          (st === 'reviewed' || st === 'approved' || st === 'published')
        );
      }).length;
      const pct = totalKeys > 0 ? Math.round((ready / totalKeys) * 100) : 0;
      return { ...lang, pct, ready, total: totalKeys };
    });
  }, [entries]);

  const handleUpdateTranslation = async (
    key: string,
    status: 'machine_draft' | 'reviewed' | 'approved' | 'published'
  ) => {
    const entry = entries.find((e) => e.key === key);
    const currentText =
      editingTexts[key] !== undefined
        ? editingTexts[key]
        : entry?.translations?.[selectedLang]?.text || '';
    if ((status === 'approved' || status === 'published') && !currentText.trim()) {
      setErrorMsg('لا يمكن اعتماد أو نشر ترجمة فارغة.');
      return;
    }
    try {
      await masterApiFetch(`/translations/${encodeURIComponent(key)}/status`, {
        method: 'PATCH',
        body: {
          lang: selectedLang,
          status,
          text: currentText,
        },
      });
      onSuccessToast?.(`تم تحديث (${key}) -> [${selectedLang}] إلى ${status}`);
      await loadTranslations();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث الترجمة.');
    }
  };

  const handleCreateTranslationKey = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await masterApiFetch('/translations', {
        method: 'POST',
        body: {
          ...newKeyForm,
          translations: {
            en: {
              text: newKeyForm.sourceEn,
              status: newKeyForm.sourceEn.trim() ? 'reviewed' : 'missing',
            },
          },
        },
      });
      setNewKeyOpen(false);
      setNewKeyForm({ key: '', namespace: 'common', sourceAr: '', sourceEn: '' });
      onSuccessToast?.('تمت إضافة مفتاح الترجمة الجديد');
      await loadTranslations();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إضافة مفتاح الترجمة.');
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#F5F6F8]">
            إدارة السيو المتقدمة والترجمة متعددة اللغات (14 لغة)
          </h1>
          <p className="text-xs text-[#B0B5BF] mt-0.5">
            تخصيص وسوم البحث والروابط الأساسية والبيانات المنظمة، ومراجعة الترجمات قبل النشر العام.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'reports' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>لوحة تقارير SEO وربط Google</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('intelligence')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'intelligence' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>ذكاء السيو والامتثال (SEO Intelligence)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('seo')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'seo' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>إدارة السيو (#10)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('translations')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'translations' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <Languages className="w-4 h-4" />
            <span>الترجمة — 14 لغة (#11)</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs font-bold text-[#F5F6F8] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 0: GOOGLE ANALYTICS 4 + SEARCH CONSOLE + INTERNAL SEO REPORTS      */}
      {/* ===================================================================== */}
      {activeTab === 'reports' && (
        <div className="space-y-5">
          {googleForbidden ? (
            <div className={`${MASTER_UI.card} p-5 border border-white/15 bg-[#111115] space-y-2`}>
              <div className="flex items-center gap-2 text-amber-400 font-black text-sm">
                <Lock className="w-4 h-4 shrink-0" />
                <span>وصول محصور بصلاحية Super Admin</span>
              </div>
              <p className="text-xs text-[#B0B5BF] leading-relaxed">
                يتطلب عرض تقارير Google Search Console وربط الحسابات صلاحية Super Admin حصرياً.
              </p>
            </div>
          ) : (
            <>
              {/* Action bar */}
              <div className={`${MASTER_UI.card} p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3`}>
                <div>
                  <h2 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-400" />
                    <span>حالة الربط الحقيقية مع Google (GA4 + Search Console API)</span>
                  </h2>
                  <p className="text-[11px] text-[#B0B5BF] mt-0.5">
                    يتم عرض البيانات الحقيقية من Google فقط عند اكتمال الربط والصلاحيات — لا تُعرض أي أرقام تقديرية أو وهمية.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadGoogleReports(true)}
                  disabled={googleVerifying || googleLoading}
                  className={`${MASTER_UI.btnGold} px-4 py-2 text-xs font-bold flex items-center gap-2 shrink-0 disabled:opacity-50`}
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${googleVerifying ? 'animate-spin' : ''}`} />
                  <span>{googleVerifying ? 'جاري الفحص...' : 'فحص الربط وتحديث تقارير Google'}</span>
                </button>
              </div>

              {googleLoading && !googleReport && (
                <div className={`${MASTER_UI.card} p-6 text-center text-xs text-[#B0B5BF]`}>
                  جاري قراءة حالة Google Analytics 4 و Google Search Console من الخادم...
                </div>
              )}

              {googleReport && (
                <>
                  {/* Status Cards Row: GA4 + GSC */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* GA4 Card */}
                    {(() => {
                      const ga4 = googleReport.ga4 || {};
                      const ga4Status: string = ga4.status || 'Awaiting ID';
                      const badgeCls =
                        ga4Status === 'Connected'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-300 border-amber-500/30';
                      return (
                        <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-black text-[#F5F6F8]">
                                Google Analytics 4 (Firebase Stream)
                              </div>
                              <div className="text-[11px] text-[#B0B5BF]">
                                مشروع Firebase: <span className="font-mono text-[#F5F6F8]">{ga4.firebaseProjectId || 'goldprice-55a8f'}</span>
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                              {ga4Status}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">Measurement ID النشط</div>
                              <div className="font-mono font-bold text-[#F5F6F8] mt-0.5" dir="ltr">
                                {ga4.measurementId || 'غير مضبوط'}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">مصدر المعرف (Env Source)</div>
                              <div className="font-mono text-[#F5F6F8] mt-0.5 text-[11px]" dir="ltr">
                                {ga4.measurementIdSource || 'none'}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">تتبع صفحات SPA (/admin مستثنى)</div>
                              <div className="font-bold text-[#F5F6F8] mt-0.5">
                                {ga4.measurementIdConfigured ? 'مفعّل' : 'متوقف (بانتظار ID)'}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">GA4 Reporting Data API</div>
                              <div className="font-mono font-bold text-[#F5F6F8] mt-0.5 text-[11px]" dir="ltr">
                                {ga4.dataApiStatus || 'Awaiting ID'}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10 flex items-center justify-between">
                              <span className="text-[10px] text-[#B0B5BF]">مشاهدات 24 ساعة</span>
                              <span className="font-mono font-bold text-[#F5F6F8]">
                                {ga4.pageviews24h ?? '—'}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10 flex items-center justify-between">
                              <span className="text-[10px] text-[#B0B5BF]">المستخدمون الآن</span>
                              <span className="font-mono font-bold text-[#F5F6F8]">
                                {ga4.activeUsersNow ?? '—'}
                              </span>
                            </div>
                          </div>

                          {ga4.noteAr && (
                            <p className="text-[11px] text-[#B0B5BF] bg-[#0C0C0E] border border-white/10 rounded-xl p-2.5 leading-relaxed">
                              {ga4.noteAr}
                            </p>
                          )}
                        </div>
                      );
                    })()}

                    {/* GSC Server-Side Card */}
                    {(() => {
                      const gsc = googleReport.gsc || {};
                      const gscStatus: string = gsc.status || 'Awaiting ID';
                      const badgeCls =
                        gscStatus === 'Connected'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                          : gscStatus === 'Awaiting Ownership'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                          : gscStatus === 'Awaiting Permissions'
                          ? 'bg-rose-500/15 text-rose-300 border-rose-500/30'
                          : 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30';
                      return (
                        <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <div className="text-xs font-black text-[#F5F6F8]">
                                Google Search Console API (Server-Side)
                              </div>
                              <div className="text-[11px] text-[#B0B5BF] font-mono" dir="ltr">
                                {gsc.siteUrl || 'GSC_SITE_URL غير مضبوط'}
                              </div>
                            </div>
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${badgeCls}`}>
                              {gscStatus}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 gap-2.5 text-xs">
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">وسم التحقق (Meta Tag)</div>
                              <div className="font-bold text-[#F5F6F8] mt-0.5">
                                {gsc.metaVerificationConfigured ? 'مضبوط (GOOGLE_SITE_VERIFICATION)' : 'غير مضبوط'}
                              </div>
                            </div>
                            <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[10px] text-[#B0B5BF]">مستوى الصلاحية (Permission)</div>
                              <div className="font-mono font-bold text-[#F5F6F8] mt-0.5 text-[11px]" dir="ltr">
                                {gsc.permissionLevel || '—'}
                              </div>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] text-[#B0B5BF]">بريد Service Account المطلوب منحه صلاحية القراءة</div>
                              <div className="font-mono text-[11px] text-[#F5F6F8] truncate" dir="ltr">
                                {gsc.serviceAccountEmail || 'GSC_SERVICE_ACCOUNT_JSON غير مضاف بعد'}
                              </div>
                            </div>
                            {gsc.serviceAccountEmail && (
                              <button
                                type="button"
                                onClick={() => handleCopyText(gsc.serviceAccountEmail, 'sa-email')}
                                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-[#F5F6F8] flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {copiedId === 'sa-email' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                <span>{copiedId === 'sa-email' ? 'تم النسخ' : 'نسخ'}</span>
                              </button>
                            )}
                          </div>

                          <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-[#B0B5BF]">
                              <span>التشخيص ({gsc.diagnosticCode || 'STATUS'})</span>
                              {gsc.checkedAt && <span dir="ltr">{new Date(gsc.checkedAt).toLocaleString()}</span>}
                            </div>
                            <p className="text-[11px] text-[#F5F6F8] leading-relaxed">
                              {gsc.diagnosticMessage}
                            </p>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Real Google Search Console Metrics Panel */}
                  <div className={`${MASTER_UI.card} p-5 space-y-4`}>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-black text-[#F5F6F8]">
                        مؤشرات البحث الحقيقية من Google Search Console
                      </h3>
                      <span className="text-[11px] font-mono text-[#B0B5BF]">
                        {googleReport.gsc?.status === 'Connected' ? 'LIVE GOOGLE DATA' : 'NO FAKE / MOCKED DATA'}
                      </span>
                    </div>

                    {googleReport.gsc?.status === 'Connected' && googleReport.gsc?.metrics ? (
                      <div className="space-y-5">
                        {/* 7d & 28d Summaries */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {[
                            { label: 'آخر 7 أيام (7d)', data: googleReport.gsc.metrics.summary7d },
                            { label: 'آخر 28 يوماً (28d)', data: googleReport.gsc.metrics.summary28d },
                          ].map((win) => (
                            <div key={win.label} className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                              <div className="text-xs font-bold text-[#F5F6F8]">{win.label}</div>
                              <div className="grid grid-cols-4 gap-2 text-center">
                                <div className="p-2 rounded-lg bg-[#111115]">
                                  <div className="text-[10px] text-[#B0B5BF]">النقرات</div>
                                  <div className="font-mono font-black text-sm text-[#F5F6F8]">
                                    {win.data ? win.data.clicks.toLocaleString() : '—'}
                                  </div>
                                </div>
                                <div className="p-2 rounded-lg bg-[#111115]">
                                  <div className="text-[10px] text-[#B0B5BF]">الظهور</div>
                                  <div className="font-mono font-black text-sm text-[#F5F6F8]">
                                    {win.data ? win.data.impressions.toLocaleString() : '—'}
                                  </div>
                                </div>
                                <div className="p-2 rounded-lg bg-[#111115]">
                                  <div className="text-[10px] text-[#B0B5BF]">CTR</div>
                                  <div className="font-mono font-black text-sm text-[#F5F6F8]">
                                    {win.data ? `${(win.data.ctr * 100).toFixed(2)}%` : '—'}
                                  </div>
                                </div>
                                <div className="p-2 rounded-lg bg-[#111115]">
                                  <div className="text-[10px] text-[#B0B5BF]">الترتيب</div>
                                  <div className="font-mono font-black text-sm text-[#F5F6F8]">
                                    {win.data ? win.data.position.toFixed(1) : '—'}
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Top Queries & Top Pages */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                          {[
                            { title: 'أعلى الكلمات البحثية (Top Queries)', rows: googleReport.gsc.metrics.topQueries || [] },
                            { title: 'أعلى الصفحات أداءً (Top Pages)', rows: googleReport.gsc.metrics.topPages || [] },
                          ].map((tbl) => (
                            <div key={tbl.title} className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                              <div className="text-xs font-bold text-[#F5F6F8]">{tbl.title}</div>
                              {tbl.rows.length === 0 ? (
                                <div className="text-[11px] text-[#B0B5BF] py-3">لا توجد بيانات بحث مسجلة بعد في هذه الفترة.</div>
                              ) : (
                                <div className="overflow-x-auto">
                                  <table className="w-full text-[11px]">
                                    <thead>
                                      <tr className="text-[#B0B5BF] border-b border-white/10">
                                        <th className="py-1.5 text-right">المفتاح</th>
                                        <th className="py-1.5 text-center">نقرات</th>
                                        <th className="py-1.5 text-center">ظهور</th>
                                        <th className="py-1.5 text-center">CTR</th>
                                        <th className="py-1.5 text-center">ترتيب</th>
                                      </tr>
                                    </thead>
                                    <tbody>
                                      {tbl.rows.map((r: any, idx: number) => (
                                        <tr key={idx} className="border-b border-white/5 text-[#F5F6F8]">
                                          <td className="py-1.5 font-mono truncate max-w-[180px]" dir="ltr">{r.key}</td>
                                          <td className="py-1.5 text-center font-mono">{r.clicks}</td>
                                          <td className="py-1.5 text-center font-mono">{r.impressions}</td>
                                          <td className="py-1.5 text-center font-mono">{(Number(r.ctr || 0) * 100).toFixed(1)}%</td>
                                          <td className="py-1.5 text-center font-mono">{Number(r.position || 0).toFixed(1)}</td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>

                        {/* Countries, Devices & Google Sitemaps */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                          {[
                            { title: 'الدول (Top Countries)', rows: googleReport.gsc.metrics.topCountries || [] },
                            { title: 'الأجهزة (Devices)', rows: googleReport.gsc.metrics.devices || [] },
                          ].map((tbl) => (
                            <div key={tbl.title} className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                              <div className="text-xs font-bold text-[#F5F6F8]">{tbl.title}</div>
                              {tbl.rows.length === 0 ? (
                                <div className="text-[11px] text-[#B0B5BF]">—</div>
                              ) : (
                                <div className="space-y-1.5">
                                  {tbl.rows.map((r: any, i: number) => (
                                    <div key={i} className="flex items-center justify-between text-[11px] text-[#F5F6F8] border-b border-white/5 pb-1">
                                      <span className="font-mono uppercase">{r.key}</span>
                                      <span className="font-mono text-[#B0B5BF]">{r.clicks} / {r.impressions}</span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}

                          <div className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                            <div className="text-xs font-bold text-[#F5F6F8]">خرائط الموقع المسجلة في Google</div>
                            {(googleReport.gsc.metrics.sitemaps || []).length === 0 ? (
                              <div className="text-[11px] text-[#B0B5BF]">لم يتم إرسال خرائط موقع في Search Console بعد.</div>
                            ) : (
                              <div className="space-y-1.5">
                                {googleReport.gsc.metrics.sitemaps.map((sm: any, i: number) => (
                                  <div key={i} className="text-[11px] border-b border-white/5 pb-1 space-y-0.5">
                                    <div className="font-mono text-[#F5F6F8] truncate" dir="ltr">{sm.path}</div>
                                    <div className="flex items-center justify-between text-[10px] text-[#B0B5BF]">
                                      <span>{sm.isPending ? 'قيد المراجعة' : 'مقروءة'}</span>
                                      <span>أخطاء: {sm.errors} | تحذيرات: {sm.warnings}</span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                          {['النقرات (Clicks)', 'مرات الظهور (Impressions)', 'نسبة النقر (CTR)', 'متوسط الترتيب'].map((lbl) => (
                            <div key={lbl} className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                              <div className="text-[11px] text-[#B0B5BF]">{lbl}</div>
                              <div className="font-mono text-lg font-black text-[#F5F6F8] mt-1">—</div>
                            </div>
                          ))}
                        </div>
                        <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10 text-xs text-[#B0B5BF] flex items-center gap-2">
                          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                          <span>
                            لا توجد بيانات Google Search Console حقيقية متاحة حالياً لأن حالة الربط هي{' '}
                            <strong className="text-[#F5F6F8]">{googleReport.gsc?.status || 'Awaiting ID'}</strong>. لن يتم عرض أي أرقام تقديرية أو افتراضية.
                          </span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Internal Platform SEO Inventory + Short User Setup Guide */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-black text-[#F5F6F8]">
                          جرد منصة نبض الذهب مباشر الداخلي (جاهزية SEO)
                        </h3>
                        <span className="text-[10px] font-mono text-[#B0B5BF]" dir="ltr">
                          {googleReport.internalInventory?.source || 'internal_platform_inventory'}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                        <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10">
                          <div className="text-[10px] text-[#B0B5BF]">تغطية الكلمات المفتاحية</div>
                          <div className="font-mono font-black text-sm text-[#F5F6F8] mt-1">
                            {googleReport.internalInventory?.keywordSummary?.coveredKeywords ?? 0}/
                            {googleReport.internalInventory?.keywordSummary?.totalKeywords ?? 0}
                          </div>
                          <div className="text-[10px] text-emerald-400">
                            فجوات: {googleReport.internalInventory?.keywordSummary?.contentGapsCount ?? 0}
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10">
                          <div className="text-[10px] text-[#B0B5BF]">سياسة فهرسة اللغات</div>
                          <div className="font-mono font-black text-sm text-[#F5F6F8] mt-1">
                            {(googleReport.internalInventory?.indexableLanguages || []).length} Indexable
                          </div>
                          <div className="text-[10px] text-[#B0B5BF]">
                            +{googleReport.internalInventory?.noindexShellLanguagesCount ?? 12} noindex, follow
                          </div>
                        </div>
                        <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10">
                          <div className="text-[10px] text-[#B0B5BF]">تخصيصات السيو المخصصة</div>
                          <div className="font-mono font-black text-sm text-[#F5F6F8] mt-1">
                            {googleReport.internalInventory?.overridesCount ?? 0}
                          </div>
                          <div className="text-[10px] text-[#B0B5BF]">SEO Overrides</div>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="text-xs font-bold text-[#F5F6F8]">
                          خرائط الموقع الجاهزة للإرسال ({(googleReport.internalInventory?.sitemaps || []).length})
                        </div>
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                          {(googleReport.internalInventory?.sitemaps || []).map((sm: string, idx: number) => (
                            <div
                              key={sm}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0C0C0E] border border-white/10 text-[11px]"
                            >
                              <span className="font-mono text-[#F5F6F8] truncate" dir="ltr">{sm}</span>
                              <button
                                type="button"
                                onClick={() => handleCopyText(sm, `sm-${idx}`)}
                                className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 text-[10px] text-[#B0B5BF] hover:text-[#F5F6F8] flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                {copiedId === `sm-${idx}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedId === `sm-${idx}` ? 'تم النسخ' : 'نسخ'}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Concise Google Setup Guide */}
                    <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                      <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                        <KeyRound className="w-4 h-4 text-amber-400" />
                        <span>خطوات الربط المطلوبة داخل Google Search Console</span>
                      </h3>
                      <ol className="space-y-2.5 text-xs text-[#B0B5BF] list-decimal list-inside leading-relaxed">
                        <li>
                          افتح Google Search Console وأضف الموقع (<span className="font-mono text-[#F5F6F8]" dir="ltr">sc-domain:goldpulselive.com</span> أو{' '}
                          <span className="font-mono text-[#F5F6F8]" dir="ltr">https://goldpulselive.com</span>).
                        </li>
                        <li>
                          أثبت الملكية عبر <strong className="text-[#F5F6F8]">DNS TXT</strong> للدومين أو عبر وضع رمز التحقق في{' '}
                          <span className="font-mono text-[#F5F6F8]" dir="ltr">GOOGLE_SITE_VERIFICATION</span> بالخادم.
                        </li>
                        <li>
                          أضف بريد حساب الخدمة (<span className="font-mono text-[#F5F6F8]">Service Account</span>) داخل{' '}
                          <strong className="text-[#F5F6F8]">Users &amp; Permissions</strong> بصلاحية <strong className="text-[#F5F6F8]">Full / Restricted</strong>، ثم أرسل خريطة{' '}
                          <span className="font-mono text-[#F5F6F8]" dir="ltr">sitemap.xml</span> واضغط زر الفحص أعلاه.
                        </li>
                      </ol>
                    </div>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 0.5: SEO INTELLIGENCE & COMPLIANCE AUDITOR                         */}
      {/* ===================================================================== */}
      {activeTab === 'intelligence' && (
        <div className="space-y-5">
          <div className={`${MASTER_UI.card} p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
            <div className="space-y-1">
              <h2 className="text-base font-black text-[#F5F6F8] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C9A24B]" />
                <span>فاحص ذكاء السيو وامتثال Google Search / AdSense / AdMob</span>
              </h2>
              <p className="text-xs text-[#B0B5BF]">
                فحص خادمي فعلي لـ 15 محوراً تشمل robots.txt، خرائط XML، التكرارات، YMYL، أحجام الحزم على القرص، Consent Mode v2، وحالة ربط Search Console.
                {intelligenceReport?.checkedAt && (
                  <span className="ms-2 font-mono text-[11px] text-[#8A8F99]">
                    آخر فحص: {new Date(intelligenceReport.checkedAt).toLocaleString('ar-EG')}
                  </span>
                )}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleSubmitSitemapToGsc()}
                disabled={submittingSitemap}
                className={MASTER_UI.btnSecondary}
              >
                <Globe className="w-4 h-4 inline me-1" />
                <span>{submittingSitemap ? 'جارٍ التقديم...' : 'تقديم sitemap.xml عبر GSC API'}</span>
              </button>
              <button
                type="button"
                onClick={() => void loadSeoIntelligence()}
                disabled={intelLoading}
                className={MASTER_UI.btnGold}
              >
                <RefreshCw className={`w-4 h-4 inline me-1 ${intelLoading ? 'animate-spin' : ''}`} />
                <span>{intelLoading ? 'جارٍ الفحص...' : 'إعادة الفحص الفعلي'}</span>
              </button>
            </div>
          </div>

          {sitemapSubmitResult && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2 ${
                sitemapSubmitResult.ok
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
                  : 'bg-amber-500/10 border-amber-500/35 text-amber-300'
              }`}
            >
              {sitemapSubmitResult.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}
              <span>{sitemapSubmitResult.message}</span>
            </div>
          )}

          {intelligenceReport && (
            <>
              {/* Score & Real Disk Metrics Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className={`${MASTER_UI.card} p-4 space-y-1`}>
                  <span className="text-[11px] text-[#8A8F99] font-bold">مؤشر السيو التقني (Code)</span>
                  <div className="text-2xl font-black text-[#F5F6F8] font-mono">
                    {intelligenceReport.scores?.technicalSeo ?? 0}%
                  </div>
                  <p className="text-[11px] text-[#B0B5BF]">
                    {intelligenceReport.sitemapInventory?.countryPagesBilingual ?? 0} صفحة دولة ثنائية اللغة
                  </p>
                </div>

                <div className={`${MASTER_UI.card} p-4 space-y-1`}>
                  <span className="text-[11px] text-[#8A8F99] font-bold">عمق المحتوى ومعايير YMYL</span>
                  <div className="text-2xl font-black text-[#F5F6F8] font-mono">
                    {intelligenceReport.scores?.contentAndYmyl ?? 0}%
                  </div>
                  <p className="text-[11px] text-[#B0B5BF]">
                    {intelligenceReport.sitemapInventory?.publishedCmsArticles ?? 0} مقال منشور · {intelligenceReport.sitemapInventory?.recent48hNewsCount ?? 0} خلال 48 ساعة
                  </p>
                </div>

                <div className={`${MASTER_UI.card} p-4 space-y-1`}>
                  <span className="text-[11px] text-[#8A8F99] font-bold">جاهزية كود AdSense / الخصوصية</span>
                  <div className="text-2xl font-black text-[#F5F6F8] font-mono">
                    {intelligenceReport.scores?.adsenseCodeCompliance ?? 0}%
                  </div>
                  <p className="text-[11px] text-[#B0B5BF]">
                    توجيه AdSense مشروط بالمحتوى + Consent Mode v2
                  </p>
                </div>

                <div className={`${MASTER_UI.card} p-4 space-y-1`}>
                  <span className="text-[11px] text-[#8A8F99] font-bold">حجم الحزمة الفعلي على القرص</span>
                  <div className="text-2xl font-black text-[#C9A24B] font-mono" dir="ltr">
                    {intelligenceReport.bundleMetrics?.distBuilt
                      ? `${Math.round((intelligenceReport.bundleMetrics.entryJsBytes || 0) / 1024)} KB`
                      : 'No dist/'}
                  </div>
                  <p className="text-[11px] text-[#B0B5BF]">
                    {intelligenceReport.bundleMetrics?.jsChunksCount ?? 0} حزم JS · أيقونة {((intelligenceReport.bundleMetrics?.brandIconBytes || 0) / 1024).toFixed(1)} KB
                  </p>
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `الكل (${(intelligenceReport.checks || []).length})` },
                    {
                      id: 'issues',
                      label: `تحذيرات وحرجة (${(intelligenceReport.checks || []).filter((c: any) => c.status === 'critical' || c.status === 'warning').length})`,
                    },
                    {
                      id: 'pass',
                      label: `مجتاز (${(intelligenceReport.checks || []).filter((c: any) => c.status === 'pass').length})`,
                    },
                    {
                      id: 'not_configured',
                      label: `بانتظار إعداد خارجي (${(intelligenceReport.checks || []).filter((c: any) => c.status === 'not_configured').length})`,
                    },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setIntelFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                      intelFilter === f.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* 15 Checks Table */}
              <div className="space-y-3">
                {(intelligenceReport.checks || [])
                  .filter((c: any) => {
                    if (intelFilter === 'issues') return c.status === 'critical' || c.status === 'warning';
                    if (intelFilter === 'pass') return c.status === 'pass';
                    if (intelFilter === 'not_configured') return c.status === 'not_configured';
                    return true;
                  })
                  .map((item: any) => {
                    const badgeCls =
                      item.status === 'pass'
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : item.status === 'critical'
                          ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                          : item.status === 'warning'
                            ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                            : 'bg-zinc-500/15 border-white/15 text-[#D4D7DE]';
                    const statusLabel =
                      item.status === 'pass'
                        ? 'PASS'
                        : item.status === 'critical'
                          ? 'CRITICAL'
                          : item.status === 'warning'
                            ? 'WARNING'
                            : 'NOT CONFIGURED';
                    return (
                      <div key={item.id} className={`${MASTER_UI.card} p-4 space-y-2 text-xs`}>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2 py-0.5 rounded-lg border text-[10px] font-black font-mono ${badgeCls}`}>
                              {statusLabel}
                            </span>
                            <span className="px-2 py-0.5 rounded-lg bg-[#050506] border border-white/15 text-[10px] font-mono text-[#C9A24B]">
                              {item.priority}
                            </span>
                            <h3 className="font-black text-[#F5F6F8] text-sm">{item.titleAr}</h3>
                          </div>
                          {item.metric && (
                            <span className="text-[11px] font-mono text-[#D4D7DE] bg-[#050506] px-2.5 py-1 rounded-lg border border-white/10" dir="ltr">
                              {item.metric}
                            </span>
                          )}
                        </div>
                        <p className="text-[#B0B5BF] leading-relaxed">{item.causeAr}</p>
                        <div className="text-[11px] text-[#C9A24B] font-bold">
                          الإجراء الموصى به: <span className="text-[#F5F6F8] font-medium">{item.actionAr}</span>
                        </div>
                        {Array.isArray(item.affectedPages) && item.affectedPages.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1" dir="ltr">
                            {item.affectedPages.map((pg: string) => (
                              <span
                                key={pg}
                                className="px-2 py-0.5 rounded bg-[#050506] border border-white/10 font-mono text-[10px] text-[#8A8F99]"
                              >
                                {pg}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>

              {/* 15-URL GSC Manual URL Inspection List */}
              <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-black text-[#F5F6F8]">
                      قائمة الـ 15 رابطاً ذات الأولوية للفحص داخل Google Search Console (URL Inspection)
                    </h3>
                    <p className="text-[11px] text-[#8A8F99]">
                      بعد النشر للإنتاج وتقديم sitemap.xml، اختبر هذه الروابط عبر أداة URL Inspection وتأكد من Live Test وRequest Indexing.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopyText(
                        (intelligenceReport.urlInspectionChecklist || []).map((u: any) => u.url).join('\n'),
                        'gsc-all-urls'
                      )
                    }
                    className={MASTER_UI.btnSecondary}
                  >
                    {copiedId === 'gsc-all-urls' ? <Check className="w-3.5 h-3.5 inline me-1 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 inline me-1" />}
                    <span>{copiedId === 'gsc-all-urls' ? 'تم نسخ الـ 15 رابطاً' : 'نسخ جميع الروابط'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {(intelligenceReport.urlInspectionChecklist || []).map((u: any, idx: number) => (
                    <div
                      key={u.url}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#050506] border border-white/10 text-[11px]"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#D4D7DE] truncate">{idx + 1}. {u.labelAr}</div>
                        <div className="font-mono text-[#8A8F99] truncate" dir="ltr">{u.url}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyText(u.url, `gsc-url-${idx}`)}
                        className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 text-[10px] text-[#D4D7DE] shrink-0 cursor-pointer"
                      >
                        {copiedId === `gsc-url-${idx}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: SEO MANAGEMENT */}
      {/* ===================================================================== */}
      {activeTab === 'seo' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
          {/* SEO Editor Form */}
          <form onSubmit={handleSaveSeo} className={`${MASTER_UI.card} lg:col-span-7 p-4 space-y-3`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h2 className="text-sm font-black text-[#F5F6F8]">
                إضافة / تحديث تخصيص SEO للمسار
              </h2>
              <button
                type="button"
                onClick={() => setSeoForm(emptySeoForm())}
                className={MASTER_UI.btnSubtle}
              >
                مسح الحقول
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="space-y-1 sm:col-span-2">
                <label className="text-[#B0B5BF] font-bold">المسار (Route Path)</label>
                <input
                  type="text"
                  required
                  value={seoForm.routePath}
                  onChange={(e) => setSeoForm({ ...seoForm, routePath: e.target.value })}
                  placeholder="/gold-prices/egypt"
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">اللغة (Hreflang)</label>
                <select
                  value={seoForm.locale}
                  onChange={(e) => setSeoForm({ ...seoForm, locale: e.target.value })}
                  className={MASTER_UI.input}
                >
                  {SUPPORTED_LANGUAGES_14.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.code} — {l.nameAr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[#B0B5BF] font-bold">عنوان الصفحة (Title Tag)</label>
              <input
                type="text"
                required
                value={seoForm.title}
                onChange={(e) => setSeoForm({ ...seoForm, title: e.target.value })}
                className={MASTER_UI.input}
              />
            </div>

            <div className="space-y-1">
              <label className="text-[#B0B5BF] font-bold">الوصف التعريفي (Meta Description)</label>
              <textarea
                rows={2}
                required
                value={seoForm.metaDescription}
                onChange={(e) => setSeoForm({ ...seoForm, metaDescription: e.target.value })}
                className={MASTER_UI.input}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">الرابط الأساسي (Canonical URL)</label>
                <input
                  type="text"
                  value={seoForm.canonicalUrl}
                  onChange={(e) => setSeoForm({ ...seoForm, canonicalUrl: e.target.value })}
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">توجيهات الزحف (Robots)</label>
                <select
                  value={seoForm.robots}
                  onChange={(e) => setSeoForm({ ...seoForm, robots: e.target.value })}
                  className={MASTER_UI.input}
                >
                  <option value="index, follow">index, follow (فهرسة + Sitemap)</option>
                  <option value="noindex, follow">noindex, follow (استبعاد من الفهرسة)</option>
                  <option value="noindex, nofollow">noindex, nofollow</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">OG Title</label>
                <input
                  type="text"
                  value={seoForm.ogTitle}
                  onChange={(e) => setSeoForm({ ...seoForm, ogTitle: e.target.value })}
                  placeholder="يطابق عنوان الصفحة افتراضياً"
                  className={MASTER_UI.input}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">OG Image</label>
                <input
                  type="text"
                  value={seoForm.ogImage}
                  onChange={(e) => setSeoForm({ ...seoForm, ogImage: e.target.value })}
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">نوع Schema.org</label>
                <input
                  type="text"
                  value={seoForm.schemaType}
                  onChange={(e) => setSeoForm({ ...seoForm, schemaType: e.target.value })}
                  placeholder="WebPage / NewsArticle / FAQPage"
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>
              <div className="space-y-1">
                <label className="text-[#B0B5BF] font-bold">الكلمات المفتاحية</label>
                <input
                  type="text"
                  value={seoForm.keywordsText}
                  onChange={(e) => setSeoForm({ ...seoForm, keywordsText: e.target.value })}
                  className={MASTER_UI.input}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-[#B0B5BF] font-bold">Structured Data JSON-LD (اختياري)</label>
              <textarea
                rows={3}
                value={seoForm.structuredDataJson}
                onChange={(e) => setSeoForm({ ...seoForm, structuredDataJson: e.target.value })}
                placeholder='{"@context":"https://schema.org","@type":"WebPage"}'
                className={`${MASTER_UI.input} font-mono`}
              />
            </div>

            <button type="submit" disabled={seoSaving} className={MASTER_UI.btnGold}>
              <Save className="w-3.5 h-3.5" />
              <span>{seoSaving ? 'جارٍ الحفظ...' : 'حفظ إعدادات SEO للمسار'}</span>
            </button>
          </form>

          {/* Right: SERP/Social Preview & Saved Overrides */}
          <div className="lg:col-span-5 space-y-4">
            {/* Search & Social Snippet Preview */}
            <div className={`${MASTER_UI.cardGoldBorder} p-4 space-y-3`}>
              <div className="flex items-center gap-2 font-black text-[#F5F6F8]">
                <Eye className="w-4 h-4" />
                <span>معاينة نتيجة البحث والمشاركة (SERP & OG Preview)</span>
              </div>
              <div className={`${MASTER_UI.surface} p-3.5 space-y-1`}>
                <div className="text-[11px] font-mono text-[#8A8F99] truncate">
                  {seoForm.canonicalUrl || `https://goldpulselive.com${seoForm.routePath}`}
                </div>
                <div className="text-sm font-black text-[#F5F6F8] line-clamp-1">
                  {seoForm.title || 'عنوان الصفحة في محركات البحث'}
                </div>
                <div className="text-[11px] text-[#D4D7DE] line-clamp-2 leading-relaxed">
                  {seoForm.metaDescription || 'الوصف التعريفي يظهر هنا في نتائج البحث...'}
                </div>
                <div className="pt-1 text-[10px] font-mono text-[#8A8F99]">
                  hreflang="{seoForm.locale}" • robots="{seoForm.robots}" • Sitemap:{' '}
                  {String(seoForm.robots || '').includes('noindex') ? 'مستبعد' : 'مدرج تلقائياً'}
                </div>
              </div>
            </div>

            {/* Overrides List */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <div className="font-black text-[#F5F6F8] border-b border-white/10 pb-2">
                التخصيصات المحفوظة ({seoStore?.overrides?.length || 0})
              </div>
              <div className="space-y-2 max-h-80 overflow-y-auto">
                {(seoStore?.overrides || []).length === 0 ? (
                  <div className="py-6 text-center text-[#8A8F99]">
                    لا توجد تخصيصات SEO مضافة بعد؛ يتم استخدام الإعدادات الافتراضية ({seoStore?.globalDefaults?.canonicalBaseUrl}).
                  </div>
                ) : (
                  (seoStore?.overrides || []).map((ov: any) => (
                    <div key={ov.id} className={`${MASTER_UI.surface} p-3 space-y-1.5`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-[#F5F6F8]">
                          [{ov.locale}] {ov.routePath}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              setSeoForm({
                                ...ov,
                                keywordsText: (ov.keywords || []).join(', '),
                              })
                            }
                            className={MASTER_UI.btnSubtle}
                          >
                            تحرير
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteSeo(ov.id)}
                            className={MASTER_UI.btnSubtle}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <div className="text-[#D4D7DE] truncate">{ov.title}</div>
                      <div className="text-[10px] font-mono text-[#8A8F99]">
                        {ov.robots} • {ov.canonicalUrl}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: TRANSLATION MANAGEMENT (14 LANGUAGES) */}
      {/* ===================================================================== */}
      {activeTab === 'translations' && (
        <div className="space-y-4 text-xs">
          {/* Policy Notice */}
          <div className={`${MASTER_UI.cardGoldBorder} p-3.5 flex flex-wrap items-center justify-between gap-2`}>
            <div className="flex items-center gap-2 font-bold text-[#F5F6F8]">
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                بوابة جودة الترجمة: أي نص بحالة machine_draft أو missing لا يُنشر في الواجهة العامة أبداً حتى تتم مراجعته واعتماده (reviewed / approved / published).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setNewKeyOpen(true)}
              className={MASTER_UI.btnGold}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>مفتاح ترجمة جديد</span>
            </button>
          </div>

          {/* 14 Languages Completeness Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
            {languageStats.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => setSelectedLang(lang.code)}
                className={`p-2.5 rounded-xl border text-right transition-all cursor-pointer ${
                  selectedLang === lang.code ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-black uppercase text-[#F5F6F8]">
                    {lang.code}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[#D4D7DE]">
                    {lang.pct}%
                  </span>
                </div>
                <div className="text-[11px] text-[#B0B5BF] truncate mt-0.5">{lang.nameAr}</div>
                <div className="w-full h-1 bg-[#050506] rounded-full mt-1.5 overflow-hidden">
                  <div className="h-full bg-[#C9A24B]" style={{ width: `${lang.pct}%` }} />
                </div>
              </button>
            ))}
          </div>

          {/* Filter Toolbar */}
          <div className={`${MASTER_UI.card} p-3 flex flex-wrap items-center gap-2.5`}>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث في المفاتيح أو النصوص العربية/الإنجليزية..."
                className={`${MASTER_UI.input} pr-9`}
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className={`${MASTER_UI.input} max-w-[190px]`}
            >
              <option value="all">كل الحالات</option>
              <option value="missing">مفقودة (missing)</option>
              <option value="machine_draft">مسودة آلية (machine_draft)</option>
              <option value="reviewed">مراجعة (reviewed)</option>
              <option value="approved">معتمدة (approved)</option>
              <option value="published">منشورة (published)</option>
            </select>
            <button
              type="button"
              onClick={() => void loadTranslations()}
              className={MASTER_UI.btnSecondary}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${transBusy ? 'animate-spin' : ''}`} />
              <span>تحديث</span>
            </button>
          </div>

          {/* Side-by-Side Comparison & Workflow */}
          <div className={`${MASTER_UI.card} p-4 space-y-3`}>
            {entries.length === 0 ? (
              <div className="py-10 text-center text-[#8A8F99]">
                لا توجد مفاتيح ترجمة مطابقة في المخزن بعد. أضف مفاتيح جديدة لبدء المراجعة والترجمة.
              </div>
            ) : (
              entries.map((ent) => {
                const targetObj = ent.translations?.[selectedLang] || {
                  text: '',
                  status: 'missing',
                };
                const editedVal =
                  editingTexts[ent.key] !== undefined
                    ? editingTexts[ent.key]
                    : targetObj.text || '';
                return (
                  <div key={ent.key} className={`${MASTER_UI.surface} p-3.5 space-y-2.5`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-black text-[#F5F6F8]">
                        {ent.namespace}.{ent.key}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono border border-white/15 bg-[#17171D] text-[#D4D7DE]">
                        [{selectedLang}] {targetObj.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                      <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10">
                        <div className="text-[10px] text-[#8A8F99] mb-1">النص العربي (AR)</div>
                        <div className="text-[#F5F6F8]">{ent.sourceAr}</div>
                      </div>
                      <div className="p-2.5 rounded-xl bg-[#0A0A0D] border border-white/10">
                        <div className="text-[10px] text-[#8A8F99] mb-1">النص الإنجليزي (EN)</div>
                        <div className="text-[#D4D7DE]">{ent.sourceEn}</div>
                      </div>
                      <div className="space-y-1">
                        <div className="text-[10px] text-[#8A8F99]">
                          الترجمة المستهدفة ({selectedLang.toUpperCase()})
                        </div>
                        <textarea
                          rows={2}
                          value={editedVal}
                          onChange={(e) =>
                            setEditingTexts({ ...editingTexts, [ent.key]: e.target.value })
                          }
                          className={MASTER_UI.input}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleUpdateTranslation(ent.key, 'reviewed')}
                        className={MASTER_UI.btnSubtle}
                      >
                        تعيين كمراجع (Reviewed)
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateTranslation(ent.key, 'approved')}
                        className={MASTER_UI.btnSecondary}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>اعتماد (Approved)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleUpdateTranslation(ent.key, 'published')}
                        className={MASTER_UI.btnGold}
                      >
                        نشر الترجمة (Published)
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* New Translation Key Modal */}
      {newKeyOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <form
            onSubmit={handleCreateTranslationKey}
            className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-md p-5 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <h3 className="text-sm font-black text-[#F5F6F8]">إضافة مفتاح ترجمة جديد</h3>
              <button type="button" onClick={() => setNewKeyOpen(false)}>
                <X className="w-4 h-4 text-[#8A8F99]" />
              </button>
            </div>
            <input
              type="text"
              required
              placeholder="المفتاح (hero_title)"
              value={newKeyForm.key}
              onChange={(e) => setNewKeyForm({ ...newKeyForm, key: e.target.value })}
              className={`${MASTER_UI.input} font-mono`}
            />
            <input
              type="text"
              required
              placeholder="النطاق (common / prices / academy)"
              value={newKeyForm.namespace}
              onChange={(e) => setNewKeyForm({ ...newKeyForm, namespace: e.target.value })}
              className={`${MASTER_UI.input} font-mono`}
            />
            <textarea
              rows={2}
              required
              placeholder="النص العربي المصدري"
              value={newKeyForm.sourceAr}
              onChange={(e) => setNewKeyForm({ ...newKeyForm, sourceAr: e.target.value })}
              className={MASTER_UI.input}
            />
            <textarea
              rows={2}
              required
              placeholder="النص الإنجليزي المصدري"
              value={newKeyForm.sourceEn}
              onChange={(e) => setNewKeyForm({ ...newKeyForm, sourceEn: e.target.value })}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewKeyOpen(false)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                إضافة المفتاح
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
