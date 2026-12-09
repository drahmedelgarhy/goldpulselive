import React, { useState, useEffect, useRef } from'react';
import {
  Newspaper,
  Plus,
  Edit3,
  Trash2,
  Search,
  Check,
  Eye,
  Globe,
  Archive,
  Copy,
  RotateCcw,
  Crosshair,
  Share2,
  History,
  FileText,
  Filter,
  CheckSquare,
  Square,
  Download,
  X,
  ExternalLink,
  Tag,
  ShieldAlert,
  UserCheck,
  Layers,
  ArrowUpRight,
  Code,
  Upload,
  Star,
  Zap,
  Calendar,
  Image as ImageIcon,
  RefreshCw,
  FileCode,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Loader2
} from'lucide-react';
import { NewsItem, NewsStatus, NewsSourceType, NewsVersion, NewsActivityLog, NewsSeoData } from'../../../types';
import { newsService, NewsFilters } from'../../../services/newsService';
import { adminService } from'../../../services/adminService';
import { PublicNewsDetailPage } from'../../news/PublicNewsDetailPage';
import { NewsRichEditor } from'../news/NewsRichEditor';
import { generateSlug } from'../../../utils/slugUtils';

interface NewsCmsViewProps {
  onSuccessToast: (msg: string) => void;
  userRole?:'viewer' |'editor' |'publisher' |'admin' |'super_admin';
}

