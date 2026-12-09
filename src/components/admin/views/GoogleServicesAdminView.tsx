import React, { useState, useEffect } from'react';
import {
  googleServicesService,
  GoogleServicesSettings,
  ServiceLog,
} from'../../../services/googleServicesService';
import {
  Globe,
  Key,
  Activity,
  FileText,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Zap,
  BarChart2,
  Code,
  Search,
  Lock,
  Layers,
  MapPin,
  Flame,
  Type,
  Languages,
  Send,
  Gauge,
  Cpu,
  Calendar,
  HardDrive,
  Trash2,
  Sliders,
  Crosshair,
  Info} from'lucide-react';

import { SeoSitemapAdminView } from'./SeoSitemapAdminView';

export const GoogleServicesAdminView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'services' |'sitemap' |'api-manager' |'diagnostics' |'logs'>('services');
  const [settings, setSettings] = useState<GoogleServicesSettings>(googleServicesService.getSettings());
  const [logs, setLogs] = useState<ServiceLog[]>(googleServicesService.getLogs());
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  
  // Interactive tool states
  const [testUrl, setTestUrl] = useState<string>('https://goldpulselive.com');
  const [indexingUrl, setIndexingUrl] = useState<string>('https://goldpulselive.com/news/gold-price-today');
  const [isTestingPageSpeed, setIsTestingPageSpeed] = useState<boolean>(false);
  const [isSubmittingSitemap, setIsSubmittingSitemap] = useState<boolean>(false);
  const [isSubmittingIndexing, setIsSubmittingIndexing] = useState<boolean>(false);
  const [isTestingAll, setIsTestingAll] = useState<boolean>(false);
  const [newFontName, setNewFontName] = useState<string>('');
  const [newFontUrl, setNewFontUrl] = useState<string>('');
  const [savedSuccessMsg, setSavedSuccessMsg] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  useEffect(() => {
    const unsubscribe = googleServicesService.subscribe(() => {
      setSettings(googleServicesService.getSettings());
      setLogs(googleServicesService.getLogs());
    });
    return () => unsubscribe();
  }, []);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleToggle = (section: keyof GoogleServicesSettings, key: string ='enabled') => {
    const currentSection = settings[section] as any;
    const updated = !currentSection[key];
    googleServicesService.updateSectionConfig(section, { [key]: updated });
    triggerToast('تم تحديث حالة الخدمة بنجاح');
  };

  const handleChange = (section: keyof GoogleServicesSettings, field: string, value: any) => {
    googleServicesService.updateSectionConfig(section, { [field]: value });
  };

  const triggerToast = (msg: string) => {
    setSavedSuccessMsg(msg);
    setTimeout(() => setSavedSuccessMsg(null), 3000);
  };

  const runSingleTest = (serviceKey: string) => {
    const res = googleServicesService.testConnection(serviceKey);
    triggerToast(`نتيجة الفحص (${serviceKey}): ${res.message}`);
  };

  const handleAddFont = () => {
    if (!newFontName || !newFontUrl) return;
    const updatedFonts = [...settings.fonts.customFonts, { name: newFontName, url: newFontUrl }];
    googleServicesService.updateSectionConfig('fonts', { customFonts: updatedFonts });
    setNewFontName('');
    setNewFontUrl('');
    triggerToast('تمت إضافة الخط الجديد بنجاح');
  };

  const handleRemoveFont = (index: number) => {
    const updatedFonts = settings.fonts.customFonts.filter((_, i) => i !== index);
    googleServicesService.updateSectionConfig('fonts', { customFonts: updatedFonts });
    triggerToast('تم حذف الخط');
  };

  const handlePageSpeedRun = async () => {
    setIsTestingPageSpeed(true);
    await googleServicesService.runPageSpeedTest(testUrl);
    setIsTestingPageSpeed(false);
    triggerToast('تم اكتمال اختبار PageSpeed بنجاح');
  };

  const handleSitemapSubmit = async () => {
    setIsSubmittingSitemap(true);
    const res = await googleServicesService.submitSitemap(settings.searchConsole.sitemapUrl);
    setIsSubmittingSitemap(false);
    triggerToast(res.message);
  };

  const handleAllSitemapsSubmit = async () => {
    setIsSubmittingSitemap(true);
    const res = await googleServicesService.submitAllSitemaps();
    setIsSubmittingSitemap(false);
    triggerToast(res.message);
  };

  const handleIndexingSubmit = async () => {
    if (!indexingUrl) return;
    setIsSubmittingIndexing(true);
    const res = await googleServicesService.submitIndexingUrl(indexingUrl);
    setIsSubmittingIndexing(false);
    triggerToast(res.message);
  };

  const handleRunFullDiagnostics = async () => {
    setIsTestingAll(true);
    setTimeout(() => {
      googleServicesService.runFullDiagnostics();
      setIsTestingAll(false);
      triggerToast('تم اكتمال التشخيص الشامل لجميع خدمات Google');
    }, 1000);
  };

  // Render Status Badge
  const renderStatusBadge = (status?:'connected' |'missing' |'disconnected') => {
    if (status ==='connected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#17171D] text-[#F5F6F8] dark:text-[#F5F6F8] border border-[#C9A24B]/35">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>� Connected</span>
        </span>
      );
    }
    if (status ==='missing') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#17171D] text-[#F5F6F8] dark:text-[#F5F6F8] border border-[#C9A24B]/35">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>� Missing Configuration</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#111115] text-[#D4D7DE] dark:text-[#D4D7DE] border border-white/15">
        <XCircle className="w-3.5 h-3.5" />
        <span>� Disconnected</span>
      </span>
    );
  };

  // Services list metadata
  const servicesList = [
    { key:'ga4', name:'Google Analytics 4 (GA4)', icon: BarChart2, category:'analytics', desc:'تتبع حركة الزوار، سلوك المستخدمين، والتحليلات المتقدمة' },
    { key:'gtm', name:'Google Tag Manager (GTM)', icon: Layers, category:'analytics', desc:'إدارة جميع الوسوم والبكسلات البرمجية بدون تعديل الكود' },
    { key:'searchConsole', name:'Google Search Console', icon: Search, category:'seo', desc:'مراقبة أداء الموقع في نتائج البحث، تقديم Sitemaps والأرشفة' },
    { key:'adSense', name:'Google AdSense', icon: Crosshair, category:'monetization', desc:'إدارة الإعلانات التلقائية، رموز التحقق، ومعرف الناشر' },
    { key:'googleAds', name:'Google Ads', icon: Zap, category:'monetization', desc:'تتبع التحويلات (Conversions) وإعادة الاستهداف (Remarketing)' },
    { key:'oauth', name:'Google Login (OAuth)', icon: Lock, category:'auth', desc:'تسجيل الدخول الاجتماعي الآمن بضغطة زر للمستخدمين' },
    { key:'recaptcha', name:'Google reCAPTCHA', icon: ShieldCheck, category:'security', desc:'حماية النماذج وسجل الزوار من البوتات والهجمات العشوائية' },
    { key:'maps', name:'Google Maps & Places', icon: MapPin, category:'tools', desc:'عرض الخرائط التفاعلية، البحث عن أماكن الصاغة وتأكيد العناوين' },
    { key:'firebase', name:'Firebase Infrastructure', icon: Flame, category:'infrastructure', desc:'قاعدة البيانات السحابية، الإشعارات الفورية والتخزين' },
    { key:'fonts', name:'Google Fonts', icon: Type, category:'design', desc:'إدارة الخطوط العربية والعالمية ومعاينتها فورياً' },
    { key:'translate', name:'Google Translate', icon: Languages, category:'content', desc:'الترجمة الآلية للمقالات والأخبار للغات متعددة' },
    { key:'indexingApi', name:'Google Indexing API', icon: Send, category:'seo', desc:'إرسال طلبات الفهرسة الفورية للأخبار والتحديثات السريعة' },
    { key:'pageSpeed', name:'Google PageSpeed Insights', icon: Gauge, category:'performance', desc:'قياس أداء السرعة ومؤشرات تجربة المستخدم (Core Web Vitals)' },
    { key:'safeBrowsing', name:'Google Safe Browsing', icon: ShieldCheck, category:'security', desc:'فحص الروابط والحماية من المواقع الخبيثة والافتراس' },
    { key:'identity', name:'Google Identity Services', icon: Lock, category:'auth', desc:'مكتبة المصادقة الموحدة الحديثة One Tap Sign-In' },
    { key:'ai', name:'Google AI (Gemini & Vertex)', icon: Cpu, category:'ai', desc:'محرك الذكاء الاصطناعي لتحليل الرسوم البيانية والأخبار' },
    { key:'calendar', name:'Google Calendar', icon: Calendar, category:'tools', desc:'مزامنة الأحداث الاقتصادية واجتماعات التداول' },
    { key:'drive', name:'Google Drive', icon: HardDrive, category:'tools', desc:'النسخ الاحتياطي التلقائي للتقارير والبيانات إلى السحابة' },
  ];

  const filteredServices = selectedCategory ==='all'
    ? servicesList
    : servicesList.filter(s => s.category === selectedCategory);

  return (
    <div className="space-y-6 dir-rtl text-gray-900 dark:text-gray-100 font-['Cairo',sans-serif]">
      
      {/* Toast Notification */}
      {savedSuccessMsg && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#17171D] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5" />
          <span className="font-bold text-sm">{savedSuccessMsg}</span>
        </div>
      )}

      {/* Hero Header */}
      <div className="bg-gradient-to-r from-[#0A0A0D] via-gray-900 to-slate-950 p-6 sm:p-8 rounded-3xl border border-gray-800 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#17171D] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#17171D] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-[#F5F6F8] text-xs font-black">
              <Globe className="w-4 h-4 text-[#F5F6F8]" />
              <span>Google Central Integration Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              مركز إدارة خدمات Google الشامل
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed">
              تحكم كامل وبنية متكاملة بجميع خدمات وإحداثيات Google بدون كتابة أي أسطر برمجية. تم ربط جميع المفاتيح والإعدادات بقاعدة البيانات المحلية بأمان تام.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button
              onClick={handleRunFullDiagnostics}
              disabled={isTestingAll}
              className="w-full md:w-auto px-5 py-3 rounded-2xl bg-[#C9A24B] text-[#050506] hover:brightness-110 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isTestingAll ?'animate-spin' :''}`} />
              <span>فحص جميع الخدمات (Diagnostics)</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 mt-8 pt-4 border-t border-gray-800/80">
          <button
            onClick={() => setActiveTab('services')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab ==='services'
                ?'bg-white text-gray-900 shadow-md'
                :'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            <Sliders className="w-4 h-4 text-[#F5F6F8]" />
            <span>إعدادات الخدمات (18 خدمة)</span>
          </button>

          <button
            onClick={() => setActiveTab('sitemap')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab ==='sitemap'
                ?'bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] shadow-md font-black'
                :'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            <Globe className="w-4 h-4 text-[#F5F6F8]" />
            <span>SEO & Sitemap (خرائط الموقع)</span>
          </button>

          <button
            onClick={() => setActiveTab('api-manager')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab ==='api-manager'
                ?'bg-white text-gray-900 shadow-md'
                :'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            <Key className="w-4 h-4 text-[#F5F6F8]" />
            <span>Google API Manager</span>
          </button>

          <button
            onClick={() => setActiveTab('diagnostics')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab ==='diagnostics'
                ?'bg-white text-gray-900 shadow-md'
                :'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            <Activity className="w-4 h-4 text-[#F5F6F8]" />
            <span>Google Diagnostics</span>
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all cursor-pointer ${
              activeTab ==='logs'
                ?'bg-white text-gray-900 shadow-md'
                :'bg-white/5 text-gray-300 hover:bg-white/10'
            }`}
          >
            <FileText className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل العمليات ({logs.length})</span>
          </button>
        </div>
      </div>

      {/* TAB: SEO & SITEMAP ENGINE */}
      {activeTab ==='sitemap' &&<SeoSitemapAdminView />}

      {/* TAB 1: INDIVIDUAL SERVICES CONFIGURATION */}
      {activeTab ==='services' && (
        <div className="space-y-6">
          
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-2 p-1.5 bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 rounded-2xl shadow-sm">
            {[
              { id:'all', label:'جميع الخدمات' },
              { id:'analytics', label:'التحليلات والتتبع' },
              { id:'seo', label:'السيو والأرشفة' },
              { id:'monetization', label:'الإعلانات والأرباح' },
              { id:'auth', label:'الهوية والمصادقة' },
              { id:'security', label:'الحماية والأمان' },
              { id:'ai', label:'الذكاء الاصطناعي' },
              { id:'infrastructure', label:'البنية السحابية' },
              { id:'design', label:'الخطوط والتصميم' },
              { id:'tools', label:'أدوات إنتاجية' },
            ].map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  selectedCategory === cat.id
                    ?'bg-[#C9A24B] text-[#050506] text-white shadow-sm'
                    :'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

            {/* 1. GA4 */}
            {(selectedCategory ==='all' || selectedCategory ==='analytics') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <BarChart2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Analytics 4 (GA4)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">تتبع زوار الموقع والأحداث</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.ga4.enabled}
                      onChange={() => handleToggle('ga4')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Measurement ID
                    </label>
                    <input
                      type="text"
                      placeholder="G-XXXXXXXXXX"
                      value={settings.ga4.measurementId}
                      onChange={(e) => handleChange('ga4','measurementId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['ga4'])}
                    <button
                      onClick={() => runSingleTest('ga4')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 2. GTM */}
            {(selectedCategory ==='all' || selectedCategory ==='analytics') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
                      <Layers className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Tag Manager (GTM)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">إدارة الأكواد والوسوم</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.gtm.enabled}
                      onChange={() => handleToggle('gtm')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      GTM Container ID
                    </label>
                    <input
                      type="text"
                      placeholder="GTM-XXXXXXX"
                      value={settings.gtm.containerId}
                      onChange={(e) => handleChange('gtm','containerId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['gtm'])}
                    <button
                      onClick={() => runSingleTest('gtm')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Search Console */}
            {(selectedCategory ==='all' || selectedCategory ==='seo') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Search className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Search Console</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">إثبات ملكية الموقع وخارطة الموقع</p>
                    </div>
                  </div>
                  {renderStatusBadge(settings.statuses['searchConsole'])}
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Verification Code (HTML Tag)
                    </label>
                    <input
                      type="text"
                      placeholder="google-site-verification=XXXXXXXXXX"
                      value={settings.searchConsole.verificationCode}
                      onChange={(e) => handleChange('searchConsole','verificationCode', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Sitemap URL
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={settings.searchConsole.sitemapUrl}
                        onChange={(e) => handleChange('searchConsole','sitemapUrl', e.target.value)}
                        className="flex-1 px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                      />
                      <button
                        onClick={handleSitemapSubmit}
                        disabled={isSubmittingSitemap}
                        className="px-4 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Submit Sitemap</span>
                      </button>
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleAllSitemapsSubmit}
                        disabled={isSubmittingSitemap}
                        className="w-full px-4 py-2 rounded-xl bg-[#15120A] hover:bg-[#1D190E] border border-[#C9A24B]/35 text-[#DFBE6F] font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                      >
                        <Globe className="w-3.5 h-3.5" />
                        <span>تقديم جميع خرائط الموقع الـ 7 إلى Google Search Console</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end pt-2">
                    <button
                      onClick={() => runSingleTest('searchConsole')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 4. Google AdSense */}
            {(selectedCategory ==='all' || selectedCategory ==='monetization') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Crosshair className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google AdSense</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">تحقيق الأرباح والإعلانات التلقائية</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.adSense.enabled}
                      onChange={() => handleToggle('adSense')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Publisher ID (pub-xxxxxxxx)
                    </label>
                    <input
                      type="text"
                      placeholder="pub-1234567890123456"
                      value={settings.adSense.publisherId}
                      onChange={(e) => handleChange('adSense','publisherId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Auto Ads Script / Verification Code
                    </label>
                    <textarea
                      rows={2}
                      placeholder='<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-..." crossorigin="anonymous"></script>'
                      value={settings.adSense.autoAdsCode}
                      onChange={(e) => handleChange('adSense','autoAdsCode', e.target.value)}
                      className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['adSense'])}
                    <button
                      onClick={() => runSingleTest('adSense')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 5. Google Ads */}
            {(selectedCategory ==='all' || selectedCategory ==='monetization') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Zap className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Ads</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">تتبع الإعلانات وإعادة الاستهداف</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.googleAds.enabled}
                      onChange={() => handleToggle('googleAds')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Conversion ID
                    </label>
                    <input
                      type="text"
                      placeholder="AW-123456789"
                      value={settings.googleAds.conversionId}
                      onChange={(e) => handleChange('googleAds','conversionId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Conversion Label
                    </label>
                    <input
                      type="text"
                      placeholder="ab_cDEFG123456"
                      value={settings.googleAds.conversionLabel}
                      onChange={(e) => handleChange('googleAds','conversionLabel', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  {renderStatusBadge(settings.statuses['googleAds'])}
                  <button
                    onClick={() => runSingleTest('googleAds')}
                    className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>اختبار الاتصال</span>
                  </button>
                </div>
              </div>
            )}

            {/* 6. Google OAuth Login */}
            {(selectedCategory ==='all' || selectedCategory ==='auth') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Login (OAuth 2.0)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">تسجيل الدخول بالحساب الاجتماعي</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.oauth.enabled}
                      onChange={() => handleToggle('oauth')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Client ID
                    </label>
                    <input
                      type="text"
                      placeholder="123456789-xxxxxx.apps.googleusercontent.com"
                      value={settings.oauth.clientId}
                      onChange={(e) => handleChange('oauth','clientId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Client Secret
                    </label>
                    <input
                      type="password"
                      placeholder="GOCSPX-xxxxxxxxxxxxxxxx"
                      value={settings.oauth.clientSecret}
                      onChange={(e) => handleChange('oauth','clientSecret', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Callback URL (مولد تلقائياً حسب الدومين)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        readOnly
                        value={googleServicesService.getCallbackUrl()}
                        className="flex-1 px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-100 dark:bg-gray-900 text-xs font-mono text-gray-500"
                      />
                      <button
                        onClick={() => handleCopy(googleServicesService.getCallbackUrl(),'oauth_cb')}
                        className="px-3 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 text-xs font-bold cursor-pointer flex items-center gap-1"
                      >
                        {copiedKey ==='oauth_cb' ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['oauth'])}
                    <button
                      onClick={() => runSingleTest('oauth')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار تسجيل الدخول</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 7. Google reCAPTCHA */}
            {(selectedCategory ==='all' || selectedCategory ==='security') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google reCAPTCHA</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">حماية النماذج والتطبيق من البوتات</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.recaptcha.enabled}
                      onChange={() => handleToggle('recaptcha')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    {(['v3','v2','invisible'] as const).map((v) => (
                      <button
                        key={v}
                        onClick={() => handleChange('recaptcha','version', v)}
                        className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                          settings.recaptcha.version === v
                            ?'bg-[#17171D] text-white border-white/15 shadow-sm'
                            :'bg-gray-50 dark:bg-[#050506] border-gray-200 dark:border-white/15 text-gray-600 dark:text-gray-400'
                        }`}
                      >
                        {v ==='v3' ?'reCAPTCHA v3' : v ==='v2' ?'reCAPTCHA v2' :'Invisible'}
                      </button>
                    ))}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Site Key
                    </label>
                    <input
                      type="text"
                      placeholder="6Lxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      value={settings.recaptcha.siteKey}
                      onChange={(e) => handleChange('recaptcha','siteKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Secret Key
                    </label>
                    <input
                      type="password"
                      placeholder="6Lxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                      value={settings.recaptcha.secretKey}
                      onChange={(e) => handleChange('recaptcha','secretKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['recaptcha'])}
                    <button
                      onClick={() => runSingleTest('recaptcha')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 8. Google Maps */}
            {(selectedCategory ==='all' || selectedCategory ==='tools') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#D4D7DE]">
                      <MapPin className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Maps & Places Platform</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">مواقع الصاغة، العناوين والتأكيد الجغرافي</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.maps.enabled}
                      onChange={() => handleToggle('maps')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Maps JavaScript API Key
                    </label>
                    <input
                      type="text"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.maps.mapsApiKey}
                      onChange={(e) => handleChange('maps','mapsApiKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Places API Key
                    </label>
                    <input
                      type="text"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.maps.placesApiKey}
                      onChange={(e) => handleChange('maps','placesApiKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['maps'])}
                    <button
                      onClick={() => runSingleTest('maps')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الخرائط</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 9. Firebase Config */}
            {(selectedCategory ==='all' || selectedCategory ==='infrastructure') && (
              <div className="col-span-1 lg:col-span-2 bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Firebase Infrastructure (كامل الإعدادات)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">إحداثيات المشروع السحابي والتخزين والتنبيهات</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.firebase.enabled}
                      onChange={() => handleToggle('firebase')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      apiKey
                    </label>
                    <input
                      type="text"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.firebase.apiKey}
                      onChange={(e) => handleChange('firebase','apiKey', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      authDomain
                    </label>
                    <input
                      type="text"
                      placeholder="project-id.firebaseapp.com"
                      value={settings.firebase.authDomain}
                      onChange={(e) => handleChange('firebase','authDomain', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      projectId
                    </label>
                    <input
                      type="text"
                      placeholder="goldpulse-app"
                      value={settings.firebase.projectId}
                      onChange={(e) => handleChange('firebase','projectId', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      storageBucket
                    </label>
                    <input
                      type="text"
                      placeholder="goldpulse-app.appspot.com"
                      value={settings.firebase.storageBucket}
                      onChange={(e) => handleChange('firebase','storageBucket', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      messagingSenderId
                    </label>
                    <input
                      type="text"
                      placeholder="123456789012"
                      value={settings.firebase.messagingSenderId}
                      onChange={(e) => handleChange('firebase','messagingSenderId', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      appId
                    </label>
                    <input
                      type="text"
                      placeholder="1:123456789012:web:xxxxxx"
                      value={settings.firebase.appId}
                      onChange={(e) => handleChange('firebase','appId', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  {renderStatusBadge(settings.statuses['firebase'])}
                  <button
                    onClick={() => runSingleTest('firebase')}
                    className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>اختبار الاتصال بـ Firebase</span>
                  </button>
                </div>
              </div>
            )}

            {/* 10. Google Fonts */}
            {(selectedCategory ==='all' || selectedCategory ==='design') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
                      <Type className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Fonts Manager</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">اختبار ومعاينة خطوط الخطاب الرسمي</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      الخط الافتراضي للموقع
                    </label>
                    <select
                      value={settings.fonts.defaultFont}
                      onChange={(e) => handleChange('fonts','defaultFont', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-bold"
                    >
                      {settings.fonts.customFonts.map((f) => (
                        <option key={f.name} value={f.name}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Add New Font */}
                  <div className="p-3 bg-gray-50 dark:bg-[#050506] rounded-2xl space-y-2 border border-gray-200 dark:border-white/15">
                    <span className="text-xs font-bold text-gray-700 dark:text-gray-300">إضافة خط جديد من Google Fonts</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        placeholder="اسم الخط (مثال: Tajawal)"
                        value={newFontName}
                        onChange={(e) => setNewFontName(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-[#0A0A0D] text-xs"
                      />
                      <input
                        type="text"
                        placeholder="رابط CSS (Google Fonts URL)"
                        value={newFontUrl}
                        onChange={(e) => setNewFontUrl(e.target.value)}
                        className="px-3 py-1.5 rounded-lg border border-gray-200 dark:border-white/15 bg-white dark:bg-[#0A0A0D] text-xs"
                      />
                    </div>
                    <button
                      onClick={handleAddFont}
                      className="w-full py-2 bg-[#17171D] hover:bg-[#1E1E26] text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      حفظ وإضافة الخط
                    </button>
                  </div>

                  {/* Preview Banner */}
                  <div className="p-4 rounded-2xl border border-white/15 bg-[#111115] text-center">
                    <span className="text-xs text-gray-500 block mb-1">معاينة الخط المحدد:</span>
                    <p className="text-lg font-bold text-[#F5F6F8] dark:text-[#F5F6F8]">
                      أسعار الذهب والعملات مباشر - GoldPulse Live Live 2026
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* 11. Google Indexing API */}
            {(selectedCategory ==='all' || selectedCategory ==='seo') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#C9A24B]/10 text-[#F5F6F8]">
                      <Send className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Indexing API (الأرشفة الفورية)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">فهرسة المقالات والأخبار فور نشرها</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.indexingApi.enabled}
                      onChange={() => handleToggle('indexingApi')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Service Account JSON Key
                    </label>
                    <textarea
                      rows={2}
                      placeholder='{"type":"service_account","project_id":"...","private_key":"..."}'
                      value={settings.indexingApi.serviceAccountJson}
                      onChange={(e) => handleChange('indexingApi','serviceAccountJson', e.target.value)}
                      className="w-full px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Submit URL Now (طلب أرشفة رابط فورياً)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={indexingUrl}
                        onChange={(e) => setIndexingUrl(e.target.value)}
                        className="flex-1 px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                      <button
                        onClick={handleIndexingSubmit}
                        disabled={isSubmittingIndexing}
                        className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>ارسل للروبوت</span>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['indexingApi'])}
                    <button
                      onClick={() => runSingleTest('indexingApi')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار مفتاح الخدمة</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 12. Google PageSpeed Insights */}
            {(selectedCategory ==='all' || selectedCategory ==='tools') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
                      <Gauge className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google PageSpeed Insights</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">قياس الأداء وCore Web Vitals</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      API Key
                    </label>
                    <input
                      type="text"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.pageSpeed.apiKey}
                      onChange={(e) => handleChange('pageSpeed','apiKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      اختبار أداء الموقع (Test Website)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={testUrl}
                        onChange={(e) => setTestUrl(e.target.value)}
                        className="flex-1 px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                      <button
                        onClick={handlePageSpeedRun}
                        disabled={isTestingPageSpeed}
                        className="px-4 py-2 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isTestingPageSpeed ?'animate-spin' :''}`} />
                        <span>تشغيل الفحص</span>
                      </button>
                    </div>
                  </div>

                  {/* Results Gauge Cards */}
                  {settings.pageSpeed.lastResults && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                      <div className="p-3 bg-[#17171D] border border-[#C9A24B]/35 rounded-2xl text-center">
                        <span className="text-[10px] text-gray-500 block">Performance</span>
                        <span className="text-lg font-black text-[#F5F6F8] dark:text-[#F5F6F8]">
                          {settings.pageSpeed.lastResults.performance}%
                        </span>
                      </div>
                      <div className="p-3 bg-[#111115] border border-white/15 rounded-2xl text-center">
                        <span className="text-[10px] text-gray-500 block">SEO</span>
                        <span className="text-lg font-black text-[#F5F6F8] dark:text-[#F5F6F8]">
                          {settings.pageSpeed.lastResults.seo}%
                        </span>
                      </div>
                      <div className="p-3 bg-[#111115] border border-white/15 rounded-2xl text-center">
                        <span className="text-[10px] text-gray-500 block">Accessibility</span>
                        <span className="text-lg font-black text-[#F5F6F8] dark:text-[#F5F6F8]">
                          {settings.pageSpeed.lastResults.accessibility}%
                        </span>
                      </div>
                      <div className="p-3 bg-[#17171D] border border-[#C9A24B]/35 rounded-2xl text-center">
                        <span className="text-[10px] text-gray-500 block">Best Practices</span>
                        <span className="text-lg font-black text-[#F5F6F8] dark:text-[#F5F6F8]">
                          {settings.pageSpeed.lastResults.bestPractices}%
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 13. Google AI Studio & Gemini */}
            {(selectedCategory ==='all' || selectedCategory ==='ai') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Cpu className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google AI (Gemini / AI Studio / Vertex AI)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">الذكاء الاصطناعي لتحليل الرسوم والأخبار</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.ai.enabled}
                      onChange={() => handleToggle('ai')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Gemini / AI Studio API Key
                    </label>
                    <input
                      type="password"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.ai.apiKey}
                      onChange={(e) => handleChange('ai','apiKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['ai'])}
                    <button
                      onClick={() => runSingleTest('ai')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال بـ AI</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 14. Google Safe Browsing */}
            {(selectedCategory ==='all' || selectedCategory ==='security') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Safe Browsing</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">حماية الزوار من الروابط الضارة</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.safeBrowsing.enabled}
                      onChange={() => handleToggle('safeBrowsing')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      API Key
                    </label>
                    <input
                      type="text"
                      placeholder="AIzaSyXXXXXXXXXXXXXXXX"
                      value={settings.safeBrowsing.apiKey}
                      onChange={(e) => handleChange('safeBrowsing','apiKey', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['safeBrowsing'])}
                    <button
                      onClick={() => runSingleTest('safeBrowsing')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 15. Google Identity Services */}
            {(selectedCategory ==='all' || selectedCategory ==='auth') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Identity Services (GIS)</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">One Tap Sign-In الحديث لمصادقة المستخدمين</p>
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.identity.enabled}
                      onChange={() => handleToggle('identity')}
                      className="sr-only peer"
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                  </label>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                      Client ID
                    </label>
                    <input
                      type="text"
                      placeholder="123456789-xxxxxx.apps.googleusercontent.com"
                      value={settings.identity.clientId}
                      onChange={(e) => handleChange('identity','clientId', e.target.value)}
                      className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                    />
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['identity'])}
                    <button
                      onClick={() => runSingleTest('identity')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 16. Google Calendar */}
            {(selectedCategory ==='all' || selectedCategory ==='tools') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Calendar API</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">مزامنة أحداث سوق الصاغة مع التقويم</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Client ID
                      </label>
                      <input
                        type="text"
                        placeholder="Client ID"
                        value={settings.calendar.clientId}
                        onChange={(e) => handleChange('calendar','clientId', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Calendar ID
                      </label>
                      <input
                        type="text"
                        placeholder="primary or calendar_id@group.calendar.google.com"
                        value={settings.calendar.calendarId}
                        onChange={(e) => handleChange('calendar','calendarId', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['calendar'])}
                    <button
                      onClick={() => runSingleTest('calendar')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* 17. Google Drive */}
            {(selectedCategory ==='all' || selectedCategory ==='tools') && (
              <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-gray-100 dark:border-white/15">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
                      <HardDrive className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-sm">Google Drive Backup API</h3>
                      <p className="text-xs text-gray-500 dark:text-gray-400">حفظ وتنزيل النسخ الاحتياطية السحابية</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Client ID
                      </label>
                      <input
                        type="text"
                        placeholder="Client ID"
                        value={settings.drive.clientId}
                        onChange={(e) => handleChange('drive','clientId', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-700 dark:text-gray-300 mb-1">
                        Folder ID
                      </label>
                      <input
                        type="text"
                        placeholder="1A2B3C4D5E..."
                        value={settings.drive.folderId}
                        onChange={(e) => handleChange('drive','folderId', e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    {renderStatusBadge(settings.statuses['drive'])}
                    <button
                      onClick={() => runSingleTest('drive')}
                      className="px-3.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>اختبار الاتصال</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

          </div>
        </div>
      )}

      {/* TAB 2: GOOGLE API MANAGER */}
      {activeTab ==='api-manager' && (
        <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 pb-4 border-b border-gray-100 dark:border-white/15">
            <div>
              <h2 className="text-lg font-bold">Google API Key Manager (مدير مفاتيح الربط)</h2>
              <p className="text-xs text-gray-500">عرض وإدارة جميع المفاتيح والمعرفات في مكان واحد مع اختبار وسرعة النسيخ</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold px-3 py-1 rounded-full bg-[#111115] text-[#F5F6F8] dark:text-[#F5F6F8]">
                إجمالي المفاتيح: 18 خدمة
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-[#050506] border-b border-gray-200 dark:border-white/15 text-gray-500 font-bold">
                  <th className="p-3.5 rounded-r-2xl">اسم الخدمة</th>
                  <th className="p-3.5">المفتاح / Identifiers</th>
                  <th className="p-3.5">حالة الاتصال</th>
                  <th className="p-3.5">آخر اختبار</th>
                  <th className="p-3.5 rounded-l-2xl text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-white/10">
                {servicesList.map((srv) => {
                  let keyVal ='غير مدخل';
                  if (srv.key ==='ga4') keyVal = settings.ga4.measurementId ||'غير مدخل';
                  if (srv.key ==='gtm') keyVal = settings.gtm.containerId ||'غير مدخل';
                  if (srv.key ==='searchConsole') keyVal = settings.searchConsole.verificationCode ||'غير مدخل';
                  if (srv.key ==='adSense') keyVal = settings.adSense.publisherId ||'غير مدخل';
                  if (srv.key ==='googleAds') keyVal = settings.googleAds.conversionId ||'غير مدخل';
                  if (srv.key ==='oauth') keyVal = settings.oauth.clientId ||'غير مدخل';
                  if (srv.key ==='recaptcha') keyVal = settings.recaptcha.siteKey ||'غير مدخل';
                  if (srv.key ==='maps') keyVal = settings.maps.mapsApiKey ||'غير مدخل';
                  if (srv.key ==='firebase') keyVal = settings.firebase.apiKey ||'غير مدخل';
                  if (srv.key ==='translate') keyVal = settings.translate.apiKey ||'غير مدخل';
                  if (srv.key ==='indexingApi') keyVal = settings.indexingApi.serviceAccountJson ?'Service Account Configured' :'غير مدخل';
                  if (srv.key ==='pageSpeed') keyVal = settings.pageSpeed.apiKey ||'غير مدخل';
                  if (srv.key ==='safeBrowsing') keyVal = settings.safeBrowsing.apiKey ||'غير مدخل';
                  if (srv.key ==='identity') keyVal = settings.identity.clientId ||'غير مدخل';
                  if (srv.key ==='ai') keyVal = settings.ai.apiKey ?'••••••••' + settings.ai.apiKey.slice(-4) :'غير مدخل';
                  if (srv.key ==='calendar') keyVal = settings.calendar.clientId ||'غير مدخل';
                  if (srv.key ==='drive') keyVal = settings.drive.clientId ||'غير مدخل';

                  const lastTested = settings.lastTested[srv.key]
                    ? new Date(settings.lastTested[srv.key]).toLocaleTimeString('ar-EG', { hour:'2-digit', minute:'2-digit' })
                    :'لم يختبر';

                  return (
                    <tr key={srv.key} className="hover:bg-gray-50/80 dark:hover:bg-[#050506]/50 transition-colors">
                      <td className="p-3.5 font-bold flex items-center gap-2">
                        <srv.icon className="w-4 h-4 text-[#F5F6F8]" />
                        <span>{srv.name}</span>
                      </td>
                      <td className="p-3.5 font-mono text-gray-500 max-w-[200px] truncate">
                        {keyVal}
                      </td>
                      <td className="p-3.5">
                        {renderStatusBadge(settings.statuses[srv.key])}
                      </td>
                      <td className="p-3.5 text-gray-400">
                        {lastTested}
                      </td>
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-2">
                          <button
                            onClick={() => runSingleTest(srv.key)}
                            title="Test Connection"
                            className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleCopy(keyVal, srv.key)}
                            title="Copy Key"
                            className="p-2 rounded-xl bg-gray-100 dark:bg-gray-800 hover:bg-gray-200 text-gray-700 dark:text-gray-300 transition-colors cursor-pointer"
                          >
                            {copiedKey === srv.key ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: GOOGLE DIAGNOSTICS */}
      {activeTab ==='diagnostics' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#F5F6F8]" />
                <span>Google Diagnostics Engine (الفحص الشامل لجميع الخدمات)</span>
              </h2>
              <p className="text-xs text-gray-500">يقوم هذا المحرك بالتحقق الفوري من جميع مفاتيح وإعدادات Google بنقرة واحدة</p>
            </div>

            <button
              onClick={handleRunFullDiagnostics}
              disabled={isTestingAll}
              className="px-6 py-3 rounded-2xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-bold text-xs flex items-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isTestingAll ?'animate-spin' :''}`} />
              <span>تشغيل الفحص الفوري لكل الخدمات</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {servicesList.map((srv) => {
              const status = settings.statuses[srv.key];
              return (
                <div
                  key={srv.key}
                  className="bg-white dark:bg-[#0A0A0D] p-5 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="p-2.5 rounded-2xl bg-gray-100 dark:bg-gray-800 text-[#F5F6F8]">
                        <srv.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-bold text-xs">{srv.name}</h4>
                        <p className="text-[10px] text-gray-400 mt-0.5">{srv.desc}</p>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-gray-100 dark:border-white/15 flex items-center justify-between">
                    {renderStatusBadge(status)}
                    <button
                      onClick={() => runSingleTest(srv.key)}
                      className="p-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 text-xs font-bold transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: CONNECTION & ERROR LOGS */}
      {activeTab ==='logs' && (
        <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-xl space-y-6">
          <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-white/15">
            <div>
              <h2 className="text-lg font-bold">سجل الاتصالات والأخطاء (Logs History)</h2>
              <p className="text-xs text-gray-500">تسجيل كامل لجميع اختبارات الاتصال، إرسال الخرائط وفحوصات الأداء</p>
            </div>
            <button
              onClick={() => googleServicesService.clearLogs()}
              className="px-3.5 py-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>مسح السجل</span>
            </button>
          </div>

          {logs.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-xs">
              لا توجد أي سجلات حالياً. قم بتشغيل الفحص الفوري أو اختبار خدمة لتوليد السجلات.
            </div>
          ) : (
            <div className="space-y-3">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="p-4 rounded-2xl bg-gray-50 dark:bg-[#050506] border border-gray-200 dark:border-white/15 flex items-start justify-between gap-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5">
                      {log.status ==='success' &&<CheckCircle2 className="w-4 h-4 text-[#F5F6F8]" />}
                      {log.status ==='warning' &&<AlertTriangle className="w-4 h-4 text-[#F5F6F8]" />}
                      {log.status ==='error' &&<XCircle className="w-4 h-4 text-[#D4D7DE]" />}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-xs">{log.serviceName}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-300 font-mono">
                          {log.action}
                        </span>
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-1">{log.message}</p>
                    </div>
                  </div>

                  <span className="text-[10px] text-gray-400 font-mono whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleTimeString('ar-EG', { hour:'2-digit', minute:'2-digit', second:'2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

    </div>
  );
};
