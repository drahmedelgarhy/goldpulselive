import React, { useState, useEffect } from 'react';
import { GoldPriceLogo } from '../../brand/GoldPriceLogo';
import {
  Layers,
  Save,
  RotateCcw,
  Upload,
  Image as ImageIcon,
  Plus,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Crosshair,
  Link as LinkIcon,
  CheckCircle2,
  Globe,
  Palette,
  ExternalLink,
  Info,
  Type,
  Layout,
  BarChart3,
  MousePointer,
  HelpCircle} from'lucide-react';
import {
  heroService,
  HeroBrandingConfig,
  HeroQuickService,
  HeroStatCard,
  HeroFeatureCard,
} from'../../../services/heroService';
import { DynamicIcon, POPULAR_LUCIDE_ICONS } from'../../common/DynamicIcon';
import { AdminBrandingLogoCard } from './AdminBrandingLogoCard';

interface HeroManagerAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const HeroManagerAdminView: React.FC<HeroManagerAdminViewProps> = ({ onSuccessToast }) => {
  const [config, setConfig] = useState<HeroBrandingConfig>(() => heroService.getConfig());
  const [activeTab, setActiveTab] = useState<'branding' |'quickServices' |'stats' |'featureCards' |'ctas'>('branding');
  const [isSaved, setIsSaved] = useState(false);
  const [newCheckItem, setNewCheckItem] = useState('');

  useEffect(() => {
    const unsub = heroService.subscribe(() => {
      setConfig(heroService.getConfig());
    });
    return unsub;
  }, []);

  const handleSave = () => {
    const success = heroService.saveConfig(config);
    if (success) {
      setIsSaved(true);
      onSuccessToast?.('تم حفظ إعدادات الهيرو والموقع بنجاح!');
      setTimeout(() => setIsSaved(false), 3000);
    }
  };

  const handleReset = () => {
    if (window.confirm('هل أنت تأكد من إعادة تعيين جميع إعدادات الهيرو إلى الوضع الافتراضي؟')) {
      const resetConfig = heroService.resetToDefault();
      setConfig(resetConfig);
      onSuccessToast?.('تمت إعادة التعيين إلى الإعدادات الافتراضية');
    }
  };

