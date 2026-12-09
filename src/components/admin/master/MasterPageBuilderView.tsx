import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GripVertical,
  History,
  Layers,
  Lock,
  Monitor,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Smartphone,
  Tablet,
  Trash2,
  X,
} from 'lucide-react';
import { MASTER_UI, masterApiFetch } from './masterApiClient';

export interface PageSectionConfig {
  id: string;
  key: string;
  type:
    | 'hero'
    | 'ticker'
    | 'prices_table'
    | 'cards'
    | 'banner'
    | 'faq'
    | 'news'
    | 'tools'
    | 'downloads'
    | 'custom';
  headingAr: string;
  headingEn: string;
  descriptionAr: string;
  descriptionEn: string;
  imageUrl?: string;
  iconName?: string;
  buttonLabelAr?: string;
  buttonLabelEn?: string;
  buttonDestination?: string;
  secondaryButtonLabelAr?: string;
  secondaryButtonDestination?: string;
  bgToken?: 'obsidian' | 'charcoal' | 'surface' | 'elevated';
  borderToken?: 'subtle' | 'silver' | 'gold-hairline';
  textToken?: 'white' | 'silver' | 'muted';
  spacing?: 'compact' | 'normal' | 'relaxed';
  alignment?: 'start' | 'center';
  visible: boolean;
  responsiveVisibility?: { desktop: boolean; tablet: boolean; mobile: boolean };
  order: number;
  scheduledAt?: string | null;
  cards?: Array<{
    id: string;
    titleAr: string;
    titleEn?: string;
    descriptionAr?: string;
    iconName?: string;
    destination?: string;
  }>;
}

export interface PageBuilderPage {
  id: string;
  pageType: string;
  routePath: string;
  titleAr: string;
  titleEn: string;
  lockedDesign?: boolean;
  sections: PageSectionConfig[];
  updatedAt: string;
}

interface MasterPageBuilderViewProps {
  mode?: 'content' | 'builder';
  onSuccessToast?: (msg: string) => void;
}

const SECTION_TYPES: PageSectionConfig['type'][] = [
  'hero',
  'ticker',
  'prices_table',
  'cards',
  'banner',
  'faq',
  'news',
  'tools',
  'downloads',
  'custom',
];

const BG_MAP: Record<string, string> = {
  obsidian: 'bg-[#050506]',
  charcoal: 'bg-[#0A0A0D]',
  surface: 'bg-[#111115]',
  elevated: 'bg-[#17171D]',
};

const BORDER_MAP: Record<string, string> = {
  subtle: 'border-white/10',
  silver: 'border-[#D4D7DE]/30',
  'gold-hairline': 'border-[#C9A24B]/35',
};

const TEXT_MAP: Record<string, string> = {
  white: 'text-[#F5F6F8]',
  silver: 'text-[#D4D7DE]',
  muted: 'text-[#8A8F99]',
};

