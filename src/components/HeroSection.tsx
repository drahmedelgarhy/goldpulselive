import React, { useState, useEffect } from 'react';
import {
  TrendingUp,
  LineChart,
  Cpu,
  Users,
  GraduationCap,
  Zap,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowUpRight,
  ArrowDownRight,
  Wifi,
  WifiOff,
  RefreshCw,
  Clock,
  Activity,
} from 'lucide-react';
import { useMarketData } from '../providers/MarketDataProvider';
import { HomepageSection } from '../services/adminService';
import { heroService } from '../services/heroService';
import { DynamicIcon } from './common/DynamicIcon';
import { Language } from '../types';
import { t } from '../services/i18n';

interface HeroSectionProps {
  language?: Language;
  onOpenAssetDetails?: (symbol: string) => void;
  onNavigateTab?: (tabId: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  sectionData?: HomepageSection;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  language = 'ar',
  onOpenAssetDetails,
  onNavigateTab,
  onOpenAuth,
  sectionData,
}) => {
  const { assets, isLive, isReconnecting, isLoading, lastUpdated, refreshData } = useMarketData();
  const goldAsset = assets['XAU/USD'] || { price: 2724.85, changePercent: 0.68, change: 18.5, high: 2735.0, low: 2712.1 };

  const isAr = language === 'ar';

  const formatPrice = (price?: number) => {
    if (price === undefined || price === null || isNaN(price)) return '2,724.85';
    return price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  const formatTime = (date?: Date) => {
    if (!date) return '';
    return date.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const [heroConfig, setHeroConfig] = useState(() => heroService.getConfig());

  useEffect(() => {
    const unsub = heroService.subscribe(() => {
      setHeroConfig(heroService.getConfig());
    });
    return unsub;
  }, []);

  const titleText = isAr
    ? sectionData?.titleAr || heroConfig.heroTitleAr || t('heroTitle', language)
    : sectionData?.titleEn || heroConfig.heroTitleEn || t('heroTitle', language);

  const subtitleText = isAr
    ? sectionData?.subtitleAr || heroConfig.heroSubtitleAr || t('heroSubtitle', language)
    : sectionData?.subtitleEn || heroConfig.heroSubtitleEn || t('heroSubtitle', language);

  const descriptionText = isAr
    ? sectionData?.descriptionAr || heroConfig.heroDescriptionAr || t('heroDescription', language)
    : sectionData?.descriptionEn || heroConfig.heroDescriptionEn || t('heroDescription', language);

  const primaryBtnText = isAr
    ? sectionData?.primaryButtonTextAr || heroConfig.primaryBtnTextAr || t('primaryBtn', language)
    : sectionData?.primaryButtonTextEn || heroConfig.primaryBtnTextEn || t('primaryBtn', language);

  const primaryBtnLink = sectionData?.primaryButtonLink || heroConfig.primaryBtnLink || '/signals';
  const primaryBtnTarget = sectionData?.primaryButtonTarget || heroConfig.primaryBtnTarget || '_self';
  const primaryBtnShow = sectionData?.primaryButtonShow !== undefined ? sectionData.primaryButtonShow : (heroConfig.primaryBtnShow !== false);

  const secondaryBtnText = isAr
    ? sectionData?.secondaryButtonTextAr || heroConfig.secondaryBtnTextAr || t('secondaryBtn', language)
    : sectionData?.secondaryButtonTextEn || heroConfig.secondaryBtnTextEn || t('secondaryBtn', language);

  const secondaryBtnLink = sectionData?.secondaryButtonLink || heroConfig.secondaryBtnLink || '/prices';
  const secondaryBtnTarget = sectionData?.secondaryButtonTarget || heroConfig.secondaryBtnTarget || '_self';
  const secondaryBtnShow = sectionData?.secondaryButtonShow !== undefined ? sectionData.secondaryButtonShow : (heroConfig.secondaryBtnShow !== false);

  const heroImage =
    sectionData?.imageUrl ||
    heroConfig.heroImage ||
    'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=1000&auto=format&fit=crop&q=80';

  const heroChecks = (heroConfig.heroChecklist && heroConfig.heroChecklist.length > 0)
    ? heroConfig.heroChecklist
    : [
        t('heroCheck1', language),
        t('heroCheck2', language),
        t('heroCheck3', language),
        t('heroCheck4', language),
        t('heroCheck5', language),
        t('heroCheck6', language),
      ];

  const visibleQuickServices = (heroConfig.quickServices || [])
    .filter((qs) => qs.isVisible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const visibleFeatureCards = (heroConfig.featureCards || [])
    .filter((fc) => fc.isVisible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const visibleStatsCards = (heroConfig.statsCards || [])
    .filter((st) => st.isVisible)
    .sort((a, b) => (a.order || 0) - (b.order || 0));

  const handleNav = (url?: string, target?: string) => {
    if (!url) return;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      window.open(url, target || '_blank');
    } else {
      const cleanRoute = url.replace(/^\//, '');
      onNavigateTab?.(cleanRoute || 'home');
    }
  };

  return (
    <section className="relative overflow-hidden pt-2 pb-4 transition-all">
      {/* 1. Main Hero Card Container - GoldPulse Live Identity */}
      <div className="relative rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 sm:p-8 lg:p-10 shadow-2xl overflow-hidden transition-colors">
        {/* Ambient Gold Glows & Radial Grid */}
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#C9A24B]/8 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#C9A24B]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(#27272F_1px,transparent_1px)] [background-size:24px_24px] opacity-20 pointer-events-none" />

        {/* Hero Grid - Re-ordered for Mobile First (Image -> Title -> Desc -> Features -> Buttons) */}
        <div className="relative z-10 flex flex-col lg:grid lg:grid-cols-12 gap-6 lg:gap-10 items-center">
          
          {/* Hero Premium Market Card - ORDER 1 ON MOBILE, RIGHT COLUMN ON DESKTOP */}
          <div className="order-1 lg:order-2 lg:col-span-5 relative flex items-center justify-center w-full">
            <div className="relative w-full max-w-md rounded-2xl overflow-hidden border border-[#C9A24B]/35 bg-[#0A0A0D]/95 backdrop-blur-xl shadow-[0_10px_30px_rgba(0,0,0,0.65)] group hover:border-[#C9A24B]/60 transition-all duration-500 flex flex-col">
              
              {/* Card Header: Asset Info & Connection Badge */}
              <div className="p-4 sm:p-5 pb-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#111115]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#17171D] border border-[#C9A24B]/40 flex items-center justify-center shadow-md shrink-0">
                    <TrendingUp className="w-5 h-5 text-[#F5F6F8]" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-black text-[#F5F6F8] tracking-wide font-mono">XAU / USD</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#17171D] text-[#D4D7DE] font-bold border border-[#C9A24B]/35">SPOT</span>
                    </div>
                    <span className="text-xs font-semibold text-[#8A8F99] block">
                      {isAr ? 'الذهب العالمي • Spot Gold' : 'Spot Gold • International Market'}
                    </span>
                  </div>
                </div>

                {/* Live Status Indicator */}
                <div className="flex items-center gap-2">
                  {isReconnecting ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/40 text-[#D4D7DE] text-[10px] font-bold shadow-sm">
                      <WifiOff className="w-3 h-3" />
                      <span>{isAr ? 'بانتظار البيانات المباشرة' : 'Waiting for Live Data'}</span>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#111115] border border-white/15 text-[#F5F6F8] text-[10px] font-bold shadow-sm">
                      <span className="w-2 h-2 rounded-full bg-[#C9A24B]" />
                      <Wifi className="w-3 h-3 text-[#D4D7DE]" />
                      <span>{isAr ? 'مباشر LIVE' : 'LIVE'}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Price Display & Metrics Bar */}
              <div className="px-4 sm:px-5 py-3.5 bg-[#111115]/90 border-b border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#8A8F99] mb-0.5 flex items-center gap-1">
                    <span>{isAr ? 'السعر اللحظي المباشر' : 'Live Spot Price'}</span>
                    {isLoading && <RefreshCw className="w-3 h-3 text-[#D4D7DE] animate-spin inline-block" />}
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl sm:text-3xl font-black font-mono text-[#F5F6F8] tracking-tight drop-shadow-sm">
                      ${formatPrice(goldAsset?.price)}
                    </span>
                    <span className="text-xs text-[#8A8F99] font-bold font-mono">USD/oz</span>
                  </div>
                </div>

                {/* Change Percentage Badge */}
                <div className="flex flex-col items-end">
                  <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black font-mono shadow-sm ${
                    (goldAsset?.changePercent ?? 0) >= 0
                      ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/40'
                      : 'bg-[#17171D] text-[#B0B5BF] border border-white/15'
                  }`}>
                    {(goldAsset?.changePercent ?? 0) >= 0 ? (
                      <ArrowUpRight className="w-3.5 h-3.5 stroke-[3]" />
                    ) : (
                      <ArrowDownRight className="w-3.5 h-3.5 stroke-[3]" />
                    )}
                    <span>
                      {(goldAsset?.changePercent ?? 0) >= 0 ? '+' : ''}
                      {(goldAsset?.changePercent ?? 0).toFixed(2)}%
                    </span>
                  </div>
                  <span className={`text-[11px] font-bold font-mono mt-1 ${
                    (goldAsset?.change ?? 0) >= 0 ? 'text-[#F5F6F8]' : 'text-[#8A8F99]'
                  }`}>
                    {(goldAsset?.change ?? 0) >= 0 ? '+' : ''}
                    ${(goldAsset?.change ?? 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Chart Artwork Image Area */}
              <div 
                onClick={() => onOpenAssetDetails?.('XAU/USD')}
                className="relative w-full h-44 sm:h-52 bg-[#050506] overflow-hidden group/img cursor-pointer"
                title={isAr ? 'عرض تفاصيل وسجل حركة الذهب' : 'View Gold details and history'}
              >
                <img
                  src={heroImage}
                  alt={titleText}
                  className="w-full h-full object-cover object-center group-hover/img:scale-105 transition-transform duration-700 opacity-90"
                />
                {/* Dark Gradients Overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#050506] via-transparent to-[#050506]/40 pointer-events-none" />

                {/* Floating Bottom Stamp */}
                <div className="absolute bottom-3 right-3 left-3 flex items-center justify-between text-[#F5F6F8] p-2.5 rounded-xl bg-[#0A0A0D]/90 backdrop-blur-md border border-white/15 shadow-lg">
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                    <span className="text-[10px] font-medium text-[#D4D7DE]">
                      {isAr ? 'آخر تحديث' : 'Last update'}: {formatTime(lastUpdated)}
                    </span>
                  </div>
                  <button
                    onClick={() => refreshData()}
                    disabled={isLoading}
                    className="p-1 rounded-md hover:bg-white/10 text-[#D4D7DE] hover:text-[#F5F6F8] transition cursor-pointer"
                    title={isAr ? 'تحديث الأسعار الآن' : 'Refresh prices'}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-[#F5F6F8]' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Reconnecting Banner Warning if offline */}
              {isReconnecting && (
                <div className="px-4 py-1.5 bg-[#111115] border-t border-[#C9A24B]/35 text-center">
                  <p className="text-[11px] font-bold text-[#D4D7DE] flex items-center justify-center gap-1.5">
                    <Activity className="w-3 h-3" />
                    <span>{isAr ? 'بانتظار البيانات المباشرة... يتم الاحتفاظ بأحدث سعر مسجل' : 'Waiting for Live Data... holding last known price'}</span>
                  </p>
                </div>
              )}

            </div>
          </div>

          {/* Main Text & Identity Column - ORDER 2 ON MOBILE, LEFT COLUMN ON DESKTOP */}
          <div className="order-2 lg:order-1 lg:col-span-7 space-y-4 w-full">
            {/* Top Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] shadow-sm backdrop-blur-md">
              <Activity className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span className="text-[11px] sm:text-xs font-black tracking-wide">
                {subtitleText}
              </span>
            </div>

            {/* Headline */}
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black leading-snug sm:leading-tight text-[#F5F6F8] tracking-tight">
              {titleText}
            </h1>

            {/* Description */}
            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed font-medium max-w-xl">
              {descriptionText}
            </p>

            {/* Checklist / Features */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs font-bold text-[#E5E7EC] pt-1">
              {heroChecks.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-1.5 p-2 rounded-xl bg-[#111115] border border-white/10"
                >
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE] shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>

            {/* CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-3">
              {primaryBtnShow && (
                <button
                  onClick={() => handleNav(primaryBtnLink, primaryBtnTarget)}
                  className="px-6 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs sm:text-sm shadow-lg transition cursor-pointer flex items-center gap-2 transform active:scale-95"
                >
                  <span>{primaryBtnText}</span>
                  {isAr ? (
                    <ChevronLeft className="w-4 h-4 stroke-[3]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 stroke-[3]" />
                  )}
                </button>
              )}

              {secondaryBtnShow && (
                <button
                  onClick={() => handleNav(secondaryBtnLink, secondaryBtnTarget)}
                  className="px-5 py-3 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-black text-xs sm:text-sm border border-white/15 hover:border-[#C9A24B]/45 transition cursor-pointer flex items-center gap-2 shadow-sm"
                >
                  <span>{secondaryBtnText}</span>
                </button>
              )}
            </div>

            {/* Quick Service Buttons inside Hero (مربعات الخدمات داخل الهيرو) */}
            {visibleQuickServices.length > 0 && (
              <div className="pt-3 border-t border-white/10">
                <span className="text-[11px] font-bold text-[#8A8F99] block mb-2">
                  {isAr ? 'الخدمات والأدوات السريعة:' : 'Quick Services & Tools:'}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {visibleQuickServices.map((qs) => (
                    <button
                      key={qs.id}
                      onClick={() => handleNav(qs.linkUrl, qs.target)}
                      className="flex items-center gap-2 p-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/45 transition-all text-right group cursor-pointer shadow-xs"
                    >
                      <div className="w-7 h-7 rounded-lg bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform">
                        <DynamicIcon name={qs.icon} className="w-3.5 h-3.5" />
                      </div>
                      <div className="overflow-hidden">
                        <span className="text-xs font-bold text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors block truncate">
                          {isAr ? qs.titleAr : (qs.titleEn || qs.titleAr)}
                        </span>
                        {qs.subtitleAr && (
                          <span className="text-[10px] text-[#8A8F99] block truncate font-medium">
                            {qs.subtitleAr}
                          </span>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. Premium Feature Cards Bar (الكروت الخمسة أسفل الهيرو) */}
      {visibleFeatureCards.length > 0 && (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          {visibleFeatureCards.map((feat) => (
            <div
              key={feat.id}
              onClick={() => handleNav(feat.linkUrl, feat.target)}
              className="bg-[#111115] p-4 rounded-xl border border-white/10 hover:border-[#C9A24B]/45 transition-all duration-300 shadow-sm hover:shadow-md space-y-2 group hover:-translate-y-0.5 cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-[#17171D] border border-white/10 text-[#D4D7DE] flex items-center justify-center group-hover:scale-105 transition-transform">
                <DynamicIcon name={feat.icon} className="w-4 h-4" />
              </div>
              <h3 className="text-xs sm:text-sm font-black text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors leading-snug">
                {isAr ? feat.titleAr : (feat.titleEn || feat.titleAr)}
              </h3>
              <p className="text-[11px] text-[#8A8F99] leading-relaxed font-medium line-clamp-2">
                {isAr ? feat.descriptionAr : (feat.descriptionEn || feat.descriptionAr)}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* 3. Platform Dynamic Statistics Cards (الإحصائيات أسفل الهيرو) */}
      {visibleStatsCards.length > 0 && (
        <div className="mt-4 bg-[#111115] rounded-xl p-5 border border-white/10 shadow-sm">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 text-center divide-y sm:divide-y-0 sm:divide-x sm:divide-x-reverse divide-white/10">
            {visibleStatsCards.map((stat) => (
              <div key={stat.id} className="space-y-1 pt-1 sm:pt-0">
                <div className="flex items-center justify-center gap-1.5">
                  {stat.icon && (
                    <DynamicIcon
                      name={stat.icon}
                      className="w-4 h-4 text-[#D4D7DE]"
                    />
                  )}
                  <span className="text-xl sm:text-2xl font-black font-mono text-[#F5F6F8] block">
                    {stat.value}
                  </span>
                </div>
                <span className="text-xs font-bold text-[#D4D7DE] block">
                  {isAr ? stat.titleAr : (stat.titleEn || stat.titleAr)}
                </span>
                {stat.subtitleAr && (
                  <span className="text-[10px] text-[#8A8F99] block font-medium">
                    {stat.subtitleAr}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};
