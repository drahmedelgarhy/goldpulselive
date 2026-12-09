import React, { useState, useEffect } from'react';
import {
  Layers,
  Plus,
  Trash2,
  Edit3,
  Eye,
  EyeOff,
  MoveUp,
  MoveDown,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Link as LinkIcon,
  Globe,
  FileText,
  Share2,
  Info,
  GripVertical,
  ChevronDown,
  ChevronUp,
  Crosshair,
  ExternalLink
} from'lucide-react';
import {
  footerService,
  FooterConfig,
  FooterSection,
  FooterLink
} from'../../../services/footerService';

interface FooterAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const FooterAdminView: React.FC<FooterAdminViewProps> = ({ onSuccessToast }) => {
  const [config, setConfig] = useState<FooterConfig>(() => footerService.getConfig());
  const [activeTab, setActiveTab] = useState<'sections' |'disclaimer'>('sections');
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>(null);

  // Modals / Editing States
  const [isAddSectionModalOpen, setIsAddSectionModalOpen] = useState(false);
  const [newSectionTitleAr, setNewSectionTitleAr] = useState('');
  const [newSectionTitleEn, setNewSectionTitleEn] = useState('');
  const [newSectionType, setNewSectionType] = useState<'links' |'text' |'about' |'social'>('links');
  const [newSectionContentAr, setNewSectionContentAr] = useState('');

  const [activeAddLinkSectionId, setActiveAddLinkSectionId] = useState<string | null>(null);
  const [newLinkTitleAr, setNewLinkTitleAr] = useState('');
  const [newLinkTitleEn, setNewLinkTitleEn] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [newLinkBadge, setNewLinkBadge] = useState('');
  const [newLinkTarget, setNewLinkTarget] = useState<'_self' |'_blank'>('_self');

  // Drag state for sections
  const [draggedSectionIndex, setDraggedSectionIndex] = useState<number | null>(null);

  useEffect(() => {
    const unsub = footerService.subscribe(() => {
      setConfig(footerService.getConfig());
    });
    return () => unsub();
  }, []);

  const handleSaveAll = () => {
    footerService.saveConfig(config);
    if (onSuccessToast) onSuccessToast('تم حفظ جميع تعديلات الفوتر بنجاح!');
  };

  const handleResetToDefaults = () => {
    if (window.confirm('هل أنت تأكد من إرجاع جميع أقسام وعناصر الفوتر إلى الوضع الافتراضي الأصلي؟')) {
      footerService.resetToDefaults();
      if (onSuccessToast) onSuccessToast('تمت إعادة تعيين الفوتر إلى الإعدادات الافتراضية');
    }
  };

  // Section level operations
  const handleToggleHideSection = (sectionId: string) => {
    const updatedSections = config.sections.map((s) =>
      s.id === sectionId ? { ...s, isHidden: !s.isHidden } : s
    );
    const newCfg = { ...config, sections: updatedSections };
    setConfig(newCfg);
    footerService.saveConfig(newCfg);
  };

  const handleDeleteSection = (sectionId: string) => {
    if (window.confirm('هل أنت متاكد من حذف هذا القسم بالكامل من الفوتر؟')) {
      const updatedSections = config.sections.filter((s) => s.id !== sectionId);
      const newCfg = { ...config, sections: updatedSections };
      setConfig(newCfg);
      footerService.saveConfig(newCfg);
      if (onSuccessToast) onSuccessToast('تم حذف القسم بنجاح');
    }
  };

  const handleMoveSection = (index: number, direction:'up' |'down') => {
    const newSections = [...config.sections];
    const targetIdx = direction ==='up' ? index - 1 : index + 1;
    if (targetIdx< 0 || targetIdx >= newSections.length) return;

    const temp = newSections[index];
    newSections[index] = newSections[targetIdx];
    newSections[targetIdx] = temp;

    // Reassign orders
    newSections.forEach((s, idx) => {
      s.order = idx + 1;
    });

    const newCfg = { ...config, sections: newSections };
    setConfig(newCfg);
    footerService.saveConfig(newCfg);
  };

