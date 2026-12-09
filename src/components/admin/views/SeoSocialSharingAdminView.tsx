import React, { useState, useEffect, useRef } from'react';
import {
  Globe,
  Share2,
  Check,
  RefreshCw,
  Upload,
  Trash2,
  Image as ImageIcon,
  Crosshair,
  Smartphone,
  Eye,
  CheckCircle2,
  AlertCircle,
  Copy,
  ExternalLink,
  Plus,
  X,
  Palette,
  MessageSquare,
  Send,
  Twitter,
  Facebook,
  Linkedin,
  Layers,
  Info
} from'lucide-react';
import { seoService } from'../../../services/seoService';
import { FullSeoStore, GlobalSeoSettings } from'../../../types/seo';

interface SeoSocialSharingAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const SeoSocialSharingAdminView: React.FC<SeoSocialSharingAdminViewProps> = ({
  onSuccessToast,
}) => {
  const [store, setStore] = useState<FullSeoStore | null>(() => seoService.getStore());
  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);

  // Active Social Preview Platform
  const [previewPlatform, setPreviewPlatform] = useState<
'telegram' |'whatsapp' |'facebook' |'twitter' |'linkedin'
  >('telegram');

  // Form Local State
  const [siteTitle, setSiteTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [keywordsList, setKeywordsList] = useState<string[]>([]);
  const [newKeywordInput, setNewKeywordInput] = useState('');

  // Open Graph
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [ogImage, setOgImage] = useState('');

  // Twitter
  const [twitterCard, setTwitterCard] = useState<'summary' |'summary_large_image'>('summary_large_image');
  const [twitterTitle, setTwitterTitle] = useState('');
  const [twitterDescription, setTwitterDescription] = useState('');
  const [twitterImage, setTwitterImage] = useState('');
  const [twitterHandle, setTwitterHandle] = useState('@goldpulselive.com');
  const [twitterCreator, setTwitterCreator] = useState('@goldpulselive.com');

  // Favicon & Theme Color
  const [siteFavicon, setSiteFavicon] = useState('');
  const [themeColor, setThemeColor] = useState('#050506');

  // Image Upload File Ref
  const ogFileInputRef = useRef<HTMLInputElement>(null);
  const faviconFileInputRef = useRef<HTMLInputElement>(null);

  const domainName ='https://goldpulselive.com';

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      const data = await seoService.fetchSeoConfig();
      if (data) {
        setStore(data);
        populateFields(data.globalSettings);
      }
      setLoading(false);
    }
    loadData();
  }, []);

  const populateFields = (g: GlobalSeoSettings) => {
    setSiteTitle(g.siteTitle || g.defaultMetaTitle ||'GoldPulse Live Live | Gold Prices & Trading Platform');
    setMetaDescription(g.defaultMetaDescription || g.siteDescription ||'');
    setKeywordsList(g.defaultKeywords || []);
    
    setOgTitle(g.defaultOgTitle || g.siteTitle ||'GoldPulse Live - أسعار الذهب والتداول المباشر');
    setOgDescription(g.defaultOgDescription || g.defaultMetaDescription ||'');
    setOgImage(
      g.defaultOgImage ||
'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1200&auto=format&fit=crop&q=80'
    );

    setTwitterCard(g.twitterCard ||'summary_large_image');
    setTwitterTitle(g.twitterTitle || g.defaultOgTitle ||'');
    setTwitterDescription(g.twitterDescription || g.defaultOgDescription ||'');
    setTwitterImage(g.twitterImage || g.defaultOgImage ||'');
    setTwitterHandle(g.twitterHandle ||'@goldpulselive.com');
    setTwitterCreator(g.twitterCreator ||'@goldpulselive.com');

    setSiteFavicon(g.siteFavicon ||'/favicon.ico');
    setThemeColor(g.themeColor ||'#050506');
  };

  // Keyword Helpers
  const handleAddKeyword = () => {
    const trimmed = newKeywordInput.trim();
    if (trimmed && !keywordsList.includes(trimmed)) {
      setKeywordsList([...keywordsList, trimmed]);
      setNewKeywordInput('');
    }
  };

  const handleRemoveKeyword = (index: number) => {
    setKeywordsList(keywordsList.filter((_, i) => i !== index));
  };

  // Image Handling: Converts file to Base64
  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (url: string) => void,
    typeLabel: string
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png','image/jpeg','image/jpg','image/webp','image/x-icon','image/svg+xml'].includes(file.type)) {
      alert('يرجى اختيار صورة بترميز صيغة مدعومة (PNG, JPG, WEBP, ICO, SVG)');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result ==='string') {
        setter(reader.result);
        onSuccessToast(`تم رفع معاينة ${typeLabel} بنجاح ✨`);
      }
    };
    reader.readAsDataURL(file);
  };

  // Save Config to Server & DOM
  const handleSaveConfig = async () => {
    if (!store) return;
    setSaving(true);

    const updatedGlobalSettings: GlobalSeoSettings = {
      ...store.globalSettings,
      siteTitle: siteTitle,
      defaultMetaTitle: siteTitle,
      siteDescription: metaDescription,
      defaultMetaDescription: metaDescription,
      defaultKeywords: keywordsList,
      defaultOgTitle: ogTitle || siteTitle,
      defaultOgDescription: ogDescription || metaDescription,
      defaultOgImage: ogImage,
      twitterCard: twitterCard,
      twitterTitle: twitterTitle || ogTitle || siteTitle,
      twitterDescription: twitterDescription || ogDescription || metaDescription,
      twitterImage: twitterImage || ogImage,
      twitterHandle: twitterHandle,
      twitterCreator: twitterCreator,
      siteFavicon: siteFavicon,
      themeColor: themeColor,
      canonicalUrl: domainName,
    };

    const updatedStore: FullSeoStore = {
      ...store,
      globalSettings: updatedGlobalSettings,
    };

    setStore(updatedStore);
    const success = await seoService.saveSeoConfig(updatedStore);
    
    // Dynamically apply meta to active document head
    seoService.applyCurrentPageMeta('/');

    setSaving(false);

    if (success) {
      onSuccessToast('تم تحديث وتطبيق جميع وسم الـ SEO، Open Graph، والـ Twitter Cards بنجاح');
    } else {
      onSuccessToast('تم حفظ التعديلات محلياً وفي المتصفح بنجاح ✨');
    }
  };

  if (loading && !store) {
    return (
      <div className="p-12 text-center text-white dir-rtl font-sans bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-2xl">
        <RefreshCw className="w-8 h-8 animate-spin text-[#F5F6F8] mx-auto mb-3" />
        <p className="text-sm font-bold">جاري تحميل إعدادات SEO & Social Sharing...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 dir-rtl font-sans text-right pb-12">
      {/* Header Banner */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#111115] rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8] shadow-inner">
              <Share2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-black text-white">🌐 SEO & Social Sharing</h1>
                <span className="px-3 py-0.5 rounded-full text-[10px] font-black bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Live Engine
                </span>
              </div>
              <p className="text-xs text-gray-400 font-medium mt-1">
                التحكم المباشر في بيانات مشاركة الروابط لـ<span className="text-[#F5F6F8] font-bold">{domainName}</span> عبر جميع محركات البحث وتطبيقات التواصل الاجتماعي.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => store && populateFields(store.globalSettings)}
              className="px-4 py-2.5 rounded-2xl bg-[#111115] text-gray-300 border border-white/15 hover:border-[#C9A24B]/45 text-xs font-bold transition cursor-pointer flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4 text-gray-400" />
              <span>إعادة تعيين</span>
            </button>

            <button
              onClick={handleSaveConfig}
              disabled={saving}
              className="px-6 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-black text-xs shadow-lg shadow-black/40 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {saving ?<RefreshCw className="w-4 h-4 animate-spin" /> :<Check className="w-4 h-4" />}
              <span>{saving ?'جاري الحفظ والتطبيق...' :'حفظ وتطبيق التغييرات'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Grid: Form Left, Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Form Section (7 cols) */}
        <div className="lg:col-span-7 space-y-6">

          {/* SECTION 1: Open Graph Image */}
          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">أولاً: صورة المشاركة الرئيسية (Open Graph Image)</h2>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#111115] text-[#F5F6F8] border border-white/15">
                1200 × 630 px
              </span>
            </div>

            <p className="text-xs text-gray-400">
              هذه الصورة تظهر تلقائياً عند مشاركة رابط الموقع على Telegram, WhatsApp, Facebook, X, LinkedIn, Discord, Slack.
            </p>

            {/* Hidden File Input */}
            <input
              type="file"
              ref={ogFileInputRef}
              accept="image/png, image/jpeg, image/jpg, image/webp"
              className="hidden"
              onChange={(e) => handleFileUpload(e, (url) => { setOgImage(url); setTwitterImage(url); },'صورة المشاركة')}
            />

            {/* Image Preview & Drop Box */}
            <div className="relative group rounded-2xl overflow-hidden border-2 border-dashed border-white/15 hover:border-[#C9A24B]/45 transition-all bg-[#050506] p-2 text-center">
              {ogImage ? (
                <div className="relative">
                  <img
                    src={ogImage}
                    alt="Open Graph Preview"
                    className="w-full h-52 object-cover rounded-xl shadow-md"
                  />
                  <div className="absolute top-3 left-3 flex items-center gap-2 bg-[#0A0A0D]/80 backdrop-blur-md p-1.5 rounded-xl border border-white/10">
                    <button
                      onClick={() => ogFileInputRef.current?.click()}
                      className="px-3 py-1.5 rounded-lg bg-[#C9A24B] text-[#050506] font-bold text-xs hover:bg-[#C9A24B] transition flex items-center gap-1 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>استبدال</span>
                    </button>
                    <button
                      onClick={() => setOgImage('')}
                      className="px-3 py-1.5 rounded-lg bg-[#111115] text-white font-bold text-xs hover:bg-[#1E1E26] transition flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => ogFileInputRef.current?.click()}
                  className="py-10 flex flex-col items-center justify-center cursor-pointer space-y-2 hover:opacity-80 transition"
                >
                  <div className="w-12 h-12 rounded-2xl bg-[#111115] flex items-center justify-center text-[#F5F6F8]">
                    <Upload className="w-6 h-6" />
                  </div>
                  <p className="text-xs font-bold text-gray-200">اضغط لرفع صورة المشاركة الجديدة</p>
                  <p className="text-[11px] text-gray-500">يدعم صيغ PNG, JPG, WEBP (الحجم الموصى به: 1200x630)</p>
                </div>
              )}
            </div>

            {/* Direct Image URL Field */}
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400">رابط مباشر للصورة (URL)</label>
              <input
                type="text"
                value={ogImage}
                onChange={(e) => {
                  setOgImage(e.target.value);
                  setTwitterImage(e.target.value);
                }}
                placeholder="https://goldpulselive.com/images/og-share.jpg"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition font-mono dir-ltr text-left"
              />
            </div>
          </div>

          {/* SECTION 2: Site Favicon */}
          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">ثانياً: أيقونة الموقع (Site Favicon)</h2>
              </div>
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-lg bg-[#111115] text-[#F5F6F8] border border-white/15">
                .ico / .png / .svg
              </span>
            </div>

            <p className="text-xs text-gray-400">
              تظهر في علامات تبويب المتصفح، قائمة المفضلات Bookmarks، وتطبيقات الويب التقدمية PWA.
            </p>

            <input
              type="file"
              ref={faviconFileInputRef}
              accept="image/x-icon, image/png, image/svg+xml"
              className="hidden"
              onChange={(e) => handleFileUpload(e, setSiteFavicon,'Favicon')}
            />

            <div className="flex items-center gap-4 bg-[#050506] p-4 rounded-2xl border border-white/15">
              <div className="w-14 h-14 rounded-2xl bg-[#0A0A0D] border border-white/15 flex items-center justify-center p-2 relative shadow-inner">
                {siteFavicon ? (
                  <img src={siteFavicon} alt="Favicon" className="w-10 h-10 object-contain" />
                ) : (
                  <Globe className="w-8 h-8 text-[#F5F6F8]" />
                )}
              </div>

              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => faviconFileInputRef.current?.click()}
                    className="px-3.5 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-white text-xs font-bold border border-white/15 hover:border-[#C9A24B]/45 transition flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#F5F6F8]" />
                    <span>رفع أيقونة جديد</span>
                  </button>

                  <button
                    onClick={() => setSiteFavicon('/favicon.ico')}
                    className="px-3.5 py-1.5 rounded-xl bg-[#111115] text-gray-400 hover:text-[#F5F6F8] text-xs font-bold border border-white/15 transition cursor-pointer"
                  >
                    حذف
                  </button>
                </div>

                <input
                  type="text"
                  value={siteFavicon}
                  onChange={(e) => setSiteFavicon(e.target.value)}
                  placeholder="/favicon.ico أو رابط أيقونة"
                  className="w-full px-3 py-1.5 rounded-lg bg-[#0A0A0D] border border-white/15 text-[11px] text-gray-300 focus:outline-none focus:border-[#C9A24B] transition font-mono dir-ltr text-left"
                />
              </div>
            </div>

            {/* Tab Bar Preview */}
            <div className="bg-[#111115] p-2 rounded-xl border border-white/15 flex items-center gap-2 max-w-xs">
              <div className="px-3 py-1.5 rounded-lg bg-[#050506] text-white text-xs flex items-center gap-2 border border-white/15 flex-1 truncate">
                {siteFavicon ? (
                  <img src={siteFavicon} alt="" className="w-4 h-4 object-contain" />
                ) : (
                  <Globe className="w-4 h-4 text-[#F5F6F8]" />
                )}
                <span className="truncate text-[11px] font-bold text-gray-200">{siteTitle}</span>
                <X className="w-3 h-3 text-gray-500 mr-auto shrink-0" />
              </div>
            </div>
          </div>

          {/* SECTION 3: Site Title & Meta Description & Keywords */}
          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-5">
            <div className="flex items-center gap-2 border-b border-white/15 pb-3">
              <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
              <h2 className="text-sm font-black text-white">ثالثاً ورابعاً وخامساً: عناوين الميتا والكلمات المفتاحية</h2>
            </div>

            {/* Site Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-300">عنوان الموقع (Site Title)</label>
                <span className="text-[10px] font-bold text-gray-500">{siteTitle.length} / 60 حرف</span>
              </div>
              <input
                type="text"
                value={siteTitle}
                onChange={(e) => setSiteTitle(e.target.value)}
                placeholder="GoldPulse Live Live | Gold Prices & Trading Platform"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition font-bold"
              />
            </div>

            {/* Meta Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-gray-300">وصف الموقع (Meta Description)</label>
                <span
                  className={`text-[10px] font-bold ${
                    metaDescription.length >= 120 && metaDescription.length<= 160
                      ?'text-[#F5F6F8]'
                      :'text-[#F5F6F8]'
                  }`}
                >
                  {metaDescription.length} / 160 حرف (موصى به: 120 - 160)
                </span>
              </div>
              <textarea
                rows={3}
                value={metaDescription}
                onChange={(e) => setMetaDescription(e.target.value)}
                placeholder="تابع أسعار الذهب الفورية لحظة بلحظة، إشارات التداول، وتحليلات الفيدرالي وأسواق المال عبر منصة نبض الذهب مباشر..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition leading-relaxed resize-none"
              />
            </div>

            {/* Keywords Management */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-gray-300">الكلمات المفتاحية (Keywords)</label>
              
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newKeywordInput}
                  onChange={(e) => setNewKeywordInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key ==='Enter') {
                      e.preventDefault();
                      handleAddKeyword();
                    }
                  }}
                  placeholder="أدخل كلمة مفتاحية جديدة واضغط Enter..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition"
                />
                <button
                  type="button"
                  onClick={handleAddKeyword}
                  className="px-4 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] text-xs font-bold border border-white/15 transition flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة</span>
                </button>
              </div>

              {/* Badges Container */}
              <div className="flex flex-wrap gap-2 pt-2">
                {keywordsList.map((kw, idx) => (
                  <span
                    key={idx}
                    className="px-3 py-1 rounded-xl bg-[#050506] text-gray-200 border border-white/15 text-xs font-bold flex items-center gap-1.5 hover:border-[#C9A24B]/40 transition group"
                  >
                    <span>{kw}</span>
                    <button
                      onClick={() => handleRemoveKeyword(idx)}
                      className="text-gray-500 group-hover:text-[#F5F6F8] hover:scale-125 transition cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* SECTION 4 & 5: Open Graph Title/Description & Twitter Cards */}
          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Share2 className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">سادساً، سابعاً وثامناً: Open Graph & Twitter Cards</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8]">
                تويتر والمنصات
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">عنوان Open Graph Title</label>
                <input
                  type="text"
                  value={ogTitle}
                  onChange={(e) => setOgTitle(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">نوع بطاقة Twitter Card</label>
                <select
                  value={twitterCard}
                  onChange={(e) => setTwitterCard(e.target.value as any)}
                  className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition font-bold"
                >
                  <option value="summary_large_image">صورة كبيرة (Summary Large Image) - موصى به</option>
                  <option value="summary">بطاقة صغيرة (Summary Card)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-300">وصف Open Graph Description</label>
              <textarea
                rows={2}
                value={ogDescription}
                onChange={(e) => setOgDescription(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition leading-relaxed resize-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">حساب تويتر الموقع (Twitter Handle)</label>
                <input
                  type="text"
                  value={twitterHandle}
                  onChange={(e) => setTwitterHandle(e.target.value)}
                  placeholder="@goldpulselive.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition font-mono dir-ltr text-left"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-300">حساب الناشر (Twitter Creator)</label>
                <input
                  type="text"
                  value={twitterCreator}
                  onChange={(e) => setTwitterCreator(e.target.value)}
                  placeholder="@goldpulselive.com"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B] transition font-mono dir-ltr text-left"
                />
              </div>
            </div>
          </div>

          {/* SECTION 6: Theme Color */}
          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Palette className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">تاسعاً: لون المتصفح والتطبيق (Theme Color)</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#111115] text-gray-300 border border-white/15">
                Meta Theme Color
              </span>
            </div>

            <p className="text-xs text-gray-400">
              يحدد لون شريط شاشة المتصفح والتطبيق على الهواتف الذكية (Android / iOS Safari).
            </p>

            <div className="flex items-center gap-4 bg-[#050506] p-3 rounded-2xl border border-white/15">
              <input
                type="color"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="w-12 h-10 rounded-xl bg-transparent border-0 cursor-pointer"
              />

              <input
                type="text"
                value={themeColor}
                onChange={(e) => setThemeColor(e.target.value)}
                className="w-32 px-3 py-2 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-white font-mono dir-ltr text-center font-bold focus:outline-none focus:border-[#C9A24B]"
              />

              <div className="flex items-center gap-2 mr-auto">
                {['#050506','#C9A24B','#111115','#000000'].map((color) => (
                  <button
                    key={color}
                    onClick={() => setThemeColor(color)}
                    style={{ backgroundColor: color }}
                    className={`w-7 h-7 rounded-full border-2 transition hover:scale-110 cursor-pointer ${
                      themeColor.toLowerCase() === color.toLowerCase()
                        ?'border-white scale-110 shadow-lg'
                        :'border-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>

        </div>


        {/* Right Live Preview Section (5 cols) */}
        <div className="lg:col-span-5 space-y-6">

          <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl sticky top-6 space-y-5">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <Eye className="w-5 h-5 text-[#F5F6F8]" />
                <h2 className="text-sm font-black text-white">عاشراً: المعاينة المباشرة (Live Preview)</h2>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                مباشر
              </span>
            </div>

            <p className="text-xs text-gray-400">
              اختر المنصة لرؤية الشكل الحقيقي والدقيق لرابط الموقع عند مشاركته:
            </p>

            {/* Platform Selector Tabs */}
            <div className="grid grid-cols-5 gap-1 bg-[#050506] p-1.5 rounded-2xl border border-white/15">
              {[
                { id:'telegram', label:'Telegram', icon: Send, color:'text-[#F5F6F8]' },
                { id:'whatsapp', label:'WhatsApp', icon: MessageSquare, color:'text-[#F5F6F8]' },
                { id:'facebook', label:'Facebook', icon: Facebook, color:'text-[#F5F6F8]' },
                { id:'twitter', label:'Twitter X', icon: Twitter, color:'text-gray-200' },
                { id:'linkedin', label:'LinkedIn', icon: Linkedin, color:'text-[#F5F6F8]' },
              ].map((plat) => {
                const IconComp = plat.icon;
                const isActive = previewPlatform === plat.id;
                return (
                  <button
                    key={plat.id}
                    onClick={() => setPreviewPlatform(plat.id as any)}
                    className={`p-2 rounded-xl flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                      isActive
                        ?'bg-[#0A0A0D] text-white font-bold border border-white/15 shadow-md'
                        :'text-gray-400 hover:text-white'
                    }`}
                  >
                    <IconComp className={`w-4 h-4 ${plat.color}`} />
                    <span className="text-[9px] truncate">{plat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* PREVIEW CONTAINER */}
            <div className="pt-2">

              {/* 1. TELEGRAM PREVIEW */}
              {previewPlatform ==='telegram' && (
                <div className="bg-[#17212B] p-4 rounded-2xl border border-white/15 text-white text-right space-y-3 shadow-lg font-sans">
                  <div className="flex items-center gap-2 border-b border-gray-700/50 pb-2">
                    <div className="w-8 h-8 rounded-full bg-[#17171D] flex items-center justify-center font-bold text-xs text-white">
                      TG
                    </div>
                    <div>
                      <h4 className="text-xs font-bold">GoldPulse Live Channel</h4>
                      <p className="text-[10px] text-gray-400">Telegram Link Preview</p>
                    </div>
                  </div>

                  <div className="bg-[#242F3D] p-3 rounded-2xl border-r-4 border-white/15 space-y-2">
                    <span className="text-[10px] font-bold text-[#F5F6F8] block">goldpulselive.com</span>
                    <p className="text-xs font-black text-white">{ogTitle || siteTitle}</p>
                    <p className="text-[11px] text-gray-300 line-clamp-2 leading-relaxed">
                      {ogDescription || metaDescription}
                    </p>
                    {ogImage && (
                      <img
                        src={ogImage}
                        alt="Telegram preview"
                        className="w-full h-40 object-cover rounded-xl mt-2"
                      />
                    )}
                  </div>
                  <div className="text-[9px] text-gray-400 text-left dir-ltr">10:42 AM · Telegram Web</div>
                </div>
              )}

              {/* 2. WHATSAPP PREVIEW */}
              {previewPlatform ==='whatsapp' && (
                <div className="bg-[#0b141a] p-4 rounded-2xl border border-white/15 text-white text-right space-y-3 shadow-lg font-sans">
                  <div className="flex items-center gap-2 border-b border-[#C9A24B]/35 pb-2">
                    <div className="w-8 h-8 rounded-full bg-[#17171D] flex items-center justify-center font-bold text-xs text-white">
                      WA
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-[#F5F6F8]">WhatsApp Shared Card</h4>
                      <p className="text-[10px] text-gray-400">Chat Message Preview</p>
                    </div>
                  </div>

                  <div className="bg-[#005c4b] text-white p-2.5 rounded-2xl rounded-tr-none max-w-sm mr-auto space-y-2 shadow-md">
                    {ogImage && (
                      <img
                        src={ogImage}
                        alt="WhatsApp preview"
                        className="w-full h-36 object-cover rounded-xl"
                      />
                    )}
                    <div className="bg-[#025143] p-2 rounded-xl space-y-1">
                      <p className="text-xs font-black text-white">{ogTitle || siteTitle}</p>
                      <p className="text-[10px] text-[#F5F6F8] line-clamp-2">
                        {ogDescription || metaDescription}
                      </p>
                      <span className="text-[9px] font-mono text-[#F5F6F8] block dir-ltr text-left">
                        goldpulselive.com
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 3. FACEBOOK PREVIEW */}
              {previewPlatform ==='facebook' && (
                <div className="bg-[#242526] p-4 rounded-2xl border border-[#3A3B3C] text-white text-right space-y-3 shadow-lg font-sans">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-[#C9A24B] flex items-center justify-center text-[#050506] font-black text-xs">
                      GP
                    </div>
                    <div>
                      <h4 className="text-xs font-black">GoldPulse Live Live</h4>
                      <p className="text-[10px] text-gray-400">Just now · 🌐</p>
                    </div>
                  </div>

                  <p className="text-xs text-gray-200">
                     تابع أحدث أسعار الذهب والتحليلات الفنية المباشرة وتوصيات التداول الفورية عبر المنصة الرسمية:
                  </p>

                  <div className="rounded-2xl border border-[#3A3B3C] bg-[#18191A] overflow-hidden space-y-0">
                    {ogImage && (
                      <img src={ogImage} alt="Facebook preview" className="w-full h-44 object-cover" />
                    )}
                    <div className="p-3 space-y-1">
                      <span className="text-[9px] font-bold text-gray-400 uppercase dir-ltr block text-left">
                        goldpulselive.com
                      </span>
                      <p className="text-xs font-black text-white line-clamp-1">{ogTitle || siteTitle}</p>
                      <p className="text-[11px] text-gray-400 line-clamp-2">{ogDescription || metaDescription}</p>
                    </div>
                  </div>
                </div>
              )}

              {/* 4. TWITTER / X PREVIEW */}
              {previewPlatform ==='twitter' && (
                <div className="bg-black p-4 rounded-2xl border border-[#2F3336] text-white text-right space-y-3 shadow-lg font-sans">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-full bg-[#C9A24B] text-[#050506] font-black flex items-center justify-center text-xs">
                      GP
                    </div>
                    <div>
                      <div className="flex items-center gap-1">
                        <span className="text-xs font-bold text-white">GoldPulse Live Live</span>
                        <span className="text-[10px] text-gray-500 dir-ltr">{twitterHandle}</span>
                      </div>
                    </div>
                  </div>

                  <p className="text-xs text-gray-200">
                    المنصة الأولى لأسعار الذهب الفورية وتوصيات التداول المباشرة �✨
                  </p>

                  <div className="rounded-2xl border border-[#2F3336] overflow-hidden bg-[#16181C]">
                    {twitterImage || ogImage ? (
                      <img
                        src={twitterImage || ogImage}
                        alt="Twitter preview"
                        className="w-full h-40 object-cover"
                      />
                    ) : null}
                    <div className="p-3 space-y-1">
                      <span className="text-[9px] text-gray-500 font-mono dir-ltr block text-left">
                        goldpulselive.com
                      </span>
                      <p className="text-xs font-bold text-white line-clamp-1">
                        {twitterTitle || ogTitle || siteTitle}
                      </p>
                      <p className="text-[11px] text-gray-400 line-clamp-2">
                        {twitterDescription || ogDescription || metaDescription}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* 5. LINKEDIN PREVIEW */}
              {previewPlatform ==='linkedin' && (
                <div className="bg-[#1D2226] p-4 rounded-2xl border border-[#38434F] text-white text-right space-y-3 shadow-lg font-sans">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-xl bg-[#C9A24B] text-[#050506] font-black flex items-center justify-center text-xs">
                      GP
                    </div>
                    <div>
                      <h4 className="text-xs font-black">GoldPulse Live Live Platform</h4>
                      <p className="text-[10px] text-gray-400">12,450 followers · Promoted</p>
                    </div>
                  </div>

                  <p className="text-xs text-gray-200">
                    تتبع حركة أسعار الذهب الفورية وتحليلات الأسواق المالية العالمية بثقة ودقة عالية.
                  </p>

                  <div className="rounded-2xl border border-[#38434F] bg-[#293138] overflow-hidden">
                    {ogImage && (
                      <img src={ogImage} alt="LinkedIn preview" className="w-full h-44 object-cover" />
                    )}
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-black text-white line-clamp-1">{ogTitle || siteTitle}</p>
                      <span className="text-[10px] text-gray-400 block font-mono dir-ltr text-left">
                        goldpulselive.com
                      </span>
                    </div>
                  </div>
                </div>
              )}

            </div>

            {/* Quick Summary Card */}
            <div className="bg-[#050506] p-4 rounded-2xl border border-white/15 space-y-2 text-xs">
              <div className="flex items-center justify-between text-gray-400 font-bold border-b border-white/15 pb-2">
                <span>ملخص الإعدادات المطبقة:</span>
                <span className="text-[#F5F6F8]">{domainName}</span>
              </div>
              <div className="space-y-1 text-gray-300 text-[11px]">
                <p>•<strong className="text-white">Favicon:</strong> {siteFavicon ?'معرّف بنجاح' :'افتراضي'}</p>
                <p>•<strong className="text-white">Theme Color:</strong><span className="font-mono text-[#F5F6F8]">{themeColor}</span></p>
                <p>•<strong className="text-white">OG Image:</strong> {ogImage ?'1200x630 جاهزة' :'غير مضافة'}</p>
                <p>•<strong className="text-white">Twitter Card:</strong> {twitterCard}</p>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
};
