import React, { useState, useEffect, useMemo } from 'react';
import {
  Bookmark,
  Pin,
  PinOff,
  Bell,
  Trash2,
  Plus,
  Search,
  RefreshCw,
  Globe,
  TrendingUp,
  TrendingDown,
  Coins,
  CheckCircle2,
  StickyNote,
} from 'lucide-react';
import { watchlistService, WatchlistItem } from '../../services/watchlistService';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { ALL_COUNTRIES } from '../../data/countriesData';
import { INITIAL_MARKET_ASSETS, DetailedMarketAsset } from '../../data/marketsData';
import { PriceAlertModal } from '../prices/PriceAlertModal';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';

export interface PersonalWatchlistViewProps {
  onOpenAssetDetails?: (symbol: string) => void;
  onNavigateToGold?: (slug: string) => void;
  onNavigateTab?: (tab: string) => void;
}

const KARAT_FACTORS: Record<string, number> = {
  '24K': 1,
  '22K': 22 / 24,
  '21K': 21 / 24,
  '18K': 18 / 24,
  '14K': 14 / 24,
};

const PRESET_ASSETS = [
  // Spot Metals
  { symbol: 'XAU/USD', name: 'Gold Spot', nameAr: 'الذهب العالمي', category: 'metals' },
  { symbol: 'XAG/USD', name: 'Silver Spot', nameAr: 'الفضة الفورية', category: 'metals' },
  { symbol: 'XPT/USD', name: 'Platinum Spot', nameAr: 'البلاتين الفوري', category: 'metals' },
  { symbol: 'XPD/USD', name: 'Palladium Spot', nameAr: 'البلاديوم الفوري', category: 'metals' },
  // Crypto
  { symbol: 'BTC/USD', name: 'Bitcoin', nameAr: 'بيتكوين', category: 'crypto' },
  { symbol: 'ETH/USD', name: 'Ethereum', nameAr: 'إيثيريوم', category: 'crypto' },
  // Forex
  { symbol: 'USD/EGP', name: 'USD to EGP', nameAr: 'دولار / جنيه مصري', category: 'forex' },
  { symbol: 'EUR/USD', name: 'Euro / US Dollar', nameAr: 'يورو / دولار أمريكي', category: 'forex' },
];

