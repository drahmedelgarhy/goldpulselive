import React, { useState, useEffect, useRef } from'react';
import {
  Layers,
  Eye,
  EyeOff,
  MoveUp,
  MoveDown,
  Copy,
  Trash2,
  Plus,
  Edit3,
  Check,
  Crosshair,
  Palette,
  Type,
  Image as ImageIcon,
  ExternalLink,
  Globe,
  Settings,
  X,
  Upload,
  History,
  Send,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  FileText,
  Clock,
  Zap,
  Info,
  Sliders,
  ShieldAlert,
  Smartphone,
  Laptop,
  Tablet,
  Search,
  Grid,
  Link,
  Video,
  Layout,
  SlidersHorizontal,
  RefreshCw,
  FolderPlus,
  Maximize2,
  Crop,
  FileCheck
} from'lucide-react';
import {
  adminService,
  HomepageSection,
  HomepageCardItem,
  CmsVersionSnapshot,
} from'../../../services/adminService';
import { MediaPickerModal } from'../media/MediaPickerModal';

interface WebsiteBuilderViewProps {
  onSuccessToast: (msg: string) => void;
  onNavigateHome?: () => void;
}

export const WebsiteBuilderView: React.FC<WebsiteBuilderViewProps> = ({ onSuccessToast, onNavigateHome }) => {
  // Media Picker state
  const [isMediaPickerOpen, setIsMediaPickerOpen] = useState<boolean>(false);
  const [mediaPickerField, setMediaPickerField] = useState<'imageUrl' |'bgImageUrl'>('imageUrl');
  // State
  const [sections, setSections] = useState<HomepageSection[]>(() => adminService.getDraftHomepageSections());
  const [publishedSections, setPublishedSections] = useState<HomepageSection[]>(() => adminService.getPublishedHomepageSections());
  const [editingSection, setEditingSection] = useState<HomepageSection | null>(null);
  const [activeTab, setActiveTab] = useState<'content' |'buttons' |'media' |'cards' |'styling' |'seo'>('content');

  // Modals
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [showHistoryModal, setShowHistoryModal] = useState<boolean>(false);
  const [showPreviewModal, setShowPreviewModal] = useState<boolean>(false);
  const [showTrashModal, setShowTrashModal] = useState<boolean>(false);
  const [showCompareModal, setShowCompareModal] = useState<CmsVersionSnapshot | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [publishSummary, setPublishSummary] = useState<string>('');
  const [showPublishModal, setShowPublishModal] = useState<boolean>(false);
  const [versionHistory, setVersionHistory] = useState<CmsVersionSnapshot[]>([]);
  const [trashList, setTrashList] = useState<HomepageSection[]>([]);

  // Preview Device
  const [previewViewport, setPreviewViewport] = useState<'desktop' |'tablet' |'mobile'>('desktop');

  // Auto save status
  const [lastAutoSaveTime, setLastAutoSaveTime] = useState<string | null>(null);
  const [isAutoSaving, setIsAutoSaving] = useState<boolean>(false);

  // Drag and Drop
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // File Upload & Canvas Compression Tool Refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bgFileInputRef = useRef<HTMLInputElement | null>(null);
  const [compressFormat, setCompressFormat] = useState<'image/webp' |'image/jpeg'>('image/webp');
  const [compressQuality, setCompressQuality] = useState<number>(0.85);

  // New Section Form
  const [newSecTitle, setNewSecTitle] = useState('');
  const [newSecSub, setNewSecSub] = useState('');
  const [newSecDesc, setNewSecDesc] = useState('');
  const [newSecKey, setNewSecKey] = useState('custom_block');
  const [newSecLayout, setNewSecLayout] = useState<'hero' |'banner' |'grid' |'custom'>('custom');

  // Auto Save Timer (runs every 30 seconds)
  useEffect(() => {
    const unsub = adminService.subscribe(() => {
      setSections(adminService.getDraftHomepageSections());
      setPublishedSections(adminService.getPublishedHomepageSections());
      setVersionHistory(adminService.getVersionHistory());
      setTrashList(adminService.getTrashSections());
    });

    setVersionHistory(adminService.getVersionHistory());
    setTrashList(adminService.getTrashSections());

    const autoSaveInterval = setInterval(() => {
      setIsAutoSaving(true);
      const currentDraft = adminService.getDraftHomepageSections();
      adminService.saveAutoSaveDraft(currentDraft);
      setTimeout(() => {
        setIsAutoSaving(false);
        setLastAutoSaveTime(new Date().toLocaleTimeString('ar-EG'));
      }, 400);
    }, 30000);

    return () => {
      unsub();
      clearInterval(autoSaveInterval);
    };
  }, []);

  const hasUnpublishedChanges = JSON.stringify(sections) !== JSON.stringify(publishedSections);

  // Drag and Drop handlers
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed ='move';
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === index) return;

    const updated = [...sections];
    const draggedItem = updated[draggedIndex];
    updated.splice(draggedIndex, 1);
    updated.splice(index, 0, draggedItem);

    setDraggedIndex(index);
    setSections(updated);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    adminService.saveHomepageSections(sections);
    onSuccessToast('تم حفظ مسودة ترتيب الأقسام ✨');
  };

  const handleReorder = (index: number, direction:'up' |'down') => {
    const newSections = [...sections];
    const targetIdx = direction ==='up' ? index - 1 : index + 1;

    if (targetIdx< 0 || targetIdx >= newSections.length) return;

    const temp = newSections[index];
    newSections[index] = newSections[targetIdx];
    newSections[targetIdx] = temp;

    newSections.forEach((sec, i) => {
      sec.order = i + 1;
    });

    setSections(newSections);
    adminService.saveHomepageSections(newSections);
    onSuccessToast('تم تغيير ترتيب القسم وتأكيد المسودة ✨');
  };

  const handleToggleVisible = (id: string) => {
    adminService.toggleSectionVisibility(id);
    onSuccessToast('تم تغيير حالة ظهور القسم بالمسودة');
  };

  const handleDuplicate = (id: string) => {
    adminService.duplicateSection(id);
    onSuccessToast('تم نسخ القسم وإضافته بنجاح إلى القائمة');
  };

  const handleSoftDelete = () => {
    if (!deleteConfirmId) return;
    adminService.softDeleteSection(deleteConfirmId);
    setDeleteConfirmId(null);
    onSuccessToast('تم نقل القسم إلى سلة المحذوفات المؤقتة �️');
  };

  const handleRestoreFromTrash = (id: string) => {
    adminService.restoreTrashSection(id);
    onSuccessToast('تمت استعادة القسم بنجاح إلى مسودة الصفحة الرئيسية ♻️');
  };

  const handlePermanentDelete = (id: string) => {
    if (confirm('تأكيد الحذف النهائي؟ لا يمكن استعادة هذا القسم بعدها.')) {
      adminService.permanentlyDeleteTrashSection(id);
      onSuccessToast('تم حذف القسم نهائياً من سلة المحذوفات');
    }
  };

  const handleDiscardDraft = () => {
    if (confirm('هل أنت تأكد من رغبتك في إلغاء كافة التعديلات المسودة والعودة للنسخة المنشورة حالياً؟')) {
      adminService.discardDraftChanges();
      onSuccessToast('تم إلغاء التعديلات المسودة والعودة للموقع الفعلي �');
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSection) return;

    adminService.updateSectionContent(editingSection.id, editingSection);
    setEditingSection(null);
    onSuccessToast('تم حفظ كافة إعدادات القسم بالمسودة �');
  };

  // Canvas Compression & WebP Conversion
  const handleImageUploadAndCompress = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetField:'imageUrl' |'bgImageUrl' |'ogImageUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file || !editingSection) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Compress large dimensions (> 1600px width)
        const maxDim = 1600;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressedDataUrl = canvas.toDataURL(compressFormat, compressQuality);

          setEditingSection({
            ...editingSection,
            [targetField]: compressedDataUrl,
          });
          onSuccessToast(`تمت معالجة وضغط الصورة بنجاح (${compressFormat.split('/')[1].toUpperCase()}) �️`);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handlePublishLive = () => {
    adminService.publishDraftSections(
      publishSummary.trim() ||'تحديث ونشر تغييرات جديدة بمحتوى وتصميم الصفحة الرئيسية'
    );
    setShowPublishModal(false);
    setPublishSummary('');
    onSuccessToast(' تم نشر التغييرات وتزامنها مع كافة الزوار والتطبيقات المباشرة!');
  };

  const handleRestoreVersion = (versionId: string) => {
    if (confirm('تأكيد استعادة هذا الإصدار المعتمد؟ سيتم استبدال المسودة بالنسخة السابقة ونشرها للموقع.')) {
      adminService.restoreVersion(versionId);
      setShowHistoryModal(false);
      onSuccessToast('تمت استعادة الإصدار المحدد ونشره بنجاح ⏪');
    }
  };

  const handleCreateNewSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSecTitle.trim()) return;

    const newSec: HomepageSection = {
      id:`sec_${Date.now()}`,
      key: newSecKey.trim() ||`custom_${Date.now()}`,
      titleAr: newSecTitle.trim(),
      titleEn: newSecTitle.trim(),
      subtitleAr: newSecSub.trim(),
      subtitleEn: newSecSub.trim(),
      descriptionAr: newSecDesc.trim(),
      descriptionEn: newSecDesc.trim(),
      isVisible: true,
      order: sections.length + 1,
      accentColor:'#C9A24B',
      paddingY:'medium',
      primaryButtonTextAr:'استكشف التفاصيل',
      primaryButtonLink:'#',
      primaryButtonTarget:'_self',
      primaryButtonStyle:'primary',
      primaryButtonShow: true,
      cardsList: [
        {
          id:`card_${Date.now()}_1`,
          titleAr:'بطاقة مميزة جديدة',
          descriptionAr:'وصف توضيحي للبطاقة والخدمة المقدمة داخل هذا القسم.',
          icon:'Crosshair',
        },
      ],
    };

    const updated = [...sections, newSec];
    setSections(updated);
    adminService.saveHomepageSections(updated);

    setNewSecTitle('');
    setNewSecSub('');
    setNewSecDesc('');
    setNewSecKey('custom_block');
    setShowAddModal(false);
    onSuccessToast('تم إضافة وتكوين القسم الجديد بالمسودة بنجاح ✨');
  };

  // Card items helper inside editing Modal
  const handleAddCardItem = () => {
    if (!editingSection) return;
    const currentCards = editingSection.cardsList || [];
    const newCard: HomepageCardItem = {
      id:`card_${Date.now()}`,
      titleAr:'عنصر جديد',
      descriptionAr:'تفاصيل توضيحية لهذا العنصر.',
      icon:'CheckCircle2',
    };
    setEditingSection({
      ...editingSection,
      cardsList: [...currentCards, newCard],
    });
  };

  const handleRemoveCardItem = (cardId: string) => {
    if (!editingSection || !editingSection.cardsList) return;
    setEditingSection({
      ...editingSection,
      cardsList: editingSection.cardsList.filter((c) => c.id !== cardId),
    });
  };

  const handleUpdateCardItem = (cardId: string, updated: Partial<HomepageCardItem>) => {
    if (!editingSection || !editingSection.cardsList) return;
    setEditingSection({
      ...editingSection,
      cardsList: editingSection.cardsList.map((c) => (c.id === cardId ? { ...c, ...updated } : c)),
    });
  };

  return (
    <div className="space-y-6 dir-rtl font-sans text-right">
      
      {/* Top Banner & Enterprise Actions */}
      <div className="bg-[#0A0A0D] p-5 sm:p-6 rounded-3xl border border-white/15 shadow-xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 relative overflow-hidden">
        
        {/* Decorative Top Ambient Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#111115] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="p-2.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8]">
              <Layers className="w-6 h-6" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-white">
              مُنشئ ومُحرر صفحات الموقع (GoldPulse Live CMS Engine)
            </h1>
            
            {hasUnpublishedChanges ? (
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1.5 animate-pulse">
                <span className="w-2 h-2 rounded-full bg-[#C9A24B]" />
                تعديلات مسودة تنتظر النشر
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" />
                متطابق بالكامل مع الموقع الفعلي
              </span>
            )}
          </div>

          <p className="text-xs sm:text-sm text-gray-400 font-medium max-w-3xl leading-relaxed mt-1">
            إدارة متكاملة لهيكل الصفحة الرئيسية: السحب والإفلات لإعادة الترتيب، محرر نصوص وصور وأزرار وسيو، ضغط تلقائي للميديا، مع نظام الحفظ التلقائي وأرشيف الإصدارات.
          </p>

          <div className="flex items-center gap-3 text-[11px] text-gray-400 font-mono mt-2">
            {lastAutoSaveTime && (
              <span className="flex items-center gap-1 text-[#F5F6F8]">
                <Clock className="w-3 h-3" />
                آخر حفظ تلقائي للمسودة: {lastAutoSaveTime}
              </span>
            )}
            {isAutoSaving && (
              <span className="flex items-center gap-1 text-[#F5F6F8] animate-pulse">
                <RefreshCw className="w-3 h-3 animate-spin" />
                جاري الحفظ التلقائي...
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons Toolbar */}
        <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end relative z-10">
          
          {/* Discard Draft Button */}
          {hasUnpublishedChanges && (
            <button
              onClick={handleDiscardDraft}
              className="px-3 py-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 hover:bg-[#17171D] font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
              title="إلغاء التعديلات الحالية والعودة للنسخة المباشرة"
            >
              <RotateCcw className="w-4 h-4" />
              <span>تراجع عن المسودة</span>
            </button>
          )}

          {/* Trash Bin */}
          <button
            onClick={() => setShowTrashModal(true)}
            className="px-3 py-2.5 rounded-2xl bg-[#111115] text-gray-300 border border-white/15 hover:border-[#C9A24B]/45 font-bold text-xs hover:text-white transition-all flex items-center gap-1.5 cursor-pointer relative"
          >
            <Trash2 className="w-4 h-4 text-[#F5F6F8]" />
            <span>سلة المحذوفات</span>
            {trashList.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#C9A24B] text-[#050506] font-black text-[10px] flex items-center justify-center">
                {trashList.length}
              </span>
            )}
          </button>

          {/* History Button */}
          <button
            onClick={() => setShowHistoryModal(true)}
            className="px-3 py-2.5 rounded-2xl bg-[#111115] text-gray-300 border border-white/15 hover:border-[#C9A24B]/45 font-bold text-xs hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <History className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل الإصدارات ({versionHistory.length})</span>
          </button>

          {/* Preview Button */}
          <button
            onClick={() => setShowPreviewModal(true)}
            className="px-3.5 py-2.5 rounded-2xl bg-[#111115] text-gray-300 border border-white/15 hover:border-[#C9A24B]/45 font-bold text-xs hover:text-white transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Eye className="w-4 h-4 text-[#F5F6F8]" />
            <span>معاينة المسودة �️</span>
          </button>

          {/* Add Section */}
          <button
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/45 font-bold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة قسم</span>
          </button>

          {/* Publish Live Button */}
          <button
            onClick={() => setShowPublishModal(true)}
            className={`px-4 py-2.5 rounded-2xl font-black text-xs transition-all flex items-center gap-2 shadow-lg cursor-pointer ${
              hasUnpublishedChanges
                ?'bg-[#C9A24B] text-[#050506] hover:brightness-110 animate-bounce'
                :'bg-[#17171D] text-white hover:bg-[#1E1E26]'
            }`}
          >
            <Send className="w-4 h-4" />
            <span>نشر على الموقع المباشر 🌐</span>
          </button>

        </div>
      </div>

      {/* Sections List View */}
      <div className="space-y-3">
        {sections.map((sec, index) => (
          <div
            key={sec.id}
            draggable
            onDragStart={(e) => handleDragStart(e, index)}
            onDragOver={(e) => handleDragOver(e, index)}
            onDragEnd={handleDragEnd}
            className={`p-4 sm:p-5 rounded-3xl border transition-all duration-200 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-grab active:cursor-grabbing ${
              draggedIndex === index ?'opacity-40 border-[#C9A24B]/35 scale-[0.99]' :''
            } ${
              sec.isVisible
                ?'bg-[#0A0A0D] border-white/15 shadow-md hover:border-[#C9A24B]/45'
                :'bg-[#0A0A0D]/40 border-white/15/50 opacity-60'
            }`}
          >
            {/* Left Controls & Info */}
            <div className="flex items-center gap-3.5 min-w-0 w-full md:w-auto">
              
              {/* Arrows */}
              <div className="flex flex-col gap-1 shrink-0">
                <button
                  onClick={() => handleReorder(index,'up')}
                  disabled={index === 0}
                  className="p-1.5 rounded-lg bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="تحريك لأعلى"
                >
                  <MoveUp className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleReorder(index,'down')}
                  disabled={index === sections.length - 1}
                  className="p-1.5 rounded-lg bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white disabled:opacity-30 cursor-pointer"
                  title="تحريك لأسفل"
                >
                  <MoveDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Order Number */}
              <span className="w-8 h-8 rounded-2xl bg-[#111115] border border-white/15 text-xs font-mono font-black text-[#F5F6F8] flex items-center justify-center shrink-0">
                #{sec.order}
              </span>

              {/* Section Summary */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm font-black text-white truncate">
                    {sec.titleAr}
                  </h3>
                  <span className="text-[10px] font-mono text-gray-400 bg-[#111115] px-2 py-0.5 rounded-md border border-white/15">
                    {sec.key}
                  </span>
                  {sec.badgeAr && (
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35">
                      {sec.badgeAr}
                    </span>
                  )}
                  {sec.cardsList && sec.cardsList.length > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#111115] text-[#F5F6F8] border border-white/15">
                      {sec.cardsList.length} بطاقة
                    </span>
                  )}
                </div>

                <p className="text-xs text-gray-400 truncate max-w-xl mt-1">
                  {sec.subtitleAr || sec.descriptionAr}
                </p>

                <div className="flex items-center gap-3 mt-2 text-[10px] text-gray-400 font-mono flex-wrap">
                  {sec.primaryButtonTextAr && (
                    <span>الزر: {sec.primaryButtonTextAr} ({sec.primaryButtonLink})</span>
                  )}
                  {sec.imageUrl && (
                    <span className="text-[#F5F6F8]">�️ يحتوي على صورة مخصصة</span>
                  )}
                  {sec.seoTitle && (
                    <span className="text-[#F5F6F8]">� نصوص SEO مهيأة</span>
                  )}
                </div>
              </div>
            </div>

            {/* Right Buttons Toolbar */}
            <div className="flex items-center gap-2 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-white/15 w-full md:w-auto justify-end">
              
              {/* Visibility */}
              <button
                onClick={() => handleToggleVisible(sec.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-all cursor-pointer ${
                  sec.isVisible
                    ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    :'bg-gray-800/40 border-gray-700 text-gray-500'
                }`}
              >
                {sec.isVisible ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                <span>{sec.isVisible ?'ظاهر' :'مخفي'}</span>
              </button>

              {/* Edit */}
              <button
                onClick={() => {
                  setEditingSection(sec);
                  setActiveTab('content');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-200 hover:text-[#F5F6F8] text-xs font-bold border border-white/15 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5 text-[#F5F6F8]" />
                <span>تعديل الشامل</span>
              </button>

              {/* Duplicate */}
              <button
                onClick={() => handleDuplicate(sec.id)}
                className="p-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
                title="تكرار القسم"
              >
                <Copy className="w-4 h-4" />
              </button>

              {/* Soft Delete */}
              <button
                onClick={() => setDeleteConfirmId(sec.id)}
                className="p-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 cursor-pointer"
                title="نقل لسلة المحذوفات"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>

          </div>
        ))}
      </div>

      {/* FULL COMPREHENSIVE EDIT SECTION MODAL */}
      {editingSection && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-4xl rounded-3xl border border-[#C9A24B]/35 shadow-2xl relative flex flex-col max-h-[92vh] overflow-hidden text-right">
            
            {/* Modal Header */}
            <div className="p-5 bg-[#0A0A0D] border-b border-white/15 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35">
                  <Edit3 className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-white">
                    المحرر الشامل للقسم: {editingSection.titleAr}
                  </h2>
                  <span className="text-[10px] text-gray-400 font-mono">
                    رمز المعرف: #{editingSection.key} • الترتيب الحالي: #{editingSection.order}
                  </span>
                </div>
              </div>

              <button
                onClick={() => setEditingSection(null)}
                className="p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-5 pt-3 bg-[#050506] border-b border-white/15 overflow-x-auto shrink-0">
              {[
                { id:'content', label:'المحتوى والنصوص', icon: Type },
                { id:'buttons', label:'الأزرار والدعوة للعمل', icon: Link },
                { id:'media', label:'الصور والوسائط والميديا', icon: ImageIcon },
                { id:'cards', label:'البطاقات والعناصر الفرعية', icon: Grid },
                { id:'styling', label:'الألوان والتنسيق', icon: Palette },
                { id:'seo', label:'السيو والجدولة', icon: Search },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`px-4 py-2.5 rounded-t-2xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer border-b-2 whitespace-nowrap ${
                      isActive
                        ?'bg-[#0A0A0D] text-[#F5F6F8] border-[#C9A24B]/35'
                        :'text-gray-400 hover:text-white border-transparent'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveEdit} className="flex-1 overflow-y-auto p-6 space-y-5 bg-[#050506]">
              
              {/* TAB 1: CONTENT & TEXT */}
              {activeTab ==='content' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">العنوان بالعربية (Title Arabic)</label>
                      <input
                        type="text"
                        required
                        value={editingSection.titleAr ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, titleAr: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">العنوان بالإنجليزية (Title English)</label>
                      <input
                        type="text"
                        value={editingSection.titleEn ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, titleEn: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">العنوان الفرعي (Subtitle Arabic)</label>
                      <input
                        type="text"
                        value={editingSection.subtitleAr ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, subtitleAr: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">الشارة العلوي/البادج (Badge Text)</label>
                      <input
                        type="text"
                        value={editingSection.badgeAr ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, badgeAr: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-300 block mb-1">الوصف التفصيلي (Description Arabic)</label>
                    <textarea
                      rows={3}
                      value={editingSection.descriptionAr ||''}
                      onChange={(e) => setEditingSection({ ...editingSection, descriptionAr: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: BUTTONS & CTAS */}
              {activeTab ==='buttons' && (
                <div className="space-y-5">
                  
                  {/* Primary Button */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                        <Link className="w-4 h-4" />
                        الزر الرئيسي (Primary CTA Button)
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setEditingSection({
                            ...editingSection,
                            primaryButtonShow: editingSection.primaryButtonShow !== false ? false : true,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                          editingSection.primaryButtonShow !== false
                            ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                            :'bg-gray-800 text-gray-500 border-gray-700'
                        }`}
                      >
                        {editingSection.primaryButtonShow !== false ?'مفعل وموجود' :'مخفي'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">نص الزر (العربية)</label>
                        <input
                          type="text"
                          value={editingSection.primaryButtonTextAr ||''}
                          onChange={(e) => setEditingSection({ ...editingSection, primaryButtonTextAr: e.target.value })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">رابط الوجهة (URL)</label>
                        <input
                          type="text"
                          value={editingSection.primaryButtonLink ||''}
                          onChange={(e) => setEditingSection({ ...editingSection, primaryButtonLink: e.target.value })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">طريقة الفتح Target</label>
                        <select
                          value={editingSection.primaryButtonTarget ||'_self'}
                          onChange={(e) => setEditingSection({ ...editingSection, primaryButtonTarget: e.target.value as any })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        >
                          <option value="_self">في نفس الصفحة (_self)</option>
                          <option value="_blank">في تبويب جديد (_blank)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">نمط المظهر Style</label>
                        <select
                          value={editingSection.primaryButtonStyle ||'primary'}
                          onChange={(e) => setEditingSection({ ...editingSection, primaryButtonStyle: e.target.value as any })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        >
                          <option value="primary">ذهبي بارز (Primary Golden)</option>
                          <option value="secondary">داكن أنيق (Secondary Dark)</option>
                          <option value="outline">إطار محدد (Outline Border)</option>
                          <option value="glow">وهج مضيء (Neon Glow)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Secondary Button */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-3">
                    <div className="flex items-center justify-between border-b border-white/15 pb-2">
                      <span className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                        <Link className="w-4 h-4" />
                        الزر الثانوي (Secondary CTA Button)
                      </span>

                      <button
                        type="button"
                        onClick={() =>
                          setEditingSection({
                            ...editingSection,
                            secondaryButtonShow: editingSection.secondaryButtonShow !== false ? false : true,
                          })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                          editingSection.secondaryButtonShow !== false
                            ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                            :'bg-gray-800 text-gray-500 border-gray-700'
                        }`}
                      >
                        {editingSection.secondaryButtonShow !== false ?'مفعل وموجود' :'مخفي'}
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">نص الزر الثانوي</label>
                        <input
                          type="text"
                          value={editingSection.secondaryButtonTextAr ||''}
                          onChange={(e) => setEditingSection({ ...editingSection, secondaryButtonTextAr: e.target.value })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        />
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">رابط الزر الثانوي</label>
                        <input
                          type="text"
                          value={editingSection.secondaryButtonLink ||''}
                          onChange={(e) => setEditingSection({ ...editingSection, secondaryButtonLink: e.target.value })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">طريقة الفتح Target</label>
                        <select
                          value={editingSection.secondaryButtonTarget ||'_self'}
                          onChange={(e) => setEditingSection({ ...editingSection, secondaryButtonTarget: e.target.value as any })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        >
                          <option value="_self">في نفس الصفحة (_self)</option>
                          <option value="_blank">في تبويب جديد (_blank)</option>
                        </select>
                      </div>

                      <div>
                        <label className="text-[11px] font-bold text-gray-300 block mb-1">نمط المظهر Style</label>
                        <select
                          value={editingSection.secondaryButtonStyle ||'secondary'}
                          onChange={(e) => setEditingSection({ ...editingSection, secondaryButtonStyle: e.target.value as any })}
                          className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                        >
                          <option value="secondary">داكن أنيق (Secondary Dark)</option>
                          <option value="primary">ذهبي بارز (Primary Golden)</option>
                          <option value="outline">إطار محدد (Outline Border)</option>
                          <option value="glow">وهج مضيء (Neon Glow)</option>
                        </select>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* TAB 3: MEDIA & ADVANCED UPLOADER */}
              {activeTab ==='media' && (
                <div className="space-y-4">
                  
                  {/* Compression & Format Controls */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <span className="font-bold text-[#F5F6F8] flex items-center gap-1.5">
                      <Crop className="w-4 h-4 text-[#F5F6F8]" />
                      إعدادات معالجة وضغط الصور التلقائي (Image Compression Settings):
                    </span>

                    <div className="flex items-center gap-3">
                      <select
                        value={compressFormat}
                        onChange={(e) => setCompressFormat(e.target.value as any)}
                        className="p-1.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                      >
                        <option value="image/webp">WEBP (الأفضل للأداء والتصفح السريع)</option>
                        <option value="image/jpeg">JPEG (عالي الدقة)</option>
                      </select>

                      <div className="flex items-center gap-1 text-[11px] text-gray-300">
                        <span>الجودة:</span>
                        <input
                          type="range"
                          min="0.5"
                          max="1.0"
                          step="0.05"
                          value={compressQuality}
                          onChange={(e) => setCompressQuality(parseFloat(e.target.value))}
                          className="w-20 cursor-pointer"
                        />
                        <span className="font-mono text-[#F5F6F8]">{Math.round(compressQuality * 100)}%</span>
                      </div>
                    </div>
                  </div>

                  {/* Main Image */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-3">
                    <label className="text-xs font-bold text-gray-200 block">الصورة الرئيسية للقسم (Main Image)</label>
                    
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={editingSection.imageUrl ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, imageUrl: e.target.value })}
                        placeholder="https://images.unsplash.com/..."
                        className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                      />

                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={(e) => handleImageUploadAndCompress(e,'imageUrl')}
                        accept="image/jpeg,image/png,image/webp,image/svg+xml"
                        className="hidden"
                      />

                      <button
                        type="button"
                        onClick={() => {
                          setMediaPickerField('imageUrl');
                          setIsMediaPickerOpen(true);
                        }}
                        className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold shrink-0 flex items-center gap-1.5 cursor-pointer"
                      >
                        <ImageIcon className="w-4 h-4 text-[#F5F6F8]" />
                        <span>مكتبة الوسائط</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-white border border-white/15 text-xs font-bold shrink-0 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-4 h-4 text-[#F5F6F8]" />
                        <span>رفع صورة</span>
                      </button>
                    </div>

                    {editingSection.imageUrl && (
                      <div className="p-3 rounded-xl bg-[#050506] border border-white/15 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img
                            src={editingSection.imageUrl}
                            alt="معاينة"
                            className="w-20 h-14 rounded-lg object-cover border border-white/15"
                          />
                          <div className="text-xs">
                            <span className="font-bold text-[#F5F6F8] block">معاينة الصورة المحددة</span>
                            <span className="text-[10px] text-gray-400 font-mono">جاهزة مع التكييف التلقائي للويب</span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setEditingSection({ ...editingSection, imageUrl:'' })}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] text-xs font-bold cursor-pointer"
                        >
                          حذف الصورة
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Video URL */}
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-2">
                    <label className="text-xs font-bold text-gray-200 block flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-[#F5F6F8]" />
                      رابط فيديو خلفية أو عرض توضيحي (Video Embed / MP4 URL)
                    </label>
                    <input
                      type="text"
                      value={editingSection.videoUrl ||''}
                      onChange={(e) => setEditingSection({ ...editingSection, videoUrl: e.target.value })}
                      placeholder="https://www.youtube.com/watch?v=... أو رابط مباشر .mp4"
                      className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                    />
                  </div>

                </div>
              )}

              {/* TAB 4: CARDS & CUSTOM SUB-ITEMS */}
              {activeTab ==='cards' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-white/15 pb-3">
                    <div>
                      <h3 className="text-sm font-black text-white">بطاقات وعناصر القسم (Cards List Items)</h3>
                      <p className="text-[11px] text-gray-400">
                        أضف عناصر أو ميزات أو إحصائيات فرعية تظهر داخل هذا القسم
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleAddCardItem}
                      className="px-3.5 py-1.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] flex items-center gap-1 cursor-pointer shadow-md"
                    >
                      <Plus className="w-4 h-4" />
                      <span>إضافة بطاقة جديدة</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {(!editingSection.cardsList || editingSection.cardsList.length === 0) ? (
                      <div className="text-center py-8 text-xs text-gray-500 bg-[#0A0A0D] rounded-2xl border border-white/15">
                        لا توجد بطاقات فرعية حالياً لهذا القسم. انقر زر الإضافة للبدء.
                      </div>
                    ) : (
                      editingSection.cardsList.map((card, idx) => (
                        <div key={card.id} className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-3">
                          <div className="flex items-center justify-between border-b border-white/15 pb-2">
                            <span className="text-xs font-bold text-[#F5F6F8]">
                              بطاقة #{idx + 1} ({card.titleAr ||'بدون عنوان'})
                            </span>

                            <button
                              type="button"
                              onClick={() => handleRemoveCardItem(card.id)}
                              className="p-1 rounded-lg bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] text-xs cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="text-[11px] font-bold text-gray-300 block mb-1">عنوان البطاقة</label>
                              <input
                                type="text"
                                value={card.titleAr ||''}
                                onChange={(e) => handleUpdateCardItem(card.id, { titleAr: e.target.value })}
                                className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                              />
                            </div>

                            <div>
                              <label className="text-[11px] font-bold text-gray-300 block mb-1">شارة البطاقة (Badge)</label>
                              <input
                                type="text"
                                value={card.badge ||''}
                                onChange={(e) => handleUpdateCardItem(card.id, { badge: e.target.value })}
                                className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-gray-300 block mb-1">وصف البطاقة</label>
                            <input
                              type="text"
                              value={card.descriptionAr ||''}
                              onChange={(e) => handleUpdateCardItem(card.id, { descriptionAr: e.target.value })}
                              className="w-full p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: STYLING & COLORS */}
              {activeTab ==='styling' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">لون التمييز (Accent Color)</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editingSection.accentColor ||'#C9A24B'}
                          onChange={(e) => setEditingSection({ ...editingSection, accentColor: e.target.value })}
                          className="w-10 h-10 rounded-xl bg-transparent border border-white/15 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={editingSection.accentColor ||'#C9A24B'}
                          onChange={(e) => setEditingSection({ ...editingSection, accentColor: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">لون الخلفية (Background Color)</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={editingSection.bgColor ||'#0A0A0D'}
                          onChange={(e) => setEditingSection({ ...editingSection, bgColor: e.target.value })}
                          className="w-10 h-10 rounded-xl bg-transparent border border-white/15 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={editingSection.bgColor ||'#0A0A0D'}
                          onChange={(e) => setEditingSection({ ...editingSection, bgColor: e.target.value })}
                          className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">مسافة البادينج الهامشية Padding</label>
                      <select
                        value={editingSection.paddingY ||'medium'}
                        onChange={(e) => setEditingSection({ ...editingSection, paddingY: e.target.value as any })}
                        className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white"
                      >
                        <option value="none">بدون هامش (None)</option>
                        <option value="small">صغير (Small - 16px)</option>
                        <option value="medium">متوسط (Medium - 32px)</option>
                        <option value="large">كبير (Large - 64px)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-gray-300 block mb-1">فئة CSS مخصصة (Custom CSS Class)</label>
                    <input
                      type="text"
                      value={editingSection.customCssClass ||''}
                      onChange={(e) => setEditingSection({ ...editingSection, customCssClass: e.target.value })}
                      placeholder="مثال: border-gold-glow custom-hero-banner"
                      className="w-full p-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono dir-ltr"
                    />
                  </div>
                </div>
              )}

              {/* TAB 6: SEO & SCHEDULE */}
              {activeTab ==='seo' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-3">
                    <span className="text-xs font-black text-[#F5F6F8] block flex items-center gap-1.5">
                      <Search className="w-4 h-4" />
                      تهيئة محركات البحث للقسم (Section SEO Meta)
                    </span>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">عنوان SEO المخصص</label>
                      <input
                        type="text"
                        value={editingSection.seoTitle ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, seoTitle: e.target.value })}
                        placeholder="عنوان جذاب يتضمن الكلمات المفتاحية..."
                        className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-bold text-gray-300 block mb-1">وصف SEO المخصص Meta Description</label>
                      <textarea
                        rows={2}
                        value={editingSection.seoDescription ||''}
                        onChange={(e) => setEditingSection({ ...editingSection, seoDescription: e.target.value })}
                        placeholder="وصف مختصر لمكونات القسم للظهور في نتائج قوقل..."
                        className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-2">
                    <label className="text-xs font-bold text-gray-200 block flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[#F5F6F8]" />
                      جدولة تاريخ ووقت النشر التلقائي للقسم (Scheduled Publication)
                    </label>
                    <input
                      type="datetime-local"
                      value={editingSection.scheduledPublishAt ||''}
                      onChange={(e) => setEditingSection({ ...editingSection, scheduledPublishAt: e.target.value })}
                      className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white font-mono dir-ltr"
                    />
                  </div>
                </div>
              )}

              {/* Form Modal Footer */}
              <div className="pt-4 flex items-center justify-between border-t border-white/15 shrink-0">
                <button
                  type="button"
                  onClick={() => setEditingSection(null)}
                  className="px-5 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold hover:bg-[#17171D] cursor-pointer"
                >
                  إلغاء الأمر
                </button>

                <button
                  type="submit"
                  className="px-7 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black hover:bg-[#C9A24B] flex items-center gap-1.5 shadow-md cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>حفظ التعديلات في المسودة</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* PUBLISH MODAL */}
      {showPublishModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative text-right space-y-4">
            
            <button
              onClick={() => setShowPublishModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
              <span className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                <Send className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-base font-black text-white">
                  تأكيد النشر الفوري للموقع الفعلي
                </h2>
                <span className="text-[10px] text-[#F5F6F8] font-bold block">
                  سيتم تحديث الصفحة الرئيسية للزوار فوراً
                </span>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              سيتم إنشاء إصدار محتفظ به تلقائياً في سجل الإصدارات وتحديث المظهر والمحتوى على الموقع الحي.
            </p>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">ملخص ملحوظة الإصدار (Optional Note)</label>
              <input
                type="text"
                placeholder="مثال: تحديث ألوان وأزرار أقسام الذهب وسعر عيار 21"
                value={publishSummary}
                onChange={(e) => setPublishSummary(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handlePublishLive}
                className="px-6 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-black text-xs shadow-lg flex items-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                <span>نشر مباشر الآن 🌐</span>
              </button>
            </div>

          </div>
        </div>
      )}

      {/* VERSION HISTORY MODAL */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-2xl rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative max-h-[85vh] overflow-y-auto text-right space-y-4">
            
            <button
              onClick={() => setShowHistoryModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
              <span className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8] border border-white/15">
                <History className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-base font-black text-white">
                  أرشيف وسجل إصدارات الصفحة الرئيسية (Version Snapshots)
                </h2>
                <span className="text-[10px] text-gray-400 font-mono block">
                  سجل التغييرات الكامل مع إمكانية استعادة أي نسخة
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {versionHistory.map((ver) => (
                <div
                  key={ver.id}
                  className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 hover:border-[#C9A24B]/45 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 font-mono font-bold text-[10px]">
                        إصدار #{ver.versionNumber}
                      </span>
                      <span className="font-bold text-white">{ver.changeSummary}</span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] text-gray-400 mt-1 font-mono">
                      <span>المسؤول: {ver.authorEmail}</span>
                      <span>•</span>
                      <span>التاريخ: {new Date(ver.createdAt).toLocaleString('ar-EG')}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowCompareModal(ver)}
                      className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 text-xs font-bold cursor-pointer"
                    >
                      مقارنة
                    </button>
                    <button
                      onClick={() => handleRestoreVersion(ver.id)}
                      className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] hover:text-white border border-white/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>استعادة</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

          </div>
        </div>
      )}

      {/* COMPARE VERSION SNAPSHOT MODAL */}
      {showCompareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-3xl rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative max-h-[85vh] overflow-y-auto text-right space-y-4">
            <button
              onClick={() => setShowCompareModal(null)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-black text-white border-b border-white/15 pb-3 flex items-center gap-2">
              <SlidersHorizontal className="w-5 h-5 text-[#F5F6F8]" />
              مقارنة إصدار #{showCompareModal.versionNumber} بالمسودة الحالية
            </h2>

            <div className="space-y-3 text-xs">
              {showCompareModal.sections.map((sec) => (
                <div key={sec.id} className="p-3 rounded-xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-white block">{sec.titleAr}</span>
                    <span className="text-[10px] text-gray-400 font-mono">رمز المعرف: #{sec.key}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${sec.isVisible ?'bg-[#17171D] text-[#F5F6F8]' :'bg-gray-800 text-gray-500'}`}>
                    {sec.isVisible ?'ظاهر' :'مخفي'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TRASH BIN MODAL */}
      {showTrashModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-2xl rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative max-h-[85vh] overflow-y-auto text-right space-y-4">
            
            <button
              onClick={() => setShowTrashModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
              <span className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                <Trash2 className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-base font-black text-white">
                  سلة المحذوفات المؤقتة للأقسام (Trash Bin)
                </h2>
                <span className="text-[10px] text-gray-400 block">
                  الأقسام المحذوفة مؤقتاً يمكن استعادتها بأي وقت
                </span>
              </div>
            </div>

            <div className="space-y-3">
              {trashList.length === 0 ? (
                <div className="text-center py-8 text-xs text-gray-500 font-bold">
                  سلة المحذوفات فارغة حالياً
                </div>
              ) : (
                trashList.map((sec) => (
                  <div
                    key={sec.id}
                    className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-between gap-3 text-xs"
                  >
                    <div>
                      <h4 className="font-bold text-white">{sec.titleAr}</h4>
                      <span className="text-[10px] text-gray-400 font-mono block">
                        تاريخ الحذف: {sec.deletedAt ? new Date(sec.deletedAt).toLocaleString('ar-EG') :'سابقاً'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handleRestoreFromTrash(sec.id)}
                        className="px-3 py-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-xs font-bold border border-[#C9A24B]/35 cursor-pointer"
                      >
                        استعادة للمسودة ♻️
                      </button>
                      <button
                        onClick={() => handlePermanentDelete(sec.id)}
                        className="p-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>
        </div>
      )}

      {/* LIVE PREVIEW MODAL WITH VIEWPORT SWITCHER */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/90 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#050506] w-full max-w-5xl h-[92vh] rounded-3xl border border-[#C9A24B]/35 shadow-2xl relative flex flex-col overflow-hidden text-right">
            
            {/* Header Toolbar */}
            <div className="p-4 bg-[#0A0A0D] border-b border-white/15 flex items-center justify-between shrink-0 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">
                  معاينة مسودة الصفحة الرئيسية الحية (Live Draft Preview)
                </h2>
              </div>

              {/* Viewport Switcher */}
              <div className="flex items-center gap-1 bg-[#050506] p-1 rounded-2xl border border-white/15">
                <button
                  onClick={() => setPreviewViewport('desktop')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    previewViewport ==='desktop' ?'bg-[#C9A24B] text-[#050506]' :'text-gray-400'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5" />
                  <span>سطح المكتب</span>
                </button>
                <button
                  onClick={() => setPreviewViewport('tablet')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    previewViewport ==='tablet' ?'bg-[#C9A24B] text-[#050506]' :'text-gray-400'
                  }`}
                >
                  <Tablet className="w-3.5 h-3.5" />
                  <span>تابلت</span>
                </button>
                <button
                  onClick={() => setPreviewViewport('mobile')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                    previewViewport ==='mobile' ?'bg-[#C9A24B] text-[#050506]' :'text-gray-400'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  <span>جوال</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    setShowPreviewModal(false);
                    if (onNavigateHome) {
                      onNavigateHome();
                    } else {
                      window.history.pushState(null,'','/');
                      window.dispatchEvent(new Event('popstate'));
                      window.scrollTo({ top: 0, behavior:'smooth' });
                    }
                  }}
                  className="px-3.5 py-1.5 rounded-xl bg-[#111115] text-gray-200 hover:text-white border border-white/15 font-bold text-xs flex items-center gap-1.5 cursor-pointer hover:border-[#C9A24B]/45 transition-all"
                  title="العودة للواجهة الرئيسية للموقع بنفس التطبيق"
                >
                  <Globe className="w-3.5 h-3.5 text-[#F5F6F8]" />
                  <span>🏠 العودة للموقع</span>
                </button>

                <button
                  onClick={() => {
                    setShowPreviewModal(false);
                    setShowPublishModal(true);
                  }}
                  className="px-4 py-1.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>اعتماد ونشر الآن</span>
                </button>

                <button
                  onClick={() => setShowPreviewModal(false)}
                  className="p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Container Frame embedding real live site according to Viewport */}
            <div className="flex-1 overflow-hidden p-2 sm:p-4 bg-[#050506] flex justify-center items-center">
              <div
                className={`transition-all duration-300 w-full h-full flex items-center justify-center ${
                  previewViewport ==='mobile'
                    ?'max-w-[390px] h-[98%] border-4 border-gray-800 rounded-[32px] overflow-hidden shadow-2xl bg-[#050506]'
                    : previewViewport ==='tablet'
                    ?'max-w-[768px] h-[98%] border-2 border-gray-800 rounded-2xl overflow-hidden shadow-2xl bg-[#050506]'
                    :'w-full h-full rounded-2xl overflow-hidden border border-white/15'
                }`}
              >
                <iframe
                  src="/"
                  className="w-full h-full border-0 bg-[#050506]"
                  title="المعاينة المباشرة للموقع الحقيقي"
                />
              </div>
            </div>

          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-white/15 shadow-2xl p-6 relative text-right space-y-4">
            
            <div className="flex items-center gap-3 border-b border-white/15 pb-3">
              <span className="p-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15">
                <AlertTriangle className="w-6 h-6" />
              </span>
              <div>
                <h2 className="text-base font-black text-white">
                  تأكيد نقل القسم لسلة المحذوفات
                </h2>
                <span className="text-[10px] text-[#D4D7DE] font-bold block">
                  يمكنك استعادته لاحقاً من سلة المحذوفات
                </span>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              سيتم نقل هذا القسم إلى سلة المحذوفات المؤقتة دون فقده نهائياً.
            </p>

            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold cursor-pointer"
              >
                إلغاء الأمر
              </button>
              <button
                type="button"
                onClick={handleSoftDelete}
                className="px-6 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-black text-xs shadow-lg cursor-pointer"
              >
                نقل لسلة المحذوفات �️
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ADD NEW CUSTOM SECTION MODAL */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative text-right space-y-4">
            
            <button
              onClick={() => setShowAddModal(false)}
              className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-gray-400 hover:text-white border border-white/15 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h2 className="text-base font-black text-white flex items-center gap-2 border-b border-white/15 pb-3">
              <Plus className="w-5 h-5 text-[#F5F6F8]" />
              إضافة قسم مخصص جديد
            </h2>

            <form onSubmit={handleCreateNewSection} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">عنوان القسم بالعربية</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: شركاء النجاح والرعاة"
                  value={newSecTitle}
                  onChange={(e) => setNewSecTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">رمز المعرف الفريد (Key Slug)</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: partners_block"
                  value={newSecKey}
                  onChange={(e) => setNewSecKey(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] dir-ltr"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">العنوان الفرعي</label>
                <input
                  type="text"
                  placeholder="موضوع أو بادج توضيحي..."
                  value={newSecSub}
                  onChange={(e) => setNewSecSub(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">الوصف التفصيلي</label>
                <textarea
                  rows={2}
                  placeholder="محتوى القسم..."
                  value={newSecDesc}
                  onChange={(e) => setNewSecDesc(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black hover:bg-[#C9A24B] cursor-pointer"
                >
                  إنشاء وإضافة للمسودة
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* Media Library Picker Modal */}
      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        filterType="image"
        title="اختيار صورة من مكتبة الوسائط المركزية"
        onSelectMedia={(media) => {
          if (editingSection) {
            setEditingSection({
              ...editingSection,
              [mediaPickerField]: media.url,
            });
            onSuccessToast(`تم اختيار صورة القسم من مكتبة الوسائط (${media.name}) �️`);
          }
        }}
      />

    </div>
  );
};
