import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  SlidersHorizontal,
  RotateCcw,
  Coins,
  Building2,
  Store,
  Layers,
  MapPin,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import {
  SaghaBootstrapData,
  SaghaEntityType,
  SaghaListing,
  SaghaProduct,
  SaghaShop,
  saghaService,
} from '../../../services/saghaService';
import {
  SaghaListingCard,
  SaghaShopCard,
  SaghaProductCard,
  SaghaLegalBanner,
  SaghaPagination,
  formatSaghaKarat,
  syncSaghaUrlQuery,
} from '../SaghaSharedComponents';
import { updateHeadMetaData } from '../../../utils/seo';
import { buildLocalizedPath } from '../../../utils/localeUrl';

type SearchTab = 'all' | 'listings' | 'shops' | 'stores' | 'products' | 'bullion';

// ============================================================================
// 1. UNIFIED SEARCH VIEW (/al-sagha/search)
// ============================================================================

export const SaghaUnifiedSearchView: React.FC<{
  bootstrap: SaghaBootstrapData | null;
  queryString?: string;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onNavigatePath: (path: string) => void;
}> = ({ bootstrap, queryString, favoriteKeys, onToggleFavorite, onNavigatePath }) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const initialParams = useMemo(
    () =>
      new URLSearchParams(
        queryString || (typeof window !== 'undefined' ? window.location.search : '')
      ),
    [queryString]
  );

  const initialTabRaw = (initialParams.get('tab') || 'all').toLowerCase();
  const validTabs: SearchTab[] = ['all', 'listings', 'shops', 'stores', 'products', 'bullion'];
  const [tab, setTab] = useState<SearchTab>(
    validTabs.includes(initialTabRaw as SearchTab) ? (initialTabRaw as SearchTab) : 'all'
  );
  const [q, setQ] = useState(initialParams.get('q') || '');
  const [pieceType, setPieceType] = useState(initialParams.get('pieceType') || '');
  const [category, setCategory] = useState(initialParams.get('category') || '');
  const [karat, setKarat] = useState(initialParams.get('karat') || '');
  const [minWeight, setMinWeight] = useState(initialParams.get('minWeight') || '');
  const [maxWeight, setMaxWeight] = useState(initialParams.get('maxWeight') || '');
  const [minPrice, setMinPrice] = useState(initialParams.get('minPrice') || '');
  const [maxPrice, setMaxPrice] = useState(initialParams.get('maxPrice') || '');
  const [governorate, setGovernorate] = useState(initialParams.get('governorate') || '');
  const [city, setCity] = useState(initialParams.get('city') || '');
  const [district, setDistrict] = useState(initialParams.get('district') || '');
  const [verifiedOnly, setVerifiedOnly] = useState(initialParams.get('verifiedOnly') === '1');
  const [inStockOnly, setInStockOnly] = useState(initialParams.get('inStockOnly') === '1');
  const [sort, setSort] = useState(initialParams.get('sort') || 'newest');
  const [page, setPage] = useState(Number(initialParams.get('page') || 1));
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [listings, setListings] = useState<SaghaListing[]>([]);
  const [shops, setShops] = useState<SaghaShop[]>([]);
  const [products, setProducts] = useState<SaghaProduct[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const canonicalPath = buildLocalizedPath('/al-sagha/search', language);
    updateHeadMetaData({
      title: isAr
        ? 'البحث الشامل في سوق الصاغة – ذهب مستعمل، محلات، متاجر وسبائك'
        : 'Unified Search – Al-Sagha Gold Marketplace',
      description: isAr
        ? 'ابحث في إعلانات الذهب المستعمل، دليل محلات الذهب الموثقة، المتاجر الإلكترونية، والسبائك في جميع محافظات مصر.'
        : 'Search across pre-owned gold listings, verified jewelry shops, merchant stores, and bullion in Egypt.',
      canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
      noIndex: true,
      lang: language,
    });
  }, [isAr, language]);

  const selectedGov = useMemo(
    () =>
      bootstrap?.governorates.find((g) => g.id === governorate || g.slug === governorate) || null,
    [bootstrap, governorate]
  );

  const selectedCity = useMemo(
    () => selectedGov?.cities.find((c) => c.id === city || c.slug === city) || null,
    [selectedGov, city]
  );

  const runSearch = async (targetPage = page) => {
    syncSaghaUrlQuery({
      tab: tab === 'all' ? undefined : tab,
      q: q.trim() || undefined,
      pieceType: pieceType.trim() || undefined,
      category: category || undefined,
      karat: karat || undefined,
      minWeight: minWeight || undefined,
      maxWeight: maxWeight || undefined,
      minPrice: minPrice || undefined,
      maxPrice: maxPrice || undefined,
      governorate: governorate || undefined,
      city: city || undefined,
      district: district || undefined,
      verifiedOnly: verifiedOnly || undefined,
      inStockOnly: inStockOnly || undefined,
      sort,
      page: targetPage,
    });

    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await saghaService.search({
        tab,
        q: q.trim() || undefined,
        pieceType: pieceType.trim() || undefined,
        category: category || undefined,
        karat: karat || undefined,
        minWeight: minWeight || undefined,
        maxWeight: maxWeight || undefined,
        minPrice: minPrice || undefined,
        maxPrice: maxPrice || undefined,
        governorate: governorate || undefined,
        city: city || undefined,
        district: district || undefined,
        verifiedOnly: verifiedOnly ? '1' : undefined,
        inStockOnly: inStockOnly ? '1' : undefined,
        sort,
        page: targetPage,
        limit: 12,
      });
      setListings(res.listings);
      setShops(res.shops);
      setProducts(res.products);
      setPagination({
        page: Number(res.pagination?.page || targetPage),
        totalPages: Math.max(1, Number(res.pagination?.totalPages || 1)),
        total: Number(res.pagination?.total || 0),
      });
    } catch (err: any) {
      setErrorMsg(
        err?.message || (isAr ? 'حدث خطأ أثناء تحميل نتائج البحث.' : 'Failed to load search results.')
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runSearch(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, category, karat, governorate, city, district, verifiedOnly, inStockOnly, sort, page]);

  const handleReset = () => {
    setTab('all');
    setQ('');
    setPieceType('');
    setCategory('');
    setKarat('');
    setMinWeight('');
    setMaxWeight('');
    setMinPrice('');
    setMaxPrice('');
    setGovernorate('');
    setCity('');
    setDistrict('');
    setVerifiedOnly(false);
    setInStockOnly(false);
    setSort('newest');
    setPage(1);
    onNavigatePath('/al-sagha/search');
  };

  const tabItems: Array<{ id: SearchTab; label: string }> = [
    { id: 'all', label: isAr ? 'الكل' : 'All' },
    { id: 'listings', label: isAr ? 'الذهب المستعمل' : 'Used Gold' },
    { id: 'shops', label: isAr ? 'المحلات' : 'Shops' },
    { id: 'stores', label: isAr ? 'المتاجر' : 'Stores' },
    { id: 'products', label: isAr ? 'المنتجات' : 'Products' },
    { id: 'bullion', label: isAr ? 'السبائك والجنيهات' : 'Bullion & Coins' },
  ];

  const hasAnyResults = listings.length > 0 || shops.length > 0 || products.length > 0;

  return (
    <div className="space-y-6">
      {/* Top Search & Tabs Bar */}
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
              {isAr ? 'البحث الموحد في الصاغة' : 'Al-Sagha Unified Search'}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {isAr
                ? 'ابحث وقارن في الإعلانات، المحلات الموثقة، المتاجر المعتمدة، والسبائك من مكان واحد'
                : 'Search across pre-owned listings, shops, online stores, and bullion'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="al-sagha-btn-secondary lg:hidden text-xs"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{isAr ? 'فلاتر البحث المتقدمة' : 'Filters'}</span>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            void runSearch(1);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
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
            className="al-sagha-select sm:w-48"
          >
            <option value="newest">{t('alsagha.filters.sortNewest')}</option>
            <option value="price_asc">{t('alsagha.filters.sortPriceAsc')}</option>
            <option value="price_desc">{t('alsagha.filters.sortPriceDesc')}</option>
            <option value="weight_desc">{t('alsagha.filters.sortWeightDesc')}</option>
            <option value="most_viewed">{t('alsagha.filters.sortMostViewed')}</option>
          </select>

          <button type="submit" className="al-sagha-btn-primary px-6 text-sm">
            <Search className="w-4 h-4" />
            <span>{t('alsagha.hero.searchBtn')}</span>
          </button>
        </form>

        {/* Search Scope Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-[#F2EDE2]">
          {tabItems.map((tb) => (
            <button
              key={tb.id}
              type="button"
              onClick={() => {
                setTab(tb.id);
                setPage(1);
              }}
              className={`min-h-[42px] px-4 py-1.5 rounded-xl text-xs sm:text-sm font-extrabold whitespace-nowrap border cursor-pointer transition-colors ${
                tab === tb.id
                  ? 'bg-[#FDF8EC] text-[#B8860B] border-[#E6D3A3]'
                  : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5] hover:border-[#C9A24B]'
              }`}
            >
              {tb.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Layout: Filter Sidebar + Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Filter Sidebar / Mobile Drawer */}
        <aside
          className={`${
            mobileDrawerOpen ? 'block' : 'hidden lg:block'
          } lg:col-span-3 al-sagha-card p-5 space-y-4`}
        >
          <div className="flex items-center justify-between border-b border-[#E8E2D5] pb-3">
            <span className="text-sm font-black text-[#111827] flex items-center gap-1.5">
              <SlidersHorizontal className="w-4 h-4 text-[#B8860B]" />
              <span>{isAr ? 'تصفية النتائج' : 'Refine Results'}</span>
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-bold text-[#1E40AF] hover:underline cursor-pointer"
            >
              {t('alsagha.filters.resetFilters')}
            </button>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.category')}
              </label>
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
            </div>

            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {isAr ? 'نوع القطعة' : 'Piece Type'}
              </label>
              <input
                type="text"
                value={pieceType}
                onChange={(e) => setPieceType(e.target.value)}
                placeholder={isAr ? 'خاتم، غويشة، سبيكة...' : 'Ring, Bangle, Bar...'}
                className="al-sagha-input text-xs"
              />
            </div>

            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.karat')}
              </label>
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
            </div>

            <div className="grid grid-cols-2 gap-2">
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
            </div>

            <div className="grid grid-cols-2 gap-2">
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
            </div>

            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.governorate')}
              </label>
              <select
                value={governorate}
                onChange={(e) => {
                  setGovernorate(e.target.value);
                  setCity('');
                  setDistrict('');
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
            </div>

            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.city')}
              </label>
              <select
                value={city}
                disabled={!selectedGov}
                onChange={(e) => {
                  setCity(e.target.value);
                  setDistrict('');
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
            </div>

            <div>
              <label className="block font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.district')}
              </label>
              <select
                value={district}
                disabled={!selectedCity}
                onChange={(e) => {
                  setDistrict(e.target.value);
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
            </div>

            <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 font-bold text-[#111827] cursor-pointer">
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

            <label className="min-h-[44px] px-3 rounded-xl bg-[#FAF8F4] border border-[#D8CEBA] flex items-center gap-2 font-bold text-[#111827] cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="w-4 h-4 accent-[#047857]"
              />
              <span>{isAr ? 'المنتجات المتوفرة فقط' : 'Available Products Only'}</span>
            </label>

            <button
              type="button"
              onClick={() => {
                setPage(1);
                void runSearch(1);
              }}
              className="al-sagha-btn-primary w-full text-xs"
            >
              {t('alsagha.filters.applyFilters')}
            </button>
          </div>
        </aside>

        {/* Results Column */}
        <div className="lg:col-span-9 space-y-6">
          <div className="flex items-center justify-between text-xs font-bold text-[#4B5563] px-1 al-sagha-num">
            <span>{t('alsagha.filters.resultsCount', { count: pagination.total })}</span>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="al-sagha-card h-72 al-sagha-skeleton" />
              ))}
            </div>
          ) : errorMsg ? (
            <div className="al-sagha-card p-10 text-center space-y-3">
              <AlertCircle className="w-10 h-10 text-[#B91C1C] mx-auto" />
              <p className="text-sm font-bold text-[#B91C1C]">{errorMsg}</p>
              <button
                type="button"
                onClick={() => void runSearch(page)}
                className="al-sagha-btn-secondary text-xs"
              >
                <RefreshCw className="w-4 h-4" />
                <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
              </button>
            </div>
          ) : !hasAnyResults ? (
            <div className="al-sagha-card p-10 text-center space-y-3">
              <Search className="w-10 h-10 text-[#6B7280] mx-auto" />
              <h3 className="text-base font-extrabold text-[#111827]">
                {isAr ? 'لا توجد نتائج مطابقة لمعايير البحث' : 'No matching results found'}
              </h3>
              <p className="text-xs sm:text-sm text-[#6B7280] max-w-md mx-auto">
                {isAr
                  ? 'جرّب تخفيف الفلاتر المحددة أو البحث بكلمات أوسع للوصول إلى العروض المتاحة.'
                  : 'Try broadening your keywords or resetting active filters.'}
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="al-sagha-btn-secondary text-xs"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{t('alsagha.filters.resetFilters')}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {/* Store Products / Bullion Section */}
              {products.length > 0 && (
                <section className="space-y-3">
                  {tab === 'all' && (
                    <h2 className="text-base font-black text-[#111827] flex items-center gap-2">
                      <Layers className="w-4.5 h-4.5 text-[#B8860B]" />
                      <span>{isAr ? 'منتجات المتاجر والسبائك' : 'Store Products & Bullion'}</span>
                    </h2>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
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
                </section>
              )}

              {/* Used Gold Listings Section */}
              {listings.length > 0 && (
                <section className="space-y-3">
                  {tab === 'all' && (
                    <h2 className="text-base font-black text-[#111827] flex items-center gap-2">
                      <Coins className="w-4.5 h-4.5 text-[#B8860B]" />
                      <span>{isAr ? 'إعلانات الذهب المستعمل' : 'Used Gold Listings'}</span>
                    </h2>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {listings.map((item) => (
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

              {/* Shops & Stores Section */}
              {shops.length > 0 && (
                <section className="space-y-3">
                  {tab === 'all' && (
                    <h2 className="text-base font-black text-[#111827] flex items-center gap-2">
                      <Building2 className="w-4.5 h-4.5 text-[#1E40AF]" />
                      <span>{isAr ? 'محلات ومتاجر الذهب' : 'Gold Shops & Stores'}</span>
                    </h2>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                    {shops.map((sh) => (
                      <SaghaShopCard
                        key={sh.id}
                        shop={sh}
                        bootstrap={bootstrap}
                        onOpen={(s) =>
                          onNavigatePath(
                            tab === 'stores' || sh.hasActiveStore
                              ? `/al-sagha/stores/${sh.storeSlug || s}`
                              : `/al-sagha/shops/${s}`
                          )
                        }
                      />
                    ))}
                  </div>
                </section>
              )}

              <SaghaPagination
                page={pagination.page}
                totalPages={pagination.totalPages}
                onPageChange={(next) => setPage(next)}
              />
            </div>
          )}
        </div>
      </div>

      <SaghaLegalBanner />
    </div>
  );
};

// ============================================================================
// 2. LOCAL SEO DISCOVERY LANDING VIEW
//    (/al-sagha/location/:govSlug/:citySlug?, /al-sagha/governorate/:govSlug, /al-sagha/category/:catSlug)
// ============================================================================

export const SaghaLocalLandingView: React.FC<{
  mode: 'location' | 'governorate' | 'category';
  primarySlug: string;
  subSlug?: string;
  bootstrap: SaghaBootstrapData | null;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onNavigatePath: (path: string) => void;
}> = ({
  mode,
  primarySlug,
  subSlug,
  bootstrap,
  favoriteKeys,
  onToggleFavorite,
  onNavigatePath,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const BreadcrumbSep = isAr ? ChevronLeft : ChevronRight;

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [govMeta, setGovMeta] = useState<{ slug: string; nameAr: string; nameEn: string } | null>(null);
  const [cityMeta, setCityMeta] = useState<{ slug: string; nameAr: string; nameEn: string } | null>(null);
  const [catMeta, setCatMeta] = useState<{ slug: string; nameAr: string; nameEn: string } | null>(null);
  const [subCities, setSubCities] = useState<Array<{ id?: any; slug?: string; nameAr: string; nameEn: string }>>([]);
  const [shops, setShops] = useState<SaghaShop[]>([]);
  const [stores, setStores] = useState<SaghaShop[]>([]);
  const [listings, setListings] = useState<SaghaListing[]>([]);
  const [products, setProducts] = useState<SaghaProduct[]>([]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setNotFound(false);

    const loadData = async () => {
      if (mode === 'category') {
        const matchedCat = (bootstrap?.categories || []).find(
          (c) =>
            c.slug.toLowerCase() === primarySlug.toLowerCase() ||
            c.id.toLowerCase() === primarySlug.toLowerCase()
        );
        if (bootstrap && !matchedCat) {
          if (mounted) {
            setNotFound(true);
            setLoading(false);
          }
          return;
        }
        try {
          const searchRes = await saghaService.search({
            tab: 'all',
            category: primarySlug,
            limit: 16,
          });
          if (!mounted) return;
          setCatMeta(
            matchedCat
              ? { slug: matchedCat.slug, nameAr: matchedCat.nameAr, nameEn: matchedCat.nameEn }
              : { slug: primarySlug, nameAr: primarySlug, nameEn: primarySlug }
          );
          setListings(searchRes.listings);
          setProducts(searchRes.products);
          setShops(searchRes.shops);
          setStores([]);
        } catch {
          if (mounted) setNotFound(true);
        } finally {
          if (mounted) setLoading(false);
        }
        return;
      }

      // Location / Governorate SEO Landing
      try {
        const locRes = await saghaService.getLocationLanding(primarySlug, subSlug);
        if (!mounted) return;
        const g = locRes.governorate;
        const c = locRes.city;
        if (!g && locRes.shops.length === 0 && locRes.listings.length === 0) {
          setNotFound(true);
          return;
        }
        setGovMeta({
          slug: g?.slug || primarySlug,
          nameAr: g?.nameAr || g?.name_ar || primarySlug,
          nameEn: g?.nameEn || g?.name_en || primarySlug,
        });
        setCityMeta(
          c
            ? {
                slug: c.slug || subSlug || '',
                nameAr: c.nameAr || c.name_ar || subSlug || '',
                nameEn: c.nameEn || c.name_en || subSlug || '',
              }
            : null
        );
        setSubCities(locRes.cities || []);
        setShops(locRes.shops);
        setStores(locRes.stores);
        setListings(locRes.listings);
        setProducts(locRes.products);
      } catch (err: any) {
        if (!mounted) return;
        // If backend /api/sagha/location route is not yet mounted vs real 404 on unknown slug:
        const matchedGov = (bootstrap?.governorates || []).find(
          (g) =>
            g.slug?.toLowerCase() === primarySlug.toLowerCase() ||
            String(g.id).toLowerCase() === primarySlug.toLowerCase()
        );
        const matchedCity = subSlug
          ? matchedGov?.cities.find(
              (ct) =>
                ct.slug?.toLowerCase() === subSlug.toLowerCase() ||
                String(ct.id).toLowerCase() === subSlug.toLowerCase()
            )
          : undefined;

        if (!matchedGov || (subSlug && !matchedCity)) {
          setNotFound(true);
        } else {
          // Valid seeded governorate/city fallback via unified search
          try {
            const searchRes = await saghaService.search({
              tab: 'all',
              governorate: matchedGov.slug || matchedGov.id,
              city: matchedCity ? matchedCity.slug || matchedCity.id : undefined,
              limit: 16,
            });
            if (!mounted) return;
            setGovMeta({
              slug: matchedGov.slug || String(matchedGov.id),
              nameAr: matchedGov.nameAr,
              nameEn: matchedGov.nameEn,
            });
            setCityMeta(
              matchedCity
                ? {
                    slug: matchedCity.slug || String(matchedCity.id),
                    nameAr: matchedCity.nameAr,
                    nameEn: matchedCity.nameEn,
                  }
                : null
            );
            setSubCities(matchedGov.cities);
            setShops(searchRes.shops);
            setStores(searchRes.shops.filter((s) => s.hasActiveStore));
            setListings(searchRes.listings);
            setProducts(searchRes.products);
          } catch {
            if (mounted) setNotFound(true);
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    void loadData();
    return () => {
      mounted = false;
    };
  }, [mode, primarySlug, subSlug, bootstrap]);

  // SEO Head Metadata & BreadcrumbList JSON-LD (or noIndex 404)
  useEffect(() => {
    if (loading) return;

    if (notFound) {
      updateHeadMetaData({
        title: isAr ? 'الصفحة المطلوبة غير موجودة | الصاغة' : 'Page Not Found | Al-Sagha',
        description: isAr
          ? 'لم يتم العثور على النطاق الجغرافي أو التصنيف المطلوب في دليل الصاغة.'
          : 'The requested location or category could not be found.',
        noIndex: true,
        lang: language,
      });
      return;
    }

    if (mode === 'category' && catMeta) {
      const catLabel = isAr ? catMeta.nameAr : catMeta.nameEn || catMeta.nameAr;
      const canonicalPath = buildLocalizedPath(`/al-sagha/category/${catMeta.slug}`, language);
      updateHeadMetaData({
        title: isAr
          ? `${catLabel} للبيع في مصر – متاجر الصاغة والذهب المستعمل`
          : `${catLabel} in Egypt – Al-Sagha Marketplace`,
        description: isAr
          ? `تصفح عروض ${catLabel} من محلات ومتاجر الذهب الموثقة وإعلانات الذهب المستعمل في مصر.`
          : `Explore ${catLabel} from verified gold stores and moderated used-gold listings in Egypt.`,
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
              name: catLabel,
              item: `https://goldpulselive.com${canonicalPath}`,
            },
          ],
        },
      });
      return;
    }

    if (govMeta) {
      const govLabel = isAr ? govMeta.nameAr : govMeta.nameEn || govMeta.nameAr;
      const cityLabel = cityMeta ? (isAr ? cityMeta.nameAr : cityMeta.nameEn || cityMeta.nameAr) : '';
      const placeLabel = cityLabel ? `${cityLabel}، ${govLabel}` : govLabel;
      const basePath = cityMeta?.slug
        ? `/al-sagha/location/${govMeta.slug}/${cityMeta.slug}`
        : `/al-sagha/location/${govMeta.slug}`;
      const canonicalPath = buildLocalizedPath(basePath, language);

      const crumbs: any[] = [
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
          name: govLabel,
          item: `https://goldpulselive.com${buildLocalizedPath(`/al-sagha/location/${govMeta.slug}`, language)}`,
        },
      ];
      if (cityMeta && cityLabel) {
        crumbs.push({
          '@type': 'ListItem',
          position: 4,
          name: cityLabel,
          item: `https://goldpulselive.com${canonicalPath}`,
        });
      }

      updateHeadMetaData({
        title: isAr
          ? `محلات الذهب والذهب المستعمل في ${placeLabel} | الصاغة`
          : `Gold Shops & Pre-Owned Gold in ${placeLabel} | Al-Sagha`,
        description: isAr
          ? `دليل محلات ومتاجر الذهب الموثقة وأحدث إعلانات الذهب المستعمل والسبائك في ${placeLabel} على منصة الصاغة.`
          : `Discover verified gold shops, active jewelry stores, and used gold listings in ${placeLabel}.`,
        canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
        lang: language,
        jsonLd: {
          '@type': 'BreadcrumbList',
          itemListElement: crumbs,
        },
      });
    }
  }, [loading, notFound, mode, govMeta, cityMeta, catMeta, isAr, language]);

  if (loading) {
    return <div className="al-sagha-card h-80 al-sagha-skeleton" />;
  }

  if (notFound) {
    return (
      <div className="al-sagha-card p-10 text-center space-y-4">
        <MapPin className="w-10 h-10 text-[#6B7280] mx-auto" />
        <h1 className="text-lg font-black text-[#111827]">
          {isAr
            ? 'عذرًا، الصفحة أو المنطقة المطلوبة غير متوفرة (404)'
            : 'Requested Location or Category Not Found (404)'}
        </h1>
        <p className="text-xs sm:text-sm text-[#6B7280] max-w-md mx-auto">
          {isAr
            ? 'يمكنك تصفح دليل محلات الذهب في جميع محافظات مصر أو استخدام البحث الموحد.'
            : 'Explore all Egyptian governorates or use Unified Search.'}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha')}
            className="al-sagha-btn-primary text-xs"
          >
            {isAr ? 'العودة إلى الصاغة' : 'Back to Al-Sagha'}
          </button>
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/search')}
            className="al-sagha-btn-secondary text-xs"
          >
            {isAr ? 'البحث الشامل' : 'Unified Search'}
          </button>
        </div>
      </div>
    );
  }

  const govLabel = govMeta ? (isAr ? govMeta.nameAr : govMeta.nameEn || govMeta.nameAr) : '';
  const cityLabel = cityMeta ? (isAr ? cityMeta.nameAr : cityMeta.nameEn || cityMeta.nameAr) : '';
  const catLabel = catMeta ? (isAr ? catMeta.nameAr : catMeta.nameEn || catMeta.nameAr) : '';
  const headingTitle =
    mode === 'category'
      ? isAr
        ? `${catLabel} في سوق الصاغة`
        : `${catLabel} on Al-Sagha`
      : isAr
      ? `سوق الذهب ومحلات الصاغة في ${cityLabel ? `${cityLabel} – ${govLabel}` : govLabel}`
      : `Gold Shops & Listings in ${cityLabel ? `${cityLabel}, ${govLabel}` : govLabel}`;

  return (
    <div className="space-y-6">
      {/* Visible Breadcrumbs + Local Header */}
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#6B7280]"
        >
          <button
            type="button"
            onClick={() => onNavigatePath('/')}
            className="hover:text-[#111827] cursor-pointer"
          >
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <BreadcrumbSep className="w-3.5 h-3.5" />
          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha')}
            className="hover:text-[#111827] cursor-pointer"
          >
            {isAr ? 'الصاغة' : 'Al-Sagha'}
          </button>
          {mode === 'category' && catMeta ? (
            <>
              <BreadcrumbSep className="w-3.5 h-3.5" />
              <span className="text-[#B8860B] font-extrabold">{catLabel}</span>
            </>
          ) : (
            <>
              {govMeta && (
                <>
                  <BreadcrumbSep className="w-3.5 h-3.5" />
                  {cityMeta ? (
                    <button
                      type="button"
                      onClick={() => onNavigatePath(`/al-sagha/location/${govMeta.slug}`)}
                      className="hover:text-[#111827] cursor-pointer"
                    >
                      {govLabel}
                    </button>
                  ) : (
                    <span className="text-[#B8860B] font-extrabold">{govLabel}</span>
                  )}
                </>
              )}
              {cityMeta && (
                <>
                  <BreadcrumbSep className="w-3.5 h-3.5" />
                  <span className="text-[#B8860B] font-extrabold">{cityLabel}</span>
                </>
              )}
            </>
          )}
        </nav>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">{headingTitle}</h1>
            <p className="text-xs sm:text-sm text-[#4B5563] mt-1">
              {isAr
                ? 'تصفح المحلات الموثقة والمتاجر الإلكترونية النشطة وأحدث إعلانات الذهب المستعمل المعتمدة.'
                : 'Explore verified gold shops, active online stores, and moderated pre-owned gold listings.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() =>
              onNavigatePath(
                mode === 'category'
                  ? `/al-sagha/search?category=${encodeURIComponent(primarySlug)}`
                  : `/al-sagha/search?governorate=${encodeURIComponent(govMeta?.slug || primarySlug)}${
                      cityMeta?.slug ? `&city=${encodeURIComponent(cityMeta.slug)}` : ''
                    }`
              )
            }
            className="al-sagha-btn-secondary text-xs"
          >
            <Search className="w-4 h-4 text-[#1E40AF]" />
            <span>{isAr ? 'فلترة متقدمة في هذا النطاق' : 'Advanced Filter'}</span>
          </button>
        </div>

        {/* City Sub-links when viewing a Governorate */}
        {mode !== 'category' && !cityMeta && govMeta && subCities.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F2EDE2]">
            <span className="text-xs font-bold text-[#6B7280]">
              {isAr ? 'المدن والمناطق:' : 'Cities:'}
            </span>
            {subCities.map((ct, idx) => {
              const cSlug = ct.slug || String(ct.id || '');
              if (!cSlug) return null;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onNavigatePath(`/al-sagha/location/${govMeta.slug}/${cSlug}`)}
                  className="px-3 py-1.5 rounded-xl bg-[#FAF8F4] hover:bg-[#FDF8EC] border border-[#E8E2D5] hover:border-[#E6D3A3] text-xs font-bold text-[#111827] cursor-pointer"
                >
                  {isAr ? ct.nameAr : ct.nameEn || ct.nameAr}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Active Stores & Verified Shops */}
      {(stores.length > 0 || shops.length > 0) && (
        <section className="space-y-3">
          <h2 className="text-lg font-black text-[#111827] flex items-center gap-2">
            <Store className="w-5 h-5 text-[#1E40AF]" />
            <span>
              {isAr ? 'محلات ومتاجر الذهب في المنطقة' : 'Gold Shops & Stores in Area'}
            </span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(shops.length > 0 ? shops : stores).map((sh) => (
              <SaghaShopCard
                key={sh.id}
                shop={sh}
                bootstrap={bootstrap}
                onOpen={(s) =>
                  onNavigatePath(
                    sh.hasActiveStore
                      ? `/al-sagha/stores/${sh.storeSlug || s}`
                      : `/al-sagha/shops/${s}`
                  )
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Store Products */}
      {products.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-black text-[#111827] flex items-center gap-2">
            <Layers className="w-5 h-5 text-[#B8860B]" />
            <span>{isAr ? 'معروضات المتاجر والسبائك' : 'Store Products & Bullion'}</span>
          </h2>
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
        </section>
      )}

      {/* Approved Used-Gold Listings */}
      <section className="space-y-3">
        <h2 className="text-lg font-black text-[#111827] flex items-center gap-2">
          <Coins className="w-5 h-5 text-[#B8860B]" />
          <span>{isAr ? 'إعلانات الذهب المستعمل' : 'Used Gold Listings'}</span>
        </h2>
        {listings.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {listings.map((l) => (
              <SaghaListingCard
                key={l.id}
                listing={l}
                bootstrap={bootstrap}
                isFavorited={favoriteKeys.has(`listing:${l.id}`)}
                onToggleFavorite={(id) => onToggleFavorite('listing', id)}
                onOpen={(s) => onNavigatePath(`/al-sagha/used-gold/${s}`)}
              />
            ))}
          </div>
        ) : (
          <div className="al-sagha-card p-8 text-center space-y-2">
            <p className="text-sm font-bold text-[#4B5563]">
              {isAr
                ? 'لا توجد إعلانات معروضة حاليًا في هذا النطاق — كن أول من يضيف إعلانه مجانًا.'
                : 'No published listings in this scope right now.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigatePath('/al-sagha/sell')}
              className="al-sagha-btn-primary text-xs"
            >
              {isAr ? '+ أضف إعلانك مجانًا' : '+ Post Free Listing'}
            </button>
          </div>
        )}
      </section>

      <SaghaLegalBanner />
    </div>
  );
};
