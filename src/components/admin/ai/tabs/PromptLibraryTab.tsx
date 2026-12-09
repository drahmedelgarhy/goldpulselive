import React, { useState } from'react';
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Crosshair,
  Copy,
  Tag,
  Play,
  RotateCcw,
  Check,
  X,
  FileCode,
  Layers
} from'lucide-react';
import { PromptTemplate, PromptCategory, PromptVariable } from'../../../../types/aiStudio';
import { aiService } from'../../../../services/aiService';

interface PromptLibraryTabProps {
  prompts: PromptTemplate[];
  onPromptsChange: (prompts: PromptTemplate[]) => void;
  onRunPromptInGenerator: (prompt: PromptTemplate) => void;
  onSuccessToast: (msg: string) => void;
}

export const PromptLibraryTab: React.FC<PromptLibraryTabProps> = ({
  prompts = [],
  onPromptsChange,
  onRunPromptInGenerator,
  onSuccessToast,
}) => {
  const safePrompts = prompts || [];
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [editingPrompt, setEditingPrompt] = useState<PromptTemplate | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const categories: { id: string; nameAr: string }[] = [
    { id:'all', nameAr:'جميع القوالب' },
    { id:'financial_analysis', nameAr:'التحليل المالي والذهب' },
    { id:'news_articles', nameAr:'المقالات والأخبار' },
    { id:'seo_meta', nameAr:'SEO والميتا داتا' },
    { id:'translation', nameAr:'الترجمة المالية' },
    { id:'landing_pages', nameAr:'صفحات الهبوط' },
    { id:'social_marketing', nameAr:'التسويق والسوشيال' },
    { id:'general', nameAr:'قوالب عامة' },
  ];

  const filteredPrompts = safePrompts.filter((p) => {
    if (!p) return false;
    const matchesCat = selectedCategory ==='all' || p.category === selectedCategory;
    const matchesSearch =
      (p.titleAr ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.title ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.descriptionAr ||'').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (p.tags || []).some((t) => (t ||'').toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCat && matchesSearch;
  });

  const handleOpenNewPrompt = () => {
    const newPrompt: PromptTemplate = {
      id:'prompt_custom_' + Date.now(),
      title:'New Prompt Template',
      titleAr:'قالب أمر جديد مخصص',
      category:'financial_analysis',
      descriptionAr:'وصف موجه القالب والغرض منه',
      systemInstruction:'أنت خبير محتوى مالي لمنصة نبض الذهب مباشر.',
      promptText:'قم بإعداد تقرير حولي الموضوع التالي:\n- الموضوع: {{topic}}\n- التفاصيل: {{details}}',
      variables: [
        { key:'topic', labelAr:'الموضوع', defaultValue:'أسعار الذهب اليوم' },
        { key:'details', labelAr:'التفاصيل', defaultValue:'ارتفاع أونصة الذهب' },
      ],
      tags: ['مخصص','GoldPulse Live'],
      isCustom: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEditingPrompt(newPrompt);
    setIsModalOpen(true);
  };

  const handleEditPrompt = (prompt: PromptTemplate) => {
    setEditingPrompt({ ...prompt });
    setIsModalOpen(true);
  };

  const handleSavePrompt = () => {
    if (!editingPrompt) return;
    if (!editingPrompt.titleAr.trim() || !editingPrompt.promptText.trim()) {
      alert('يرجى ملء اسم القالب ونصه البرمجي');
      return;
    }
    const updated = aiService.savePrompt(editingPrompt);
    onPromptsChange(aiService.getPrompts());
    setIsModalOpen(false);
    setEditingPrompt(null);
    onSuccessToast(`تم حفظ قالب الأمر"${updated.titleAr}" بنجاح ✨`);
  };

  const handleDeletePrompt = (id: string, titleAr: string) => {
    if (confirm(`هل أنت أصلًا متاكد من حذف قالب الأمر"${titleAr}"؟`)) {
      aiService.deletePrompt(id);
      onPromptsChange(aiService.getPrompts());
      onSuccessToast(`تم حذف القالب"${titleAr}"`);
    }
  };

  const handleResetDefaults = () => {
    if (confirm('هل تريد إعادة تعيين كافة القوالب إلى القوالب القياسية العشرة المعتمدة؟')) {
      const resetList = aiService.resetPromptsToDefault();
      onPromptsChange(resetList);
      onSuccessToast('تمت إعادة تعيين القوالب القياسية الـ 10 بنجاح �');
    }
  };

  const handleCopyPromptText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
    onSuccessToast('تم نسخ نص القالب للحافظة');
  };

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-[#111115] border border-white/15">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
            <span>مكتبة الأوامر والقوالب (Prompt Library)</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            إدارة وإنشاء القوالب الجاهزة القابلة لإعادة الاستخدام لمعالجة تحليلات الذهب، المقالات، والترجمة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleResetDefaults}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-gray-300 font-bold text-xs flex items-center gap-2 border border-white/15 transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-gray-400" />
            <span>استعادة القوالب القياسية</span>
          </button>

          <button
            onClick={handleOpenNewPrompt}
            className="px-5 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-extrabold text-xs flex items-center gap-2 transition shadow-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إنشاء قالب أمر جديد</span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Categories Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 lg:pb-0 no-scrollbar">
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 transition cursor-pointer ${
                selectedCategory === cat.id
                  ?'bg-[#C9A24B] text-[#111115]'
                  :'bg-[#111115] text-gray-400 hover:text-white border border-white/15'
              }`}
            >
              {cat.nameAr}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative shrink-0 w-full lg:w-72">
          <Search className="w-4 h-4 text-gray-500 absolute top-1/2 right-3 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث في القوالب والوسوم..."
            className="w-full pr-9 pl-4 py-2.5 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      {/* Prompts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredPrompts.map((p) => (
          <div
            key={p.id}
            className="p-5 rounded-3xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/45 transition flex flex-col justify-between space-y-4 group"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#111115] text-[#F5F6F8] text-[10px] font-bold">
                      {categories.find((c) => c.id === p.category)?.nameAr || p.category}
                    </span>
                    {p.isCustom && (
                      <span className="px-2 py-0.5 rounded-md bg-[#111115] text-[#F5F6F8] text-[10px] font-bold">
                        مخصص
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-white group-hover:text-[#F5F6F8] transition">
                    {p.titleAr}
                  </h3>
                  <span className="text-[11px] font-mono text-gray-500 block">{p.title}</span>
                </div>

                <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                  <button
                    onClick={() => handleCopyPromptText(p.promptText, p.id)}
                    title="نسخ نص القالب"
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white transition cursor-pointer"
                  >
                    {copiedId === p.id ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    onClick={() => handleEditPrompt(p)}
                    title="تعديل القالب"
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white transition cursor-pointer"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>

                  <button
                    onClick={() => handleDeletePrompt(p.id, p.titleAr)}
                    title="حذف القالب"
                    className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-[#F5F6F8] transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <p className="mt-3 text-xs text-gray-400 leading-relaxed line-clamp-2">
                {p.descriptionAr}
              </p>

              {/* Tags */}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {p.tags.map((t) => (
                  <span key={t} className="px-2 py-0.5 rounded-lg bg-[#111115] text-gray-400 text-[10px] flex items-center gap-1">
                    <Tag className="w-2.5 h-2.5 text-gray-500" />
                    <span>{t}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Code preview box */}
            <div className="pt-3 border-t border-white/15 space-y-3">
              <div className="p-3 rounded-xl bg-[#111115] border border-white/15 font-mono text-[11px] text-gray-300 max-h-24 overflow-y-auto leading-relaxed">
                {p.promptText}
              </div>

              <button
                onClick={() => onRunPromptInGenerator(p)}
                className="w-full py-2.5 rounded-xl bg-[#17171D] hover:bg-[#C9A24B] text-white hover:text-[#111115] font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" />
                <span>تشغيل القالب في المولد المباشر</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Edit / Add Prompt Modal */}
      {isModalOpen && editingPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-3xl bg-[#111115] border border-white/15 p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
                <span>{editingPrompt.isCustom ?'تعديل / إضافة قالب أمر' :'تعديل القالب القياسي'}</span>
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">اسم القالب بالعربية *</label>
                <input
                  type="text"
                  value={editingPrompt.titleAr ||''}
                  onChange={(e) => setEditingPrompt({ ...editingPrompt, titleAr: e.target.value })}
                  placeholder="مثال: تحليل أسعار الذهب الفني"
                  className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">الاسم المعرّف (English Key)</label>
                <input
                  type="text"
                  value={editingPrompt.title ||''}
                  onChange={(e) => setEditingPrompt({ ...editingPrompt, title: e.target.value })}
                  placeholder="Generate Gold Analysis"
                  className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">التصنيف *</label>
                <select
                  value={editingPrompt.category ||'financial_analysis'}
                  onChange={(e) => setEditingPrompt({ ...editingPrompt, category: e.target.value as PromptCategory })}
                  className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                >
                  <option value="financial_analysis">التحليل المالي والذهب</option>
                  <option value="news_articles">المقالات والأخبار</option>
                  <option value="seo_meta">SEO والميتا داتا</option>
                  <option value="translation">الترجمة المالية</option>
                  <option value="landing_pages">صفحات الهبوط</option>
                  <option value="social_marketing">التسويق والسوشيال</option>
                  <option value="general">قوالب عامة</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">الوسوم (مفصولة بفاصلة)</label>
                <input
                  type="text"
                  value={(editingPrompt.tags || []).join(',')}
                  onChange={(e) =>
                    setEditingPrompt({
                      ...editingPrompt,
                      tags: e.target.value.split(',').map((t) => t.trim()).filter(Boolean),
                    })
                  }
                  placeholder="ذهب, تحليلات, الفيدرالي"
                  className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-300">الوصف الموجز للقالب</label>
              <input
                type="text"
                value={editingPrompt.descriptionAr ||''}
                onChange={(e) => setEditingPrompt({ ...editingPrompt, descriptionAr: e.target.value })}
                placeholder="توليد تقرير تحليلي لأسعار الذهب بناء على المعطيات المرفقة"
                className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-300">توجيه النظام الخاص (System Instruction Override)</label>
              <textarea
                rows={2}
                value={editingPrompt.systemInstruction ||''}
                onChange={(e) => setEditingPrompt({ ...editingPrompt, systemInstruction: e.target.value })}
                placeholder="أنت المحلل المالي الأول لـ GoldPulse Live..."
                className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#F5F6F8]">نص القالب مع المتغيرات (Prompt Template Text) *</label>
                <span className="text-[10px] text-gray-400">استخدم {"{{اسم_المتغير}}"} لإدراج خانات التعبئة</span>
              </div>
              <textarea
                rows={6}
                value={editingPrompt.promptText ||''}
                onChange={(e) => setEditingPrompt({ ...editingPrompt, promptText: e.target.value })}
                className="w-full p-3 rounded-xl bg-[#111115] border border-white/15 text-white font-mono text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
              />
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-3 border-t border-white/15 pt-4">
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-300 font-bold text-xs"
              >
                إلغاء
              </button>
              <button
                onClick={handleSavePrompt}
                className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-extrabold text-xs"
              >
                حفظ القالب
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