export const MasterPageBuilderView: React.FC<MasterPageBuilderViewProps> = ({
  mode = 'builder',
  onSuccessToast,
}) => {
  const [pages, setPages] = useState<PageBuilderPage[]>([]);
  const [selectedPageId, setSelectedPageId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Preview & Drag state
  const [previewOpen, setPreviewOpen] = useState<boolean>(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  // Validation & Lock Override modal
  const [destValidationMsg, setDestValidationMsg] = useState<string | null>(null);
  const [lockConfirmOpen, setLockConfirmOpen] = useState<boolean>(false);

  // Version History
  const [versionsOpen, setVersionsOpen] = useState<boolean>(false);
  const [versions, setVersions] = useState<any[]>([]);
  const [restoreConflict, setRestoreConflict] = useState<{
    snapshotId: string;
    message: string;
  } | null>(null);

  const endpointBase = mode === 'content' ? '/website-content' : '/page-builder';

  const loadPages = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      let res: { pages: PageBuilderPage[] };
      try {
        res = await masterApiFetch<{ pages: PageBuilderPage[] }>(endpointBase);
      } catch (err: any) {
        if (err?.status === 403 && endpointBase !== '/website-content') {
          res = await masterApiFetch<{ pages: PageBuilderPage[] }>('/website-content');
        } else {
          throw err;
        }
      }
      const loaded = res.pages || [];
      setPages(loaded);
      if (loaded.length > 0) {
        const nextPage = loaded.find((p) => p.id === selectedPageId) || loaded[0];
        setSelectedPageId(nextPage.id);
        if (nextPage.sections.length > 0) {
          setSelectedSectionId((prev) =>
            nextPage.sections.some((s) => s.id === prev) ? prev : nextPage.sections[0].id
          );
        } else {
          setSelectedSectionId('');
        }
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر تحميل صفحات الموقع.');
    } finally {
      setLoading(false);
    }
  }, [endpointBase, selectedPageId]);

  useEffect(() => {
    void loadPages();
  }, [loadPages]);

  const loadVersions = async () => {
    try {
      const res = await masterApiFetch<{ snapshots: any[] }>('/versions?domain=page_builder');
      setVersions(res.snapshots || []);
    } catch {
      setVersions([]);
    }
  };

  const currentPage = pages.find((p) => p.id === selectedPageId) || null;
  const currentSections = currentPage
    ? [...currentPage.sections].sort((a, b) => a.order - b.order)
    : [];
  const currentSection =
    currentSections.find((s) => s.id === selectedSectionId) || null;

  const updateCurrentPage = (updater: (page: PageBuilderPage) => PageBuilderPage) => {
    setPages((prev) =>
      prev.map((p) => (p.id === selectedPageId ? updater(p) : p))
    );
  };

  const updateCurrentSection = (patch: Partial<PageSectionConfig>) => {
    if (!currentSection) return;
    updateCurrentPage((p) => ({
      ...p,
      sections: p.sections.map((s) =>
        s.id === currentSection.id ? { ...s, ...patch } : s
      ),
    }));
  };

  const moveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= currentSections.length) return;
    const reordered = [...currentSections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const normalized = reordered.map((s, idx) => ({ ...s, order: idx + 1 }));
    updateCurrentPage((p) => ({ ...p, sections: normalized }));
  };

  const handleDropReorder = (dropIdx: number) => {
    if (dragIndex === null || dragIndex === dropIdx) {
      setDragIndex(null);
      return;
    }
    const reordered = [...currentSections];
    const [moved] = reordered.splice(dragIndex, 1);
    reordered.splice(dropIdx, 0, moved);
    const normalized = reordered.map((s, idx) => ({ ...s, order: idx + 1 }));
    updateCurrentPage((p) => ({ ...p, sections: normalized }));
    setDragIndex(null);
  };

  const handleAddSection = () => {
    const newId = `sec_${Date.now().toString(36)}`;
    const newSec: PageSectionConfig = {
      id: newId,
      key: `section_${currentSections.length + 1}`,
      type: 'custom',
      headingAr: 'قسم محتوى جديد',
      headingEn: 'New Content Section',
      descriptionAr: 'وصف تعريفي موجز لهذا القسم ضمن منصة نبض الذهب مباشر.',
      descriptionEn: 'Concise section summary within GoldPulse Live.',
      buttonLabelAr: 'استكشف المزيد',
      buttonLabelEn: 'Explore More',
      buttonDestination: '/prices',
      bgToken: 'charcoal',
      borderToken: 'subtle',
      textToken: 'white',
      spacing: 'normal',
      alignment: 'start',
      visible: true,
      responsiveVisibility: { desktop: true, tablet: true, mobile: true },
      order: currentSections.length + 1,
    };
    updateCurrentPage((p) => ({ ...p, sections: [...p.sections, newSec] }));
    setSelectedSectionId(newId);
  };

  const handleDuplicateSection = (sec: PageSectionConfig) => {
    const dupId = `sec_${Date.now().toString(36)}`;
    const dup: PageSectionConfig = {
      ...sec,
      id: dupId,
      key: `${sec.key}_copy`,
      headingAr: `${sec.headingAr} (نسخة)`,
      order: currentSections.length + 1,
    };
    updateCurrentPage((p) => ({ ...p, sections: [...p.sections, dup] }));
    setSelectedSectionId(dupId);
  };

  const handleDeleteSection = (secId: string) => {
    const next = currentSections
      .filter((s) => s.id !== secId)
      .map((s, idx) => ({ ...s, order: idx + 1 }));
    updateCurrentPage((p) => ({ ...p, sections: next }));
    if (selectedSectionId === secId) {
      setSelectedSectionId(next[0]?.id || '');
    }
  };

  const handleValidateDestination = async (dest?: string) => {
    setDestValidationMsg(null);
    if (!dest) {
      setDestValidationMsg('الوجهة فارغة.');
      return;
    }
    try {
      const res = await masterApiFetch<{ valid: boolean; reason?: string }>(
        '/navigation/validate',
        { method: 'POST', body: { destination: dest } }
      );
      setDestValidationMsg(
        res.valid ? `الوجهة معتمدة (${dest})` : `وجهة مرفوضة: ${res.reason || ''}`
      );
    } catch (err: any) {
      setDestValidationMsg(err?.message || 'تعذر التحقق من الوجهة');
    }
  };

  const executeSavePage = async (allowLockedOverride = false) => {
    if (!currentPage) return;
    setSaving(true);
    setErrorMsg(null);
    try {
      const payload = {
        ...currentPage,
        allowLockedOverride,
      };
      const res = await masterApiFetch<{ page: PageBuilderPage }>(
        `${endpointBase}/${currentPage.id}`,
        {
          method: 'PUT',
          body: payload,
          confirm: allowLockedOverride,
        }
      );
      setPages((prev) =>
        prev.map((p) => (p.id === currentPage.id ? res.page || currentPage : p))
      );
      setLockConfirmOpen(false);
      onSuccessToast?.(`تم حفظ تغييرات صفحة (${currentPage.titleAr}) بنجاح`);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ تعديلات الصفحة.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (!currentPage) return;
    if (currentPage.lockedDesign) {
      setLockConfirmOpen(true);
    } else {
      void executeSavePage(false);
    }
  };

  const handleRestoreVersion = async (snapshotId: string, force = false) => {
    setErrorMsg(null);
    try {
      await masterApiFetch(`/versions/${snapshotId}/restore`, {
        method: 'POST',
        body: { force },
        confirm: force,
      });
      setRestoreConflict(null);
      setVersionsOpen(false);
      onSuccessToast?.('تمت استعادة إصدار الصفحة بنجاح');
      await loadPages();
    } catch (err: any) {
      if (err?.status === 409) {
        setRestoreConflict({
          snapshotId,
          message: err.message,
        });
      } else {
        setErrorMsg(err?.message || 'تعذر استعادة الإصدار.');
      }
    }
  };

  return (
    <div className="space-y-5 text-right dir-rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8]">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#F5F6F8]">
              {mode === 'content'
                ? 'محتوى صفحات الموقع (17 صفحة معتمدة)'
                : 'منشئ الصفحات المرئي وإدارة الأقسام (Page Builder)'}
            </h1>
            <p className="text-xs text-[#B0B5BF] mt-0.5">
              تحرير الأقسام والروابط والتصميم المتجاوب والجدولة عبر جميع صفحات المنصة الـ 17 مع حماية التصميم الرئيسي.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setPreviewOpen((v) => !v);
            }}
            className={previewOpen ? MASTER_UI.pillActive + ' px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer' : MASTER_UI.btnSecondary}
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{previewOpen ? 'إغلاق المعاينة' : 'معاينة المسودة'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setVersionsOpen(true);
              void loadVersions();
            }}
            className={MASTER_UI.btnSecondary}
          >
            <History className="w-3.5 h-3.5" />
            <span>سجل الإصدارات</span>
          </button>

          <button type="button" onClick={() => void loadPages()} className={MASTER_UI.btnSecondary}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>

          <button
            type="button"
            disabled={!currentPage || saving}
            onClick={handleSaveClick}
            className={MASTER_UI.btnGold}
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جارٍ الحفظ...' : 'حفظ الصفحة'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-[#111115] border border-white/20 text-xs font-bold text-[#F5F6F8] flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Main 3-Column Layout: 17 Pages | Sections List | Section Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: 17 Platform Pages */}
        <div className={`${MASTER_UI.card} lg:col-span-3 p-3 space-y-2 max-h-[75vh] overflow-y-auto`}>
          <div className="text-xs font-black text-[#F5F6F8] px-2 py-1 border-b border-white/10">
            صفحات المنصة ({pages.length}/17)
          </div>
          {pages.map((pg) => {
            const active = pg.id === selectedPageId;
            return (
              <button
                key={pg.id}
                type="button"
                onClick={() => {
                  setSelectedPageId(pg.id);
                  setSelectedSectionId(pg.sections[0]?.id || '');
                }}
                className={`w-full text-right p-2.5 rounded-xl border text-xs transition-all flex items-center justify-between gap-2 cursor-pointer ${
                  active ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                }`}
              >
                <div className="min-w-0">
                  <div className="font-bold truncate">{pg.titleAr}</div>
                  <div className="text-[10px] font-mono text-[#8A8F99] truncate">{pg.routePath}</div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {pg.lockedDesign && (
                    <span
                      title="تصميم محمي بقفل أمان"
                      className="px-1.5 py-0.5 rounded bg-[#17171D] border border-[#C9A24B]/40 text-[#F5F6F8] text-[9px] font-bold flex items-center gap-0.5"
                    >
                      <Lock className="w-2.5 h-2.5" />
                      <span>محمي</span>
                    </span>
                  )}
                  <span className="text-[10px] font-mono text-[#8A8F99]">
                    {pg.sections.length}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Middle: Sections Reorderable List */}
        <div className={`${MASTER_UI.card} lg:col-span-4 p-3.5 space-y-3`}>
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div>
              <div className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <span>أقسام الصفحة</span>
                {currentPage?.lockedDesign && (
                  <span className="px-2 py-0.5 rounded-full bg-[#17171D] border border-[#C9A24B]/40 text-[10px] text-[#F5F6F8] flex items-center gap-1">
                    <Lock className="w-3 h-3" />
                    <span>Homepage محمية</span>
                  </span>
                )}
              </div>
              <div className="text-[10px] text-[#8A8F99] mt-0.5">
                اسحب وأفلت أو استخدم أسهم الترتيب
              </div>
            </div>
            <button type="button" onClick={handleAddSection} className={MASTER_UI.btnSubtle}>
              <Plus className="w-3.5 h-3.5" />
              <span>إضافة قسم</span>
            </button>
          </div>

          {currentSections.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#8A8F99] space-y-2">
              <p>لا توجد أقسام مخصصة لهذه الصفحة بعد.</p>
              <button type="button" onClick={handleAddSection} className={MASTER_UI.btnSecondary + ' mx-auto'}>
                <Plus className="w-3.5 h-3.5" />
                <span>إنشاء أول قسم</span>
              </button>
            </div>
          ) : (
            <div className="space-y-2 max-h-[62vh] overflow-y-auto">
              {currentSections.map((sec, idx) => {
                const isSelected = sec.id === selectedSectionId;
                return (
                  <div
                    key={sec.id}
                    draggable
                    onDragStart={() => setDragIndex(idx)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleDropReorder(idx)}
                    onClick={() => setSelectedSectionId(sec.id)}
                    className={`p-3 rounded-xl border text-xs transition-all cursor-pointer space-y-2 ${
                      isSelected ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <GripVertical className="w-3.5 h-3.5 text-[#8A8F99] shrink-0" />
                        <span className="font-mono text-[10px] text-[#8A8F99]">#{idx + 1}</span>
                        <span className="font-bold text-[#F5F6F8] truncate">
                          {sec.headingAr || sec.key}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#050506] border border-white/10 text-[#B0B5BF]">
                        {sec.type}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/5">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(idx, -1);
                          }}
                          disabled={idx === 0}
                          title="تحريك للأعلى"
                          className="p-1 rounded bg-[#050506] border border-white/10 text-[#D4D7DE] disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            moveSection(idx, 1);
                          }}
                          disabled={idx === currentSections.length - 1}
                          title="تحريك للأسفل"
                          className="p-1 rounded bg-[#050506] border border-white/10 text-[#D4D7DE] disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            updateCurrentPage((p) => ({
                              ...p,
                              sections: p.sections.map((s) =>
                                s.id === sec.id ? { ...s, visible: !s.visible } : s
                              ),
                            }));
                          }}
                          title={sec.visible ? 'إخفاء القسم' : 'إظهار القسم'}
                          className="p-1 rounded bg-[#050506] border border-white/10 text-[#D4D7DE]"
                        >
                          {sec.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDuplicateSection(sec);
                          }}
                          title="تكرار القسم"
                          className="p-1 rounded bg-[#050506] border border-white/10 text-[#D4D7DE]"
                        >
                          <Copy className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteSection(sec.id);
                          }}
                          title="حذف القسم"
                          className="p-1 rounded bg-[#050506] border border-white/10 text-[#D4D7DE]"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right: Section Editor */}
        <div className={`${MASTER_UI.card} lg:col-span-5 p-4 space-y-4 max-h-[75vh] overflow-y-auto`}>
          {!currentSection ? (
            <div className="py-16 text-center text-xs text-[#8A8F99]">
              اختر قسماً من القائمة الوسطى لتعديل خصائصه أو أضف قسماً جديداً.
            </div>
          ) : (
            <div className="space-y-3.5 text-xs">
              <div className="flex items-center justify-between border-b border-white/10 pb-2">
                <span className="font-black text-[#F5F6F8]">خصائص القسم المحدد</span>
                <span className="font-mono text-[10px] text-[#8A8F99]">{currentSection.id}</span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">المفتاح (Key)</label>
                  <input
                    type="text"
                    value={currentSection.key}
                    onChange={(e) => updateCurrentSection({ key: e.target.value })}
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">نوع القسم</label>
                  <select
                    value={currentSection.type}
                    onChange={(e) =>
                      updateCurrentSection({ type: e.target.value as PageSectionConfig['type'] })
                    }
                    className={MASTER_UI.input}
                  >
                    {SECTION_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">العنوان بالعربية</label>
                  <input
                    type="text"
                    value={currentSection.headingAr}
                    onChange={(e) => updateCurrentSection({ headingAr: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">العنوان بالإنجليزية</label>
                  <input
                    type="text"
                    value={currentSection.headingEn}
                    onChange={(e) => updateCurrentSection({ headingEn: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#B0B5BF]">الوصف بالعربية</label>
                <textarea
                  rows={2}
                  value={currentSection.descriptionAr}
                  onChange={(e) => updateCurrentSection({ descriptionAr: e.target.value })}
                  className={MASTER_UI.input}
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#B0B5BF]">الوصف بالإنجليزية</label>
                <textarea
                  rows={2}
                  value={currentSection.descriptionEn}
                  onChange={(e) => updateCurrentSection({ descriptionEn: e.target.value })}
                  className={MASTER_UI.input}
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-[#B0B5BF]">رابط الصورة (Image URL)</label>
                <input
                  type="text"
                  value={currentSection.imageUrl || ''}
                  onChange={(e) => updateCurrentSection({ imageUrl: e.target.value })}
                  placeholder="/assets/goldprice/..."
                  className={`${MASTER_UI.input} font-mono`}
                />
              </div>

              {/* Primary CTA Button & Validated Destination */}
              <div className={`${MASTER_UI.surface} p-3 space-y-2.5`}>
                <div className="font-black text-[#F5F6F8]">زر الإجراء والوجهة المعتمدة (CTA)</div>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    placeholder="نص الزر (عربي)"
                    value={currentSection.buttonLabelAr || ''}
                    onChange={(e) => updateCurrentSection({ buttonLabelAr: e.target.value })}
                    className={MASTER_UI.input}
                  />
                  <input
                    type="text"
                    placeholder="Button Label (EN)"
                    value={currentSection.buttonLabelEn || ''}
                    onChange={(e) => updateCurrentSection({ buttonLabelEn: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="/gold-prices/egypt"
                    value={currentSection.buttonDestination || ''}
                    onChange={(e) => updateCurrentSection({ buttonDestination: e.target.value })}
                    className={`${MASTER_UI.input} font-mono`}
                  />
                  <button
                    type="button"
                    onClick={() => void handleValidateDestination(currentSection.buttonDestination)}
                    className={MASTER_UI.btnSubtle + ' shrink-0'}
                  >
                    فحص المسار
                  </button>
                </div>
                {destValidationMsg && (
                  <div className="text-[11px] font-bold text-[#D4D7DE]">{destValidationMsg}</div>
                )}
              </div>

              {/* Approved Visual Tokens */}
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">الخلفية (Token)</label>
                  <select
                    value={currentSection.bgToken || 'charcoal'}
                    onChange={(e) =>
                      updateCurrentSection({ bgToken: e.target.value as any })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="obsidian">Obsidian (#050506)</option>
                    <option value="charcoal">Charcoal (#0A0A0D)</option>
                    <option value="surface">Surface (#111115)</option>
                    <option value="elevated">Elevated (#17171D)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">الإطار</label>
                  <select
                    value={currentSection.borderToken || 'subtle'}
                    onChange={(e) =>
                      updateCurrentSection({ borderToken: e.target.value as any })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="subtle">Subtle</option>
                    <option value="silver">Silver</option>
                    <option value="gold-hairline">Gold Hairline</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">النص</label>
                  <select
                    value={currentSection.textToken || 'white'}
                    onChange={(e) =>
                      updateCurrentSection({ textToken: e.target.value as any })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="white">White (#F5F6F8)</option>
                    <option value="silver">Silver (#D4D7DE)</option>
                    <option value="muted">Muted (#8A8F99)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">المحاذاة</label>
                  <select
                    value={currentSection.alignment || 'start'}
                    onChange={(e) =>
                      updateCurrentSection({ alignment: e.target.value as 'start' | 'center' })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="start">بداية (Start)</option>
                    <option value="center">توسيط (Center)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-[#B0B5BF]">المسافات</label>
                  <select
                    value={currentSection.spacing || 'normal'}
                    onChange={(e) =>
                      updateCurrentSection({
                        spacing: e.target.value as 'compact' | 'normal' | 'relaxed',
                      })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="compact">مكثف (Compact)</option>
                    <option value="normal">قياسي (Normal)</option>
                    <option value="relaxed">موسع (Relaxed)</option>
                  </select>
                </div>
              </div>

              {/* Responsive Visibility & Schedule */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className={`${MASTER_UI.surface} p-3 space-y-2`}>
                  <div className="font-bold text-[#F5F6F8]">الظهور عبر الأجهزة</div>
                  <div className="flex items-center gap-3 text-[11px]">
                    {(['desktop', 'tablet', 'mobile'] as const).map((dev) => (
                      <label key={dev} className="flex items-center gap-1 cursor-pointer text-[#D4D7DE]">
                        <input
                          type="checkbox"
                          checked={currentSection.responsiveVisibility?.[dev] !== false}
                          onChange={(e) =>
                            updateCurrentSection({
                              responsiveVisibility: {
                                desktop: currentSection.responsiveVisibility?.desktop !== false,
                                tablet: currentSection.responsiveVisibility?.tablet !== false,
                                mobile: currentSection.responsiveVisibility?.mobile !== false,
                                [dev]: e.target.checked,
                              },
                            })
                          }
                        />
                        <span>{dev}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className={`${MASTER_UI.surface} p-3 space-y-1`}>
                  <label className="font-bold text-[#F5F6F8]">جدولة ظهور القسم (اختياري)</label>
                  <input
                    type="datetime-local"
                    value={currentSection.scheduledAt ? currentSection.scheduledAt.slice(0, 16) : ''}
                    onChange={(e) =>
                      updateCurrentSection({
                        scheduledAt: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                    className={`${MASTER_UI.input} font-mono`}
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Live Draft Preview */}
      {previewOpen && currentPage && (
        <div className={`${MASTER_UI.cardGoldBorder} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="text-sm font-black text-[#F5F6F8]">
              معاينة حية لمسودة الصفحة: {currentPage.titleAr} ({currentPage.routePath})
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={previewDevice === 'desktop' ? MASTER_UI.btnGold : MASTER_UI.btnSubtle}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>Desktop</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('tablet')}
                className={previewDevice === 'tablet' ? MASTER_UI.btnGold : MASTER_UI.btnSubtle}
              >
                <Tablet className="w-3.5 h-3.5" />
                <span>Tablet</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('mobile')}
                className={previewDevice === 'mobile' ? MASTER_UI.btnGold : MASTER_UI.btnSubtle}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Mobile</span>
              </button>
            </div>
          </div>

          <div
            className={`mx-auto transition-all space-y-3 border border-white/15 rounded-2xl p-4 bg-[#050506] ${
              previewDevice === 'mobile'
                ? 'max-w-[390px]'
                : previewDevice === 'tablet'
                  ? 'max-w-[768px]'
                  : 'w-full'
            }`}
          >
            {currentSections
              .filter((s) => s.visible && s.responsiveVisibility?.[previewDevice] !== false)
              .map((sec) => (
                <div
                  key={sec.id}
                  className={`rounded-2xl border ${BG_MAP[sec.bgToken || 'charcoal']} ${BORDER_MAP[sec.borderToken || 'subtle']} ${
                    sec.spacing === 'compact' ? 'p-4' : sec.spacing === 'relaxed' ? 'p-8' : 'p-6'
                  } ${sec.alignment === 'center' ? 'text-center' : 'text-right'}`}
                >
                  <div className="text-[10px] font-mono text-[#8A8F99] mb-1">
                    {sec.type.toUpperCase()} • {sec.key}
                  </div>
                  <h3 className={`text-base font-black ${TEXT_MAP[sec.textToken || 'white']}`}>
                    {sec.headingAr}
                  </h3>
                  <p className="text-xs text-[#B0B5BF] mt-1.5 leading-relaxed">
                    {sec.descriptionAr}
                  </p>
                  {sec.buttonLabelAr && (
                    <div className={`mt-4 flex ${sec.alignment === 'center' ? 'justify-center' : 'justify-start'}`}>
                      <span className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black">
                        {sec.buttonLabelAr}
                      </span>
                    </div>
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Locked Homepage Save Confirmation Modal */}
      {lockConfirmOpen && currentPage && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/45 rounded-2xl w-full max-w-md p-5 space-y-4 text-xs">
            <div className="flex items-center gap-2 text-sm font-black text-[#F5F6F8]">
              <Lock className="w-4 h-4" />
              <span>تأكيد تعديل صفحة محمية (Homepage Lock)</span>
            </div>
            <p className="text-[#D4D7DE] leading-relaxed">
              الصفحة <strong>{currentPage.titleAr}</strong> مفعّل عليها قفل حماية التصميم (lockedDesign). هل تؤكد تطبيق التعديلات وإرسال ترويسة التأكيد الرسمية للخادم؟
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setLockConfirmOpen(false)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void executeSavePage(true)}
                className={MASTER_UI.btnGold}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>تأكيد الحفظ (CONFIRM)</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {versionsOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 dir-rtl">
          <div className="bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl w-full max-w-2xl max-h-[80vh] flex flex-col overflow-hidden text-xs">
            <div className="p-4 border-b border-white/10 flex items-center justify-between bg-[#111115]">
              <span className="text-sm font-black text-[#F5F6F8]">سجل إصدارات منشئ الصفحات</span>
              <button
                type="button"
                onClick={() => {
                  setVersionsOpen(false);
                  setRestoreConflict(null);
                }}
                className="text-[#8A8F99] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-2.5">
              {restoreConflict && (
                <div className="p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/45 space-y-2">
                  <div className="font-bold text-[#F5F6F8]">{restoreConflict.message}</div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(restoreConflict.snapshotId, true)}
                      className={MASTER_UI.btnGold}
                    >
                      تأكيد الاستعادة القسرية (CONFIRM)
                    </button>
                    <button
                      type="button"
                      onClick={() => setRestoreConflict(null)}
                      className={MASTER_UI.btnSecondary}
                    >
                      تراجع
                    </button>
                  </div>
                </div>
              )}

              {versions.length === 0 ? (
                <div className="py-8 text-center text-[#8A8F99]">لا توجد إصدارات مسجلة بعد.</div>
              ) : (
                versions.map((v) => (
                  <div
                    key={v.id}
                    className={`${MASTER_UI.surface} p-3 flex items-center justify-between gap-3`}
                  >
                    <div>
                      <div className="font-black text-[#F5F6F8]">
                        v{v.versionNumber} — {v.summary}
                      </div>
                      <div className="text-[10px] font-mono text-[#8A8F99] mt-0.5">
                        {v.actorEmail} • {new Date(v.createdAt).toLocaleString('ar-EG')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleRestoreVersion(v.id, false)}
                      className={MASTER_UI.btnSubtle}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة</span>
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