  const handleCreateSection = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSectionTitleAr.trim()) return;

    footerService.addSection({
      titleAr: newSectionTitleAr.trim(),
      titleEn: newSectionTitleEn.trim() || newSectionTitleAr.trim(),
      type: newSectionType,
      contentAr: newSectionContentAr.trim(),
      order: config.sections.length + 1,
      isHidden: false,
      links: []
    });

    setNewSectionTitleAr('');
    setNewSectionTitleEn('');
    setNewSectionType('links');
    setNewSectionContentAr('');
    setIsAddSectionModalOpen(false);
    if (onSuccessToast) onSuccessToast('تمت إضافة القسم الجديد بنجاح! ✨');
  };

  // Link level operations
  const handleCreateLink = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAddLinkSectionId || !newLinkTitleAr.trim() || !newLinkUrl.trim()) return;

    footerService.addLinkToSection(activeAddLinkSectionId, {
      titleAr: newLinkTitleAr.trim(),
      titleEn: newLinkTitleEn.trim() || newLinkTitleAr.trim(),
      url: newLinkUrl.trim(),
      badge: newLinkBadge.trim() || undefined,
      target: newLinkTarget,
      isHidden: false,
      order: 99
    });

    setNewLinkTitleAr('');
    setNewLinkTitleEn('');
    setNewLinkUrl('');
    setNewLinkBadge('');
    setNewLinkTarget('_self');
    setActiveAddLinkSectionId(null);
    if (onSuccessToast) onSuccessToast('تمت إضافة الرابط للقسم بنجاح! �');
  };

  const handleToggleHideLink = (sectionId: string, linkId: string) => {
    footerService.toggleHideLink(sectionId, linkId);
  };

  const handleDeleteLink = (sectionId: string, linkId: string) => {
    if (window.confirm('هل تريد حذف هذا الرابط من القسم؟')) {
      footerService.deleteLink(sectionId, linkId);
      if (onSuccessToast) onSuccessToast('تم حذف الرابط');
    }
  };

  const handleMoveLink = (sectionId: string, linkIdx: number, direction:'up' |'down') => {
    const sec = config.sections.find((s) => s.id === sectionId);
    if (!sec) return;

    const newLinks = [...sec.links];
    const targetIdx = direction ==='up' ? linkIdx - 1 : linkIdx + 1;
    if (targetIdx< 0 || targetIdx >= newLinks.length) return;

    const temp = newLinks[linkIdx];
    newLinks[linkIdx] = newLinks[targetIdx];
    newLinks[targetIdx] = temp;

    newLinks.forEach((l, idx) => {
      l.order = idx + 1;
    });

    footerService.updateSection(sectionId, { links: newLinks });
  };

  const handleUpdateSectionTitle = (sectionId: string, field:'titleAr' |'titleEn' |'contentAr', val: string) => {
    const updated = config.sections.map((s) =>
      s.id === sectionId ? { ...s, [field]: val } : s
    );
    const newCfg = { ...config, sections: updated };
    setConfig(newCfg);
  };

  const handleUpdateLinkField = (
    sectionId: string,
    linkId: string,
    field: keyof FooterLink,
    val: any
  ) => {
    const sec = config.sections.find((s) => s.id === sectionId);
    if (!sec) return;

    const updatedLinks = sec.links.map((l) =>
      l.id === linkId ? { ...l, [field]: val } : l
    );

    const updatedSections = config.sections.map((s) =>
      s.id === sectionId ? { ...s, links: updatedLinks } : s
    );

    const newCfg = { ...config, sections: updatedSections };
    setConfig(newCfg);
  };

  // Drag and drop handler for sections
  const handleDragStart = (idx: number) => {
    setDraggedSectionIndex(idx);
  };

  const handleDragOver = (e: React.DragEvent, idx: number) => {
    e.preventDefault();
    if (draggedSectionIndex === null || draggedSectionIndex === idx) return;

    const newSections = [...config.sections];
    const item = newSections[draggedSectionIndex];
    newSections.splice(draggedSectionIndex, 1);
    newSections.splice(idx, 0, item);

    newSections.forEach((s, orderIdx) => {
      s.order = orderIdx + 1;
    });

    setDraggedSectionIndex(idx);
    setConfig({ ...config, sections: newSections });
  };

  const handleDragEnd = () => {
    setDraggedSectionIndex(null);
    footerService.saveConfig(config);
  };

  return (
    <div className="space-y-6 dir-rtl text-right">
      
      {/* Top Action Header Bar */}
      <div className="bg-[#0A0A0D] border border-white/15 p-6 rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-[#111115] text-[#F5F6F8] rounded-2xl border border-[#C9A24B]/35">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                لوحة إدارة أقسام الفوتر (Footer Manager)
                <span className="text-[10px] font-mono text-[#F5F6F8] bg-[#111115] px-2.5 py-0.5 rounded-full border border-[#C9A24B]/35">
                  Live Footer CMS
                </span>
              </h1>
              <p className="text-xs text-gray-400 mt-1">
                التحكم الكامل في جميع الأقسام والروابط والنصوص وإخلاء المسؤولية أسفل الموقع بدون تعديل الكود.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleResetToDefaults}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-gray-300 hover:text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/40 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة تعيين للأصلي</span>
          </button>

          <button
            onClick={() => setIsAddSectionModalOpen(true)}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-white border border-white/15 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#F5F6F8]" />
            <span>إضافة قسم جديد</span>
          </button>

          <button
            onClick={handleSaveAll}
            className="px-5 py-2.5 rounded-2xl bg-gradient-to-r from-[#C9A24B] via-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-95 transition-all shadow-xl flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>حفظ كل التغييرات</span>
          </button>
        </div>
      </div>

      {/* Tabs Row */}
      <div className="flex items-center gap-2 border-b border-white/15 pb-2">
        <button
          onClick={() => setActiveTab('sections')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab ==='sections'
              ?'bg-[#C9A24B] text-[#050506] shadow-lg font-black'
              :'bg-[#0A0A0D] text-gray-400 hover:text-white border border-white/15'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>أقسام وروابط الفوتر ({config.sections.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('disclaimer')}
          className={`px-5 py-2.5 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
            activeTab ==='disclaimer'
              ?'bg-[#C9A24B] text-[#050506] shadow-lg font-black'
              :'bg-[#0A0A0D] text-gray-400 hover:text-white border border-white/15'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>إخلاء المسؤولية وحقوق الملكية</span>
        </button>
      </div>

      {/* TAB 1: Sections Manager */}
      {activeTab ==='sections' && (
        <div className="space-y-4">
          
          <div className="bg-[#111115]/60 p-3.5 rounded-2xl border border-white/15 text-xs text-gray-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Crosshair className="w-4 h-4 text-[#F5F6F8]" />
              <span>
                يمكنك إعادة ترتيب الأقسام عبر السحب والإفلات (Drag & Drop) أو باستخدام أزرار الترتيب (الأعلى/الأسفل).
              </span>
            </div>
            <span className="text-[11px] font-mono text-[#F5F6F8] bg-[#17171D] px-2 py-0.5 rounded border border-[#C9A24B]/35">
              تلقائي التحديث
            </span>
          </div>

          <div className="space-y-4">
            {config.sections.map((section, index) => {
              const isExpanded = expandedSectionId === section.id;

              return (
                <div
                  key={section.id}
                  draggable
                  onDragStart={() => handleDragStart(index)}
                  onDragOver={(e) => handleDragOver(e, index)}
                  onDragEnd={handleDragEnd}
                  className={`bg-[#0A0A0D] rounded-3xl border transition-all shadow-lg ${
                    section.isHidden
                      ?'border-gray-800 opacity-60'
                      :'border-white/15 hover:border-[#C9A24B]/45'
                  }`}
                >
                  {/* Section Header */}
                  <div className="p-4 sm:p-5 flex items-center justify-between gap-3 border-b border-white/15/60 bg-[#0A0A0D]">
                    <div className="flex items-center gap-3">
                      <div className="cursor-grab active:cursor-grabbing p-1 text-gray-500 hover:text-gray-300" title="اسحب لإعادة الترتيب">
                        <GripVertical className="w-5 h-5" />
                      </div>

                      <span className="w-7 h-7 rounded-xl bg-[#111115] text-[#F5F6F8] font-mono font-black text-xs flex items-center justify-center border border-white/15">
                        {index + 1}
                      </span>

                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-black text-white">
                            {section.titleAr}
                          </h3>
                          <span className="text-[10px] font-mono text-gray-400 bg-[#111115] px-2 py-0.5 rounded-full border border-white/15">
                            {section.type ==='about'
                              ?'عن الموقع'
                              : section.type ==='social'
                              ?'منصات التواصل'
                              : section.type ==='text'
                              ?'فقرة نصية'
                              :`روابط (${section.links.length})`}
                          </span>
                          {section.isHidden && (
                            <span className="text-[10px] bg-[#111115] text-[#D4D7DE] px-2 py-0.5 rounded-full border border-white/15 font-bold">
                              مخفي حالياً
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-400 font-mono mt-0.5">
                          En: {section.titleEn || section.titleAr}
                        </p>
                      </div>
                    </div>

                    {/* Section Action Buttons */}
                    <div className="flex items-center gap-1.5">
                      {/* Move Up/Down */}
                      <button
                        onClick={() => handleMoveSection(index,'up')}
                        disabled={index === 0}
                        className="p-1.5 rounded-xl bg-[#111115] text-gray-300 hover:text-white disabled:opacity-30 border border-white/15 cursor-pointer"
                        title="تحريك لأعلى"
                      >
                        <ChevronUp className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleMoveSection(index,'down')}
                        disabled={index === config.sections.length - 1}
                        className="p-1.5 rounded-xl bg-[#111115] text-gray-300 hover:text-white disabled:opacity-30 border border-white/15 cursor-pointer"
                        title="تحريك لأسفل"
                      >
                        <ChevronDown className="w-4 h-4" />
                      </button>

                      {/* Show/Hide */}
                      <button
                        onClick={() => handleToggleHideSection(section.id)}
                        className={`p-2 rounded-xl border transition-all cursor-pointer ${
                          section.isHidden
                            ?'bg-[#111115] text-[#D4D7DE] border-white/15'
                            :'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                        }`}
                        title={section.isHidden ?'إظهار القسم' :'إخفاء القسم'}
                      >
                        {section.isHidden ?<EyeOff className="w-4 h-4" /> :<Eye className="w-4 h-4" />}
                      </button>

                      {/* Expand/Collapse */}
                      <button
                        onClick={() => setExpandedSectionId(isExpanded ? null : section.id)}
                        className="p-2 rounded-xl bg-[#111115] text-gray-200 hover:text-white border border-white/15 cursor-pointer flex items-center gap-1 text-xs font-bold"
                      >
                        <Edit3 className="w-4 h-4 text-[#F5F6F8]" />
                        <span>{isExpanded ?'إغلاق التعديل' :'تعديل التفاصيل'}</span>
                      </button>

                      {/* Delete */}
                      <button
                        onClick={() => handleDeleteSection(section.id)}
                        className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 cursor-pointer"
                        title="حذف القسم"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Expanded Section Editor */}
                  {isExpanded && (
                    <div className="p-5 space-y-5 bg-[#050506] rounded-b-3xl border-t border-white/15 animate-fadeIn">
                      
                      {/* Title Edit Form */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="text-xs font-bold text-gray-300 block mb-1">
                            عنوان القسم (عربي)
                          </label>
                          <input
                            type="text"
                            value={section.titleAr}
                            onChange={(e) =>
                              handleUpdateSectionTitle(section.id,'titleAr', e.target.value)
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="text-xs font-bold text-gray-300 block mb-1">
                            عنوان القسم (English)
                          </label>
                          <input
                            type="text"
                            value={section.titleEn ||''}
                            onChange={(e) =>
                              handleUpdateSectionTitle(section.id,'titleEn', e.target.value)
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Text/About Content Textarea */}
                      {(section.type ==='about' || section.type ==='text') && (
                        <div>
                          <label className="text-xs font-bold text-gray-300 block mb-1">
                            محتوى الفقرة / الشرح النصي للقسم
                          </label>
                          <textarea
                            rows={3}
                            value={section.contentAr ||''}
                            onChange={(e) =>
                              handleUpdateSectionTitle(section.id,'contentAr', e.target.value)
                            }
                            className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none"
                          />
                        </div>
                      )}

                      {/* Links Table Editor */}
                      {section.type ==='links' && (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between pt-2 border-t border-white/15">
                            <h4 className="text-xs font-black text-white flex items-center gap-1.5">
                              <LinkIcon className="w-4 h-4 text-[#F5F6F8]" />
                              <span>قائمة روابط هذا القسم ({section.links.length})</span>
                            </h4>

                            <button
                              onClick={() => setActiveAddLinkSectionId(section.id)}
                              className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>إضافة رابط لهذا القسم</span>
                            </button>
                          </div>

                          {section.links.length === 0 ? (
                            <div className="p-4 rounded-xl bg-[#0A0A0D] border border-white/15 text-center text-xs text-gray-400">
                              لا توجد روابط في هذا القسم حالياً. انقر فوق"إضافة رابط" للبدء.
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {section.links.map((link, linkIdx) => (
                                <div
                                  key={link.id}
                                  className={`p-3 rounded-2xl bg-[#0A0A0D] border flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                                    link.isHidden ?'opacity-50 border-gray-800' :'border-white/15'
                                  }`}
                                >
                                  <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-4 gap-2 flex-1">
                                    {/* Title Ar */}
                                    <div>
                                      <span className="text-[10px] text-gray-500 block mb-0.5">العنوان بالعربي</span>
                                      <input
                                        type="text"
                                        value={link.titleAr}
                                        onChange={(e) =>
                                          handleUpdateLinkField(section.id, link.id,'titleAr', e.target.value)
                                        }
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#050506] border border-white/15 text-xs text-white"
                                      />
                                    </div>

                                    {/* URL / Route */}
                                    <div>
                                      <span className="text-[10px] text-gray-500 block mb-0.5">الرابط / المسار (URL)</span>
                                      <input
                                        type="text"
                                        value={link.url}
                                        onChange={(e) =>
                                          handleUpdateLinkField(section.id, link.id,'url', e.target.value)
                                        }
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#050506] border border-white/15 text-xs text-white font-mono"
                                      />
                                    </div>

                                    {/* Badge */}
                                    <div>
                                      <span className="text-[10px] text-gray-500 block mb-0.5">شارة مميزة (اختياري)</span>
                                      <input
                                        type="text"
                                        value={link.badge ||''}
                                        placeholder="مثال: ✨ AI أو جديد"
                                        onChange={(e) =>
                                          handleUpdateLinkField(section.id, link.id,'badge', e.target.value)
                                        }
                                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#050506] border border-white/15 text-xs text-white"
                                      />
                                    </div>

                                    {/* Target */}
                                    <div>
                                      <span className="text-[10px] text-gray-500 block mb-0.5">نوع التوجيه</span>
                                      <select
                                        value={link.target ||'_self'}
                                        onChange={(e) =>
                                          handleUpdateLinkField(section.id, link.id,'target', e.target.value)
                                        }
                                        className="w-full px-2 py-1.5 rounded-lg bg-[#050506] border border-white/15 text-xs text-white"
                                      >
                                        <option value="_self">داخل الموقع (SPA)</option>
                                        <option value="_blank">نافذة خارجية جديدة</option>
                                      </select>
                                    </div>
                                  </div>

                                  {/* Link Action Tools */}
                                  <div className="flex items-center gap-1 justify-end shrink-0">
                                    <button
                                      onClick={() => handleMoveLink(section.id, linkIdx,'up')}
                                      disabled={linkIdx === 0}
                                      className="p-1 rounded-lg bg-[#111115] text-gray-300 hover:text-white disabled:opacity-30 border border-white/15"
                                    >
                                      <ChevronUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleMoveLink(section.id, linkIdx,'down')}
                                      disabled={linkIdx === section.links.length - 1}
                                      className="p-1 rounded-lg bg-[#111115] text-gray-300 hover:text-white disabled:opacity-30 border border-white/15"
                                    >
                                      <ChevronDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      onClick={() => handleToggleHideLink(section.id, link.id)}
                                      className={`p-1.5 rounded-lg border ${
                                        link.isHidden ?'bg-[#111115] text-[#D4D7DE] border-white/15' :'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                                      }`}
                                    >
                                      {link.isHidden ?<EyeOff className="w-3.5 h-3.5" /> :<Eye className="w-3.5 h-3.5" />}
                                    </button>
                                    <button
                                      onClick={() => handleDeleteLink(section.id, link.id)}
                                      className="p-1.5 rounded-lg bg-[#111115] text-[#D4D7DE] border border-white/15"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div className="pt-2 flex justify-end">
                        <button
                          onClick={handleSaveAll}
                          className="px-4 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 flex items-center gap-1.5 cursor-pointer"
                        >
                          <Save className="w-4 h-4" />
                          <span>حفظ تعديلات القسم</span>
                        </button>
                      </div>

                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: Risk Disclaimer & Copyright Editor */}
      {activeTab ==='disclaimer' && (
        <div className="bg-[#0A0A0D] border border-white/15 p-6 rounded-3xl space-y-6 shadow-xl">
          
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <div>
              <h2 className="text-base font-black text-white flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#F5F6F8]" />
                إعدادات نصوص إخلاء المسؤولية وحقوق الملكية
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                تعديل النصوص القانونية المعروضة في الشريط السفلي للفوتر وإخفاؤها أو إظهارها.
              </p>
            </div>
          </div>

          {/* Disclaimer Box */}
          <div className="bg-[#050506] p-5 rounded-2xl border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[#F5F6F8] flex items-center gap-2">
                <AlertTriangle className="w-4 h-4" />
                شريط إخلاء المسؤولية عن المخاطر (Risk Disclaimer)
              </span>

              <button
                onClick={() => setConfig({ ...config, showDisclaimer: !config.showDisclaimer })}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  config.showDisclaimer
                    ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                    :'bg-[#111115] text-[#D4D7DE] border-white/15'
                }`}
              >
                {config.showDisclaimer ?<Eye className="w-4 h-4" /> :<EyeOff className="w-4 h-4" />}
                <span>{config.showDisclaimer ?'ظاهر بالموقع' :'مخفي بالموقع'}</span>
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                نص إخلاء المسؤولية (باللغة العربية)
              </label>
              <textarea
                rows={3}
                value={config.disclaimerAr}
                onChange={(e) => setConfig({ ...config, disclaimerAr: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                Risk Disclaimer Text (English)
              </label>
              <textarea
                rows={3}
                value={config.disclaimerEn}
                onChange={(e) => setConfig({ ...config, disclaimerEn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none font-sans"
              />
            </div>
          </div>

          {/* Copyright Box */}
          <div className="bg-[#050506] p-5 rounded-2xl border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-white flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#F5F6F8]" />
                شريط حقوق الملكية والنشر (Copyright Text)
              </span>

              <button
                onClick={() => setConfig({ ...config, showCopyright: !config.showCopyright })}
                className={`px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  config.showCopyright
                    ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                    :'bg-[#111115] text-[#D4D7DE] border-white/15'
                }`}
              >
                {config.showCopyright ?<Eye className="w-4 h-4" /> :<EyeOff className="w-4 h-4" />}
                <span>{config.showCopyright ?'ظاهر بالموقع' :'مخفي بالموقع'}</span>
              </button>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                نص حقوق النشر (باللغة العربية)
              </label>
              <input
                type="text"
                value={config.copyrightAr}
                onChange={(e) => setConfig({ ...config, copyrightAr: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                Copyright Text (English)
              </label>
              <input
                type="text"
                value={config.copyrightEn}
                onChange={(e) => setConfig({ ...config, copyrightEn: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white focus:border-[#C9A24B] focus:outline-none font-sans"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              onClick={handleSaveAll}
              className="px-6 py-3 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 flex items-center gap-2 cursor-pointer shadow-xl"
            >
              <Save className="w-4 h-4" />
              <span>حفظ جميع إعدادات الفوتر</span>
            </button>
          </div>
        </div>
      )}

      {/* Modal: Add Section */}
      {isAddSectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-lg rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative">
            <h3 className="text-base font-black text-white mb-1">إضافة قسم جديد لفوتر الموقع</h3>
            <p className="text-xs text-gray-400 mb-4">أنشئ عموداً جديداً للروابط أو النص أسفل الموقع</p>

            <form onSubmit={handleCreateSection} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">عنوان القسم (عربي)</label>
                <input
                  type="text"
                  required
                  value={newSectionTitleAr}
                  onChange={(e) => setNewSectionTitleAr(e.target.value)}
                  placeholder="مثال: الخدمات المالية"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">عنوان القسم (English)</label>
                <input
                  type="text"
                  value={newSectionTitleEn}
                  onChange={(e) => setNewSectionTitleEn(e.target.value)}
                  placeholder="e.g. Financial Services"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white font-sans"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">نوع القسم</label>
                <select
                  value={newSectionType}
                  onChange={(e) => setNewSectionType(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                >
                  <option value="links">قائمة روابط (Standard Links List)</option>
                  <option value="text">فقرة نصية (Custom Text Block)</option>
                  <option value="about">عن الموقع وشعار المنصة (About Section)</option>
                  <option value="social">شبكة أيقونات التواصل (Social Icons Grid)</option>
                </select>
              </div>

              {(newSectionType ==='text' || newSectionType ==='about') && (
                <div>
                  <label className="text-xs font-bold text-gray-300 block mb-1">المحتوى النصي</label>
                  <textarea
                    rows={3}
                    value={newSectionContentAr}
                    onChange={(e) => setNewSectionContentAr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                  />
                </div>
              )}

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddSectionModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black cursor-pointer shadow-lg"
                >
                  إنشاء القسم
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Link to Section */}
      {activeAddLinkSectionId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative">
            <h3 className="text-base font-black text-white mb-1">إضافة رابط جديد للقسم</h3>
            <p className="text-xs text-gray-400 mb-4">حدد عنوان الرابط والمسار داخل الموقع أو خارجياً</p>

            <form onSubmit={handleCreateLink} className="space-y-3.5">
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">عنوان الرابط (عربي)</label>
                <input
                  type="text"
                  required
                  value={newLinkTitleAr}
                  onChange={(e) => setNewLinkTitleAr(e.target.value)}
                  placeholder="مثال: الأسعار المباشرة"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">عنوان الرابط (English)</label>
                <input
                  type="text"
                  value={newLinkTitleEn}
                  onChange={(e) => setNewLinkTitleEn(e.target.value)}
                  placeholder="e.g. Live Prices"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white font-sans"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">الرابط / المسار (URL)</label>
                <input
                  type="text"
                  required
                  value={newLinkUrl}
                  onChange={(e) => setNewLinkUrl(e.target.value)}
                  placeholder="مثال: /prices أو /chart-analyst أو #contact أو رابط خارجي"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">شارة مميزة Badge (اختياري)</label>
                <input
                  type="text"
                  value={newLinkBadge}
                  onChange={(e) => setNewLinkBadge(e.target.value)}
                  placeholder="مثال: جديد أو ✨ AI"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">طريقة الفتح</label>
                <select
                  value={newLinkTarget}
                  onChange={(e) => setNewLinkTarget(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white"
                >
                  <option value="_self">داخل التطبيق (SPA View)</option>
                  <option value="_blank">نافذة خارجية جديدة (_blank)</option>
                </select>
              </div>

              <div className="pt-3 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setActiveAddLinkSectionId(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#111115] text-gray-300 text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] text-xs font-black cursor-pointer shadow-lg"
                >
                  إضافة الرابط
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
