import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Image as ImageIcon,
  Layers,
  Pause,
  Play,
  RefreshCw,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { MASTER_UI, masterApiFetch } from './masterApiClient';

interface MasterEncyclopediaViewProps {
  onSuccessToast?: (msg: string) => void;
}

const STATUS_BADGE: Record<string, string> = {
  Idea: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30',
  Draft: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  'Quality Review': 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  Approved: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  Scheduled: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
  Published: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
};

export const MasterEncyclopediaView: React.FC<MasterEncyclopediaViewProps> = ({
  onSuccessToast,
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'batches' | 'articles' | 'similarity' | 'images'>('overview');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [overview, setOverview] = useState<any>(null);
  const [batches, setBatches] = useState<any[]>([]);
  const [articles, setArticles] = useState<any[]>([]);
  const [selectedArticle, setSelectedArticle] = useState<any | null>(null);
  const [similarityReport, setSimilarityReport] = useState<any>(null);
  const [needsUpdateReport, setNeedsUpdateReport] = useState<any>(null);
  const [images, setImages] = useState<any[]>([]);

  // Batch Controls
  const [batchCategory, setBatchCategory] = useState<string>('all');
  const [batchCount, setBatchCount] = useState<number>(20);
  const [batchWave, setBatchWave] = useState<string>('1');
  const [batchBusy, setBatchBusy] = useState<boolean>(false);

  // Article Filters & Editor
  const [artCategoryFilter, setArtCategoryFilter] = useState<string>('all');
  const [artStatusFilter, setArtStatusFilter] = useState<string>('all');
  const [artSearch, setArtSearch] = useState<string>('');
  const [editTitle, setEditTitle] = useState<string>('');
  const [editIntro, setEditIntro] = useState<string>('');
  const [editMetaTitle, setEditMetaTitle] = useState<string>('');
  const [editMetaDesc, setEditMetaDesc] = useState<string>('');
  const [editHeroImageId, setEditHeroImageId] = useState<string>('');
  const [scheduleInput, setScheduleInput] = useState<string>('');
  const [regenBusy, setRegenBusy] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<any>('/encyclopedia/overview');
      setOverview(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل بيانات الموسوعة.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadBatches = useCallback(async () => {
    try {
      const res = await masterApiFetch<any>('/encyclopedia/batches');
      setBatches(res.batches || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل دفعات التوليد.');
    }
  }, []);

  const loadArticles = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (artCategoryFilter !== 'all') params.set('categoryId', artCategoryFilter);
      if (artStatusFilter !== 'all') params.set('status', artStatusFilter);
      if (artSearch.trim()) params.set('q', artSearch.trim());
      params.set('limit', '50');
      const res = await masterApiFetch<any>(`/encyclopedia/articles?${params.toString()}`);
      setArticles(res.items || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل مقالات الموسوعة.');
    }
  }, [artCategoryFilter, artStatusFilter, artSearch]);

  const loadSimilarityAndUpdates = useCallback(async () => {
    try {
      const [simRes, updRes] = await Promise.all([
        masterApiFetch<any>('/encyclopedia/similarity-scan?threshold=0.25'),
        masterApiFetch<any>('/encyclopedia/needs-update?maxAgeDays=90'),
      ]);
      setSimilarityReport(simRes);
      setNeedsUpdateReport(updRes);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر فحص التشابه والتحديثات.');
    }
  }, []);

  const loadImages = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (selectedArticle?.id) params.set('articleId', selectedArticle.id);
      const res = await masterApiFetch<any>(`/encyclopedia/images?${params.toString()}`);
      setImages(res.images || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل مكتبة الصور الذكية.');
    }
  }, [selectedArticle?.id]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === 'batches') void loadBatches();
    if (activeTab === 'articles') void loadArticles();
    if (activeTab === 'similarity') void loadSimilarityAndUpdates();
    if (activeTab === 'images') void loadImages();
  }, [activeTab, loadBatches, loadArticles, loadSimilarityAndUpdates, loadImages]);

  const handleSelectArticle = async (id: string) => {
    try {
      const res = await masterApiFetch<any>(`/encyclopedia/articles/${id}`);
      const art = res.article;
      setSelectedArticle(art);
      setEditTitle(art.title || '');
      setEditIntro(art.introduction || '');
      setEditMetaTitle(art.metaTitle || '');
      setEditMetaDesc(art.metaDescription || '');
      setEditHeroImageId(art.heroImageId || '');
      const imgRes = await masterApiFetch<any>(`/encyclopedia/images?articleId=${art.id}`);
      setImages(imgRes.images || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر فتح تفاصيل المقال.');
    }
  };

  const handleStartBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<any>('/encyclopedia/batches/start', {
        method: 'POST',
        body: {
          categoryId: batchCategory,
          count: batchCount,
          waveNumber: batchWave === 'all' ? null : Number(batchWave),
        },
      });
      onSuccessToast?.(res.messageAr || 'تم بدء الدفعة بنجاح');
      await Promise.all([loadBatches(), loadOverview()]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تشغيل الدفعة.');
    } finally {
      setBatchBusy(false);
    }
  };

  const handleSaveEdits = async () => {
    if (!selectedArticle) return;
    try {
      const res = await masterApiFetch<any>(`/encyclopedia/articles/${selectedArticle.id}`, {
        method: 'PATCH',
        body: {
          title: editTitle,
          introduction: editIntro,
          metaTitle: editMetaTitle,
          metaDescription: editMetaDesc,
          heroImageId: editHeroImageId,
        },
      });
      setSelectedArticle(res.article);
      onSuccessToast?.('تم حفظ تعديلات المقال وإعادة تقييم الجودة بنجاح');
      await loadArticles();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ التعديلات.');
    }
  };

  const handleRegeneratePart = async (part: string, sectionIndex = 0) => {
    if (!selectedArticle) return;
    setRegenBusy(`${part}:${sectionIndex}`);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<any>(`/encyclopedia/articles/${selectedArticle.id}/regenerate-part`, {
        method: 'POST',
        body: { part, sectionIndex },
      });
      setSelectedArticle(res.article);
      setEditIntro(res.article.introduction || '');
      setEditMetaTitle(res.article.metaTitle || '');
      setEditMetaDesc(res.article.metaDescription || '');
      onSuccessToast?.(`تمت إعادة توليد (${part}) بنجاح عبر المحرك المحلي`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر إعادة التوليد الجزئي.');
    } finally {
      setRegenBusy(null);
    }
  };

  const handleTransitionStatus = async (nextStatus: string) => {
    if (!selectedArticle) return;
    setErrorMsg(null);
    try {
      const res = await masterApiFetch<any>(`/encyclopedia/articles/${selectedArticle.id}/status`, {
        method: 'PATCH',
        body: {
          status: nextStatus,
          scheduledPublishAt: nextStatus === 'Scheduled' ? scheduleInput : null,
        },
      });
      setSelectedArticle(res.article);
      onSuccessToast?.(`تم تحويل حالة المقال إلى ${nextStatus}`);
      await Promise.all([loadArticles(), loadOverview()]);
    } catch (err: any) {
      setErrorMsg(err?.message || 'رفض انتقال الحالة.');
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#F5F6F8] flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-[#C9A24B]" />
            <span>الموسوعة المالية والاقتصادية الدائمة (Evergreen Knowledge Library)</span>
          </h1>
          <p className="text-xs text-[#B0B5BF] mt-0.5">
            نظام معرفي مستقل بـ 14 قسماً وبوابة جودة مستقلة عن التحقق من الحقائق — المقالات الجديدة Draft افتراضياً دون Auto-Publish.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview', label: 'الخطة والأقسام (14)', icon: Layers },
            { id: 'batches', label: 'توليد الدفعات', icon: Sparkles },
            { id: 'articles', label: 'المسودات والمراجعة', icon: FileText },
            { id: 'similarity', label: 'التشابه والتحديث', icon: Search },
            { id: 'images', label: 'مكتبة الصور الذكية', icon: ImageIcon },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  activeTab === tab.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs font-bold text-rose-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: OVERVIEW & 1000-ARTICLE PLAN */}
      {activeTab === 'overview' && overview && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center">
            {[
              { label: 'قاعدة الأفكار', val: overview.totalTopicsCount },
              { label: 'إجمالي المقالات المولدة', val: overview.totalArticlesCount },
              { label: 'Draft (مسودات)', val: overview.statusCounts?.Draft ?? 0 },
              { label: 'Approved (معتمد)', val: overview.statusCounts?.Approved ?? 0 },
              { label: 'Published (منشور)', val: overview.statusCounts?.Published ?? 0 },
              { label: 'مكتبة الصور (WebP/AVIF)', val: overview.totalImagesCount },
            ].map((k) => (
              <div key={k.label} className={`${MASTER_UI.card} p-3.5`}>
                <div className="text-[10px] text-[#B0B5BF]">{k.label}</div>
                <div className="font-mono text-lg font-black text-[#F5F6F8] mt-1">{k.val}</div>
              </div>
            ))}
          </div>

          <div className={`${MASTER_UI.card} p-5 space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-black text-[#F5F6F8]">خطة الـ 1,000 مقال والدفعة التجريبية الأولى (200 مقال)</h2>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-bold text-emerald-300">
                النشر التلقائي مقفل (Draft Default)
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="text-[#8A8F99] border-b border-white/10">
                    <th className="py-2 text-right">القسم الرئيسي</th>
                    <th className="py-2 text-center">هدف الموجة التجريبية (200)</th>
                    <th className="py-2 text-center">الخطة الكاملة (1,000)</th>
                    <th className="py-2 text-center">المولّد حالياً</th>
                    <th className="py-2 text-center">المنشور</th>
                    <th className="py-2 text-center">أفكار متبقية</th>
                  </tr>
                </thead>
                <tbody>
                  {(overview.categoryBreakdown || []).map((c: any) => (
                    <tr key={c.categoryId} className="border-b border-white/5 text-[#F5F6F8]">
                      <td className="py-2 font-bold">{c.nameAr}</td>
                      <td className="py-2 text-center font-mono">{c.pilotWave1Target}</td>
                      <td className="py-2 text-center font-mono">{c.plannedTarget1000}</td>
                      <td className="py-2 text-center font-mono text-[#C9A24B] font-bold">{c.totalArticles}</td>
                      <td className="py-2 text-center font-mono text-emerald-300">{c.publishedCount}</td>
                      <td className="py-2 text-center font-mono text-[#8A8F99]">{c.topicsRemaining}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BATCH GENERATOR */}
      {activeTab === 'batches' && (
        <div className="space-y-5">
          <form onSubmit={handleStartBatch} className={`${MASTER_UI.card} p-5 space-y-4`}>
            <h2 className="text-sm font-black text-[#F5F6F8]">تشغيل دفعة إنتاج جديدة عبر Ollama / المحرك المحلي</h2>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-[#B0B5BF] mb-1">القسم المستهدف</label>
                <select
                  value={batchCategory}
                  onChange={(e) => setBatchCategory(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                >
                  <option value="all">جميع الأقسام الـ 14 (متوازن)</option>
                  {(overview?.categoryBreakdown || []).map((c: any) => (
                    <option key={c.categoryId} value={c.categoryId}>
                      {c.nameAr} ({c.topicsRemaining} فكرة متاحة)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#B0B5BF] mb-1">الموجة (Wave)</label>
                <select
                  value={batchWave}
                  onChange={(e) => setBatchWave(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                >
                  <option value="1">Wave 1 (الدفعة التجريبية 200)</option>
                  <option value="all">جميع الموجات</option>
                </select>
              </div>
              <div>
                <label className="block text-[#B0B5BF] mb-1">عدد المقالات المطلوب</label>
                <input
                  type="number"
                  min={1}
                  max={200}
                  value={batchCount}
                  onChange={(e) => setBatchCount(Number(e.target.value))}
                  className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-mono"
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  disabled={batchBusy}
                  className={`${MASTER_UI.btnGold} w-full py-2.5 text-xs font-black flex items-center justify-center gap-2`}
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>{batchBusy ? 'جارٍ البدء...' : 'بدء التوليد كمسودات (Draft)'}</span>
                </button>
              </div>
            </div>
          </form>

          <div className={`${MASTER_UI.card} p-5 space-y-3`}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black text-[#F5F6F8]">سجل الدفعات ونقاط الاستئناف (Checkpoints)</h3>
              <button
                type="button"
                onClick={() => void loadBatches()}
                className={`${MASTER_UI.btnSecondary} px-3 py-1.5 text-xs flex items-center gap-1`}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>تحديث</span>
              </button>
            </div>
            {batches.length === 0 ? (
              <div className="text-xs text-[#8A8F99] py-4">لا توجد دفعات منفذة بعد.</div>
            ) : (
              <div className="space-y-2.5">
                {batches.map((b) => (
                  <div key={b.id} className="p-3.5 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#F5F6F8]">{b.id}</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[#C9A24B]">
                          {b.createdArticleIds?.length || 0} / {b.targetTopicIds?.length || 0} مكتمل
                        </span>
                        <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono">
                          {b.status}
                        </span>
                        {b.status === 'running' && (
                          <button
                            type="button"
                            onClick={() => masterApiFetch(`/encyclopedia/batches/${b.id}/pause`, { method: 'POST', body: {} }).then(loadBatches)}
                            className="px-2 py-1 rounded bg-amber-500/20 text-amber-200 text-[10px] cursor-pointer flex items-center gap-1"
                          >
                            <Pause className="w-3 h-3" /> إيقاف مؤقت
                          </button>
                        )}
                        {(b.status === 'paused' || b.status === 'queued') && (
                          <button
                            type="button"
                            onClick={() => masterApiFetch(`/encyclopedia/batches/${b.id}/resume`, { method: 'POST', body: {} }).then(loadBatches)}
                            className="px-2 py-1 rounded bg-emerald-500/20 text-emerald-200 text-[10px] cursor-pointer flex items-center gap-1"
                          >
                            <Play className="w-3 h-3" /> استئناف
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-4 text-[11px] text-[#8A8F99]">
                      <span>متوسط الزمن: {b.resourceTelemetry?.avgLatencyMs || 0} ms</span>
                      <span>أقصى RAM: {b.resourceTelemetry?.peakRssMb || 0} MB</span>
                      <span>Ollama: {b.resourceTelemetry?.ollamaCount || 0}</span>
                      <span>Fallback: {b.resourceTelemetry?.fallbackCount || 0}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ARTICLES REVIEW & PARTIAL REGENERATION */}
      {activeTab === 'articles' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 space-y-3">
            <div className={`${MASTER_UI.card} p-3.5 space-y-2.5 text-xs`}>
              <input
                type="text"
                value={artSearch}
                onChange={(e) => setArtSearch(e.target.value)}
                placeholder="بحث بالعنوان أو Slug أو الكلمة المفتاحية..."
                className="w-full p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
              />
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={artStatusFilter}
                  onChange={(e) => setArtStatusFilter(e.target.value)}
                  className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                >
                  <option value="all">جميع الحالات</option>
                  {['Idea', 'Draft', 'Quality Review', 'Approved', 'Scheduled', 'Published'].map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <select
                  value={artCategoryFilter}
                  onChange={(e) => setArtCategoryFilter(e.target.value)}
                  className="p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                >
                  <option value="all">جميع الأقسام</option>
                  {(overview?.categoryBreakdown || []).map((c: any) => (
                    <option key={c.categoryId} value={c.categoryId}>{c.nameAr}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className={`${MASTER_UI.card} p-3 space-y-2 max-h-[640px] overflow-y-auto`}>
              {articles.length === 0 ? (
                <div className="text-xs text-[#8A8F99] p-4 text-center">لا توجد مقالات مطابقة.</div>
              ) : (
                articles.map((art) => (
                  <button
                    key={art.id}
                    type="button"
                    onClick={() => void handleSelectArticle(art.id)}
                    className={`w-full p-3 rounded-xl text-right border transition-all cursor-pointer space-y-1.5 ${
                      selectedArticle?.id === art.id
                        ? 'bg-[#C9A24B]/10 border-[#C9A24B]/45'
                        : 'bg-[#0C0C0E] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className={`px-2 py-0.5 rounded-full border font-bold ${STATUS_BADGE[art.status] || ''}`}>
                        {art.status}
                      </span>
                      <span className="font-mono text-[#B0B5BF]">
                        Quality {art.qualityReport?.overallScore ?? 0}/100 • {art.wordCount}w
                      </span>
                    </div>
                    <div className="text-xs font-bold text-[#F5F6F8] line-clamp-2">{art.title}</div>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="lg:col-span-7">
            {!selectedArticle ? (
              <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
                اختر مقالاً من القائمة لمراجعة التحقق من الحقائق، تعديل المحتوى والصورة، أو إعادة توليد أجزاء محددة.
              </div>
            ) : (
              <div className={`${MASTER_UI.card} p-5 space-y-4 text-xs`}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
                  <span className={`px-2.5 py-1 rounded-full border font-bold ${STATUS_BADGE[selectedArticle.status] || ''}`}>
                    {selectedArticle.status}
                  </span>
                  <div className="flex items-center gap-2">
                    <a
                      href={`/preview/library/${selectedArticle.slug}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[#F5F6F8] flex items-center gap-1"
                    >
                      <Eye className="w-3.5 h-3.5" /> معاينة
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleSaveEdits()}
                      className={`${MASTER_UI.btnGold} px-3.5 py-1.5 flex items-center gap-1 font-bold`}
                    >
                      <Save className="w-3.5 h-3.5" /> حفظ وإعادة فحص
                    </button>
                  </div>
                </div>

                {/* Quality & Factual Separation Panel */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                    <div className="text-[10px] text-[#8A8F99]">التحقق المستقل من الحقائق</div>
                    <div className="font-bold mt-1 flex items-center gap-1">
                      {selectedArticle.qualityReport?.factualVerification?.passed ? (
                        <><CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /><span className="text-emerald-300">PASSED</span></>
                      ) : (
                        <><XCircle className="w-3.5 h-3.5 text-rose-400" /><span className="text-rose-300">FAILED</span></>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                    <div className="text-[10px] text-[#8A8F99]">السلامة المالية والتوصيات</div>
                    <div className="font-bold mt-1 flex items-center gap-1">
                      {selectedArticle.qualityReport?.financialSafety?.passed ? (
                        <><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /><span className="text-emerald-300">SAFE</span></>
                      ) : (
                        <><XCircle className="w-3.5 h-3.5 text-rose-400" /><span className="text-rose-300">BLOCKED</span></>
                      )}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                    <div className="text-[10px] text-[#8A8F99]">التقييم اللغوي وSEO</div>
                    <div className="font-mono font-black text-sm text-[#C9A24B] mt-0.5">
                      {selectedArticle.qualityReport?.overallScore || 0}/100 ({selectedArticle.wordCount} كلمة)
                    </div>
                  </div>
                </div>

                {/* Inline Editor Fields */}
                <div className="space-y-3">
                  <div>
                    <label className="block text-[#B0B5BF] mb-1">العنوان (H1)</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[#B0B5BF] mb-1">Meta Title</label>
                      <input
                        type="text"
                        value={editMetaTitle}
                        onChange={(e) => setEditMetaTitle(e.target.value)}
                        className="w-full p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                      />
                    </div>
                    <div>
                      <label className="block text-[#B0B5BF] mb-1">الصورة المختارة (Matching Score: {selectedArticle.imageMatchingScore}/100)</label>
                      <select
                        value={editHeroImageId}
                        onChange={(e) => setEditHeroImageId(e.target.value)}
                        className="w-full p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-mono"
                      >
                        <option value={selectedArticle.heroImageId}>{selectedArticle.heroImageId} (الحالية)</option>
                        {images.slice(0, 20).map((img) => (
                          <option key={img.id} value={img.id}>
                            {img.id} ({img.visualArchetype} — Score: {img.matchScoreForArticle ?? '—'})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[#B0B5BF] mb-1">Meta Description</label>
                    <input
                      type="text"
                      value={editMetaDesc}
                      onChange={(e) => setEditMetaDesc(e.target.value)}
                      className="w-full p-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8]"
                    />
                  </div>
                  <div>
                    <label className="block text-[#B0B5BF] mb-1">المقدمة</label>
                    <textarea
                      rows={3}
                      value={editIntro}
                      onChange={(e) => setEditIntro(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] leading-relaxed"
                    />
                  </div>
                </div>

                {/* Partial Regeneration Toolbar */}
                <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                  <div className="font-bold text-[#F5F6F8]">إعادة توليد جزء محدد فقط عبر المحرك المحلي</div>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { p: 'intro', label: 'المقدمة', idx: 0 },
                      { p: 'section', label: 'المحور 1', idx: 0 },
                      { p: 'section', label: 'المحور 3', idx: 2 },
                      { p: 'examples', label: 'الأمثلة التطبيقية', idx: 0 },
                      { p: 'faq', label: 'الأسئلة الشائعة', idx: 0 },
                      { p: 'conclusion', label: 'الخاتمة', idx: 0 },
                      { p: 'seo_metadata', label: 'Meta SEO', idx: 0 },
                    ].map((btn) => (
                      <button
                        key={`${btn.p}-${btn.idx}`}
                        type="button"
                        disabled={Boolean(regenBusy)}
                        onClick={() => void handleRegeneratePart(btn.p, btn.idx)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] text-[#D4D7DE] cursor-pointer"
                      >
                        {regenBusy === `${btn.p}:${btn.idx}` ? '...' : btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Editorial Workflow Transitions */}
                <div className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2.5">
                  <div className="font-bold text-[#F5F6F8]">سير العمل والاعتماد والجدولة</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTransitionStatus('Quality Review')}
                      className="px-3 py-1.5 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-500/35 cursor-pointer"
                    >
                      إرسال للمراجعة (Quality Review)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTransitionStatus('Approved')}
                      className="px-3 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-200 border border-indigo-500/35 cursor-pointer"
                    >
                      اعتماد (Approved)
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleTransitionStatus('Published')}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-500/35 cursor-pointer font-bold"
                    >
                      نشر الآن (Published)
                    </button>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Calendar className="w-3.5 h-3.5 text-[#8A8F99]" />
                    <input
                      type="datetime-local"
                      value={scheduleInput}
                      onChange={(e) => setScheduleInput(e.target.value)}
                      className="p-1.5 rounded-lg bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-mono text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => void handleTransitionStatus('Scheduled')}
                      className="px-3 py-1.5 rounded-lg bg-purple-500/20 text-purple-200 border border-purple-500/35 cursor-pointer"
                    >
                      جدولة النشر (Scheduled)
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SIMILARITY & NEEDS UPDATE */}
      {activeTab === 'similarity' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
          <div className={`${MASTER_UI.card} p-5 space-y-3`}>
            <h2 className="text-sm font-black text-[#F5F6F8]">تقرير التشابه ومنع التكرار (Similarity Audit)</h2>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">المفحوص</div>
                <div className="font-mono font-black text-[#F5F6F8]">{similarityReport?.totalArticlesScanned ?? 0}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">متوسط الأقصى</div>
                <div className="font-mono font-black text-emerald-300">{similarityReport?.avgPairwiseMax ?? 0}</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                <div className="text-[10px] text-[#8A8F99]">تجاوز الحد (0.25)</div>
                <div className="font-mono font-black text-[#C9A24B]">{similarityReport?.flaggedPairsCount ?? 0}</div>
              </div>
            </div>
            {(similarityReport?.flaggedPairs || []).slice(0, 10).map((p: any, i: number) => (
              <div key={i} className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10 flex justify-between gap-2">
                <div className="truncate">{p.articleATitle} ↔ {p.articleBTitle}</div>
                <span className="font-mono text-amber-300 shrink-0">{Math.round(p.similarity * 100)}%</span>
              </div>
            ))}
          </div>

          <div className={`${MASTER_UI.card} p-5 space-y-3`}>
            <h2 className="text-sm font-black text-[#F5F6F8]">
              المقالات المحتاجة إلى مراجعة دورية ({needsUpdateReport?.flaggedCount ?? 0})
            </h2>
            {(needsUpdateReport?.items || []).length === 0 ? (
              <div className="text-[#8A8F99] py-4">جميع المقالات مراجعة حديثاً (أقل من 90 يوماً).</div>
            ) : (
              needsUpdateReport.items.slice(0, 15).map((item: any) => (
                <div key={item.id} className="p-2.5 rounded-xl bg-[#0C0C0E] border border-white/10">
                  <div className="font-bold text-[#F5F6F8]">{item.title}</div>
                  <div className="text-[10px] text-[#8A8F99]">{item.lastReviewedAt} — {item.reason}</div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: SMART IMAGE LIBRARY */}
      {activeTab === 'images' && (
        <div className={`${MASTER_UI.card} p-5 space-y-4`}>
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-black text-[#F5F6F8]">مكتبة الصور المركزية الذكية (WebP + AVIF محلي مرخص)</h2>
            <span className="text-xs font-mono text-[#B0B5BF]">{images.length} صورة مرخصة</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {images.slice(0, 24).map((img) => (
              <div key={img.id} className="p-3 rounded-xl bg-[#0C0C0E] border border-white/10 space-y-2">
                <picture>
                  {img.thumbAvifUrl && <source srcSet={img.thumbAvifUrl} type="image/avif" />}
                  <img
                    src={img.thumbWebpUrl}
                    alt={img.altTextAr}
                    className="w-full h-28 object-cover rounded-lg"
                    loading="lazy"
                  />
                </picture>
                <div className="font-mono text-[10px] text-[#C9A24B] truncate">{img.visualArchetype}</div>
                <div className="text-[11px] font-bold text-[#F5F6F8] line-clamp-1">{img.altTextAr}</div>
                <div className="text-[10px] text-[#8A8F99] flex justify-between">
                  <span>{img.source}</span>
                  <span>الاستخدام: {img.usageHistory?.length || 0}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
