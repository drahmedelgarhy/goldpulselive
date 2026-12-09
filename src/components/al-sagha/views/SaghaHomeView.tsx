import React, { useState, useEffect } from 'react';
import {
  Search,
  Building2,
  Plus,
  Coins,
  Store,
  ShieldCheck,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  Scale,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import {
  SaghaBootstrapData,
  SaghaHomePayload,
  saghaService,
} from '../../../services/saghaService';
import {
  SaghaListingCard,
  SaghaShopCard,
  SaghaProductCard,
  SaghaLegalBanner,
  useSaghaLiveGold,
  formatSaghaPrice,
} from '../SaghaSharedComponents';
import { updateHeadMetaData } from '../../../utils/seo';
import { buildLocalizedPath } from '../../../utils/localeUrl';

interface SaghaHomeViewProps {
  bootstrap: SaghaBootstrapData | null;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: 'listing' | 'shop' | 'store' | 'product', id: string) => void;
  onNavigatePath: (path: string) => void;
}

export const SaghaHomeView: React.FC<SaghaHomeViewProps> = ({
  bootstrap,
  favoriteKeys,
  onToggleFavorite,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const liveGold = useSaghaLiveGold();
  const DirArrow = isAr ? ArrowLeft : ArrowRight;

  const [homeData, setHomeData] = useState<SaghaHomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchTarget, setSearchTarget] = useState<
    'all' | 'listings' | 'shops' | 'stores' | 'products' | 'bullion'
  >('all');
  const [activeShopTab, setActiveShopTab] = useState<'verified' | 'featured' | 'latest'>('verified');

  useEffect(() => {
    const canonicalPath = buildLocalizedPath('/al-sagha', language);
    updateHeadMetaData({
      title: isAr
        ? 'الصاغة – سوق الذهب المستعمل ودليل محلات الذهب في مصر'
        : 'Al-Sagha – Egypt Used Gold Marketplace & Jewelry Shops Directory',
      description: isAr
        ? 'منصة الصاغة من GoldPulse Live: تصفح إعلانات الذهب المستعمل، اكتشف دليل محلات الذهب الموثقة في محافظات مصر، وتابع أسعار الذهب والسبائك لحظة بلحظة.'
        : 'Al-Sagha by GoldPulse Live: Browse moderated pre-owned gold listings, explore verified jewelry shops across Egypt, and compare live gold prices.',
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      lang: language,
      jsonLd: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'GoldPulse Live', item: 'https://goldpulselive.com/' },
          {
            '@type': 'ListItem',
            position: 2,
            name: isAr ? 'الصاغة' : 'Al-Sagha',
            item: `https://goldpulselive.com${canonicalPath}`,
          },
        ],
      },
    });
  }, [isAr, language]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    saghaService
      .getHome()
      .then((res) => {
        if (!mounted) return;
        setHomeData(res);
        if (res.featuredShops.length > 0) setActiveShopTab('featured');
        else if (res.verifiedShops.length > 0) setActiveShopTab('verified');
        else setActiveShopTab('latest');
      })
      .catch(() => {
        if (mounted) {
          setHomeData({
            latestListings: [],
            featuredShops: [],
            verifiedShops: [],
            latestShops: [],
            activeStores: [],
            latestProducts: [],
            bullionProducts: [],
          });
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    const usp = new URLSearchParams();
    if (searchTarget && searchTarget !== 'all') usp.set('tab', searchTarget);
    if (q) usp.set('q', q);
    const qs = usp.toString();
    onNavigatePath(qs ? `/al-sagha/search?${qs}` : '/al-sagha/search');
  };

  const displayedShops =
    activeShopTab === 'featured'
      ? homeData?.featuredShops || []
      : activeShopTab === 'verified'
      ? homeData?.verifiedShops || []
      : homeData?.latestShops || [];

  const monthlyStorePrice =
    bootstrap?.storePlans?.[0]?.monthly_price_egp ||
    Number(bootstrap?.settings?.monthly_price_egp || 99);

  return (
    <div className="space-y-8">
      {/* A. Hero Section */}
      <section className="al-sagha-card p-6 sm:p-8 lg:p-10 bg-[#FFFFFF]">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold">
            <Scale className="w-3.5 h-3.5" />
            <span>{t('alsagha.hero.badge')}</span>
          </span>

          <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black text-[#111827] leading-tight">
            {t('alsagha.hero.title')}
          </h1>

          <p className="text-sm sm:text-base text-[#4B5563] leading-relaxed">
            {t('alsagha.hero.subtitle')}
          </p>

          {/* Unified Search Input */}
          <form
            onSubmit={handleHeroSearch}
            className="flex flex-col sm:flex-row items-stretch gap-2 p-2 rounded-2xl bg-[#FAF8F4] border border-[#D8CEBA]"
          >
            <div className="relative flex-1 flex items-center">
              <Search className="w-4.5 h-4.5 text-[#6B7280] absolute start-3.5 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('alsagha.hero.searchPlaceholder')}
                className="w-full min-h-[44px] ps-10 pe-3 bg-transparent text-sm text-[#111827] placeholder:text-[#6B7280] focus:outline-none"
              />
            </div>

            <select
              value={searchTarget}
              onChange={(e) =>
                setSearchTarget(
                  e.target.value as 'all' | 'listings' | 'shops' | 'stores' | 'products' | 'bullion'
                )
              }
              aria-label={isAr ? 'نطاق البحث' : 'Search scope'}
              className="min-h-[44px] px-3 rounded-xl bg-[#FFFFFF] border border-[#E8E2D5] text-xs font-bold text-[#111827] focus:outline-none focus:border-[#B8860B]"
            >
              <option value="all">{isAr ? 'في كل الصاغة' : 'All Al-Sagha'}</option>
              <option value="listings">{t('alsagha.hero.searchTargetListings')}</option>
              <option value="shops">{t('alsagha.hero.searchTargetShops')}</option>
              <option value="stores">{isAr ? 'في المتاجر الإلكترونية' : 'In Online Stores'}</option>
              <option value="products">{isAr ? 'في المنتجات' : 'In Products'}</option>
              <option value="bullion">{isAr ? 'في السبائك والجنيهات' : 'In Bullion & Coins'}</option>
            </select>

            <button type="submit" className="al-sagha-btn-primary text-sm px-6">
              <Search className="w-4 h-4" />
              <span>{t('alsagha.hero.searchBtn')}</span>
            </button>
          </form>

          {/* 3 Clear Action Buttons */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/used-gold')}
              className="al-sagha-btn-secondary text-xs sm:text-sm"
            >
              <Coins className="w-4 h-4 text-[#B8860B]" />
              <span>{t('alsagha.hero.ctaBrowseUsed')}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/shops')}
              className="al-sagha-btn-secondary text-xs sm:text-sm"
            >
              <Building2 className="w-4 h-4 text-[#1E40AF]" />
              <span>{t('alsagha.hero.ctaExploreShops')}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/sell')}
              className="al-sagha-btn-primary text-xs sm:text-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{t('alsagha.hero.ctaSellGold')}</span>
            </button>
          </div>
        </div>
      </section>

      {/* B. Live Gold Reference Strip (from useMarketData()) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t('alsagha.ticker.karat24'), val: liveGold.sell24, highlight: false },
          { label: t('alsagha.ticker.karat21'), val: liveGold.sell21, highlight: true },
          { label: t('alsagha.ticker.karat18'), val: liveGold.sell18, highlight: false },
          { label: t('alsagha.ticker.goldPound'), val: liveGold.poundPrice, highlight: false },
        ].map((item, idx) => (
          <div
            key={idx}
            className={`al-sagha-card p-4 flex flex-col justify-between gap-1 ${
              item.highlight ? 'bg-[#FDF8EC] border-[#E6D3A3]' : 'bg-[#FFFFFF]'
            }`}
          >
            <span className="text-xs font-bold text-[#6B7280]">{item.label}</span>
            <span
              className={`text-lg sm:text-xl font-black al-sagha-num ${
                item.highlight ? 'text-[#B8860B]' : 'text-[#111827]'
              }`}
            >
              {item.val > 0 ? formatSaghaPrice(item.val, isAr) : '—'}
            </span>
            <span className="text-[11px] text-[#6B7280]">
              {isAr ? 'استرشادي بدون مصنعية' : 'Spot ref. excl. fee'}
            </span>
          </div>
        ))}
      </section>

      {/* C. Used Gold Section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#111827]">
              {t('alsagha.home.usedGoldTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {t('alsagha.home.usedGoldSub')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/used-gold')}
            className="al-sagha-btn-secondary text-xs"
          >
            <span>{t('alsagha.home.viewAllListings')}</span>
            <DirArrow className="w-3.5 h-3.5" />
          </button>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="al-sagha-card h-72 al-sagha-skeleton" />
            ))}
          </div>
        ) : homeData?.latestListings && homeData.latestListings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {homeData.latestListings.slice(0, 8).map((listing) => (
              <SaghaListingCard
                key={listing.id}
                listing={listing}
                bootstrap={bootstrap}
                isFavorited={favoriteKeys.has(`listing:${listing.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('listing', id)}
                onOpen={(slug) => onNavigatePath(`/al-sagha/used-gold/${slug}`)}
              />
            ))}
          </div>
        ) : (
          <div className="al-sagha-card p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center justify-center text-[#B8860B] mx-auto">
              <Coins className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#111827]">
              {t('alsagha.home.emptyListingsTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-[#4B5563] max-w-lg mx-auto">
              {t('alsagha.home.emptyListingsDesc')}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onNavigatePath('/al-sagha/sell')}
                className="al-sagha-btn-primary text-xs sm:text-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{t('alsagha.nav.addListing')}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* D. Gold Shops Directory Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-lg sm:text-xl font-black text-[#111827]">
              {t('alsagha.home.shopsSectionTitle')}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {t('alsagha.home.shopsSectionSub')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'featured', label: t('alsagha.home.tabFeaturedShops') },
                { id: 'verified', label: t('alsagha.home.tabVerifiedShops') },
                { id: 'latest', label: t('alsagha.home.tabLatestShops') },
              ] as const
            ).map((tb) => (
              <button
                key={tb.id}
                type="button"
                onClick={() => setActiveShopTab(tb.id)}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                  activeShopTab === tb.id
                    ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                    : 'bg-[#FFFFFF] text-[#4B5563] border-[#E8E2D5] hover:border-[#C9A24B]'
                }`}
              >
                {tb.label}
              </button>
            ))}

            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/shops')}
              className="al-sagha-btn-secondary text-xs"
            >
              <span>{t('alsagha.home.viewAllShops')}</span>
              <DirArrow className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="al-sagha-card h-64 al-sagha-skeleton" />
            ))}
          </div>
        ) : displayedShops.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {displayedShops.slice(0, 6).map((shop) => (
              <SaghaShopCard
                key={shop.id}
                shop={shop}
                bootstrap={bootstrap}
                onOpen={(slug) => onNavigatePath(`/al-sagha/shops/${slug}`)}
              />
            ))}
          </div>
        ) : (
          <div className="al-sagha-card p-8 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1E40AF] mx-auto">
              <Building2 className="w-6 h-6" />
            </div>
            <h3 className="text-base font-extrabold text-[#111827]">
              {t('alsagha.home.emptyShopsTitle')}
            </h3>
            <p className="text-xs sm:text-sm text-[#4B5563] max-w-lg mx-auto">
              {t('alsagha.home.emptyShopsDesc')}
            </p>
            <div className="pt-1">
              <button
                type="button"
                onClick={() => onNavigatePath('/al-sagha/register-shop')}
                className="al-sagha-btn-primary text-xs sm:text-sm"
              >
                <Building2 className="w-4 h-4" />
                <span>{t('alsagha.nav.registerShop')}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* E. Active Merchant E-Stores & F. Bullion & Sovereign Coins */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* E. Stores */}
        <section className="al-sagha-card p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#111827]">
                  {t('alsagha.home.storesSectionTitle')}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {t('alsagha.home.storesSectionSub')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePath('/al-sagha/stores')}
                className="text-xs font-extrabold text-[#1E40AF] hover:underline shrink-0 min-h-[44px] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t('alsagha.home.viewAllStores')}</span>
                <DirArrow className="w-3.5 h-3.5" />
              </button>
            </div>

            {homeData?.activeStores && homeData.activeStores.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {homeData.activeStores.slice(0, 4).map((st) => (
                  <SaghaShopCard
                    key={st.id}
                    shop={st}
                    bootstrap={bootstrap}
                    onOpen={(slug) => onNavigatePath(`/al-sagha/stores/${slug}`)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] p-6 text-center space-y-2">
                <Store className="w-7 h-7 text-[#1E40AF] mx-auto" />
                <p className="text-sm font-bold text-[#111827]">
                  {t('alsagha.home.emptyStoresTitle')}
                </p>
                <p className="text-xs text-[#6B7280]">{t('alsagha.home.emptyStoresDesc')}</p>
              </div>
            )}
          </div>
        </section>

        {/* F. Bullion & Coins */}
        <section className="al-sagha-card p-5 sm:p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-base sm:text-lg font-black text-[#111827]">
                  {t('alsagha.home.bullionSectionTitle')}
                </h2>
                <p className="text-xs text-[#6B7280] mt-0.5">
                  {t('alsagha.home.bullionSectionSub')}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigatePath('/al-sagha/bullion')}
                className="text-xs font-extrabold text-[#B8860B] hover:underline shrink-0 min-h-[44px] inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{t('alsagha.home.viewAllBullion')}</span>
                <DirArrow className="w-3.5 h-3.5" />
              </button>
            </div>

            {homeData?.bullionProducts && homeData.bullionProducts.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {homeData.bullionProducts.slice(0, 4).map((prod) => (
                  <SaghaProductCard
                    key={prod.id}
                    product={prod}
                    onOpen={(slug) => onNavigatePath(`/al-sagha/products/${slug}`)}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] p-6 text-center space-y-2">
                <Coins className="w-7 h-7 text-[#B8860B] mx-auto" />
                <p className="text-sm font-bold text-[#111827]">
                  {t('alsagha.home.emptyBullionTitle')}
                </p>
                <p className="text-xs text-[#6B7280]">{t('alsagha.home.emptyBullionDesc')}</p>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* G. Merchant Callout Banner */}
      <section className="rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-3 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFFFFF] border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#047857]" />
            <span>{t('alsagha.home.merchantBannerBadge')}</span>
          </span>

          <h2 className="text-xl sm:text-2xl font-black text-[#111827] leading-snug">
            {t('alsagha.home.merchantBannerTitle')}
          </h2>

          <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
            {t('alsagha.home.merchantBannerDesc')}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-bold">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{t('alsagha.home.merchantBannerFreeFeature')}</span>
            </span>

            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-bold al-sagha-num">
              <Store className="w-3.5 h-3.5" />
              <span>
                {isAr
                  ? `باقة المتجر الإلكتروني: ${monthlyStorePrice} ج.م / شهر`
                  : `Online Store Plan: ${monthlyStorePrice} EGP / month`}
              </span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/register-shop')}
          className="al-sagha-btn-primary text-sm px-6 shrink-0"
        >
          <Building2 className="w-4 h-4" />
          <span>{t('alsagha.home.merchantBannerCta')}</span>
        </button>
      </section>

      {/* H. Local Governorate & Category SEO Discovery */}
      {bootstrap?.governorates && bootstrap.governorates.length > 0 && (
        <section className="al-sagha-card p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#111827]">
              {isAr ? 'تصفح محلات الذهب والذهب المستعمل حسب المحافظة' : 'Browse by Governorate'}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5">
              {isAr
                ? 'صفحات محلية مخصصة تعرض محلات الصاغة الموثقة والعروض القريبة منك'
                : 'Explore local jewelry shops, stores, and listings across Egyptian governorates'}
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {bootstrap.governorates.slice(0, 14).map((gov) => {
              const gSlug = gov.slug || String(gov.id);
              return (
                <button
                  key={gov.id}
                  type="button"
                  onClick={() => onNavigatePath(`/al-sagha/location/${gSlug}`)}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-[#FAF8F4] hover:bg-[#FDF8EC] border border-[#E8E2D5] hover:border-[#E6D3A3] text-xs font-bold text-[#111827] cursor-pointer transition-colors"
                >
                  {isAr ? gov.nameAr : gov.nameEn || gov.nameAr}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Mandatory Non-Intermediary Legal Notice */}
      <SaghaLegalBanner />
    </div>
  );
};
