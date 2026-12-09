import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  FileText,
  Filter,
  Globe,
  Link2,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Tag,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  CMS_STATUS_META,
  CmsArticleStatus,
  EDITORIAL_FORMATS_META,
  EditorialFormat,
  MASTER_UI,
  masterApiFetch,
} from './masterApiClient';

interface CmsSourceRef {
  name: string;
  url: string;
  publishedAt?: string;
  verified?: boolean;
}

interface CmsArticle {
  id: string;
  format: EditorialFormat;
  title: string;
  titleEn?: string;
  slug: string;
  shortDescription: string;
  shortDescriptionEn?: string;
  content: string;
  contentEn?: string;
  featuredImage: string;
  imageAlt: string;
  category: string;
  subcategory?: string;
  tags: string[];
  author: string;
  isFeatured?: boolean;
  isUrgent?: boolean;
  language: 'ar' | 'en';
  status: CmsArticleStatus;
  createdAt: string;
  updatedAt: string;
  scheduledAt?: string | null;
  publishedAt?: string | null;
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  internalLinks: Array<{ label: string; path: string }>;
  relatedArticleIds: string[];
  sourceReferences: CmsSourceRef[];
  qualityChecks?: {
    passed: boolean;
    score: number;
    duplicateScore: number;
    issues: string[];
  };
  reviewerNote?: string;
}

interface MasterCmsWorkspaceProps {
  onSuccessToast?: (msg: string) => void;
}

const ALL_STATUSES: CmsArticleStatus[] = [
  'draft',
  'awaiting_review',
  'approved',
  'scheduled',
  'published',
  'archived',
  'rejected',
];