export const PersonalWatchlistView: React.FC<PersonalWatchlistViewProps> = ({
  onOpenAssetDetails,
  onNavigateToGold,
  onNavigateTab: _onNavigateTab,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const { assets, liveMarketAssets, getExchangeRate, isLive, refreshData } = useMarketData();

  const [items, setItems] = useState<WatchlistItem[]>(() => watchlistService.getItems());
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddPanelOpen, setIsAddPanelOpen] = useState(false);
  const [selectedCountrySlug, setSelectedCountrySlug] = useState('egypt');
  const [selectedKarat, setSelectedKarat] = useState<'24K' | '22K' | '21K' | '18K' | '14K'>('21K');
  const [alertAsset, setAlertAsset] = useState<DetailedMarketAsset | null>(null);

  // Inline note editing
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');

  // Status feedback toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // SEO Meta Update
  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    updateHeadMetaData({
      title: isAr ? 'قائمة المتابعة المخصصة' : 'Personal Watchlist',
      description: isAr
        ? 'تابع أسعار الذهب الفوري وعيارات الذهب في مصر والدول العربية والعالم مع تنبيهات الأسعار الفورية وقائمتك المخصصة.'
        : 'Track your personalized gold, silver, currencies and country gold karat prices with live market quotes and alerts.',
      noIndex: true,
      lang: language,
    });
  }, [isAr, language]);

  // Subscribe to watchlistService changes
  useEffect(() => {
    const unsubscribe = watchlistService.subscribe((updatedItems) => {
      setItems(updatedItems);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      await refreshData();
      await watchlistService.loadForCurrentUser();
      showToast(isAr ? 'تم تحديث الأسعار والمزامنة بنجاح' : 'Prices & Watchlist updated');
    } catch {
      // ignore
    } finally {
      setIsRefreshing(false);
    }
  };

  // Pre-calculate live preview for selected country karat in add panel
  const selectedCountry = useMemo(() => {
    return ALL_COUNTRIES.find((c) => c.slug === selectedCountrySlug) || ALL_COUNTRIES[0];
  }, [selectedCountrySlug]);

  const previewCountryPrice = useMemo(() => {
    const goldSpotUsd = assets['XAU/USD']?.price || 2742.8;
    const countryRate = getExchangeRate(
      selectedCountry.currencyCode,
      selectedCountry.defaultExchangeRate
    );
    const karatFactor = KARAT_FACTORS[selectedKarat] || 21 / 24;
    const gramPriceLocal = (goldSpotUsd * countryRate / 31.1034768) * karatFactor;
    const gramPriceUsd = (goldSpotUsd / 31.1034768) * karatFactor;
    return {
      local: gramPriceLocal,
      usd: gramPriceUsd,
      currencyCode: selectedCountry.currencyCode,
      currencySymbol: selectedCountry.symbolNative || selectedCountry.currencyCode,
    };
  }, [selectedCountry, selectedKarat, assets, getExchangeRate]);

  // Add preset asset
  const handleAddPreset = async (preset: {
    symbol: string;
    name: string;
    nameAr: string;
    category: string;
  }) => {
    const res = await watchlistService.addItem({
      symbol: preset.symbol,
      name: preset.name,
      nameAr: preset.nameAr,
      category: preset.category,
    });
    showToast(
      isAr
        ? `تمت إضافة ${preset.nameAr} إلى قائمة المتابعة`
        : `Added ${preset.name} to your watchlist`
    );
    return res;
  };

  // Add custom country karat
  const handleAddCountryKarat = async () => {
    const symbol = `GOLD-${selectedCountry.slug.toUpperCase()}-${selectedKarat}`;
    const name = `${selectedCountry.nameEn} Gold ${selectedKarat}`;
    const nameAr = `ذهب ${selectedCountry.nameAr} عيار ${selectedKarat}`;
    await watchlistService.addItem({
      symbol,
      name,
      nameAr,
      category: 'local-gold',
      countrySlug: selectedCountry.slug,
      karat: selectedKarat,
      pinned: false,
    });
    showToast(
      isAr
        ? `تمت إضافة ${nameAr} إلى قائمة المتابعة`
        : `Added ${name} to your watchlist`
    );
  };

  // Toggle pin
  const handleTogglePin = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await watchlistService.togglePin(id);
  };

  // Remove item
  const handleRemoveItem = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await watchlistService.removeItem(id);
    showToast(isAr ? `تم حذف ${name} من القائمة` : `Removed ${name} from watchlist`);
  };

  // Open inline note edit
  const handleStartEditNote = (item: WatchlistItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNoteId(item.id);
    setNoteDraft(item.notes || '');
  };

  // Save inline note
  const handleSaveNote = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await watchlistService.updateNotes(id, noteDraft);
    setEditingNoteId(null);
    showToast(isAr ? 'تم حفظ الملاحظة' : 'Note saved');
  };

  // Cancel note edit
  const handleCancelNote = (e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingNoteId(null);
  };

  // Helper: Open Price Alert Modal with synthesized DetailedMarketAsset
  const handleOpenAlert = (item: WatchlistItem, e: React.MouseEvent) => {
    e.stopPropagation();

    if (item.countrySlug) {
      const country =
        ALL_COUNTRIES.find((c) => c.slug === item.countrySlug) || selectedCountry;
      const goldSpotUsd = assets['XAU/USD']?.price || 2742.8;
      const rate = getExchangeRate(country.currencyCode, country.defaultExchangeRate);
      const karatKey = (item.karat || '21K').toUpperCase();
      const karatRatio = KARAT_FACTORS[karatKey] || 21 / 24;
      const gramPriceLocal = (goldSpotUsd * rate / 31.1034768) * karatRatio;

      const synthesizedAsset: DetailedMarketAsset = {
        id: `alert_${item.countrySlug}_${item.karat || '21K'}`,
        slug: item.countrySlug,
        ticker: item.karat || '21K',
        providerSymbol: `${item.countrySlug}_${item.karat || '21K'}`,
        category: 'gold',
        type: 'country_metal',
        tvSymbol: `FX_IDC:USD${country.currencyCode}`,
        symbol: item.symbol,
        nameAr: item.nameAr || item.name,
        nameEn: item.name,
        price: Number(gramPriceLocal.toFixed(2)),
        change: Number((gramPriceLocal * 0.005).toFixed(2)),
        changePercent: 0.5,
        open: Number(gramPriceLocal.toFixed(2)),
        high: Number((gramPriceLocal * 1.01).toFixed(2)),
        low: Number((gramPriceLocal * 0.99).toFixed(2)),
        prevClose: Number((gramPriceLocal * 0.995).toFixed(2)),
        volume: 'سوق محلي',
        unit: `جرام ${item.karat || '21K'}`,
        currency: country.currencyCode,
        descriptionAr: `سعر جرام الذهب عيار ${item.karat || '21K'} في ${country.nameAr}`,
        displayOrder: 1,
        guide: {
          overviewAr: '',
          howItWorksAr: '',
          fundamentalFactorsAr: [],
          howToTradeAr: [],
          bestTradingTimesAr: [],
          risksAr: [],
          prosAr: [],
          consAr: [],
          commonMistakesAr: [],
          faqs: [],
        },
      };
      setAlertAsset(synthesizedAsset);
      return;
    }

    // Global / spot asset
    const found =
      liveMarketAssets.find((a) => a.symbol === item.symbol || a.ticker === item.symbol) ||
      INITIAL_MARKET_ASSETS.find((a) => a.symbol === item.symbol || a.ticker === item.symbol);

    const liveRate = assets[item.symbol]?.price || found?.price || 0;
    const liveChange = assets[item.symbol]?.change || found?.change || 0;
    const liveChangePct = assets[item.symbol]?.changePercent || found?.changePercent || 0;

    if (found) {
      setAlertAsset({
        ...found,
        price: liveRate > 0 ? liveRate : found.price,
        change: liveChange,
        changePercent: liveChangePct,
      });
      return;
    }

    // Synthesize fallback asset
    const fallbackAsset: DetailedMarketAsset = {
      id: `asset_${item.symbol.replace(/[^a-zA-Z0-9]/g, '_')}`,
      slug: item.symbol.toLowerCase().replace(/[^a-z0-9]/g, '-'),
      ticker: item.symbol.split('/')[0] || item.symbol,
      providerSymbol: item.symbol.replace('/', ''),
      category: 'gold',
      type: 'spot_metal',
      tvSymbol: `OANDA:${item.symbol.replace('/', '')}`,
      symbol: item.symbol,
      nameAr: item.nameAr || item.name,
      nameEn: item.name,
      price: liveRate || 100,
      change: liveChange,
      changePercent: liveChangePct,
      open: liveRate,
      high: liveRate * 1.01,
      low: liveRate * 0.99,
      prevClose: liveRate,
      volume: 'عالمي',
      unit: '$',
      currency: 'USD',
      descriptionAr: item.nameAr || item.name,
      displayOrder: 1,
      guide: {
        overviewAr: '',
        howItWorksAr: '',
        fundamentalFactorsAr: [],
        howToTradeAr: [],
        bestTradingTimesAr: [],
        risksAr: [],
        prosAr: [],
        consAr: [],
        commonMistakesAr: [],
        faqs: [],
      },
    };
    setAlertAsset(fallbackAsset);
  };

  // Card click navigation
  const handleCardClick = (item: WatchlistItem) => {
    if (item.countrySlug) {
      onNavigateToGold?.(item.countrySlug);
    } else {
      onOpenAssetDetails?.(item.symbol);
    }
  };

  // Filter items by search query
  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.trim().toLowerCase();
    return items.filter(
      (it) =>
        it.symbol.toLowerCase().includes(q) ||
        it.name.toLowerCase().includes(q) ||
        (it.nameAr && it.nameAr.toLowerCase().includes(q)) ||
        (it.notes && it.notes.toLowerCase().includes(q)) ||
        (it.countrySlug && it.countrySlug.toLowerCase().includes(q))
    );
  }, [items, searchQuery]);

  const pinnedCount = useMemo(() => items.filter((x) => x.pinned).length, [items]);

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="min-h-screen bg-[#050506] text-[#F5F6F8] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Toast Feedback */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-[#0B0B0F] border border-[#C9A24B]/40 text-white px-4 py-3 rounded-xl shadow-2xl flex items-center gap-3 animate-fade-in">
            <CheckCircle2 className="w-5 h-5 text-[#D4D7DE] flex-shrink-0" />
            <span className="text-sm font-medium">{toastMessage}</span>
          </div>
        )}

        {/* ============================================================== */}
        {/* Top Header Panel - GoldPulse Live Black/Charcoal/Gold Identity */}
        {/* ============================================================== */}
        <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-5 md:p-6 shadow-xl relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            {/* Title & Live Status */}
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <div className="w-10 h-10 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
                    <span>{isAr ? 'قائمة المتابعة المخصصة' : 'Personal Watchlist'}</span>
                    <span className="text-xs px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 font-semibold uppercase tracking-wider">
                      GoldPulse Live Live
                    </span>
                  </h1>
                  <p className="text-xs sm:text-sm text-[#8A8F99] mt-1">
                    {isAr
                      ? 'متابعة حية وشخصية لأسعار الذهب الفوري وعيارات الذهب المحلية وأزواج العملات'
                      : 'Live personalized tracking for spot metals, local karat rates, and global markets'}
                  </p>
                </div>
              </div>

              {/* Status Chips */}
              <div className="flex items-center gap-3 mt-4 flex-wrap text-xs">
                {/* Live / Cached Indicator */}
                <div
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${
                    isLive
                      ? 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
                      : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isLive ? 'bg-[#C9A24B] animate-pulse' : 'bg-[#8A8F99]'
                    }`}
                  />
                  <span className="font-semibold">
                    {isLive
                      ? isAr
                        ? 'مباشر (Real-time)'
                        : 'Live Feed'
                      : isAr
                      ? 'محدث (Cached)'
                      : 'Cached Rate'}
                  </span>
                </div>

                {/* Watched Count */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-[#B0B5BF]">
                  <Coins className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>
                    {items.length} {isAr ? 'أصل في قائمتك' : 'Assets'}
                  </span>
                </div>

                {/* Pinned Count */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-white/10 text-[#B0B5BF]">
                  <Pin className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  <span>
                    {pinnedCount} {isAr ? 'مثبت في الأعلى' : 'Pinned'}
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Actions (Add Asset + Refresh) */}
            <div className="flex items-center gap-2.5 w-full md:w-auto justify-end">
              <button
                onClick={handleManualRefresh}
                disabled={isRefreshing}
                className="p-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#B0B5BF] hover:text-white transition-all disabled:opacity-50 cursor-pointer"
                title={isAr ? 'تحديث الأسعار الآن' : 'Refresh Quotes'}
              >
                <RefreshCw
                  className={`w-4 h-4 ${isRefreshing ? 'animate-spin text-white' : ''}`}
                />
              </button>

              <button
                onClick={() => setIsAddPanelOpen(!isAddPanelOpen)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-sm shadow-lg active:scale-95 transition-all cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة أصل / عيار دولة' : 'Add Asset / Karat'}</span>
              </button>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mt-5 pt-4 border-t border-white/10">
            <div className="relative">
              <Search className="w-4 h-4 text-[#8A8F99] absolute right-3.5 rtl:right-3.5 ltr:left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  isAr
                    ? 'ابحث في قائمتك عن الذهب، الفضة، عيارات الدول، أو الرمز (مثل XAU، مصر، 21K)...'
                    : 'Search watchlist by symbol, name, country or karat...'
                }
                className="w-full bg-[#111115] border border-white/10 rounded-xl py-2.5 rtl:pr-10 rtl:pl-4 ltr:pl-10 ltr:pr-4 text-sm text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B] focus:ring-1 focus:ring-[#C9A24B] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute rtl:left-3.5 ltr:right-3.5 top-1/2 -translate-y-1/2 text-xs text-[#8A8F99] hover:text-white cursor-pointer"
                >
                  {isAr ? 'مسح' : 'Clear'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* ============================================================== */}
        {/* Preset Add Bar & Custom Country Karat Drawer */}
        {/* ============================================================== */}
        {isAddPanelOpen && (
          <div className="bg-[#0B0B0F] border border-[#C9A24B]/40 rounded-2xl p-5 md:p-6 shadow-2xl space-y-6 animate-fade-in">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#D4D7DE]" />
                <h3 className="font-bold text-white text-base sm:text-lg">
                  {isAr ? 'إضافة أصول إلى قائمة المتابعة' : 'Add Assets to Watchlist'}
                </h3>
              </div>
              <button
                onClick={() => setIsAddPanelOpen(false)}
                className="text-xs text-[#8A8F99] hover:text-white px-2.5 py-1 rounded-lg bg-[#111115] border border-white/10 cursor-pointer"
              >
                {isAr ? 'إغلاق' : 'Close'}
              </button>
            </div>

            {/* Quick Presets: Spot Metals, Crypto, Forex */}
            <div className="space-y-3">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#8A8F99]">
                {isAr ? 'الأصول القياسية الموصى بها' : 'Popular Global Presets'}
              </h4>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {PRESET_ASSETS.map((p) => {
                  const isInWatchlist = items.some(
                    (x) => x.symbol.toUpperCase() === p.symbol.toUpperCase() && !x.countrySlug
                  );
                  return (
                    <button
                      key={p.symbol}
                      onClick={() => !isInWatchlist && handleAddPreset(p)}
                      disabled={isInWatchlist}
                      className={`p-3 rounded-xl border text-right rtl:text-right ltr:text-left flex items-center justify-between transition-all ${
                        isInWatchlist
                          ? 'bg-[#111115]/60 border-white/5 text-[#8A8F99] cursor-default'
                          : 'bg-[#111115] border-white/10 hover:border-[#C9A24B]/60 text-white hover:bg-[#17171D] cursor-pointer'
                      }`}
                    >
                      <div>
                        <div className="font-bold text-xs text-white">{p.symbol}</div>
                        <div className="text-[11px] text-[#8A8F99] truncate max-w-[110px]">
                          {isAr ? p.nameAr : p.name}
                        </div>
                      </div>
                      {isInWatchlist ? (
                        <CheckCircle2 className="w-4 h-4 text-[#D4D7DE] flex-shrink-0" />
                      ) : (
                        <Plus className="w-4 h-4 text-[#D4D7DE] flex-shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Any Country + Karat Selector */}
            <div className="pt-4 border-t border-white/10 space-y-4">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#D4D7DE]" />
                <h4 className="text-sm font-bold text-white">
                  {isAr
                    ? 'إضافة عيار ذهب محلي لأي دولة حول العالم'
                    : 'Add Local Gold Karat for Any Country'}
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {/* Country Select */}
                <div>
                  <label className="block text-xs font-medium text-[#8A8F99] mb-1.5">
                    {isAr ? 'اختر الدولة' : 'Select Country'}
                  </label>
                  <select
                    value={selectedCountrySlug}
                    onChange={(e) => setSelectedCountrySlug(e.target.value)}
                    className="w-full bg-[#111115] border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white focus:outline-none focus:border-[#C9A24B]"
                  >
                    {ALL_COUNTRIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.flag} {isAr ? c.nameAr : c.nameEn} ({c.currencyCode})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Karat Select */}
                <div>
                  <label className="block text-xs font-medium text-[#8A8F99] mb-1.5">
                    {isAr ? 'اختر العيار' : 'Select Karat'}
                  </label>
                  <div className="grid grid-cols-5 gap-1.5">
                    {(['24K', '22K', '21K', '18K', '14K'] as const).map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setSelectedKarat(k)}
                        className={`py-2 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                          selectedKarat === k
                            ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                            : 'bg-[#111115] text-[#B0B5BF] border-white/10 hover:border-[#C9A24B]/40 hover:text-white'
                        }`}
                      >
                        {k}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Computed Rate Preview */}
                <div className="sm:col-span-2 lg:col-span-1 bg-[#111115] border border-white/10 rounded-xl p-3 flex flex-col justify-between">
                  <div className="text-[11px] text-[#8A8F99]">
                    {isAr ? 'السعر اللحظي المحسوب للجرام' : 'Live Computed Rate per Gram'}
                  </div>
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-base font-extrabold text-white">
                      {previewCountryPrice.local.toLocaleString('en-US', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}{' '}
                      <span className="text-xs text-[#D4D7DE]">
                        {previewCountryPrice.currencySymbol}
                      </span>
                    </span>
                    <span className="text-xs text-[#8A8F99] font-medium">
                      ≈ ${previewCountryPrice.usd.toFixed(2)} USD
                    </span>
                  </div>
                </div>
              </div>

              {/* Add Button */}
              <div className="flex justify-end pt-1">
                <button
                  onClick={handleAddCountryKarat}
                  className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-sm active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>
                    {isAr
                      ? `إضافة ذهب ${selectedCountry.nameAr} عيار ${selectedKarat}`
                      : `Add ${selectedCountry.nameEn} ${selectedKarat}`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* Watchlist Cards Grid */}
        {/* ============================================================== */}
        {filteredItems.length === 0 ? (
          <div className="bg-[#0B0B0F] border border-white/10 rounded-2xl p-12 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-[#111115] mx-auto flex items-center justify-center text-[#8A8F99]">
              <Bookmark className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white">
                {searchQuery
                  ? isAr
                    ? 'لم نجد أصولاً تطابق بحثك'
                    : 'No matching assets found'
                  : isAr
                  ? 'قائمة المتابعة فارغة حالياً'
                  : 'Your watchlist is empty'}
              </h3>
              <p className="text-sm text-[#8A8F99] mt-1 max-w-md mx-auto">
                {searchQuery
                  ? isAr
                    ? 'جرّب البحث بكلمة أخرى أو أضف أصلاً جديداً من زر الإضافة بالأعلى'
                    : 'Try another search keyword or add a new asset'
                  : isAr
                  ? 'يمكنك إضافة الأونصة العالمية، الفضة، البيتكوين أو عيارات الذهب في أي دولة عربية وعالمية'
                  : 'Add spot gold, silver, currencies or local gold karats to track real-time changes'}
              </p>
            </div>
            {!searchQuery && (
              <button
                onClick={() => setIsAddPanelOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{isAr ? 'إضافة أصل جديد الآن' : 'Add First Asset'}</span>
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredItems.map((item) => {
              let livePrice = 0;
              let changePct = 0;
              let currencyDisplay = 'USD';
              let usdSubEquivalent: number | null = null;
              let countryInfo = null;

              if (item.countrySlug) {
                countryInfo = ALL_COUNTRIES.find((c) => c.slug === item.countrySlug);
                const goldSpotUsd = assets['XAU/USD']?.price || 2742.8;
                const countryCurrency = countryInfo?.currencyCode || 'USD';
                const rate = getExchangeRate(
                  countryCurrency,
                  countryInfo?.defaultExchangeRate || 1
                );
                const karatKey = (item.karat || '21K').toUpperCase();
                const karatFactor = KARAT_FACTORS[karatKey] || 21 / 24;

                const localGram = (goldSpotUsd * rate / 31.1034768) * karatFactor;
                const usdGram = (goldSpotUsd / 31.1034768) * karatFactor;

                livePrice = localGram;
                usdSubEquivalent = usdGram;
                currencyDisplay = countryInfo?.symbolNative || countryCurrency;

                changePct = assets['XAU/USD']?.changePercent ?? 0.68;
              } else {
                const liveAsset =
                  liveMarketAssets.find((a) => a.symbol === item.symbol || a.ticker === item.symbol) ||
                  INITIAL_MARKET_ASSETS.find(
                    (a) => a.symbol === item.symbol || a.ticker === item.symbol
                  );

                livePrice = assets[item.symbol]?.price ?? liveAsset?.price ?? 0;
                changePct = assets[item.symbol]?.changePercent ?? liveAsset?.changePercent ?? 0;
                currencyDisplay = liveAsset?.currency || 'USD';
              }

              const isPositive = changePct >= 0;
              const isEditingThisNote = editingNoteId === item.id;

              return (
                <div
                  key={item.id}
                  onClick={() => handleCardClick(item)}
                  className={`relative rounded-2xl p-5 border transition-all cursor-pointer group flex flex-col justify-between shadow-lg hover:shadow-2xl ${
                    item.pinned
                      ? 'bg-[#111115] border-[#C9A24B]/50'
                      : 'bg-[#0B0B0F] border-white/10 hover:border-[#C9A24B]/40'
                  }`}
                >
                  {/* Top Bar: Icon, Title, Actions */}
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-xl flex items-center justify-center text-lg flex-shrink-0 bg-[#111115] border border-white/10 text-[#D4D7DE]">
                          {countryInfo ? countryInfo.flag : <Coins className="w-5 h-5 text-[#D4D7DE]" />}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-base text-white group-hover:text-[#D4D7DE] transition-colors leading-tight">
                              {isAr ? item.nameAr || item.name : item.name}
                            </h3>
                            {item.pinned && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#17171D] text-[#D4D7DE] font-semibold border border-[#C9A24B]/35">
                                {isAr ? 'مثبت' : 'Pinned'}
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-[#8A8F99] font-mono mt-0.5 flex items-center gap-2">
                            <span>{item.symbol}</span>
                            {item.karat && (
                              <span className="px-1.5 py-0.2 rounded bg-[#111115] text-[#D4D7DE] border border-white/10 font-semibold text-[10px]">
                                {item.karat}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Card Action Buttons */}
                      <div className="flex items-center gap-1">
                        {/* Pin / Unpin */}
                        <button
                          onClick={(e) => handleTogglePin(item.id, e)}
                          title={item.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin') : (isAr ? 'تثبيت في الأعلى' : 'Pin to top')}
                          className={`p-2 rounded-lg border transition-all cursor-pointer ${
                            item.pinned
                              ? 'bg-[#17171D] text-white border-[#C9A24B]/50 hover:border-[#C9A24B]'
                              : 'bg-[#111115] text-[#8A8F99] border-white/10 hover:text-white hover:bg-[#17171D]'
                          }`}
                        >
                          {item.pinned ? (
                            <Pin className="w-3.5 h-3.5 text-white" />
                          ) : (
                            <PinOff className="w-3.5 h-3.5" />
                          )}
                        </button>

                        {/* Price Alert */}
                        <button
                          onClick={(e) => handleOpenAlert(item, e)}
                          title={isAr ? 'إنشاء تنبيه سعري' : 'Set Price Alert'}
                          className="p-2 rounded-lg bg-[#111115] text-[#8A8F99] border border-white/10 hover:text-white hover:border-[#C9A24B]/50 hover:bg-[#17171D] transition-all cursor-pointer"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>

                        {/* Delete */}
                        <button
                          onClick={(e) => handleRemoveItem(item.id, item.name, e)}
                          title={isAr ? 'حذف من القائمة' : 'Remove from watchlist'}
                          className="p-2 rounded-lg bg-[#111115] text-[#8A8F99] border border-white/10 hover:text-white hover:border-white/25 hover:bg-[#17171D] transition-all cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Price & Change Area */}
                    <div className="mt-5 flex items-baseline justify-between gap-2">
                      <div>
                        <div className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white font-mono">
                          {livePrice.toLocaleString('en-US', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}{' '}
                          <span className="text-sm font-semibold text-[#B0B5BF] font-sans">
                            {currencyDisplay}
                          </span>
                        </div>
                        {usdSubEquivalent !== null && (
                          <div className="text-xs text-[#8A8F99] font-medium mt-0.5">
                            ≈ ${usdSubEquivalent.toFixed(2)} USD {isAr ? '/ جرام' : '/ gram'}
                          </div>
                        )}
                      </div>

                      {/* Change Chip */}
                      <div
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-bold border ${
                          isPositive
                            ? 'bg-[#111115] border-[#C9A24B]/35 text-[#D4D7DE]'
                            : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                        }`}
                      >
                        {isPositive ? (
                          <TrendingUp className="w-3.5 h-3.5" />
                        ) : (
                          <TrendingDown className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {isPositive ? '+' : ''}
                          {changePct.toFixed(2)}%
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom: Inline Notes and Navigation Link */}
                  <div className="mt-5 pt-3 border-t border-white/10 space-y-2">
                    {/* Inline Note Box */}
                    {isEditingThisNote ? (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="bg-[#111115] border border-[#C9A24B]/40 rounded-xl p-2.5 space-y-2"
                      >
                        <textarea
                          rows={2}
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder={
                            isAr
                              ? 'اكتب ملاحظتك الشخصية (مثل: سعر الشراء، هدف البيع، التذكير)...'
                              : 'Enter personal note (e.g. buy target, notes)...'
                          }
                          className="w-full bg-transparent text-xs text-white placeholder-[#8A8F99] focus:outline-none resize-none"
                        />
                        <div className="flex items-center justify-end gap-2 text-xs">
                          <button
                            onClick={handleCancelNote}
                            className="px-2.5 py-1 rounded text-[#8A8F99] hover:text-white cursor-pointer"
                          >
                            {isAr ? 'إلغاء' : 'Cancel'}
                          </button>
                          <button
                            onClick={(e) => handleSaveNote(item.id, e)}
                            className="px-3 py-1 rounded bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold cursor-pointer"
                          >
                            {isAr ? 'حفظ' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : item.notes ? (
                      <div
                        onClick={(e) => handleStartEditNote(item, e)}
                        className="flex items-start gap-2 p-2 rounded-xl bg-[#111115] border border-white/10 hover:border-[#C9A24B]/40 text-xs text-[#D4D7DE] transition-all"
                        title={isAr ? 'انقر لتعديل الملاحظة' : 'Click to edit note'}
                      >
                        <StickyNote className="w-3.5 h-3.5 text-[#D4D7DE] flex-shrink-0 mt-0.5" />
                        <span className="line-clamp-2 italic">{item.notes}</span>
                      </div>
                    ) : (
                      <button
                        onClick={(e) => handleStartEditNote(item, e)}
                        className="text-[11px] text-[#8A8F99] hover:text-white flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <StickyNote className="w-3 h-3" />
                        <span>{isAr ? '+ إضافة ملاحظة شخصية' : '+ Add personal note'}</span>
                      </button>
                    )}

                    {/* Navigation Link Hint */}
                    <div className="flex items-center justify-between text-[11px] text-[#8A8F99] pt-1">
                      <span>
                        {item.countrySlug
                          ? isAr
                            ? 'عرض أسعار الذهب في الدولة ←'
                            : 'View Country Gold Rates →'
                          : isAr
                          ? 'عرض التحليل والبيانات اللحظية ←'
                          : 'View Asset Details & Chart →'}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ============================================================== */}
        {/* Price Alert Modal */}
        {/* ============================================================== */}
        {alertAsset && (
          <PriceAlertModal
            isOpen={Boolean(alertAsset)}
            onClose={() => setAlertAsset(null)}
            asset={alertAsset}
          />
        )}

        <InContentNativeAd
          slotKey="watchlist:native:1"
          placement="content-slot-1"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={9}
        />

        <InContentNativeAd
          slotKey="watchlist:native:2"
          placement="before-footer"
          variant="native-card"
          nativeVariant="native"
          priority={8}
        />
      </div>
    </div>
  );
};

export default PersonalWatchlistView;
