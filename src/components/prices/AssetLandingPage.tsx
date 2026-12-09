import React, { useState, useEffect, useMemo } from 'react';
import {
  Star,
  Share2,
  Check,
  Bell,
  Scale,
  ArrowRight,
  TrendingUp,
  TrendingDown,
  ShieldAlert,
  HelpCircle,
  BookOpen,
  LineChart,
  Zap,
  Calculator,
  Clock,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { DetailedMarketAsset } from '../../data/marketsData';
import { MarketsCmsService } from '../../services/marketsCms';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { AssetCompareModal } from './AssetCompareModal';
import { PriceAlertModal } from './PriceAlertModal';
import { ALL_STOCKS_FULL } from './StocksLandingPage';
import { CRYPTO_ASSETS_FULL } from './CryptoLandingPage';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface AssetLandingPageProps {
  asset: DetailedMarketAsset;
  allAssets: DetailedMarketAsset[];
  onSelectAsset: (assetId: string) => void;
  onNavigateTab: (tabId: string, slug?: string) => void;
}

export const AssetLandingPage: React.FC<AssetLandingPageProps> = ({
  asset: assetProp,
  allAssets,
  onSelectAsset,
  onNavigateTab,
}) => {
  const { getLiveAsset, getLiveAssets, egyptGoldPrices } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const asset = getLiveAsset(assetProp) || assetProp;

  const [isFavorite, setIsFavorite] = useState<boolean>(false);
  const [copiedLink, setCopiedLink] = useState<boolean>(false);
  const [isCompareOpen, setIsCompareOpen] = useState<boolean>(false);
  const [isAlertOpen, setIsAlertOpen] = useState<boolean>(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  // Egypt Gold Karat calculation if applicable
  const isEgyptGold = asset.id === 'gold-egypt' || asset.id === 'gold_egypt';
  const liveEgypt21 = egyptGoldPrices.find(g => g.karat === '21K' || g.karat === '21')?.buyPrice || egyptGoldPrices.find(g => g.karat.includes('21'))?.buyPrice;
  const gram21Price = isEgyptGold && liveEgypt21 ? liveEgypt21 : asset.price;
  const gram24Price = Math.round(gram21Price * (24 / 21));
  const gram22Price = Math.round(gram21Price * (22 / 21));
  const gram18Price = Math.round(gram21Price * (18 / 21));
  const gram14Price = Math.round(gram21Price * (14 / 21));
  const gram12Price = Math.round(gram21Price * (12 / 21));
  const goldPoundPrice = Math.round(gram21Price * 8);

  // Load favorite state, track recently visited & sync SEO metadata + BreadcrumbList
  useEffect(() => {
    const favorites = MarketsCmsService.getFavorites();
    setIsFavorite(favorites.includes(asset.id));
    MarketsCmsService.addRecentlyVisited(asset.id);

    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const assetSlug = asset.slug || asset.id;
    const assetRoutePath =
      asset.category === 'crypto'
        ? `/crypto/${assetSlug}`
        : asset.category === 'stocks'
          ? `/stocks/${assetSlug}`
          : asset.id === 'gold_spot' || assetSlug === 'gold-spot'
            ? '/prices/gold-spot'
            : `/prices/${assetSlug}`;
    const canonicalUrl = `${base}${buildLocalizedPath(assetRoutePath, language)}`;

    const financialProductSchema = {
      '@type': 'FinancialProduct',
      name: isAr ? asset.nameAr : (asset.nameEn || asset.nameAr),
      alternateName: asset.nameEn,
      tickerSymbol: asset.symbol,
      description: asset.descriptionAr,
      offers: {
        '@type': 'Offer',
        price: asset.price,
        priceCurrency: asset.currency || 'USD',
        availability: 'https://schema.org/InStock',
      },
    };

    const breadcrumbSchema = {
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: isAr ? 'الرئيسية' : 'Home',
          item: `${base}${buildLocalizedPath('/', language)}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: isAr ? 'مركز الأسواق' : 'Markets Hub',
          item: `${base}${buildLocalizedPath('/prices', language)}`,
        },
        {
          '@type': 'ListItem',
          position: 3,
          name: isAr ? asset.nameAr : (asset.nameEn || asset.nameAr),
          item: canonicalUrl,
        },
      ],
    };

    const faqSchema = {
      '@type': 'FAQPage',
      mainEntity: asset.guide.faqs.map((faq) => ({
        '@type': 'Question',
        name: faq.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.answer,
        },
      })),
    };

    updateHeadMetaData({
      title: isAr
        ? `${asset.nameAr} (${asset.symbol}) | سعر اليوم والتحليل`
        : `${asset.nameEn || asset.nameAr} (${asset.symbol}) | Live Price & Analysis`,
      description: asset.descriptionAr,
      canonicalUrl,
      lang: language,
      keywords: [
        `سعر ${asset.nameAr}`,
        asset.symbol,
        `${asset.nameEn || asset.symbol} live price`,
        'GoldPulse Live',
      ],
      schemas: [financialProductSchema, breadcrumbSchema, faqSchema],
    });
  }, [asset, language, isAr]);

  const handleToggleFavorite = () => {
    const updated = MarketsCmsService.toggleFavorite(asset.id);
    setIsFavorite(updated.includes(asset.id));
  };

  const handleCopyLink = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  // Related Assets
  const relatedAssets = useMemo(() => {
    const raw = allAssets.filter((a) => a.category === asset.category && a.id !== asset.id).slice(0, 4);
    return getLiveAssets(raw);
  }, [allAssets, asset, getLiveAssets]);

  // Match Stock or Crypto enriched profiles
  const matchedStock = useMemo(() => {
    const t = (asset.ticker || asset.symbol || '').toLowerCase();
    const id = (asset.id || '').toLowerCase();
    const slug = (asset.slug || '').toLowerCase();
    const raw = ALL_STOCKS_FULL.find(
      s =>
        s.id.toLowerCase() === id ||
        s.id.toLowerCase() === slug ||
        s.ticker.toLowerCase() === t ||
        s.ticker.toLowerCase() === id ||
        s.ticker.toLowerCase() === slug
    );
    return raw ? getLiveAsset(raw) : null;
  }, [asset, getLiveAsset]);

  const matchedCrypto = useMemo(() => {
    const t = (asset.ticker || asset.symbol || '').toLowerCase();
    const id = (asset.id || '').toLowerCase();
    const slug = (asset.slug || '').toLowerCase();
    const raw = CRYPTO_ASSETS_FULL.find(
      c =>
        c.id.toLowerCase() === id ||
        c.id.toLowerCase() === slug ||
        c.symbol.toLowerCase() === t ||
        c.symbol.toLowerCase() === id ||
        c.symbol.toLowerCase() === slug
    );
    return raw ? getLiveAsset(raw) : null;
  }, [asset, getLiveAsset]);

  const liveStatus = (asset as any).dataStatus || (asset.isLive ? 'live' : 'delayed');
  const isFeedLive = Boolean(asset.isLive) && liveStatus === 'live';

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs text-[#8A8F99] font-medium pt-2">
        <button onClick={() => onNavigateTab('home')} className="hover:text-white transition cursor-pointer">
          {isAr ? 'الرئيسية' : 'Home'}
        </button>
        <span>/</span>
        <button onClick={() => onNavigateTab('prices')} className="hover:text-white transition cursor-pointer">
          {isAr ? 'مركز الأسواق' : 'Markets Hub'}
        </button>
        <span>/</span>
        <span className="text-white font-bold">{isAr ? asset.nameAr : (asset.nameEn || asset.nameAr)}</span>
      </nav>

      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 space-y-6">
          {/* Top Badges & Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] font-black text-xs uppercase">
                {asset.category}
              </span>
              <span
                className={`px-3 py-1 rounded-full font-mono text-xs font-bold flex items-center gap-1.5 border ${
                  isFeedLive
                    ? 'bg-[#17171D] border-[#C9A24B]/45 text-[#D4D7DE]'
                    : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    isFeedLive ? 'bg-[#C9A24B] animate-pulse' : 'bg-[#8A8F99]'
                  }`}
                />
                {isFeedLive
                  ? (isAr ? 'تحديث حي من البث المباشر' : 'Live Feed')
                  : (isAr
                      ? `سعر مرجعي / متأخر (${asset.updatedAt || 'قيد المزامنة'})`
                      : `Reference / Delayed (${asset.updatedAt || 'Syncing'})`)}
              </span>
            </div>

            {/* User Action Buttons */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleToggleFavorite}
                className={`px-3 py-2 rounded-xl text-xs font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                  isFavorite
                    ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] font-black'
                    : 'bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border-white/10'
                }`}
              >
                <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
                <span>{isFavorite ? 'في المفضلة' : 'إضافة للمفضلة'}</span>
              </button>

              <button
                onClick={handleCopyLink}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/10 transition flex items-center gap-1.5 cursor-pointer"
              >
                {copiedLink ? <Check className="w-4 h-4 text-white" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedLink ? 'تم نسخ الرابط' : 'مشاركة'}</span>
              </button>

              <button
                onClick={() => setIsCompareOpen(true)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/10 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Scale className="w-4 h-4 text-[#D4D7DE]" />
                <span>مقارنة</span>
              </button>

              <button
                onClick={() => setIsAlertOpen(true)}
                className="px-3 py-2 rounded-xl text-xs font-bold bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-white border border-[#C9A24B]/40 transition flex items-center gap-1.5 cursor-pointer"
              >
                <Bell className="w-4 h-4 text-[#D4D7DE]" />
                <span>تنبيه السعر</span>
              </button>
            </div>
          </div>

          {/* Title & Live Price */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-end border-b border-white/10 pb-6">
            <div className="md:col-span-7 space-y-2">
              <div className="flex items-baseline gap-3">
                <h1 className="text-2xl sm:text-4xl font-black text-white">{isAr ? asset.nameAr : (asset.nameEn || asset.nameAr)}</h1>
                <span className="text-sm font-mono text-[#8A8F99] font-bold">({asset.symbol})</span>
              </div>
              <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed max-w-2xl">
                {asset.descriptionAr}
              </p>
            </div>

            <div className="md:col-span-5 text-right md:text-left font-mono">
              <span className="text-[#8A8F99] text-xs block font-sans mb-1">السعر الحالي:</span>
              <div className="flex items-baseline justify-start md:justify-end gap-3">
                <span className="text-3xl sm:text-5xl font-black text-white">
                  {asset.price.toLocaleString('en-US')}
                </span>
                <span className="text-sm text-[#B0B5BF] font-bold">{asset.currency}</span>
              </div>
              <div className="mt-2 flex items-center justify-start md:justify-end gap-3 text-xs font-bold">
                <span
                  className={`px-2.5 py-1 rounded-lg flex items-center gap-1 border ${
                    asset.change >= 0
                      ? 'bg-[#17171D] text-[#D4D7DE] border-[#C9A24B]/40'
                      : 'bg-[#111115] text-[#8A8F99] border-white/15'
                  }`}
                >
                  {asset.change >= 0 ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                  <span>{asset.change >= 0 ? '+' : ''}{asset.changePercent.toFixed(2)}% ({asset.change.toFixed(2)})</span>
                </span>
                <span className="text-[#8A8F99] font-sans text-[11px]">{asset.updatedAt || 'تحديث مرجعي'}</span>
              </div>
            </div>
          </div>

          {/* Key Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono pt-2">
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block font-sans">أعلى سعر اليوم 24h:</span>
              <span className="text-sm font-bold text-white">{asset.high} {asset.currency}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block font-sans">أدنى سعر اليوم 24h:</span>
              <span className="text-sm font-bold text-white">{asset.low} {asset.currency}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block font-sans">سعر الإفتتاح:</span>
              <span className="text-sm font-bold text-white">{asset.open} {asset.currency}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-[#C9A24B]/30">
              <span className="text-[#8A8F99] text-[10px] block font-sans">حجم التداول / الماركت كاب:</span>
              <span className="text-sm font-bold text-white">{asset.marketCap || asset.volume}</span>
            </div>
          </div>
        </div>
      </div>

      {/* TradingView Live Interactive Chart Section */}
      <div className="bg-[#0B0B0F] p-5 sm:p-6 rounded-3xl border border-white/10 space-y-4 shadow-xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <LineChart className="w-5 h-5 text-[#D4D7DE]" />
            <h2 className="text-lg font-black text-white">
              الرسم البياني التفاعلي المباشر (TradingView)
            </h2>
          </div>
          <span className="text-xs text-[#8A8F99] font-mono">الرمز: {asset.tvSymbol}</span>
        </div>

        {/* Embedded TradingView Widget */}
        <div className="w-full h-[450px] rounded-2xl overflow-hidden border border-white/10 bg-[#050506]">
          <iframe
            title={`TradingView Chart ${asset.symbol}`}
            src={`https://s.tradingview.com/widgetembed/?frameElementId=tradingview_chart&symbol=${encodeURIComponent(
              asset.tvSymbol
            )}&interval=D&hidesidetoolbar=0&symboledit=1&saveimage=1&toolbarbg=f1f3f6&studies=%5B%5D&theme=dark&style=1&timezone=Etc%2FUTC`}
            className="w-full h-full border-0"
          />
        </div>
      </div>

      <InContentNativeAd
        slotKey={`page:asset:${asset.id}:slot-1`}
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* Enriched Stock Profile Card */}
      {matchedStock && (
        <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={matchedStock.logo}
                alt={matchedStock.nameAr}
                loading="lazy"
                decoding="async"
                className="w-12 h-12 rounded-2xl object-contain bg-[#111115] p-2 border border-white/10"
              />
              <div>
                <h3 className="text-xl font-black text-white">
                  ملف شركة {matchedStock.nameAr} ({matchedStock.ticker})
                </h3>
                <p className="text-xs text-[#8A8F99]">
                  {matchedStock.sector} | {matchedStock.industry} | البورصة المدرجة: {matchedStock.exchange}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30 font-bold text-xs font-mono">
              {matchedStock.exchange}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 text-xs">
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">سنة التأسيس</span>
              <span className="font-bold text-white font-mono text-sm">{matchedStock.foundedYear}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">الرئيس التنفيذي CEO</span>
              <span className="font-bold text-white truncate block">{matchedStock.ceo}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">عدد الموظفين</span>
              <span className="font-bold text-white font-mono">{matchedStock.employees}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">مكرر الربحية P/E</span>
              <span className="font-bold text-white font-mono">{matchedStock.peRatio}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">عائد التوزيعات</span>
              <span className="font-bold text-white font-mono">{matchedStock.dividendYield}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">النطاق السنوي (52W)</span>
              <span className="font-bold text-white font-mono text-[11px] truncate block">
                {matchedStock.week52Low} - {matchedStock.week52High}
              </span>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <span className="text-xs font-bold text-[#D4D7DE] block">المؤسسون وأصل الشركة:</span>
            <p className="text-xs text-[#B0B5BF] leading-relaxed">
              تأسست الشركة بواسطة <strong className="text-white">{matchedStock.founder}</strong> وهي اليوم قوة محركة عالمية في {matchedStock.sector}. {matchedStock.desc}
            </p>
          </div>
        </div>
      )}

      {/* Enriched Crypto Stats Card */}
      {matchedCrypto && (
        <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-6">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <img
                src={matchedCrypto.logo}
                alt={matchedCrypto.nameAr}
                loading="lazy"
                decoding="async"
                className="w-12 h-12 rounded-full object-contain bg-[#111115] p-2 border border-white/10"
              />
              <div>
                <h3 className="text-xl font-black text-white">
                  إحصائيات وبيانات شبكة {matchedCrypto.nameAr} ({matchedCrypto.symbol})
                </h3>
                <p className="text-xs text-[#8A8F99]">
                  الترتيب العالمي: #{matchedCrypto.rank} | الماركت كاب: {matchedCrypto.marketCap}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30 font-bold text-xs font-mono">
              Rank #{matchedCrypto.rank}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="bg-[#111115] p-3 rounded-2xl border border-[#C9A24B]/30">
              <span className="text-[#8A8F99] text-[10px] block">أعلى سعر تاريخي (ATH)</span>
              <span className="font-bold text-white font-mono text-sm">{matchedCrypto.ath}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">أدنى سعر تاريخي (ATL)</span>
              <span className="font-bold text-[#D4D7DE] font-mono text-sm">{matchedCrypto.atl}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">المعروض المتداول / الأقصى</span>
              <span className="font-bold text-white font-mono">{matchedCrypto.supply}</span>
            </div>
            <div className="bg-[#111115] p-3 rounded-2xl border border-white/10">
              <span className="text-[#8A8F99] text-[10px] block">حجم التداول 24h</span>
              <span className="font-bold text-white font-mono">{matchedCrypto.volume}</span>
            </div>
          </div>
        </div>
      )}

      {/* Comprehensive Long-Form SEO Guide Content */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        
        {/* Main Content Area (8 cols) */}
        <div className="md:col-span-8 space-y-8">
          
          {/* Section 1: Overview & How it Works */}
          <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#D4D7DE]" />
              <span>نبذة شاملة وكيفية عمل سوق {asset.nameAr}</span>
            </h2>
            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed">
              {asset.guide.overviewAr}
            </p>
            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed border-t border-white/10 pt-4">
              {asset.guide.howItWorksAr}
            </p>
          </div>

          {/* Section 2: Fundamental Drivers */}
          <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#D4D7DE]" />
              <span>العوامل الأساسية المؤثرة على سعر {asset.symbol}</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {asset.guide.fundamentalFactorsAr.map((factor, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 text-xs font-bold text-white flex items-start gap-2"
                >
                  <span className="w-5 h-5 rounded-lg bg-[#17171D] border border-[#C9A24B]/30 text-[#D4D7DE] flex items-center justify-center shrink-0 font-mono text-[10px]">
                    {idx + 1}
                  </span>
                  <span>{factor}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Section 3: How to Trade & Best Times */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-white/10 space-y-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-[#D4D7DE]" />
                <span>كيفية التداول والادخار</span>
              </h3>
              <ul className="space-y-2 text-xs text-[#B0B5BF]">
                {asset.guide.howToTradeAr.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#D4D7DE] font-bold">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-[#0B0B0F] p-6 rounded-3xl border border-white/10 space-y-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4D7DE]" />
                <span>أفضل أوقات التداول والجلسات</span>
              </h3>
              <ul className="space-y-2 text-xs text-[#B0B5BF]">
                {asset.guide.bestTradingTimesAr.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#8A8F99] font-bold">•</span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Section 4: Pros, Cons & Common Mistakes */}
          <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-6">
            <h2 className="text-xl font-black text-white">
              المميزات، العيوب والأخطاء الشائعة
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              {/* Pros */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#D4D7DE] uppercase flex items-center gap-1.5">
                  <Check className="w-4 h-4 text-[#D4D7DE]" /> أهم المميزات
                </h3>
                <ul className="space-y-1.5 text-xs text-[#B0B5BF]">
                  {asset.guide.prosAr.map((pro, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#D4D7DE] font-bold">✓</span>
                      <span>{pro}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Cons */}
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#B0B5BF] uppercase flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 text-[#B0B5BF]" /> المخاطر والعيوب
                </h3>
                <ul className="space-y-1.5 text-xs text-[#8A8F99]">
                  {asset.guide.consAr.map((con, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="text-[#8A8F99] font-bold">✕</span>
                      <span>{con}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Common Mistakes */}
            <div className="bg-[#111115] border border-white/15 p-4 rounded-2xl space-y-2">
              <h4 className="text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-[#D4D7DE]" /> أخطاء تداول شائعة يجب تجنبها:
              </h4>
              <ul className="space-y-1 text-xs text-[#B0B5BF]">
                {asset.guide.commonMistakesAr.map((mistake, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#D4D7DE] font-bold">•</span>
                    <span>{mistake}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Section 5: FAQ Accordion Section */}
          <div className="bg-[#0B0B0F] p-6 sm:p-8 rounded-3xl border border-white/10 space-y-4">
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#D4D7DE]" />
              <span>الأسئلة الشائعة حول {asset.nameAr}</span>
            </h2>

            <div className="space-y-2">
              {asset.guide.faqs.map((faq, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className="border border-white/10 rounded-2xl overflow-hidden"
                  >
                    <button
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      className="w-full p-4 text-right font-bold text-xs sm:text-sm text-white flex items-center justify-between bg-[#111115] hover:bg-[#17171D] transition cursor-pointer"
                    >
                      <span>{faq.question}</span>
                      {isOpen ? (
                        <ChevronUp className="w-4 h-4 text-[#D4D7DE]" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-[#8A8F99]" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="p-4 text-xs text-[#B0B5BF] leading-relaxed bg-[#0B0B0F] border-t border-white/10">
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Sidebar Internal Hub Cross-Links (4 cols) */}
        <div className="md:col-span-4 space-y-6">
          
          {/* Internal Navigation Modules */}
          <div className="bg-[#0B0B0F] p-5 rounded-3xl border border-white/10 space-y-4">
            <h3 className="font-extrabold text-sm text-white border-b border-white/10 pb-2">
              أدوات وتحليلات ذات صلة
            </h3>

            <div className="space-y-2">
              <button
                onClick={() => onNavigateTab('technical')}
                className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition flex items-center justify-between text-xs font-bold text-white cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <LineChart className="w-4 h-4 text-[#D4D7DE]" />
                  <span>التحليل الفني لـ {asset.symbol}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 rotate-180 text-[#8A8F99]" />
              </button>

              <button
                onClick={() => onNavigateTab('signals')}
                className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition flex items-center justify-between text-xs font-bold text-white cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#D4D7DE]" />
                  <span>إشارات وتوصيات التداول</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 rotate-180 text-[#8A8F99]" />
              </button>

              <button
                onClick={() => onNavigateTab('academy')}
                className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition flex items-center justify-between text-xs font-bold text-white cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#D4D7DE]" />
                  <span>دليل الأكاديمية التعليمية</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 rotate-180 text-[#8A8F99]" />
              </button>

              <button
                onClick={() => onNavigateTab('tools')}
                className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition flex items-center justify-between text-xs font-bold text-white cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Calculator className="w-4 h-4 text-[#D4D7DE]" />
                  <span>الحاسبات المالي وحجم اللوت</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 rotate-180 text-[#8A8F99]" />
              </button>
            </div>
          </div>

          {/* Related Assets in Category */}
          {relatedAssets.length > 0 && (
            <div className="bg-[#0B0B0F] p-5 rounded-3xl border border-white/10 space-y-3">
              <h3 className="font-extrabold text-sm text-white border-b border-white/10 pb-2">
                أصول مشابهة في قسم {asset.category}
              </h3>
              <div className="space-y-2">
                {relatedAssets.map((rel) => (
                  <button
                    key={rel.id}
                    onClick={() => onSelectAsset(rel.id)}
                    className="w-full p-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/40 text-right transition flex items-center justify-between text-xs group cursor-pointer"
                  >
                    <div>
                      <span className="font-extrabold text-white block">
                        {rel.nameAr}
                      </span>
                      <span className="text-[10px] text-[#8A8F99] font-mono">{rel.symbol}</span>
                    </div>
                    <div className="text-left font-mono">
                      <span className="font-bold text-white block">{rel.price}</span>
                      <span
                        className={`text-[10px] font-bold ${
                          rel.change >= 0 ? 'text-[#D4D7DE]' : 'text-[#8A8F99]'
                        }`}
                      >
                        {rel.change >= 0 ? '+' : ''}
                        {rel.changePercent.toFixed(2)}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>
      </div>

      <InContentNativeAd
        slotKey={`page:asset:${asset.id}:slot-2`}
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Modals */}
      <AssetCompareModal
        isOpen={isCompareOpen}
        onClose={() => setIsCompareOpen(false)}
        allAssets={allAssets}
        initialAsset1={asset}
      />

      <PriceAlertModal
        isOpen={isAlertOpen}
        onClose={() => setIsAlertOpen(false)}
        asset={asset}
      />
    </div>
  );
};
