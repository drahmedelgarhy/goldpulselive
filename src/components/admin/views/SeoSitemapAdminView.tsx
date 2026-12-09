import React, { useState, useEffect } from'react';
import {
  Globe,
  RefreshCw,
  Download,
  ExternalLink,
  Send,
  CheckCircle2,
  FileText,
  Copy,
  Check,
  ShieldCheck,
  Code,
  Crosshair,
  Search,
  Database,
  Layers,
  Zap} from'lucide-react';
import { sitemapService, SitemapConfigStore, ServerSitemapKey } from'../../../services/sitemapService';
import { masterApiFetch } from'../master/masterApiClient';

export const SeoSitemapAdminView: React.FC = () => {
  const [config, setConfig] = useState<SitemapConfigStore>(sitemapService.getConfig());
  const [serverInventory, setServerInventory] = useState<any>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [robotsTxt, setRobotsTxt] = useState<string>(sitemapService.getRobotsTxt());
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isPinging, setIsPinging] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [previewXml, setPreviewXml] = useState<string | null>(null);
  const [previewTitle, setPreviewTitle] = useState<string>('');

  const loadServerInventory = () => {
    void masterApiFetch<{ success: boolean; report?: any }>('/seo/intelligence')
      .then((res) => {
        if (res?.report?.sitemapInventory) setServerInventory(res.report.sitemapInventory);
      })
      .catch(() => {});
  };

  useEffect(() => {
    loadServerInventory();
    const unsubscribe = sitemapService.subscribe(() => {
      setConfig(sitemapService.getConfig());
      setRobotsTxt(sitemapService.getRobotsTxt());
    });
    return () => unsubscribe();
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 4500);
  };

  const handleRegenerate = () => {
    setIsGenerating(true);
    sitemapService.rebuildAllSitemaps();
    loadServerInventory();
    setTimeout(() => {
      setIsGenerating(false);
      triggerToast('تمت مزامنة إحصاءات خرائط الموقع من الخادم بنجاح.');
    }, 350);
  };

  const handlePingSearchEngines = async () => {
    setIsPinging(true);
    const res = await sitemapService.pingSearchEngines();
    setIsPinging(false);
    triggerToast(res.message);
  };

  const handleSaveRobots = () => {
    sitemapService.updateRobotsTxt(robotsTxt);
    triggerToast('تم حفظ المسودة المحلية — يتم خدمة public/robots.txt الرسمي من الخادم.');
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(id);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const fetchRealOrFallbackXml = async (type: ServerSitemapKey, pathUrl: string): Promise<string> => {
    try {
      const resp = await fetch(pathUrl);
      if (resp.ok) {
        const txt = await resp.text();
        if (txt.trim().startsWith('<?xml') || txt.includes('<urlset') || txt.includes('<sitemapindex')) {
          return txt;
        }
      }
    } catch {}
    return sitemapService.generateSitemapXml(type);
  };

  const handleDownloadXml = async (type: ServerSitemapKey, url: string) => {
    const pathOnly = new URL(url).pathname;
    const xml = await fetchRealOrFallbackXml(type, pathOnly);
    const filename = pathOnly.replace(/^\//, '') || 'sitemap.xml';
    const blob = new Blob([xml], { type:'application/xml;charset=utf-8' });
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(blobUrl);
    triggerToast(`تم تحميل ملف ${filename}`);
  };

  const handleOpenPreview = async (type: ServerSitemapKey, nameAr: string, url: string) => {
    const pathOnly = new URL(url).pathname;
    const xml = await fetchRealOrFallbackXml(type, pathOnly);
    setPreviewXml(xml);
    setPreviewTitle(nameAr);
  };

  const inv = serverInventory || {};
  const subSitemapsList: Array<{
    type: ServerSitemapKey;
    nameAr: string;
    url: string;
    count: number;
    priority: string;
    changefreq: string;
  }> = [
    {
      type:'index',
      nameAr:'فهرس خرائط الموقع الرئيسي (Sitemap Index)',
      url:'https://goldpulselive.com/sitemap.xml',
      count: (inv.staticPages ?? config.counts.staticPages) + (inv.countryPagesBilingual ?? config.counts.countriesCount) + (inv.publishedCmsArticles ?? config.counts.newsCount) + (inv.toolsCount ?? config.counts.toolsCount) + (inv.academyCount ?? config.counts.academyCount),
      priority:'1.0',
      changefreq:'hourly',
    },
    {
      type:'pages',
      nameAr:'صفحات المنصة الأساسية والقانونية (Pages Sitemap)',
      url:'https://goldpulselive.com/pages-sitemap.xml',
      count: inv.staticPages ?? config.counts.staticPages,
      priority:'0.9',
      changefreq:'hourly',
    },
    {
      type:'countries',
      nameAr:'أسعار الذهب والفضة في 63 دولة (Countries Sitemap)',
      url:'https://goldpulselive.com/countries-sitemap.xml',
      count: inv.countryPagesBilingual ?? config.counts.countriesCount,
      priority:'0.95',
      changefreq:'hourly',
    },
    {
      type:'crypto',
      nameAr:'العملات الرقمية (Crypto Sitemap)',
      url:'https://goldpulselive.com/crypto-sitemap.xml',
      count: 100,
      priority:'0.8',
      changefreq:'hourly',
    },
    {
      type:'tools',
      nameAr:'حاسبات وأدوات تداول الذهب (Tools Sitemap)',
      url:'https://goldpulselive.com/tools-sitemap.xml',
      count: inv.toolsCount ?? config.counts.toolsCount,
      priority:'0.8',
      changefreq:'weekly',
    },
    {
      type:'academy',
      nameAr:'دروس ومقالات الأكاديمية (Academy Sitemap)',
      url:'https://goldpulselive.com/academy-sitemap.xml',
      count: inv.academyCount ?? config.counts.academyCount,
      priority:'0.75',
      changefreq:'weekly',
    },
    {
      type:'articles',
      nameAr:'المقالات والتقارير المنشورة (Articles CMS Sitemap)',
      url:'https://goldpulselive.com/articles-sitemap.xml',
      count: inv.publishedCmsArticles ?? config.counts.newsCount,
      priority:'0.85',
      changefreq:'daily',
    },
    {
      type:'sagha',
      nameAr:'سوق الصاغة والمتاجر الموثقة (Sagha Sitemap)',
      url:'https://goldpulselive.com/sagha-sitemap.xml',
      count: 4,
      priority:'0.9',
      changefreq:'daily',
    },
    {
      type:'sitemap-news',
      nameAr:'أخبار 48 ساعة (تُفعَّل تلقائياً عند توفر أخبار حديثة)',
      url:'https://goldpulselive.com/sitemap-news.xml',
      count: inv.recent48hNewsCount ?? 0,
      priority:'0.9',
      changefreq:'hourly',
    },
  ];

  return (
    <div className="space-y-6 dir-rtl text-gray-900 dark:text-gray-100 font-['Cairo',sans-serif]">
      {/* Toast Alert */}
      {toastMsg && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#17171D] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          <span className="font-bold text-xs sm:text-sm">{toastMsg}</span>
        </div>
      )}

      {/* Main Header Banner */}
      <div className="bg-gradient-to-r from-[#0A0A0D] via-slate-950 to-gray-900 p-6 sm:p-8 rounded-3xl border border-gray-800 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 w-96 h-96 bg-[#111115] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-black">
              <Globe className="w-4 h-4" />
              <span>Official SEO Domain: https://goldpulselive.com</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              نظام محرك السيو وخريطة الموقع الذكية (SEO & Sitemap System)
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed">
              إدارة شاملة ومستقلة تماماً لجميع خرائط الموقع فرعية ورئيسية. تحديث تلقائي لحظي لجميع المقالات، الأخبار، التحليلات، والصفحات مع إرسال إشعارات تكشيف مباشرة إلى محركات البحث.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <button
              onClick={handleRegenerate}
              disabled={isGenerating}
              className="px-5 py-3 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 transition flex items-center justify-center gap-2 shadow-xl cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isGenerating ?'animate-spin' :''}`} />
              <span>{isGenerating ?'جاري إعادة التوليد...' :'تحديث وتوليد Sitemap الآن'}</span>
            </button>

            <button
              onClick={handlePingSearchEngines}
              disabled={isPinging}
              className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 text-white font-black text-xs border border-white/20 transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <Send className={`w-4 h-4 text-[#F5F6F8] ${isPinging ?'animate-bounce' :''}`} />
              <span>تقديم Sitemap عبر Search Console API</span>
            </button>
          </div>
        </div>

        {/* Live Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 mt-6 pt-4 border-t border-gray-800 text-xs text-gray-300">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
              <span className="w-2 h-2 rounded-full bg-[#17171D] animate-pulse" />
              الحالة: � مفهرس ونشط تلقائياً (200 OK)
            </span>
            <span className="text-gray-400">
              آخر تحديث:<strong className="text-white font-mono">{new Date(config.lastGeneratedAt).toLocaleString('ar-SA')}</strong>
            </span>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/sitemap.xml"
              target="_blank"
              rel="noreferrer"
              className="text-[#F5F6F8] hover:underline font-bold flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>معاينة https://goldpulselive.com/sitemap.xml</span>
            </a>
          </div>
        </div>
      </div>

      {/* Counts Breakdown Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 shadow-sm space-y-1">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-bold block">دول الذهب والفضة (AR/EN)</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{inv.countryPagesBilingual ?? config.counts.countriesCount}</div>
          <span className="text-[10px] text-gray-400">countries-sitemap.xml</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 shadow-sm space-y-1">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-bold block">الأخبار والمقالات (CMS)</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{inv.publishedCmsArticles ?? config.counts.newsCount}</div>
          <span className="text-[10px] text-gray-400">articles-sitemap.xml</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 shadow-sm space-y-1">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-bold block">أخبار 48 ساعة حديثة</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{inv.recent48hNewsCount ?? 0}</div>
          <span className="text-[10px] text-gray-400">sitemap-news.xml</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 shadow-sm space-y-1">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-bold block">مقالات الأكاديمية</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{inv.academyCount ?? config.counts.academyCount}</div>
          <span className="text-[10px] text-gray-400">academy-sitemap.xml</span>
        </div>

        <div className="p-4 rounded-2xl bg-white dark:bg-[#0A0A0D] border border-gray-200 dark:border-white/15 shadow-sm space-y-1">
          <span className="text-xs text-gray-500 dark:text-gray-400 font-bold block">الحاسبات والأدوات</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{inv.toolsCount ?? config.counts.toolsCount}</div>
          <span className="text-[10px] text-gray-400">tools-sitemap.xml</span>
        </div>
      </div>

      {/* Sub-Sitemaps Management Table */}
      <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-white/15">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#111115] text-[#F5F6F8]">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base">قائمة خرائط الموقع الرسمية (Live Server Sitemaps)</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                المسارات الفعلية المقدَّمة لمحرك البحث من server/seoEndpointsRouter.ts
              </p>
            </div>
          </div>

          <span className="text-xs text-gray-400 font-bold bg-gray-100 dark:bg-[#0A0A0D] px-3 py-1.5 rounded-xl">
            {subSitemapsList.length} خرائط مرتبطة
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead>
              <tr className="border-b border-gray-200 dark:border-gray-800 text-gray-400 font-bold bg-gray-50 dark:bg-[#0A0A0D]/40">
                <th className="p-3">اسم Sitemap الفرعية</th>
                <th className="p-3">الرابط الرسمي (URL)</th>
                <th className="p-3">عدد الروابط</th>
                <th className="p-3">الأولوية (Priority)</th>
                <th className="p-3">التكرار (Changefreq)</th>
                <th className="p-3 text-center">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-800/60 font-medium">
              {subSitemapsList.map((item) => (
                <tr key={item.type} className="hover:bg-gray-50 dark:hover:bg-[#0A0A0D]/30 transition">
                  <td className="p-3 font-bold text-gray-900 dark:text-white">
                    {item.nameAr}
                  </td>
                  <td className="p-3 font-mono text-gray-500 dark:text-gray-400 dir-ltr text-right">
                    {item.url}
                  </td>
                  <td className="p-3">
                    <span className="px-2.5 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] font-mono font-bold">
                      {item.count} رابط
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[#F5F6F8] font-bold">
                    {item.priority}
                  </td>
                  <td className="p-3 font-mono text-gray-400">
                    {item.changefreq}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => void handleOpenPreview(item.type, item.nameAr, item.url)}
                        className="p-1.5 rounded-lg bg-gray-100 dark:bg-[#0A0A0D] hover:bg-gray-200 dark:hover:bg-[#17171D] text-gray-300 transition cursor-pointer"
                        title="معاينة XML"
                      >
                        <Code className="w-4 h-4 text-[#F5F6F8]" />
                      </button>

                      <button
                        onClick={() => handleCopy(item.url, item.type)}
                        className="p-1.5 rounded-lg bg-gray-100 dark:bg-[#0A0A0D] hover:bg-gray-200 dark:hover:bg-[#17171D] text-gray-300 transition cursor-pointer"
                        title="نسخ الرابط"
                      >
                        {copiedKey === item.type ?<Check className="w-4 h-4 text-[#F5F6F8]" /> :<Copy className="w-4 h-4" />}
                      </button>

                      <button
                        onClick={() => void handleDownloadXml(item.type, item.url)}
                        className="p-1.5 rounded-lg bg-gray-100 dark:bg-[#0A0A0D] hover:bg-gray-200 dark:hover:bg-[#17171D] text-gray-300 transition cursor-pointer"
                        title="تحميل XML"
                      >
                        <Download className="w-4 h-4 text-[#F5F6F8]" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Robots.txt Manager Section */}
      <div className="bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border border-gray-200 dark:border-white/15 shadow-md space-y-4">
        <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-white/15">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#17171D] text-[#F5F6F8]">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-base">محرر ملف Robots.txt المباشر</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                التحكم بالصفحات المسموح بها والمحظورة لمحركات البحث مع توجيه برامج الزحف إلى sitemap.xml
              </p>
            </div>
          </div>

          <button
            onClick={handleSaveRobots}
            className="px-5 py-2.5 rounded-xl bg-[#17171D] hover:bg-[#1E1E26] text-white font-bold text-xs transition flex items-center gap-2 cursor-pointer shadow-lg shadow-black/40"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>حفظ إعدادات Robots.txt</span>
          </button>
        </div>

        <div>
          <textarea
            value={robotsTxt}
            onChange={(e) => setRobotsTxt(e.target.value)}
            rows={8}
            className="w-full p-4 rounded-2xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-mono text-xs focus:border-[#C9A24B] focus:outline-none dir-ltr leading-relaxed"
          />
          <span className="text-[11px] text-gray-400 block mt-2">
            * يحتوي ملف Robots.txt تلقائياً على رابط Sitemap النهائي:<code className="text-[#F5F6F8]">https://goldpulselive.com/sitemap.xml</code>
          </span>
        </div>
      </div>

      {/* Preview Modal */}
      {previewXml && (
        <div className="fixed inset-0 bg-[#0A0A0D]/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#050506] border border-white/15 rounded-3xl max-w-3xl w-full p-6 space-y-4 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <div className="flex items-center gap-2 text-white">
                <Code className="w-5 h-5 text-[#F5F6F8]" />
                <h3 className="font-bold text-sm">{previewTitle}</h3>
              </div>
              <button
                onClick={() => setPreviewXml(null)}
                className="px-3 py-1 rounded-xl bg-gray-800 text-gray-300 hover:bg-gray-700 text-xs font-bold"
              >
                إغلاق
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar">
              <pre className="p-4 rounded-2xl bg-black/60 border border-gray-800 text-[#F5F6F8] font-mono text-xs whitespace-pre-wrap dir-ltr">
                {previewXml}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
