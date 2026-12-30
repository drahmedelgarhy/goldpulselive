import React from 'react';
import { Capacitor } from '@capacitor/core';
import { GoldPriceLogo } from './brand/GoldPriceLogo';
import { useAppConfig } from '../providers/AppConfigProvider';
import { buildLocalizedPath } from '../utils/localeUrl';
import { APP_CONFIG } from '../config/appConfig';
import { AppStoreBadge, GooglePlayBadge } from './common/StoreBadges';
import { aiVisibilityAnalytics } from '../services/aiVisibilityAnalyticsService';
import { ShieldCheck, Globe, Bitcoin, Activity, Coins } from 'lucide-react';

interface FooterProps {
  onTabChange: (tabId: string) => void;
  onOpenSitemap?: () => void;
}

export const Footer: React.FC<FooterProps> = React.memo(({ onTabChange, onOpenSitemap }) => {
  const { language, resolvedTheme } = useAppConfig();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const navigatePath = (rawPath: string) => {
    const clean = rawPath.replace(/^\/+/, '');
    if (clean.startsWith('gold-prices/')) {
      const slug = clean.replace('gold-prices/', '');
      if (slug === 'compare') {
        onTabChange('compare-gold');
        return;
      }
      if (slug === 'history') {
        onTabChange('gold-history');
        return;
      }
      window.history.pushState(null, '', buildLocalizedPath(rawPath, language));
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const map: Record<string, string> = {
      '': 'home',
      prices: 'prices',
      bullion: 'bullion',
      'silver-prices': 'silver',
      'technical-analysis': 'technical',
      crypto: 'crypto-hub',
      tools: 'tools',
      news: 'news',
      library: 'library',
      forex: 'forex',
      portfolio: 'portfolio',
      about: 'legal-about',
      methodology: 'legal-methodology',
      'editorial-policy': 'legal-editorial-policy',
      privacy: 'legal-privacy',
      terms: 'legal-terms',
      cookies: 'legal-cookies',
      disclaimer: 'legal-disclaimer',
      'risk-disclosure': 'legal-risk-disclosure',
      'refund-policy': 'legal-refund-policy',
      'delete-account': 'legal-delete-account',
      contact: 'legal-contact',
      faq: 'legal-faq',
    };
    if (map[clean]) {
      onTabChange(map[clean]);
    } else {
      window.history.pushState(null, '', buildLocalizedPath(rawPath, language));
      window.dispatchEvent(new PopStateEvent('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const renderLink = (path: string, labelAr: string, labelEn: string) => (
    <li key={path}>
      <a
        href={buildLocalizedPath(path, language)}
        onClick={(e) => {
          e.preventDefault();
          navigatePath(path);
        }}
        className={`text-xs sm:text-[13px] font-semibold transition-colors no-underline ${
          isLight
            ? 'text-[#434651] hover:text-[#131722]'
            : 'text-[#94A3B8] hover:text-[#F8FAFC]'
        }`}
      >
        {isAr ? labelAr : labelEn}
      </a>
    </li>
  );

  return (
    <footer
      className={`mt-12 border-t pb-24 lg:pb-10 transition-colors ${
        isLight
          ? 'bg-white border-[#E0E3EB] text-[#131722]'
          : 'bg-[#131722] border-[#2A2E39] text-[#F1F4F9]'
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 py-8 sm:py-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Column 1: Brand */}
          <div className="space-y-3.5">
            <GoldPriceLogo showPulse language={language} />
            <p className={`text-xs sm:text-[13px] leading-relaxed ${isLight ? 'text-[#434651]' : 'text-[#9CA3B2]'}`}>
              {isAr
                ? 'نبض الذهب مباشر (goldpulselive.com) — منصة احترافية لمتابعة سعر الذهب لحظة بلحظة في مصر والسعودية والإمارات والعالم، والفضة والبيتكوين والفوركس، مع المحفظة الذهبية الحية والفجوة السعرية والتحليل الفني.'
                : 'GoldPulse Live (goldpulselive.com) — Institutional real-time gold prices in Egypt, Saudi Arabia, UAE & worldwide, plus Silver, Bitcoin, Forex, live Gold Portfolio, Egypt Fair Price Gap, and technical analysis.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="tv-cell inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-[#334155] dark:text-[#CBD5E1]">
                <Globe className="w-3.5 h-3.5" />
                goldpulselive.com
              </span>
              <span className="tv-cell inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold text-[#089981] dark:text-[#26A69A]">
                <ShieldCheck className="w-3.5 h-3.5" />
                {isAr ? 'بيانات حية موثوقة' : 'Live Verified Data'}
              </span>
            </div>
            {!Capacitor.isNativePlatform() && (
              <div className="pt-2 space-y-2">
                <div className="text-[11.5px] font-extrabold text-[#131722] dark:text-[#F8FAFC]">
                  {isAr ? 'حمّل التطبيق الرسمي للهواتف:' : 'Download Official Mobile Apps:'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <AppStoreBadge
                    href={APP_CONFIG.APPLE_APP_STORE_URL}
                    onClick={() =>
                      aiVisibilityAnalytics.trackStoreClick('app_store', APP_CONFIG.APPLE_APP_STORE_URL, 'footer_badge')
                    }
                    className="!px-3 !py-1.5 !rounded-lg"
                  />
                  <GooglePlayBadge
                    href={APP_CONFIG.GOOGLE_PLAY_URL}
                    onClick={() =>
                      aiVisibilityAnalytics.trackStoreClick('google_play', APP_CONFIG.GOOGLE_PLAY_URL, 'footer_badge')
                    }
                    className="!px-3 !py-1.5 !rounded-lg"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Column 2: Live Gold Markets */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Coins className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
              <span>{isAr ? 'أسعار الذهب المباشرة' : 'Live Gold Markets'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {renderLink('/gold-prices/egypt', '🇪🇬 أسعار الذهب اليوم في مصر (الصاغة والرسمي)', '🇪🇬 Gold Prices in Egypt (Sagha & Official)')}
              {renderLink('/gold-prices/egypt/21k', '🇪🇬 سعر الذهب عيار 21 اليوم في مصر', '🇪🇬 Egypt 21K Gold Price Today')}
              {renderLink('/gold-prices/saudi-arabia', '🇸🇦 أسعار الذهب اليوم في السعودية', '🇸🇦 Gold Prices in Saudi Arabia')}
              {renderLink('/gold-prices/uae', '🇦🇪 أسعار الذهب اليوم في الإمارات', '🇦🇪 Gold Prices in UAE')}
              {renderLink('/prices', 'أسعار الذهب عالمياً والفضة', 'Global Gold & Silver Hub')}
              {renderLink('/bullion', 'أسعار السبائك الذهبية (1 جم – 1 كجم)', 'Gold Bullion & Bars (1g – 1kg)')}
              {renderLink('/gold-prices/compare', 'مقارنة أسعار الذهب بين الدول', 'Multi-Country Comparison')}
              {renderLink('/gold-prices/history', 'أرشيف وتاريخ أسعار الذهب', 'Historical Gold Archive')}
            </ul>
          </div>

          {/* Column 3: Markets & Portfolio */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Bitcoin className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
              <span>{isAr ? 'البيتكوين والأدوات والأخبار' : 'Markets, Tools & News'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {!Capacitor.isNativePlatform() &&
                renderLink('/app', '📱 تحميل تطبيق الآيفون والأندرويد', '📱 Download iOS & Android App')}
              {renderLink('/crypto', 'أسعار وتحرك البيتكوين والكريبتو', 'Live Bitcoin & Crypto Prices')}
              {renderLink('/forex', 'أسعار الفوركس والدولار المباشرة', 'Live Forex & USD Rates')}
              {renderLink('/portfolio', 'محفظة الذهب الحية (متابعة مقتنياتك)', 'Live Gold Portfolio')}
              {renderLink('/technical-analysis', 'التحليل الفني المباشر للذهب', 'Live Technical Analysis')}
              {renderLink('/tools', 'حاسبات الذهب والمصنعية والزكاة', 'Gold & Zakat Calculators')}
              {renderLink('/news', 'أخبار وتقارير سوق الذهب اليوم', 'Gold Market News & Reports')}
              {renderLink('/articles', 'مكتبة المقالات والأدلة المالية', 'Financial Knowledge Guides')}
            </ul>
          </div>

          {/* Column 4: Legal Pages & Account Deletion */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Activity className="w-4 h-4 text-[#64748B] dark:text-[#94A3B8]" />
              <span>{isAr ? 'المنهجية والسياسات وحذف الحساب' : 'Methodology, Legal & Privacy'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {renderLink('/about', 'من نحن — عن نبض الذهب مباشر', 'About GoldPulse Live')}
              {renderLink('/methodology', 'منهجية التسعير ودولار الصاغة ومصادر البيانات', 'Pricing Methodology & Sagha Dollar')}
              {renderLink('/editorial-policy', 'الميثاق التحريري ومعايير النشر المالي', 'Editorial Policy & Standards')}
              {renderLink('/privacy', 'سياسة الخصوصية', 'Privacy Policy')}
              {renderLink('/terms', 'الشروط والأحكام', 'Terms of Service')}
              {renderLink('/cookies', 'سياسة ملفات الارتباط (الكوكيز)', 'Cookie Policy')}
              {renderLink('/disclaimer', 'إخلاء المسؤولية المالي', 'Financial Disclaimer')}
              {renderLink('/risk-disclosure', 'الإفصاح عن المخاطر', 'Risk Disclosure')}
              {renderLink('/refund-policy', 'سياسة الاسترجاع', 'Refund Policy')}
              {renderLink('/delete-account', 'حذف الحساب والبيانات نهائياً', 'Delete Account & Data')}
              {renderLink('/contact', 'اتصل بنا', 'Contact Us')}
              {renderLink('/faq', 'الأسئلة الشائعة', 'FAQ')}
              {onOpenSitemap && (
                <li>
                  <button
                    type="button"
                    onClick={onOpenSitemap}
                    className={`text-xs sm:text-[13px] font-semibold cursor-pointer bg-transparent border-0 p-0 ${
                      isLight ? 'text-[#434651] hover:text-[#131722]' : 'text-[#94A3B8] hover:text-[#F8FAFC]'
                    }`}
                  >
                    {isAr ? 'خريطة الموقع الكاملة' : 'Full Sitemap'}
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-[#E0E3EB] dark:border-[#2A2E39] flex flex-col sm:flex-row items-center justify-between gap-4 text-[11.5px] text-[#787B86]">
          <p className="text-center sm:text-start leading-relaxed max-w-2xl m-0">
            {isAr
              ? 'إفصاح مالي: الأسعار المعروضة مرجعية ومحدّثة لحظياً بناءً على البورصة العالمية وسعر الصرف ولا تشمل المصنعية أو الدمغة ما لم يُذكر ذلك، والمحتوى للأغراض المعلوماتية والتحليلية فقط.'
              : 'Financial Disclosure: Reference rates reflect live global spot markets and FX parity excluding workmanship/VAT unless stated. Strictly informational.'}
          </p>
          <div className="font-extrabold whitespace-nowrap text-[#131722] dark:text-[#F1F4F9]">
            © {new Date().getFullYear()} {isAr ? 'نبض الذهب مباشر — goldpulselive.com' : 'GoldPulse Live — goldpulselive.com'}
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';
export default Footer;
