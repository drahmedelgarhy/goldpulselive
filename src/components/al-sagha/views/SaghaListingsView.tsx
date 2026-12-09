import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Heart,
  Phone,
  MessageCircle,
  Share2,
  Flag,
  MapPin,
  Clock,
  Eye,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  ArrowLeft,
  Coins,
  CheckCircle2,
  Image as ImageIcon,
  Plus,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import {
  SaghaBootstrapData,
  SaghaEntityType,
  SaghaListing,
  saghaService,
} from '../../../services/saghaService';
import {
  SaghaListingCard,
  SaghaLegalBanner,
  SaghaPagination,
  useSaghaLiveGold,
  formatSaghaPrice,
  formatSaghaWeight,
  formatSaghaKarat,
  formatSaghaRelativeDate,
  resolveLocationNames,
  syncSaghaUrlQuery,
} from '../SaghaSharedComponents';
import { updateHeadMetaData } from '../../../utils/seo';
import { buildLocalizedPath } from '../../../utils/localeUrl';

export const SaghaListingsBrowseView: React.FC<{
  bootstrap: SaghaBootstrapData | null;
  queryString?: string;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onNavigatePath: (path: string) => void;
}> = ({ bootstrap, queryString, favoriteKeys, onToggleFavorite, onNavigatePath }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const initialParams = useMemo(() => new URLSearchParams(queryString || ''), [queryString]);

  const [q, setQ] = useState(initialParams.get('q') || '');
  const [categoryId, setCategoryId] = useState(initialParams.get('category') || '');
  const [karat, setKarat] = useState(initialParams.get('karat') || '');
  const [governorateId, setGovernorateId] = useState(initialParams.get('governorate') || '');
  const [cityId, setCityId] = useState(initialParams.get('city') || '');
  const [districtId, setDistrictId] = useState(initialParams.get('district') || '');
  const [minWeight, setMinWeight] = useState(initialParams.get('minWeight') || '');
  const [maxWeight, setMaxWeight] = useState(initialParams.get('maxWeight') || '');
  const [minPrice, setMinPrice] = useState(initialParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(initialParams.get('maxPrice') || '');
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(initialParams.get('page') || 1));

  const [listings, setListings] = useState<SaghaListing[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  useEffect(() => {
    const usp = new URLSearchParams(queryString || '');
    setQ(usp.get('q') || '');
    setCategoryId(usp.get('category') || '');
    setKarat(usp.get('karat') || '');
    setGovernorateId(usp.get('governorate') || '');
    setCityId(usp.get('city') || '');
    setDistrictId(usp.get('district') || '');
    setPage(Number(usp.get('page') || 1));
  }, [queryString]);

  useEffect(() => {
    const canonicalPath = buildLocalizedPath('/al-sagha/used-gold', language);
    updateHeadMetaData({
      title: isAr
        ? 'سوق الذهب المستعمل في مصر – خواتم، غوايش، سبائك وجنيهات | الصاغة'
        : 'Pre-Owned Gold Classifieds in Egypt – Rings, Bangles & Bars | Al-Sagha',
      description: isAr
        ? 'تصفح أحدث إعلانات الذهب المستعمل للبيع في مصر مصنفة حسب العيار (24، 21، 18)، الوزن بالجرام، والمحافظة مع مقارنة استرشادية بسعر الذهب اللحظي.'
        : 'Browse moderated pre-owned gold listings across Egyptian governorates filtered by karat, weight, and asking price.',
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
            item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha', language)}`,
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: isAr ? 'الذهب المستعمل' : 'Used Gold',
            item: `https://goldpulselive.com${canonicalPath}`,
          },
        ],
      },
    });
  }, [isAr, language]);

  const selectedGovernorate = useMemo(
    () =>
      bootstrap?.governorates.find((g) => g.id === governorateId || g.slug === governorateId) ||
      null,
    [bootstrap, governorateId]
  );

  const selectedCity = useMemo(
    () =>
      selectedGovernorate?.cities.find((c) => c.id === cityId || c.slug === cityId) || null,
    [selectedGovernorate, cityId]
  );

  const loadListings = async (targetPage = page) => {
    syncSaghaUrlQuery({
      q: q.trim() || undefined,
      category: categoryId || undefined,
      karat: karat || undefined,
      governorate: governorateId || undefined,
      city: cityId || undefined,
      district: districtId || undefined,
      minWeight: minWeight || undefined,
      maxWeight: maxWeight || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      sort,
      page: targetPage,
    });
    setLoading(true);
    try {
      const res = await saghaService.getListings({
        q: q.trim() || undefined,
        category: categoryId || undefined,
        categoryId: categoryId || undefined,
        karat: karat || undefined,
        governorate: governorateId || undefined,
        governorateId: governorateId || undefined,
        city: cityId || undefined,
        cityId: cityId || undefined,
        district: districtId || undefined,
        districtId: districtId || undefined,
        minWeight: minWeight || undefined,
        maxWeight: maxWeight || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        sort,
        page: targetPage,
        limit: 12,
      });
      setListings(res.listings);
      setPagination(res.pagination);
    } catch {
      setListings([]);
      setPagination({ page: 1, totalPages: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadListings(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryId, karat, governorateId, cityId, districtId, sort, page]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    void loadListings(1);
  };

  const handleResetFilters = () => {
    setQ('');
    setCategoryId('');
    setKarat('');
    setGovernorateId('');
    setCityId('');
    setDistrictId('');
    setMinWeight('');
    setMaxWeight('');
    setMinPrice('');
    setMaxPrice('');
    setSort('newest');
    setPage(1);
    onNavigatePath('/al-sagha/used-gold');
  };

  return (
    <div className="space-y-6">
      {/* Header & Primary Filter Card */}
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
              {t('alsagha.nav.usedGold')}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {t('alsagha.home.usedGoldSub')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/sell')}
            className="al-sagha-btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{t('alsagha.nav.addListing')}</span>
          </button>
        </div>

        {/* Search + Quick Filters */}
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('alsagha.hero.searchPlaceholder')}
                className="al-sagha-input ps-10"
              />
            </div>

            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select md:w-48"
            >
              <option value="newest">{t('alsagha.filters.sortNewest')}</option>
              <option value="price_asc">{t('alsagha.filters.sortPriceAsc')}</option>
              <option value="price_desc">{t('alsagha.filters.sortPriceDesc')}</option>
              <option value="weight_desc">{t('alsagha.filters.sortWeightDesc')}</option>
              <option value="most_viewed">{t('alsagha.filters.sortMostViewed')}</option>
            </select>

            <button
              type="button"
              onClick={() => setFiltersExpanded(!filtersExpanded)}
              className="al-sagha-btn-secondary md:hidden text-xs"
            >
              <SlidersHorizontal className="w-4 h-4" />
              <span>{isAr ? 'خيارات الفلترة المتقدمة' : 'Advanced Filters'}</span>
            </button>

            <button type="submit" className="al-sagha-btn-primary px-5 text-sm">
              {t('alsagha.hero.searchBtn')}
            </button>
          </div>

          {/* Grid of Cascading Filters */}
          <div
            className={`${
              filtersExpanded ? 'grid' : 'hidden md:grid'
            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[#F2EDE2]`}
          >
            {/* Category */}
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select text-xs"
            >
              <option value="">{t('alsagha.filters.allCategories')}</option>
              {(bootstrap?.categories || []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {isAr ? cat.nameAr : cat.nameEn || cat.nameAr}
                </option>
              ))}
            </select>

            {/* Karat */}
            <select
              value={karat}
              onChange={(e) => {
                setKarat(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select text-xs"
            >
              <option value="">{t('alsagha.filters.allKarats')}</option>
              {[24, 22, 21, 18, 14].map((k) => (
                <option key={k} value={String(k)}>
                  {formatSaghaKarat(k, isAr)}
                </option>
              ))}
            </select>

            {/* Governorate */}
            <select
              value={governorateId}
              onChange={(e) => {
                setGovernorateId(e.target.value);
                setCityId('');
                setDistrictId('');
                setPage(1);
              }}
              className="al-sagha-select text-xs"
            >
              <option value="">{t('alsagha.filters.allGovernorates')}</option>
              {(bootstrap?.governorates || []).map((gov) => (
                <option key={gov.id} value={gov.id}>
                  {isAr ? gov.nameAr : gov.nameEn || gov.nameAr}
                </option>
              ))}
            </select>

            {/* City */}
            <select
              value={cityId}
              disabled={!selectedGovernorate}
              onChange={(e) => {
                setCityId(e.target.value);
                setDistrictId('');
                setPage(1);
              }}
              className="al-sagha-select text-xs disabled:opacity-55"
            >
              <option value="">{t('alsagha.filters.allCities')}</option>
              {(selectedGovernorate?.cities || []).map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {isAr ? ct.nameAr : ct.nameEn || ct.nameAr}
                </option>
              ))}
            </select>

            {/* District */}
            <select
              value={districtId}
              disabled={!selectedCity}
              onChange={(e) => {
                setDistrictId(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select text-xs disabled:opacity-55"
            >
              <option value="">{t('alsagha.filters.allDistricts')}</option>
              {(selectedCity?.districts || []).map((dist) => (
                <option key={dist.id} value={dist.id}>
                  {isAr ? dist.nameAr : dist.nameEn || dist.nameAr}
                </option>
              ))}
            </select>

            {/* Weight & Price Ranges */}
            <input
              type="number"
              min="0"
              step="0.1"
              value={minWeight}
              onChange={(e) => setMinWeight(e.target.value)}
              placeholder={t('alsagha.filters.minWeight')}
              className="al-sagha-input text-xs al-sagha-num"
            />
            <input
              type="number"
              min="0"
              step="0.1"
              value={maxWeight}
              onChange={(e) => setMaxWeight(e.target.value)}
              placeholder={t('alsagha.filters.maxWeight')}
              className="al-sagha-input text-xs al-sagha-num"
            />
            <input
              type="number"
              min="0"
              step="100"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder={t('alsagha.filters.minPrice')}
              className="al-sagha-input text-xs al-sagha-num"
            />
            <input
              type="number"
              min="0"
              step="100"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder={t('alsagha.filters.maxPrice')}
              className="al-sagha-input text-xs al-sagha-num"
            />

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="al-sagha-btn-secondary text-xs flex-1"
              >
                {t('alsagha.filters.applyFilters')}
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="al-sagha-btn-secondary text-xs px-3"
                title={t('alsagha.filters.resetFilters')}
              >
                <RotateCcw className="w-4 h-4 text-[#6B7280]" />
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs font-bold text-[#4B5563] px-1 al-sagha-num">
        <span>{t('alsagha.filters.resultsCount', { count: pagination.total })}</span>
      </div>

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <div key={n} className="al-sagha-card h-72 al-sagha-skeleton" />
          ))}
        </div>
      ) : listings.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {listings.map((item) => (
              <SaghaListingCard
                key={item.id}
                listing={item}
                bootstrap={bootstrap}
                isFavorited={favoriteKeys.has(`listing:${item.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('listing', id)}
                onOpen={(slug) => onNavigatePath(`/al-sagha/used-gold/${slug}`)}
              />
            ))}
          </div>
          <SaghaPagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            onPageChange={(next) => setPage(next)}
          />
        </>
      ) : (
        <div className="al-sagha-card p-10 text-center space-y-3">
          <Coins className="w-10 h-10 text-[#B8860B] mx-auto" />
          <h3 className="text-base font-extrabold text-[#111827]">
            {t('alsagha.home.emptyListingsTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-[#6B7280] max-w-md mx-auto">
            {t('alsagha.home.emptyListingsDesc')}
          </p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={handleResetFilters}
              className="al-sagha-btn-secondary text-xs"
            >
              {t('alsagha.filters.resetFilters')}
            </button>
            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/sell')}
              className="al-sagha-btn-primary text-xs"
            >
              {t('alsagha.nav.addListing')}
            </button>
          </div>
        </div>
      )}

      <SaghaLegalBanner />
    </div>
  );
};

export const SaghaListingDetailView: React.FC<{
  slug: string;
  bootstrap: SaghaBootstrapData | null;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onReport: (target: { entityType: SaghaEntityType; entityId: string; title: string }) => void;
  onNavigatePath: (path: string) => void;
}> = ({ slug, bootstrap, favoriteKeys, onToggleFavorite, onReport, onNavigatePath }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const liveGold = useSaghaLiveGold();
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const [listing, setListing] = useState<SaghaListing | null>(null);
  const [related, setRelated] = useState<SaghaListing[]>([]);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setSelectedImageIdx(0);
    saghaService
      .getListingBySlugOrId(slug)
      .then((res) => {
        if (!mounted) return;
        setListing(res.listing);
        setRelated(res.related || []);
        if (res.listing?.id) {
          saghaService.trackEvent('listing', res.listing.id, 'view');
        }
      })
      .catch(() => {
        if (mounted) setListing(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!listing) return;
    const canonicalPath = buildLocalizedPath(`/al-sagha/used-gold/${listing.slug}`, language);
    const loc = resolveLocationNames(listing, bootstrap, isAr);
    updateHeadMetaData({
      title: `${listing.title} – ${formatSaghaKarat(listing.karat, isAr)} (${formatSaghaWeight(
        listing.weightGrams,
        isAr
      )}) | ${isAr ? 'الصاغة' : 'Al-Sagha'}`,
      description:
        listing.description?.slice(0, 155) ||
        `${listing.title} - ${loc.summary} - ${formatSaghaPrice(listing.askingPriceEgp, isAr)}`,
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      ogImage: listing.primaryImageUrl || undefined,
      lang: language,
      jsonLd: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: 'GoldPulse Live', item: 'https://goldpulselive.com/' },
            {
              '@type': 'ListItem',
              position: 2,
              name: isAr ? 'الصاغة' : 'Al-Sagha',
              item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 3,
              name: isAr ? 'الذهب المستعمل' : 'Used Gold',
              item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha/used-gold', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: listing.title,
              item: `https://goldpulselive.com${canonicalPath}`,
            },
          ],
        },
        {
          '@type': 'Product',
          name: listing.title,
          description: listing.description,
          image: listing.images.map((i) => i.url),
          offers: {
            '@type': 'Offer',
            priceCurrency: 'EGP',
            price: listing.askingPriceEgp,
            availability:
              listing.status === 'sold'
                ? 'https://schema.org/SoldOut'
                : 'https://schema.org/InStock',
          },
        },
      ],
    });
  }, [listing, bootstrap, isAr, language]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="al-sagha-card h-96 al-sagha-skeleton" />
      </div>
    );
  }

  if (!listing || !listing.id) {
    return (
      <div className="al-sagha-card p-10 text-center space-y-4">
        <Coins className="w-10 h-10 text-[#6B7280] mx-auto" />
        <p className="text-base font-extrabold text-[#111827]">{t('alsagha.listing.notFound')}</p>
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/used-gold')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.usedGold')}</span>
        </button>
      </div>
    );
  }

  const gallery =
    listing.images.length > 0
      ? listing.images.map((i) => i.url)
      : listing.primaryImageUrl
      ? [listing.primaryImageUrl]
      : [];
  const activeImg = gallery[selectedImageIdx] || gallery[0] || '';
  const loc = resolveLocationNames(listing, bootstrap, isAr);
  const isFav = favoriteKeys.has(`listing:${listing.id}`);

  // Live non-binding reference melt value calculation
  const karatBuyRate = liveGold.getBuyRateForKarat(listing.karat);
  const referenceMeltEgp =
    karatBuyRate > 0 && listing.weightGrams > 0
      ? Math.round(karatBuyRate * listing.weightGrams)
      : 0;
  const meltDiffEgp = referenceMeltEgp > 0 ? listing.askingPriceEgp - referenceMeltEgp : 0;

  const cleanWhatsappDigits = (listing.whatsapp || listing.phone || '').replace(/[^0-9]/g, '');
  const normalizedWhatsapp = cleanWhatsappDigits.startsWith('01')
    ? `2${cleanWhatsappDigits}`
    : cleanWhatsappDigits;

  const handleShare = async () => {
    saghaService.trackEvent('listing', listing.id, 'share_click');
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: listing.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  const conditionKey = `alsagha.conditions.${listing.condition}`;
  const conditionLabel = t(conditionKey, { defaultValue: listing.condition });

  return (
    <div className="space-y-6">
      {/* Breadcrumb Back Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/used-gold')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.usedGold')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite('listing', listing.id)}
            className="al-sagha-btn-secondary text-xs"
          >
            <Heart
              className={`w-4 h-4 ${isFav ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#4B5563]'}`}
            />
            <span>
              {isFav ? t('alsagha.listing.savedFavorite') : t('alsagha.listing.saveFavorite')}
            </span>
          </button>

          <button type="button" onClick={handleShare} className="al-sagha-btn-secondary text-xs">
            {copied ? (
              <CheckCircle2 className="w-4 h-4 text-[#047857]" />
            ) : (
              <Share2 className="w-4 h-4 text-[#1E40AF]" />
            )}
            <span>{copied ? t('alsagha.listing.copiedLink') : t('alsagha.listing.share')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              onReport({ entityType: 'listing', entityId: listing.id, title: listing.title })
            }
            className="al-sagha-btn-secondary text-xs text-[#B91C1C]"
          >
            <Flag className="w-4 h-4" />
            <span>{t('alsagha.listing.reportListing')}</span>
          </button>
        </div>
      </div>

      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Image Gallery + Description (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          <div className="al-sagha-card overflow-hidden">
            <div className="aspect-[4/3] bg-[#F4F0E8] flex items-center justify-center overflow-hidden">
              {activeImg ? (
                <img
                  src={activeImg}
                  alt={listing.title}
                  className="w-full h-full object-contain bg-[#FAF8F4]"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-[#6B7280]">
                  <ImageIcon className="w-12 h-12 text-[#C9A24B]" />
                  <span className="text-xs font-bold">{formatSaghaKarat(listing.karat, isAr)}</span>
                </div>
              )}
            </div>

            {gallery.length > 1 && (
              <div className="p-3 bg-[#FFFFFF] border-t border-[#E8E2D5] flex items-center gap-2 overflow-x-auto">
                {gallery.map((img, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => setSelectedImageIdx(i)}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                      i === selectedImageIdx ? 'border-[#B8860B]' : 'border-[#E8E2D5]'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Description Card */}
          <div className="al-sagha-card p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-extrabold text-[#111827]">
              {t('alsagha.sellForm.fieldDescription')}
            </h2>
            <p className="text-sm text-[#4B5563] whitespace-pre-line leading-relaxed">
              {listing.description || listing.title}
            </p>

            {/* Optional Map Location */}
            <div className="pt-4 border-t border-[#F2EDE2] space-y-3">
              <div className="flex items-start gap-2 text-sm text-[#111827] font-bold">
                <MapPin className="w-4.5 h-4.5 text-[#B8860B] shrink-0 mt-0.5" />
                <div>
                  <div>{[loc.gov, loc.city, loc.district].filter(Boolean).join(' – ')}</div>
                  {listing.detailedAddress && (
                    <div className="text-xs text-[#6B7280] font-normal mt-0.5">
                      {listing.detailedAddress}
                    </div>
                  )}
                </div>
              </div>

              {listing.latitude !== null &&
                listing.latitude !== undefined &&
                listing.longitude !== null &&
                listing.longitude !== undefined && (
                  <div className="rounded-xl overflow-hidden border border-[#E8E2D5]">
                    <iframe
                      title="Listing Location Map"
                      src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                        listing.longitude - 0.008
                      }%2C${listing.latitude - 0.006}%2C${listing.longitude + 0.008}%2C${
                        listing.latitude + 0.006
                      }&layer=mapnik&marker=${listing.latitude}%2C${listing.longitude}`}
                      className="w-full h-52 border-0"
                      loading="lazy"
                    />
                    <div className="px-3 py-2 bg-[#FAF8F4] border-t border-[#E8E2D5] flex items-center justify-end">
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${listing.latitude}&mlon=${listing.longitude}#map=16/${listing.latitude}/${listing.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-[#1E40AF] inline-flex items-center gap-1 hover:underline"
                      >
                        <span>{t('alsagha.listing.openMap')}</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                )}
            </div>
          </div>
        </div>

        {/* Pricing, Reference Melt Comparison & Direct Contact (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          <div className="al-sagha-card p-5 sm:p-6 space-y-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold al-sagha-num">
                  {formatSaghaKarat(listing.karat, isAr)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-[#E8E2D5] text-[#111827] text-xs font-extrabold al-sagha-num">
                  {formatSaghaWeight(listing.weightGrams, isAr)}
                </span>
                {listing.status === 'sold' && (
                  <span className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
                    {t('alsagha.workspace.statusSold')}
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-[#111827] leading-snug">
                {listing.title}
              </h1>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B7280] al-sagha-num">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  <span>
                    {formatSaghaRelativeDate(listing.publishedAt || listing.createdAt, isAr)}
                  </span>
                </span>
                <span className="flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" />
                  <span>{t('alsagha.listing.viewsCount', { count: listing.viewsCount })}</span>
                </span>
              </div>
            </div>

            {/* Asking Price */}
            <div className="p-4 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] space-y-1">
              <span className="text-xs font-bold text-[#6B7280]">
                {t('alsagha.listing.askingPrice')}
              </span>
              <div className="text-2xl sm:text-3xl font-black text-[#B8860B] al-sagha-num">
                {formatSaghaPrice(listing.askingPriceEgp, isAr)}
              </div>
              {listing.makingFeeEgp ? (
                <div className="text-xs text-[#4B5563] al-sagha-num">
                  {t('alsagha.listing.makingFee')}: {formatSaghaPrice(listing.makingFeeEgp, isAr)} /{' '}
                  {t('alsagha.ticker.gram')}
                </div>
              ) : null}
            </div>

            {/* Specs Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5]">
                <span className="text-[#6B7280] block">{t('alsagha.listing.condition')}</span>
                <span className="font-extrabold text-[#111827] mt-0.5 block">{conditionLabel}</span>
              </div>
              <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5]">
                <span className="text-[#6B7280] block">{t('alsagha.listing.pieceType')}</span>
                <span className="font-extrabold text-[#111827] mt-0.5 block">
                  {listing.pieceType || (isAr ? 'مشغولات ذهبية' : 'Gold Item')}
                </span>
              </div>
            </div>

            {/* Live Non-Binding Reference Gold Melt Value Comparison */}
            {referenceMeltEgp > 0 && (
              <div className="p-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] space-y-2">
                <h3 className="text-xs font-extrabold text-[#1E40AF]">
                  {t('alsagha.listing.referenceMeltBoxTitle')}
                </h3>
                <div className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-[#4B5563]">{t('alsagha.listing.referenceMeltValue')}:</span>
                  <span className="font-black text-[#111827] al-sagha-num">
                    {formatSaghaPrice(referenceMeltEgp, isAr)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#4B5563]">{t('alsagha.listing.priceDifference')}:</span>
                  <span className="font-bold text-[#1E40AF] al-sagha-num">
                    {meltDiffEgp >= 0 ? '+' : ''}
                    {formatSaghaPrice(meltDiffEgp, isAr)}
                  </span>
                </div>
                <p className="text-[11px] text-[#4B5563] leading-relaxed pt-1 border-t border-[#BFDBFE]">
                  {t('alsagha.listing.referenceMeltDisclaimer', {
                    weight: listing.weightGrams,
                    karat: listing.karat,
                  })}
                </p>
              </div>
            )}

            {/* Direct Seller Contact Buttons */}
            {listing.status !== 'sold' && (
              <div className="space-y-2.5 pt-1">
                {listing.sellerName && (
                  <div className="text-xs text-[#4B5563]">
                    <span className="font-semibold">{t('alsagha.listing.sellerInfo')}: </span>
                    <span className="font-extrabold text-[#111827]">{listing.sellerName}</span>
                  </div>
                )}

                {listing.showWhatsapp && normalizedWhatsapp ? (
                  <a
                    href={`https://wa.me/${normalizedWhatsapp}?text=${encodeURIComponent(
                      isAr
                        ? `مرحبًا، أستفسر عن إعلانك على منصة الصاغة (GoldPulse Live): ${listing.title}`
                        : `Hello, inquiring about your Al-Sagha listing: ${listing.title}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => saghaService.trackEvent('listing', listing.id, 'whatsapp_click')}
                    className="al-sagha-btn-whatsapp w-full"
                  >
                    <MessageCircle className="w-4.5 h-4.5" />
                    <span>{t('alsagha.listing.whatsappSeller')}</span>
                  </a>
                ) : null}

                {listing.showPhone && listing.phone ? (
                  <a
                    href={`tel:${listing.phone}`}
                    onClick={() => saghaService.trackEvent('listing', listing.id, 'phone_click')}
                    className="al-sagha-btn-blue w-full al-sagha-num"
                  >
                    <Phone className="w-4.5 h-4.5" />
                    <span>
                      {t('alsagha.listing.callSeller')} ({listing.phone})
                    </span>
                  </a>
                ) : (
                  !listing.showWhatsapp && (
                    <div className="p-3 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] text-xs text-center text-[#6B7280]">
                      {t('alsagha.listing.phoneHidden')}
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          {/* Safety Tips Card */}
          <div className="al-sagha-card p-5 space-y-2.5 bg-[#FFFFFF]">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-extrabold text-[#047857]">
              <ShieldAlert className="w-4.5 h-4.5 shrink-0" />
              <span>{t('alsagha.legal.safetyTipsTitle')}</span>
            </div>
            <ul className="space-y-2 text-xs text-[#4B5563] list-disc ps-4 leading-relaxed">
              <li>{t('alsagha.legal.safetyTip1')}</li>
              <li>{t('alsagha.legal.safetyTip2')}</li>
              <li>{t('alsagha.legal.safetyTip3')}</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Related Listings */}
      {related.length > 0 && (
        <section className="space-y-4 pt-2">
          <h2 className="text-lg font-black text-[#111827]">
            {isAr ? 'إعلانات مشابهة في سوق الصاغة' : 'Similar Listings'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {related.slice(0, 4).map((item) => (
              <SaghaListingCard
                key={item.id}
                listing={item}
                bootstrap={bootstrap}
                isFavorited={favoriteKeys.has(`listing:${item.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('listing', id)}
                onOpen={(s) => onNavigatePath(`/al-sagha/used-gold/${s}`)}
              />
            ))}
          </div>
        </section>
      )}

      <SaghaLegalBanner />
    </div>
  );
};