export const NewsCmsView: React.FC<NewsCmsViewProps> = ({ onSuccessToast, userRole ='super_admin' }) => {
  const [newsList, setNewsList] = useState<NewsItem[]>(() => newsService.getNews({ includeDeleted: true }));
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Filter States
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<NewsStatus |'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceTypeFilter, setSourceTypeFilter] = useState<NewsSourceType |'all'>('all');
  const [languageFilter, setLanguageFilter] = useState<'ar' |'en' |'all'>('all');
  const [showArchived, setShowArchived] = useState(false);

  // Modal & Edit States
  const [editingItem, setEditingItem] = useState<Partial<NewsItem> | null>(null);
  const [activeTabModal, setActiveTabModal] = useState<'content' |'media' |'seo' |'workflow'>('content');
  const [detailItem, setDetailItem] = useState<NewsItem | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<'meta' |'history' |'versions' |'schema'>('meta');
  const [previewSlug, setPreviewSlug] = useState<string | null>(null);

  // Delete Confirmation Modal States
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<NewsItem | null>(null);
  const [showBulkDeleteModal, setShowBulkDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Cover Image Upload State
  const [isUploadingCover, setIsUploadingCover] = useState(false);
  const coverInputRef = useRef<HTMLInputElement>(null);

  // Permissions
  const canDelete = userRole ==='admin' || userRole ==='super_admin';

  // Categories and Subcategories
  const categories = newsService.getCategories();
  const subcategories = editingItem?.category ? newsService.getSubcategories(editingItem.category) : [];

  // Sync news list from service
  const refreshList = () => {
    const filters: NewsFilters = {
      search,
      status: statusFilter,
      category: categoryFilter,
      sourceType: sourceTypeFilter,
      language: languageFilter,
      includeDeleted: showArchived
    };
    setNewsList(newsService.getNews(filters));
  };

  useEffect(() => {
    refreshList();
    const unsub = newsService.subscribe(refreshList);
    return () => unsub();
  }, [search, statusFilter, categoryFilter, sourceTypeFilter, languageFilter, showArchived]);

  // Handle Cover Image Upload to Server Storage
  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate image format
    const validTypes = ['image/jpeg','image/png','image/webp','image/jpg'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      alert('عذراً، نوع الملف غير مدعوم. يرجى اختيار صورة بصيغة JPG, JPEG, PNG, أو WEBP.');
      return;
    }

    setIsUploadingCover(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const base64Data = event.target?.result as string;

        const response = await fetch('/api/upload', {
          method:'POST',
          headers: {
'Content-Type':'application/json',
            ...adminService.getAuthHeaders(),
          },
          body: JSON.stringify({
            fileData: base64Data,
            fileName: file.name,
            mimeType: file.type,
            folder:'news_covers'
          })
        });

        const data = await response.json();
        if (data.success && data.url) {
          setEditingItem((prev) => ({
            ...prev,
            imageUrl: data.url,
            thumbnailUrl: data.url
          }));
          onSuccessToast('تم رفع صورة المقال بنجاح وحفظها بالسيرفر');
        } else {
          alert('فشل رفع الصورة:' + (data.error ||'خطأ غير معروف أثناء الرفع'));
        }
        setIsUploadingCover(false);
      };
      reader.readAsDataURL(file);
    } catch (err: any) {
      alert('حدث خطأ في الاتصال بالسيرفر أثناء رفع الصورة');
      setIsUploadingCover(false);
    }
  };

  // Selection logic
  const toggleSelectAll = () => {
    if (selectedIds.length === newsList.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(newsList.map((n) => n.id));
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  // Article Action Handlers
  const handleCreateNew = () => {
    const initialTitle ='';
    const initialSlug ='';
    const defaultCat = categories[0]?.id ||'gold';
    const defaultCatLabel = categories[0]?.nameAr ||'أخبار الذهب';

    setEditingItem({
      titleAr:'',
      titleEn:'',
      summaryAr:'',
      summaryEn:'',
      contentAr:'',
      contentEn:'',
      category: defaultCat,
      categoryLabelAr: defaultCatLabel,
      categoryLabelEn: categories[0]?.nameEn ||'Gold Markets',
      subcategory:'',
      status:'draft',
      sourceType:'manual',
      author:'فريق تحرير GoldPulse Live',
      authorRole:'محرر أسواق مالية',
      imageUrl:'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=800&q=80',
      isUrgent: false,
      isFeatured: false,
      seo: {
        metaTitleAr:'',
        metaTitleEn:'',
        metaDescriptionAr:'',
        metaDescriptionEn:'',
        keywordsAr: ['ذهب','تداول','أسعار الذهب','اقتصاد'],
        keywordsEn: ['gold','forex','economy','trading'],
        canonicalUrl:'',
        ogTitleAr:'',
        ogTitleEn:'',
        ogDescriptionAr:'',
        ogDescriptionEn:'',
        ogImage:'',
        twitterCard:'summary_large_image',
        schemaJsonLd: {},
        sitemapIndexed: true,
        rssIncluded: true
      }
    });
    setActiveTabModal('content');
  };

  const handleSaveArticle = (targetStatus?: NewsStatus) => {
    if (!editingItem) return;

    if (!editingItem.titleAr || !editingItem.titleAr.trim()) {
      alert('يرجى كتابة عنوان المقال باللغة العربية أولاً.');
      return;
    }

    const statusToSave = targetStatus || editingItem.status ||'draft';
    const slugAr = editingItem.slugAr || generateSlug(editingItem.titleAr,'ar');
    const slugEn = editingItem.slugEn || generateSlug(editingItem.titleEn || editingItem.titleAr,'en');

    // Generate canonical URL & SEO defaults if empty
    const canonicalUrl = editingItem.seo?.canonicalUrl ||`https://goldpulselive.com/news/${slugAr}`;
    const seoData: NewsSeoData = {
      metaTitleAr: editingItem.seo?.metaTitleAr || editingItem.titleAr,
      metaTitleEn: editingItem.seo?.metaTitleEn || editingItem.titleEn || editingItem.titleAr,
      metaDescriptionAr: editingItem.seo?.metaDescriptionAr || editingItem.summaryAr ||'',
      metaDescriptionEn: editingItem.seo?.metaDescriptionEn || editingItem.summaryEn ||'',
      keywordsAr: editingItem.seo?.keywordsAr || ['ذهب','أسعار الذهب','بورصة','اقتصاد'],
      keywordsEn: editingItem.seo?.keywordsEn || ['gold','prices','markets'],
      canonicalUrl,
      ogTitleAr: editingItem.seo?.ogTitleAr || editingItem.titleAr,
      ogTitleEn: editingItem.seo?.ogTitleEn || editingItem.titleEn || editingItem.titleAr,
      ogDescriptionAr: editingItem.seo?.ogDescriptionAr || editingItem.summaryAr ||'',
      ogDescriptionEn: editingItem.seo?.ogDescriptionEn || editingItem.summaryEn ||'',
      ogImage: editingItem.seo?.ogImage || editingItem.imageUrl ||'',
      twitterCard:'summary_large_image',
      schemaJsonLd: {
'@context':'https://schema.org',
'@type':'NewsArticle',
'headline': editingItem.titleAr,
'image': [editingItem.imageUrl],
'datePublished': editingItem.publishedAt || new Date().toISOString(),
'dateModified': new Date().toISOString(),
'author': {
'@type':'Person',
'name': editingItem.author ||'GoldPulse Live Team'
        }
      },
      sitemapIndexed: true,
      rssIncluded: true
    };

    const payload: Partial<NewsItem> = {
      ...editingItem,
      status: statusToSave,
      slugAr,
      slugEn,
      publishedAt: statusToSave ==='published' ? (editingItem.publishedAt || new Date().toISOString()) : editingItem.publishedAt,
      seo: seoData
    };

    if (editingItem.id) {
      newsService.updateNews(editingItem.id, payload,'محرر الإدارة (Admin)');
      onSuccessToast('تم تحديث بيانات المقال وتحديثها بالكامل');
    } else {
      newsService.addNews(payload,'محرر الإدارة (Admin)');
      onSuccessToast('تم إنشاء المقال ونشره في نظام الإدارة بنجاح');
    }

    setEditingItem(null);
    refreshList();
  };

  const handlePublish = (id: string) => {
    newsService.changeStatus(id,'published','ناشر الإدارة');
    onSuccessToast('تم نشر المقال مباشرة على الموقع');
    refreshList();
  };

  const handleUnpublish = (id: string) => {
    newsService.changeStatus(id,'draft','ناشر الإدارة');
    onSuccessToast('تم إلغاء النشر وتحويل المقال لمسودة');
    refreshList();
  };

  const handleArchive = (id: string) => {
    newsService.changeStatus(id,'archived','مدير النظام');
    onSuccessToast('تم أرشفة المقال بنجاح');
    refreshList();
  };

  const handleDuplicate = (id: string) => {
    newsService.duplicateNews(id,'مدير المحتوى');
    onSuccessToast('تم إنشاء نسخة طبق الأصل من المقال بنجاح');
    refreshList();
  };

  const handleDeleteClick = (item: NewsItem) => {
    if (!canDelete) {
      alert('عذراً، تقتصر صلاحية حذف المقالات على مدراء النظام والمسؤولين فقط (Admin / Super Admin). المحررون ليس لديهم صلاحية الحذف.');
      return;
    }
    setDeleteError(null);
    setDeleteConfirmItem(item);
  };

  const handleConfirmPermanentDelete = async () => {
    if (!deleteConfirmItem) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await newsService.deleteNewsPermanently(
        deleteConfirmItem.id,
        userRole,
'مدير النظام'
      );

      if (res.success) {
        onSuccessToast('تم حذف المقال نهائياً وإزالة صوره المرفوعة من السيرفر بنجاح');
        setSelectedIds((prev) => prev.filter((i) => i !== deleteConfirmItem.id));
        setDeleteConfirmItem(null);
        refreshList();
      } else {
        setDeleteError(res.error ||'حدث خطأ غير متوقع أثناء عملية الحذف.');
      }
    } catch (err: any) {
      setDeleteError(err.message ||'فشل الاتصال بالسيرفر أثناء الحذف.');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestoreVersion = (versionNum: number) => {
    if (!detailItem) return;
    if (confirm(`هل ترغب في استعادة المحتوى من الإصدار رقم (#${versionNum})؟`)) {
      newsService.restoreVersion(detailItem.id, versionNum,'مدير المحتوى');
      onSuccessToast(`تمت استعادة الإصدار رقم (#${versionNum}) بنجاح`);
      setDetailItem(null);
      refreshList();
    }
  };

  // Bulk Operations
  const handleBulkPublish = () => {
    newsService.bulkUpdateStatus(selectedIds,'published','الناشر العام');
    onSuccessToast(`تم نشر (${selectedIds.length}) مقال بنجاح`);
    setSelectedIds([]);
    refreshList();
  };

  const handleBulkArchive = () => {
    newsService.bulkUpdateStatus(selectedIds,'archived','مدير الأرشيف');
    onSuccessToast(`تم أرشفة (${selectedIds.length}) مقال بنجاح`);
    setSelectedIds([]);
    refreshList();
  };

  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      alert('عذراً، تقتصر صلاحية حذف المقالات على مدراء النظام والمسؤولين فقط (Admin / Super Admin).');
      return;
    }
    if (selectedIds.length === 0) return;
    setDeleteError(null);
    setShowBulkDeleteModal(true);
  };

  const handleConfirmBulkDelete = async () => {
    if (selectedIds.length === 0) return;

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await newsService.bulkPermanentDelete(
        selectedIds,
        userRole,
'مدير النظام'
      );

      if (res.success) {
        onSuccessToast(`تم حذف (${res.deletedCount}) مقال نهائياً وتنظيف صورها بالسيرفر بنجاح`);
        setSelectedIds([]);
        setShowBulkDeleteModal(false);
        refreshList();
      } else {
        setDeleteError(res.error ||'حدث خطأ أثناء تنفيذ الحذف الجماعي.');
      }
    } catch (err: any) {
      setDeleteError(err.message ||'فشل الاتصال بالسيرفر أثناء الحذف الجماعي.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Render Status Badge
  const renderStatusBadge = (status: NewsStatus) => {
    switch (status) {
      case'published':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1">� مباشر بالرئيسية</span>;
      case'draft':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1">� مسودة</span>;
      case'scheduled':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#111115] text-[#F5F6F8] border border-white/15 flex items-center gap-1">⏰ مجدول للنشر</span>;
      case'archived':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-gray-500/15 text-gray-400 border border-gray-500/30 flex items-center gap-1">� مؤرشف</span>;
      case'under_review':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#111115] text-[#F5F6F8] border border-white/15 flex items-center gap-1">� قيد المراجعة</span>;
      case'approved':
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-[#111115] text-[#F5F6F8] border border-white/15 flex items-center gap-1">✅ معتمد</span>;
      default:
        return<span className="px-2.5 py-1 rounded-xl text-[10px] font-black bg-gray-500/15 text-gray-400 border border-gray-500/30">{status}</span>;
    }
  };

  return (
    <div className="space-y-6 dir-rtl font-sans text-right">
      {/* Hidden File Input for Cover Image */}
      <input
        type="file"
        ref={coverInputRef}
        onChange={handleCoverUpload}
        accept="image/jpeg,image/png,image/webp,image/jpg"
        className="hidden"
      />

      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0A0A0D] via-[#0A0A0D] to-slate-950 border border-white/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-2xl relative overflow-hidden">
        <div className="space-y-1 z-10">
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8]">
              <Newspaper className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                <span>نظام إدارة الأخبار والتحليلات الاصطلاحي (CMS Engine)</span>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 font-mono">v3.5 Live</span>
              </h1>
              <p className="text-xs text-gray-400 font-medium">
                تحكم كامل بالمقالات والتحليلات، رفع الصور إلى السيرفر، الأقسام الديناميكية، الـ SEO، ونشر فوري بالرئيسية.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 z-10">
          <button
            onClick={handleCreateNew}
            className="px-5 py-3 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 transition flex items-center gap-2 shadow-lg shadow-black/40 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>كتابة مقال جديد</span>
          </button>
        </div>
      </div>

      {/* Live Statistics Summary Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[10px] font-bold text-gray-400 block">إجمالي المقالات</span>
            <span className="text-lg font-black text-white font-mono">{newsList.length}</span>
          </div>
          <span className="p-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15">
            <Newspaper className="w-4 h-4" />
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[10px] font-bold text-gray-400 block">المباشرة (Published)</span>
            <span className="text-lg font-black text-[#F5F6F8] font-mono">
              {newsList.filter((n) => n.status ==='published').length}
            </span>
          </div>
          <span className="p-2 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
            <CheckCircle2 className="w-4 h-4" />
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[10px] font-bold text-gray-400 block">المسودات (Drafts)</span>
            <span className="text-lg font-black text-[#F5F6F8] font-mono">
              {newsList.filter((n) => n.status ==='draft').length}
            </span>
          </div>
          <span className="p-2 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
            <Clock className="w-4 h-4" />
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between shadow-md">
          <div>
            <span className="text-[10px] font-bold text-gray-400 block">إجمالي المشاهدات</span>
            <span className="text-lg font-black text-[#F5F6F8] font-mono">
              {newsList.reduce((acc, curr) => acc + (curr.views || 0), 0)}
            </span>
          </div>
          <span className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8] border border-white/15">
            <Eye className="w-4 h-4" />
          </span>
        </div>
      </div>

      {/* Filter and Search Control Panel */}
      <div className="p-5 rounded-3xl bg-[#0A0A0D] border border-white/15 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Input */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 absolute right-3.5 top-3 text-gray-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالعنوان، الكاتب، المحتوى، أو الكلمات..."
              className="w-full pr-10 pl-4 py-2.5 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          {/* Status Filter */}
          <div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="all">كل الحالات (All Statuses)</option>
              <option value="published">منشور مباشر (Published)</option>
              <option value="draft">مسودة (Draft)</option>
              <option value="scheduled">مجدول (Scheduled)</option>
              <option value="archived">مؤرشف (Archived)</option>
            </select>
          </div>

          {/* Category Filter */}
          <div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full px-3 py-2.5 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="all">جميع الأقسام الديناميكية</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nameAr}
                </option>
              ))}
            </select>
          </div>

          {/* Source Type Filter */}
          <div>
            <select
              value={sourceTypeFilter}
              onChange={(e) => setSourceTypeFilter(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="all">كل المصادر (AI & Manual)</option>
              <option value="manual">تحرير بشري (Manual Editor)</option>
              <option value="ai_generated">ذكاء اصطناعي (AI Generated)</option>
            </select>
          </div>
        </div>

        {/* Batch Operations Bar */}
        {selectedIds.length > 0 && (
          <div className="p-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex flex-wrap items-center justify-between gap-3 animate-fadeIn">
            <span className="text-xs font-bold text-[#F5F6F8]">
              تم تحديد ({selectedIds.length}) مقال للعمليات الجماعية:
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={handleBulkPublish}
                className="px-3 py-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold hover:bg-[#17171D] flex items-center gap-1 cursor-pointer"
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>نشر المحدد</span>
              </button>
              <button
                onClick={handleBulkArchive}
                className="px-3 py-1.5 rounded-xl bg-gray-500/20 text-gray-300 border border-gray-500/30 text-xs font-bold hover:bg-gray-500/30 flex items-center gap-1 cursor-pointer"
              >
                <Archive className="w-3.5 h-3.5" />
                <span>أرشفة المحدد</span>
              </button>
              <button
                onClick={handleBulkDeleteClick}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer ${
                  canDelete
                    ?'bg-[#111115] text-[#D4D7DE] border border-white/15 hover:bg-[#17171D]'
                    :'bg-gray-800 text-gray-500 border border-gray-700 cursor-not-allowed opacity-60'
                }`}
                title={canDelete ?'حذف المقالات المحددة نهائياً' :'تقتصر صلاحية الحذف على المدراء فقط'}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>حذف المحدد ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* News Table / List Grid */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/15 overflow-hidden shadow-xl">
        {/* Table Header */}
        <div className="p-4 bg-[#050506] border-b border-white/15 flex items-center justify-between text-xs font-extrabold text-gray-400">
          <div className="flex items-center gap-3">
            <button
              onClick={toggleSelectAll}
              className="p-1 text-gray-400 hover:text-white cursor-pointer"
              title="تحديد الكل"
            >
              {selectedIds.length === newsList.length && newsList.length > 0 ? (
                <CheckSquare className="w-4 h-4 text-[#F5F6F8]" />
              ) : (
                <Square className="w-4 h-4" />
              )}
            </button>
            <span>المقال والمعلومات الأساسية ({newsList.length})</span>
          </div>
          <span>خيارات التحكم والعمليات</span>
        </div>

        {/* Empty State */}
        {newsList.length === 0 && (
          <div className="p-12 text-center space-y-3">
            <Newspaper className="w-12 h-12 text-gray-600 mx-auto" />
            <p className="text-sm text-gray-400 font-bold">لا توجد أخبار مطابقة لمعايير البحث والمفلترة الحالية.</p>
          </div>
        )}

        {/* Article Rows */}
        <div className="divide-y divide-white/10">
          {newsList.map((item) => {
            const isSelected = selectedIds.includes(item.id);
            return (
              <div
                key={item.id}
                className={`p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 transition-all ${
                  isSelected ?'bg-[#111115] border-r-4 border-r-[#C9A24B]' :'hover:bg-[#050506]/50'
                } ${item.isDeleted ?'opacity-60 bg-[#111115]' :''}`}
              >
                {/* Right Info Section */}
                <div className="flex items-start gap-4 w-full lg:w-auto">
                  {/* Select Checkbox */}
                  <button
                    onClick={() => toggleSelect(item.id)}
                    className="mt-1.5 p-1 text-gray-400 hover:text-white cursor-pointer shrink-0"
                  >
                    {isSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#F5F6F8]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>

                  {/* Cover Thumbnail Image */}
                  <div className="relative w-24 h-20 rounded-2xl overflow-hidden border border-white/15 shrink-0 bg-[#050506]">
                    <img
                      src={item.imageUrl}
                      alt={item.titleAr}
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                    {item.isUrgent && (
                      <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded text-[8px] font-black bg-[#17171D] text-white uppercase shadow">
                        عاجل �
                      </span>
                    )}
                    {item.isFeatured && (
                      <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded text-[8px] font-black bg-[#C9A24B] text-[#050506] uppercase shadow flex items-center gap-0.5">
                        <Star className="w-2.5 h-2.5 fill-current" /> مميز
                      </span>
                    )}
                  </div>

                  {/* Title & Meta Info */}
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {renderStatusBadge(item.status)}
                      <span className="text-[10px] font-bold text-[#F5F6F8] bg-[#050506] px-2 py-0.5 rounded border border-white/15">
                        {item.categoryLabelAr || item.category}
                      </span>
                      {item.subcategoryLabelAr && (
                        <span className="text-[10px] font-medium text-gray-400 bg-[#050506] px-2 py-0.5 rounded border border-white/15">
                          {item.subcategoryLabelAr}
                        </span>
                      )}
                      <span className="text-[10px] text-gray-400 font-mono">
                        {item.sourceType ==='ai_generated' ?' AI Agent' :'✍️ محرر بشري'}
                      </span>
                    </div>

                    <h3 className="text-sm font-black text-white hover:text-[#F5F6F8] transition line-clamp-1">
                      {item.titleAr}
                    </h3>
                    <p className="text-xs text-gray-400 line-clamp-1 dir-ltr text-left font-sans">
                      {item.titleEn}
                    </p>

                    <div className="flex flex-wrap items-center gap-4 text-[11px] text-gray-400 font-medium pt-0.5">
                      <span>الكاتب:<strong className="text-gray-200">{item.author}</strong></span>
                      <span>• المشاهدات:<strong className="text-[#F5F6F8] font-mono">{item.views || 0}</strong></span>
                      <span>• التحديث:<span className="font-mono">{new Date(item.updatedAt).toLocaleDateString('ar-EG')}</span></span>
                    </div>
                  </div>
                </div>

                {/* Left Action Buttons Bar */}
                <div className="flex flex-wrap items-center gap-1.5 shrink-0 self-end lg:self-center">
                  {/* Preview Button */}
                  <button
                    onClick={() => setPreviewSlug(item.slugAr)}
                    className="p-2 rounded-xl bg-[#050506] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                    title="معاينة بالموقع"
                  >
                    <Eye className="w-4 h-4" />
                  </button>

                  {/* Edit Article */}
                  <button
                    onClick={() => setEditingItem({ ...item })}
                    className="p-2 rounded-xl bg-[#050506] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                    title="تعديل المقال والـ SEO"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>

                  {/* History & Version Details */}
                  <button
                    onClick={() => {
                      setDetailItem(item);
                      setActiveDetailTab('meta');
                    }}
                    className="p-2 rounded-xl bg-[#050506] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 transition cursor-pointer"
                    title="سجل التعديلات والإصدارات"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  {/* Publish / Unpublish Toggle */}
                  {item.status ==='published' ? (
                    <button
                      onClick={() => handleUnpublish(item.id)}
                      className="p-2 rounded-xl bg-[#17171D] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 transition cursor-pointer"
                      title="إلغاء النشر (تحويل لمسودة)"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      onClick={() => handlePublish(item.id)}
                      className="p-2 rounded-xl bg-[#17171D] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 transition cursor-pointer"
                      title="نشر مباشر بالرئيسية"
                    >
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  )}

                  {/* Duplicate */}
                  <button
                    onClick={() => handleDuplicate(item.id)}
                    className="p-2 rounded-xl bg-[#050506] hover:bg-[#17171D] text-gray-300 border border-white/15 transition cursor-pointer"
                    title="تكرار المقال"
                  >
                    <Copy className="w-4 h-4" />
                  </button>

                  {/* Delete */}
                  <button
                    onClick={() => handleDeleteClick(item)}
                    className={`p-2 rounded-xl transition cursor-pointer ${
                      canDelete
                        ?'bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15'
                        :'bg-gray-800/40 text-gray-600 border border-gray-800 cursor-not-allowed opacity-50'
                    }`}
                    title={canDelete ?'حذف المقال نهائياً من قاعدة البيانات والسيرفر' :'حذف المقال مقتصر على المدراء فقط'}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ======================================================== */}
      {/* EDIT / CREATE MODAL */}
      {/* ======================================================== */}
      {editingItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="max-w-5xl w-full bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-2xl overflow-hidden flex flex-col my-auto max-h-[92vh]">
            {/* Modal Top Bar */}
            <div className="p-5 bg-[#050506] border-b border-white/15 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35">
                  <Edit3 className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-white">
                    {editingItem.id ?`تعديل المقال: ${editingItem.titleAr}` :'إنشاء ونشر مقال جديد'}
                  </h3>
                  <p className="text-[11px] text-gray-400">
                    محرر الشاشات الكامل، رفع الصور للسيرفر، الروابط المباشرة و محركات البحث.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleSaveArticle('draft')}
                  className="px-4 py-2 rounded-xl bg-[#050506] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 text-xs font-bold transition cursor-pointer"
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveArticle('published')}
                  className="px-5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-white text-xs font-black hover:brightness-110 shadow-lg shadow-black/40 transition cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>حفظ ونشر مباشر</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="p-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Tabs Header */}
            <div className="flex items-center gap-1 px-6 pt-3 bg-[#050506] border-b border-white/15">
              <button
                onClick={() => setActiveTabModal('content')}
                className={`px-5 py-2.5 rounded-t-2xl text-xs font-black transition cursor-pointer border-t border-x ${
                  activeTabModal ==='content'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                � المحتوى والنص العربي والإنجليزية
              </button>
              <button
                onClick={() => setActiveTabModal('media')}
                className={`px-5 py-2.5 rounded-t-2xl text-xs font-black transition cursor-pointer border-t border-x ${
                  activeTabModal ==='media'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                �️ الصورة الرئيسية والرفع للسيرفر
              </button>
              <button
                onClick={() => setActiveTabModal('workflow')}
                className={`px-5 py-2.5 rounded-t-2xl text-xs font-black transition cursor-pointer border-t border-x ${
                  activeTabModal ==='workflow'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                🏷️ الأقسام والحالة والتصنيفات
              </button>
              <button
                onClick={() => setActiveTabModal('seo')}
                className={`px-5 py-2.5 rounded-t-2xl text-xs font-black transition cursor-pointer border-t border-x ${
                  activeTabModal ==='seo'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                 إعدادات SEO والروابط (Slug)
              </button>
            </div>

            {/* Modal Main Body */}
            <div className="p-6 overflow-y-auto space-y-6 max-h-[70vh]">
              {/* TAB 1: AR & EN CONTENT */}
              {activeTabModal ==='content' && (
                <div className="space-y-6">
                  {/* Arabic Titles & Summaries */}
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block">المحتوى باللغة العربية (الأساسي):</span>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">عنوان المقال بالعربي:</label>
                      <input
                        type="text"
                        value={editingItem.titleAr ||''}
                        onChange={(e) => {
                          const newTitle = e.target.value;
                          setEditingItem({
                            ...editingItem,
                            titleAr: newTitle,
                            slugAr: generateSlug(newTitle,'ar')
                          });
                        }}
                        placeholder="أدخل عنوان المقال العربي الرئيسي..."
                        className="w-full px-4 py-3 rounded-2xl bg-[#0A0A0D] border border-white/15 text-sm font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">الملخص التنفيذي العربي:</label>
                      <textarea
                        rows={2}
                        value={editingItem.summaryAr ||''}
                        onChange={(e) => setEditingItem({ ...editingItem, summaryAr: e.target.value })}
                        placeholder="ملخص سريع يظهر في بطاقة المقال وفي نتائج البحث..."
                        className="w-full p-3 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">محتوى المقال الكامل والتحليل (Rich Text):</label>
                      <NewsRichEditor
                        value={editingItem.contentAr ||''}
                        onChange={(val) => setEditingItem({ ...editingItem, contentAr: val })}
                      />
                    </div>
                  </div>

                  {/* English Translation Section */}
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block dir-ltr text-left">English Version (Optional / EN):</span>

                    <div className="dir-ltr text-left">
                      <label className="text-xs font-bold text-gray-300 block mb-1">English Title:</label>
                      <input
                        type="text"
                        value={editingItem.titleEn ||''}
                        onChange={(e) => {
                          const newTitle = e.target.value;
                          setEditingItem({
                            ...editingItem,
                            titleEn: newTitle,
                            slugEn: generateSlug(newTitle,'en')
                          });
                        }}
                        placeholder="English title..."
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div className="dir-ltr text-left">
                      <label className="text-xs font-bold text-gray-300 block mb-1">English Summary:</label>
                      <textarea
                        rows={2}
                        value={editingItem.summaryEn ||''}
                        onChange={(e) => setEditingItem({ ...editingItem, summaryEn: e.target.value })}
                        placeholder="English summary..."
                        className="w-full p-3 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div className="dir-ltr text-left">
                      <label className="text-xs font-bold text-gray-300 block mb-1">English Article Content:</label>
                      <NewsRichEditor
                        value={editingItem.contentEn ||''}
                        onChange={(val) => setEditingItem({ ...editingItem, contentEn: val })}
                        placeholder="Write English article content here..."
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: MEDIA & SERVER UPLOAD */}
              {activeTabModal ==='media' && (
                <div className="space-y-6">
                  <div className="p-6 rounded-3xl bg-[#050506] border border-white/15 space-y-5">
                    <div className="flex items-center justify-between border-b border-white/15 pb-4">
                      <div>
                        <h4 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                          <ImageIcon className="w-4 h-4" />
                          <span>رفع وإدارة صورة المقال (Server Storage)</span>
                        </h4>
                        <p className="text-xs text-gray-400">
                          يدعم صيغ JPG, JPEG, PNG, WEBP. يتم الرفع للسيرفر دون فقدان الجودة أو تشويه الصورة.
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => coverInputRef.current?.click()}
                        disabled={isUploadingCover}
                        className="px-5 py-2.5 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 shadow-lg shadow-black/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        <Upload className="w-4 h-4" />
                        <span>{isUploadingCover ?'جاري الرفع للسيرفر...' :'رفع صورة المقال من الجهاز �'}</span>
                      </button>
                    </div>

                    {/* Image Preview Container */}
                    {editingItem.imageUrl ? (
                      <div className="space-y-3">
                        <div className="relative rounded-2xl overflow-hidden border border-white/15 max-h-80 bg-black group shadow-2xl">
                          <img
                            src={editingItem.imageUrl}
                            alt="Cover Preview"
                            className="w-full h-80 object-cover"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent flex items-end justify-between p-4 opacity-100 transition">
                            <span className="text-xs font-mono text-[#F5F6F8] bg-[#0A0A0D]/80 px-3 py-1 rounded-xl border border-[#C9A24B]/35">
                              {editingItem.imageUrl}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => coverInputRef.current?.click()}
                                className="px-3 py-1.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-bold hover:bg-[#C9A24B] transition cursor-pointer"
                              >
                                تغيير الصورة
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingItem({ ...editingItem, imageUrl:'', thumbnailUrl:'' })}
                                className="px-3 py-1.5 rounded-xl bg-[#17171D] text-white text-xs font-bold hover:bg-[#1E1E26] transition cursor-pointer"
                              >
                                حذف الصورة
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => coverInputRef.current?.click()}
                        className="p-12 rounded-2xl border-2 border-dashed border-white/15 hover:border-[#C9A24B]/45 bg-[#0A0A0D]/50 text-center space-y-3 cursor-pointer transition"
                      >
                        <Upload className="w-10 h-10 text-[#F5F6F8] mx-auto animate-bounce" />
                        <div>
                          <p className="text-sm font-bold text-white">اضغط هنا لاختيار صورة المقال من جهازك</p>
                          <p className="text-xs text-gray-500 mt-1">JPG, PNG, WEBP — سيتم توليد رابط دائم وسريع</p>
                        </div>
                      </div>
                    )}

                    {/* Manual Image URL Alternative */}
                    <div className="pt-2 border-t border-white/15">
                      <label className="text-xs font-bold text-gray-400 block mb-1">أو أدخل رابط صورة خارجي مباشرة (URL):</label>
                      <input
                        type="text"
                        value={editingItem.imageUrl ||''}
                        onChange={(e) => setEditingItem({ ...editingItem, imageUrl: e.target.value, thumbnailUrl: e.target.value })}
                        placeholder="https://..."
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white dir-ltr text-left focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: CATEGORIES & WORKFLOW */}
              {activeTabModal ==='workflow' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Category & Subcategory Selection */}
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block">التصنيف والأقسام الديناميكية:</span>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">القسم الرئيسي (Main Category):</label>
                      <select
                        value={editingItem.category ||'gold'}
                        onChange={(e) => {
                          const catId = e.target.value;
                          const selectedObj = categories.find((c) => c.id === catId);
                          setEditingItem({
                            ...editingItem,
                            category: catId,
                            categoryLabelAr: selectedObj?.nameAr || catId,
                            categoryLabelEn: selectedObj?.nameEn || catId,
                            subcategory:''
                          });
                        }}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                      >
                        {categories.map((cat) => (
                          <option key={cat.id} value={cat.id}>
                            {cat.nameAr} ({cat.id})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">القسم الفرعي التلقائي (Subcategory):</label>
                      <select
                        value={editingItem.subcategory ||''}
                        onChange={(e) => {
                          const subId = e.target.value;
                          const selectedSub = subcategories.find((s) => s.id === subId);
                          setEditingItem({
                            ...editingItem,
                            subcategory: subId,
                            subcategoryLabelAr: selectedSub?.nameAr || subId,
                            subcategoryLabelEn: selectedSub?.nameEn || subId
                          });
                        }}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                      >
                        <option value="">-- بدون قسم فرعي محدد --</option>
                        {subcategories.map((sub) => (
                          <option key={sub.id} value={sub.id}>
                            {sub.nameAr} ({sub.nameEn})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">اسم الكاتب / المحرر:</label>
                      <input
                        type="text"
                        value={editingItem.author ||''}
                        onChange={(e) => setEditingItem({ ...editingItem, author: e.target.value })}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>
                  </div>

                  {/* Status & Flags */}
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block">حالة النشر والتمييز:</span>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">حالة المقال (Status):</label>
                      <select
                        value={editingItem.status ||'draft'}
                        onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value as any })}
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                      >
                        <option value="published">منشور مباشر على الموقع (Published)</option>
                        <option value="draft">مسودة قيد التجهيز (Draft)</option>
                        <option value="scheduled">جدولة النشر بوقت محدد (Scheduled)</option>
                        <option value="archived">مؤرشف (Archived)</option>
                      </select>
                    </div>

                    {editingItem.status ==='scheduled' && (
                      <div>
                        <label className="text-xs font-bold text-[#F5F6F8] block mb-1">تاريخ ووقت النشر المجدول:</label>
                        <input
                          type="datetime-local"
                          value={editingItem.scheduledAt ||''}
                          onChange={(e) => setEditingItem({ ...editingItem, scheduledAt: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                    )}

                    {/* Featured & Urgent Toggles */}
                    <div className="space-y-3 pt-2">
                      <div className="p-3.5 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Star className={`w-4 h-4 ${editingItem.isFeatured ?'text-[#F5F6F8] fill-current' :'text-gray-500'}`} />
                          <div>
                            <span className="text-xs font-black text-white block">⭐ مقال مميز (Featured Article)</span>
                            <span className="text-[10px] text-gray-400 block">يظهر في الهيدر الواجهة الرئيسية بالموقع</span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={editingItem.isFeatured || false}
                          onChange={(e) => setEditingItem({ ...editingItem, isFeatured: e.target.checked })}
                          className="w-5 h-5 accent-[#C9A24B] rounded cursor-pointer"
                        />
                      </div>

                      <div className="p-3.5 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Zap className={`w-4 h-4 ${editingItem.isUrgent ?'text-[#D4D7DE] fill-current' :'text-gray-500'}`} />
                          <div>
                            <span className="text-xs font-black text-[#D4D7DE] block">� خبر عاجل (Breaking News)</span>
                            <span className="text-[10px] text-gray-400 block">يظهر في شريط البورصة العاجل أعلى الصفحة</span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={editingItem.isUrgent || false}
                          onChange={(e) => setEditingItem({ ...editingItem, isUrgent: e.target.checked })}
                          className="w-5 h-5 accent-red-600 rounded cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 4: SEO & SLUGS */}
              {activeTabModal ==='seo' && (
                <div className="space-y-6">
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block">عناوين الروابط المباشرة (URL Slugs):</span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-gray-300 block mb-1">الرابط العربي (Slug AR):</label>
                        <input
                          type="text"
                          value={editingItem.slugAr ||''}
                          onChange={(e) => setEditingItem({ ...editingItem, slugAr: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono dir-ltr text-left focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-gray-300 block mb-1">English URL Slug (Slug EN):</label>
                        <input
                          type="text"
                          value={editingItem.slugEn ||''}
                          onChange={(e) => setEditingItem({ ...editingItem, slugEn: e.target.value })}
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono dir-ltr text-left focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
                    <span className="text-xs font-black text-[#F5F6F8] block">بيانات محركات البحث (Meta & SEO Tags):</span>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-bold text-gray-300 block mb-1">عنوان SEO العربي (Meta Title):</label>
                        <input
                          type="text"
                          value={editingItem.seo?.metaTitleAr || editingItem.titleAr ||''}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              seo: { ...(editingItem.seo as any), metaTitleAr: e.target.value }
                            })
                          }
                          className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>

                      <div>
                        <label className="text-xs font-bold text-gray-300 block mb-1">وصف SEO العربي (Meta Description):</label>
                        <textarea
                          rows={2}
                          value={editingItem.seo?.metaDescriptionAr || editingItem.summaryAr ||''}
                          onChange={(e) =>
                            setEditingItem({
                              ...editingItem,
                              seo: { ...(editingItem.seo as any), metaDescriptionAr: e.target.value }
                            })
                          }
                          className="w-full p-3 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">الكلمات المفتاحية (Keywords مفصولة بفاصلة):</label>
                      <input
                        type="text"
                        value={editingItem.seo?.keywordsAr?.join(',') ||''}
                        onChange={(e) =>
                          setEditingItem({
                            ...editingItem,
                            seo: {
                              ...(editingItem.seo as any),
                              keywordsAr: e.target.value.split(',').map((k) => k.trim())
                            }
                          })
                        }
                        placeholder="ذهب, تداول, أسعار الذهب, اقتصاد..."
                        className="w-full px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>
                  </div>

                  {/* Google SERP Live Preview */}
                  <div className="p-5 rounded-2xl bg-[#050506] border border-white/15 space-y-3">
                    <span className="text-xs font-black text-[#F5F6F8] block">معاينة النتيجة في جوجل (Google Search SERP Preview):</span>
                    <div className="p-4 bg-white text-[#050506] rounded-2xl space-y-1 font-sans dir-rtl text-right shadow-lg">
                      <span className="text-[11px] text-[#F5F6F8] block font-mono dir-ltr text-left">
                        https://goldpulselive.com/news/{editingItem.slugAr ||'article-slug'}
                      </span>
                      <h4 className="text-base font-bold text-[#F5F6F8] hover:underline cursor-pointer line-clamp-1">
                        {editingItem.seo?.metaTitleAr || editingItem.titleAr ||'عنوان المقال كما يظهر في محرك جوجل'}
                      </h4>
                      <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                        {editingItem.seo?.metaDescriptionAr || editingItem.summaryAr ||'وصف المقال والملخص الذي سيقرأه المتصفحون في نتائج محركات البحث...'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Bottom Submit Bar */}
            <div className="p-4 bg-[#050506] border-t border-white/15 flex items-center justify-between gap-4">
              <span className="text-xs text-gray-400">
                الحالة الحالية:<strong className="text-[#F5F6F8]">{editingItem.status ||'مسودة'}</strong>
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold transition cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveArticle('draft')}
                  className="px-4 py-2 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 text-xs font-bold transition cursor-pointer"
                >
                  حفظ كمسودة
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveArticle('published')}
                  className="px-6 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-white text-xs font-black hover:brightness-110 shadow-lg shadow-black/40 transition cursor-pointer flex items-center gap-1.5"
                >
                  <ArrowUpRight className="w-4 h-4" />
                  <span>حفظ ونشر مباشر</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* HISTORY & VERSIONS DETAIL MODAL */}
      {/* ======================================================== */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="max-w-3xl w-full bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-2xl overflow-hidden">
            <div className="p-5 bg-[#050506] border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <History className="w-5 h-5 text-[#F5F6F8]" />
                <h3 className="text-sm font-black text-white">سجل الإصدارات والـ SEO: {detailItem.titleAr}</h3>
              </div>
              <button
                onClick={() => setDetailItem(null)}
                className="p-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Detail Tabs Header */}
            <div className="flex items-center gap-1 px-6 pt-3 bg-[#050506] border-b border-white/15">
              <button
                onClick={() => setActiveDetailTab('meta')}
                className={`px-4 py-2.5 rounded-t-2xl text-xs font-black transition border-t border-x cursor-pointer ${
                  activeDetailTab ==='meta'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                البيانات التعريفية
              </button>
              <button
                onClick={() => setActiveDetailTab('versions')}
                className={`px-4 py-2.5 rounded-t-2xl text-xs font-black transition border-t border-x cursor-pointer ${
                  activeDetailTab ==='versions'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                سجل الإصدارات والاستعادة
              </button>
              <button
                onClick={() => setActiveDetailTab('schema')}
                className={`px-4 py-2.5 rounded-t-2xl text-xs font-black transition border-t border-x cursor-pointer ${
                  activeDetailTab ==='schema'
                    ?'bg-[#0A0A0D] text-[#F5F6F8] border-white/15'
                    :'text-gray-400 hover:text-white border-transparent'
                }`}
              >
                JSON-LD Schema
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto text-xs text-gray-300">
              {activeDetailTab ==='meta' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-[#050506] border border-white/15">
                    <div>
                      <span className="text-gray-500 font-bold block">العنوان:</span>
                      <span className="text-white font-bold">{detailItem.titleAr}</span>
                    </div>
                    <div>
                      <span className="text-gray-500 font-bold block">الحالة:</span>
                      {renderStatusBadge(detailItem.status)}
                    </div>
                  </div>
                </div>
              )}

              {activeDetailTab ==='versions' && (
                <div className="space-y-3">
                  {detailItem.versions?.map((ver) => (
                    <div key={ver.versionNumber} className="p-4 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between gap-4">
                      <div>
                        <span className="px-2 py-0.5 rounded text-[10px] font-black bg-[#C9A24B] text-[#050506]">
                          الإصدار #{ver.versionNumber}
                        </span>
                        <h4 className="text-xs font-bold text-white mt-1">{ver.titleAr}</h4>
                        <span className="text-[10px] text-gray-500">بواسطة: {ver.editedBy}</span>
                      </div>
                      <button
                        onClick={() => handleRestoreVersion(ver.versionNumber)}
                        className="px-3 py-2 rounded-xl bg-[#111115] text-[#F5F6F8] border border-white/15 text-xs font-bold hover:bg-[#17171D] flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>استعادة</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {activeDetailTab ==='schema' && (
                <pre className="p-4 rounded-2xl bg-[#050506] border border-white/15 text-[11px] font-mono text-[#F5F6F8] overflow-x-auto dir-ltr text-left">
                  {JSON.stringify(detailItem.seo?.schemaJsonLd || {}, null, 2)}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* SINGLE ARTICLE DELETE CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="max-w-md w-full bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-2xl overflow-hidden text-right font-sans dir-rtl">
            {/* Header */}
            <div className="p-5 bg-gradient-to-r from-[#111115] via-[#050506] to-[#050506] border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-white">تأكيد حذف المقال نهائياً</h3>
                  <p className="text-[11px] text-gray-400">إجراء حساس ودائم (Production Ready Delete)</p>
                </div>
              </div>
              <button
                onClick={() => !isDeleting && setDeleteConfirmItem(null)}
                disabled={isDeleting}
                className="p-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 transition cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <p className="text-sm font-black text-white leading-relaxed">
                هل أنت متأكد من حذف هذا المقال؟
              </p>

              {/* Article Summary Card */}
              <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 flex items-center gap-3">
                {deleteConfirmItem.imageUrl && (
                  <img
                    src={deleteConfirmItem.imageUrl}
                    alt={deleteConfirmItem.titleAr}
                    className="w-16 h-14 rounded-xl object-cover border border-white/15 shrink-0"
                  />
                )}
                <div className="min-w-0 space-y-1">
                  <h4 className="text-xs font-bold text-[#F5F6F8] line-clamp-1">{deleteConfirmItem.titleAr}</h4>
                  <div className="flex items-center gap-2 text-[10px] text-gray-400">
                    <span>القسم: {deleteConfirmItem.categoryLabelAr || deleteConfirmItem.category}</span>
                    <span>•</span>
                    <span>الكاتب: {deleteConfirmItem.author}</span>
                  </div>
                </div>
              </div>

              {/* Notice Box */}
              <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 space-y-1 text-xs text-[#D4D7DE]">
                <div className="flex items-center gap-1.5 font-bold">
                  <AlertTriangle className="w-4 h-4 text-[#D4D7DE] shrink-0" />
                  <span>تنبيه حذف نهائي:</span>
                </div>
                <p className="text-[11px] text-[#D4D7DE] leading-relaxed pr-5">
                  سيتم حذف المقال بالكامل من قاعدة البيانات وإزالة جميع الصور المرفوعة التابعة له من قرص السيرفر (Storage). هذا الإجراء لا يمكن التراجع عنه.
                </p>
              </div>

              {/* Error Box if any */}
              {deleteError && (
                <div className="p-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE]">
                  {deleteError}
                </div>
              )}
            </div>

            {/* Footer Buttons */}
            <div className="p-4 bg-[#050506] border-t border-white/15 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteConfirmItem(null)}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-300 text-xs font-bold border border-white/15 transition cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={handleConfirmPermanentDelete}
                disabled={isDeleting}
                className="px-6 py-2.5 rounded-xl bg-[#17171D] border border-white/20 text-white text-xs font-black hover:brightness-110 shadow-lg shadow-black/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الحذف والتنظيف...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>حذف نهائياً �️</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* BULK DELETE CONFIRMATION MODAL */}
      {/* ======================================================== */}
      {showBulkDeleteModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="max-w-md w-full bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-2xl overflow-hidden text-right font-sans dir-rtl">
            <div className="p-5 bg-gradient-to-r from-[#111115] via-[#050506] to-[#050506] border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="p-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 shrink-0">
                  <ShieldAlert className="w-6 h-6" />
                </span>
                <div>
                  <h3 className="text-sm font-black text-white">تأكيد الحذف الجماعي النهائي</h3>
                  <p className="text-[11px] text-gray-400">حذف عدة مقالات وصورها من السيرفر</p>
                </div>
              </div>
              <button
                onClick={() => !isDeleting && setShowBulkDeleteModal(false)}
                disabled={isDeleting}
                className="p-1.5 rounded-xl bg-gray-800 hover:bg-gray-700 text-gray-300 transition cursor-pointer disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm font-black text-white leading-relaxed">
                هل أنت متأكد من حذف<span className="text-[#D4D7DE] font-mono underline">({selectedIds.length})</span> مقال محدد نهائياً؟
              </p>

              <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 space-y-1 text-xs text-[#D4D7DE]">
                <p className="text-[11px] text-[#D4D7DE] leading-relaxed">
                  سيتم حذف جميع المقالات المختارة من قاعدة البيانات بشكل دائم وإزالة صورها المرفوعة من السيرفر.
                </p>
              </div>

              {deleteError && (
                <div className="p-3 rounded-xl bg-[#111115] border border-white/15 text-xs font-bold text-[#D4D7DE]">
                  {deleteError}
                </div>
              )}
            </div>

            <div className="p-4 bg-[#050506] border-t border-white/15 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBulkDeleteModal(false)}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-[#0A0A0D] hover:bg-[#17171D] text-gray-300 text-xs font-bold border border-white/15 transition cursor-pointer disabled:opacity-50"
              >
                إلغاء
              </button>

              <button
                type="button"
                onClick={handleConfirmBulkDelete}
                disabled={isDeleting}
                className="px-6 py-2.5 rounded-xl bg-[#17171D] border border-white/20 text-white text-xs font-black hover:brightness-110 shadow-lg shadow-black/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isDeleting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>جاري الحذف والتنظيف...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-4 h-4" />
                    <span>حذف الكل نهائياً ({selectedIds.length})</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* PREVIEW MODE OVERLAY */}
      {/* ======================================================== */}
      {previewSlug && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/90 backdrop-blur-lg flex flex-col overflow-y-auto p-4 sm:p-8">
          <div className="max-w-4xl mx-auto w-full space-y-4">
            <div className="flex items-center justify-between bg-[#0A0A0D] p-4 rounded-2xl border border-white/15">
              <span className="text-xs font-extrabold text-[#F5F6F8] flex items-center gap-2">
                <Crosshair className="w-4 h-4 animate-pulse" />
                <span>معاينة المقال بالموقع العام (Live Preview)</span>
              </span>
              <button
                onClick={() => setPreviewSlug(null)}
                className="px-4 py-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 text-xs font-bold hover:bg-[#17171D] cursor-pointer"
              >
                إغلاق المعاينة
              </button>
            </div>
            <PublicNewsDetailPage
              slug={previewSlug}
              isPreviewMode={true}
              onBack={() => setPreviewSlug(null)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
