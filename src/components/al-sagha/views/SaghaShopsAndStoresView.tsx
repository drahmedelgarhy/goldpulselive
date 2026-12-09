import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  Building2,
  Store,
  ShieldCheck,
  MapPin,
  Phone,
  MessageCircle,
  Globe,
  Clock,
  Heart,
  Share2,
  Flag,
  ExternalLink,
  CheckCircle2,
  Coins,
  ArrowRight,
  ArrowLeft,
  AlertCircle,
  Plus,
  RotateCcw,
  Pin,
  Megaphone,
  Calculator,
  SlidersHorizontal,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import {
  SaghaBootstrapData,
  SaghaCategory,
  SaghaEntityType,
  SaghaPriceBreakdown,
  SaghaProduct,
  SaghaShop,
  saghaService,
} from '../../../services/saghaService';
import {
  SaghaShopCard,
  SaghaProductCard,
  SaghaLegalBanner,
  SaghaPagination,
  formatSaghaPrice,
  formatSaghaWeight,
  formatSaghaKarat,
  resolveLocationNames,
  useSaghaLiveGold,
  renderProductStockBadge,
  syncSaghaUrlQuery,
} from '../SaghaSharedComponents';
import { updateHeadMetaData } from '../../../utils/seo';
import { buildLocalizedPath } from '../../../utils/localeUrl';

// ============================================================================
// 1. SHOPS & STORES DIRECTORY VIEW (/al-sagha/shops & /al-sagha/stores)
// ============================================================================

