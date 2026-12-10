import React, { useState, useMemo } from 'react';
import {
  Heart,
  MapPin,
  Clock,
  ShieldCheck,
  Store,
  Plus,
  Building2,
  UserCheck,
  Flag,
  X,
  Navigation,
  ExternalLink,
  Scale,
  Coins,
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Image as ImageIcon,
  Pin,
  Search,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import {
  SaghaBootstrapData,
  SaghaEntityType,
  SaghaListing,
  SaghaProduct,
  SaghaShop,
  saghaService,
} from '../../services/saghaService';
import { authService } from '../../services/authService';

export function syncSaghaUrlQuery(params: Record<string, string | number | boolean | undefined | null>): void {
  if (typeof window === 'undefined') return;
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v === undefined || v === null || v === '' || v === false || v === 'all') return;
    if (k === 'page' && Number(v) <= 1) return;
    if (k === 'sort' && v === 'newest') return;
    usp.set(k, typeof v === 'boolean' ? '1' : String(v));
  });
  const qs = usp.toString();
  const nextUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
  const currUrl = `${window.location.pathname}${window.location.search}`;
  if (currUrl !== nextUrl) {
    window.history.replaceState(null, '', nextUrl);
  }
}

export function formatSaghaNumber(num: number | undefined | null, decimals = 0): string {
  const n = Number(num || 0);
  if (!Number.isFinite(n)) return '0';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatSaghaPrice(amount: number | undefined | null, isAr: boolean): string {
  const formatted = formatSaghaNumber(Math.round(Number(amount || 0)), 0);
  return isAr ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function formatSaghaWeight(grams: number | undefined | null, isAr: boolean): string {
  const val = Number(grams || 0);
  const decimals = Number.isInteger(val) ? 0 : 2;
  const formatted = formatSaghaNumber(val, decimals);
  return isAr ? `${formatted} جم` : `${formatted} g`;
}

export function formatSaghaKarat(karat: number | string | undefined, isAr: boolean): string {
  const clean = String(karat || '21').replace(/[^0-9]/g, '') || '21';
  return isAr ? `عيار ${clean}` : `${clean}K`;
}

export function formatSaghaRelativeDate(isoDate: string | undefined, isAr: boolean): string {
  if (!isoDate) return '';
  const ts = Date.parse(isoDate);
  if (!Number.isFinite(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return isAr ? 'منذ لحظات' : 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return isAr ? `منذ ${diffMin} دقيقة` : `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return isAr ? `منذ ${diffHr} ساعة` : `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 30) return isAr ? `منذ ${diffDays} يوم` : `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function resolveLocationNames(
  entity: {
    governorateId?: string;
    governorateNameAr?: string;
    governorateNameEn?: string;
    cityId?: string;
    cityNameAr?: string;
    cityNameEn?: string;
    districtId?: string;
    districtNameAr?: string;
    districtNameEn?: string;
  },
  bootstrap: SaghaBootstrapData | null,
  isAr: boolean
): { gov: string; city: string; district: string; summary: string } {
  let gov = isAr ? entity.governorateNameAr || '' : entity.governorateNameEn || entity.governorateNameAr || '';
  let city = isAr ? entity.cityNameAr || '' : entity.cityNameEn || entity.cityNameAr || '';
  let district = isAr ? entity.districtNameAr || '' : entity.districtNameEn || entity.districtNameAr || '';

  if (bootstrap?.governorates?.length) {
    const foundGov = bootstrap.governorates.find(
      (g) => g.id === entity.governorateId || g.slug === entity.governorateId
    );
    if (foundGov) {
      if (!gov) gov = isAr ? foundGov.nameAr : foundGov.nameEn || foundGov.nameAr;
      const foundCity = foundGov.cities.find(
        (c) => c.id === entity.cityId || c.slug === entity.cityId
      );
      if (foundCity) {
        if (!city) city = isAr ? foundCity.nameAr : foundCity.nameEn || foundCity.nameAr;
        const foundDist = foundCity.districts.find(
          (d) => d.id === entity.districtId || d.slug === entity.districtId
        );
        if (foundDist && !district) {
          district = isAr ? foundDist.nameAr : foundDist.nameEn || foundDist.nameAr;
        }
      }
    }
  }

  const parts = [gov, district || city].filter(Boolean);
  return {
    gov,
    city,
    district,
    summary: parts.join(isAr ? ' • ' : ' • ') || (isAr ? 'مصر' : 'Egypt'),
  };
}

/**
 * Reads Egypt live gold rates directly from MarketDataProvider without duplicate network requests.
 */
export function useSaghaLiveGold() {
  const { egyptGoldPrices, egyptGoldPackages, lastUpdated, isLive } = useMarketData();

  return useMemo(() => {
    const findKarat = (numStr: string) =>
      egyptGoldPrices.find((p) => String(p.karat).includes(numStr));

    const k24 = findKarat('24');
    const k22 = findKarat('22');
    const k21 = findKarat('21');
    const k18 = findKarat('18');
    const k14 = findKarat('14');

    const poundPkg =
      egyptGoldPackages.find(
        (pkg) =>
          pkg.type === 'pound' ||
          pkg.weightGrams === 8 ||
          /جنيه|pound/i.test(`${pkg.nameAr} ${pkg.nameEn || ''}`)
      ) || null;

    const sell24 = k24?.sellPrice || (k21?.sellPrice ? Math.round((k21.sellPrice * 24) / 21) : 0);
    const sell21 = k21?.sellPrice || 0;
    const sell18 = k18?.sellPrice || (sell21 ? Math.round((sell21 * 18) / 21) : 0);
    const poundPrice = poundPkg?.sellPrice || (sell21 ? Math.round(sell21 * 8) : 0);

    const getBuyRateForKarat = (karat: number): number => {
      const k = Number(karat || 21);
      const exact = findKarat(String(k));
      if (exact && (exact.buyPrice || exact.sellPrice)) {
        return exact.buyPrice || exact.sellPrice;
      }
      if (sell24 > 0) {
        return Math.round((sell24 * k) / 24);
      }
      return 0;
    };

    return {
      sell24,
      sell21,
      sell18,
      k22Sell: k22?.sellPrice || (sell24 ? Math.round((sell24 * 22) / 24) : 0),
      k14Sell: k14?.sellPrice || (sell24 ? Math.round((sell24 * 14) / 24) : 0),
      poundPrice,
      lastUpdated,
      isLive,
      getBuyRateForKarat,
    };
  }, [egyptGoldPrices, egyptGoldPackages, lastUpdated, isLive]);
}

export const SaghaLiveGoldBar: React.FC = () => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const live = useSaghaLiveGold();

  const timeFormatted = live.lastUpdated
    ? live.lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  return (
    <div className="bg-[#FDF8EC] border-b border-[#E6D3A3] px-3 sm:px-5 py-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-extrabold text-[#111827]">
          <span className="w-2 h-2 rounded-full bg-[#047857] shrink-0" />
          <span>{t('alsagha.ticker.liveEgyptTitle')}</span>
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 al-sagha-num">
          <div className="flex items-center gap-1.5">
            <span className="text-[#4B5563] font-semibold">{t('alsagha.ticker.karat24')}:</span>
            <span className="font-extrabold text-[#111827]">
              {live.sell24 > 0 ? formatSaghaPrice(live.sell24, isAr) : '—'}
            </span>
          </div>
          <span className="text-[#D8CEBA] hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[#4B5563] font-semibold">{t('alsagha.ticker.karat21')}:</span>
            <span className="font-extrabold text-[#B8860B]">
              {live.sell21 > 0 ? formatSaghaPrice(live.sell21, isAr) : '—'}
            </span>
          </div>
          <span className="text-[#D8CEBA] hidden sm:inline">|</span>
          <div className="flex items-center gap-1.5">
            <span className="text-[#4B5563] font-semibold">{t('alsagha.ticker.karat18')}:</span>
            <span className="font-extrabold text-[#111827]">
              {live.sell18 > 0 ? formatSaghaPrice(live.sell18, isAr) : '—'}
            </span>
          </div>
          <span className="text-[#D8CEBA] hidden md:inline">|</span>
          <div className="hidden md:flex items-center gap-1.5">
            <span className="text-[#4B5563] font-semibold">{t('alsagha.ticker.goldPound')}:</span>
            <span className="font-extrabold text-[#111827]">
              {live.poundPrice > 0 ? formatSaghaPrice(live.poundPrice, isAr) : '—'}
            </span>
          </div>
        </div>

        <div className="text-[11px] text-[#6B7280] flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-[#B8860B]" />
          <span className="al-sagha-num">{timeFormatted}</span>
        </div>
      </div>
    </div>
  );
};

interface SaghaTopSubNavProps {
  activeSection: string;
  favoritesCount: number;
  isLoggedIn: boolean;
  onNavigatePath: (path: string) => void;
}

export const SaghaTopSubNav: React.FC<SaghaTopSubNavProps> = ({
  activeSection,
  favoritesCount,
  isLoggedIn,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const navTabs = [
    { id: 'home', path: '/al-sagha', label: t('alsagha.nav.home'), match: ['home'] },
    {
      id: 'used-gold',
      path: '/al-sagha/used-gold',
      label: t('alsagha.nav.usedGold'),
      match: ['used-gold', 'listing-detail'],
    },
    {
      id: 'shops',
      path: '/al-sagha/shops',
      label: t('alsagha.nav.shops'),
      match: ['shops', 'shop-detail'],
    },
    {
      id: 'stores',
      path: '/al-sagha/stores',
      label: t('alsagha.nav.stores'),
      match: ['stores', 'store-detail', 'products', 'product-detail'],
    },
    {
      id: 'bullion',
      path: '/al-sagha/bullion',
      label: t('alsagha.nav.bullion'),
      match: ['bullion'],
    },
    {
      id: 'search',
      path: '/al-sagha/search',
      label: isAr ? 'البحث الشامل' : 'Unified Search',
      match: ['search', 'location', 'governorate', 'category'],
    },
  ];

  return (
    <div className="bg-[#FFFFFF] border-b border-[#E8E2D5] px-3 sm:px-5 py-3">
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2.5">
        {/* Brand & Main Navigation Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto md:overflow-visible md:flex-wrap no-scrollbar pb-0.5 xl:pb-0 min-w-0">
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha')}
            className="flex items-center gap-2 pe-3 me-1 border-e border-[#E8E2D5] shrink-0 min-h-[44px] cursor-pointer"
          >
            <div className="w-9 h-9 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center justify-center text-[#B8860B]">
              <Scale className="w-4.5 h-4.5" />
            </div>
            <div className={isAr ? 'text-right' : 'text-left'}>
              <div className="text-sm font-black text-[#111827] leading-tight">
                {t('alsagha.brandTitle')}
              </div>
              <div className="text-[10px] text-[#6B7280] font-medium leading-tight">
                {isAr ? 'سوق الذهب المصري' : 'Egypt Gold Market'}
              </div>
            </div>
          </button>

          {navTabs.map((tab) => {
            const isActive = tab.match.includes(activeSection);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigatePath(tab.path)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-[#FDF8EC] text-[#B8860B] border border-[#E6D3A3]'
                    : 'text-[#4B5563] hover:text-[#111827] hover:bg-[#FAF8F4] border border-transparent'
                }`}
              >
                {tab.id === 'search' && <Search className="w-3.5 h-3.5 shrink-0" />}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Action CTAs */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/sell')}
            className="al-sagha-btn-primary text-xs sm:text-sm flex-1 sm:flex-initial"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>{t('alsagha.nav.addListing')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/register-shop')}
            className="al-sagha-btn-secondary text-xs sm:text-sm flex-1 sm:flex-initial"
          >
            <Building2 className="w-4 h-4 text-[#1E40AF] shrink-0" />
            <span>{t('alsagha.nav.registerShop')}</span>
          </button>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/my-account')}
            className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeSection === 'my-account'
                ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                : 'bg-[#FAF8F4] text-[#111827] border-[#E8E2D5] hover:border-[#C9A24B]'
            }`}
          >
            <UserCheck className="w-4 h-4 text-[#B8860B]" />
            <span>{isLoggedIn ? t('alsagha.nav.myAccount') : t('alsagha.nav.favorites')}</span>
            {favoritesCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[11px] font-extrabold al-sagha-num">
                {favoritesCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export const SaghaListingCard: React.FC<{
  listing: SaghaListing;
  bootstrap: SaghaBootstrapData | null;
  isFavorited: boolean;
  onToggleFavorite: (id: string) => void;
  onOpen: (slug: string) => void;
}> = ({ listing, bootstrap, isFavorited, onToggleFavorite, onOpen }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const loc = resolveLocationNames(listing, bootstrap, isAr);
  const imgUrl = listing.primaryImageUrl || listing.images?.[0]?.url || '';

  return (
    <article
      onClick={() => onOpen(listing.slug || listing.id)}
      className="al-sagha-card al-sagha-card-hover overflow-hidden flex flex-col cursor-pointer group"
    >
      {/* Clean Large Image */}
      <div className="relative aspect-[4/3] bg-[#F4F0E8] overflow-hidden border-b border-[#E8E2D5]">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={listing.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#6B7280] gap-1.5">
            <ImageIcon className="w-8 h-8 text-[#C9A24B]" />
            <span className="text-xs font-medium">{formatSaghaKarat(listing.karat, isAr)}</span>
          </div>
        )}

        {/* Karat Badge */}
        <span className="absolute top-2.5 start-2.5 px-2.5 py-1 rounded-lg bg-[#FFFFFF]/95 border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold shadow-xs al-sagha-num">
          {formatSaghaKarat(listing.karat, isAr)}
        </span>

        {/* Favorite Toggle Button (>=44px touch target) */}
        <button
          type="button"
          aria-label={isAr ? 'حفظ في المفضلة' : 'Save to favorites'}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(listing.id);
          }}
          className="absolute top-2 end-2 w-11 h-11 rounded-full bg-[#FFFFFF]/95 border border-[#E8E2D5] flex items-center justify-center hover:border-[#C9A24B] transition-colors cursor-pointer"
        >
          <Heart
            className={`w-4.5 h-4.5 ${
              isFavorited ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#4B5563]'
            }`}
          />
        </button>
      </div>

      {/* Uncluttered Card Body */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="space-y-1.5">
          <h3 className="text-sm sm:text-base font-extrabold text-[#111827] line-clamp-2 leading-snug">
            {listing.title}
          </h3>

          <div className="flex items-center gap-2 text-xs font-bold text-[#4B5563] al-sagha-num">
            <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E8E2D5]">
              {formatSaghaWeight(listing.weightGrams, isAr)}
            </span>
            {listing.pieceType && (
              <span className="text-[#6B7280] truncate">{listing.pieceType}</span>
            )}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#F2EDE2] space-y-2">
          <div className="text-base sm:text-lg font-black text-[#B8860B] al-sagha-num">
            {formatSaghaPrice(listing.askingPriceEgp, isAr)}
          </div>

          <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B7280]">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
              <span className="truncate">{loc.summary}</span>
            </span>
            <span className="shrink-0 al-sagha-num">
              {formatSaghaRelativeDate(listing.publishedAt || listing.createdAt, isAr)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
};

export const SaghaShopCard: React.FC<{
  shop: SaghaShop;
  bootstrap: SaghaBootstrapData | null;
  onOpen: (slug: string) => void;
}> = ({ shop, bootstrap, onOpen }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const loc = resolveLocationNames(shop, bootstrap, isAr);
  const displayName = isAr ? shop.nameAr : shop.nameEn || shop.nameAr;
  const isVerified = shop.verification_status === 'verified';

  return (
    <article
      onClick={() => onOpen(shop.slug || shop.id)}
      className="al-sagha-card al-sagha-card-hover overflow-hidden flex flex-col cursor-pointer group"
    >
      {/* Subtle Cover Header */}
      <div className="relative h-28 bg-[#F4F0E8] border-b border-[#E8E2D5] overflow-hidden">
        {shop.coverUrl ? (
          <img
            src={shop.coverUrl}
            alt={displayName}
            loading="lazy"
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-[#FDF8EC] flex items-center justify-end p-3">
            <Building2 className="w-10 h-10 text-[#E6D3A3]" />
          </div>
        )}

        <div className="absolute top-2.5 start-2.5 flex flex-wrap gap-1.5">
          {shop.isFeatured && (
            <span className="px-2 py-0.5 rounded-md bg-[#FDF8EC] border border-[#E6D3A3] text-[#B8860B] text-[11px] font-extrabold">
              {t('alsagha.shop.featuredBadge')}
            </span>
          )}
          {shop.hasActiveStore && (
            <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-[11px] font-extrabold inline-flex items-center gap-1">
              <Store className="w-3 h-3" />
              <span>{t('alsagha.shop.activeStoreBadge')}</span>
            </span>
          )}
        </div>
      </div>

      <div className="p-4 pt-3 flex-1 flex flex-col justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-13 h-13 rounded-xl bg-[#FFFFFF] border border-[#E8E2D5] flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
            {shop.logoUrl ? (
              <img src={shop.logoUrl} alt={displayName} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-6 h-6 text-[#B8860B]" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="text-sm sm:text-base font-extrabold text-[#111827] truncate">
              {displayName}
            </h3>

            {isVerified && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[11px] font-bold">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{t('alsagha.shop.verifiedBadge')}</span>
              </span>
            )}
          </div>
        </div>

        {shop.descriptionAr && (
          <p className="text-xs text-[#4B5563] line-clamp-2 leading-relaxed">
            {isAr ? shop.descriptionAr : shop.descriptionEn || shop.descriptionAr}
          </p>
        )}

        <div className="pt-2.5 border-t border-[#F2EDE2] flex items-center justify-between gap-2 text-xs text-[#6B7280]">
          <span className="flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
            <span className="truncate">{loc.summary}</span>
          </span>
          <span className="text-[#1E40AF] font-bold shrink-0">
            {isAr ? 'عرض الصفحة ←' : 'View →'}
          </span>
        </div>
      </div>
    </article>
  );
};

export function renderProductStockBadge(stockStatus: string | undefined, inStock: boolean, isAr: boolean) {
  const st = stockStatus || (inStock ? 'in_stock' : 'out_of_stock');
  if (st === 'sold') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-[11px] font-extrabold">
        {isAr ? 'مباع' : 'Sold'}
      </span>
    );
  }
  if (st === 'made_to_order') {
    return (
      <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-[11px] font-extrabold">
        {isAr ? 'بالطلب' : 'Made to Order'}
      </span>
    );
  }
  if (st === 'out_of_stock' || st === 'hidden' || !inStock) {
    return (
      <span className="px-2 py-0.5 rounded-md bg-[#FAF8F4] border border-[#D8CEBA] text-[#6B7280] text-[11px] font-extrabold">
        {isAr ? 'غير متوفر' : 'Out of Stock'}
      </span>
    );
  }
  return (
    <span className="px-2 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-[11px] font-extrabold">
      {isAr ? 'متوفر' : 'In Stock'}
    </span>
  );
}

export const SaghaProductCard: React.FC<{
  product: SaghaProduct;
  onOpen: (slug: string) => void;
  isFavorited?: boolean;
  onToggleFavorite?: (id: string) => void;
}> = ({ product, onOpen, isFavorited, onToggleFavorite }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const title = isAr ? product.nameAr || product.titleAr : product.nameEn || product.titleEn || product.titleAr;
  const shopName = isAr ? product.shopNameAr : product.shopNameEn || product.shopNameAr;

  return (
    <article
      onClick={() => onOpen(product.slug || product.id)}
      className="al-sagha-card al-sagha-card-hover overflow-hidden flex flex-col cursor-pointer group"
    >
      <div className="relative aspect-[4/3] bg-[#F4F0E8] border-b border-[#E8E2D5] overflow-hidden">
        {product.primaryImageUrl ? (
          <img
            src={product.primaryImageUrl}
            alt={title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#B8860B] gap-1">
            <Coins className="w-8 h-8" />
            <span className="text-xs font-bold text-[#6B7280]">
              {formatSaghaKarat(product.karat, isAr)}
            </span>
          </div>
        )}

        <div className="absolute top-2.5 start-2.5 flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-1 rounded-lg bg-[#FFFFFF]/95 border border-[#E6D3A3] text-[#B8860B] text-xs font-extrabold al-sagha-num">
            {formatSaghaKarat(product.karat, isAr)}
          </span>
          {product.isFeatured && (
            <span className="px-2 py-1 rounded-lg bg-[#FDF8EC]/95 border border-[#E6D3A3] text-[#B8860B] text-[11px] font-extrabold inline-flex items-center gap-1">
              <Pin className="w-3 h-3" />
              <span>{isAr ? 'مميز' : 'Featured'}</span>
            </span>
          )}
        </div>

        <div className="absolute bottom-2.5 start-2.5">
          {renderProductStockBadge(product.stockStatus, product.inStock, isAr)}
        </div>

        {onToggleFavorite && (
          <button
            type="button"
            aria-label={isAr ? 'حفظ في المفضلة' : 'Save to favorites'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFavorite(product.id);
            }}
            className="absolute top-2 end-2 w-11 h-11 rounded-full bg-[#FFFFFF]/95 border border-[#E8E2D5] flex items-center justify-center hover:border-[#C9A24B] transition-colors cursor-pointer"
          >
            <Heart
              className={`w-4.5 h-4.5 ${
                isFavorited ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#4B5563]'
              }`}
            />
          </button>
        )}
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
        <div className="space-y-1">
          <h3 className="text-sm font-extrabold text-[#111827] line-clamp-2">{title}</h3>
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#4B5563] font-bold al-sagha-num">
            <span>{formatSaghaWeight(product.weightGrams, isAr)}</span>
            {product.brand && <span>• {product.brand}</span>}
            {product.goldType && <span className="text-[#6B7280]">• {product.goldType}</span>}
          </div>
        </div>

        <div className="pt-2.5 border-t border-[#F2EDE2] space-y-1.5">
          <div className="text-base font-black text-[#B8860B] al-sagha-num">
            {product.priceEgp > 0 ? formatSaghaPrice(product.priceEgp, isAr) : isAr ? 'حسب السعر اللحظي' : 'Live Spot Linked'}
          </div>
          {shopName && (
            <div className="flex items-center gap-1 text-[11px] text-[#4B5563] truncate">
              <Store className="w-3.5 h-3.5 text-[#1E40AF] shrink-0" />
              <span className="truncate">{shopName}</span>
              {product.shopVerified && (
                <ShieldCheck className="w-3.5 h-3.5 text-[#047857] shrink-0" />
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};

export const SaghaLegalBanner: React.FC = () => {
  const { t } = useAppConfig();
  return (
    <div className="rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] p-4 sm:p-5 flex items-start gap-3">
      <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
      <div className="space-y-1">
        <h4 className="text-xs sm:text-sm font-extrabold text-[#B45309]">
          {t('alsagha.legal.nonIntermediaryTitle')}
        </h4>
        <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
          {t('alsagha.legal.nonIntermediaryNotice')}
        </p>
      </div>
    </div>
  );
};

export const SaghaPagination: React.FC<{
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
}> = ({ page, totalPages, onPageChange }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  if (totalPages <= 1) return null;

  const PrevIcon = isAr ? ChevronRight : ChevronLeft;
  const NextIcon = isAr ? ChevronLeft : ChevronRight;

  return (
    <div className="flex items-center justify-center gap-3 pt-4">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="al-sagha-btn-secondary text-xs disabled:opacity-45"
      >
        <PrevIcon className="w-4 h-4" />
        <span>{t('alsagha.filters.prevPage')}</span>
      </button>

      <span className="text-xs sm:text-sm font-bold text-[#4B5563] px-3 al-sagha-num">
        {t('alsagha.filters.pageOf', { page, totalPages })}
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="al-sagha-btn-secondary text-xs disabled:opacity-45"
      >
        <span>{t('alsagha.filters.nextPage')}</span>
        <NextIcon className="w-4 h-4" />
      </button>
    </div>
  );
};

/**
 * Optional Map Location Picker
 * NEVER calls navigator.geolocation automatically! Only when the user explicitly clicks the button.
 */
export const SaghaOptionalMapPicker: React.FC<{
  latitude: number | null;
  longitude: number | null;
  onChange: (lat: number | null, lng: number | null) => void;
}> = ({ latitude, longitude, onChange }) => {
  const { t, language } = useAppConfig();
  const isAr = language === 'ar';
  const [isOpen, setIsOpen] = useState<boolean>(Boolean(latitude && longitude));
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [mapUrlInput, setMapUrlInput] = useState('');

  const handleExplicitGeolocation = () => {
    setGeoError(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGeoError(isAr ? 'المتصفح لا يدعم تحديد الموقع الجغرافي.' : 'Geolocation not supported.');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onChange(lat, lng);
      },
      () => {
        setIsLocating(false);
        setGeoError(
          isAr
            ? 'تعذر الحصول على الإحداثيات أو تم رفض الإذن. يمكنك لصق رابط الخريطة أو إدخالها يدويًا.'
            : 'Location permission denied or unavailable. You may enter coordinates manually.'
        );
      },
      { enableHighAccuracy: false, timeout: 10000 }
    );
  };

  const handleExtractFromLink = () => {
    setGeoError(null);
    const raw = mapUrlInput.trim();
    if (!raw) return;
    // Matches @30.0444,31.2357 or ?mlat=30.04&mlon=31.23 or q=30.0444,31.2357 or #map=16/30.0444/31.2357
    const patterns = [
      /@(-?\d+\.\d+),(-?\d+\.\d+)/,
      /[?&]q=(-?\d+\.\d+),(-?\d+\.\d+)/,
      /mlat=(-?\d+\.\d+).*?mlon=(-?\d+\.\d+)/,
      /#map=\d+\/(-?\d+\.\d+)\/(-?\d+\.\d+)/,
      /(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/,
    ];
    for (const re of patterns) {
      const m = raw.match(re);
      if (m) {
        const lat = Number(m[1]);
        const lng = Number(m[2]);
        if (lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
          onChange(Number(lat.toFixed(6)), Number(lng.toFixed(6)));
          setMapUrlInput('');
          return;
        }
      }
    }
    setGeoError(
      isAr
        ? 'لم نتمكن من قراءة الإحداثيات من هذا الرابط. تأكد من احتوائه على خط العرض والطول.'
        : 'Could not parse coordinates from URL.'
    );
  };

  const hasValidCoords =
    latitude !== null &&
    longitude !== null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude);

  return (
    <div className="rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-extrabold text-[#111827]">
          <MapPin className="w-4 h-4 text-[#B8860B]" />
          <span>{t('alsagha.map.optionalPickerTitle')}</span>
        </div>

        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="al-sagha-btn-secondary text-xs"
        >
          <span>{isOpen ? t('alsagha.map.toggleHideBtn') : t('alsagha.map.toggleOpenBtn')}</span>
        </button>
      </div>

      {isOpen && (
        <div className="space-y-3 pt-2 border-t border-[#E8E2D5]">
          <p className="text-xs text-[#6B7280]">{t('alsagha.map.privacyNote')}</p>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExplicitGeolocation}
              disabled={isLocating}
              className="al-sagha-btn-blue text-xs"
            >
              <Navigation className="w-4 h-4" />
              <span>
                {isLocating ? t('alsagha.map.locating') : t('alsagha.map.useMyLocationBtn')}
              </span>
            </button>

            {hasValidCoords && (
              <button
                type="button"
                onClick={() => onChange(null, null)}
                className="al-sagha-btn-secondary text-xs text-[#B91C1C]"
              >
                <span>{t('alsagha.map.clearCoordsBtn')}</span>
              </button>
            )}
          </div>

          {/* Paste Map Link Extractor */}
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={mapUrlInput}
              onChange={(e) => setMapUrlInput(e.target.value)}
              placeholder={t('alsagha.map.pasteMapLinkPlaceholder')}
              className="al-sagha-input flex-1 text-xs"
            />
            <button
              type="button"
              onClick={handleExtractFromLink}
              className="al-sagha-btn-secondary text-xs shrink-0"
            >
              {t('alsagha.map.extractBtn')}
            </button>
          </div>

          {/* Direct Coordinate Inputs */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] mb-1">
                {t('alsagha.map.latLabel')}
              </label>
              <input
                type="number"
                step="0.000001"
                min="-90"
                max="90"
                value={latitude ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  onChange(v === '' ? null : Number(v), longitude);
                }}
                placeholder="30.0444"
                className="al-sagha-input al-sagha-num"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#4B5563] mb-1">
                {t('alsagha.map.lngLabel')}
              </label>
              <input
                type="number"
                step="0.000001"
                min="-180"
                max="180"
                value={longitude ?? ''}
                onChange={(e) => {
                  const v = e.target.value;
                  onChange(latitude, v === '' ? null : Number(v));
                }}
                placeholder="31.2357"
                className="al-sagha-input al-sagha-num"
              />
            </div>
          </div>

          {geoError && (
            <p className="text-xs font-semibold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] rounded-lg px-3 py-2">
              {geoError}
            </p>
          )}

          {/* OpenStreetMap Live Preview */}
          {hasValidCoords && (
            <div className="rounded-xl overflow-hidden border border-[#D8CEBA] bg-[#FFFFFF]">
              <iframe
                title="OpenStreetMap Location Preview"
                src={`https://www.openstreetmap.org/export/embed.html?bbox=${longitude! - 0.008}%2C${latitude! - 0.006}%2C${longitude! + 0.008}%2C${latitude! + 0.006}&layer=mapnik&marker=${latitude}%2C${longitude}`}
                className="w-full h-52 border-0"
                loading="lazy"
              />
              <div className="px-3 py-2 bg-[#FAF8F4] border-t border-[#E8E2D5] flex items-center justify-between text-xs">
                <span className="text-[#4B5563] font-mono al-sagha-num">
                  {latitude}, {longitude}
                </span>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=16/${latitude}/${longitude}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#1E40AF] font-bold inline-flex items-center gap-1 hover:underline"
                >
                  <span>{t('alsagha.listing.openMap')}</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const SaghaReportModal: React.FC<{
  target: { entityType: SaghaEntityType; entityId: string; title: string } | null;
  onClose: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}> = ({ target, onClose, onOpenAuth }) => {
  const { t, language } = useAppConfig();
  const isAr = language === 'ar';
  const [reason, setReason] = useState('misleading_price');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (!target) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authService.isLoggedIn()) {
      onOpenAuth('login');
      return;
    }
    setSubmitting(true);
    setErr(null);
    try {
      await saghaService.submitReport({
        entityType: target.entityType,
        entityId: target.entityId,
        reason,
        details: details.trim(),
      });
      setSent(true);
    } catch (error: any) {
      setErr(error?.message || (isAr ? 'تعذر إرسال البلاغ حاليًا.' : 'Failed to send report.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="al-sagha-surface w-full max-w-md bg-[#FFFFFF] rounded-2xl border border-[#E8E2D5] p-5 space-y-4 shadow-xl">
        <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
          <div className="flex items-center gap-2 text-[#B91C1C] font-extrabold text-base">
            <Flag className="w-4.5 h-4.5" />
            <span>{t('alsagha.report.modalTitle')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] flex items-center justify-center text-[#4B5563] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sent ? (
          <div className="py-6 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-[#047857] mx-auto" />
            <p className="text-sm font-bold text-[#111827]">{t('alsagha.report.reportSent')}</p>
            <button type="button" onClick={onClose} className="al-sagha-btn-primary text-xs">
              {t('common.close')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="text-xs text-[#6B7280] bg-[#FAF8F4] px-3 py-2 rounded-lg border border-[#E8E2D5] truncate">
              {target.title}
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.report.reasonLabel')}
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="al-sagha-select"
              >
                <option value="misleading_price">{t('alsagha.report.reasonFakePrice')}</option>
                <option value="suspicious_fraud">{t('alsagha.report.reasonSuspicious')}</option>
                <option value="inaccurate_details">{t('alsagha.report.reasonWrongInfo')}</option>
                <option value="inappropriate_content">{t('alsagha.report.reasonInappropriate')}</option>
                <option value="closed_or_wrong_phone">{t('alsagha.report.reasonClosedShop')}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.report.detailsLabel')}
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                rows={3}
                className="al-sagha-textarea"
              />
            </div>

            {err && (
              <p className="text-xs font-bold text-[#B91C1C] bg-[#FEF2F2] border border-[#FECACA] p-2.5 rounded-lg">
                {err}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={onClose} className="al-sagha-btn-secondary text-xs">
                {t('common.cancel')}
              </button>
              <button type="submit" disabled={submitting} className="al-sagha-btn-primary text-xs">
                {submitting ? t('common.loading') : t('alsagha.report.submitReport')}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
