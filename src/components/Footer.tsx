import React from 'react';
import { GoldPriceLogo } from './brand/GoldPriceLogo';
import { useAppConfig } from '../providers/AppConfigProvider';
import { buildLocalizedPath } from '../utils/localeUrl';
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
      community: 'community',
      tools: 'tools',
      news: 'news',
      library: 'library',
      'al-sagha': 'al-sagha',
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
            ? 'text-[#525049] hover:text-[#8E6212]'
            : 'text-[#C4B89E] hover:text-[#F2CA52]'
        }`}
      >
        {isAr ? labelAr : labelEn}
      </a>
    </li>
  );

  return (
    <footer className="mt-16 px-3 sm:px-6 lg:px-8 pb-28 lg:pb-10">
      <div className="max-w-7xl mx-auto gpl-crystal-slab p-6 sm:p-10">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          {/* Column 1: 3D Gold Brand */}
          <div className="space-y-4">
            <GoldPriceLogo showPulse language={language} />
            <p className={`text-xs sm:text-[13px] leading-relaxed ${isLight ? 'text-[#525049]' : 'text-[#BFB49B]'}`}>
              {isAr
                ? 'نبض الذهب مباشر (goldpulselive.com) — منصة متكاملة لمتابعة سعر الذهب لحظة بلحظة في مصر والسعودية والإمارات والعالم، والفضة والبيتكوين والفوركس، مع المحفظة الذهبية الحية والفجوة السعرية والتحليل الفني والمجتمع.'
                : 'GoldPulse Live (goldpulselive.com) — Real-time gold prices in Egypt, Saudi Arabia, UAE & worldwide, plus Silver, Bitcoin, Forex, live Gold Portfolio, Egypt Fair Price Gap, technical analysis, and community.'}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold text-[#7D580E]">
                <Globe className="w-3.5 h-3.5 text-[#B58724]" />
                goldpulselive.com
              </span>
              <span className="gpl-crystal-pill inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold text-[#7D580E]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#B58724]" />
                {isAr ? 'بيانات حية موثوقة' : 'Live Verified Data'}
              </span>
            </div>
          </div>

          {/* Column 2: Live Gold Markets */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Coins className="w-4 h-4 text-[#B58724]" />
              <span>{isAr ? 'أسعار الذهب المباشرة' : 'Live Gold Markets'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {renderLink('/gold-prices/egypt', '🇪🇬 أسعار الذهب اليوم في مصر', '🇪🇬 Gold Prices in Egypt')}
              {renderLink('/gold-prices/saudi-arabia', '🇸🇦 أسعار الذهب اليوم في السعودية', '🇸🇦 Gold Prices in Saudi Arabia')}
              {renderLink('/gold-prices/uae', '🇦🇪 أسعار الذهب اليوم في الإمارات', '🇦🇪 Gold Prices in UAE')}
              {renderLink('/prices', 'أسعار الذهب عالمياً والفضة', 'Global Gold & Silver Hub')}
              {renderLink('/bullion', 'أسعار السبائك الذهبية', 'Gold Bullion & Bars')}
              {renderLink('/gold-prices/compare', 'مقارنة أسعار الذهب بين الدول', 'Multi-Country Comparison')}
              {renderLink('/gold-prices/history', 'أرشيف وتاريخ أسعار الذهب', 'Historical Gold Archive')}
            </ul>
          </div>

          {/* Column 3: Markets, Portfolio & Community */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Bitcoin className="w-4 h-4 text-[#B58724]" />
              <span>{isAr ? 'البيتكوين والمحفظة والمجتمع' : 'Bitcoin, Portfolio & Community'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {renderLink('/crypto', 'أسعار وتحرك البيتكوين والكريبتو', 'Live Bitcoin & Crypto Prices')}
              {renderLink('/forex', 'أسعار الفوركس والدولار المباشرة', 'Live Forex & USD Rates')}
              {renderLink('/portfolio', 'محفظة الذهب الحية (متابعة مقتنياتك)', 'Live Gold Portfolio')}
              {renderLink('/technical-analysis', 'التحليل الفني المباشر للذهب', 'Live Technical Analysis')}
              {renderLink('/community', 'مجتمع نبض الذهب مباشر', 'GoldPulse Live Community')}
              {renderLink('/tools', 'حاسبات الذهب والمصنعية والزكاة', 'Gold & Zakat Calculators')}
              {renderLink('/al-sagha', 'سوق الصاغة والمتاجر المعتمدة', 'Al-Sagha Gold Stores')}
            </ul>
          </div>

          {/* Column 4: Legal Pages & Account Deletion */}
          <div className="space-y-3.5">
            <h3 className="flex items-center gap-2 text-sm font-extrabold">
              <Activity className="w-4 h-4 text-[#B58724]" />
              <span>{isAr ? 'الصفحات القانونية وحذف الحساب' : 'Legal & Account Privacy'}</span>
            </h3>
            <ul className="space-y-2.5 list-none p-0 m-0">
              {renderLink('/about', 'من نحن — عن نبض الذهب مباشر', 'About GoldPulse Live')}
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
                      isLight ? 'text-[#525049] hover:text-[#8E6212]' : 'text-[#C4B89E] hover:text-[#F2CA52]'
                    }`}
                  >
                    {isAr ? 'خريطة الموقع الكاملة' : 'Full Sitemap'}
                  </button>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-black/8 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-[11.5px] text-[#66635C]">
          <p className="text-center sm:text-start leading-relaxed max-w-2xl m-0">
            {isAr
              ? 'إفصاح مالي: الأسعار المعروضة مرجعية ومحدّثة لحظياً بناءً على البورصة العالمية وسعر الصرف ولا تشمل المصنعية أو الدمغة ما لم يُذكر ذلك، والمحتوى للأغراض المعلوماتية والتحليلية فقط.'
              : 'Financial Disclosure: Reference rates reflect live global spot markets and FX parity excluding workmanship/VAT unless stated. Strictly informational.'}
          </p>
          <div className="font-extrabold whitespace-nowrap text-[#18181B] dark:text-[#FAF6EC]">
            © {new Date().getFullYear()} {isAr ? 'نبض الذهب مباشر — goldpulselive.com' : 'GoldPulse Live — goldpulselive.com'}
          </div>
        </div>
      </div>
    </footer>
  );
});

Footer.displayName = 'Footer';
export default Footer;