export const SaghaShopsDirectoryView: React.FC<{
  storesOnly?: boolean;
  bootstrap: SaghaBootstrapData | null;
  queryString?: string;
  onNavigatePath: (path: string) => void;
}> = ({ storesOnly = false, bootstrap, queryString, onNavigatePath }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const initialParams = useMemo(() => new URLSearchParams(queryString || ''), [queryString]);
  const [q, setQ] = useState(initialParams.get('q') || '');
  const [governorateId, setGovernorateId] = useState(initialParams.get('governorate') || '');
  const [cityId, setCityId] = useState(initialParams.get('city') || '');
  const [districtId, setDistrictId] = useState(initialParams.get('district') || '');
  const [verifiedOnly, setVerifiedOnly] = useState(
    initialParams.get('verified') === '1' || initialParams.get('verifiedOnly') === '1'
  );
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(initialParams.get('page') || 1));

  const [shops, setShops] = useState<SaghaShop[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const usp = new URLSearchParams(queryString || '');
    setQ(usp.get('q') || '');
    setGovernorateId(usp.get('governorate') || '');
    setCityId(usp.get('city') || '');
    setDistrictId(usp.get('district') || '');
    setVerifiedOnly(usp.get('verified') === '1' || usp.get('verifiedOnly') === '1');
    setSort(usp.get('sort') || 'newest');
    setPage(Number(usp.get('page') || 1));
  }, [queryString]);

  useEffect(() => {
    const baseRoute = storesOnly ? '/al-sagha/stores' : '/al-sagha/shops';
    const canonicalPath = buildLocalizedPath(baseRoute, language);
    updateHeadMetaData({
      title: storesOnly
        ? isAr
          ? 'المتاجر الإلكترونية لمحلات الذهب في مصر | الصاغة'
          : 'Online Gold & Jewelry Stores in Egypt | Al-Sagha'
        : isAr
        ? 'دليل محلات الذهب والصاغة في مصر – العناوين وأرقام التواصل | الصاغة'
        : 'Egypt Gold & Jewelry Shops Directory | Al-Sagha',
      description: isAr
        ? 'ابحث في دليل محلات الذهب والمجوهرات المسجلة والموثقة في القاهرة والجيزة والإسكندرية وكافة محافظات مصر.'
        : 'Find registered and commercially verified gold and jewelry shops across all Egyptian governorates.',
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      lang: language,
    });
  }, [storesOnly, isAr, language]);

  const selectedGov = useMemo(
    () =>
      bootstrap?.governorates.find((g) => g.id === governorateId || g.slug === governorateId) ||
      null,
    [bootstrap, governorateId]
  );

  const selectedCity = useMemo(
    () => selectedGov?.cities.find((c) => c.id === cityId || c.slug === cityId) || null,
    [selectedGov, cityId]
  );

  const fetchList = async (targetPage = page) => {
    syncSaghaUrlQuery({
      q: q.trim() || undefined,
      governorate: governorateId || undefined,
      city: cityId || undefined,
      district: districtId || undefined,
      verifiedOnly: verifiedOnly || undefined,
      sort,
      page: targetPage,
    });
    setLoading(true);
    try {
      const params = {
        q: q.trim() || undefined,
        governorate: governorateId || undefined,
        governorateId: governorateId || undefined,
        city: cityId || undefined,
        cityId: cityId || undefined,
        district: districtId || undefined,
        districtId: districtId || undefined,
        verified: verifiedOnly ? '1' : undefined,
        verifiedOnly: verifiedOnly ? '1' : undefined,
        sort,
        page: targetPage,
        limit: 12,
      };
      if (storesOnly) {
        const res = await saghaService.getStores(params);
        setShops(res.stores);
        setPagination(res.pagination);
      } else {
        const res = await saghaService.getShops(params);
        setShops(res.shops);
        setPagination(res.pagination);
      }
    } catch {
      setShops([]);
      setPagination({ page: 1, totalPages: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchList(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storesOnly, governorateId, cityId, districtId, verifiedOnly, sort, page]);

  const handleReset = () => {
    setQ('');
    setGovernorateId('');
    setCityId('');
    setDistrictId('');
    setVerifiedOnly(false);
    setSort('newest');
    setPage(1);
    onNavigatePath(storesOnly ? '/al-sagha/stores' : '/al-sagha/shops');
  };

  return (
    <div className="space-y-6">
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
              {storesOnly ? t('alsagha.home.storesSectionTitle') : t('alsagha.shop.directoryTitle')}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {storesOnly ? t('alsagha.home.storesSectionSub') : t('alsagha.shop.directorySub')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/register-shop')}
            className="al-sagha-btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{t('alsagha.nav.registerShop')}</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void fetchList(1);
          }}
          className="space-y-3"
        >
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={isAr ? 'ابحث باسم المحل أو المنطقة...' : 'Search shop name...'}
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
              <option value="most_viewed">{t('alsagha.filters.sortMostViewed')}</option>
            </select>

            <button type="submit" className="al-sagha-btn-primary px-6 text-sm">
              {t('alsagha.hero.searchBtn')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-[#F2EDE2]">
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
              {(bootstrap?.governorates || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {isAr ? g.nameAr : g.nameEn || g.nameAr}
                </option>
              ))}
            </select>

            <select
              value={cityId}
              disabled={!selectedGov}
              onChange={(e) => {
                setCityId(e.target.value);
                setDistrictId('');
                setPage(1);
              }}
              className="al-sagha-select text-xs disabled:opacity-55"
            >
              <option value="">{t('alsagha.filters.allCities')}</option>
              {(selectedGov?.cities || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {isAr ? c.nameAr : c.nameEn || c.nameAr}
                </option>
              ))}
            </select>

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
              {(selectedCity?.districts || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {isAr ? d.nameAr : d.nameEn || d.nameAr}
                </option>
              ))}
            </select>

            <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 text-xs font-bold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-[#047857]"
              />
              <span>{t('alsagha.filters.verifiedOnly')}</span>
            </label>

            <button type="button" onClick={handleReset} className="al-sagha-btn-secondary text-xs">
              <RotateCcw className="w-4 h-4" />
              <span>{t('alsagha.filters.resetFilters')}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="flex items-center justify-between text-xs font-bold text-[#4B5563] px-1 al-sagha-num">
        <span>{t('alsagha.filters.resultsCount', { count: pagination.total })}</span>
        {storesOnly && (
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/products')}
            className="text-[#1E40AF] hover:underline cursor-pointer"
          >
            {isAr ? 'تصفح جميع منتجات المتاجر ←' : 'Browse All Store Products →'}
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="al-sagha-card h-64 al-sagha-skeleton" />
          ))}
        </div>
      ) : shops.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {shops.map((shop) => (
              <SaghaShopCard
                key={shop.id}
                shop={shop}
                bootstrap={bootstrap}
                onOpen={(s) =>
                  onNavigatePath(
                    storesOnly
                      ? `/al-sagha/stores/${shop.storeSlug || s}`
                      : `/al-sagha/shops/${s}`
                  )
                }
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
          {storesOnly ? (
            <Store className="w-10 h-10 text-[#1E40AF] mx-auto" />
          ) : (
            <Building2 className="w-10 h-10 text-[#1E40AF] mx-auto" />
          )}
          <h3 className="text-base font-extrabold text-[#111827]">
            {storesOnly ? t('alsagha.home.emptyStoresTitle') : t('alsagha.home.emptyShopsTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-[#6B7280] max-w-md mx-auto">
            {storesOnly ? t('alsagha.home.emptyStoresDesc') : t('alsagha.home.emptyShopsDesc')}
          </p>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/register-shop')}
              className="al-sagha-btn-primary text-xs sm:text-sm"
            >
              {t('alsagha.nav.registerShop')}
            </button>
          </div>
        </div>
      )}

      <SaghaLegalBanner />
    </div>
  );
};

// ============================================================================
// 2. FREE DIRECTORY SHOP PROFILE VIEW (/al-sagha/shops/:slug)
// ============================================================================

export const SaghaShopProfileView: React.FC<{
  slug: string;
  isStoreMode?: boolean;
  bootstrap: SaghaBootstrapData | null;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onReport: (target: { entityType: SaghaEntityType; entityId: string; title: string }) => void;
  onNavigatePath: (path: string) => void;
}> = ({
  slug,
  bootstrap,
  favoriteKeys,
  onToggleFavorite,
  onReport,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const [shop, setShop] = useState<SaghaShop | null>(null);
  const [products, setProducts] = useState<SaghaProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    saghaService
      .getShopBySlugOrId(slug)
      .then((res) => {
        if (!mounted) return;
        setShop(res.shop);
        setProducts(res.products || []);
        if (res.shop?.id) {
          saghaService.trackEvent('shop', res.shop.id, 'view');
        }
      })
      .catch(() => {
        if (mounted) setShop(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (!shop) return;
    const displayName = isAr ? shop.nameAr : shop.nameEn || shop.nameAr;
    const loc = resolveLocationNames(shop, bootstrap, isAr);
    const canonicalPath = buildLocalizedPath(`/al-sagha/shops/${shop.slug}`, language);

    updateHeadMetaData({
      title: `${displayName} – ${loc.summary} | ${isAr ? 'دليل محلات الصاغة' : 'Al-Sagha Shops'}`,
      description:
        shop.descriptionAr?.slice(0, 155) ||
        `${displayName} - ${loc.summary} - ${t('alsagha.shop.directoryTitle')}`,
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      ogImage: shop.coverUrl || shop.logoUrl || undefined,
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
              name: isAr ? 'دليل المحلات' : 'Gold Shops',
              item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha/shops', language)}`,
            },
            {
              '@type': 'ListItem',
              position: 4,
              name: displayName,
              item: `https://goldpulselive.com${canonicalPath}`,
            },
          ],
        },
        {
          '@type': 'JewelryStore',
          name: displayName,
          description: shop.descriptionAr || shop.descriptionEn || undefined,
          image: shop.logoUrl || shop.coverUrl || undefined,
          telephone: shop.phone || undefined,
          address: {
            '@type': 'PostalAddress',
            addressLocality: loc.city || loc.gov,
            addressRegion: loc.gov,
            streetAddress: shop.address || loc.district,
            addressCountry: 'EG',
          },
          ...(shop.latitude && shop.longitude
            ? {
                geo: {
                  '@type': 'GeoCoordinates',
                  latitude: shop.latitude,
                  longitude: shop.longitude,
                },
              }
            : {}),
        },
      ],
    });
  }, [shop, bootstrap, isAr, language, t]);

  if (loading) {
    return <div className="al-sagha-card h-96 al-sagha-skeleton" />;
  }

  if (!shop || !shop.id) {
    return (
      <div className="al-sagha-card p-10 text-center space-y-4">
        <Building2 className="w-10 h-10 text-[#6B7280] mx-auto" />
        <p className="text-base font-extrabold text-[#111827]">{t('alsagha.shop.notFound')}</p>
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/shops')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.shops')}</span>
        </button>
      </div>
    );
  }

  const displayName = isAr ? shop.nameAr : shop.nameEn || shop.nameAr;
  const loc = resolveLocationNames(shop, bootstrap, isAr);
  const isVerified = shop.verification_status === 'verified';
  const isFav = favoriteKeys.has(`shop:${shop.id}`);

  const cleanWa = (shop.whatsapp || shop.phone || '').replace(/[^0-9]/g, '');
  const waNumber = cleanWa.startsWith('01') ? `2${cleanWa}` : cleanWa;

  const handleShare = async () => {
    saghaService.trackEvent('shop', shop.id, 'share_click');
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: displayName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/shops')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.shops')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite('shop', shop.id)}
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
              onReport({ entityType: 'shop', entityId: shop.id, title: displayName })
            }
            className="al-sagha-btn-secondary text-xs text-[#B91C1C]"
          >
            <Flag className="w-4 h-4" />
            <span>{t('alsagha.shop.reportShop')}</span>
          </button>
        </div>
      </div>

      <div className="al-sagha-card overflow-hidden">
        <div className="h-44 sm:h-56 bg-[#F4F0E8] border-b border-[#E8E2D5] relative overflow-hidden">
          {shop.coverUrl ? (
            <img src={shop.coverUrl} alt={displayName} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-[#FDF8EC] flex items-center justify-center">
              <Building2 className="w-16 h-16 text-[#E6D3A3]" />
            </div>
          )}
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#FFFFFF] border-2 border-[#E8E2D5] flex items-center justify-center overflow-hidden shrink-0 shadow-sm -mt-12 relative z-10">
                {shop.logoUrl ? (
                  <img src={shop.logoUrl} alt={displayName} className="w-full h-full object-cover" />
                ) : (
                  <Building2 className="w-9 h-9 text-[#B8860B]" />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-[#111827]">{displayName}</h1>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-extrabold">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{t('alsagha.shop.verifiedBadge')}</span>
                    </span>
                  )}
                  {shop.hasActiveStore && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigatePath(`/al-sagha/stores/${shop.storeSlug || shop.slug}`)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-extrabold cursor-pointer transition-colors hover:border-[#C9A24B]"
                    >
                      <Store className="w-3.5 h-3.5 shrink-0" />
                      <span>{t('alsagha.shop.visitStoreBtn')}</span>
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#B8860B]" />
                    <span>{[loc.gov, loc.city, loc.district].filter(Boolean).join(' – ')}</span>
                  </span>
                  {shop.workingHours && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>{shop.workingHours}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => saghaService.trackEvent('shop', shop.id, 'whatsapp_click')}
                  className="al-sagha-btn-whatsapp text-xs sm:text-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t('alsagha.listing.whatsappSeller')}</span>
                </a>
              )}

              {shop.phone && (
                <a
                  href={`tel:${shop.phone}`}
                  onClick={() => saghaService.trackEvent('shop', shop.id, 'phone_click')}
                  className="al-sagha-btn-secondary text-xs sm:text-sm al-sagha-num"
                >
                  <Phone className="w-4 h-4 text-[#254E7A]" />
                  <span>{shop.phone}</span>
                </a>
              )}
            </div>
          </div>

          {isVerified && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 flex items-start gap-2.5 text-xs text-[#047857]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="font-semibold leading-relaxed">
                {t('alsagha.legal.shopVerificationDisclaimer')}
              </p>
            </div>
          )}

          {(shop.descriptionAr || shop.descriptionEn) && (
            <p className="text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
              {isAr ? shop.descriptionAr : shop.descriptionEn || shop.descriptionAr}
            </p>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-[#F2EDE2]">
            <div className="space-y-2 text-xs sm:text-sm text-[#4B5563]">
              {shop.address && (
                <div>
                  <span className="font-extrabold text-[#111827]">{t('alsagha.shop.address')}: </span>
                  <span>{shop.address}</span>
                </div>
              )}
              {shop.workingHours && (
                <div>
                  <span className="font-extrabold text-[#111827]">
                    {t('alsagha.shop.workingHours')}:{' '}
                  </span>
                  <span>{shop.workingHours}</span>
                </div>
              )}
              {shop.managerName && (
                <div>
                  <span className="font-extrabold text-[#111827]">
                    {t('alsagha.shop.managerName')}:{' '}
                  </span>
                  <span>{shop.managerName}</span>
                </div>
              )}

              {(shop.socialLinks?.facebook ||
                shop.socialLinks?.instagram ||
                shop.socialLinks?.website) && (
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {shop.socialLinks.facebook && (
                    <a
                      href={shop.socialLinks.facebook}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="al-sagha-btn-secondary text-xs py-1.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#1E40AF]" />
                      <span>Facebook</span>
                    </a>
                  )}
                  {shop.socialLinks.instagram && (
                    <a
                      href={shop.socialLinks.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="al-sagha-btn-secondary text-xs py-1.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#B8860B]" />
                      <span>Instagram</span>
                    </a>
                  )}
                  {shop.socialLinks.website && (
                    <a
                      href={shop.socialLinks.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="al-sagha-btn-secondary text-xs py-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5 text-[#111827]" />
                      <span>Website</span>
                    </a>
                  )}
                </div>
              )}
            </div>

            {shop.latitude !== null &&
              shop.latitude !== undefined &&
              shop.longitude !== null &&
              shop.longitude !== undefined && (
                <div className="rounded-xl overflow-hidden border border-[#E8E2D5]">
                  <iframe
                    title="Shop Location Map"
                    src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                      shop.longitude - 0.008
                    }%2C${shop.latitude - 0.006}%2C${shop.longitude + 0.008}%2C${
                      shop.latitude + 0.006
                    }&layer=mapnik&marker=${shop.latitude}%2C${shop.longitude}`}
                    className="w-full h-48 border-0"
                    loading="lazy"
                  />
                </div>
              )}
          </div>
        </div>
      </div>

      {(shop.hasActiveStore || products.length > 0) && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-[#111827]">
              {t('alsagha.shop.storeProductsTitle')}
            </h2>
            {shop.hasActiveStore && (
              <button
                type="button"
                onClick={() => onNavigatePath(`/al-sagha/stores/${shop.storeSlug || shop.slug}`)}
                className="al-sagha-btn-blue text-xs"
              >
                <Store className="w-4 h-4" />
                <span>{t('alsagha.shop.visitStoreBtn')}</span>
              </button>
            )}
          </div>

          {products.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {products.slice(0, 8).map((prod) => (
                <SaghaProductCard
                  key={prod.id}
                  product={prod}
                  isFavorited={favoriteKeys.has(`product:${prod.id}`)}
                  onToggleFavorite={(id) => onToggleFavorite('product', id)}
                  onOpen={(s) => onNavigatePath(`/al-sagha/products/${s}`)}
                />
              ))}
            </div>
          ) : (
            <div className="al-sagha-card p-8 text-center text-xs sm:text-sm text-[#6B7280]">
              {isAr
                ? 'لم يقم المتجر بإضافة منتجات منشورة بعد.'
                : 'No products published in this storefront yet.'}
            </div>
          )}
        </section>
      )}

      {shop.gallery && shop.gallery.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-black text-[#111827]">{t('alsagha.shop.galleryTitle')}</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {shop.gallery.map((imgUrl, idx) => (
              <div
                key={idx}
                className="al-sagha-card overflow-hidden aspect-[4/3] bg-[#F4F0E8]"
              >
                <img src={imgUrl} alt="" loading="lazy" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </section>
      )}

      <SaghaLegalBanner />
    </div>
  );
};

// ============================================================================
// 3. DEDICATED RICH MERCHANT STOREFRONT VIEW (/al-sagha/stores/:slug)
// ============================================================================

export const SaghaStorefrontView: React.FC<{
  slug: string;
  queryString?: string;
  bootstrap: SaghaBootstrapData | null;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onReport: (target: { entityType: SaghaEntityType; entityId: string; title: string }) => void;
  onNavigatePath: (path: string) => void;
}> = ({
  slug,
  queryString,
  bootstrap,
  favoriteKeys,
  onToggleFavorite,
  onReport,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const initialParams = useMemo(() => new URLSearchParams(queryString || ''), [queryString]);
  const [q, setQ] = useState(initialParams.get('q') || '');
  const [categoryFilter, setCategoryFilter] = useState(initialParams.get('category') || '');
  const [karatFilter, setKaratFilter] = useState(initialParams.get('karat') || '');
  const [inStockOnly, setInStockOnly] = useState(initialParams.get('inStockOnly') === '1');
  const [sort, setSort] = useState(initialParams.get('sort') || 'featured');
  const [page, setPage] = useState(Number(initialParams.get('page') || 1));

  const [store, setStore] = useState<SaghaShop | null>(null);
  const [products, setProducts] = useState<SaghaProduct[]>([]);
  const [featuredProducts, setFeaturedProducts] = useState<SaghaProduct[]>([]);
  const [categoriesInStore, setCategoriesInStore] = useState<SaghaCategory[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadStoreData = async (targetPage = page) => {
    syncSaghaUrlQuery({
      q: q.trim() || undefined,
      category: categoryFilter || undefined,
      karat: karatFilter || undefined,
      inStockOnly: inStockOnly || undefined,
      sort: sort === 'featured' ? undefined : sort,
      page: targetPage,
    });
    setLoading(true);
    try {
      const res = await saghaService.getStoreBySlug(slug, {
        q: q.trim() || undefined,
        category: categoryFilter || undefined,
        karat: karatFilter || undefined,
        inStockOnly: inStockOnly ? '1' : undefined,
        sort: sort === 'featured' ? 'featured' : sort,
        page: targetPage,
        limit: 12,
      });
      setStore(res.store);
      // Client-side sort fallback if backend returns default order for 'featured'
      const sortedList =
        sort === 'featured'
          ? [...res.products].sort(
              (a, b) => Number(Boolean(b.isFeatured)) - Number(Boolean(a.isFeatured))
            )
          : res.products;
      setProducts(sortedList);
      setFeaturedProducts(res.featuredProducts);
      if (res.categoriesInStore.length > 0) {
        setCategoriesInStore(res.categoriesInStore);
      } else {
        const catIds = new Set(res.products.map((p) => p.categoryId).filter(Boolean));
        const derived = (bootstrap?.categories || []).filter((c) => catIds.has(c.id));
        setCategoriesInStore(derived);
      }
      setPagination(res.pagination);
    } catch {
      setStore(null);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadStoreData(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, categoryFilter, karatFilter, inStockOnly, sort, page]);

  useEffect(() => {
    if (store?.id) {
      saghaService.trackEvent('store', store.id, 'view');
    }
  }, [store?.id]);

  useEffect(() => {
    if (loading) return;
    if (!store || !store.id) {
      updateHeadMetaData({
        title: isAr ? 'المتجر غير موجود | الصاغة GoldPulse Live' : 'Storefront Not Found | نبض الذهب مباشر Al-Sagha',
        description: isAr
          ? 'المتجر المطلوب غير موجود أو لا يملك اشتراكًا نشطًا حاليًا.'
          : 'Storefront not found or does not currently have an active subscription.',
        noIndex: true,
        lang: language,
      });
      return;
    }
    const displayStoreName = isAr
      ? store.storeNameAr || store.nameAr
      : store.storeNameEn || store.nameEn || store.storeNameAr || store.nameAr;
    const loc = resolveLocationNames(store, bootstrap, isAr);
    const canonicalSlug = store.storeSlug || store.slug;
    const canonicalPath = buildLocalizedPath(`/al-sagha/stores/${canonicalSlug}`, language);

    updateHeadMetaData({
      title: `${displayStoreName} – ${loc.summary} | ${isAr ? 'متاجر الصاغة الإلكترونية' : 'Al-Sagha Stores'}`,
      description:
        (isAr ? store.storeDescriptionAr || store.descriptionAr : store.storeDescriptionEn || store.descriptionEn)?.slice(
          0,
          155
        ) || `${displayStoreName} - ${loc.summary}`,
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      ogImage: store.storeBannerUrl || store.coverUrl || store.logoUrl || undefined,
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
            name: isAr ? 'المتاجر الإلكترونية' : 'Online Stores',
            item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha/stores', language)}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: displayStoreName,
            item: `https://goldpulselive.com${canonicalPath}`,
          },
        ],
      },
    });
  }, [store, loading, bootstrap, isAr, language]);

  if (loading && !store) {
    return <div className="al-sagha-card h-96 al-sagha-skeleton" />;
  }

  if (!store || !store.id) {
    return (
      <div className="al-sagha-card p-10 text-center space-y-4">
        <Store className="w-10 h-10 text-[#6B7280] mx-auto" />
        <p className="text-base font-extrabold text-[#111827]">
          {isAr
            ? 'المتجر المطلوب غير موجود أو لا يملك اشتراكًا نشطًا حاليًا.'
            : 'Storefront not found or does not currently have an active subscription.'}
        </p>
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/stores')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.stores')}</span>
        </button>
      </div>
    );
  }

  const displayStoreName = isAr
    ? store.storeNameAr || store.nameAr
    : store.storeNameEn || store.nameEn || store.storeNameAr || store.nameAr;
  const displayDesc = isAr
    ? store.storeDescriptionAr || store.descriptionAr
    : store.storeDescriptionEn || store.descriptionEn || store.storeDescriptionAr || store.descriptionAr;
  const heroBanner = store.storeBannerUrl || store.coverUrl || '';
  const loc = resolveLocationNames(store, bootstrap, isAr);
  const isVerified = store.verification_status === 'verified';
  const isFav = favoriteKeys.has(`store:${store.id}`) || favoriteKeys.has(`shop:${store.id}`);

  const cleanWa = (store.whatsapp || store.phone || '').replace(/[^0-9]/g, '');
  const waNumber = cleanWa.startsWith('01') ? `2${cleanWa}` : cleanWa;

  const handleShare = async () => {
    saghaService.trackEvent('store', store.id, 'share_click');
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title: displayStoreName, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Navigation & Utility Actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/stores')}
            className="al-sagha-btn-secondary text-xs"
          >
            <BackArrow className="w-4 h-4" />
            <span>{t('alsagha.nav.stores')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath(`/al-sagha/shops/${store.slug}`)}
            className="al-sagha-btn-secondary text-xs"
          >
            <Building2 className="w-4 h-4 text-[#1E40AF]" />
            <span>{isAr ? 'صفحة المحل في الدليل' : 'Shop Directory Profile'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite('store', store.id)}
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
              onReport({ entityType: 'store', entityId: store.id, title: displayStoreName })
            }
            className="al-sagha-btn-secondary text-xs text-[#B91C1C]"
          >
            <Flag className="w-4 h-4" />
            <span>{isAr ? 'إبلاغ عن المتجر' : 'Report Store'}</span>
          </button>
        </div>
      </div>

      {/* Store Announcement Bar */}
      {store.storeAnnouncement && (
        <div className="rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] px-4 py-3 flex items-center gap-3 text-xs sm:text-sm font-extrabold text-[#111827]">
          <Megaphone className="w-5 h-5 text-[#B8860B] shrink-0" />
          <span>{store.storeAnnouncement}</span>
        </div>
      )}

      {/* Store Hero Header Card */}
      <div className="al-sagha-card overflow-hidden">
        <div className="h-48 sm:h-64 bg-[#F4F0E8] border-b border-[#E8E2D5] relative overflow-hidden">
          {heroBanner ? (
            <img src={heroBanner} alt={displayStoreName} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-[#FDF8EC] flex items-center justify-center">
              <Store className="w-16 h-16 text-[#E6D3A3]" />
            </div>
          )}
        </div>

        <div className="p-5 sm:p-7 space-y-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="w-20 h-20 rounded-2xl bg-[#FFFFFF] border-2 border-[#E6D3A3] flex items-center justify-center overflow-hidden shrink-0 shadow-sm -mt-12 relative z-10">
                {store.logoUrl ? (
                  <img
                    src={store.logoUrl}
                    alt={displayStoreName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Store className="w-9 h-9 text-[#B8860B]" />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
                    {displayStoreName}
                  </h1>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-extrabold">
                    <Store className="w-3.5 h-3.5 shrink-0" />
                    <span>{t('alsagha.shop.activeStoreBadge')}</span>
                  </span>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-extrabold">
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                      <span>{t('alsagha.shop.verifiedBadge')}</span>
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#B8860B]" />
                    <span>{[loc.gov, loc.city, loc.district].filter(Boolean).join(' – ')}</span>
                  </span>
                  {store.workingHours && (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#6B7280]" />
                      <span>{store.workingHours}</span>
                    </span>
                  )}
                  {store.address && <span>• {store.address}</span>}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {waNumber && (
                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => saghaService.trackEvent('store', store.id, 'whatsapp_click')}
                  className="al-sagha-btn-whatsapp text-xs sm:text-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t('alsagha.listing.whatsappSeller')}</span>
                </a>
              )}
              {store.phone && (
                <a
                  href={`tel:${store.phone}`}
                  onClick={() => saghaService.trackEvent('store', store.id, 'phone_click')}
                  className="al-sagha-btn-secondary text-xs sm:text-sm al-sagha-num"
                >
                  <Phone className="w-4 h-4 text-[#254E7A]" />
                  <span>{store.phone}</span>
                </a>
              )}
            </div>
          </div>

          {isVerified && (
            <div className="rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3 flex items-start gap-2.5 text-xs text-[#047857]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <p className="font-semibold leading-relaxed">
                {t('alsagha.legal.shopVerificationDisclaimer')}
              </p>
            </div>
          )}

          {displayDesc && (
            <p className="text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
              {displayDesc}
            </p>
          )}

          {store.latitude !== null &&
            store.latitude !== undefined &&
            store.longitude !== null &&
            store.longitude !== undefined && (
              <div className="rounded-xl overflow-hidden border border-[#E8E2D5]">
                <iframe
                  title="Store Location Map"
                  src={`https://www.openstreetmap.org/export/embed.html?bbox=${
                    store.longitude - 0.008
                  }%2C${store.latitude - 0.006}%2C${store.longitude + 0.008}%2C${
                    store.latitude + 0.006
                  }&layer=mapnik&marker=${store.latitude}%2C${store.longitude}`}
                  className="w-full h-44 border-0"
                  loading="lazy"
                />
              </div>
            )}
        </div>
      </div>

      {/* Featured / Pinned Products Showcase */}
      {featuredProducts.length > 0 && !q && !categoryFilter && !karatFilter && page === 1 && (
        <section className="al-sagha-card p-5 sm:p-6 bg-[#FDF8EC] border-[#E6D3A3] space-y-4">
          <div className="flex items-center gap-2">
            <Pin className="w-5 h-5 text-[#B8860B]" />
            <h2 className="text-base sm:text-lg font-black text-[#111827]">
              {isAr ? 'معروضات مميزة مثبتة من المتجر' : 'Featured Pinned Store Products'}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {featuredProducts.slice(0, 4).map((prod) => (
              <SaghaProductCard
                key={`feat-${prod.id}`}
                product={prod}
                isFavorited={favoriteKeys.has(`product:${prod.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('product', id)}
                onOpen={(s) => onNavigatePath(`/al-sagha/products/${s}`)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Store Catalog Filter Bar (Category Pills + Search + Karat + InStock Toggle + Sort) */}
      <div className="al-sagha-card p-5 space-y-4">
        {categoriesInStore.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('');
                setPage(1);
              }}
              className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer ${
                !categoryFilter
                  ? 'bg-[#FDF8EC] text-[#B8860B] border-[#E6D3A3]'
                  : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
              }`}
            >
              {isAr ? 'كل الأقسام' : 'All Categories'}
            </button>
            {categoriesInStore.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  setPage(1);
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-extrabold whitespace-nowrap border cursor-pointer ${
                  categoryFilter === cat.id || categoryFilter === cat.slug
                    ? 'bg-[#FDF8EC] text-[#B8860B] border-[#E6D3A3]'
                    : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
                }`}
              >
                {isAr ? cat.nameAr : cat.nameEn || cat.nameAr}
              </button>
            ))}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void loadStoreData(1);
          }}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5"
        >
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#6B7280] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={isAr ? 'ابحث داخل كتالوج المتجر...' : 'Search inside this store...'}
              className="al-sagha-input ps-10"
            />
          </div>

          <select
            value={karatFilter}
            onChange={(e) => {
              setKaratFilter(e.target.value);
              setPage(1);
            }}
            className="al-sagha-select text-xs al-sagha-num"
          >
            <option value="">{t('alsagha.filters.allKarats')}</option>
            {[24, 22, 21, 18, 14].map((k) => (
              <option key={k} value={String(k)}>
                {formatSaghaKarat(k, isAr)}
              </option>
            ))}
          </select>

          <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 text-xs font-bold text-[#111827] cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => {
                setInStockOnly(e.target.checked);
                setPage(1);
              }}
              className="w-4 h-4 accent-[#047857]"
            />
            <span>{isAr ? 'متوفر فقط' : 'In Stock Only'}</span>
          </label>

          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="al-sagha-select text-xs"
          >
            <option value="featured">{isAr ? 'المميزة أولاً' : 'Featured First'}</option>
            <option value="newest">{t('alsagha.filters.sortNewest')}</option>
            <option value="price_asc">{t('alsagha.filters.sortPriceAsc')}</option>
            <option value="price_desc">{t('alsagha.filters.sortPriceDesc')}</option>
            <option value="weight_desc">{t('alsagha.filters.sortWeightDesc')}</option>
            <option value="most_viewed">{t('alsagha.filters.sortMostViewed')}</option>
          </select>
        </form>
      </div>

      {/* Store Catalog Results */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="al-sagha-card h-68 al-sagha-skeleton" />
          ))}
        </div>
      ) : products.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {products.map((prod) => (
              <SaghaProductCard
                key={prod.id}
                product={prod}
                isFavorited={favoriteKeys.has(`product:${prod.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('product', id)}
                onOpen={(s) => onNavigatePath(`/al-sagha/products/${s}`)}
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
          <p className="text-base font-extrabold text-[#111827]">
            {isAr
              ? 'لا توجد منتجات مطابقة للفلاتر الحالية في هذا المتجر'
              : 'No matching products in this store'}
          </p>
          {(q || categoryFilter || karatFilter || inStockOnly) && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setCategoryFilter('');
                setKaratFilter('');
                setInStockOnly(false);
                setSort('featured');
                setPage(1);
              }}
              className="al-sagha-btn-secondary text-xs"
            >
              <RotateCcw className="w-4 h-4" />
              <span>{t('alsagha.filters.resetFilters')}</span>
            </button>
          )}
        </div>
      )}

      <SaghaLegalBanner />
    </div>
  );
};

// ============================================================================
// 4. PRODUCTS & BULLION BROWSE VIEW (/al-sagha/products & /al-sagha/bullion)
// ============================================================================

export const SaghaProductsBrowseView: React.FC<{
  bullionOnly?: boolean;
  bootstrap?: SaghaBootstrapData | null;
  favoriteKeys?: Set<string>;
  onToggleFavorite?: (entityType: SaghaEntityType, id: string) => void;
  queryString?: string;
  onNavigatePath: (path: string) => void;
}> = ({
  bullionOnly = false,
  bootstrap = null,
  favoriteKeys,
  onToggleFavorite,
  queryString,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const initialParams = useMemo(() => new URLSearchParams(queryString || ''), [queryString]);
  const [q, setQ] = useState(initialParams.get('q') || '');
  const [category, setCategory] = useState(initialParams.get('category') || '');
  const [pieceType, setPieceType] = useState(initialParams.get('pieceType') || '');
  const [karat, setKarat] = useState(initialParams.get('karat') || '');
  const [minWeight, setMinWeight] = useState(initialParams.get('minWeight') || '');
  const [maxWeight, setMaxWeight] = useState(initialParams.get('maxWeight') || '');
  const [minPrice, setMinPrice] = useState(initialParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(initialParams.get('maxPrice') || '');
  const [governorate, setGovernorate] = useState(initialParams.get('governorate') || '');
  const [city, setCity] = useState(initialParams.get('city') || '');
  const [verifiedOnly, setVerifiedOnly] = useState(initialParams.get('verifiedOnly') === '1');
  const [inStockOnly, setInStockOnly] = useState(
    initialParams.has('inStockOnly') ? initialParams.get('inStockOnly') !== '0' : false
  );
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(initialParams.get('page') || 1));
  const [filtersExpanded, setFiltersExpanded] = useState(false);

  const [products, setProducts] = useState<SaghaProduct[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const selectedGov = useMemo(
    () => bootstrap?.governorates.find((g) => g.id === governorate || g.slug === governorate) || null,
    [bootstrap, governorate]
  );

  useEffect(() => {
    const routePath = bullionOnly ? '/al-sagha/bullion' : '/al-sagha/products';
    const canonicalPath = buildLocalizedPath(routePath, language);
    updateHeadMetaData({
      title: bullionOnly
        ? isAr
          ? 'السبائك والجنيهات الذهبية في مصر | الصاغة'
          : 'Gold Bullion & Sovereign Coins in Egypt | Al-Sagha'
        : isAr
        ? 'منتجات متاجر الذهب في مصر | الصاغة'
        : 'Gold Store Products Catalog | Al-Sagha',
      description: isAr
        ? 'تصفح السبائك الذهبية والجنيهات والمشغولات المعروضة من المتاجر الإلكترونية النشطة على منصة الصاغة.'
        : 'Browse gold bars, sovereign coins, and jewelry from active stores on Al-Sagha.',
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      lang: language,
    });
  }, [bullionOnly, isAr, language]);

  const loadProducts = async (targetPage = page) => {
    syncSaghaUrlQuery({
      q: q.trim() || undefined,
      category: category || undefined,
      pieceType: pieceType.trim() || undefined,
      karat: karat || undefined,
      minWeight: minWeight || undefined,
      maxWeight: maxWeight || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      governorate: governorate || undefined,
      city: city || undefined,
      verifiedOnly: verifiedOnly || undefined,
      inStockOnly: inStockOnly || undefined,
      sort,
      page: targetPage,
    });
    setLoading(true);
    try {
      const params = {
        q: q.trim() || undefined,
        category: category || undefined,
        pieceType: pieceType.trim() || undefined,
        karat: karat || undefined,
        minWeight: minWeight || undefined,
        maxWeight: maxWeight || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        governorate: governorate || undefined,
        city: city || undefined,
        verifiedOnly: verifiedOnly ? '1' : undefined,
        inStockOnly: inStockOnly ? '1' : undefined,
        sort,
        page: targetPage,
        limit: 12,
      };
      const res = bullionOnly
        ? await saghaService.getBullion(params)
        : await saghaService.getProducts(params);
      setProducts(res.products);
      setPagination(res.pagination);
    } catch {
      setProducts([]);
      setPagination({ page: 1, totalPages: 1, total: 0 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProducts(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bullionOnly, category, karat, governorate, city, verifiedOnly, inStockOnly, sort, page]);

  const handleReset = () => {
    setQ('');
    setCategory('');
    setPieceType('');
    setKarat('');
    setMinWeight('');
    setMaxWeight('');
    setMinPrice('');
    setMaxPrice('');
    setGovernorate('');
    setCity('');
    setVerifiedOnly(false);
    setInStockOnly(false);
    setSort('newest');
    setPage(1);
    onNavigatePath(bullionOnly ? '/al-sagha/bullion' : '/al-sagha/products');
  };

  return (
    <div className="space-y-6">
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
            {bullionOnly ? t('alsagha.home.bullionSectionTitle') : t('alsagha.nav.products')}
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
            {bullionOnly ? t('alsagha.home.bullionSectionSub') : t('alsagha.home.storesSectionSub')}
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void loadProducts(1);
          }}
          className="space-y-3"
        >
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6B7280] absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={
                  bullionOnly
                    ? isAr
                      ? 'ابحث عن سبيكة 5 جرام، جنيه ذهب، BTC...'
                      : 'Search 5g bar, gold pound...'
                    : t('alsagha.hero.searchPlaceholder')
                }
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
              <span>{isAr ? 'خيارات الفلترة' : 'Filters'}</span>
            </button>

            <button type="submit" className="al-sagha-btn-primary px-6 text-sm">
              {t('alsagha.hero.searchBtn')}
            </button>
          </div>

          <div
            className={`${
              filtersExpanded ? 'grid' : 'hidden md:grid'
            } grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-[#F2EDE2]`}
          >
            {!bullionOnly && (
              <select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="al-sagha-select text-xs"
              >
                <option value="">{t('alsagha.filters.allCategories')}</option>
                {(bootstrap?.categories || []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {isAr ? c.nameAr : c.nameEn || c.nameAr}
                  </option>
                ))}
              </select>
            )}

            <input
              type="text"
              value={pieceType}
              onChange={(e) => setPieceType(e.target.value)}
              placeholder={isAr ? 'نوع القطعة (سبيكة، خاتم...)' : 'Piece type'}
              className="al-sagha-input text-xs"
            />

            <select
              value={karat}
              onChange={(e) => {
                setKarat(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select text-xs al-sagha-num"
            >
              <option value="">{t('alsagha.filters.allKarats')}</option>
              {[24, 22, 21, 18, 14].map((k) => (
                <option key={k} value={String(k)}>
                  {formatSaghaKarat(k, isAr)}
                </option>
              ))}
            </select>

            <select
              value={governorate}
              onChange={(e) => {
                setGovernorate(e.target.value);
                setCity('');
                setPage(1);
              }}
              className="al-sagha-select text-xs"
            >
              <option value="">{t('alsagha.filters.allGovernorates')}</option>
              {(bootstrap?.governorates || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {isAr ? g.nameAr : g.nameEn || g.nameAr}
                </option>
              ))}
            </select>

            <select
              value={city}
              disabled={!selectedGov}
              onChange={(e) => {
                setCity(e.target.value);
                setPage(1);
              }}
              className="al-sagha-select text-xs disabled:opacity-55"
            >
              <option value="">{t('alsagha.filters.allCities')}</option>
              {(selectedGov?.cities || []).map((ct) => (
                <option key={ct.id} value={ct.id}>
                  {isAr ? ct.nameAr : ct.nameEn || ct.nameAr}
                </option>
              ))}
            </select>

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

            <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 text-xs font-bold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOnly}
                onChange={(e) => {
                  setVerifiedOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-[#047857]"
              />
              <span>{t('alsagha.filters.verifiedOnly')}</span>
            </label>

            <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 text-xs font-bold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-[#047857]"
              />
              <span>{isAr ? 'المنتجات المتوفرة فقط' : 'Available In Stock Only'}</span>
            </label>

            <div className="flex items-center gap-2">
              <button type="submit" className="al-sagha-btn-secondary text-xs flex-1">
                {t('alsagha.filters.applyFilters')}
              </button>
              <button
                type="button"
                onClick={handleReset}
                className="al-sagha-btn-secondary text-xs px-3"
                title={t('alsagha.filters.resetFilters')}
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </div>

      <div className="flex items-center justify-between text-xs font-bold text-[#4B5563] px-1 al-sagha-num">
        <span>{t('alsagha.filters.resultsCount', { count: pagination.total })}</span>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="al-sagha-card h-68 al-sagha-skeleton" />
          ))}
        </div>
      ) : products.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {products.map((prod) => (
              <SaghaProductCard
                key={prod.id}
                product={prod}
                isFavorited={favoriteKeys?.has(`product:${prod.id}`)}
                onToggleFavorite={
                  onToggleFavorite ? (id) => onToggleFavorite('product', id) : undefined
                }
                onOpen={(s) => onNavigatePath(`/al-sagha/products/${s}`)}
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
            {t('alsagha.home.emptyBullionTitle')}
          </h3>
          <p className="text-xs sm:text-sm text-[#6B7280] max-w-md mx-auto">
            {t('alsagha.home.emptyBullionDesc')}
          </p>
        </div>
      )}

      <SaghaLegalBanner />
    </div>
  );
};

// ============================================================================
// 5. PRODUCT DETAIL VIEW (/al-sagha/products/:slug)
//    Multi-image thumbnail switcher + Full Transparent Price Breakdown Card
// ============================================================================

const SAGHA_GOLD_TYPE_LABELS: Record<string, { ar: string; en: string }> = {
  yellow_gold: { ar: 'ذهب أصفر', en: 'Yellow Gold' },
  white_gold: { ar: 'ذهب أبيض', en: 'White Gold' },
  rose_gold: { ar: 'روز جولد', en: 'Rose Gold' },
  bullion_24k: { ar: 'سبيكة 24', en: '24K Bullion Bar' },
  gold_coin: { ar: 'جنيه ذهب', en: 'Gold Sovereign Coin' },
};

function formatSaghaGoldTypeLabel(rawType: string, isAr: boolean): string {
  const entry = SAGHA_GOLD_TYPE_LABELS[String(rawType || '').trim()];
  if (entry) return isAr ? entry.ar : entry.en;
  return rawType;
}

export const SaghaProductDetailView: React.FC<{
  slug: string;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onReport: (target: { entityType: SaghaEntityType; entityId: string; title: string }) => void;
  onNavigatePath: (path: string) => void;
}> = ({ slug, favoriteKeys, onToggleFavorite, onReport, onNavigatePath }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const liveGold = useSaghaLiveGold();
  const BackArrow = isAr ? ArrowRight : ArrowLeft;

  const [product, setProduct] = useState<SaghaProduct | null>(null);
  const [shop, setShop] = useState<SaghaShop | undefined>(undefined);
  const [breakdown, setBreakdown] = useState<SaghaPriceBreakdown | undefined>(undefined);
  const [relatedProducts, setRelatedProducts] = useState<SaghaProduct[]>([]);
  const [selectedImgIdx, setSelectedImgIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setSelectedImgIdx(0);
    saghaService
      .getProductBySlugOrId(slug)
      .then((res) => {
        if (!mounted) return;
        setProduct(res.product);
        setShop(res.shop);
        setBreakdown(res.priceBreakdown || res.product.priceBreakdown);
        setRelatedProducts(res.relatedProducts || []);
        if (res.product?.id) {
          saghaService.trackEvent('product', res.product.id, 'view');
        }
      })
      .catch(() => {
        if (mounted) setProduct(null);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, [slug]);

  useEffect(() => {
    if (loading) return;
    if (!product || !product.id) {
      updateHeadMetaData({
        title: isAr ? 'المنتج غير موجود | الصاغة GoldPulse Live' : 'Product Not Found | نبض الذهب مباشر Al-Sagha',
        description: t('alsagha.listing.notFound'),
        noIndex: true,
        lang: language,
      });
      return;
    }

    const titleText = isAr ? product.nameAr || product.titleAr : product.nameEn || product.titleEn || product.titleAr;
    const descText =
      (isAr ? product.descriptionAr || product.descriptionEn : product.descriptionEn || product.descriptionAr)?.slice(
        0,
        155
      ) || `${titleText} — ${formatSaghaKarat(product.karat, isAr)} • ${formatSaghaWeight(product.weightGrams, isAr)}`;
    const canonicalPath = buildLocalizedPath(`/al-sagha/products/${product.slug || slug}`, language);
    const firstImg =
      (product.images && product.images.length > 0 ? product.images[0] : product.primaryImageUrl) || undefined;

    updateHeadMetaData({
      title: `${titleText} | ${isAr ? 'منتجات الصاغة GoldPulse Live' : 'Al-Sagha Products'}`,
      description: descText,
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      ogImage: firstImg,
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
            name: isAr ? 'المنتجات' : 'Products',
            item: `https://goldpulselive.com${buildLocalizedPath('/al-sagha/products', language)}`,
          },
          {
            '@type': 'ListItem',
            position: 4,
            name: titleText,
            item: `https://goldpulselive.com${canonicalPath}`,
          },
        ],
      },
    });
  }, [product, loading, slug, isAr, language, t]);

  if (loading) return <div className="al-sagha-card h-80 al-sagha-skeleton" />;

  if (!product || !product.id) {
    return (
      <div className="al-sagha-card p-10 text-center space-y-4">
        <Coins className="w-10 h-10 text-[#6B7280] mx-auto" />
        <p className="text-base font-extrabold text-[#111827]">{t('alsagha.listing.notFound')}</p>
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/products')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.products')}</span>
        </button>
      </div>
    );
  }

  const title = isAr ? product.nameAr || product.titleAr : product.nameEn || product.titleEn || product.titleAr;
  const shopName =
    (isAr ? shop?.storeNameAr || shop?.nameAr : shop?.storeNameEn || shop?.nameEn || shop?.nameAr) ||
    (isAr ? product.shopNameAr : product.shopNameEn || product.shopNameAr) ||
    '';
  const isFav = favoriteKeys.has(`product:${product.id}`);

  const gallery =
    product.images && product.images.length > 0
      ? product.images
      : product.primaryImageUrl
      ? [product.primaryImageUrl]
      : [];
  const activeImg = gallery[selectedImgIdx] || gallery[0] || '';

  const refGramRate =
    breakdown?.referenceGramPriceEgp ||
    product.referenceGoldPriceEgp ||
    liveGold.getBuyRateForKarat(product.karat);
  const pureGoldEst =
    breakdown?.pureGoldValueEgp ??
    (refGramRate > 0 ? Math.round(refGramRate * product.weightGrams) : 0);
  const makingFeeTotal = breakdown?.makingFeeTotalEgp ?? product.makingFeeEgp ?? 0;
  const additionalFeesTotal = breakdown?.additionalFeesEgp ?? product.additionalFeesEgp ?? 0;
  const merchantFinal =
    breakdown?.merchantFinalPriceEgp || product.finalPriceEgp || product.priceEgp || pureGoldEst;
  const updatedTimeStr = breakdown?.referenceUpdatedAt
    ? new Date(breakdown.referenceUpdatedAt).toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')
    : liveGold.lastUpdated
    ? liveGold.lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US')
    : '—';

  const phoneNum = shop?.phone || product.phone || '';
  const rawWa = (shop?.whatsapp || product.whatsapp || phoneNum).replace(/[^0-9]/g, '');
  const waNum = rawWa.startsWith('01') ? `2${rawWa}` : rawWa;

  const handleShare = async () => {
    saghaService.trackEvent('product', product.id, 'share_click');
    const url = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onNavigatePath('/al-sagha/products')}
          className="al-sagha-btn-secondary text-xs"
        >
          <BackArrow className="w-4 h-4" />
          <span>{t('alsagha.nav.products')}</span>
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleFavorite('product', product.id)}
            className="al-sagha-btn-secondary text-xs"
          >
            <Heart
              className={`w-4 h-4 ${isFav ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#4B5563]'}`}
            />
            <span>{t('alsagha.listing.saveFavorite')}</span>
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
            onClick={() => onReport({ entityType: 'product', entityId: product.id, title })}
            className="al-sagha-btn-secondary text-xs text-[#B91C1C]"
          >
            <Flag className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Multi-Image Gallery Switcher */}
        <div className="lg:col-span-6 space-y-3">
          <div className="al-sagha-card overflow-hidden">
            <div className="aspect-[4/3] bg-[#F4F0E8] flex items-center justify-center">
              {activeImg ? (
                <img
                  src={activeImg}
                  alt={title}
                  className="w-full h-full object-contain bg-[#FAF8F4]"
                />
              ) : (
                <Coins className="w-16 h-16 text-[#B8860B]" />
              )}
            </div>

            {gallery.length > 1 && (
              <div className="p-3 bg-[#FFFFFF] border-t border-[#E8E2D5] flex items-center gap-2 overflow-x-auto">
                {gallery.map((imgUrl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setSelectedImgIdx(idx)}
                    className={`w-16 h-16 rounded-xl overflow-hidden border-2 shrink-0 cursor-pointer ${
                      idx === selectedImgIdx ? 'border-[#B8860B]' : 'border-[#E8E2D5]'
                    }`}
                  >
                    <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {(product.descriptionAr || product.descriptionEn) && (
            <div className="al-sagha-card p-5 space-y-2">
              <h2 className="text-sm font-extrabold text-[#111827]">
                {isAr ? 'تفاصيل ومواصفات القطعة' : 'Product Specifications & Details'}
              </h2>
              <p className="text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
                {isAr
                  ? product.descriptionAr || product.descriptionEn
                  : product.descriptionEn || product.descriptionAr}
              </p>
            </div>
          )}
        </div>

        {/* Right: Specs + Transparent Price Breakdown Card + Store Contact */}
        <div className="lg:col-span-6 space-y-4">
          <div className="al-sagha-card p-6 space-y-5">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-lg bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold al-sagha-num">
                  {formatSaghaKarat(product.karat, isAr)}
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-[#FAF8F4] border border-[#E8E2D5] text-[#111827] text-xs font-extrabold al-sagha-num">
                  {formatSaghaWeight(product.weightGrams, isAr)}
                </span>
                {renderProductStockBadge(product.stockStatus, product.inStock, isAr)}
                {product.isFeatured && (
                  <span className="px-2 py-0.5 rounded-md bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-[11px] font-extrabold inline-flex items-center gap-1">
                    <Pin className="w-3 h-3" />
                    <span>{isAr ? 'مميز' : 'Featured'}</span>
                  </span>
                )}
              </div>

              <h1 className="text-xl sm:text-2xl font-black text-[#111827]">{title}</h1>

              <div className="flex flex-wrap items-center gap-3 text-xs text-[#4B5563]">
                {product.brandOrMint && (
                  <span>
                    <strong>{isAr ? 'الماركة/المصنع:' : 'Brand:'}</strong> {product.brandOrMint}
                  </span>
                )}
                {product.goldType && (
                  <span>
                    <strong>{isAr ? 'نوع الذهب:' : 'Gold Type:'}</strong> {formatSaghaGoldTypeLabel(product.goldType, isAr)}
                  </span>
                )}
                {product.pieceType && (
                  <span>
                    <strong>{isAr ? 'نوع القطعة:' : 'Piece:'}</strong> {product.pieceType}
                  </span>
                )}
              </div>
            </div>

            {/* Full Transparent Price Breakdown Card */}
            <div className="rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E6D3A3] pb-2.5">
                <span className="text-xs font-black text-[#111827] flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-[#B8860B]" />
                  <span>{isAr ? 'تفصيل السعر بشفافية' : 'Transparent Price Breakdown'}</span>
                </span>
                <span className="text-[11px] text-[#6B7280] al-sagha-num">
                  {isAr ? 'تحديث المرجع:' : 'Ref. Updated:'} {updatedTimeStr}
                </span>
              </div>

              <div className="space-y-2 text-xs text-[#4B5563] al-sagha-num">
                <div className="flex items-center justify-between">
                  <span>
                    {isAr
                      ? 'سعر الجرام المرجعي وقت التحديث'
                      : 'Reference Gram Price'}
                  </span>
                  <span className="font-bold text-[#111827]">
                    {refGramRate > 0 ? formatSaghaPrice(refGramRate, isAr) : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span>
                    {isAr
                      ? 'قيمة الذهب الخام التقديرية'
                      : 'Estimated Raw Gold Value'}
                  </span>
                  <span className="font-bold text-[#111827]">
                    {pureGoldEst > 0 ? formatSaghaPrice(pureGoldEst, isAr) : '—'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span>{isAr ? 'المصنعية المعلنة' : 'Making Fee'}</span>
                  <span className="font-bold text-[#111827]">
                    {makingFeeTotal > 0
                      ? formatSaghaPrice(makingFeeTotal, isAr)
                      : isAr
                      ? 'مشمولة في السعر النهائي'
                      : 'Included in final price'}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span>{isAr ? 'الرسوم الإضافية / الدمغة' : 'Additional Fees'}</span>
                  <span className="font-bold text-[#111827]">
                    {additionalFeesTotal > 0 ? formatSaghaPrice(additionalFeesTotal, isAr) : '0 ج.م'}
                  </span>
                </div>

                <div className="pt-2.5 border-t border-[#E6D3A3] flex items-center justify-between">
                  <span className="text-sm font-black text-[#111827]">
                    {isAr ? 'السعر النهائي المعروض من التاجر' : 'Merchant Final Displayed Price'}
                  </span>
                  <span className="text-xl sm:text-2xl font-black text-[#B8860B]">
                    {formatSaghaPrice(merchantFinal, isAr)}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-[#92400E] leading-relaxed pt-1 font-semibold">
                {isAr
                  ? breakdown?.nonBindingNoticeAr ||
                    'السعر الاسترشادي للذهب الخام محسوب آلياً وفق المؤشر اللحظي؛ السعر النهائي المعروض من التاجر استرشادي غير ملزم بالتنفيذ الفوري ويخضع للتأكيد المباشر مع المتجر وقت الشراء.'
                  : breakdown?.nonBindingNoticeEn ||
                    'Raw gold value is calculated from live spot indicators; the merchant final price is non-binding and subject to direct confirmation with the store.'}
              </p>
            </div>

            {shopName && (
              <div className="p-4 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Store className="w-5 h-5 text-[#1E40AF] shrink-0" />
                  <span className="text-sm font-extrabold text-[#111827] truncate">{shopName}</span>
                  {(shop?.verification_status === 'verified' || product.shopVerified) && (
                    <ShieldCheck className="w-4 h-4 text-[#047857] shrink-0" />
                  )}
                </div>
                <div className="flex items-center gap-3">
                  {(product.storeSlug || shop?.storeSlug || shop?.slug || product.shopSlug) && (
                    <button
                      type="button"
                      onClick={() =>
                        onNavigatePath(
                          `/al-sagha/stores/${
                            product.storeSlug || shop?.storeSlug || shop?.slug || product.shopSlug
                          }`
                        )
                      }
                      className="text-xs font-extrabold text-[#1E40AF] hover:underline shrink-0 cursor-pointer"
                    >
                      {isAr ? 'تصفح المتجر ←' : 'Visit Storefront →'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {waNum && (
                <a
                  href={`https://wa.me/${waNum}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => saghaService.trackEvent('product', product.id, 'whatsapp_click')}
                  className="al-sagha-btn-whatsapp text-xs sm:text-sm"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>{t('alsagha.listing.whatsappSeller')}</span>
                </a>
              )}
              {phoneNum && (
                <a
                  href={`tel:${phoneNum}`}
                  onClick={() => saghaService.trackEvent('product', product.id, 'phone_click')}
                  className="al-sagha-btn-secondary text-xs sm:text-sm al-sagha-num"
                >
                  <Phone className="w-4 h-4 text-[#254E7A]" />
                  <span>{phoneNum}</span>
                </a>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Store Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-black text-[#111827]">
            {isAr ? 'منتجات أخرى من نفس المتجر' : 'More Products from This Store'}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {relatedProducts.map((rp) => (
              <SaghaProductCard
                key={rp.id}
                product={rp}
                isFavorited={favoriteKeys.has(`product:${rp.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('product', id)}
                onOpen={(s) => onNavigatePath(`/al-sagha/products/${s}`)}
              />
            ))}
          </div>
        </section>
      )}

      <SaghaLegalBanner />
    </div>
  );
};
