import React, { useState, useEffect, Suspense, lazy } from 'react';
import { 
  Calculator, 
  Coins, 
  TrendingUp, 
  Percent, 
  ShieldCheck, 
  ArrowRightLeft, 
  Flame, 
  Scale, 
  Award,
  Layers,
  Activity,
  Search,
  CheckCircle2,
  Share2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Clock,
  BookOpen,
  HelpCircle,
  AlertCircle,
  Copy,
  PieChart,
  Globe
} from 'lucide-react';
import { TOOLS_REGISTRY, TOOL_CATEGORIES, ToolItem, ToolCategory } from '../../data/toolsRegistry';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { ga4Service } from '../../services/ga4Service';
import { UniversalCurrencyConverter } from './UniversalCurrencyConverter';
import { InContentNativeAd } from '../ads/InContentNativeAd';

// Lazy-loaded sub-calculators
const GoldPriceCalculator = lazy(() => import('./calculators/GoldPriceCalculator'));
const GoldMakingFeeCalculator = lazy(() => import('./calculators/GoldMakingFeeCalculator'));
const GoldSellingCalculator = lazy(() => import('./calculators/GoldSellingCalculator'));
const BullionCostCalculator = lazy(() => import('./calculators/BullionCostCalculator'));
const GoldZakatCalculator = lazy(() => import('./calculators/GoldZakatCalculator'));
const TradingCalculators = lazy(() => import('./calculators/TradingCalculators'));
const AdvancedGoldAnalyticsCalculators = lazy(() => import('./calculators/AdvancedGoldAnalyticsCalculators'));

interface GoldPulseToolsPageProps {
  initialToolSlug?: string;
  onNavigateTab?: (tabId: string, slug?: string) => void;
}

const resolveCanonicalToolSlug = (raw?: string): string | undefined => {
  if (!raw) return undefined;
  const clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!clean) return undefined;
  const aliases: Record<string, string> = {
    'gold-calculator': 'gold-price-calculator',
    'gold-price': 'gold-price-calculator',
    'making-fee': 'gold-making-fee',
    'buy-sell-gold': 'gold-selling',
    'zakat-calculator': 'gold-zakat',
    'zakat': 'gold-zakat',
    'lot-size-calculator': 'lot-size',
    'pnl-calculator': 'profit-loss',
    'profit-calculator': 'profit-loss',
    'universal-currency-converter': 'currency-converter',
    'gold-converter': 'currency-converter',
    'capital-drawdown': 'capital-risk',
    'pip-calculator': 'pip-value',
  };
  return aliases[clean] || clean;
};