function sanitizePreviewHtml(html: string): string {
  return String(html || '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/\s+on[a-z0-9_-]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(?:javascript|vbscript):/gi, '#blocked:');
}

function emptyArticleForm(): Partial<CmsArticle> & { tagsText: string } {
  return {
    format: 'daily_market_news',
    title: '',
    titleEn: '',
    slug: '',
    shortDescription: '',
    shortDescriptionEn: '',
    content: '<h2>ملخص السوق</h2>\n<p>أدخل تفاصيل التحليل والتغطية التحريرية الموثقة هنا...</p>',
    contentEn: '',
    featuredImage: '/assets/goldprice/gold-bullion-weights.png',
    imageAlt: '',
    category: 'global-spot-metals',
    subcategory: '',
    tags: ['GoldPulse Live', 'الذهب'],
    tagsText: 'GoldPulse Live, الذهب',
    author: 'GoldPulse Live Editorial Desk',
    isFeatured: false,
    isUrgent: false,
    language: 'ar',
    status: 'draft',
    seoTitle: '',
    metaDescription: '',
    canonicalUrl: 'https://goldpulselive.com/news/',
    internalLinks: [{ label: 'أسعار الذهب اليوم', path: '/gold-prices/egypt' }],
    sourceReferences: [
      {
        name: 'GoldPulse Live Market Desk',
        url: 'https://goldpulselive.com/',
        verified: true,
      },
    ],
    scheduledAt: null,
  };
}

export const MasterCmsWorkspace: React.FC<MasterCmsWorkspaceProps> = ({ onSuccessToast }) => {
  const [articles, setArticles] = useState<CmsArticle[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qualityError, setQualityError] = useState<{
    message: string;
    qualityChecks?: any;
  } | null>(null);

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState<CmsArticleStatus | 'all'>('all');
  const [formatFilter, setFormatFilter] = useState<EditorialFormat | 'all'>('all');
  const [languageFilter, setLanguageFilter] = useState<'all' | 'ar' | 'en'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);

  // Selection for bulk actions
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Modals
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formState, setFormState] = useState<Partial<CmsArticle> & { tagsText: string }>(
    emptyArticleForm()
  );
  const [saving, setSaving] = useState(false);

  const [previewArticle, setPreviewArticle] = useState<CmsArticle | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<CmsArticle | null>(null);
  const [scheduleIso, setScheduleIso] = useState<string>('');
  const [rejectTarget, setRejectTarget] = useState<CmsArticle | null>(null);
  const [rejectNote, setRejectNote] = useState<string>('');

  const loadArticles = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      params.set('page', String(page));
      params.set('limit', '20');
      if (statusFilter !== 'all') params.set('status', statusFilter);
      if (formatFilter !== 'all') params.set('format', formatFilter);
      if (languageFilter !== 'all') params.set('language', languageFilter);
      if (categoryFilter.trim()) params.set('category', categoryFilter.trim());
      if (searchQuery.trim()) params.set('search', searchQuery.trim());

      const res = await masterApiFetch<{
        items: CmsArticle[];
        total: number;
        page: number;
        totalPages: number;
      }>(`/cms/articles?${params.toString()}`);

      setArticles(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
      setSelectedIds([]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل قائمة المقالات.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, formatFilter, languageFilter, categoryFilter, searchQuery]);

  useEffect(() => {
    void loadArticles();
  }, [loadArticles]);

  const openCreateModal = () => {
    setEditingId(null);
    setFormState(emptyArticleForm());
    setQualityError(null);
    setEditorOpen(true);
  };

  const openEditModal = async (article: CmsArticle) => {
    setQualityError(null);
    setEditingId(article.id);
    setFormState({
      ...article,
      tagsText: (article.tags || []).join(', '),
      internalLinks: article.internalLinks?.length
        ? article.internalLinks
        : [{ label: '', path: '/' }],
      sourceReferences: article.sourceReferences?.length
        ? article.sourceReferences
        : [{ name: '', url: 'https://', verified: true }],
    });
    setEditorOpen(true);
  };

  const insertHtmlSnippet = (snippet: string) => {
    setFormState((prev) => ({
      ...prev,
      content: `${prev.content || ''}\n${snippet}`,
    }));
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setQualityError(null);
    try {
      const tags = formState.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      const cleanSlug =
        (formState.slug || '').trim() ||
        `article-${Date.now().toString(36)}`;

      const payload: any = {
        format: formState.format || 'daily_market_news',
        title: (formState.title || '').trim(),
        titleEn: (formState.titleEn || '').trim() || undefined,
        slug: cleanSlug,
        shortDescription: (formState.shortDescription || '').trim(),
        shortDescriptionEn: (formState.shortDescriptionEn || '').trim() || undefined,
        content: formState.content || '',
        contentEn: formState.contentEn || undefined,
        featuredImage: formState.featuredImage || '/assets/goldprice/gold-bullion-weights.png',
        imageAlt: formState.imageAlt || formState.title || 'GoldPulse Live',
        category: (formState.category || 'global-spot-metals').trim(),
        subcategory: (formState.subcategory || '').trim() || undefined,
        tags,
        author: (formState.author || 'GoldPulse Live Editorial Desk').trim(),
        isFeatured: Boolean(formState.isFeatured),
        isUrgent: Boolean(formState.isUrgent),
        language: formState.language === 'en' ? 'en' : 'ar',
        status: formState.status || 'draft',
        seoTitle: (formState.seoTitle || formState.title || '').trim(),
        metaDescription: (formState.metaDescription || formState.shortDescription || '').trim(),
        canonicalUrl:
          (formState.canonicalUrl || '').trim() ||
          `https://goldpulselive.com/news/${cleanSlug}`,
        internalLinks: (formState.internalLinks || []).filter((l) => l.label && l.path),
        sourceReferences: (formState.sourceReferences || []).filter((r) => r.name && r.url),
        scheduledAt: formState.scheduledAt || null,
      };

      if (editingId) {
        await masterApiFetch(`/cms/articles/${editingId}`, {
          method: 'PUT',
          body: payload,
        });
        onSuccessToast?.('تم تحديث المقال بنجاح');
      } else {
        await masterApiFetch('/cms/articles', {
          method: 'POST',
          body: payload,
        });
        onSuccessToast?.('تم إنشاء المقال وحفظه');
      }
      setEditorOpen(false);
      await loadArticles();
    } catch (err: any) {
      if (err?.payload?.qualityChecks) {
        setQualityError({
          message: err.message,
          qualityChecks: err.payload.qualityChecks,
        });
      } else {
        setQualityError({ message: err?.message || 'تعذر حفظ المقال' });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleQuickAction = async (
    article: CmsArticle,
    action: 'approve' | 'publish' | 'archive' | 'delete'
  ) => {
    setQualityError(null);
    setErrorMsg(null);
    try {
      if (action === 'approve') {
        await masterApiFetch(`/cms/articles/${article.id}/approve`, {
          method: 'POST',
          body: { note: 'Approved from Master CMS' },
        });
        onSuccessToast?.('تم اعتماد المقال');
      } else if (action === 'publish') {
        await masterApiFetch(`/cms/articles/${article.id}/publish`, {
          method: 'POST',
        });
        onSuccessToast?.('تم نشر المقال على المنصة');
      } else if (action === 'archive') {
        await masterApiFetch(`/cms/articles/${article.id}`, {
          method: 'PUT',
          body: { status: 'archived' },
        });
        onSuccessToast?.('تمت أرشفة المقال');
      } else if (action === 'delete') {
        await masterApiFetch(`/cms/articles/${article.id}`, {
          method: 'DELETE',
        });
        onSuccessToast?.('تم حذف المقال');
      }
      await loadArticles();
    } catch (err: any) {
      if (err?.payload?.qualityChecks) {
        setQualityError({
          message: `${article.title}: ${err.message}`,
          qualityChecks: err.payload.qualityChecks,
        });
      } else {
        setErrorMsg(err?.message || 'تعذر تنفيذ الإجراء.');
      }
    }
  };

  const handleConfirmSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTarget || !scheduleIso) return;
    try {
      await masterApiFetch(`/cms/articles/${scheduleTarget.id}/schedule`, {
        method: 'POST',
        body: { scheduledAt: new Date(scheduleIso).toISOString() },
      });
      onSuccessToast?.('تمت جدولة نشر المقال');
      setScheduleTarget(null);
      setScheduleIso('');
      await loadArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر جدولة المقال.');
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    try {
      await masterApiFetch(`/cms/articles/${rejectTarget.id}`, {
        method: 'PUT',
        body: { status: 'rejected', reviewerNote: rejectNote || 'مرفوض من التحرير' },
      });
      onSuccessToast?.('تم رفض المقال مع تسجيل الملاحظة');
      setRejectTarget(null);
      setRejectNote('');
      await loadArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر رفض المقال.');
    }
  };

  const handleBulkAction = async (
    action: 'approve' | 'publish' | 'archive' | 'reject' | 'draft' | 'delete'
  ) => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/cms/articles/bulk', {
        method: 'POST',
        body: { ids: selectedIds, action },
      });
      onSuccessToast?.(`تم تنفيذ الإجراء الجماعي (${action}) على ${selectedIds.length} عنصر`);
      await loadArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل الإجراء الجماعي.');
    } finally {
      setBulkBusy(false);
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === articles.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(articles.map((a) => a.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8]">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#F5F6F8]">
              نظام المقالات والأخبار والمحتوى (CMS Workspace)
            </h1>
            <p className="text-xs text-[#B0B5BF] mt-0.5">
              إدارة شاملة للمقالات، الأخبار، تقارير الدول، الأكاديمية، وصفحات الهبوط عبر 7 حالات نشر وبوابة جودة من 11 معياراً.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => void loadArticles()} className={MASTER_UI.btnSecondary}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </button>
          <button type="button" onClick={openCreateModal} className={MASTER_UI.btnGold}>
            <Plus className="w-4 h-4" />
            <span>مقال / تقرير جديد</span>
          </button>
        </div>
      </div>

      {/* Quality Gate Alert */}
      {qualityError && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/45 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-black text-[#F5F6F8]">
              <ShieldCheck className="w-4 h-4" />
              <span>{qualityError.message}</span>
            </div>
            <button
              type="button"
              onClick={() => setQualityError(null)}
              className="text-[#8A8F99] hover:text-[#F5F6F8]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {qualityError.qualityChecks && (
            <div className="text-[11px] text-[#D4D7DE] space-y-1 pt-1 border-t border-white/10">
              <div className="font-mono">
                Score: {qualityError.qualityChecks.score}/100 • Overlap: {qualityError.qualityChecks.duplicateScore}
              </div>
              {Array.isArray(qualityError.qualityChecks.issues) &&
                qualityError.qualityChecks.issues.length > 0 && (
                  <ul className="list-disc list-inside space-y-0.5 text-[#B0B5BF]">
                    {qualityError.qualityChecks.issues.map((iss: string, i: number) => (
                      <li key={i}>{iss}</li>
                    ))}
                  </ul>
                )}
            </div>
          )}
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs font-bold text-[#F5F6F8] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Status Filter Pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('all');
            setPage(1);
          }}
          className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
            statusFilter === 'all' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
          }`}
        >
          الكل ({total})
        </button>
        {ALL_STATUSES.map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => {
              setStatusFilter(st);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
              statusFilter === st ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            {CMS_STATUS_META[st].labelAr}
          </button>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className={`${MASTER_UI.card} p-4 grid grid-cols-1 md:grid-cols-4 gap-3`}>
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setPage(1);
            }}
            placeholder="ابحث بالعنوان، Slug، الكاتب، أو الوسوم..."
            className={`${MASTER_UI.input} pr-9`}
          />
        </div>

        <select
          value={formatFilter}
          onChange={(e) => {
            setFormatFilter(e.target.value as any);
            setPage(1);
          }}
          className={MASTER_UI.input}
        >
          <option value="all">كل القوالب التحريرية (13)</option>
          {EDITORIAL_FORMATS_META.map((f) => (
            <option key={f.id} value={f.id}>
              {f.labelAr} ({f.labelEn})
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={languageFilter}
            onChange={(e) => {
              setLanguageFilter(e.target.value as any);
              setPage(1);
            }}
            className={MASTER_UI.input}
          >
            <option value="all">كل اللغات</option>
            <option value="ar">العربية (AR)</option>
            <option value="en">الإنجليزية (EN)</option>
          </select>
          <input
            type="text"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            placeholder="التصنيف..."
            className={MASTER_UI.input}
          />
        </div>
      </div>

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className={`${MASTER_UI.cardGoldBorder} p-3 flex flex-wrap items-center justify-between gap-3`}>
          <span className="text-xs font-black text-[#F5F6F8]">
            تم تحديد {selectedIds.length} مقالاً للإجراء الجماعي
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('approve')}
              className={MASTER_UI.btnSubtle}
            >
              اعتماد المحدد
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('publish')}
              className={MASTER_UI.btnGold}
            >
              نشر المحدد
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('archive')}
              className={MASTER_UI.btnSubtle}
            >
              أرشفة
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('reject')}
              className={MASTER_UI.btnSubtle}
            >
              رفض
            </button>
            <button
              type="button"
              disabled={bulkBusy}
              onClick={() => void handleBulkAction('delete')}
              className={MASTER_UI.btnSubtle}
            >
              حذف نهائي
            </button>
          </div>
        </div>
      )}

      {/* Articles Table */}
      <div className={`${MASTER_UI.card} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#111115] border-b border-white/10 text-[#B0B5BF]">
              <tr>
                <th className="py-3 px-3 w-9">
                  <input
                    type="checkbox"
                    checked={articles.length > 0 && selectedIds.length === articles.length}
                    onChange={toggleSelectAll}
                    className="rounded border-white/25 bg-[#050506]"
                  />
                </th>
                <th className="py-3 px-3 font-bold">العنوان والـ Slug</th>
                <th className="py-3 px-3 font-bold">القالب / التصنيف</th>
                <th className="py-3 px-3 font-bold">الحالة</th>
                <th className="py-3 px-3 font-bold">بوابة الجودة</th>
                <th className="py-3 px-3 font-bold">التاريخ</th>
                <th className="py-3 px-3 font-bold">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8A8F99]">
                    جارٍ تحميل المقالات...
                  </td>
                </tr>
              ) : articles.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[#8A8F99]">
                    لا توجد مقالات مطابقة لمعايير البحث الحالية.
                  </td>
                </tr>
              ) : (
                articles.map((art) => {
                  const stMeta = CMS_STATUS_META[art.status] || CMS_STATUS_META.draft;
                  const fmtMeta = EDITORIAL_FORMATS_META.find((f) => f.id === art.format);
                  return (
                    <tr key={art.id} className="hover:bg-[#111115]/70 transition-colors">
                      <td className="py-3 px-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(art.id)}
                          onChange={() => toggleSelectOne(art.id)}
                          className="rounded border-white/25 bg-[#050506]"
                        />
                      </td>
                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-bold text-[#F5F6F8] line-clamp-1">{art.title}</div>
                        <div className="text-[10px] font-mono text-[#8A8F99] mt-0.5 truncate">
                          /{art.slug} • {art.language.toUpperCase()} • {art.author}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-[#F5F6F8] font-bold">
                          {fmtMeta?.labelAr || art.format}
                        </div>
                        <div className="text-[10px] text-[#8A8F99] font-mono mt-0.5">
                          {art.category}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold border ${stMeta.badgeClass}`}
                        >
                          {stMeta.labelAr}
                        </span>
                        {art.scheduledAt && art.status === 'scheduled' && (
                          <div className="text-[10px] font-mono text-[#B0B5BF] mt-1">
                            {new Date(art.scheduledAt).toLocaleString('ar-EG')}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono">
                        {art.qualityChecks ? (
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${
                              art.qualityChecks.passed
                                ? 'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                                : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                            }`}
                          >
                            {art.qualityChecks.score}/100
                          </span>
                        ) : (
                          <span className="text-[#8A8F99]">—</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[11px] font-mono text-[#B0B5BF]">
                        {new Date(art.updatedAt || art.createdAt).toLocaleDateString('ar-EG')}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPreviewArticle(art)}
                            title="معاينة"
                            className={MASTER_UI.btnSubtle}
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void openEditModal(art)}
                            title="تعديل"
                            className={MASTER_UI.btnSubtle}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          {art.status !== 'approved' && art.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickAction(art, 'approve')}
                              title="اعتماد"
                              className={MASTER_UI.btnSubtle}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setScheduleTarget(art);
                              setScheduleIso(
                                art.scheduledAt
                                  ? art.scheduledAt.slice(0, 16)
                                  : new Date(Date.now() + 3600_000).toISOString().slice(0, 16)
                              );
                            }}
                            title="جدولة"
                            className={MASTER_UI.btnSubtle}
                          >
                            <Calendar className="w-3.5 h-3.5" />
                          </button>
                          {art.status !== 'published' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickAction(art, 'publish')}
                              title="نشر"
                              className="px-2.5 py-1.5 rounded-lg bg-[#C9A24B] text-[#050506] font-black text-[11px] flex items-center gap-1 cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>نشر</span>
                            </button>
                          )}
                          {art.status !== 'archived' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickAction(art, 'archive')}
                              title="أرشفة"
                              className={MASTER_UI.btnSubtle}
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {art.status !== 'rejected' && (
                            <button
                              type="button"
                              onClick={() => {
                                setRejectTarget(art);
                                setRejectNote('');
                              }}
                              title="رفض"
                              className={MASTER_UI.btnSubtle}
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => void handleQuickAction(art, 'delete')}
                            title="حذف"
                            className={MASTER_UI.btnSubtle}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-3 border-t border-white/10 bg-[#111115] flex items-center justify-between text-xs">
          <span className="text-[#8A8F99] font-mono">
            صفحة {page} من {totalPages} • إجمالي {total} سجل
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className={MASTER_UI.btnSubtle}
            >
              السابق
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className={MASTER_UI.btnSubtle}
            >
              التالي
            </button>
          </div>
        </div>
      </div>

      {/* Create / Edit Article Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-3xl w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#111115]">
              <h2 className="text-sm font-black text-[#F5F6F8]">
                {editingId ? 'تحرير مقال / تقرير (CMS)' : 'إنشاء مقال / تقرير جديد'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg bg-[#17171D] text-[#B0B5BF] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveArticle} className="p-5 overflow-y-auto space-y-4 text-xs">
              {qualityError && (
                <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/45 text-[#F5F6F8] space-y-1">
                  <div className="font-black">{qualityError.message}</div>
                  {qualityError.qualityChecks?.issues?.map((iss: string, idx: number) => (
                    <div key={idx} className="text-[11px] text-[#B0B5BF]">
                      • {iss}
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2 space-y-1">
                  <label className="font-bold text-[#D4D7DE]">العنوان الرئيسي</label>
                  <input
                    type="text"
                    required
                    value={formState.title || ''}
                    onChange={(e) => setFormState({ ...formState, title: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">الرابط اللطيف (Slug)</label>
                  <input
                    type="text"
                    value={formState.slug || ''}
                    onChange={(e) => setFormState({ ...formState, slug: e.target.value })}
                    placeholder="gold-egypt-report"
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">القالب التحريري</label>
                  <select
                    value={formState.format || 'daily_market_news'}
                    onChange={(e) =>
                      setFormState({ ...formState, format: e.target.value as EditorialFormat })
                    }
                    className={MASTER_UI.input}
                  >
                    {EDITORIAL_FORMATS_META.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.labelAr}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">التصنيف</label>
                  <input
                    type="text"
                    required
                    value={formState.category || ''}
                    onChange={(e) => setFormState({ ...formState, category: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">اللغة</label>
                  <select
                    value={formState.language || 'ar'}
                    onChange={(e) =>
                      setFormState({ ...formState, language: e.target.value as 'ar' | 'en' })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="ar">العربية (ar)</option>
                    <option value="en">الإنجليزية (en)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">حالة النشر</label>
                  <select
                    value={formState.status || 'draft'}
                    onChange={(e) =>
                      setFormState({ ...formState, status: e.target.value as CmsArticleStatus })
                    }
                    className={MASTER_UI.input}
                  >
                    {ALL_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {CMS_STATUS_META[s].labelAr}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#D4D7DE]">الوصف المختصر (Meta / Summary)</label>
                <textarea
                  rows={2}
                  required
                  value={formState.shortDescription || ''}
                  onChange={(e) =>
                    setFormState({ ...formState, shortDescription: e.target.value })
                  }
                  className={MASTER_UI.input}
                />
              </div>

              {/* Rich HTML Body + Toolbar */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="font-bold text-[#D4D7DE]">محتوى المقال (HTML / Rich Text)</label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<h2>عنوان فرعي جديد</h2>')}
                      className={MASTER_UI.btnSubtle}
                    >
                      + H2
                    </button>
                    <button
                      type="button"
                      onClick={() => insertHtmlSnippet('<p>فقرة تحليلية جديدة...</p>')}
                      className={MASTER_UI.btnSubtle}
                    >
                      + فقرة
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertHtmlSnippet('<ul>\n  <li>نقطة بيانات موثقة</li>\n</ul>')
                      }
                      className={MASTER_UI.btnSubtle}
                    >
                      + قائمة
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        insertHtmlSnippet('<strong>نص بارز</strong>')
                      }
                      className={MASTER_UI.btnSubtle}
                    >
                      + عريض
                    </button>
                  </div>
                </div>
                <textarea
                  rows={8}
                  required
                  value={formState.content || ''}
                  onChange={(e) => setFormState({ ...formState, content: e.target.value })}
                  className={`${MASTER_UI.input} font-mono leading-relaxed`}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">الصورة البارزة (URL)</label>
                  <input
                    type="text"
                    value={formState.featuredImage || ''}
                    onChange={(e) => setFormState({ ...formState, featuredImage: e.target.value })}
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">النص البديل للصورة (Alt)</label>
                  <input
                    type="text"
                    value={formState.imageAlt || ''}
                    onChange={(e) => setFormState({ ...formState, imageAlt: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#D4D7DE]">الوسوم (مفصولة بفاصلة)</label>
                  <input
                    type="text"
                    value={formState.tagsText}
                    onChange={(e) => setFormState({ ...formState, tagsText: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
              </div>

              {/* SEO Settings */}
              <div className={`${MASTER_UI.surface} p-4 space-y-3`}>
                <div className="flex items-center gap-2 font-black text-[#F5F6F8]">
                  <Globe className="w-4 h-4" />
                  <span>تحسين محركات البحث والروابط (SEO & Canonical)</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-[#B0B5BF]">عنوان السيو (SEO Title)</label>
                    <input
                      type="text"
                      value={formState.seoTitle || ''}
                      onChange={(e) => setFormState({ ...formState, seoTitle: e.target.value })}
                      className={MASTER_UI.input}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-[#B0B5BF]">الرابط الأساسي (Canonical URL)</label>
                    <input
                      type="text"
                      value={formState.canonicalUrl || ''}
                      onChange={(e) => setFormState({ ...formState, canonicalUrl: e.target.value })}
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">الوصف التعريفي (Meta Description)</label>
                  <input
                    type="text"
                    value={formState.metaDescription || ''}
                    onChange={(e) =>
                      setFormState({ ...formState, metaDescription: e.target.value })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
              </div>

              {/* Internal Links & Source Refs */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className={`${MASTER_UI.surface} p-3.5 space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#F5F6F8] flex items-center gap-1.5">
                      <Link2 className="w-3.5 h-3.5" />
                      <span>الروابط الداخلية</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({
                          ...p,
                          internalLinks: [...(p.internalLinks || []), { label: '', path: '/' }],
                        }))
                      }
                      className={MASTER_UI.btnSubtle}
                    >
                      + إضافة رابط
                    </button>
                  </div>
                  {(formState.internalLinks || []).map((lnk, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="نص الرابط"
                        value={lnk.label}
                        onChange={(e) => {
                          const next = [...(formState.internalLinks || [])];
                          next[idx] = { ...next[idx], label: e.target.value };
                          setFormState({ ...formState, internalLinks: next });
                        }}
                        className={MASTER_UI.input}
                      />
                      <input
                        type="text"
                        placeholder="/gold-prices/egypt"
                        value={lnk.path}
                        onChange={(e) => {
                          const next = [...(formState.internalLinks || [])];
                          next[idx] = { ...next[idx], path: e.target.value };
                          setFormState({ ...formState, internalLinks: next });
                        }}
                        className={`${MASTER_UI.input} font-mono`}
                      />
                    </div>
                  ))}
                </div>

                <div className={`${MASTER_UI.surface} p-3.5 space-y-2`}>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-[#F5F6F8] flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5" />
                      <span>المصادر المرجعية</span>
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setFormState((p) => ({
                          ...p,
                          sourceReferences: [
                            ...(p.sourceReferences || []),
                            { name: '', url: 'https://', verified: true },
                          ],
                        }))
                      }
                      className={MASTER_UI.btnSubtle}
                    >
                      + إضافة مصدر
                    </button>
                  </div>
                  {(formState.sourceReferences || []).map((ref, idx) => (
                    <div key={idx} className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="اسم المصدر"
                        value={ref.name}
                        onChange={(e) => {
                          const next = [...(formState.sourceReferences || [])];
                          next[idx] = { ...next[idx], name: e.target.value };
                          setFormState({ ...formState, sourceReferences: next });
                        }}
                        className={MASTER_UI.input}
                      />
                      <input
                        type="text"
                        placeholder="https://..."
                        value={ref.url}
                        onChange={(e) => {
                          const next = [...(formState.sourceReferences || [])];
                          next[idx] = { ...next[idx], url: e.target.value };
                          setFormState({ ...formState, sourceReferences: next });
                        }}
                        className={`${MASTER_UI.input} font-mono`}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="flex items-center gap-2 cursor-pointer text-[#D4D7DE] font-bold">
                  <input
                    type="checkbox"
                    checked={Boolean(formState.isFeatured)}
                    onChange={(e) => setFormState({ ...formState, isFeatured: e.target.checked })}
                  />
                  <span>مقال مميز بالرئيسية</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer text-[#D4D7DE] font-bold">
                  <input
                    type="checkbox"
                    checked={Boolean(formState.isUrgent)}
                    onChange={(e) => setFormState({ ...formState, isUrgent: e.target.checked })}
                  />
                  <span>خبر عاجل (شريط الأخبار)</span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className={MASTER_UI.btnSecondary}
                >
                  إلغاء
                </button>
                <button type="submit" disabled={saving} className={MASTER_UI.btnGold}>
                  <span>{saving ? 'جارٍ الحفظ...' : editingId ? 'حفظ التعديلات' : 'إنشاء المقال'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {previewArticle && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-3xl w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#111115]">
              <div className="flex items-center gap-2">
                <Eye className="w-4 h-4 text-[#D4D7DE]" />
                <span className="text-sm font-black text-[#F5F6F8]">معاينة المقال التحريرية</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewArticle(null)}
                className="p-1.5 rounded-lg bg-[#17171D] text-[#B0B5BF] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
                  {CMS_STATUS_META[previewArticle.status]?.labelAr || previewArticle.status}
                </span>
                <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-white/10 text-[#B0B5BF] font-mono">
                  {previewArticle.format} • {previewArticle.language.toUpperCase()}
                </span>
                {previewArticle.qualityChecks && (
                  <span className="px-2.5 py-1 rounded-full bg-[#111115] border border-white/10 text-[#F5F6F8] font-mono">
                    Quality Gate: {previewArticle.qualityChecks.score}/100
                  </span>
                )}
              </div>

              <h1 className="text-lg font-black text-[#F5F6F8]">{previewArticle.title}</h1>
              <p className="text-xs text-[#D4D7DE] leading-relaxed bg-[#111115] p-3.5 rounded-xl border border-white/10">
                {previewArticle.shortDescription}
              </p>

              <div
                className="prose prose-invert max-w-none text-xs leading-relaxed text-[#E5E7EC] space-y-3"
                dangerouslySetInnerHTML={{
                  __html: sanitizePreviewHtml(previewArticle.content),
                }}
              />

              {previewArticle.sourceReferences?.length > 0 && (
                <div className={`${MASTER_UI.surface} p-3.5 space-y-1.5`}>
                  <div className="font-black text-[#F5F6F8]">المصادر المرجعية الموثقة</div>
                  {previewArticle.sourceReferences.map((ref, idx) => (
                    <div key={idx} className="text-[11px] text-[#B0B5BF] font-mono">
                      • {ref.name} — {ref.url}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Schedule Modal */}
      {scheduleTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <form
            onSubmit={handleConfirmSchedule}
            className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <Clock className="w-4 h-4" />
                <span>جدولة نشر المقال</span>
              </h3>
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className="text-[#8A8F99] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#B0B5BF] line-clamp-2">{scheduleTarget.title}</p>
            <input
              type="datetime-local"
              required
              value={scheduleIso}
              onChange={(e) => setScheduleIso(e.target.value)}
              className={`${MASTER_UI.input} font-mono`}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setScheduleTarget(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد الجدولة
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Reject Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <form
            onSubmit={handleConfirmReject}
            className="bg-[#0A0A0D] border border-white/15 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F6F8]">رفض المقال وتسجيل السبب</h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="text-[#8A8F99] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[#B0B5BF] line-clamp-2">{rejectTarget.title}</p>
            <textarea
              rows={3}
              required
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="اكتب سبب الرفض أو التعديلات المطلوبة من المحرر..."
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد الرفض
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
