import React, { useState, useEffect } from'react';
import {
  Scale,
  FileText,
  Save,
  RotateCcw,
  Eye,
  CheckCircle,
  Plus,
  Trash2,
  Globe,
  Search,
  Lock,
  HelpCircle,
  BookOpen,
  Info,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  AlertCircle,
  Crosshair
} from'lucide-react';
import { legalPagesService, LegalPageData, FaqItem, HelpGuideSection } from'../../../services/legalPagesService';
import Markdown from'react-markdown';

export const LegalPagesAdminView: React.FC = () => {
  const [pages, setPages] = useState<LegalPageData[]>(() => legalPagesService.getAllPages());
  const [selectedSlug, setSelectedSlug] = useState<string>('privacy');
  const [editingPage, setEditingPage] = useState<LegalPageData | null>(null);
  
  const [activeTab, setActiveTab] = useState<'content' |'seo' |'faq' |'preview'>('content');
  const [activeLang, setActiveLang] = useState<'ar' |'en'>('ar');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    const page = pages.find((p) => p.slug === selectedSlug) || pages[0];
    if (page) {
      setEditingPage(JSON.parse(JSON.stringify(page)));
    }
  }, [selectedSlug, pages]);

  const handlePageSelect = (slug: string) => {
    setSelectedSlug(slug);
  };

  const handleSave = () => {
    if (!editingPage) return;
    legalPagesService.savePage(editingPage);
    setPages(legalPagesService.getAllPages());
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleResetDefaults = () => {
    if (window.confirm('هل أنت تأكد من إعادة تعيين جميع الصفحات القانونية إلى النصوص الرسمية الافتراضية؟')) {
      legalPagesService.resetToDefaults();
      const updated = legalPagesService.getAllPages();
      setPages(updated);
      const curr = updated.find((p) => p.slug === selectedSlug);
      if (curr) setEditingPage(JSON.parse(JSON.stringify(curr)));
    }
  };

  // FAQ Item Handlers
  const handleAddFaqItem = () => {
    if (!editingPage) return;
    const newItem: FaqItem = {
      id:`faq_${Date.now()}`,
      category:'general',
      questionAr:'عنوان السؤال الجديد',
      answerAr:'إجابة السؤال التفصيلية هنا...',
      questionEn:'New Question Title',
      answerEn:'Detailed answer goes here...'
    };
    const items = editingPage.faqItems || [];
    setEditingPage({
      ...editingPage,
      faqItems: [...items, newItem]
    });
  };

  const handleUpdateFaqItem = (index: number, field: keyof FaqItem, val: string) => {
    if (!editingPage || !editingPage.faqItems) return;
    const items = [...editingPage.faqItems];
    items[index] = { ...items[index], [field]: val };
    setEditingPage({ ...editingPage, faqItems: items });
  };

  const handleDeleteFaqItem = (index: number) => {
    if (!editingPage || !editingPage.faqItems) return;
    const items = [...editingPage.faqItems];
    items.splice(index, 1);
    setEditingPage({ ...editingPage, faqItems: items });
  };

  if (!editingPage) return null;

  return (
    <div className="space-y-6">
      {/* Top Admin Header */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <Scale className="w-6 h-6 text-[#F5F6F8]" />
            <span>القوانين والصفحات القانونية (Legal & Pages CMS)</span>
          </h1>
          <p className="text-xs text-gray-400 mt-1">
            إدارة وتعديل الصفحات القانونية والمعلوماتية المعتمدة للمنصة، المتاجر (Google Play / App Store)، ومحركات البحث.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={handleResetDefaults}
            className="px-4 py-2.5 rounded-xl bg-gray-800 hover:bg-gray-700 border border-white/15 text-gray-300 font-bold text-xs transition cursor-pointer flex items-center gap-1.5"
          >
            <RotateCcw className="w-4 h-4 text-[#F5F6F8]" />
            <span>إعادة تعيين للافتراضي</span>
          </button>

          <button
            onClick={handleSave}
            className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black text-xs transition cursor-pointer flex items-center gap-1.5 shadow-lg shadow-black/40"
          >
            <Save className="w-4 h-4" />
            <span>حفظ التغييرات</span>
          </button>
        </div>
      </div>

      {saveSuccess && (
        <div className="p-4 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold text-xs flex items-center gap-2 animate-in fade-in">
          <CheckCircle className="w-5 h-5" />
          <span>تم حفظ تعديلات الصفحة القانونية بنجاح ونشرها على النطاق المباشر goldpulselive.com!</span>
        </div>
      )}

      {/* Main Grid: Left Selector, Right Editor */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left Page Selector List */}
        <div className="lg:col-span-1 space-y-2">
          <div className="text-xs font-black text-gray-400 uppercase tracking-wider px-2 mb-2">
            الصفحات القانونية والمساندة ({pages.length})
          </div>

          <div className="space-y-1.5">
            {pages.map((p) => {
              const isSelected = p.slug === selectedSlug;
              return (
                <button
                  key={p.slug}
                  onClick={() => handlePageSelect(p.slug)}
                  className={`w-full text-right p-3 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    isSelected
                      ?'bg-[#111115] border-[#C9A24B]/35 text-white shadow-md'
                      :'bg-[#0A0A0D]/70 border-white/15 text-gray-400 hover:text-white hover:bg-[#111115]'
                  }`}
                >
                  <div className="min-w-0 text-right">
                    <div className="text-xs font-bold truncate flex items-center gap-1.5">
                      <span>{p.titleAr}</span>
                    </div>
                    <div className="text-[10px] text-gray-500 font-mono">
                      /{p.slug}
                    </div>
                  </div>

                  <span
                    className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      p.published
                        ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-gray-700 text-gray-400'
                    }`}
                  >
                    {p.published ?'منشور' :'مسودة'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Editor Area */}
        <div className="lg:col-span-3 bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-6">
          
          {/* Header Controls */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-white/15 pb-4">
            <div>
              <h2 className="text-base font-extrabold text-white flex items-center gap-2">
                <span>تعديل صفحة:</span>
                <span className="text-[#F5F6F8]">{editingPage.titleAr}</span>
              </h2>
              <p className="text-xs text-gray-400 font-mono mt-0.5">
                URL: https://goldpulselive.com/{editingPage.slug}
              </p>
            </div>

            {/* Language & Published Toggles */}
            <div className="flex items-center gap-3">
              <div className="flex bg-[#050506] p-1 rounded-xl border border-white/15 text-xs font-bold">
                <button
                  onClick={() => setActiveLang('ar')}
                  className={`px-3 py-1 rounded-lg transition ${
                    activeLang ==='ar' ?'bg-[#C9A24B] text-[#050506] font-black' :'text-gray-400'
                  }`}
                >
                  العربية
                </button>
                <button
                  onClick={() => setActiveLang('en')}
                  className={`px-3 py-1 rounded-lg transition ${
                    activeLang ==='en' ?'bg-[#C9A24B] text-[#050506] font-black' :'text-gray-400'
                  }`}
                >
                  English
                </button>
              </div>

              <label className="flex items-center gap-2 text-xs text-gray-300 font-bold cursor-pointer">
                <input
                  type="checkbox"
                  checked={editingPage.published}
                  onChange={(e) => setEditingPage({ ...editingPage, published: e.target.checked })}
                  className="w-4 h-4 rounded accent-[#C9A24B]"
                />
                <span>منشورة بالموقع</span>
              </label>
            </div>
          </div>

          {/* Editor Tabs Nav */}
          <div className="flex items-center gap-2 border-b border-white/15 pb-2 text-xs font-bold">
            <button
              onClick={() => setActiveTab('content')}
              className={`px-4 py-2 rounded-xl transition cursor-pointer ${
                activeTab ==='content'
                  ?'bg-[#111115] text-[#F5F6F8] border border-white/15'
                  :'text-gray-400 hover:text-white'
              }`}
            >
              محتوى النص (Content)
            </button>

            <button
              onClick={() => setActiveTab('seo')}
              className={`px-4 py-2 rounded-xl transition cursor-pointer ${
                activeTab ==='seo'
                  ?'bg-[#111115] text-[#F5F6F8] border border-white/15'
                  :'text-gray-400 hover:text-white'
              }`}
            >
              SEO & Metadata
            </button>

            {editingPage.slug ==='faq' && (
              <button
                onClick={() => setActiveTab('faq')}
                className={`px-4 py-2 rounded-xl transition cursor-pointer ${
                  activeTab ==='faq'
                    ?'bg-[#111115] text-[#F5F6F8] border border-white/15'
                    :'text-gray-400 hover:text-white'
                }`}
              >
                أسئلة FAQ ({editingPage.faqItems?.length || 0})
              </button>
            )}

            <button
              onClick={() => setActiveTab('preview')}
              className={`px-4 py-2 rounded-xl transition cursor-pointer flex items-center gap-1.5 ${
                activeTab ==='preview'
                  ?'bg-[#C9A24B] text-[#050506] font-black'
                  :'text-[#F5F6F8] hover:text-[#F5F6F8]'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>معاينة حية</span>
            </button>
          </div>

          {/* Tab 1: Content */}
          {activeTab ==='content' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  العنوان ({activeLang ==='ar' ?'العربية' :'English'}):
                </label>
                <input
                  type="text"
                  value={activeLang ==='ar' ? editingPage.titleAr : editingPage.titleEn}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      [activeLang ==='ar' ?'titleAr' :'titleEn']: e.target.value
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  الوصف الفرعي ({activeLang ==='ar' ?'العربية' :'English'}):
                </label>
                <input
                  type="text"
                  value={activeLang ==='ar' ? editingPage.subtitleAr : editingPage.subtitleEn}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      [activeLang ==='ar' ?'subtitleAr' :'subtitleEn']: e.target.value
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  محتوى الوثيقة بالتفصيل (Markdown Supported):
                </label>
                <textarea
                  rows={16}
                  value={activeLang ==='ar' ? editingPage.contentAr : editingPage.contentEn}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      [activeLang ==='ar' ?'contentAr' :'contentEn']: e.target.value
                    })
                  }
                  className="w-full px-4 py-3 rounded-xl bg-[#050506] border border-white/15 text-xs font-mono text-gray-200 leading-relaxed focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>
          )}

          {/* Tab 2: SEO */}
          {activeTab ==='seo' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  SEO Meta Title ({activeLang ==='ar' ?'العربية' :'English'}):
                </label>
                <input
                  type="text"
                  value={activeLang ==='ar' ? editingPage.metaTitleAr : editingPage.metaTitleEn}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      [activeLang ==='ar' ?'metaTitleAr' :'metaTitleEn']: e.target.value
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  SEO Meta Description ({activeLang ==='ar' ?'العربية' :'English'}):
                </label>
                <textarea
                  rows={3}
                  value={activeLang ==='ar' ? editingPage.metaDescriptionAr : editingPage.metaDescriptionEn}
                  onChange={(e) =>
                    setEditingPage({
                      ...editingPage,
                      [activeLang ==='ar' ?'metaDescriptionAr' :'metaDescriptionEn']: e.target.value
                    })
                  }
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">
                  صورة Open Graph (OG Image):
                </label>
                <input
                  type="text"
                  value={editingPage.ogImage}
                  onChange={(e) => setEditingPage({ ...editingPage, ogImage: e.target.value })}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs font-mono text-gray-300 focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>
          )}

          {/* Tab 3: FAQ Items */}
          {activeTab ==='faq' && editingPage.slug ==='faq' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-white">قائمة الأسئلة الشائعة</h3>
                <button
                  onClick={handleAddFaqItem}
                  className="px-3 py-1.5 rounded-xl bg-[#C9A24B] text-[#050506] font-bold text-xs flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة سؤال جديد</span>
                </button>
              </div>

              <div className="space-y-4">
                {(editingPage.faqItems || []).map((faq, idx) => (
                  <div key={faq.id || idx} className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F5F6F8]">سؤال #{idx + 1}</span>
                      <button
                        onClick={() => handleDeleteFaqItem(idx)}
                        className="text-[#D4D7DE] hover:text-[#F5F6F8] p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1 font-bold">السؤال بالعربية:</label>
                        <input
                          type="text"
                          value={faq.questionAr}
                          onChange={(e) => handleUpdateFaqItem(idx,'questionAr', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1 font-bold">Question in English:</label>
                        <input
                          type="text"
                          value={faq.questionEn}
                          onChange={(e) => handleUpdateFaqItem(idx,'questionEn', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1 font-bold">الإجابة بالعربية:</label>
                        <textarea
                          rows={3}
                          value={faq.answerAr}
                          onChange={(e) => handleUpdateFaqItem(idx,'answerAr', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-gray-400 mb-1 font-bold">Answer in English:</label>
                        <textarea
                          rows={3}
                          value={faq.answerEn}
                          onChange={(e) => handleUpdateFaqItem(idx,'answerEn', e.target.value)}
                          className="w-full px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Tab 4: Preview */}
          {activeTab ==='preview' && (
            <div className="p-6 rounded-2xl bg-[#050506] border border-white/15 space-y-4">
              <div className="text-xs font-bold text-[#F5F6F8] border-b border-white/15 pb-2 flex items-center gap-2">
                <Eye className="w-4 h-4" />
                <span>معاينة حية للمحتوى ({activeLang ==='ar' ?'اللغة العربية' :'English'})</span>
              </div>

              <div className="space-y-3">
                <h1 className="text-xl font-black text-white">
                  {activeLang ==='ar' ? editingPage.titleAr : editingPage.titleEn}
                </h1>
                <p className="text-xs text-gray-400">
                  {activeLang ==='ar' ? editingPage.subtitleAr : editingPage.subtitleEn}
                </p>

                <div className="prose dark:prose-invert max-w-none pt-4 text-xs text-gray-200 leading-relaxed border-t border-white/15">
                  <Markdown>{activeLang ==='ar' ? editingPage.contentAr : editingPage.contentEn}</Markdown>
                </div>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
