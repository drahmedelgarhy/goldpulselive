import React, { useState, useEffect, useMemo } from 'react';
import {
  Download,
  Search,
  Monitor,
  Smartphone,
  Globe,
  TrendingUp,
  BookOpen,
  Code,
  ShieldCheck,
  HardDrive,
  Clock,
  CheckCircle2,
  ExternalLink,
  ChevronLeft,
  Info,
  Filter,
  BarChart2,
  Cpu,
  Layers,
  FileText,
  AlertCircle
} from 'lucide-react';
import { downloadCenterService, DownloadItem, DownloadCategory, DownloadLauncherSettings } from '../../services/downloadCenterService';
import { aiVisibilityAnalytics } from '../../services/aiVisibilityAnalyticsService';
import { renderIcon } from '../../utils/iconMap';
import { DownloadProductDetailModal } from './DownloadProductDetailModal';
import { AppStoreBadge, GooglePlayBadge } from '../common/StoreBadges';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface DownloadCenterHubProps {
  onNavigateTab?: (tabId: string) => void;
}

export const DownloadCenterHub: React.FC<DownloadCenterHubProps> = ({ onNavigateTab }) => {
  const [items, setItems] = useState<DownloadItem[]>(() => downloadCenterService.getItems());
  const [settings, setSettings] = useState<DownloadLauncherSettings>(() => downloadCenterService.getSettings());
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<DownloadCategory | 'all'>('all');
  const [selectedModalItem, setSelectedModalItem] = useState<DownloadItem | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = downloadCenterService.subscribe(() => {
      setItems(downloadCenterService.getItems());
      setSettings(downloadCenterService.getSettings());
    });
    return () => unsub();
  }, []);

  // SEO Optimization for Download Center
  useEffect(() => {
    document.title = "مركز التحميل - GoldPulse Live Download Launcher";
    
    // Set or update Meta Description
    let metaDesc = document.querySelector('meta[name="description"]');
    if (!metaDesc) {
      metaDesc = document.createElement('meta');
      metaDesc.setAttribute('name', 'description');
      document.head.appendChild(metaDesc);
    }
    metaDesc.setAttribute(
      'content',
      'حمّل تطبيق نبض الذهب مباشر الرسمي للآيفون عبر Apple App Store وللأندرويد عبر Google Play (com.goldpulselive.live) لمتابعة أسعار الذهب والفضة ودولار الصاغة في مصر و63 دولة لحظة بلحظة.'
    );

    // Avoid duplicate MobileApplication JSON-LD when SSR already injected #android-app in <head>
    const hasSsrAndroidSchema = Array.from(
      document.querySelectorAll('script[type="application/ld+json"]')
    ).some(
      (el) => el.id !== 'download-center-schema' && (el.textContent || '').includes('https://goldpulselive.com/#android-app')
    );

    if (!hasSsrAndroidSchema) {
      const schemaData = {
        "@context": "https://schema.org",
        "@type": "MobileApplication",
        "@id": "https://goldpulselive.com/#android-app",
        "name": "GoldPulse Live — أسعار الذهب والفضة لحظة بلحظة",
        "description": "التطبيق الرسمي لمنصة نبض الذهب مباشر على Google Play لمتابعة أسعار الذهب والفضة والعملات لحظة بلحظة في مصر و63 دولة، السبائك وحاسبات المصنعية والزكاة، متاجر الصاغة المعتمدة، وتحليل الشارت.",
        "operatingSystem": "iOS, Android",
        "applicationCategory": "FinanceApplication",
        "url": "https://goldpulselive.com/downloads",
        "installUrl": "https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095",
        "downloadUrl": "https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095",
        "sameAs": [
          "https://apps.apple.com/app/gold-pulse-live-gold-price/id6845749095",
          "https://play.google.com/store/apps/details?id=com.goldpulselive.live"
        ],
        "offers": {
          "@type": "Offer",
          "price": "0",
          "priceCurrency": "USD"
        },
        "publisher": {
          "@type": "Organization",
          "@id": "https://goldpulselive.com/#organization",
          "name": "GoldPulse Live",
          "url": "https://goldpulselive.com"
        }
      };

      let scriptTag = document.getElementById('download-center-schema');
      if (!scriptTag) {
        scriptTag = document.createElement('script');
        scriptTag.id = 'download-center-schema';
        scriptTag.setAttribute('type', 'application/ld+json');
        document.head.appendChild(scriptTag);
      }
      scriptTag.textContent = JSON.stringify(schemaData);
    }

    return () => {
      // cleanup schema if navigating away
      const el = document.getElementById('download-center-schema');
      if (el) el.remove();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleDownload = (item: DownloadItem, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (item.isEnabled && item.downloadUrl && item.downloadUrl.trim() !== '') {
      downloadCenterService.incrementDownloadCount(item.id);
      window.open(item.downloadUrl, '_blank', 'noopener,noreferrer');
    } else {
      showToast(`تحميل ${item.titleAr} سيتوفر قريباً.`);
    }
  };

  // Filter items based on search and category
  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const matchesCat = selectedCategory === 'all' || item.category === selectedCategory;
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch = !q || 
        item.titleAr.toLowerCase().includes(q) || 
        item.titleEn.toLowerCase().includes(q) ||
        item.descriptionAr.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [items, selectedCategory, searchQuery]);

  // Overall Statistics
  const totalDownloads = useMemo(() => {
    return items.reduce((acc, curr) => acc + (curr.downloadsCount || 0), 0);
  }, [items]);

  const activeCount = useMemo(() => {
    return items.filter((item) => item.isEnabled && item.downloadUrl).length;
  }, [items]);

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F6F8] pb-20 animate-fadeIn transition-colors duration-300">
      
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-24 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 max-w-[calc(100vw-1.5rem)] px-5 py-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/50 text-[#F5F6F8] font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Hero Header Banner */}
      <div className="relative pt-6 pb-6 px-4 sm:px-6 lg:px-8 bg-[#0A0A0D] border-b border-white/10">
        <div className="max-w-7xl mx-auto space-y-6">
          
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs text-[#8A8F99]">
            <button onClick={() => onNavigateTab && onNavigateTab('home')} className="hover:text-[#F5F6F8] transition cursor-pointer">
              الرئيسية
            </button>
            <ChevronLeft className="w-3.5 h-3.5" />
            <span className="text-[#D4D7DE] font-bold">مركز التحميل (GoldPulse Live Download Launcher)</span>
          </div>

          {/* Main Hero Grid: Right (Text + Badges) vs Left (Preview Cards Grid) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            
            {/* Right Side: Title, Description, Badges */}
            <div className="lg:col-span-7 space-y-3.5">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
                <span>{settings.taglineAr || 'GoldPulse Live Download Launcher'}</span>
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#F5F6F8] leading-snug">
                {settings.heroTitleAr || 'مركز تحميل تطبيقات وأدوات GoldPulse Live'}
              </h1>

              <p className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed font-medium max-w-2xl">
                {settings.heroDescriptionAr || 'حمّل جميع تطبيقات وأدوات GoldPulse Live الرسمية من مكان واحد، مع تحديثات مستمرة وروابط مباشرة وآمنة.'}
              </p>

              {/* Badges */}
              <div className="flex flex-wrap gap-2 pt-1">
                {(settings.badges || []).filter(b => b.isEnabled).map((badge) => (
                  <span 
                    key={badge.id}
                    className="px-3 py-1 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-sm text-[#D4D7DE] bg-[#111115] border-white/10"
                  >
                    {renderIcon(badge.iconName || 'CheckCircle2', 'w-3.5 h-3.5 shrink-0 text-[#D4D7DE]')}
                    <span>{badge.textAr}</span>
                  </span>
                ))}
              </div>
            </div>

            {/* Left Side: Compact Preview Cards Grid */}
            <div className="lg:col-span-5 grid grid-cols-2 gap-3">
              {(settings.previewCards || []).filter(card => card.isEnabled !== false).map((card) => (
                <div
                  key={card.id}
                  onClick={() => {
                    if (card.buttonLink && card.buttonLink.startsWith('#')) {
                      const catKey = card.id as DownloadCategory;
                      if (['desktop', 'mobile', 'extension', 'tool', 'resource', 'developer'].includes(catKey)) {
                        setSelectedCategory(catKey);
                      }
                      const targetId = card.buttonLink.replace('#', '');
                      document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth' });
                    } else if (card.buttonLink) {
                      window.open(card.buttonLink, '_blank');
                    }
                  }}
                  className="p-3.5 rounded-2xl border border-white/10 hover:border-[#C9A24B]/45 transition-all duration-300 hover:-translate-y-0.5 cursor-pointer group shadow-md bg-[#111115]"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition border text-[#F5F6F8] bg-[#17171D] border-white/15">
                      {renderIcon(card.icon, 'w-4.5 h-4.5')}
                    </div>
                    <div>
                      <h4 className="text-xs font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition">
                        {card.nameAr}
                      </h4>
                      <span className="text-[10px] text-[#8A8F99] block font-medium mt-0.5">{card.subtitleAr}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

          </div>

          {/* Statistics Bar Below Hero */}
          <div className="grid grid-cols-3 divide-x divide-x-reverse divide-white/10 bg-[#111115] border border-white/10 rounded-2xl p-3.5 shadow-lg">
            {(settings.stats || []).sort((a, b) => (a.order || 0) - (b.order || 0)).slice(0, 3).map((stat) => {
              let displayVal = stat.valueText;
              if (stat.useAutoValue) {
                if (stat.id === 'st_tools' || stat.labelAr.includes('أدوات')) {
                  displayVal = `${items.length || 15}+ أداة`;
                } else if (stat.id === 'st_downloads' || stat.labelAr.includes('تحميلات')) {
                  displayVal = totalDownloads > 0 ? `${totalDownloads.toLocaleString('en-US')}` : 'متاح على Google Play';
                }
              }

              return (
                <div key={stat.id} className="text-center px-2">
                  <span className="text-[11px] text-[#8A8F99] block font-bold">{stat.labelAr}</span>
                  {stat.statusState ? (
                    <span className="text-xs font-black flex items-center justify-center gap-1.5 mt-1 text-[#D4D7DE]">
                      <span className={`w-2 h-2 rounded-full ${
                        stat.statusState === 'online' ? 'bg-[#C9A24B]' : 'bg-[#8A8F99]'
                      }`} />
                      {displayVal}
                    </span>
                  ) : (
                    <span className="text-sm sm:text-base font-black font-mono mt-0.5 block text-[#F5F6F8]">
                      {displayVal}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
          {/* Search & Category Filter Bar */}
          <div className="pt-2 space-y-4">
            <div className="relative max-w-3xl">
              <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#8A8F99]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث عن تطبيق، إضافة متصفح، مؤشر MT5، أو ملف تعليمي..."
                className="w-full pr-12 pl-4 py-3.5 rounded-2xl bg-[#111115] border border-white/10 text-[#F5F6F8] placeholder-[#8A8F99] text-xs sm:text-sm focus:border-[#C9A24B] focus:outline-none shadow-lg transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-xs text-[#8A8F99] hover:text-[#F5F6F8] font-bold"
                >
                  مسح
                </button>
              )}
            </div>

            {/* Category Filter Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 custom-scrollbar text-xs">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer ${
                  selectedCategory === 'all'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                الكل ({items.length})
              </button>

              <button
                onClick={() => setSelectedCategory('desktop')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'desktop'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <Monitor className="w-3.5 h-3.5" />
                <span>سطح المكتب Desktop</span>
              </button>

              <button
                onClick={() => setSelectedCategory('mobile')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'mobile'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>تطبيقات الهاتف Mobile</span>
              </button>

              <button
                onClick={() => setSelectedCategory('extension')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'extension'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>إضافات المتصفح Extensions</span>
              </button>

              <button
                onClick={() => setSelectedCategory('tool')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'tool'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>أدوات ومؤشرات MT5</span>
              </button>

              <button
                onClick={() => setSelectedCategory('resource')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'resource'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>مصادر الأكاديمية PDF</span>
              </button>

              <button
                onClick={() => setSelectedCategory('developer')}
                className={`px-4 py-2 rounded-xl font-bold whitespace-nowrap transition cursor-pointer flex items-center gap-1.5 ${
                  selectedCategory === 'developer'
                    ? 'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                    : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/45'
                }`}
              >
                <Code className="w-3.5 h-3.5" />
                <span>واجهات المطورين API</span>
              </button>
            </div>
          </div>

        </div>
      </div>

      {/* Main Content Grid Sections */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 space-y-12">
        <InContentNativeAd
          slotKey="page:downloads:slot-1"
          placement="content-slot-1"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={8}
        />

        {filteredItems.length === 0 ? (
          <div className="p-12 text-center rounded-3xl bg-[#111115] border border-white/10 space-y-4 max-w-xl mx-auto">
            <Search className="w-10 h-10 text-[#8A8F99] mx-auto" />
            <h3 className="text-base font-bold text-[#F5F6F8]">لم يتم العثور على نتائج مطابقة</h3>
            <p className="text-xs text-[#8A8F99]">جرب كتابة كلمات بحث أخرى أو اختر فئة مختلفة من القائمة.</p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('all'); }}
              className="px-4 py-2 bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs rounded-xl cursor-pointer"
            >
              عرض جميع المنتجات
            </button>
          </div>
        ) : (
          <>
            {/* SECTION 1: GoldPulse Desktop */}
            {(selectedCategory === 'all' || selectedCategory === 'desktop') && (
              <section id="section-desktop" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <Monitor className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        1. GoldPulse Live Desktop (برامج سطح المكتب)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">تطبيقات الكمبيوتر لنظامي Windows و macOS</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#D4D7DE]">
                    {filteredItems.filter((i) => i.category === 'desktop').length} إصدارات
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredItems
                    .filter((i) => i.category === 'desktop')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="group relative p-6 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-xl hover:shadow-2xl transition-all duration-300 hover:-translate-y-1 cursor-pointer flex flex-col justify-between space-y-5"
                      >
                        {!item.isEnabled && (
                          <div className="absolute top-4 left-4 px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-[10px]">
                            Coming Soon | قريباً
                          </div>
                        )}

                        <div className="space-y-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-[#17171D] border border-white/15 flex items-center justify-center text-[#F5F6F8] group-hover:scale-110 transition shrink-0">
                              {renderIcon(item.icon, 'w-6 h-6')}
                            </div>
                            <div>
                              <div className="flex items-center gap-2">
                                <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition">
                                  {item.titleAr}
                                </h3>
                              </div>
                              <span className="text-[11px] font-mono text-[#8A8F99] block">{item.titleEn}</span>
                            </div>
                          </div>

                          <p className="text-xs text-[#D4D7DE] leading-relaxed line-clamp-2">
                            {item.descriptionAr}
                          </p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-white/10">
                          <div className="grid grid-cols-3 gap-2 text-[10px] text-[#8A8F99] font-mono text-center bg-[#050506] border border-white/10 p-2 rounded-xl">
                            <div>الإصدار: <span className="text-[#F5F6F8] font-bold">{item.version}</span></div>
                            <div>الحجم: <span className="text-[#F5F6F8] font-bold">{item.fileSize}</span></div>
                            <div>الحالة: <span className="text-[#F5F6F8] font-semibold gp-num">{(item.downloadsCount || 0) > 0 ? item.downloadsCount.toLocaleString('en-US') : (item.isEnabled && item.downloadUrl ? 'متاح' : 'قريباً')}</span></div>
                          </div>

                          <div className="flex items-center gap-2">
                            {item.isEnabled && item.downloadUrl ? (
                              <button
                                onClick={(e) => handleDownload(item, e)}
                                className="flex-1 py-2.5 px-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
                              >
                                <Download className="w-4 h-4" />
                                <span>تحميل مباشر ({item.fileSize})</span>
                              </button>
                            ) : (
                              <button
                                onClick={(e) => handleDownload(item, e)}
                                className="flex-1 py-2.5 px-4 rounded-2xl bg-[#141418] text-[#B0B5BF] border border-white/15 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                              >
                                <Clock className="w-4 h-4 text-[#8A8F99]" />
                                <span>قريباً</span>
                              </button>
                            )}

                            <button
                              onClick={(e) => { e.stopPropagation(); setSelectedModalItem(item); }}
                              className="p-2.5 rounded-2xl bg-[#17171D] hover:bg-[#1E1E26] border border-white/10 text-[#D4D7DE] text-xs font-bold transition cursor-pointer"
                              title="التفاصيل والتعليمات"
                            >
                              <Info className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* SECTION 2: GoldPulse Mobile Apps */}
            {(selectedCategory === 'all' || selectedCategory === 'mobile') && (
              <section id="section-mobile" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <Smartphone className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        2. GoldPulse Live Mobile (تطبيقات الهاتف الذكي)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">البادجات الرسمية المعتمدة لمتجري Google Play و App Store</p>
                    </div>
                  </div>
                  <span className="text-xs font-mono font-bold text-[#D4D7DE]">
                    {filteredItems.filter((i) => i.category === 'mobile').length} تطبيقات
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {filteredItems
                    .filter((i) => i.category === 'mobile')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="group relative p-6 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-xl hover:shadow-2xl transition-all duration-300 cursor-pointer flex flex-col justify-between space-y-5"
                      >
                        <div className="space-y-4">
                          <div className="flex items-center gap-3.5">
                            <div className="w-12 h-12 rounded-2xl bg-[#17171D] border border-white/15 flex items-center justify-center text-[#F5F6F8] shrink-0">
                              {renderIcon(item.icon, 'w-6 h-6')}
                            </div>
                            <div>
                              <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition">
                                {item.titleAr}
                              </h3>
                              <span className="text-[11px] font-mono text-[#8A8F99] block">{item.titleEn}</span>
                            </div>
                          </div>

                          <p className="text-xs text-[#D4D7DE] leading-relaxed">
                            {item.descriptionAr}
                          </p>
                        </div>

                        <div className="space-y-3 pt-3 border-t border-white/10">
                          {item.id === 'dl_android_app' ? (
                            <GooglePlayBadge
                              href={item.isEnabled && item.downloadUrl ? item.downloadUrl : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.isEnabled && item.downloadUrl) {
                                  downloadCenterService.incrementDownloadCount(item.id);
                                  aiVisibilityAnalytics.trackStoreClick('google_play', item.downloadUrl, 'download_center_hub');
                                } else {
                                  handleDownload(item, e);
                                }
                              }}
                              disabled={!item.isEnabled || !item.downloadUrl}
                              className="w-full justify-center py-2"
                            />
                          ) : (
                            <AppStoreBadge
                              href={item.isEnabled && item.downloadUrl ? item.downloadUrl : undefined}
                              onClick={(e) => {
                                e.stopPropagation();
                                if (item.isEnabled && item.downloadUrl) {
                                  downloadCenterService.incrementDownloadCount(item.id);
                                  aiVisibilityAnalytics.trackStoreClick('app_store', item.downloadUrl, 'download_center_hub');
                                } else {
                                  handleDownload(item, e);
                                }
                              }}
                              disabled={!item.isEnabled || !item.downloadUrl}
                              className="w-full justify-center py-2"
                            />
                          )}

                          <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
                            <span>الإصدار: <strong className="text-[#F5F6F8]">{item.version}</strong></span>
                            <span>{(item.downloadsCount || 0) > 0 ? <>التحميلات: <strong className="text-[#F5F6F8] gp-num">{item.downloadsCount.toLocaleString('en-US')}</strong></> : <>الحالة: <strong className="text-emerald-400">{item.isEnabled && item.downloadUrl ? (item.id === 'dl_ios_app' ? 'متاح على App Store' : 'متاح على Google Play') : 'قريباً'}</strong></>}</span>
                          </div>
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* SECTION 3: Browser Extensions */}
            {(selectedCategory === 'all' || selectedCategory === 'extension') && (
              <section id="section-extension" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        3. Browser Extensions (إضافات المتصفح)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">إضافات لمتابعة حركة أسعار الذهب الفورية مباشرة من متصفحك</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredItems
                    .filter((i) => i.category === 'extension')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="p-5 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-bold">
                              {item.badgeTextAr || 'Extension'}
                            </span>
                            {!item.isEnabled && (
                              <span className="px-2 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[10px] text-[#B0B5BF] font-bold">Coming Soon</span>
                            )}
                          </div>
                          <h3 className="font-extrabold text-sm text-[#F5F6F8]">{item.titleAr}</h3>
                          <p className="text-xs text-[#8A8F99] leading-relaxed line-clamp-2">{item.descriptionAr}</p>
                        </div>

                        <div className="pt-3 border-t border-white/10">
                          {item.isEnabled && item.downloadUrl ? (
                            <button
                              onClick={(e) => handleDownload(item, e)}
                              className="w-full py-2 px-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>تثبيت الإضافة (Install)</span>
                            </button>
                          ) : (
                            <button
                              disabled
                              className="w-full py-2 px-3 rounded-xl bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#8A8F99]" />
                              <span>سيتوفر قريباً</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* SECTION 4: Trading Tools */}
            {(selectedCategory === 'all' || selectedCategory === 'tool') && (
              <section id="section-tool" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <TrendingUp className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        4. Trading Tools & MT5 Indicators (أدوات ومؤشرات التداول)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">مؤشرات متقدمة لمنصة MetaTrader 5، إكسبيرتات آليه، وحاسبات إدارة مخاطر</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredItems
                    .filter((i) => i.category === 'tool')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="p-5 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-bold">
                              {item.badgeTextAr || 'Trading Tool'}
                            </span>
                            <span className="text-[10px] font-mono text-[#8A8F99]">{item.fileSize}</span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#17171D] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-bold shrink-0">
                              {renderIcon(item.icon, 'w-5 h-5')}
                            </div>
                            <h3 className="font-extrabold text-sm text-[#F5F6F8]">{item.titleAr}</h3>
                          </div>

                          <p className="text-xs text-[#8A8F99] leading-relaxed line-clamp-2">{item.descriptionAr}</p>
                        </div>

                        <div className="pt-3 border-t border-white/10">
                          {item.isEnabled && item.downloadUrl ? (
                            <button
                              onClick={(e) => handleDownload(item, e)}
                              className="w-full py-2 px-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تحميل الملف</span>
                            </button>
                          ) : (
                            <button
                              disabled
                              className="w-full py-2 px-3 rounded-xl bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#8A8F99]" />
                              <span>سيتوفر قريباً</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* SECTION 5: Academy Resources */}
            {(selectedCategory === 'all' || selectedCategory === 'resource') && (
              <section id="section-resource" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <BookOpen className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        5. Academy Resources (مصادر الأكاديمية والكتيبات التعليمية)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">كتب PDF، دفاتر Excel لمتابعة الصفقات، وقوائم مراجعة التداول</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredItems
                    .filter((i) => i.category === 'resource')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="p-5 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-bold">
                              {item.badgeTextAr || 'PDF Guide'}
                            </span>
                            <span className="text-[10px] font-mono text-[#8A8F99]">{item.fileSize}</span>
                          </div>

                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-[#17171D] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-bold shrink-0">
                              {renderIcon(item.icon, 'w-5 h-5')}
                            </div>
                            <h3 className="font-extrabold text-sm text-[#F5F6F8]">{item.titleAr}</h3>
                          </div>

                          <p className="text-xs text-[#8A8F99] leading-relaxed line-clamp-2">{item.descriptionAr}</p>
                        </div>

                        <div className="pt-3 border-t border-white/10">
                          {item.isEnabled && item.downloadUrl ? (
                            <button
                              onClick={(e) => handleDownload(item, e)}
                              className="w-full py-2 px-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>تحميل PDF / Excel</span>
                            </button>
                          ) : (
                            <button
                              disabled
                              className="w-full py-2 px-3 rounded-xl bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#8A8F99]" />
                              <span>سيتوفر قريباً</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}

            {/* SECTION 6: Developer API */}
            {(selectedCategory === 'all' || selectedCategory === 'developer') && (
              <section id="section-developer" className="space-y-4 scroll-mt-24">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[#111115] border border-white/15 text-[#F5F6F8] flex items-center justify-center font-black">
                      <Code className="w-4 h-4" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                        6. Developer API & SDK (واجهات المطورين)
                      </h2>
                      <p className="text-xs text-[#8A8F99]">توثيق REST & WebSocket API وحزم البرمجة Node.js و Python</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {filteredItems
                    .filter((i) => i.category === 'developer')
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => setSelectedModalItem(item)}
                        className="p-5 rounded-3xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/50 shadow-lg hover:shadow-xl transition-all cursor-pointer flex flex-col justify-between space-y-4"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-bold">
                              {item.badgeTextAr || 'Developer API'}
                            </span>
                          </div>

                          <h3 className="font-extrabold text-sm text-[#F5F6F8]">{item.titleAr}</h3>
                          <p className="text-xs text-[#8A8F99] leading-relaxed line-clamp-2">{item.descriptionAr}</p>
                        </div>

                        <div className="pt-3 border-t border-white/10">
                          {item.isEnabled && item.downloadUrl ? (
                            <button
                              onClick={(e) => handleDownload(item, e)}
                              className="w-full py-2 px-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs flex items-center justify-center gap-1.5 shadow cursor-pointer"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>فتح التوثيق</span>
                            </button>
                          ) : (
                            <button
                              disabled
                              className="w-full py-2 px-3 rounded-xl bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-1.5 cursor-not-allowed"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#8A8F99]" />
                              <span>سيتوفر قريباً</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                </div>
              </section>
            )}
          </>
        )}

        <InContentNativeAd
          slotKey="page:downloads:slot-2"
          placement="content-slot-2"
          variant="native-card"
          nativeVariant="native_banner"
          priority={6}
        />
      </div>

      {/* Product Detail Modal */}
      <DownloadProductDetailModal
        item={selectedModalItem}
        isOpen={!!selectedModalItem}
        onClose={() => setSelectedModalItem(null)}
        onDownloadClick={(item) => handleDownload(item)}
      />

    </div>
  );
};