export const GoldPulseToolsPage: React.FC<GoldPulseToolsPageProps> = ({
  initialToolSlug,
  onNavigateTab
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const { 
    egyptGoldPrices, 
    getAsset, 
    getExchangeRate, 
    lastUpdated 
  } = useMarketData();

  const resolvedInitialSlug = resolveCanonicalToolSlug(initialToolSlug);
  const activeRouteTool = resolvedInitialSlug
    ? TOOLS_REGISTRY.find((item) => item.slug === resolvedInitialSlug)
    : undefined;

  // Accordion open states (map tool slug -> boolean)
  const [expandedTools, setExpandedTools] = useState<Record<string, boolean>>(() => {
    const initialSlug = activeRouteTool?.slug || 'gold-making-fee';
    return { [initialSlug]: true };
  });

  const [searchFilter, setSearchFilter] = useState('');
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<ToolCategory | 'all'>('all');

  useEffect(() => {
    if (activeRouteTool) {
      setExpandedTools((prev) => ({ ...prev, [activeRouteTool.slug]: true }));
      ga4Service.trackCalculatorUsed(activeRouteTool.slug);
    }
  }, [activeRouteTool]);

  useEffect(() => {
    const baseUrl = (APP_CONFIG.PRODUCTION_BASE_URL || 'https://goldpulselive.com').replace(/\/$/, '');
    const isInvalidSlug = Boolean(resolvedInitialSlug && !activeRouteTool);
    const basePath = activeRouteTool ? `/tools/${activeRouteTool.slug}` : '/tools';
    const canonicalPath = buildLocalizedPath(basePath, language);
    const canonicalUrl = `${baseUrl}${canonicalPath}`;

    const title = activeRouteTool
      ? isAr
        ? `${activeRouteTool.titleAr} | أدوات وحاسبات GoldPulse Live`
        : `${activeRouteTool.titleEn || activeRouteTool.titleAr} | نبض الذهب مباشر Financial Calculators`
      : isAr
        ? 'الحاسبات والأدوات المالية الذكية | حاسبة الذهب والمصنعية والزكاة وحجم اللوت — نبض الذهب مباشر'
        : 'Smart Financial & Gold Calculators | Making Fee, Zakat, Lot Size & FX — نبض الذهب مباشر';

    const description = activeRouteTool
      ? isAr
        ? activeRouteTool.descriptionAr
        : `${activeRouteTool.titleEn || activeRouteTool.titleAr} — Free interactive live-price precious metals and risk calculator on GoldPulse Live.`
      : isAr
        ? 'حاسبات تفاعلية مجانية لحساب مصنعية وضريبة الذهب، سعر بيع الذهب، زكاة الذهب، تكلفة السبائك، حجم العقد Lot Size، ونسبة الذهب إلى الفضة بأسعار حية.'
        : 'Interactive free calculators for gold making fees, selling value, zakat, bullion costs, position lot sizing, and gold-to-silver ratio using live market prices.';

    const webAppSchema = {
      '@type': 'WebApplication',
      name: activeRouteTool
        ? isAr
          ? activeRouteTool.titleAr
          : activeRouteTool.titleEn || activeRouteTool.titleAr
        : title,
      description,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'All',
      url: canonicalUrl,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: isAr ? 'الرئيسية' : 'Home',
          item: `${baseUrl}${buildLocalizedPath('/', language)}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: isAr ? 'الأدوات والحاسبات المالية' : 'Financial Calculators',
          item: `${baseUrl}${buildLocalizedPath('/tools', language)}`,
        },
        ...(activeRouteTool
          ? [
              {
                '@type': 'ListItem',
                position: 3,
                name: isAr
                  ? activeRouteTool.titleAr
                  : activeRouteTool.titleEn || activeRouteTool.titleAr,
                item: canonicalUrl,
              },
            ]
          : []),
      ],
    };

    updateHeadMetaData({
      title,
      description,
      noIndex: isInvalidSlug,
      keywords: activeRouteTool
        ? [...activeRouteTool.keywords, activeRouteTool.titleEn, 'GoldPulse Live']
        : isAr
          ? ['حاسبة الذهب', 'حاسبة مصنعية الذهب', 'حاسبة زكاة الذهب', 'حاسبة اللوت', 'محول العملات', 'GoldPulse Live']
          : ['gold calculator', 'gold making fee calculator', 'gold zakat calculator', 'lot size calculator', 'currency converter', 'GoldPulse Live'],
      canonicalUrl,
      lang: language,
      schemas: [webAppSchema, breadcrumbSchema],
    });
  }, [resolvedInitialSlug, activeRouteTool, language, isAr]);

  const toggleAccordion = (slug: string) => {
    const willOpen = !expandedTools[slug];
    setExpandedTools((prev) => ({
      ...prev,
      [slug]: !prev[slug],
    }));
    if (willOpen && onNavigateTab) {
      onNavigateTab('tools', slug);
    }
  };

  // Helper for gold prices
  const getKaratPrice = (karatNum: string, type: 'sell' | 'buy' = 'sell') => {
    const cleanK = karatNum.replace('K', '').trim();
    const found = egyptGoldPrices.find((k) => k.karat.replace('K', '').trim() === cleanK);
    if (!found) return 0;
    return type === 'sell' ? (found.sellPrice || found.buyPrice) : (found.buyPrice || found.sellPrice);
  };

  const liveKarat24 = getKaratPrice('24', 'sell');
  const liveKarat21 = getKaratPrice('21', 'sell');
  const liveKarat18 = getKaratPrice('18', 'sell');

  const liveKarat24Buy = getKaratPrice('24', 'buy');
  const liveKarat21Buy = getKaratPrice('21', 'buy');
  const liveKarat18Buy = getKaratPrice('18', 'buy');

  const liveGoldSpotUsd = getAsset('XAU/USD')?.price || 0;
  const liveSilverSpotUsd = getAsset('XAG/USD')?.price || 0;

  // Filter tools by category and search term
  const filteredTools = TOOLS_REGISTRY.filter((tool) => {
    const matchCategory = activeCategoryFilter === 'all' || tool.category === activeCategoryFilter;
    if (!matchCategory) return false;

    if (!searchFilter.trim()) return true;

    const query = searchFilter.toLowerCase();
    return (
      tool.titleAr.toLowerCase().includes(query) ||
      tool.descriptionAr.toLowerCase().includes(query) ||
      (tool.titleEn && tool.titleEn.toLowerCase().includes(query)) ||
      tool.keywords.some((kw) => kw.toLowerCase().includes(query))
    );
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="w-full min-h-screen bg-[#050506] text-zinc-100 py-4 sm:py-8 font-sans overflow-x-clip">
      {/* HEADER BANNER */}
      <div className="max-w-7xl mx-auto mb-8">
        <div className="bg-[#0B0B0F] border border-white/10 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
          <div className="relative z-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-xs font-black mb-3">
              <Calculator className="w-4 h-4" />
              <span>{isAr ? 'الحاسبات والأدوات المالية الذكية' : 'Smart Financial & Gold Calculators'}</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight mb-2">
              {activeRouteTool
                ? isAr
                  ? activeRouteTool.titleAr
                  : activeRouteTool.titleEn || activeRouteTool.titleAr
                : isAr
                  ? 'حاسبات GoldPulse Live المالية والتداول'
                  : 'GoldPulse Live Financial & Trading Calculators'}
            </h1>
            <p className="text-xs sm:text-sm text-[#8A8F99] font-medium leading-relaxed mb-4">
              {activeRouteTool && isAr
                ? activeRouteTool.descriptionAr
                : isAr
                  ? 'أدوات تفاعلية لاحتساب مصنعية وضريبة الذهب، الزكاة الشرعية، أرباح التداول، حجم العقود Lot Size، وتحويل العملات بأسعار حية ومحدثة لحظياً.'
                  : 'Interactive calculators for gold making fees and taxes, zakat, trading PnL, lot sizing, and live multi-currency conversions.'}
            </p>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#8A8F99] pt-3 border-t border-white/10">
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${liveKarat24 ? 'bg-[#C9A24B]' : 'bg-[#8A8F99]'}`} />
                {isAr ? 'سعر خام 24:' : '24K Raw:'}{' '}
                <strong className="text-white gp-num">{liveKarat24 ? `${liveKarat24.toLocaleString('en-US')} ${isAr ? 'ج.م' : 'EGP'}` : '—'}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${liveKarat21 ? 'bg-[#C9A24B]' : 'bg-[#8A8F99]'}`} />
                {isAr ? 'سعر خام 21:' : '21K Raw:'}{' '}
                <strong className="text-white gp-num">{liveKarat21 ? `${liveKarat21.toLocaleString('en-US')} ${isAr ? 'ج.م' : 'EGP'}` : '—'}</strong>
              </span>
              <span className="flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
                {isAr ? 'محدث:' : 'Updated:'} {lastUpdated ? new Date(lastUpdated).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US') : (isAr ? 'الآن' : 'Now')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="max-w-7xl mx-auto mb-8 space-y-4">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          {/* CATEGORY PILLS */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
            <button
              onClick={() => setActiveCategoryFilter('all')}
              className={`px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                activeCategoryFilter === 'all'
                  ? 'bg-[#C9A24B] text-[#050506]'
                  : 'bg-[#0B0B0F] text-[#B0B5BF] hover:text-white border border-white/10'
              }`}
            >
              {isAr ? `جميع الحاسبات (${TOOLS_REGISTRY.length})` : `All Calculators (${TOOLS_REGISTRY.length})`}
            </button>

            {TOOL_CATEGORIES.map((cat) => {
              const IconComp = cat.icon;
              const isActive = activeCategoryFilter === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryFilter(cat.id)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-black whitespace-nowrap transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#C9A24B] text-[#050506]'
                      : 'bg-[#0B0B0F] text-[#B0B5BF] hover:text-white border border-white/10'
                  }`}
                >
                  <IconComp className="w-3.5 h-3.5" />
                  <span>{isAr ? cat.titleAr : cat.titleEn}</span>
                </button>
              );
            })}
          </div>

          {/* SEARCH INPUT */}
          <div className="relative w-full md:w-72 min-w-0">
            <Search className={`w-4 h-4 text-[#8A8F99] absolute top-1/2 -translate-y-1/2 ${isAr ? 'right-3.5' : 'left-3.5'}`} />
            <input
              type="text"
              placeholder={isAr ? 'ابحث عن حاسبة أو أداة...' : 'Search for a calculator or tool...'}
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              className={`w-full py-2.5 rounded-2xl bg-[#0B0B0F] border border-white/10 text-white placeholder-[#8A8F99] font-bold text-xs focus:outline-none focus:border-[#C9A24B]/60 transition ${
                isAr ? 'pr-10 pl-4' : 'pl-10 pr-4'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Tools Page In-Content Ad Slot #1 (Outside any calculator form inputs) */}
      <div className="max-w-7xl mx-auto mb-6">
        <InContentNativeAd
          slotKey="page:tools:slot-1"
          placement="content-slot-1"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={8}
        />
      </div>

      {/* ACCORDION CALCULATORS CATALOG LIST */}
      <div className="max-w-7xl mx-auto space-y-4 pb-16">
        {filteredTools.length === 0 ? (
          <div className="text-center py-16 bg-[#0B0B0F] rounded-3xl border border-white/10 p-8">
            <AlertCircle className="w-12 h-12 text-[#D4D7DE] mx-auto mb-3 opacity-60" />
            <p className="text-sm font-bold text-[#D4D7DE]">{isAr ? 'لم يتم العثور على حاسبة تطابق بحثك' : 'No matching calculators found'}</p>
            <button
              onClick={() => { setSearchFilter(''); setActiveCategoryFilter('all'); }}
              className="mt-3 px-4 py-2 rounded-xl bg-[#111115] text-[#D4D7DE] hover:text-white text-xs font-black border border-[#C9A24B]/35 cursor-pointer"
            >
              {isAr ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
            </button>
          </div>
        ) : (
          filteredTools.map((tool) => {
            const isExpanded = !!expandedTools[tool.slug];
            const ToolIcon = tool.icon;

            return (
              <div
                key={tool.id}
                className={`bg-[#0B0B0F] rounded-3xl border transition-all duration-200 overflow-hidden ${
                  isExpanded
                    ? 'border-[#C9A24B]/50 shadow-xl'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* CARD ACCORDION HEADER BUTTON */}
                <button
                  onClick={() => toggleAccordion(tool.slug)}
                  className={`w-full p-5 sm:p-6 ${isAr ? 'text-right' : 'text-left'} flex items-center justify-between gap-4 focus:outline-none cursor-pointer`}
                >
                  <div className="flex items-center gap-4">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 transition-transform ${
                      isExpanded ? 'bg-[#C9A24B] text-[#050506]' : 'bg-[#111115] text-[#D4D7DE] border border-white/10'
                    }`}>
                      <ToolIcon className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15">
                          {isAr
                            ? tool.categoryLabelAr
                            : tool.categoryLabelEn ||
                              TOOL_CATEGORIES.find((c) => c.id === tool.category)?.titleEn ||
                              tool.category}
                        </span>
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-white">
                        <a
                          href={buildLocalizedPath(`/tools/${tool.slug}`, language)}
                          onClick={(e) => {
                            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) {
                              e.preventDefault();
                            }
                          }}
                          className="hover:underline"
                        >
                          {isAr ? tool.titleAr : tool.titleEn || tool.titleAr}
                        </a>
                      </h3>
                      <p className="text-xs text-[#8A8F99] font-medium line-clamp-1 mt-0.5">
                        {isAr ? tool.descriptionAr : tool.descriptionEn || tool.titleEn || tool.descriptionAr}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="hidden sm:inline-block text-xs font-extrabold text-[#D4D7DE]">
                      {isExpanded ? (isAr ? 'إخفاء الحاسبة' : 'Hide') : (isAr ? 'افتح الحاسبة' : 'Open')}
                    </span>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all ${
                      isExpanded ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]' : 'bg-[#111115] text-[#8A8F99] border-white/10'
                    }`}>
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </div>
                  </div>
                </button>

                {/* ACCORDION CONTENT BODY */}
                {isExpanded && (
                  <div className="px-5 pb-6 sm:px-6 pt-2 border-t border-white/10 bg-[#050506] animate-in fade-in slide-in-from-top-2 duration-200">
                    <Suspense
                      fallback={
                        <div className="py-8 text-center text-xs font-bold text-[#8A8F99] flex items-center justify-center gap-2">
                          <RefreshCw className="w-4 h-4 animate-spin text-[#D4D7DE]" />
                          <span>{isAr ? 'جاري تحميل محرك الحاسبة...' : 'Loading calculator engine...'}</span>
                        </div>
                      }
                    >
                      {/* RENDER DYNAMIC CALCULATOR ENGINE BASED ON SLUG */}
                      {tool.slug === 'gold-price-calculator' && <GoldPriceCalculator />}

                      {tool.slug === 'gold-making-fee' && (
                        <GoldMakingFeeCalculator
                          liveKarat24={liveKarat24}
                          liveKarat21={liveKarat21}
                          liveKarat18={liveKarat18}
                        />
                      )}

                      {tool.slug === 'gold-selling' && (
                        <GoldSellingCalculator
                          liveKarat24Buy={liveKarat24Buy}
                          liveKarat21Buy={liveKarat21Buy}
                          liveKarat18Buy={liveKarat18Buy}
                          liveKarat24Sell={liveKarat24}
                          liveKarat21Sell={liveKarat21}
                          liveKarat18Sell={liveKarat18}
                        />
                      )}

                      {tool.slug === 'bullion-cost' && (
                        <BullionCostCalculator liveKarat24={liveKarat24} />
                      )}

                      {tool.slug === 'gold-zakat' && (
                        <GoldZakatCalculator liveKarat24={liveKarat24} />
                      )}

                      {(tool.slug === 'pnl-calculator' || tool.slug === 'profit-loss') && (
                        <TradingCalculators type="pnl" liveGoldSpotUsd={liveGoldSpotUsd} />
                      )}

                      {(tool.slug === 'lot-size-calculator' || tool.slug === 'lot-size') && (
                        <TradingCalculators type="lot" liveGoldSpotUsd={liveGoldSpotUsd} />
                      )}

                      {(tool.slug === 'capital-drawdown' || tool.slug === 'capital-risk') && (
                        <TradingCalculators type="capital" liveGoldSpotUsd={liveGoldSpotUsd} />
                      )}

                      {tool.slug === 'pip-value' && (
                        <TradingCalculators type="pip" liveGoldSpotUsd={liveGoldSpotUsd} />
                      )}

                      {(tool.slug === 'universal-currency-converter' || tool.slug === 'currency-converter') && (
                        <UniversalCurrencyConverter />
                      )}

                      {(tool.slug === 'gold-sovereign' ||
                        tool.slug === 'gold-investment-avg' ||
                        tool.slug === 'karat-comparison' ||
                        tool.slug === 'gold-silver-ratio' ||
                        tool.slug === 'savings-goal' ||
                        tool.slug === 'inflation-rate') && (
                        <AdvancedGoldAnalyticsCalculators
                          type={tool.slug as any}
                          liveKarat24={liveKarat24}
                          liveKarat21={liveKarat21}
                          liveGoldSpotUsd={liveGoldSpotUsd}
                          liveSilverSpotUsd={liveSilverSpotUsd}
                        />
                      )}

                      {![
                        'gold-price-calculator',
                        'gold-making-fee',
                        'gold-selling',
                        'bullion-cost',
                        'gold-zakat',
                        'pnl-calculator',
                        'profit-loss',
                        'lot-size-calculator',
                        'lot-size',
                        'capital-drawdown',
                        'capital-risk',
                        'pip-value',
                        'universal-currency-converter',
                        'currency-converter',
                        'gold-sovereign',
                        'gold-investment-avg',
                        'karat-comparison',
                        'gold-silver-ratio',
                        'savings-goal',
                        'inflation-rate',
                      ].includes(tool.slug) && <UniversalCurrencyConverter />}
                    </Suspense>

                    {/* RICH EXPLANATION & GUIDANCE FOOTER */}
                    <div className="mt-6 pt-4 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-medium text-[#8A8F99]">
                      <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-white mb-1">
                          <BookOpen className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          <span>{isAr ? 'كيف تعمل هذه الحاسبة؟' : 'How does this calculator work?'}</span>
                        </div>
                        <p className="leading-relaxed text-[11px] text-[#B0B5BF]">
                          {isAr ? tool.explanationAr : tool.explanationEn || tool.descriptionEn || tool.titleEn}
                        </p>
                      </div>

                      <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
                        <div className="flex items-center gap-1.5 font-bold text-white mb-1">
                          <HelpCircle className="w-3.5 h-3.5 text-[#D4D7DE]" />
                          <span>{isAr ? 'تنبيه هام وملاحظات' : 'Important Notes'}</span>
                        </div>
                        <ul className="list-disc list-inside space-y-1 text-[11px] text-[#B0B5BF]">
                          {(isAr ? tool.notesAr : tool.notesEn || [
                            'Base figures derive from live XAU/USD spot parity and live FX feeds.',
                            'Retail shop premiums and making fees may vary by dealer and design.',
                          ])?.slice(0, 3).map((n, idx) => (
                            <li key={idx}>{n}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Tools Page In-Content Ad Slot #2 (Below Calculators & Explanations) */}
      <div className="max-w-7xl mx-auto pb-8">
        <InContentNativeAd
          slotKey="page:tools:slot-2"
          placement="content-slot-2"
          variant="native-card"
          nativeVariant="native"
          priority={6}
        />
      </div>
    </div>
  );
};

export default GoldPulseToolsPage;
