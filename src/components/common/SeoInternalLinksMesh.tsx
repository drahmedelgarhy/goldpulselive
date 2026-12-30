import React from 'react';
import {
  Coins,
  Bitcoin,
  Calculator,
  BookOpen,
  Scale,
  LineChart,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { ALL_COUNTRIES } from '../../data/countriesData';
import { useLanguage } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';

interface SeoInternalLinksMeshProps {
  /** Optional SPA navigation; links remain real <a href> for crawlers. */
  onNavigate?: (path: string) => void;
  className?: string;
}

const GOLD_HUB_COUNTRIES = [
  'egypt',
  'saudi-arabia',
  'uae',
  'kuwait',
  'qatar',
  'jordan',
  'iraq',
  'bahrain',
  'oman',
  'morocco',
  'algeria',
  'tunisia',
  'lebanon',
  'palestine',
  'germany',
  'europe',
  'usa',
  'uk',
  'turkey',
];

export const SeoInternalLinksMesh: React.FC<SeoInternalLinksMeshProps> = ({
  onNavigate,
  className = '',
}) => {
  const { t, language, dir } = useLanguage();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const go = (path: string) => (e: React.MouseEvent) => {
    if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  const countryName = (c: { nameAr: string; nameEn: string }) => (isAr ? c.nameAr : c.nameEn);
  const featuredCountries = GOLD_HUB_COUNTRIES.map((s) =>
    ALL_COUNTRIES.find((c) => c.slug === s)
  ).filter(Boolean) as typeof ALL_COUNTRIES;

  const linkCls =
    'group flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#111115] px-3 py-2 text-xs font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/45 hover:text-[#F5F6F8]';

  const Item: React.FC<{ path: string; children: React.ReactNode }> = ({ path, children }) => {
    const href = buildLocalizedPath(path, language);
    return (
      <a href={href} onClick={go(path)} className={linkCls}>
        <span className="truncate">{children}</span>
        <Chevron className="h-3.5 w-3.5 shrink-0 text-[#8A8F99] group-hover:text-[#F5F6F8]" />
      </a>
    );
  };

  const Heading: React.FC<{ icon: React.ReactNode; text: string }> = ({ icon, text }) => (
    <h4 className="mb-3 flex items-center gap-2 text-xs font-black uppercase tracking-wide text-[#C9A24B]">
      {icon}
      <span>{text}</span>
    </h4>
  );

  return (
    <nav
      aria-label={t('meshTitle')}
      dir={dir}
      className={`rounded-3xl border border-[#C9A24B]/35 bg-[#050506] p-5 sm:p-6 ${className}`}
    >
      <div className="mb-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-white/10 pb-3">
        <h3 className="text-base font-black text-[#F5F6F8]">{t('meshTitle')}</h3>
        <span className="text-[11px] text-[#8A8F99]">
          {isAr
            ? 'دليل التصفح المباشر لأسعار الذهب والفضة والحاسبات والتقارير'
            : 'Direct index of gold prices, silver benchmarks, calculators & editorial standards'}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {/* Hub 1: Arab & Global Gold Prices + Bullion */}
        <section>
          <Heading
            icon={<Coins className="h-4 w-4" />}
            text={isAr ? 'أسعار الذهب والسبائك بالدول' : 'Gold Prices & Bullion by Country'}
          />
          <div className="grid grid-cols-1 gap-2">
            <Item path="/">
              {isAr ? 'منصة أسعار الذهب — الرئيسية المباشرة' : 'GoldPulse Live — Live Home'}
            </Item>
            <Item path="/gold-prices">
              {isAr ? 'دليل أسعار الذهب اليوم (جميع الدول العربية والعالم)' : 'Live Gold Prices Hub (All Arab & Global Markets)'}
            </Item>
            <Item path="/gold-gram-price">
              {isAr ? 'سعر جرام الذهب اليوم (عيار 24 و21 و18)' : 'Live Gold Gram Price by Karat'}
            </Item>
            <Item path="/gold-pound-price">
              {isAr ? 'سعر الجنيه الذهب اليوم (8 جرام عيار 21)' : 'Gold Pound Price Today (8g 21K)'}
            </Item>
            <Item path="/gold-ounce-price">
              {isAr ? 'سعر أونصة الذهب اليوم عالميًا XAU/USD' : 'Global Gold Ounce Price (XAU/USD)'}
            </Item>
            <Item path="/gold-index">
              {isAr ? 'مؤشر الذهب العالمي ومصر' : 'Global & Egypt Gold Index'}
            </Item>
            <Item path="/bullion">
              {isAr ? 'أسعار سبائك الذهب والجنيهات' : 'Gold Bullion Bars & Sovereign Coins'}
            </Item>
            <Item path="/gold-prices/compare">
              {isAr ? 'مقارنة أسعار الذهب بين الدول' : 'Multi-Country Gold Comparison'}
            </Item>
            {featuredCountries.slice(0, 12).map((c) => (
              <Item key={c.slug} path={`/gold-prices/${c.slug}`}>
                {c.flag} {isAr ? `سعر الذهب في ${countryName(c)}` : `Gold in ${countryName(c)}`}
              </Item>
            ))}
          </div>
        </section>

        {/* Hub 2: Silver, FX Gold Pairs & Crypto */}
        <section>
          <Heading
            icon={<Bitcoin className="h-4 w-4" />}
            text={isAr ? 'الفضة والفوركس والعملات والكريبتو' : 'Silver, Forex, FX & Crypto'}
          />
          <div className="grid grid-cols-1 gap-2">
            <Item path="/forex">
              {isAr ? 'أسعار الفوركس المباشرة (أزواج العملات)' : 'Live Forex Currency Pairs'}
            </Item>
            <Item path="/forex/usd-egp">
              {isAr ? 'سعر الدولار مقابل الجنيه USD/EGP' : 'USD/EGP Live Forex Rate'}
            </Item>
            <Item path="/forex/eur-usd">
              {isAr ? 'سعر اليورو مقابل الدولار EUR/USD' : 'EUR/USD Live Forex Rate'}
            </Item>
            <Item path="/silver-prices">
              {isAr ? 'أسعار الفضة الفورية اليوم' : 'Live Silver Prices Hub'}
            </Item>
            <Item path="/silver-prices/egypt">
              {isAr ? '🇪🇬 سعر الفضة اليوم في مصر' : '🇪🇬 Silver Price in Egypt'}
            </Item>
            <Item path="/prices/usd-egp">
              {isAr ? 'سعر الدولار مقابل الجنيه المصري' : 'USD/EGP & Gold Pass-Through'}
            </Item>
            <Item path="/prices/usd-sar">
              {isAr ? 'سعر الدولار مقابل الريال السعودي' : 'USD/SAR Exchange & Bullion'}
            </Item>
            <Item path="/prices/usd-aed">
              {isAr ? 'سعر الدولار مقابل الدرهم الإماراتي' : 'USD/AED Exchange & Bullion'}
            </Item>
            <Item path="/prices">
              {isAr ? 'الأسواق والعملات العالمية' : 'Global Markets & Currencies'}
            </Item>
            <Item path="/stocks">
              {isAr ? 'أسهم وصناديق الذهب العالمية' : 'Gold Stocks & Market Indices'}
            </Item>
            <Item path="/cryptocurrencies">
              {isAr ? 'أسعار العملات الرقمية مباشر' : 'Live Cryptocurrency Market'}
            </Item>
            <Item path="/cryptocurrencies/bitcoin">Bitcoin (BTC)</Item>
            <Item path="/cryptocurrencies/ethereum">Ethereum (ETH)</Item>
            <Item path="/gold-prices/history">
              {isAr ? 'الأرشيف التاريخي لأسعار الذهب' : 'Historical Gold Price Archive'}
            </Item>
          </div>
        </section>

        {/* Hub 3: Financial Calculators & Analysis Tools */}
        <section>
          <Heading
            icon={<Calculator className="h-4 w-4" />}
            text={isAr ? 'الحاسبات وأدوات التحليل' : 'Calculators & Analysis Tools'}
          />
          <div className="grid grid-cols-1 gap-2">
            <Item path="/tools">
              {isAr ? 'مركز أدوات وحاسبات الذهب (15 أداة)' : 'All Financial Calculators (15 Tools)'}
            </Item>
            <Item path="/tools/gold-making-fee">
              {isAr ? 'حاسبة سعر الذهب والمصنعية والدمغة' : 'Gold Price & Making-Fee Calculator'}
            </Item>
            <Item path="/tools/gold-zakat">
              {isAr ? 'حاسبة زكاة الذهب ونصاب 85 جرام' : 'Gold Zakat Calculator (85g Nisab)'}
            </Item>
            <Item path="/tools/bullion-cost">
              {isAr ? 'حاسبة شراء سبائك الذهب وعائد التوفير' : 'Bullion Bar Cost & Spread Calculator'}
            </Item>
            <Item path="/tools/karat-comparison">
              {isAr ? 'محول ومقارنة عيارات الذهب (24/21/18)' : 'Gold Karat Purity Converter (24/21/18K)'}
            </Item>
            <Item path="/tools/currency-converter">
              {isAr ? 'محول العملات وأونصة الذهب' : 'Currency & Gold Ounce Converter'}
            </Item>
            <Item path="/gold-prices/egypt/21k">
              {isAr ? '🇪🇬 سعر جرام الذهب عيار 21 اليوم في مصر' : '🇪🇬 Egypt 21K Gold Price Today'}
            </Item>
            <Item path="/gold-prices/egypt/24k">
              {isAr ? '🇪🇬 سعر جرام الذهب عيار 24 والسبائك في مصر' : '🇪🇬 Egypt 24K Gold & Bullion Price'}
            </Item>
            <Item path="/gold-prices/egypt/18k">
              {isAr ? '🇪🇬 سعر جرام الذهب عيار 18 اليوم في مصر' : '🇪🇬 Egypt 18K Gold Price Today'}
            </Item>
            <Item path="/technical-analysis">
              {isAr ? 'التحليل الفني المباشر للذهب XAU/USD' : 'Live Technical Analysis Center'}
            </Item>
            <Item path="/calendar">
              {isAr ? 'التقويم الاقتصادي للذهب والفيدرالي' : 'Gold Economic Calendar'}
            </Item>
          </div>
        </section>

        {/* Hub 4: News, Academy & Editorial Standards */}
        <section>
          <Heading
            icon={<BookOpen className="h-4 w-4" />}
            text={isAr ? 'الأخبار والموسوعة والمنهجية' : 'News, Encyclopedia & Governance'}
          />
          <div className="grid grid-cols-1 gap-2">
            <Item path="/articles">{isAr ? 'مكتبة المقالات المالية الشاملة (34 مقالاً)' : 'Financial Articles Hub (34 Guides)'}</Item>
            <Item path="/gold-karats-guide">{isAr ? 'دليل عيارات الذهب والدمغة الشامل' : 'Complete Gold Karats & Hallmarks Guide'}</Item>
            <Item path="/how-gold-price-is-calculated">{isAr ? 'طريقة ومعادلة حساب سعر الذهب' : 'How Gold Price Is Calculated (Formula)'}</Item>
            <Item path="/raw-gold-vs-jewelry">{isAr ? 'الفرق بين الذهب الخام والمشغولات' : 'Raw Gold Bullion vs Jewelry Guide'}</Item>
            <Item path="/news">{isAr ? 'أخبار وتحليلات سوق الذهب' : 'Gold Market News & Reports'}</Item>
            <Item path="/library">{isAr ? 'موسوعة نبض الذهب المعرفية' : 'GoldPulse Live Knowledge Encyclopedia'}</Item>
            <Item path="/methodology">{isAr ? 'منهجية احتساب أسعار الذهب ومصادرها' : 'Gold Pricing Methodology & Sources'}</Item>
            <Item path="/editorial-policy">
              <Scale className="me-1 inline h-3.5 w-3.5" />
              {isAr ? 'السياسة التحريرية ومعايير المراجعة' : 'Editorial Policy & YMYL Governance'}
            </Item>
            <Item path="/about">{isAr ? 'عن نبض الذهب مباشر' : 'About GoldPulse Live'}</Item>
            <Item path="/faq">{isAr ? 'الأسئلة الشائعة' : 'Frequently Asked Questions'}</Item>
            <Item path="/privacy">{isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}</Item>
            <Item path="/cookies">{isAr ? 'سياسة ملفات الارتباط' : 'Cookie Policy'}</Item>
            <Item path="/disclaimer">{isAr ? 'إخلاء المسؤولية المالي' : 'Financial Disclaimer'}</Item>
          </div>
        </section>
      </div>
    </nav>
  );
};

export default SeoInternalLinksMesh;
