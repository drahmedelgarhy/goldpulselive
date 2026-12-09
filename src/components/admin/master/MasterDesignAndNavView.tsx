import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Eye,
  EyeOff,
  FileCode2,
  GitCompare,
  Grid,
  History,
  Image as ImageIcon,
  List,
  Lock,
  Menu as MenuIcon,
  Palette,
  Plus,
  RefreshCw,
  Replace,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { MASTER_UI, masterApiFetch } from './masterApiClient';
import { AdminBrandingLogoCard } from '../views/AdminBrandingLogoCard';

interface MasterDesignAndNavViewProps {
  initialTab?: 'design' | 'navigation' | 'media';
  onSuccessToast?: (msg: string) => void;
}

export const MasterDesignAndNavView: React.FC<MasterDesignAndNavViewProps> = ({
  initialTab = 'design',
  onSuccessToast,
}) => {
  const [activeTab, setActiveTab] = useState<'design' | 'navigation' | 'media'>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // =========================================================================
  // 1. DESIGN & THEME STATE
  // =========================================================================
  const [designDraft, setDesignDraft] = useState<any>(null);
  const [designLive, setDesignLive] = useState<any>(null);
  const [designSnapshots, setDesignSnapshots] = useState<any[]>([]);
  const [paletteValidation, setPaletteValidation] = useState<{
    valid: boolean;
    rejected: Array<{ token: string; value: string; reason: string }>;
  } | null>(null);
  const [publishSummary, setPublishSummary] = useState('');
  const [diffChanges, setDiffChanges] = useState<string[] | null>(null);
  const [designRestoreConflict, setDesignRestoreConflict] = useState<{
    versionId: string;
    message: string;
  } | null>(null);
  const [designBusy, setDesignBusy] = useState(false);

  // =========================================================================
  // 2. NAVIGATION MANAGER STATE
  // =========================================================================
  const [navConfig, setNavConfig] = useState<any>(null);
  const [allowedRoutes, setAllowedRoutes] = useState<string[]>([]);
  const [navSectionTab, setNavSectionTab] = useState<
    'header' | 'mobile' | 'drawer' | 'footer'
  >('header');
  const [navDestCheckInput, setNavDestCheckInput] = useState('/gold-prices/egypt');
  const [navDestCheckResult, setNavDestCheckResult] = useState<string | null>(null);
  const [navBusy, setNavBusy] = useState(false);

  // =========================================================================
  // 3. MEDIA LIBRARY STATE
  // =========================================================================
  const [mediaAssets, setMediaAssets] = useState<any[]>([]);
  const [mediaViewMode, setMediaViewMode] = useState<'grid' | 'list'>('grid');
  const [mediaSearch, setMediaSearch] = useState('');
  const [mediaFolderFilter, setMediaFolderFilter] = useState('all');
  const [mediaTypeFilter, setMediaTypeFilter] = useState('all');
  const [mediaUnusedOnly, setMediaUnusedOnly] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState<any>(null);
  const [assetUsage, setAssetUsage] = useState<any[] | null>(null);
  const [uploadForm, setUploadForm] = useState<{
    fileName: string;
    url: string;
    folder: string;
    mimeType: string;
    ext: string;
    altAr: string;
    altEn: string;
    captionAr: string;
    base64Data?: string;
    svgContent?: string;
  }>({
    fileName: '',
    url: '',
    folder: 'media',
    mimeType: 'image/webp',
    ext: 'webp',
    altAr: '',
    altEn: '',
    captionAr: '',
  });
  const [replaceModalAsset, setReplaceModalAsset] = useState<any>(null);
  const [replaceUrl, setReplaceUrl] = useState('');
  const [deleteConflict, setDeleteConflict] = useState<{
    asset: any;
    usedIn: any[];
    replacementUrl: string;
  } | null>(null);
  const [mediaBusy, setMediaBusy] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Loaders
  const loadDesign = useCallback(async () => {
    setDesignBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/design');
      setDesignDraft(res.draft);
      setDesignLive(res.live);
      setDesignSnapshots(res.snapshots || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل إعدادات التصميم.');
    } finally {
      setDesignBusy(false);
    }
  }, []);

  const loadNavigation = useCallback(async () => {
    setNavBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/navigation');
      setNavConfig(res.navigation);
      setAllowedRoutes(res.allowedRoutes || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل إعدادات القوائم.');
    } finally {
      setNavBusy(false);
    }
  }, []);

  const loadMedia = useCallback(async () => {
    setMediaBusy(true);
    setErrorMsg(null);
    try {
      if (mediaUnusedOnly) {
        const res = await masterApiFetch('/media/unused');
        setMediaAssets(res.assets || []);
      } else {
        const params = new URLSearchParams();
        if (mediaFolderFilter !== 'all') params.set('folder', mediaFolderFilter);
        if (mediaTypeFilter !== 'all') params.set('type', mediaTypeFilter);
        if (mediaSearch.trim()) params.set('search', mediaSearch.trim());
        const res = await masterApiFetch(`/media?${params.toString()}`);
        setMediaAssets(res.assets || []);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل مكتبة الوسائط.');
    } finally {
      setMediaBusy(false);
    }
  }, [mediaUnusedOnly, mediaFolderFilter, mediaTypeFilter, mediaSearch]);

  useEffect(() => {
    if (activeTab === 'design') void loadDesign();
    if (activeTab === 'navigation') void loadNavigation();
    if (activeTab === 'media') void loadMedia();
  }, [activeTab, loadDesign, loadNavigation, loadMedia]);

  // Design Handlers
  const handleValidatePalette = async (palette: Record<string, string>) => {
    try {
      const res = await masterApiFetch<{
        valid: boolean;
        rejected: Array<{ token: string; value: string; reason: string }>;
      }>('/design/validate-palette', {
        method: 'POST',
        body: { palette },
      });
      setPaletteValidation(res);
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل فحص لوحة الألوان.');
    }
  };

  const handleSaveDesignDraft = async () => {
    if (!designDraft) return;
    setDesignBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/design/draft', {
        method: 'PUT',
        body: designDraft,
      });
      setDesignDraft(res.draft);
      setDesignLive(res.live);
      onSuccessToast?.('تم حفظ مسودة التصميم بنجاح');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تم رفض مسودة التصميم.');
    } finally {
      setDesignBusy(false);
    }
  };

  const handlePublishDesign = async () => {
    setDesignBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/design/publish', {
        method: 'POST',
        body: { summary: publishSummary || 'Published updated Obsidian/Silver/Gold tokens' },
      });
      setPublishSummary('');
      onSuccessToast?.('تم نشر التصميم الحي وتسجيل نسخة جديدة');
      await loadDesign();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر نشر التصميم.');
    } finally {
      setDesignBusy(false);
    }
  };

  const handleDiffDesign = async (versionId: string) => {
    try {
      const res = await masterApiFetch<{ changes: string[] }>(
        `/versions/diff?domain=design&fromId=${encodeURIComponent(versionId)}`
      );
      setDiffChanges(res.changes || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر مقارنة الإصدارات.');
    }
  };

  const handleRestoreDesign = async (versionId: string, force = false) => {
    setErrorMsg(null);
    try {
      await masterApiFetch(`/design/restore/${versionId}`, {
        method: 'POST',
        body: { force },
        confirm: force,
      });
      setDesignRestoreConflict(null);
      onSuccessToast?.('تمت استعادة إصدار التصميم بنجاح');
      await loadDesign();
    } catch (err: any) {
      if (err?.status === 409) {
        setDesignRestoreConflict({ versionId, message: err.message });
      } else {
        setErrorMsg(err?.message || 'تعذر استعادة التصميم.');
      }
    }
  };

  // Navigation Handlers
  const moveNavItem = (listKey: 'headerLinks' | 'mobileBottomNav', idx: number, delta: -1 | 1) => {
    if (!navConfig) return;
    const list = [...(navConfig[listKey] || [])].sort((a: any, b: any) => a.order - b.order);
    const target = idx + delta;
    if (target < 0 || target >= list.length) return;
    if (listKey === 'mobileBottomNav') {
      if (list[idx]?.lockedOrder || list[target]?.lockedOrder || list[idx]?.destination === '/' || list[target]?.destination === '/') {
        setErrorMsg('عنصر الرئيسية (/) مقفل في منتصف شريط الجوال (Order 2) ولا يمكن تغيير موضعه.');
        return;
      }
    }
    const [moved] = list.splice(idx, 1);
    list.splice(target, 0, moved);
    const normalized = list.map((item: any, i: number) => ({ ...item, order: i }));
    setNavConfig({ ...navConfig, [listKey]: normalized });
  };

  const handleValidateNavDest = async () => {
    setNavDestCheckResult(null);
    try {
      const res = await masterApiFetch<{ valid: boolean; reason?: string }>(
        '/navigation/validate',
        { method: 'POST', body: { destination: navDestCheckInput } }
      );
      setNavDestCheckResult(
        res.valid
          ? `صالح ومعتمد: ${navDestCheckInput}`
          : `غير معتمد: ${res.reason || 'خارج النطاق'}`
      );
    } catch (err: any) {
      setNavDestCheckResult(err?.message || 'فشل التحقق');
    }
  };

  const handleSaveNavigation = async () => {
    if (!navConfig) return;
    setNavBusy(true);
    setErrorMsg(null);
    try {
      const res = await masterApiFetch('/navigation', {
        method: 'PUT',
        body: navConfig,
      });
      setNavConfig(res.navigation);
      onSuccessToast?.('تم حفظ إعدادات القوائم والتنقل بنجاح');
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ القوائم.');
    } finally {
      setNavBusy(false);
    }
  };

  // Media Handlers
  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
    if (ext === 'svg' || file.type.includes('svg')) {
      const reader = new FileReader();
      reader.onload = () => {
        const text = String(reader.result || '');
        const b64 = btoa(unescape(encodeURIComponent(text)));
        setUploadForm((prev) => ({
          ...prev,
          fileName: file.name,
          mimeType: 'image/svg+xml',
          ext: 'svg',
          url: `data:image/svg+xml;base64,${b64}`,
          svgContent: text,
          base64Data: undefined,
          altAr: prev.altAr || file.name.replace(/\.[^.]+$/, ''),
        }));
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result || '');
        const base64Data = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
        setUploadForm((prev) => ({
          ...prev,
          fileName: file.name,
          mimeType: file.type || `image/${ext}`,
          ext,
          url: dataUrl,
          base64Data,
          svgContent: undefined,
          altAr: prev.altAr || file.name.replace(/\.[^.]+$/, ''),
        }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleUploadAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadForm.fileName || !uploadForm.url) {
      setErrorMsg('يرجى اختيار ملف أو إدخال اسم الملف ورابطه.');
      return;
    }
    setMediaBusy(true);
    setErrorMsg(null);
    try {
      await masterApiFetch('/media', {
        method: 'POST',
        body: uploadForm,
      });
      setUploadForm({
        fileName: '',
        url: '',
        folder: 'media',
        mimeType: 'image/webp',
        ext: 'webp',
        altAr: '',
        altEn: '',
        captionAr: '',
      });
      onSuccessToast?.('تم رفع وتسجيل الأصل الإعلامي بنجاح');
      await loadMedia();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل تسجيل الأصل الإعلامي.');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleScanUsage = async (asset: any) => {
    setSelectedAsset(asset);
    setAssetUsage(null);
    try {
      const res = await masterApiFetch<{ usedIn: any[] }>(
        `/media/usage?url=${encodeURIComponent(asset.url)}`
      );
      setAssetUsage(res.usedIn || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر فحص استخدام الأصل.');
    }
  };

  const handleUpdateAssetMeta = async () => {
    if (!selectedAsset) return;
    setMediaBusy(true);
    try {
      const res = await masterApiFetch<{ asset: any }>(`/media/${selectedAsset.id}`, {
        method: 'PUT',
        body: {
          fileName: selectedAsset.fileName,
          folder: selectedAsset.folder,
          altAr: selectedAsset.altAr,
          altEn: selectedAsset.altEn,
          captionAr: selectedAsset.captionAr,
        },
      });
      setSelectedAsset(res.asset);
      onSuccessToast?.('تم تحديث بيانات الأصل الإعلامي');
      await loadMedia();
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحديث بيانات الملف.');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleReplaceAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!replaceModalAsset || !replaceUrl.trim()) return;
    setMediaBusy(true);
    try {
      await masterApiFetch(`/media/${replaceModalAsset.id}/replace`, {
        method: 'POST',
        body: { url: replaceUrl.trim() },
      });
      setReplaceModalAsset(null);
      setReplaceUrl('');
      onSuccessToast?.('تم استبدال الملف مع الاحتفاظ بمسار التراجع السابق');
      await loadMedia();
    } catch (err: any) {
      setErrorMsg(err?.message || 'فشل استبدال الملف.');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleDeleteAsset = async (
    asset: any,
    opts?: { replacementUrl?: string; forceConfirm?: boolean }
  ) => {
    setErrorMsg(null);
    try {
      const params = new URLSearchParams();
      if (opts?.replacementUrl) params.set('replacementUrl', opts.replacementUrl);
      if (opts?.forceConfirm) params.set('force', 'true');
      const qs = params.toString() ? `?${params.toString()}` : '';
      await masterApiFetch(`/media/${asset.id}${qs}`, { method: 'DELETE' });
      setDeleteConflict(null);
      if (selectedAsset?.id === asset.id) setSelectedAsset(null);
      onSuccessToast?.('تم حذف الأصل بنجاح');
      await loadMedia();
    } catch (err: any) {
      if (err?.status === 409) {
        setDeleteConflict({
          asset,
          usedIn: err.payload?.usedIn || [],
          replacementUrl: '',
        });
      } else {
        setErrorMsg(err?.message || 'تعذر حذف الملف.');
      }
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-black text-[#F5F6F8]">
            التصميم والقوائم ومكتبة الوسائط الموحدة
          </h1>
          <p className="text-xs text-[#B0B5BF] mt-0.5">
            حوكمة الهوية البصرية (Obsidian / Silver / White / Metallic Gold)، هيكل القوائم، وإدارة الوسائط وكشف التعارضات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('design')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'design' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>التصميم والسمات (#4)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('navigation')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'navigation' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <MenuIcon className="w-4 h-4" />
            <span>القوائم والتنقل (#5)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('media')}
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'media' ? MASTER_UI.pillActive : MASTER_UI.pillInactive
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>مكتبة الوسائط (#6)</span>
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
      {/* TAB 1: DESIGN & THEME MANAGER */}
      {/* ===================================================================== */}
      {activeTab === 'design' && designDraft && (
        <div className="space-y-4">
          <AdminBrandingLogoCard onSuccessToast={onSuccessToast} />
          <div className={`${MASTER_UI.cardGoldBorder} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8]">
              <ShieldCheck className="w-4 h-4" />
              <span>
                قفل الهوية البصرية مفعل: الزخارف والألوان الفاقعة ممنوعة برمجياً (decorativeSparklesAllowed = false)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleValidatePalette(designDraft.activePalette)}
                className={MASTER_UI.btnSecondary}
              >
                فحص اللوحة على الخادم
              </button>
              <button
                type="button"
                disabled={designBusy}
                onClick={() => void handleSaveDesignDraft()}
                className={MASTER_UI.btnSecondary}
              >
                <Save className="w-3.5 h-3.5" />
                <span>حفظ المسودة</span>
              </button>
              <button
                type="button"
                disabled={designBusy}
                onClick={() => void handlePublishDesign()}
                className={MASTER_UI.btnGold}
              >
                <span>نشر التصميم الحي</span>
              </button>
            </div>
          </div>

          {paletteValidation && (
            <div className={`${MASTER_UI.surface} p-3.5 text-xs space-y-1`}>
              <div className="font-black text-[#F5F6F8]">
                {paletteValidation.valid
                  ? 'نتيجة الفحص: جميع رموز الألوان متوافقة مع نظام GoldPulse Live المعتمد.'
                  : 'نتيجة الفحص: تم رصد ألوان غير معتمدة!'}
              </div>
              {paletteValidation.rejected?.map((r, i) => (
                <div key={i} className="text-[11px] text-[#B0B5BF] font-mono">
                  • {r.token} = {r.value}: {r.reason}
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Palette Tokens */}
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              <h2 className="text-sm font-black text-[#F5F6F8] border-b border-white/10 pb-2">
                رموز الألوان المعتمدة (Draft Palette Tokens)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {Object.entries(designDraft.activePalette || {}).map(([token, val]) => (
                  <div key={token} className="space-y-1">
                    <label className="font-mono text-[#B0B5BF] block">{token}</label>
                    <div className="flex items-center gap-2">
                      <span
                        className="w-7 h-7 rounded-lg border border-white/20 shrink-0"
                        style={{ backgroundColor: String(val) }}
                      />
                      <input
                        type="text"
                        value={String(val)}
                        onChange={(e) => {
                          const nextPalette = {
                            ...designDraft.activePalette,
                            [token]: e.target.value,
                          };
                          setDesignDraft({ ...designDraft, activePalette: nextPalette });
                        }}
                        className={`${MASTER_UI.input} font-mono`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Typography, Components & Live Preview */}
            <div className="space-y-4">
              <div className={`${MASTER_UI.card} p-4 space-y-3 text-xs`}>
                <h2 className="text-sm font-black text-[#F5F6F8] border-b border-white/10 pb-2">
                  الخطوط والمكونات (Typography & Components)
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-[#B0B5BF]">الخط العربي</label>
                    <input
                      type="text"
                      value={designDraft.typography?.fontFamilyAr || ''}
                      onChange={(e) =>
                        setDesignDraft({
                          ...designDraft,
                          typography: { ...designDraft.typography, fontFamilyAr: e.target.value },
                        })
                      }
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B0B5BF]">الخط الإنجليزي</label>
                    <input
                      type="text"
                      value={designDraft.typography?.fontFamilyEn || ''}
                      onChange={(e) =>
                        setDesignDraft({
                          ...designDraft,
                          typography: { ...designDraft.typography, fontFamilyEn: e.target.value },
                        })
                      }
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B0B5BF]">نصف قطر البطاقات (px)</label>
                    <input
                      type="number"
                      value={designDraft.components?.cardRadiusPx ?? 16}
                      onChange={(e) =>
                        setDesignDraft({
                          ...designDraft,
                          components: {
                            ...designDraft.components,
                            cardRadiusPx: Number(e.target.value),
                          },
                        })
                      }
                      className={`${MASTER_UI.input} font-mono`}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[#B0B5BF]">ملخص النشر (Release Note)</label>
                    <input
                      type="text"
                      value={publishSummary}
                      onChange={(e) => setPublishSummary(e.target.value)}
                      placeholder="تحديث سمة المنصة..."
                      className={MASTER_UI.input}
                    />
                  </div>
                </div>
              </div>

              {/* Live Preview Box */}
              <div
                className="p-5 border transition-all space-y-3"
                style={{
                  backgroundColor: designDraft.activePalette?.charcoal || '#0A0A0D',
                  borderColor: designDraft.activePalette?.goldBorder || 'rgba(201,162,75,0.35)',
                  borderRadius: `${designDraft.components?.cardRadiusPx || 16}px`,
                }}
              >
                <div className="flex items-center justify-between">
                  <span
                    className="text-sm font-black"
                    style={{ color: designDraft.activePalette?.white || '#F5F6F8' }}
                  >
                    معاينة مباشرة لبطاقة GoldPulse Live
                  </span>
                  <span
                    className="text-[10px] font-mono px-2 py-0.5 border rounded-full"
                    style={{
                      color: designDraft.activePalette?.silver || '#D4D7DE',
                      borderColor: designDraft.activePalette?.goldBorder || 'rgba(201,162,75,0.35)',
                    }}
                  >
                    LIVE PREVIEW
                  </span>
                </div>
                <p
                  className="text-xs"
                  style={{ color: designDraft.activePalette?.muted || '#8A8F99' }}
                >
                  نموذج معاينة فوري للخلفية، النصوص الفضية والبيضاء، وحدود الذهب المعدني قبل النشر.
                </p>
                <button
                  type="button"
                  className="px-4 py-2 text-xs font-black"
                  style={{
                    backgroundColor: designDraft.activePalette?.metallicGold || '#C9A24B',
                    color: designDraft.activePalette?.black || '#050506',
                    borderRadius: `${designDraft.components?.buttonRadiusPx || 12}px`,
                  }}
                >
                  زر إجراء ذهبي معدني
                </button>
              </div>
            </div>
          </div>

          {/* Design Version History & Diff */}
          <div className={`${MASTER_UI.card} p-4 space-y-3 text-xs`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-black text-[#F5F6F8] flex items-center gap-2">
                <History className="w-4 h-4" />
                <span>سجل إصدارات التصميم والمقارنة والتراجع</span>
              </span>
              {designLive?.updatedAt && (
                <span className="font-mono text-[10px] text-[#8A8F99]">
                  آخر نشر حي: {new Date(designLive.updatedAt).toLocaleString('ar-EG')}
                </span>
              )}
            </div>

            {designRestoreConflict && (
              <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/45 space-y-2">
                <div className="font-bold text-[#F5F6F8]">{designRestoreConflict.message}</div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void handleRestoreDesign(designRestoreConflict.versionId, true)}
                    className={MASTER_UI.btnGold}
                  >
                    تأكيد الاستعادة (CONFIRM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesignRestoreConflict(null)}
                    className={MASTER_UI.btnSecondary}
                  >
                    إلغاء
                  </button>
                </div>
              </div>
            )}

            {diffChanges !== null && (
              <div className={`${MASTER_UI.surface} p-3 space-y-1`}>
                <div className="flex items-center justify-between font-bold text-[#F5F6F8]">
                  <span>الفروقات مع الإصدار الحالي</span>
                  <button type="button" onClick={() => setDiffChanges(null)} className="text-[#8A8F99]">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
                {diffChanges.length === 0 ? (
                  <div className="text-[#8A8F99]">لا توجد فروقات مسجلة.</div>
                ) : (
                  diffChanges.map((c, idx) => (
                    <div key={idx} className="font-mono text-[11px] text-[#D4D7DE]">
                      • {c}
                    </div>
                  ))
                )}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {designSnapshots.length === 0 ? (
                <div className="py-4 text-center text-[#8A8F99]">لا توجد لقطات منشورة بعد.</div>
              ) : (
                designSnapshots.map((snap) => (
                  <div
                    key={snap.id}
                    className={`${MASTER_UI.surface} p-3 flex flex-wrap items-center justify-between gap-2`}
                  >
                    <div>
                      <div className="font-bold text-[#F5F6F8]">
                        v{snap.versionNumber} — {snap.summary}
                      </div>
                      <div className="text-[10px] font-mono text-[#8A8F99]">
                        {snap.actorEmail} • {new Date(snap.createdAt).toLocaleString('ar-EG')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDiffDesign(snap.id)}
                        className={MASTER_UI.btnSubtle}
                      >
                        <GitCompare className="w-3.5 h-3.5" />
                        <span>مقارنة</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleRestoreDesign(snap.id, false)}
                        className={MASTER_UI.btnSubtle}
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>تراجع</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: NAVIGATION MANAGER */}
      {/* ===================================================================== */}
      {activeTab === 'navigation' && navConfig && (
        <div className="space-y-4 text-xs">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'header', label: 'روابط الرأس (Header)' },
                  { id: 'mobile', label: 'شريط الجوال (5 عناصر RTL)' },
                  { id: 'drawer', label: 'درج الأقسام (8 تصنيفات)' },
                  { id: 'footer', label: 'روابط الفوتر (Footer)' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setNavSectionTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl border font-bold cursor-pointer ${
                    navSectionTab === t.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={navBusy}
              onClick={() => void handleSaveNavigation()}
              className={MASTER_UI.btnGold}
            >
              <Save className="w-3.5 h-3.5" />
              <span>{navBusy ? 'جارٍ الحفظ...' : 'حفظ القوائم'}</span>
            </button>
          </div>

          {/* Route Validator Bar */}
          <div className={`${MASTER_UI.surface} p-3 flex flex-wrap items-center gap-2`}>
            <span className="font-bold text-[#D4D7DE]">فحص وجهة مسار:</span>
            <input
              type="text"
              value={navDestCheckInput}
              onChange={(e) => setNavDestCheckInput(e.target.value)}
              className={`${MASTER_UI.input} max-w-xs font-mono`}
            />
            <button type="button" onClick={() => void handleValidateNavDest()} className={MASTER_UI.btnSubtle}>
              تحقق من المسار
            </button>
            {navDestCheckResult && (
              <span className="font-bold text-[#F5F6F8]">{navDestCheckResult}</span>
            )}
            <span className="text-[10px] text-[#8A8F99] font-mono mr-auto">
              المسارات المعتمدة: {allowedRoutes.length}
            </span>
          </div>

          {/* Header Links OR Mobile Bottom Nav */}
          {(navSectionTab === 'header' || navSectionTab === 'mobile') && (
            <div className={`${MASTER_UI.card} p-4 space-y-3`}>
              {navSectionTab === 'mobile' && (
                <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] flex items-center gap-2 font-bold">
                  <Lock className="w-4 h-4 shrink-0" />
                  <span>
                    ترتيب شريط الجوال السفلي (5 عناصر RTL) يثبت «الرئيسية (/)» في المنتصف (Order 2) ولا يسمح بنقله أو حذفه.
                  </span>
                </div>
              )}

              {(
                navSectionTab === 'header'
                  ? navConfig.headerLinks || []
                  : navConfig.mobileBottomNav || []
              ).map((item: any, idx: number) => {
                const listKey = navSectionTab === 'header' ? 'headerLinks' : 'mobileBottomNav';
                const isLockedHome = navSectionTab === 'mobile' && item.destination === '/';
                return (
                  <div
                    key={item.id}
                    className={`${MASTER_UI.surface} p-3 grid grid-cols-1 md:grid-cols-12 gap-2 items-center`}
                  >
                    <div className="md:col-span-3">
                      <input
                        type="text"
                        value={item.labelAr}
                        onChange={(e) => {
                          const next = [...navConfig[listKey]];
                          next[idx] = { ...next[idx], labelAr: e.target.value };
                          setNavConfig({ ...navConfig, [listKey]: next });
                        }}
                        className={MASTER_UI.input}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <input
                        type="text"
                        value={item.labelEn}
                        onChange={(e) => {
                          const next = [...navConfig[listKey]];
                          next[idx] = { ...next[idx], labelEn: e.target.value };
                          setNavConfig({ ...navConfig, [listKey]: next });
                        }}
                        className={MASTER_UI.input}
                      />
                    </div>
                    <div className="md:col-span-4">
                      <input
                        type="text"
                        disabled={isLockedHome}
                        value={item.destination}
                        onChange={(e) => {
                          const next = [...navConfig[listKey]];
                          next[idx] = { ...next[idx], destination: e.target.value };
                          setNavConfig({ ...navConfig, [listKey]: next });
                        }}
                        className={`${MASTER_UI.input} font-mono`}
                      />
                    </div>
                    <div className="md:col-span-2 flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={isLockedHome}
                        onClick={() => moveNavItem(listKey, idx, -1)}
                        className={MASTER_UI.btnSubtle}
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLockedHome}
                        onClick={() => moveNavItem(listKey, idx, 1)}
                        className={MASTER_UI.btnSubtle}
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isLockedHome}
                        onClick={() => {
                          const next = [...navConfig[listKey]];
                          next[idx] = { ...next[idx], visible: !next[idx].visible };
                          setNavConfig({ ...navConfig, [listKey]: next });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        {item.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Drawer 8 Categories */}
          {navSectionTab === 'drawer' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(navConfig.drawerCategories || []).map((cat: any, cIdx: number) => (
                <div key={cat.id} className={`${MASTER_UI.card} p-4 space-y-2.5`}>
                  <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                    <input
                      type="text"
                      value={cat.titleAr}
                      onChange={(e) => {
                        const cats = [...navConfig.drawerCategories];
                        cats[cIdx] = { ...cats[cIdx], titleAr: e.target.value };
                        setNavConfig({ ...navConfig, drawerCategories: cats });
                      }}
                      className={`${MASTER_UI.input} font-black`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const cats = [...navConfig.drawerCategories];
                        cats[cIdx] = { ...cats[cIdx], visible: !cats[cIdx].visible };
                        setNavConfig({ ...navConfig, drawerCategories: cats });
                      }}
                      className={MASTER_UI.btnSubtle}
                    >
                      {cat.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                  <div className="space-y-1.5 max-h-56 overflow-y-auto">
                    {(cat.items || []).map((itm: any, iIdx: number) => (
                      <div key={itm.id} className="grid grid-cols-12 gap-1.5 items-center">
                        <input
                          type="text"
                          value={itm.labelAr}
                          onChange={(e) => {
                            const cats = [...navConfig.drawerCategories];
                            const items = [...cats[cIdx].items];
                            items[iIdx] = { ...items[iIdx], labelAr: e.target.value };
                            cats[cIdx] = { ...cats[cIdx], items };
                            setNavConfig({ ...navConfig, drawerCategories: cats });
                          }}
                          className={`${MASTER_UI.input} col-span-5`}
                        />
                        <input
                          type="text"
                          value={itm.destination}
                          onChange={(e) => {
                            const cats = [...navConfig.drawerCategories];
                            const items = [...cats[cIdx].items];
                            items[iIdx] = { ...items[iIdx], destination: e.target.value };
                            cats[cIdx] = { ...cats[cIdx], items };
                            setNavConfig({ ...navConfig, drawerCategories: cats });
                          }}
                          className={`${MASTER_UI.input} col-span-6 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const cats = [...navConfig.drawerCategories];
                            const items = [...cats[cIdx].items];
                            items[iIdx] = { ...items[iIdx], visible: !items[iIdx].visible };
                            cats[cIdx] = { ...cats[cIdx], items };
                            setNavConfig({ ...navConfig, drawerCategories: cats });
                          }}
                          className="col-span-1 p-1.5 rounded bg-[#111115] border border-white/10 text-[#D4D7DE]"
                        >
                          {itm.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Footer Groups */}
          {navSectionTab === 'footer' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {(navConfig.footerGroups || []).map((grp: any, gIdx: number) => (
                <div key={grp.id} className={`${MASTER_UI.card} p-4 space-y-2.5`}>
                  <input
                    type="text"
                    value={grp.titleAr}
                    onChange={(e) => {
                      const grps = [...navConfig.footerGroups];
                      grps[gIdx] = { ...grps[gIdx], titleAr: e.target.value };
                      setNavConfig({ ...navConfig, footerGroups: grps });
                    }}
                    className={`${MASTER_UI.input} font-black`}
                  />
                  {(grp.items || []).map((itm: any, iIdx: number) => (
                    <div key={itm.id} className="grid grid-cols-12 gap-1.5 items-center">
                      <input
                        type="text"
                        value={itm.labelAr}
                        onChange={(e) => {
                          const grps = [...navConfig.footerGroups];
                          const items = [...grps[gIdx].items];
                          items[iIdx] = { ...items[iIdx], labelAr: e.target.value };
                          grps[gIdx] = { ...grps[gIdx], items };
                          setNavConfig({ ...navConfig, footerGroups: grps });
                        }}
                        className={`${MASTER_UI.input} col-span-5`}
                      />
                      <input
                        type="text"
                        value={itm.destination}
                        onChange={(e) => {
                          const grps = [...navConfig.footerGroups];
                          const items = [...grps[gIdx].items];
                          items[iIdx] = { ...items[iIdx], destination: e.target.value };
                          grps[gIdx] = { ...grps[gIdx], items };
                          setNavConfig({ ...navConfig, footerGroups: grps });
                        }}
                        className={`${MASTER_UI.input} col-span-6 font-mono`}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const grps = [...navConfig.footerGroups];
                          const items = [...grps[gIdx].items];
                          items[iIdx] = { ...items[iIdx], visible: !items[iIdx].visible };
                          grps[gIdx] = { ...grps[gIdx], items };
                          setNavConfig({ ...navConfig, footerGroups: grps });
                        }}
                        className="col-span-1 p-1.5 rounded bg-[#111115] border border-white/10 text-[#D4D7DE]"
                      >
                        {itm.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                      </button>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MEDIA LIBRARY */}
      {/* ===================================================================== */}
      {activeTab === 'media' && (
        <div className="space-y-4 text-xs">
          {/* Upload / Register Form */}
          <form onSubmit={handleUploadAsset} className={`${MASTER_UI.card} p-4 space-y-3`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-2">
              <span className="font-black text-[#F5F6F8] flex items-center gap-2">
                <Upload className="w-4 h-4" />
                <span>رفع ملف / صورة (WebP / PNG / JPG / SVG المعقم / مستندات)</span>
              </span>
              <label className={MASTER_UI.btnGold}>
                <Plus className="w-3.5 h-3.5" />
                <span>اختيار ملف من الجهاز</span>
                <input
                  type="file"
                  accept=".webp,.png,.jpg,.jpeg,.svg,.pdf,.doc,.docx"
                  onChange={handleFilePick}
                  className="hidden"
                />
              </label>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              <input
                type="text"
                placeholder="اسم الملف (bullion.webp)"
                value={uploadForm.fileName}
                onChange={(e) => setUploadForm({ ...uploadForm, fileName: e.target.value })}
                className={MASTER_UI.input}
              />
              <input
                type="text"
                placeholder="رابط / Data URI"
                value={uploadForm.url}
                onChange={(e) => setUploadForm({ ...uploadForm, url: e.target.value })}
                className={`${MASTER_UI.input} font-mono`}
              />
              <input
                type="text"
                placeholder="المجلد (media / articles)"
                value={uploadForm.folder}
                onChange={(e) => setUploadForm({ ...uploadForm, folder: e.target.value })}
                className={MASTER_UI.input}
              />
              <input
                type="text"
                placeholder="النص البديل (Alt AR)"
                value={uploadForm.altAr}
                onChange={(e) => setUploadForm({ ...uploadForm, altAr: e.target.value })}
                className={MASTER_UI.input}
              />
              <button type="submit" disabled={mediaBusy} className={MASTER_UI.btnGold}>
                <span>حفظ في المكتبة</span>
              </button>
            </div>
          </form>

          {/* Filters */}
          <div className={`${MASTER_UI.card} p-3 flex flex-wrap items-center gap-2.5`}>
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#8A8F99] absolute right-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mediaSearch}
                onChange={(e) => setMediaSearch(e.target.value)}
                placeholder="بحث بالاسم أو Alt أو المسار..."
                className={`${MASTER_UI.input} pr-9`}
              />
            </div>
            <select
              value={mediaTypeFilter}
              onChange={(e) => setMediaTypeFilter(e.target.value)}
              className={`${MASTER_UI.input} max-w-[140px]`}
            >
              <option value="all">كل الصيغ</option>
              <option value="webp">WebP</option>
              <option value="png">PNG</option>
              <option value="jpg">JPG</option>
              <option value="svg">SVG</option>
              <option value="pdf">PDF</option>
            </select>
            <input
              type="text"
              value={mediaFolderFilter === 'all' ? '' : mediaFolderFilter}
              onChange={(e) => setMediaFolderFilter(e.target.value || 'all')}
              placeholder="تصفية بالمجلد..."
              className={`${MASTER_UI.input} max-w-[140px]`}
            />
            <button
              type="button"
              onClick={() => setMediaUnusedOnly((v) => !v)}
              className={`px-3 py-2 rounded-xl border font-bold cursor-pointer ${
                mediaUnusedOnly ? MASTER_UI.pillActive : MASTER_UI.pillInactive
              }`}
            >
              غير المستخدمة فقط
            </button>
            <button
              type="button"
              onClick={() => setMediaViewMode((m) => (m === 'grid' ? 'list' : 'grid'))}
              className={MASTER_UI.btnSecondary}
            >
              {mediaViewMode === 'grid' ? <List className="w-4 h-4" /> : <Grid className="w-4 h-4" />}
            </button>
            <button type="button" onClick={() => void loadMedia()} className={MASTER_UI.btnSecondary}>
              <RefreshCw className={`w-3.5 h-3.5 ${mediaBusy ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Grid / List */}
            <div className="lg:col-span-8">
              {mediaAssets.length === 0 ? (
                <div className={`${MASTER_UI.card} py-12 text-center text-[#8A8F99]`}>
                  لا توجد ملفات وسائط مطابقة للفلتر الحالي.
                </div>
              ) : mediaViewMode === 'grid' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {mediaAssets.map((asset) => (
                    <div
                      key={asset.id}
                      onClick={() => void handleScanUsage(asset)}
                      className={`${MASTER_UI.card} p-3 space-y-2 cursor-pointer transition-colors ${
                        selectedAsset?.id === asset.id
                          ? 'border-[#C9A24B]/55 bg-[#111115]'
                          : 'hover:border-white/25'
                      }`}
                    >
                      <div className="h-28 rounded-xl bg-[#050506] border border-white/10 flex items-center justify-center overflow-hidden">
                        {String(asset.mimeType || '').startsWith('image/') ? (
                          <img
                            src={asset.url}
                            alt={asset.altAr || asset.fileName}
                            className="max-h-full max-w-full object-contain"
                          />
                        ) : (
                          <FileCode2 className="w-8 h-8 text-[#8A8F99]" />
                        )}
                      </div>
                      <div className="font-bold text-[#F5F6F8] truncate">{asset.fileName}</div>
                      <div className="text-[10px] font-mono text-[#8A8F99] flex items-center justify-between">
                        <span>
                          {asset.width && asset.height
                            ? `${asset.width}×${asset.height}`
                            : asset.ext?.toUpperCase()}
                        </span>
                        <span>{Math.max(1, Math.round((asset.sizeBytes || 0) / 1024))} KB</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={`${MASTER_UI.card} overflow-hidden`}>
                  <table className="w-full text-right text-xs">
                    <thead className="bg-[#111115] border-b border-white/10 text-[#B0B5BF]">
                      <tr>
                        <th className="py-2.5 px-3">الملف</th>
                        <th className="py-2.5 px-3">المجلد</th>
                        <th className="py-2.5 px-3">الأبعاد / الحجم</th>
                        <th className="py-2.5 px-3">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {mediaAssets.map((asset) => (
                        <tr
                          key={asset.id}
                          onClick={() => void handleScanUsage(asset)}
                          className="hover:bg-[#111115] cursor-pointer"
                        >
                          <td className="py-2.5 px-3 font-bold text-[#F5F6F8]">{asset.fileName}</td>
                          <td className="py-2.5 px-3 font-mono text-[#B0B5BF]">{asset.folder}</td>
                          <td className="py-2.5 px-3 font-mono text-[#8A8F99]">
                            {asset.width && asset.height ? `${asset.width}×${asset.height} • ` : ''}
                            {Math.max(1, Math.round((asset.sizeBytes || 0) / 1024))} KB
                          </td>
                          <td className="py-2.5 px-3">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleDeleteAsset(asset);
                              }}
                              className={MASTER_UI.btnSubtle}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Asset Details & Usage Scanner */}
            <div className={`${MASTER_UI.card} lg:col-span-4 p-4 space-y-3`}>
              {!selectedAsset ? (
                <div className="py-16 text-center text-[#8A8F99]">
                  اختر ملفاً لعرض أبعاده وتعديل Alt/Caption وفحص أماكن استخدامه.
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between border-b border-white/10 pb-2">
                    <span className="font-black text-[#F5F6F8] truncate">
                      {selectedAsset.fileName}
                    </span>
                    <span className="font-mono text-[10px] text-[#8A8F99]">
                      {selectedAsset.ext?.toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-2">
                    <label className="text-[#B0B5BF] block">النص البديل (Alt AR)</label>
                    <input
                      type="text"
                      value={selectedAsset.altAr || ''}
                      onChange={(e) =>
                        setSelectedAsset({ ...selectedAsset, altAr: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                    <label className="text-[#B0B5BF] block">الوصف (Caption)</label>
                    <input
                      type="text"
                      value={selectedAsset.captionAr || ''}
                      onChange={(e) =>
                        setSelectedAsset({ ...selectedAsset, captionAr: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                    <label className="text-[#B0B5BF] block">المجلد</label>
                    <input
                      type="text"
                      value={selectedAsset.folder || ''}
                      onChange={(e) =>
                        setSelectedAsset({ ...selectedAsset, folder: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                  </div>

                  <div className="text-[11px] font-mono text-[#8A8F99] bg-[#111115] p-2.5 rounded-xl border border-white/10 space-y-1">
                    <div>
                      الأبعاد: {selectedAsset.width || '—'} × {selectedAsset.height || '—'} px
                    </div>
                    <div>الحجم: {selectedAsset.sizeBytes} bytes</div>
                    {selectedAsset.previousUrl && (
                      <div className="truncate">النسخة السابقة: {selectedAsset.previousUrl}</div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleUpdateAssetMeta()}
                      className={MASTER_UI.btnGold}
                    >
                      حفظ البيانات
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setReplaceModalAsset(selectedAsset);
                        setReplaceUrl(selectedAsset.url);
                      }}
                      className={MASTER_UI.btnSecondary}
                    >
                      <Replace className="w-3.5 h-3.5" />
                      <span>استبدال آمن</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteAsset(selectedAsset)}
                      className={MASTER_UI.btnSecondary}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>

                  {/* Usage Locations */}
                  <div className={`${MASTER_UI.surface} p-3 space-y-1.5`}>
                    <div className="font-black text-[#F5F6F8]">نتائج فحص الاستخدام الحي</div>
                    {assetUsage === null ? (
                      <div className="text-[#8A8F99]">جارٍ الفحص...</div>
                    ) : assetUsage.length === 0 ? (
                      <div className="text-[#B0B5BF]">غير مستخدم حالياً في أي صفحة أو مقال.</div>
                    ) : (
                      assetUsage.map((u, idx) => (
                        <div key={idx} className="text-[11px] text-[#D4D7DE] font-mono">
                          • [{u.domain}] {u.title} ({u.field})
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Safe Asset Replace Modal */}
          {replaceModalAsset && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
              <form
                onSubmit={handleReplaceAsset}
                className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-md p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-[#F5F6F8]">استبدال آمن للأصل الإعلامي</h3>
                  <button type="button" onClick={() => setReplaceModalAsset(null)}>
                    <X className="w-4 h-4 text-[#8A8F99]" />
                  </button>
                </div>
                <p className="text-[#B0B5BF]">
                  سيتم استبدال الرابط عبر جميع المقالات والصفحات مع الاحتفاظ بمسار التراجع السابق ({replaceModalAsset.url}).
                </p>
                <input
                  type="text"
                  required
                  value={replaceUrl}
                  onChange={(e) => setReplaceUrl(e.target.value)}
                  placeholder="/uploads/new-image.webp"
                  className={`${MASTER_UI.input} font-mono`}
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setReplaceModalAsset(null)}
                    className={MASTER_UI.btnSecondary}
                  >
                    إلغاء
                  </button>
                  <button type="submit" className={MASTER_UI.btnGold}>
                    تنفيذ الاستبدال
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* 409 Conflict Blocker Modal on Delete */}
          {deleteConflict && (
            <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
              <div className="bg-[#0A0A0D] border border-[#C9A24B]/45 rounded-2xl w-full max-w-lg p-5 space-y-4">
                <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
                  <AlertTriangle className="w-4 h-4" />
                  <span>تعذر الحذف المباشر (409 Conflict) — الأصل مستخدم</span>
                </div>
                <p className="text-[#D4D7DE]">
                  الملف <strong>{deleteConflict.asset.fileName}</strong> مرتبط حالياً بالمواقع التالية. اختر ملفاً بديلاً للاستبدال الآمن قبل الحذف أو أكّد الحذف القسري:
                </p>
                <div className="max-h-32 overflow-y-auto bg-[#111115] p-2.5 rounded-xl border border-white/10 space-y-1">
                  {deleteConflict.usedIn.map((u, i) => (
                    <div key={i} className="text-[11px] font-mono text-[#B0B5BF]">
                      • {u.domain}: {u.title}
                    </div>
                  ))}
                </div>
                <select
                  value={deleteConflict.replacementUrl}
                  onChange={(e) =>
                    setDeleteConflict({ ...deleteConflict, replacementUrl: e.target.value })
                  }
                  className={MASTER_UI.input}
                >
                  <option value="">-- اختر أصلاً بديلاً (اختياري) --</option>
                  {mediaAssets
                    .filter((a) => a.id !== deleteConflict.asset.id)
                    .map((a) => (
                      <option key={a.id} value={a.url}>
                        {a.fileName} ({a.url.slice(0, 48)})
                      </option>
                    ))}
                </select>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setDeleteConflict(null)}
                    className={MASTER_UI.btnSecondary}
                  >
                    إلغاء
                  </button>
                  {deleteConflict.replacementUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleDeleteAsset(deleteConflict.asset, {
                          replacementUrl: deleteConflict.replacementUrl,
                        })
                      }
                      className={MASTER_UI.btnGold}
                    >
                      استبدال ثم حذف
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      void handleDeleteAsset(deleteConflict.asset, { forceConfirm: true })
                    }
                    className={MASTER_UI.btnSecondary}
                  >
                    تأكيد الحذف القسري
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