  // Logo file upload
  const handleLogoFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      alert('حجم الملف كبير جداً. يرجى اختيار صورة أقل من 5 ميجابايت.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      setConfig((prev) => ({
        ...prev,
        logoUrl: result,
      }));
    };
    reader.readAsDataURL(file);
  };

  // Quick Services Handlers
  const handleAddQuickService = () => {
    const newQs: HeroQuickService = {
      id:`qs_${Date.now()}`,
      titleAr:'خدمة جديدة',
      subtitleAr:'وصف قصير للخدمة',
      icon:'Crosshair',
      linkUrl:'/',
      target:'_self',
      isVisible: true,
      order: (config.quickServices?.length || 0) + 1,
    };
    setConfig((prev) => ({
      ...prev,
      quickServices: [...(prev.quickServices || []), newQs],
    }));
  };

  const handleUpdateQuickService = (id: string, updated: Partial<HeroQuickService>) => {
    setConfig((prev) => ({
      ...prev,
      quickServices: (prev.quickServices || []).map((qs) => (qs.id === id ? { ...qs, ...updated } : qs)),
    }));
  };

  const handleDeleteQuickService = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      quickServices: (prev.quickServices || []).filter((qs) => qs.id !== id),
    }));
  };

  const handleMoveQuickService = (index: number, direction:'up' |'down') => {
    const list = [...(config.quickServices || [])];
    const targetIndex = direction ==='up' ? index - 1 : index + 1;
    if (targetIndex< 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    // re-assign orders
    const updated = list.map((item, idx) => ({ ...item, order: idx + 1 }));
    setConfig((prev) => ({ ...prev, quickServices: updated }));
  };

  // Stats Handlers
  const handleAddStatCard = () => {
    const newStat: HeroStatCard = {
      id:`stat_${Date.now()}`,
      value:'100+',
      titleAr:'عنصر جديد',
      subtitleAr:'تحديث مستمر',
      icon:'Activity',
      iconColor:'#C9A24B',
      isVisible: true,
      order: (config.statsCards?.length || 0) + 1,
    };
    setConfig((prev) => ({
      ...prev,
      statsCards: [...(prev.statsCards || []), newStat],
    }));
  };

  const handleUpdateStatCard = (id: string, updated: Partial<HeroStatCard>) => {
    setConfig((prev) => ({
      ...prev,
      statsCards: (prev.statsCards || []).map((st) => (st.id === id ? { ...st, ...updated } : st)),
    }));
  };

  const handleDeleteStatCard = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      statsCards: (prev.statsCards || []).filter((st) => st.id !== id),
    }));
  };

  const handleMoveStatCard = (index: number, direction:'up' |'down') => {
    const list = [...(config.statsCards || [])];
    const targetIndex = direction ==='up' ? index - 1 : index + 1;
    if (targetIndex< 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    const updated = list.map((item, idx) => ({ ...item, order: idx + 1 }));
    setConfig((prev) => ({ ...prev, statsCards: updated }));
  };

  // Feature Cards Handlers
  const handleAddFeatureCard = () => {
    const newFeat: HeroFeatureCard = {
      id:`feat_${Date.now()}`,
      titleAr:'ميزة جديدة',
      descriptionAr:'وصف ميزة جديدة تظهر أسفل الـ Hero',
      icon:'Zap',
      linkUrl:'/',
      target:'_self',
      iconColor:'#C9A24B',
      bgColor:'#0A0A0D',
      isVisible: true,
      order: (config.featureCards?.length || 0) + 1,
    };
    setConfig((prev) => ({
      ...prev,
      featureCards: [...(prev.featureCards || []), newFeat],
    }));
  };

  const handleUpdateFeatureCard = (id: string, updated: Partial<HeroFeatureCard>) => {
    setConfig((prev) => ({
      ...prev,
      featureCards: (prev.featureCards || []).map((fc) => (fc.id === id ? { ...fc, ...updated } : fc)),
    }));
  };

  const handleDeleteFeatureCard = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      featureCards: (prev.featureCards || []).filter((fc) => fc.id !== id),
    }));
  };

  const handleMoveFeatureCard = (index: number, direction:'up' |'down') => {
    const list = [...(config.featureCards || [])];
    const targetIndex = direction ==='up' ? index - 1 : index + 1;
    if (targetIndex< 0 || targetIndex >= list.length) return;

    const temp = list[index];
    list[index] = list[targetIndex];
    list[targetIndex] = temp;

    const updated = list.map((item, idx) => ({ ...item, order: idx + 1 }));
    setConfig((prev) => ({ ...prev, featureCards: updated }));
  };

  // Checklist Handlers
  const handleAddChecklist = () => {
    if (!newCheckItem.trim()) return;
    setConfig((prev) => ({
      ...prev,
      heroChecklist: [...(prev.heroChecklist || []), newCheckItem.trim()],
    }));
    setNewCheckItem('');
  };

  const handleDeleteChecklist = (index: number) => {
    setConfig((prev) => ({
      ...prev,
      heroChecklist: (prev.heroChecklist || []).filter((_, i) => i !== index),
    }));
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <div className="bg-[#0A0A0D] rounded-2xl p-6 border border-white/15 flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#C9A24B] to-[#C9A24B] p-0.5 shadow-lg shrink-0">
            <div className="w-full h-full bg-[#050506] rounded-[14px] flex items-center justify-center">
              <Layers className="w-6 h-6 text-[#F5F6F8]" />
            </div>
          </div>
          <div>
            <h1 className="text-xl font-black text-white flex items-center gap-2">
              <span>واجهة الموقع (Hero & Branding Manager)</span>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35 font-bold">
                تحكم كامل LIVE
              </span>
            </h1>
            <p className="text-xs text-gray-400 mt-1 leading-relaxed">
              تعديل وإدارة محتوى قسم الـ Hero، الأيقونات، اللوجو، الإحصائيات الديناميكية، وأزرار الخدمات بمرونة كاملة وبدون تعديل الكود.
            </p>
          </div>
        </div>

        {/* Top Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={handleReset}
            className="px-4 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#17171D] text-gray-300 hover:text-white text-xs font-bold transition flex items-center gap-2 border border-white/15"
          >
            <RotateCcw className="w-4 h-4" />
            <span>إعادة التعيين</span>
          </button>
          <button
            onClick={handleSave}
            className={`px-6 py-2.5 rounded-xl font-black text-xs transition flex items-center gap-2 shadow-lg cursor-pointer ${
              isSaved
                ?'bg-[#17171D] text-white'
                :'bg-gradient-to-r from-[#C9A24B] via-[#D4D7DE] to-[#C9A24B] text-[#050506] hover:brightness-110'
            }`}
          >
            <Save className="w-4 h-4" />
            <span>{isSaved ?'تم الحفظ!' :'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-white/15 scrollbar-none">
        <button
          onClick={() => setActiveTab('branding')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 border ${
            activeTab ==='branding'
              ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
              :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
          }`}
        >
          <Palette className="w-4 h-4" />
          <span>🎨 اللوجو والهوية والبنر</span>
        </button>

        <button
          onClick={() => setActiveTab('quickServices')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 border ${
            activeTab ==='quickServices'
              ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
              :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
          }`}
        >
          <MousePointer className="w-4 h-4" />
          <span> مربعات الخدمات داخل Hero ({config.quickServices?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('stats')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 border ${
            activeTab ==='stats'
              ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
              :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
          }`}
        >
          <BarChart3 className="w-4 h-4" />
          <span>� الإحصائيات أسفل الهيرو ({config.statsCards?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('featureCards')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 border ${
            activeTab ==='featureCards'
              ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
              :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
          }`}
        >
          <Layout className="w-4 h-4" />
          <span>🃏 الكروت الخمسة أسفل الهيرو ({config.featureCards?.length || 0})</span>
        </button>

        <button
          onClick={() => setActiveTab('ctas')}
          className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition flex items-center gap-2 border ${
            activeTab ==='ctas'
              ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
              :'bg-[#0A0A0D] text-gray-400 border-white/15 hover:text-white'
          }`}
        >
          <LinkIcon className="w-4 h-4" />
          <span>� أزرار الدعوة للعمل (CTA)</span>
        </button>
      </div>

      {/* TAB 1: BRANDING & HERO BANNER */}
      {activeTab ==='branding' && (
        <div className="space-y-6">
          <AdminBrandingLogoCard onSuccessToast={onSuccessToast} />
          {/* Section 1: Logo & Site Name */}
          <div className="bg-[#0A0A0D] rounded-2xl p-6 border border-white/15 space-y-5">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-[#F5F6F8]" />
              <span>إدارة اللوجو واسم الموقع</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Logo Upload Box */}
              <div className="space-y-3 bg-[#050506] p-4 rounded-xl border border-white/15">
                <label className="text-xs font-bold text-gray-300 block">
                  أيقونة / شعار الموقع (Logo Icon)
                </label>
                <div className="flex items-center gap-4">
                  <div className="w-24 h-16 rounded-xl bg-[#0A0A0D] border border-white/15 flex items-center justify-center overflow-hidden shrink-0 relative p-2">
                    {config.logoUrl ? (
                      <img
                        src={config.logoUrl}
                        alt="Logo Preview"
                        className="max-w-full max-h-full object-contain"
                      />
                    ) : (
                      <GoldPriceLogo variant="full" className="h-9 w-auto" />
                    )}
                  </div>

                  <div className="space-y-2 flex-1">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] text-xs font-black transition">
                      <Upload className="w-3.5 h-3.5" />
                      <span>رفع صورة اللوجو</span>
                      <input
                        type="file"
                        accept="image/png,image/svg+xml,image/webp,image/gif"
                        onChange={handleLogoFileUpload}
                        className="hidden"
                      />
                    </label>
                    <p className="text-[10px] text-gray-400 leading-tight">
                      يدعم PNG, SVG, WebP, خلفية شفافة. ضبط الحجم تلقائياً بدون تشويه.
                    </p>
                    {config.logoUrl && (
                      <button
                        onClick={() => setConfig((prev) => ({ ...prev, logoUrl:'' }))}
                        className="text-[11px] text-[#D4D7DE] hover:underline block font-bold"
                      >
                        حذف اللوجو المخصص وإعادة اللوجو الافتراضي
                      </button>
                    )}
                  </div>
                </div>

                {/* Direct Image URL input */}
                <div className="pt-2">
                  <label className="text-[11px] text-gray-400 block mb-1">
                    أو أدخل رابط صورة اللوجو (Direct Image URL):
                  </label>
                  <input
                    type="text"
                    value={config.logoUrl ||''}
                    onChange={(e) => setConfig((prev) => ({ ...prev, logoUrl: e.target.value }))}
                    placeholder="https://domain.com/logo.png"
                    className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-2 text-xs text-white focus:border-[#C9A24B] outline-none dir-ltr"
                  />
                </div>
              </div>

              {/* Site Name & Subtitle */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-gray-300 block mb-1.5">
                    اسم الموقع الرئيسي (Site Name)
                  </label>
                  <input
                    type="text"
                    value={config.siteName ||''}
                    onChange={(e) => setConfig((prev) => ({ ...prev, siteName: e.target.value }))}
                    placeholder="GoldPulse Live"
                    className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white font-bold focus:border-[#C9A24B] outline-none"
                  />
                  <span className="text-[10px] text-gray-500 mt-1 block">
                    يظهر في الهيدر، الفوتر، والصفحات العامة.
                  </span>
                </div>

                <div>
                  <label className="text-xs font-bold text-gray-300 block mb-1.5">
                    سطر الوصف / الشعار اللفظي (Tagline / Subtitle)
                  </label>
                  <input
                    type="text"
                    value={config.siteSubtitle ||''}
                    onChange={(e) => setConfig((prev) => ({ ...prev, siteSubtitle: e.target.value }))}
                    placeholder="MARKETS & GOLD"
                    className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-[#C9A24B] outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Hero Main Content */}
          <div className="bg-[#0A0A0D] rounded-2xl p-6 border border-white/15 space-y-5">
            <h2 className="text-sm font-black text-white flex items-center gap-2">
              <Type className="w-4 h-4 text-[#F5F6F8]" />
              <span>نصوص وعناوين الـ Hero الرئيسية</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">
                  العنوان الرئيسي باللغة العربية (Hero Title - Ar)
                </label>
                <textarea
                  rows={2}
                  value={config.heroTitleAr ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, heroTitleAr: e.target.value }))}
                  className="w-full bg-[#050506] border border-white/15 rounded-xl p-3 text-xs text-white font-bold focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-300 block mb-1">
                  العنوان الفرعي / البادج العلوي (Hero Badge Subtitle)
                </label>
                <input
                  type="text"
                  value={config.heroSubtitleAr ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, heroSubtitleAr: e.target.value }))}
                  className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-[#C9A24B] outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                الوصف النصي لقسم الهيرو (Hero Description)
              </label>
              <textarea
                rows={3}
                value={config.heroDescriptionAr ||''}
                onChange={(e) => setConfig((prev) => ({ ...prev, heroDescriptionAr: e.target.value }))}
                className="w-full bg-[#050506] border border-white/15 rounded-xl p-3 text-xs text-white focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1">
                رابط صورة الـ Hero (Image inside Gold Spot Card)
              </label>
              <input
                type="text"
                value={config.heroImage ||''}
                onChange={(e) => setConfig((prev) => ({ ...prev, heroImage: e.target.value }))}
                className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-xs text-white focus:border-[#C9A24B] outline-none dir-ltr"
              />
            </div>

            {/* Checklist */}
            <div className="pt-2 border-t border-white/15 space-y-3">
              <label className="text-xs font-bold text-gray-300 block">
                عناصر القائمة والتأكيد (Hero Checklist Points):
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {(config.heroChecklist || []).map((item, idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-gray-200"
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#F5F6F8] shrink-0" />
                      <span className="truncate">{item}</span>
                    </div>
                    <button
                      onClick={() => handleDeleteChecklist(idx)}
                      className="p-1 text-gray-500 hover:text-[#F5F6F8] transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2 max-w-md pt-1">
                <input
                  type="text"
                  value={newCheckItem}
                  onChange={(e) => setNewCheckItem(e.target.value)}
                  placeholder="إضافة عنصر جديد للقائمة..."
                  className="flex-1 bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-[#C9A24B]"
                />
                <button
                  onClick={handleAddChecklist}
                  className="px-3 py-2 bg-[#17171D] hover:bg-[#17171D] text-white text-xs font-bold rounded-xl transition flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>إضافة</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: QUICK SERVICES BUTTONS INSIDE HERO */}
      {activeTab ==='quickServices' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <MousePointer className="w-4 h-4 text-[#F5F6F8]" />
                <span>مربعات الخدمات والأدوات السريعة داخل الـ Hero</span>
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                تتحول كل أزرار الخدمات إلى أزرار وروابط تفاعلية مع إمكانية تعديل اسمها، الوصف، الأيقونة، الرابط، الترتيب بالسحب/الأسهم، والإظهار أو الإخفاء.
              </p>
            </div>
            <button
              onClick={handleAddQuickService}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] text-xs font-black transition flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة زر خدمة جديد</span>
            </button>
          </div>

          <div className="space-y-3">
            {(config.quickServices || []).map((qs, index) => (
              <div
                key={qs.id}
                className={`bg-[#0A0A0D] rounded-2xl p-5 border transition space-y-4 ${
                  qs.isVisible ?'border-white/15' :'border-white/15 opacity-60 bg-[#0A0A0D]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center font-bold text-xs shrink-0">
                      #{index + 1}
                    </div>
                    <div className="flex items-center gap-2">
                      <DynamicIcon name={qs.icon} className="w-4 h-4 text-[#F5F6F8]" />
                      <span className="font-bold text-sm text-white">{qs.titleAr}</span>
                      <span className="text-xs text-gray-400">({qs.linkUrl})</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {/* Move Up / Down */}
                    <button
                      onClick={() => handleMoveQuickService(index,'up')}
                      disabled={index === 0}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                      title="تحريك لأعلى"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveQuickService(index,'down')}
                      disabled={index === (config.quickServices?.length || 0) - 1}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                      title="تحريك لأسفل"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    {/* Show / Hide */}
                    <button
                      onClick={() => handleUpdateQuickService(qs.id, { isVisible: !qs.isVisible })}
                      className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 ${
                        qs.isVisible
                          ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                          :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                      }`}
                    >
                      {qs.isVisible ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                      <span>{qs.isVisible ?'ظاهر' :'مخفي'}</span>
                    </button>

                    {/* Delete */}
                    <button
                      onClick={() => handleDeleteQuickService(qs.id)}
                      className="p-1.5 rounded-lg bg-[#111115] border border-white/15 text-[#D4D7DE] hover:bg-[#17171D] transition"
                      title="حذف الزر"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Form Fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">اسم الزر (العنوان)</label>
                    <input
                      type="text"
                      value={qs.titleAr}
                      onChange={(e) => handleUpdateQuickService(qs.id, { titleAr: e.target.value })}
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الوصف الفرعي القصير</label>
                    <input
                      type="text"
                      value={qs.subtitleAr ||''}
                      onChange={(e) => handleUpdateQuickService(qs.id, { subtitleAr: e.target.value })}
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الأيقونة (Lucide Icon)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={qs.icon}
                        onChange={(e) => handleUpdateQuickService(qs.id, { icon: e.target.value })}
                        placeholder="Calculator"
                        className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                      />
                      <div className="w-8 h-8 rounded-lg bg-[#050506] border border-white/15 flex items-center justify-center shrink-0">
                        <DynamicIcon name={qs.icon} className="w-4 h-4 text-[#F5F6F8]" />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الرابط / التوجيه (Link / Path)</label>
                    <input
                      type="text"
                      value={qs.linkUrl}
                      onChange={(e) => handleUpdateQuickService(qs.id, { linkUrl: e.target.value })}
                      placeholder="/tools أو https://..."
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B] dir-ltr"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-gray-400 pt-1">
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name={`target_${qs.id}`}
                        checked={qs.target ==='_self'}
                        onChange={() => handleUpdateQuickService(qs.id, { target:'_self' })}
                      />
                      <span>فتح في نفس الصفحة (_self)</span>
                    </label>

                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="radio"
                        name={`target_${qs.id}`}
                        checked={qs.target ==='_blank'}
                        onChange={() => handleUpdateQuickService(qs.id, { target:'_blank' })}
                      />
                      <span>فتح في نافذة جديدة (_blank)</span>
                    </label>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: DYNAMIC STATS */}
      {activeTab ==='stats' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#F5F6F8]" />
                <span>الإحصائيات والأرقام أسفل الهيرو</span>
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                تعديل العناوين، الأرقام، الأيقونات، الألوان، الترتيب، وإمكانية إظهار/إخفاء أو إضافة كروت إحصائية جديدة مستقبلاً.
              </p>
            </div>
            <button
              onClick={handleAddStatCard}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] text-xs font-black transition flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة كارت إحصائية جديد</span>
            </button>
          </div>

          <div className="space-y-3">
            {(config.statsCards || []).map((st, index) => (
              <div
                key={st.id}
                className={`bg-[#0A0A0D] rounded-2xl p-5 border transition space-y-4 ${
                  st.isVisible ?'border-white/15' :'border-white/15 opacity-60 bg-[#0A0A0D]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center font-bold text-xs shrink-0">
                      #{index + 1}
                    </div>
                    <div className="flex items-center gap-2">
                      <DynamicIcon name={st.icon} className="w-4 h-4" style={{ color: st.iconColor ||'#C9A24B' }} />
                      <span className="font-mono font-black text-base text-white">{st.value}</span>
                      <span className="font-bold text-xs text-gray-300">({st.titleAr})</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleMoveStatCard(index,'up')}
                      disabled={index === 0}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveStatCard(index,'down')}
                      disabled={index === (config.statsCards?.length || 0) - 1}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleUpdateStatCard(st.id, { isVisible: !st.isVisible })}
                      className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 ${
                        st.isVisible
                          ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                          :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                      }`}
                    >
                      {st.isVisible ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                      <span>{st.isVisible ?'ظاهر' :'مخفي'}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteStatCard(st.id)}
                      className="p-1.5 rounded-lg bg-[#111115] border border-white/15 text-[#D4D7DE] hover:bg-[#17171D] transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الرقم / الرقم المعروض</label>
                    <input
                      type="text"
                      value={st.value}
                      onChange={(e) => handleUpdateStatCard(st.id, { value: e.target.value })}
                      placeholder="15,420"
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white font-mono font-bold outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">عنوان الإحصائية</label>
                    <input
                      type="text"
                      value={st.titleAr}
                      onChange={(e) => handleUpdateStatCard(st.id, { titleAr: e.target.value })}
                      placeholder="تحديثات يومية"
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الوصف الفرعي (اختياري)</label>
                    <input
                      type="text"
                      value={st.subtitleAr ||''}
                      onChange={(e) => handleUpdateStatCard(st.id, { subtitleAr: e.target.value })}
                      placeholder="تغطية لحظية بالسوق"
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الأيقونة (Lucide Icon)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={st.icon ||''}
                        onChange={(e) => handleUpdateStatCard(st.id, { icon: e.target.value })}
                        placeholder="Activity"
                        className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                      />
                      <div className="w-8 h-8 rounded-lg bg-[#050506] border border-white/15 flex items-center justify-center shrink-0">
                        <DynamicIcon name={st.icon} className="w-4 h-4" style={{ color: st.iconColor ||'#C9A24B' }} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">لون الأيقونة / الرقم</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={st.iconColor ||'#C9A24B'}
                        onChange={(e) => handleUpdateStatCard(st.id, { iconColor: e.target.value })}
                        className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={st.iconColor ||'#C9A24B'}
                        onChange={(e) => handleUpdateStatCard(st.id, { iconColor: e.target.value })}
                        className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-[#C9A24B] dir-ltr text-center"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FEATURE CARDS UNDER HERO */}
      {activeTab ==='featureCards' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-black text-white flex items-center gap-2">
                <Layout className="w-4 h-4 text-[#F5F6F8]" />
                <span>الكروت التفاعلية أسفل الهيرو (Feature Cards)</span>
              </h2>
              <p className="text-xs text-gray-400 mt-0.5">
                تعديل عناوين الكروت الخمسة، وصفها، أيقوناتها، روابطها، لون الأيقونة ولون الخلفية، مع إمكانية الترتيب والإظهار/الإخفاء وإضافة كروت جديدة مستقبلاً.
              </p>
            </div>
            <button
              onClick={handleAddFeatureCard}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] text-xs font-black transition flex items-center gap-1.5 shadow-md cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة كارت جديد</span>
            </button>
          </div>

          <div className="space-y-3">
            {(config.featureCards || []).map((fc, index) => (
              <div
                key={fc.id}
                className={`bg-[#0A0A0D] rounded-2xl p-5 border transition space-y-4 ${
                  fc.isVisible ?'border-white/15' :'border-white/15 opacity-60 bg-[#0A0A0D]'
                }`}
              >
                <div className="flex items-center justify-between border-b border-white/15 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center font-bold text-xs shrink-0">
                      #{index + 1}
                    </div>
                    <div className="flex items-center gap-2">
                      <DynamicIcon name={fc.icon} className="w-4 h-4" style={{ color: fc.iconColor ||'#C9A24B' }} />
                      <span className="font-bold text-sm text-white">{fc.titleAr}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleMoveFeatureCard(index,'up')}
                      disabled={index === 0}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleMoveFeatureCard(index,'down')}
                      disabled={index === (config.featureCards?.length || 0) - 1}
                      className="p-1.5 rounded-lg bg-[#050506] border border-white/15 text-gray-400 hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>

                    <button
                      onClick={() => handleUpdateFeatureCard(fc.id, { isVisible: !fc.isVisible })}
                      className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 ${
                        fc.isVisible
                          ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                          :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                      }`}
                    >
                      {fc.isVisible ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                      <span>{fc.isVisible ?'ظاهر' :'مخفي'}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteFeatureCard(fc.id)}
                      className="p-1.5 rounded-lg bg-[#111115] border border-white/15 text-[#D4D7DE] hover:bg-[#17171D] transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">عنوان الكارت</label>
                    <input
                      type="text"
                      value={fc.titleAr}
                      onChange={(e) => handleUpdateFeatureCard(fc.id, { titleAr: e.target.value })}
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">الأيقونة (Lucide Icon)</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={fc.icon}
                        onChange={(e) => handleUpdateFeatureCard(fc.id, { icon: e.target.value })}
                        className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                      />
                      <div className="w-8 h-8 rounded-lg bg-[#050506] border border-white/15 flex items-center justify-center shrink-0">
                        <DynamicIcon name={fc.icon} className="w-4 h-4" style={{ color: fc.iconColor ||'#C9A24B' }} />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">رابط الكارت (Path / URL)</label>
                    <input
                      type="text"
                      value={fc.linkUrl}
                      onChange={(e) => handleUpdateFeatureCard(fc.id, { linkUrl: e.target.value })}
                      placeholder="/prices"
                      className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B] dir-ltr"
                    />
                  </div>

                  <div>
                    <label className="text-gray-400 block mb-1 font-bold">لون الأيقونة</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={fc.iconColor ||'#C9A24B'}
                        onChange={(e) => handleUpdateFeatureCard(fc.id, { iconColor: e.target.value })}
                        className="w-8 h-8 rounded-lg bg-transparent border-0 cursor-pointer shrink-0"
                      />
                      <input
                        type="text"
                        value={fc.iconColor ||'#C9A24B'}
                        onChange={(e) => handleUpdateFeatureCard(fc.id, { iconColor: e.target.value })}
                        className="w-full bg-[#050506] border border-white/15 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-[#C9A24B] dir-ltr text-center"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="text-gray-400 block mb-1 font-bold text-xs">وصف الكارت</label>
                  <textarea
                    rows={2}
                    value={fc.descriptionAr ||''}
                    onChange={(e) => handleUpdateFeatureCard(fc.id, { descriptionAr: e.target.value })}
                    className="w-full bg-[#050506] border border-white/15 rounded-xl p-2.5 text-xs text-white outline-none focus:border-[#C9A24B]"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: CTAS */}
      {activeTab ==='ctas' && (
        <div className="bg-[#0A0A0D] rounded-2xl p-6 border border-white/15 space-y-6">
          <h2 className="text-sm font-black text-white flex items-center gap-2">
            <LinkIcon className="w-4 h-4 text-[#F5F6F8]" />
            <span>أزرار التوجيه الرئيسية (Call To Action Buttons)</span>
          </h2>

          {/* Primary Button */}
          <div className="space-y-3 bg-[#050506] p-4 rounded-xl border border-white/15">
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <span className="font-bold text-xs text-[#F5F6F8]">الزر الرئيسي (Primary Button - الذهبي)</span>
              <button
                onClick={() => setConfig((prev) => ({ ...prev, primaryBtnShow: !prev.primaryBtnShow }))}
                className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 ${
                  config.primaryBtnShow
                    ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                }`}
              >
                {config.primaryBtnShow ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                <span>{config.primaryBtnShow ?'ظاهر' :'مخفي'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-gray-400 block mb-1 font-bold">نص الزر بالعربية</label>
                <input
                  type="text"
                  value={config.primaryBtnTextAr ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, primaryBtnTextAr: e.target.value }))}
                  className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1 font-bold font-mono">الرابط (Path / URL)</label>
                <input
                  type="text"
                  value={config.primaryBtnLink ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, primaryBtnLink: e.target.value }))}
                  className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B] dir-ltr"
                />
              </div>
            </div>
          </div>

          {/* Secondary Button */}
          <div className="space-y-3 bg-[#050506] p-4 rounded-xl border border-white/15">
            <div className="flex items-center justify-between border-b border-white/15 pb-2">
              <span className="font-bold text-xs text-gray-300">الزر الثانوي (Secondary Button - رمادي)</span>
              <button
                onClick={() => setConfig((prev) => ({ ...prev, secondaryBtnShow: !prev.secondaryBtnShow }))}
                className={`p-1.5 rounded-lg border text-xs font-bold transition flex items-center gap-1 ${
                  config.secondaryBtnShow
                    ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                }`}
              >
                {config.secondaryBtnShow ?<Eye className="w-3.5 h-3.5" /> :<EyeOff className="w-3.5 h-3.5" />}
                <span>{config.secondaryBtnShow ?'ظاهر' :'مخفي'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="text-gray-400 block mb-1 font-bold">نص الزر بالعربية</label>
                <input
                  type="text"
                  value={config.secondaryBtnTextAr ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, secondaryBtnTextAr: e.target.value }))}
                  className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-gray-400 block mb-1 font-bold font-mono">الرابط (Path / URL)</label>
                <input
                  type="text"
                  value={config.secondaryBtnLink ||''}
                  onChange={(e) => setConfig((prev) => ({ ...prev, secondaryBtnLink: e.target.value }))}
                  className="w-full bg-[#0A0A0D] border border-white/15 rounded-xl px-3 py-2 text-white outline-none focus:border-[#C9A24B] dir-ltr"
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
