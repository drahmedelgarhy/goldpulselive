import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { extractLocaleFromPath, stripLocalePrefix, buildLocalizedPath, stripBasePath } from './utils/localeUrl';
import { updateHeadMetaData } from './utils/seo';
import { MobileBottomNav } from './components/MobileBottomNav';
import { AdSlot } from './components/ads/AdSlot';
import { AdMobBannerSlot } from './components/ads/AdMobBannerSlot';
import { AdMobNativeSlot } from './components/ads/AdMobNativeSlot';
import { TopContentBannerAd } from './components/ads/TopContentBannerAd';
import { InContentNativeAd } from './components/ads/InContentNativeAd';
import { StickyBottomAdBar } from './components/ads/StickyBottomAdBar';
import { lazyNamedWithRetry, lazyDefaultWithRetry } from './utils/lazyWithRetry';
const WebNavigationInterstitialModal = lazyNamedWithRetry(
  () => import('./components/ads/WebNavigationInterstitialModal'),
  'WebNavigationInterstitialModal'
);
import { clientDiagnosticsService } from './services/clientDiagnosticsService';
import { adsManagerService } from './services/adsManagerService';
import { navigationInterstitialCoordinator } from './services/navigationInterstitialCoordinator';

const PushNotificationPrompt = lazyNamedWithRetry(
  () => import('./components/common/PushNotificationPrompt'),
  'PushNotificationPrompt'
);
const SeoInternalLinksMesh = lazyNamedWithRetry(
  () => import('./components/common/SeoInternalLinksMesh'),
  'SeoInternalLinksMesh'
);
const ConsentBanner = lazyNamedWithRetry(
  () => import('./components/compliance/ConsentBanner'),
  'ConsentBanner'
);
const GoldPriceAiLauncher = lazyNamedWithRetry(
  () => import('./components/aiExpert/GoldPriceAiLauncher'),
  'GoldPriceAiLauncher'
);
import { adsenseComplianceManager } from './services/adsenseComplianceManager';
import { admobService } from './services/admobService';
import { googlePlayBillingService } from './services/googlePlayBillingService';
import { isGeneralBottomBannerRoute } from './config/admobConfig';
import {
  remoteFeatureFlagsService,
  useAiAssistantEnabled,
} from './services/remoteFeatureFlagsService';
import { liveUpdateService, type OtaUpdateBannerInfo } from './services/liveUpdateService';
import { versionGateService, type MandatoryVersionGateState } from './services/versionGateService';
import { MandatoryUpdateModal } from './components/common/MandatoryUpdateModal';
import { openExternalUrlInCustomTab } from './services/capacitorRuntimeBridge';
import { isNativeCapacitorApp, getNativePreferredLanguage } from './services/appLanguageBoot';
import { LANG_EXPLICIT_STORAGE_KEY, USER_LANG_SYNC_EVENT } from './services/languagePreference';
import { safeGetLocalStorage } from './utils/safeStorage';
import { TOOLS_REGISTRY } from './data/toolsRegistry';
import { getSubcategoryBySlug } from './data/newsCategories';
import { KNOWN_KNOWLEDGE_ARTICLE_SLUGS } from './data/articles/slugs';
import { sanitizeNotificationDestination } from './utils/notificationDestinations';
import { capturePendingPushArticleAttribution } from './services/articleAnalyticsTracker';

const VALID_FOREX_PAIR_SLUGS = new Set([
  'usd-egp',
  'eur-usd',
  'gbp-usd',
  'usd-sar',
  'usd-aed',
  'usd-kwd',
  'usd-jpy',
  'usd-chf',
]);

const DeferredHomeSection: React.FC<{
  children: React.ReactNode;
  minHeight?: string;
  idleDelayMs?: number;
}> = ({ children, minHeight = '220px', idleDelayMs = 4500 }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    let timerId: number | undefined;
    let io: IntersectionObserver | null = null;
    const isMobileOrNative =
      isNativeCapacitorApp() || (typeof window !== 'undefined' && window.innerWidth < 1024);

    if (typeof IntersectionObserver !== 'undefined' && hostRef.current) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            setMounted(true);
            io?.disconnect();
          }
        },
        { rootMargin: isMobileOrNative ? '420px 0px' : '260px 0px' }
      );
      io.observe(hostRef.current);
    }

    // On mobile / Android WebView, mount below-the-fold sections strictly as the user scrolls near them
    // (preserving all homepage sections and order while avoiding unnecessary cold-start DOM/network churn).
    if (!isMobileOrNative || typeof IntersectionObserver === 'undefined') {
      timerId = window.setTimeout(() => {
        setMounted(true);
      }, idleDelayMs);
    }

    return () => {
      io?.disconnect();
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, [mounted, idleDelayMs]);

  return (
    <div
      ref={hostRef}
      style={{ contentVisibility: 'auto', containIntrinsicSize: `1px ${minHeight}` }}
    >
      {mounted ? (
        <React.Suspense fallback={<div style={{ minHeight }} aria-hidden="true" />}>
          {children}
        </React.Suspense>
      ) : (
        <div style={{ minHeight }} aria-hidden="true" />
      )}
    </div>
  );
};

const lazyNamed = lazyNamedWithRetry;

const SearchModal = lazyNamed(() => import('./components/SearchModal'), 'SearchModal');
const AuthModals = lazyNamed(() => import('./components/AuthModals'), 'AuthModals');
const AssetDetailModal = lazyNamed(() => import('./components/AssetDetailModal'), 'AssetDetailModal');
const SystemMonitoringModal = lazyNamed(() => import('./components/SystemMonitoringModal'), 'SystemMonitoringModal');
const UserDashboard = lazyNamed(() => import('./components/dashboard/UserDashboard'), 'UserDashboard');
const GlobalPricesHub = lazyNamed(() => import('./components/prices/GlobalPricesHub'), 'GlobalPricesHub');
const AssetLandingPage = lazyNamed(() => import('./components/prices/AssetLandingPage'), 'AssetLandingPage');
const CountryGoldPrices = lazyNamed(() => import('./components/prices/CountryGoldPrices'), 'CountryGoldPrices');
const CountrySilverPrices = lazyNamed(() => import('./components/prices/CountrySilverPrices'), 'CountrySilverPrices');
const GoldBullionCenter = lazyNamed(() => import('./components/prices/GoldBullionCenter'), 'GoldBullionCenter');
const MultiCountryGoldComparison = lazyNamed(() => import('./components/prices/MultiCountryGoldComparison'), 'MultiCountryGoldComparison');
const CurrencyGoldPairPage = lazyNamed(() => import('./components/prices/CurrencyGoldPairPage'), 'CurrencyGoldPairPage');
const GoldHistoricalArchivePage = lazyNamed(() => import('./components/prices/GoldHistoricalArchivePage'), 'GoldHistoricalArchivePage');
const PersonalWatchlistView = lazyNamed(() => import('./components/tools/PersonalWatchlistView'), 'PersonalWatchlistView');
const VirtualGoldPortfolio = lazyNamed(() => import('./components/tools/VirtualGoldPortfolio'), 'VirtualGoldPortfolio');
const GoldMarketCalendarPage = lazyNamed(() => import('./components/markets/GoldMarketCalendarPage'), 'GoldMarketCalendarPage');
const SitemapModal = lazyNamed(() => import('./components/prices/SitemapModal'), 'SitemapModal');
const CheckoutModal = lazyNamed(() => import('./components/payments/CheckoutModal'), 'CheckoutModal');
const CryptoLandingPage = lazyNamed(() => import('./components/prices/CryptoLandingPage'), 'CryptoLandingPage');
const CryptocurrenciesHubPage = lazyNamed(() => import('./components/crypto/CryptocurrenciesHubPage'), 'CryptocurrenciesHubPage');
const CryptoCoinDetailPage = lazyNamed(() => import('./components/crypto/CryptoCoinDetailPage'), 'CryptoCoinDetailPage');
const StocksLandingPage = lazyNamed(() => import('./components/prices/StocksLandingPage'), 'StocksLandingPage');
const TechnicalAnalysisLandingPage = lazyNamed(() => import('./components/technical/TechnicalAnalysisLandingPage'), 'TechnicalAnalysisLandingPage');
const GoldPulseToolsPage = lazyNamed(() => import('./components/tools/GoldPulseToolsPage'), 'GoldPulseToolsPage');
const AffiliateProgramPage = lazyNamed(() => import('./components/affiliate/AffiliateProgramPage'), 'AffiliateProgramPage');
const ChartAnalystLanding = lazyNamed(() => import('./components/analyst/ChartAnalystLanding'), 'ChartAnalystLanding');
const ChartAnalystWorkspace = lazyNamed(() => import('./components/analyst/ChartAnalystWorkspace'), 'ChartAnalystWorkspace');
const AdminContainer = lazyNamed(() => import('./components/admin/AdminContainer'), 'AdminContainer');
const PublicNewsHub = lazyNamed(() => import('./components/news/PublicNewsHub'), 'PublicNewsHub');
const PublicNewsDetailPage = lazyNamed(() => import('./components/news/PublicNewsDetailPage'), 'PublicNewsDetailPage');
const EncyclopediaHubAndArticle = lazyNamed(() => import('./components/encyclopedia/EncyclopediaHubAndArticle'), 'EncyclopediaHubAndArticle');
const BuyTokensTab = lazyNamed(() => import('./components/dashboard/BuyTokensTab'), 'BuyTokensTab');
const BuyTokensModal = lazyNamed(() => import('./components/dashboard/BuyTokensModal'), 'BuyTokensModal');
const LegalPageView = lazyNamed(() => import('./components/legal/LegalPageView'), 'LegalPageView');
const DownloadCenterHub = lazyNamed(() => import('./components/download/DownloadCenterHub'), 'DownloadCenterHub');
const AppMarketingLandingPage = lazyNamed(() => import('./components/download/AppMarketingLandingPage'), 'AppMarketingLandingPage');
const ForexHubAndPairPage = lazyNamed(() => import('./components/forex/ForexHubAndPairPage'), 'ForexHubAndPairPage');
const GoldIndexPage = lazyNamed(() => import('./components/prices/GoldIndexPage'), 'GoldIndexPage');
const KnowledgeHubView = lazyNamed(() => import('./components/articles/KnowledgeHubView'), 'KnowledgeHubView');
import { GoldPulseLiveHome } from './components/home/GoldPulseLiveHome';
const ArabicGoldSeoTopicPage = lazyNamed(() => import('./components/prices/ArabicGoldSeoTopicPage'), 'ArabicGoldSeoTopicPage');
import { findGoldSeoTopicByPath, type GoldTopicSlug } from './data/arabicGoldTopicsData';
const AllSectionsDrawer = lazyNamed(() => import('./components/layout/AllSectionsDrawer'), 'AllSectionsDrawer');

const RouteSuspenseFallback: React.FC = () => (
  <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 p-8" aria-busy="true">
    <div className="relative w-16 h-16 flex items-center justify-center">
      <div className="absolute inset-0 rounded-full border-2 border-[#D4AF37]/30 border-t-[#D4AF37] animate-spin" />
      <img
        src={`${(import.meta as any).env?.BASE_URL || '/'}brand/goldpulselive-emblem.svg`}
        alt="نبض الذهب مباشر"
        width={42}
        height={42}
        decoding="async"
        className="w-10 h-10 object-contain animate-pulse"
      />
    </div>
  </div>
);

const AlSaghaApp = lazyDefaultWithRetry(() => import('./components/al-sagha/AlSaghaApp'), 'AlSaghaApp');
const CommunityHubPage = lazyDefaultWithRetry(
  () => import('./components/community/CommunityHubPage'),
  'CommunityHubPage'
);

import { ErrorBoundary } from './components/ErrorBoundary';
import { Language, ThemeMode, AcademyCategory } from './types';
import { MarketDataProvider, useMarketData } from './providers/MarketDataProvider';
import { AppConfigProvider, useAppConfig } from './providers/AppConfigProvider';
import { safeSetLocalStorage } from './utils/safeStorage';
import { SUPPORTED_LANGUAGES } from './constants/languages';
import { authService } from './services/authService';
import { nativeMobileService } from './services/nativeMobileService';
import { PaymentItem } from './types/payment';
import { AlertTriangle, ArrowLeft, RefreshCw, WifiOff, X } from 'lucide-react';
import { DetailedMarketAsset, findAssetByIdOrSlug } from './data/marketsData';
import { MarketsCmsService } from './services/marketsCms';
import { ALL_COUNTRIES } from './data/countriesData';
import { adminService, HomepageSection } from './services/adminService';
import { ga4Service } from './services/ga4Service';
import { aiVisibilityAnalytics } from './services/aiVisibilityAnalyticsService';
import { newsService } from './services/newsService';
import { appSettingsService } from './services/appSettingsService';
import {
  masterAdminService,
  type DesignTokensConfig,
  type PublicRuntimeConfigPayload,
} from './services/masterAdminService';

const SAFE_HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const SAFE_RGB_COLOR_RE =
  /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const SAFE_FONT_FAMILY_RE = /^[a-zA-Z0-9\s,'"-]{2,100}$/;

function sanitizeCssColorToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (SAFE_HEX_COLOR_RE.test(trimmed) || SAFE_RGB_COLOR_RE.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function sanitizePxToken(value: unknown, min: number, max: number): string | null {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return `${Math.min(max, Math.max(min, Math.round(num)))}px`;
}

function sanitizeFontToken(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return SAFE_FONT_FAMILY_RE.test(trimmed) ? trimmed : null;
}

function applyValidatedDesignTokens(tokens?: DesignTokensConfig | null): void {
  if (typeof document === 'undefined' || !tokens || typeof tokens !== 'object') return;
  const rootStyle = document.documentElement.style;
  const setSafeGpVar = (name: `--gp-${string}`, value: string | null) => {
    if (name.startsWith('--gp-') && value) {
      rootStyle.setProperty(name, value);
    }
  };

  const palette = tokens.activePalette;
  if (palette && typeof palette === 'object') {
    setSafeGpVar('--gp-bg-black', sanitizeCssColorToken(palette.black));
    setSafeGpVar('--gp-bg-charcoal', sanitizeCssColorToken(palette.charcoal));
    setSafeGpVar('--gp-bg-surface', sanitizeCssColorToken(palette.surface));
    setSafeGpVar('--gp-bg-elevated', sanitizeCssColorToken(palette.elevated));
    setSafeGpVar('--gp-text-secondary', sanitizeCssColorToken(palette.silver));
    setSafeGpVar('--gp-text-primary', sanitizeCssColorToken(palette.white));
    setSafeGpVar('--gp-text-muted', sanitizeCssColorToken(palette.muted));
    setSafeGpVar('--gp-accent-gold', sanitizeCssColorToken(palette.metallicGold));
    setSafeGpVar('--gp-border-gold', sanitizeCssColorToken(palette.goldBorder));
  }

  const typo = tokens.typography;
  if (typo && typeof typo === 'object') {
    setSafeGpVar('--gp-font-ar', sanitizeFontToken(typo.fontFamilyAr));
    setSafeGpVar('--gp-font-en', sanitizeFontToken(typo.fontFamilyEn));
    setSafeGpVar('--gp-font-size-base', sanitizePxToken(typo.baseFontSizePx, 13, 20));
  }

  const comp = tokens.components;
  if (comp && typeof comp === 'object') {
    setSafeGpVar('--gp-radius-card', sanitizePxToken(comp.cardRadiusPx, 0, 32));
    setSafeGpVar('--gp-radius-button', sanitizePxToken(comp.buttonRadiusPx, 0, 24));
  }
}

interface AppRoute {
  type: 'home' | 'dashboard' | 'prices' | 'market-asset' | 'fx-gold-pair' | 'gold' | 'gold-history' | 'gold-index' | 'gold-topic' | 'forex' | 'forex-pair' | 'silver' | 'bullion' | 'compare-gold' | 'watchlist' | 'portfolio' | 'calendar' | 'technical' | 'tools' | 'community' | 'affiliate' | 'chart-analyst' | 'admin' | 'news' | 'news-preview' | 'articles' | 'library' | 'library-category' | 'library-article' | 'library-preview' | 'buy-tokens' | 'legal' | 'download-center' | 'app-landing' | 'crypto-hub' | 'crypto-coin' | 'al-sagha' | 'auth-page' | 'not-found';
  legalSlug?: string;
  goldTopicSlug?: GoldTopicSlug;
  assetId?: string;
  slug?: string;
  articleSlug?: string;
  categorySlug?: AcademyCategory;
  subSection?: string;
  dashboardTab?: string;
  newsSlug?: string;
  libraryCatSlug?: string;
  librarySubSlug?: string;
  libraryArtSlug?: string;
  saghaSection?: string;
  saghaSlug?: string;
  saghaSubSlug?: string;
  saghaQuery?: string;
  communitySection?: 'feed' | 'post' | 'profile' | 'requests' | 'messages';
  communitySlug?: string;
  communityTag?: string;
  isHubMode?: boolean;
  isGlobalHub?: boolean;
  karatSlug?: string;
}

const getActiveTabForRoute = (r: AppRoute): string => {
  switch (r.type) {
    case 'community':
      return 'community';
    case 'al-sagha':
      return 'al-sagha';
    case 'dashboard':
      return 'dashboard';
    case 'prices':
    case 'market-asset':
    case 'fx-gold-pair':
      return 'prices';
    case 'crypto-hub':
    case 'crypto-coin':
      return 'crypto-hub';
    case 'technical':
      return 'technical';
    case 'tools':
      return 'tools';
    case 'affiliate':
      return 'affiliate';
    case 'chart-analyst':
      return 'chart-analyst';
    case 'download-center':
      return 'downloads';
    case 'app-landing':
      return 'app';
    case 'forex':
    case 'forex-pair':
      return 'forex';
    case 'gold-index':
      return 'gold-index';
    case 'articles':
      return 'articles';
    case 'buy-tokens':
      return 'buy-tokens';
    case 'admin':
      return 'admin';
    case 'bullion':
      return 'bullion';
    case 'compare-gold':
      return r.isHubMode ? 'gold' : 'compare-gold';
    case 'watchlist':
      return 'watchlist';
    case 'portfolio':
      return 'portfolio';
    case 'calendar':
      return 'calendar';
    case 'gold':
    case 'gold-history':
    case 'gold-topic':
      return r.slug === 'egypt' ? 'egypt-gold' : 'gold';
    case 'silver':
      return r.slug === 'egypt' && !r.isGlobalHub ? 'egypt-silver' : 'silver';
    case 'news':
    case 'news-preview':
      return 'news';
    case 'library':
    case 'library-category':
    case 'library-article':
    case 'library-preview':
      return 'library';
    case 'legal':
      return r.legalSlug ? `legal-${r.legalSlug}` : 'home';
    case 'auth-page':
    case 'not-found':
    case 'home':
    default:
      return 'home';
  }
};

const ReconnectingBanner: React.FC = () => {
  const { isReconnecting } = useMarketData();
  const { language } = useAppConfig();
  if (!isReconnecting) return null;
  const isAr = language === 'ar';
  return (
    <div className="bg-[#111115]/95 border-y border-[#C9A24B]/35 text-[#D4D7DE] py-2 px-4 text-center text-xs font-bold flex items-center justify-center gap-2">
      <span className="w-2 h-2 rounded-full bg-[#C9A24B] animate-ping" />
      <span>
        {isAr
          ? 'جارٍ إعادة الاتصال بمزودي البيانات المباشرة...'
          : 'Reconnecting to live market data feeds...'}
      </span>
    </div>
  );
};

const OfflineBanner: React.FC<{
  language: Language;
  isOffline: boolean;
  onRetry: () => void;
}> = ({ language, isOffline, onRetry }) => {
  if (!isOffline) return null;
  const isAr = language === 'ar';
  return (
    <div
      role="status"
      aria-live="polite"
      className="sticky top-0 z-[95] bg-[#16120B]/95 backdrop-blur-md border-b border-[#C9A24B]/50 text-[#F5F6F8] py-2.5 px-4 text-xs font-bold flex flex-wrap items-center justify-center gap-3 shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#C9A24B] shrink-0" />
      <span>
        {isAr
          ? 'لا يوجد اتصال بالإنترنت — يعرض التطبيق آخر البيانات المحفوظة وسيتم التحديث تلقائياً فور عودة الشبكة.'
          : 'No internet connection — showing cached view; live market prices will resume automatically.'}
      </span>
      <button
        type="button"
        onClick={onRetry}
        className="px-3 py-1 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-[11px] flex items-center gap-1.5 transition cursor-pointer"
      >
        <RefreshCw className="w-3 h-3" />
        <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
      </button>
    </div>
  );
};

const MarketAssetRouteView: React.FC<{
  assetId: string;
  language: Language;
  onBackToPrices: () => void;
  onSelectAsset: (id: string) => void;
  onNavigateTab: (tabId: string, slug?: string) => void;
}> = ({ assetId, language, onBackToPrices, onSelectAsset, onNavigateTab }) => {
  const { liveMarketAssets, getLiveAsset } = useMarketData();
  const selectedAsset =
    getLiveAsset(assetId) ||
    liveMarketAssets.find((a) => a.id === assetId || a.slug === assetId);

  if (!selectedAsset) {
    return (
      <div className="text-center py-16 bg-[#111115] rounded-3xl border border-white/10 p-8 space-y-4 my-8">
        <AlertTriangle className="w-12 h-12 text-[#D4D7DE] mx-auto" />
        <h2 className="text-xl font-bold text-[#F5F6F8]">
          {language === 'ar' ? 'الأصل المالي غير موجود' : 'Financial Asset Not Found'}
        </h2>
        <p className="text-sm text-[#8A8F99]">
          {language === 'ar'
            ? `عفواً، لم نتمكن من العثور على أصل مالي يطابق "${assetId}".`
            : `Sorry, we could not find an asset matching "${assetId}".`}
        </p>
        <button
          onClick={onBackToPrices}
          className="px-6 py-2.5 goldprice-btn-gold text-sm cursor-pointer"
        >
          {language === 'ar' ? 'العودة إلى مركز الأسواق والأسعار' : 'Back to Markets & Prices'}
        </button>
      </div>
    );
  }

  return (
    <AssetLandingPage
      asset={selectedAsset}
      allAssets={liveMarketAssets}
      onSelectAsset={onSelectAsset}
      onNavigateTab={onNavigateTab}
    />
  );
};

function AppInner() {
  const { language, setLanguage, setUserLanguage, applyAccountLanguage, theme, setTheme, toggleTheme, t } = useAppConfig();
  const lastSyncedLangUserIdRef = useRef<string | null>(null);

  // CMS Recently visited & Master Admin runtime config hydration
  const [recentlyVisitedIds, setRecentlyVisitedIds] = useState<string[]>(() => MarketsCmsService.getRecentlyVisited());
  const [publishedSections, setPublishedSections] = useState<HomepageSection[]>(() => adminService.getPublishedHomepageSections());
  const [runtimeConfig, setRuntimeConfig] = useState<PublicRuntimeConfigPayload['config'] | null>(null);
  const [dismissedBannerId, setDismissedBannerId] = useState<string | null>(null);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [isAdminUser, setIsAdminUser] = useState<boolean>(() =>
    authService.isAdminUser(authService.getCurrentUser())
  );
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(min-width: 1024px)').matches
      : false
  );
  const [isAndroidAppHomeMode] = useState<boolean>(() => {
    if (isNativeCapacitorApp()) return true;
    if (typeof window === 'undefined') return false;
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('appMode') === '0') {
        window.sessionStorage?.removeItem('gp_preview_app_dashboard');
        return false;
      }
      if (params.get('appMode') === '1') {
        window.sessionStorage?.setItem('gp_preview_app_dashboard', '1');
        return true;
      }
      return window.sessionStorage?.getItem('gp_preview_app_dashboard') === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mql = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => setIsDesktopViewport(mql.matches);
    syncViewport();
    mql.addEventListener('change', syncViewport);
    return () => mql.removeEventListener('change', syncViewport);
  }, []);

  useEffect(() => {
    const unsub = adminService.subscribe(() => {
      setPublishedSections(adminService.getPublishedHomepageSections());
    });
    void googlePlayBillingService.refreshEntitlements();
    const unsubAuth = authService.subscribe(() => {
      setIsAdminUser(authService.isAdminUser(authService.getCurrentUser()));
      void googlePlayBillingService.refreshEntitlements();
    });

    // Native single-per-user account language synchronization + explicit local push to profile
    const syncAccountLanguageOnce = () => {
      if (!isNativeCapacitorApp()) return;
      const user = authService.getCurrentUser();
      if (!user?.id) {
        lastSyncedLangUserIdRef.current = null;
        return;
      }
      if (lastSyncedLangUserIdRef.current === user.id) return;
      lastSyncedLangUserIdRef.current = user.id;

      if (user.languageExplicit === true && (user.language === 'ar' || user.language === 'en')) {
        applyAccountLanguage(user.language);
        return;
      }
      const localExplicit = safeGetLocalStorage(LANG_EXPLICIT_STORAGE_KEY);
      if (localExplicit === '1' || localExplicit === 'true') {
        const localLang = getNativePreferredLanguage();
        void authService.updateProfileAsync({ language: localLang, languageExplicit: true });
      }
    };
    syncAccountLanguageOnce();
    const unsubAuthLang = authService.subscribe(syncAccountLanguageOnce);

    const handleUserLangEvent = (ev: Event) => {
      const nextLang = (ev as CustomEvent<{ language?: string }>)?.detail?.language;
      if (nextLang !== 'ar' && nextLang !== 'en') return;
      if (!authService.isLoggedIn()) return;
      const currentUser = authService.getCurrentUser();
      if (currentUser && currentUser.language === nextLang && currentUser.languageExplicit === true) {
        return;
      }
      void authService.updateProfileAsync({ language: nextLang, languageExplicit: true });
    };
    window.addEventListener(USER_LANG_SYNC_EVENT, handleUserLangEvent);

    const handleStorageChange = (e: StorageEvent) => {
      if (!e.key || e.key.startsWith('goldpulse_cms_')) {
        setPublishedSections(adminService.getPublishedHomepageSections());
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      unsub();
      unsubAuth();
      unsubAuthLang();
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener(USER_LANG_SYNC_EVENT, handleUserLangEvent);
    };
  }, [applyAccountLanguage]);

  const handleAssetsUpdate = (updated: DetailedMarketAsset[]) => {
    // CMS custom updates
  };

  const safeDecodeSegment = (raw?: string): string => {
    if (!raw) return '';
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  };

  // Helper to parse path into AppRoute
  const parsePathToRoute = (pathname: string): AppRoute => {
    const [rawPathOnly, rawQueryPart] = pathname.split('?');
    let cleanPath = rawPathOnly.toLowerCase().trim();

    // Strip optional language route prefix (/{ar,en,fr,de,es,pt,it,tr,ru,zh,ja,ko,hi,id})
    cleanPath = stripLocalePrefix(cleanPath) || '/';
    if (cleanPath.length > 1) {
      cleanPath = cleanPath.replace(/\/+$/, '') || '/';
    }

    if (!cleanPath || cleanPath === '/' || cleanPath === '#') return { type: 'home' };

    const ssrInit = typeof window !== 'undefined' ? (window as any).__GP_SSR_INIT__ : null;
    if (ssrInit?.statusCode === 404 && String(ssrInit?.cleanPath || '').toLowerCase() === cleanPath) {
      return { type: 'not-found' };
    }

    if (cleanPath === '/egypt-gold' || cleanPath === '/old-gold-prices') {
      return { type: 'gold', slug: 'egypt' };
    }
    if (cleanPath === '/global-prices') {
      return { type: 'compare-gold', isHubMode: true };
    }
    if (cleanPath === '/used-gold') {
      return { type: 'al-sagha', saghaSection: 'used-gold' };
    }
    if (cleanPath === '/privacy-policy') {
      return { type: 'legal', legalSlug: 'privacy' };
    }
    if (cleanPath === '/terms-of-service') {
      return { type: 'legal', legalSlug: 'terms' };
    }
    if (cleanPath === '/about-us') {
      return { type: 'legal', legalSlug: 'about' };
    }
    if (cleanPath === '/contact-us') {
      return { type: 'legal', legalSlug: 'contact' };
    }

    if (cleanPath === '/login' || cleanPath === 'login') {
      return { type: 'auth-page', subSection: 'login' };
    }
    if (cleanPath === '/register' || cleanPath === 'register') {
      return { type: 'auth-page', subSection: 'register' };
    }
    if (
      cleanPath === '/forgot-password' ||
      cleanPath === 'forgot-password' ||
      cleanPath === '/reset-password' ||
      cleanPath === 'reset-password'
    ) {
      return { type: 'auth-page', subSection: 'forgot' };
    }

    // GoldPulse Live Community routes (/community, /community/post/:slug, /community/u/:username, /community/requests)
    if (cleanPath === '/community' || cleanPath === 'community') {
      const sp = rawQueryPart ? new URLSearchParams(rawQueryPart) : null;
      const tagParam = sp?.get('tag')?.trim() || undefined;
      return { type: 'community', communitySection: 'feed', communityTag: tagParam };
    }
    if (cleanPath.startsWith('/community/')) {
      const rest = cleanPath.slice('/community/'.length).replace(/\/+$/, '');
      const parts = rest.split('/').filter(Boolean);
      const seg0 = parts[0] || '';
      const seg1 = parts[1] ? safeDecodeSegment(parts[1]) : undefined;
      if (seg0 === 'post' && seg1) {
        return { type: 'community', communitySection: 'post', communitySlug: seg1 };
      }
      if (seg0 === 'u' && seg1) {
        return { type: 'community', communitySection: 'profile', communitySlug: seg1 };
      }
      if (seg0 === 'requests') {
        return { type: 'community', communitySection: 'requests' };
      }
      if (seg0 === 'messages' || seg0 === 'dm') {
        return { type: 'community', communitySection: 'messages', communitySlug: seg1 };
      }
      return { type: 'community', communitySection: 'feed' };
    }

    // Al-Sagha Marketplace routes (/al-sagha/*)
    if (cleanPath === '/al-sagha' || cleanPath === 'al-sagha' || cleanPath === '/sagha' || cleanPath === 'sagha') {
      return { type: 'al-sagha', saghaSection: 'home', saghaQuery: rawQueryPart || undefined };
    }
    if (cleanPath.startsWith('/al-sagha/')) {
      const rest = cleanPath.slice('/al-sagha/'.length).replace(/\/+$/, '');
      const parts = rest.split('/').filter(Boolean);
      const seg0 = parts[0] || '';
      const seg1 = parts[1] ? safeDecodeSegment(parts[1]) : undefined;
      const seg2 = parts[2] ? safeDecodeSegment(parts[2]) : undefined;
      const q = rawQueryPart || undefined;

      if (seg0 === 'search') {
        return { type: 'al-sagha', saghaSection: 'search', saghaQuery: q };
      }
      if (seg0 === 'location' && seg1) {
        return {
          type: 'al-sagha',
          saghaSection: 'location',
          saghaSlug: seg1,
          saghaSubSlug: seg2,
          saghaQuery: q,
        };
      }
      if (seg0 === 'governorate' && seg1) {
        return {
          type: 'al-sagha',
          saghaSection: 'governorate',
          saghaSlug: seg1,
          saghaSubSlug: seg2,
          saghaQuery: q,
        };
      }
      if (seg0 === 'category' && seg1) {
        return {
          type: 'al-sagha',
          saghaSection: 'category',
          saghaSlug: seg1,
          saghaQuery: q,
        };
      }
      if (seg0 === 'used-gold' || seg0 === 'used') {
        return seg1
          ? { type: 'al-sagha', saghaSection: 'listing-detail', saghaSlug: seg1, saghaQuery: q }
          : { type: 'al-sagha', saghaSection: 'used-gold', saghaQuery: q };
      }
      if (seg0 === 'shops') {
        return seg1
          ? { type: 'al-sagha', saghaSection: 'shop-detail', saghaSlug: seg1, saghaQuery: q }
          : { type: 'al-sagha', saghaSection: 'shops', saghaQuery: q };
      }
      if (seg0 === 'stores') {
        return seg1
          ? { type: 'al-sagha', saghaSection: 'store-detail', saghaSlug: seg1, saghaQuery: q }
          : { type: 'al-sagha', saghaSection: 'stores', saghaQuery: q };
      }
      if (seg0 === 'products') {
        return seg1
          ? { type: 'al-sagha', saghaSection: 'product-detail', saghaSlug: seg1, saghaQuery: q }
          : { type: 'al-sagha', saghaSection: 'products', saghaQuery: q };
      }
      if (seg0 === 'bullion') {
        return { type: 'al-sagha', saghaSection: 'bullion', saghaQuery: q };
      }
      if (seg0 === 'sell') {
        return { type: 'al-sagha', saghaSection: 'sell', saghaQuery: q };
      }
      if (seg0 === 'edit-listing' && seg1) {
        return { type: 'al-sagha', saghaSection: 'edit-listing', saghaSlug: seg1, saghaQuery: q };
      }
      if (seg0 === 'register-shop') {
        return { type: 'al-sagha', saghaSection: 'register-shop', saghaQuery: q };
      }
      if (seg0 === 'my-account' || seg0 === 'my-listings') {
        return { type: 'al-sagha', saghaSection: 'my-account', saghaQuery: q };
      }
      return { type: 'al-sagha', saghaSection: 'home', saghaQuery: q };
    }

    // Cryptocurrencies hub & coin detail routes
    if (cleanPath === '/cryptocurrencies' || cleanPath === '/cryptocurrencies/') return { type: 'crypto-hub' };
    if (cleanPath.startsWith('/cryptocurrencies/')) {
      const coinSlug = cleanPath.replace('/cryptocurrencies/', '').replace(/\/+$/, '');
      if (coinSlug) return { type: 'crypto-coin', slug: coinSlug };
      return { type: 'crypto-hub' };
    }

    // Admin route
    if (cleanPath === '/admin' || cleanPath === 'admin' || cleanPath.startsWith('/admin') || cleanPath.startsWith('admin')) {
      return { type: 'admin' };
    }

    // Dashboard route
    if (cleanPath === '/dashboard' || cleanPath === 'dashboard' || cleanPath.startsWith('/dashboard')) {
      const parts = cleanPath.split('/');
      const tab = parts[2] || 'overview';
      return { type: 'dashboard', dashboardTab: tab };
    }

    // Standard pages
    if (cleanPath === '/prices' || cleanPath === 'prices') return { type: 'prices' };
    if (cleanPath === '/crypto' || cleanPath === 'crypto' || cleanPath === '/prices/crypto') return { type: 'prices', subSection: 'crypto' };
    if (cleanPath === '/stocks' || cleanPath === 'stocks' || cleanPath === '/prices/stocks') return { type: 'prices', subSection: 'stocks' };
    if (cleanPath === '/technical-analysis' || cleanPath === '/technical' || cleanPath === 'technical') return { type: 'technical' };
    if (cleanPath === '/academy' || cleanPath === 'academy' || cleanPath.startsWith('/academy/') || cleanPath === '/signals' || cleanPath === 'signals' || cleanPath === '/trading-signals') return { type: 'not-found' };
    if (cleanPath === '/affiliate' || cleanPath === 'affiliate' || cleanPath === '/affiliate-program') return { type: 'affiliate' };
    if (
      cleanPath === '/chart-analyst' ||
      cleanPath === 'chart-analyst' ||
      cleanPath === '/ai-chart-analyst' ||
      cleanPath.startsWith('/chart-analyst/share/')
    ) {
      return { type: 'crypto-hub' };
    }
    if (cleanPath === '/buy-tokens' || cleanPath === 'buy-tokens' || cleanPath === '/tokens' || cleanPath === 'tokens' || cleanPath === '/buy-credits') return { type: 'buy-tokens' };
    if (cleanPath === '/app' || cleanPath === '/app/' || cleanPath === 'app') return { type: 'app-landing' };
    if (cleanPath === '/gold-index' || cleanPath === '/gold-index/' || cleanPath === 'gold-index') return { type: 'gold-index' };
    if (cleanPath === '/forex' || cleanPath === '/forex/' || cleanPath === 'forex') return { type: 'forex' };
    if (cleanPath.startsWith('/forex/')) {
      const pairSlug = cleanPath.replace('/forex/', '').replace(/\/+$/, '').toLowerCase();
      return VALID_FOREX_PAIR_SLUGS.has(pairSlug)
        ? { type: 'forex-pair', slug: pairSlug }
        : { type: 'not-found' };
    }
    if (cleanPath === '/downloads' || cleanPath === 'downloads' || cleanPath === '/download-center' || cleanPath === 'download-center' || cleanPath === '/download' || cleanPath === 'download') return { type: 'download-center' };

    // Tools routes: /tools, /tools/:slug, or legacy /tools?tool=...
    const normalizeToolSlugAlias = (raw?: string | null): string | undefined => {
      if (!raw) return undefined;
      const clean = raw.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
      if (!clean) return undefined;
      const aliasMap: Record<string, string> = {
        'gold-calculator': 'gold-making-fee',
        'making-fee': 'gold-making-fee',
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
      return aliasMap[clean] || clean;
    };

    if (cleanPath === '/tools' || cleanPath === '/tools/' || cleanPath === 'tools' || cleanPath.startsWith('/tools/')) {
      const pathSlug = cleanPath.startsWith('/tools/')
        ? cleanPath.slice('/tools/'.length).replace(/\/+$/, '')
        : undefined;
      const querySource =
        rawQueryPart !== undefined
          ? rawQueryPart
          : typeof window !== 'undefined' && window.location.pathname === rawPathOnly
          ? window.location.search
          : '';
      const urlParams = querySource ? new URLSearchParams(querySource) : null;
      const querySlug = urlParams?.get('tool') || undefined;
      const toolSlug = normalizeToolSlugAlias(pathSlug || querySlug);
      if (toolSlug && !TOOLS_REGISTRY.some((item) => item.slug.toLowerCase() === toolSlug.toLowerCase())) {
        return { type: 'not-found' };
      }
      return { type: 'tools', slug: toolSlug };
    }

    // Crypto asset routes: /crypto/:slug
    if (cleanPath.startsWith('/crypto/')) {
      const slug = cleanPath.replace('/crypto/', '');
      if (slug) return { type: 'market-asset', assetId: slug };
    }

    // Stocks asset routes: /stocks/:slug
    if (cleanPath.startsWith('/stocks/')) {
      const slug = cleanPath.replace('/stocks/', '');
      if (slug) return { type: 'market-asset', assetId: slug };
    }

    // Bullion Center & Multi-Country Gold Comparison (must precede /gold-prices/:slug)
    if (cleanPath === '/bullion' || cleanPath === 'bullion' || cleanPath.startsWith('/bullion/')) {
      return { type: 'bullion' };
    }
    if (cleanPath === '/gold-prices/compare' || cleanPath === 'gold-prices/compare' || cleanPath === '/compare-gold') {
      return { type: 'compare-gold' };
    }
    if (cleanPath === '/watchlist' || cleanPath === 'watchlist') {
      return { type: 'watchlist' };
    }
    if (cleanPath === '/portfolio' || cleanPath === 'portfolio') {
      return { type: 'portfolio' };
    }
    if (cleanPath === '/calendar' || cleanPath === 'calendar' || cleanPath === '/economic-calendar' || cleanPath === 'economic-calendar') {
      return { type: 'calendar' };
    }

    // Standalone gold or silver prices root hubs (canonicalized separately from /gold-prices/egypt & /silver-prices/egypt)
    if (cleanPath === '/gold-prices' || cleanPath === 'gold-prices' || cleanPath === '/gold' || cleanPath === 'gold') {
      return { type: 'compare-gold', isHubMode: true };
    }
    if (cleanPath === '/silver-prices' || cleanPath === 'silver-prices' || cleanPath === '/silver' || cleanPath === 'silver') {
      return { type: 'silver', slug: 'egypt', isGlobalHub: true };
    }

    // Annual historical gold price archives (/gold-prices/history & /gold-prices/:slug/history)
    if (cleanPath === '/gold-prices/history' || cleanPath === 'gold-prices/history' || cleanPath === '/gold/history') {
      return { type: 'gold-history' };
    }
    if ((cleanPath.startsWith('/gold-prices/') || cleanPath.startsWith('/gold/')) && cleanPath.endsWith('/history')) {
      const innerSlug = cleanPath
        .replace('/gold-prices/', '')
        .replace('/gold/', '')
        .replace(/\/history$/, '')
        .replace(/\/+$/, '')
        .toLowerCase();
      const matched = ALL_COUNTRIES.find((c) => c.slug === innerSlug || c.currencyCode.toLowerCase() === innerSlug);
      return { type: 'gold-history', slug: matched ? matched.slug : innerSlug || undefined };
    }

    const normalizeCountryAlias = (raw: string): string => {
      const clean = raw.trim().toLowerCase().replace(/\/+$/, '');
      const countryAliases: Record<string, string> = {
        'united-states': 'usa',
        'us': 'usa',
        'america': 'usa',
        'united-kingdom': 'uk',
        'britain': 'uk',
        'great-britain': 'uk',
        'ksa': 'saudi-arabia',
        'emirates': 'uae',
      };
      return countryAliases[clean] || clean;
    };

    // Gold prices / karats / assets: /gold-prices/:karat, /gold-prices/:slug, or /gold-prices/:slug/:karat
    if (cleanPath.startsWith('/gold-prices/') || cleanPath.startsWith('/gold/')) {
      const rawSlug = cleanPath.replace('/gold-prices/', '').replace('/gold/', '').replace(/\/+$/, '');
      const segments = rawSlug.split('/').filter(Boolean);
      if (segments.length === 1 && /^(24k|22k|21k|18k|14k)$/i.test(segments[0])) {
        return { type: 'compare-gold', isHubMode: true, karatSlug: segments[0].toLowerCase() };
      }
      if (segments.length === 2 && /^(24k|22k|21k|18k|14k)$/i.test(segments[1])) {
        const normCountry = normalizeCountryAlias(segments[0]);
        const matchedCountry = ALL_COUNTRIES.find(
          (c) => c.slug === normCountry || c.currencyCode.toLowerCase() === normCountry
        );
        if (matchedCountry) {
          return {
            type: 'gold',
            slug: matchedCountry.slug,
            karatSlug: segments[1].toLowerCase(),
          };
        }
        return { type: 'not-found' };
      }
      const normSlug = normalizeCountryAlias(rawSlug);
      const matchedCountry = ALL_COUNTRIES.find(
        (c) => c.slug === normSlug || c.currencyCode.toLowerCase() === normSlug
      );
      if (matchedCountry) return { type: 'gold', slug: matchedCountry.slug };
      if (normSlug && findAssetByIdOrSlug(normSlug)) return { type: 'market-asset', assetId: normSlug };
      return { type: 'not-found' };
    }

    // Silver prices / assets: /silver-prices/ or /silver/
    if (cleanPath.startsWith('/silver-prices/') || cleanPath.startsWith('/silver/')) {
      const rawSlug = cleanPath.replace('/silver-prices/', '').replace('/silver/', '').replace(/\/+$/, '');
      const normSlug = normalizeCountryAlias(rawSlug);
      const matchedCountry = ALL_COUNTRIES.find(
        (c) => c.slug === normSlug || c.currencyCode.toLowerCase() === normSlug
      );
      if (matchedCountry) return { type: 'silver', slug: matchedCountry.slug };
      if (normSlug && findAssetByIdOrSlug(normSlug)) return { type: 'market-asset', assetId: normSlug };
      return { type: 'not-found' };
    }

    // Generic prices asset route & dedicated Arab FX-gold pair routes (/prices/usd-egp, /prices/usd-sar, /prices/usd-aed)
    if (cleanPath.startsWith('/prices/')) {
      const assetId = cleanPath.replace('/prices/', '').replace(/\/+$/, '').toLowerCase();
      if (assetId === 'worldwide') {
        return { type: 'prices' };
      }
      if (assetId === 'crypto' || assetId === 'stocks') {
        return { type: 'prices', subSection: assetId };
      }
      if (assetId === 'usd-egp' || assetId === 'usdegp') {
        return { type: 'fx-gold-pair', assetId: 'usd-egp' };
      }
      if (assetId === 'usd-sar' || assetId === 'usdsar') {
        return { type: 'fx-gold-pair', assetId: 'usd-sar' };
      }
      if (assetId === 'usd-aed' || assetId === 'usdaed') {
        return { type: 'fx-gold-pair', assetId: 'usd-aed' };
      }
      if (assetId) {
        return findAssetByIdOrSlug(assetId) ? { type: 'market-asset', assetId } : { type: 'not-found' };
      }
    }

    // News, Articles & Preview routes
    if (cleanPath.startsWith('/preview/news/')) {
      const newsSlug = cleanPath.replace('/preview/news/', '');
      return { type: 'news-preview', newsSlug };
    }
    if (cleanPath.startsWith('/news/')) {
      const newsSlug = cleanPath.replace('/news/', '');
      return { type: 'news', newsSlug };
    }
    if (cleanPath.startsWith('/articles/')) {
      const artSlug = cleanPath.replace('/articles/', '').replace(/\/+$/, '');
      if (!artSlug) return { type: 'articles' };
      if (KNOWN_KNOWLEDGE_ARTICLE_SLUGS.has(artSlug.toLowerCase())) {
        return { type: 'articles', articleSlug: artSlug.toLowerCase() };
      }
      return { type: 'news', newsSlug: artSlug };
    }
    if (cleanPath === '/articles' || cleanPath === '/articles/' || cleanPath === 'articles') {
      return { type: 'articles' };
    }
    if (cleanPath === '/news' || cleanPath === 'news') {
      return { type: 'news' };
    }

    // Evergreen Knowledge Library routes
    if (cleanPath.startsWith('/preview/library/')) {
      const libraryArtSlug = cleanPath.replace('/preview/library/', '').replace(/\/+$/, '');
      if (libraryArtSlug) return { type: 'library-preview', libraryArtSlug };
    }
    if (cleanPath === '/library' || cleanPath === 'library') {
      return { type: 'library' };
    }
    if (cleanPath.startsWith('/library/category/')) {
      const parts = cleanPath.replace('/library/category/', '').replace(/\/+$/, '').split('/').filter(Boolean);
      return {
        type: 'library-category',
        libraryCatSlug: parts[0],
        librarySubSlug: parts[1],
      };
    }
    if (cleanPath.startsWith('/library/')) {
      const libraryArtSlug = cleanPath.replace('/library/', '').replace(/\/+$/, '');
      if (libraryArtSlug) return { type: 'library-article', libraryArtSlug };
    }

    // Specialized Arabic/Bilingual Gold SEO Topic Pages
    const goldTopicMatch = findGoldSeoTopicByPath(cleanPath);
    if (goldTopicMatch) {
      return { type: 'gold-topic', goldTopicSlug: goldTopicMatch.slug };
    }

    // Legal & Support Pages Routes
    const legalSlugs = ['privacy', 'terms', 'cookies', 'disclaimer', 'risk-disclosure', 'refund-policy', 'editorial-policy', 'methodology', 'corrections-policy', 'delete-account', 'about', 'contact', 'faq', 'help-center'];
    const pathSlug = cleanPath.replace(/^\//, '');
    if (legalSlugs.includes(pathSlug)) {
      return { type: 'legal', legalSlug: pathSlug };
    }

    return cleanPath === '/' || cleanPath === '' ? { type: 'home' } : { type: 'not-found' };
  };

  // Route State
  const [route, setRoute] = useState<AppRoute>(() => {
    if (typeof window === 'undefined') return { type: 'home' };
    const path = window.location.pathname;
    const search = window.location.search;
    const hash = window.location.hash.replace('#', '');
    const target = path !== '/' ? `${path}${search}` : hash.startsWith('/') ? hash : search ? `/${search}` : '/';
    return parsePathToRoute(target);
  });
  const [activeTab, setActiveTab] = useState<string>(() => getActiveTabForRoute(route));

  // Modals & Drawers state
  const [isAllSectionsOpen, setIsAllSectionsOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMonitoringOpen, setIsMonitoringOpen] = useState(false);
  const [isSitemapOpen, setIsSitemapOpen] = useState(false);
  const [isBuyTokensModalOpen, setIsBuyTokensModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'none' | 'login' | 'register' | 'forgot'>('none');
  const [selectedAssetSymbol, setSelectedAssetSymbol] = useState<string | null>(null);
  const [checkoutItem, setCheckoutItem] = useState<PaymentItem | null>(null);
  const [pendingSubscribeItem, setPendingSubscribeItem] = useState<PaymentItem | null>(null);
  const [pendingChartFile, setPendingChartFile] = useState<File | null>(null);
  const [paymentReturnNotice, setPaymentReturnNotice] = useState<{
    kind: 'success' | 'pending' | 'error';
    text: string;
  } | null>(null);
  const [otaBanner, setOtaBanner] = useState<OtaUpdateBannerInfo | null>(null);
  const [mandatoryGateState, setMandatoryGateState] = useState<MandatoryVersionGateState>(() =>
    versionGateService.getState()
  );
  const checkoutSuccessCallbackRef = useRef<(() => void) | null>(null);

  // Unified Subscription Handler
  const handleSubscribePlan = useCallback((item: PaymentItem) => {
    checkoutSuccessCallbackRef.current = null;
    if (authService.isLoggedIn()) {
      setCheckoutItem(item);
    } else {
      setPendingSubscribeItem(item);
      setAuthMode('register');
    }
  }, []);

  const handleOpenSaghaCheckout = useCallback((item: PaymentItem, onPaid?: () => void) => {
    checkoutSuccessCallbackRef.current = onPaid || null;
    if (authService.isLoggedIn()) {
      setCheckoutItem(item);
    } else {
      setPendingSubscribeItem(item);
      setAuthMode('login');
    }
  }, []);

  // Router handler
  const navigateTo = useCallback((newRoute: AppRoute, overrideLocale?: Language) => {
    setRoute(newRoute);
    let path = '/';
    if (newRoute.type === 'dashboard') {
      path = newRoute.dashboardTab ? `/dashboard/${newRoute.dashboardTab}` : '/dashboard';
    } else if (newRoute.type === 'prices') {
      path = newRoute.subSection && newRoute.subSection !== 'worldwide'
        ? `/prices/${newRoute.subSection}`
        : '/prices';
    } else if (newRoute.type === 'market-asset' && newRoute.assetId) {
      const matched = findAssetByIdOrSlug(newRoute.assetId);
      if (matched) {
        if (matched.category === 'crypto') {
          path = `/crypto/${matched.slug}`;
        } else if (matched.category === 'stocks') {
          path = `/stocks/${matched.slug}`;
        } else if (matched.id === 'gold_spot' || matched.slug === 'gold-spot') {
          path = `/prices/gold-spot`;
        } else {
          path = `/prices/${matched.slug}`;
        }
      } else {
        path = `/prices/${newRoute.assetId}`;
      }
      setRecentlyVisitedIds(MarketsCmsService.getRecentlyVisited());
    } else if (newRoute.type === 'crypto-hub') {
      path = '/cryptocurrencies';
    } else if (newRoute.type === 'crypto-coin' && newRoute.slug) {
      path = `/cryptocurrencies/${newRoute.slug}`;
    } else if (newRoute.type === 'technical') {
      path = '/technical-analysis';
    } else if (newRoute.type === 'tools') {
      path = newRoute.slug ? `/tools/${newRoute.slug}` : '/tools';
    } else if (newRoute.type === 'affiliate') {
      path = '/affiliate';
    } else if (newRoute.type === 'chart-analyst') {
      path = '/chart-analyst';
    } else if (newRoute.type === 'download-center') {
      path = '/downloads';
    } else if (newRoute.type === 'app-landing') {
      path = '/app';
    } else if (newRoute.type === 'gold-index') {
      path = '/gold-index';
    } else if (newRoute.type === 'gold-topic' && newRoute.goldTopicSlug) {
      path = `/${newRoute.goldTopicSlug}`;
    } else if (newRoute.type === 'forex') {
      path = '/forex';
    } else if (newRoute.type === 'forex-pair' && newRoute.slug) {
      path = `/forex/${newRoute.slug}`;
    } else if (newRoute.type === 'articles') {
      path = newRoute.articleSlug ? `/articles/${newRoute.articleSlug}` : '/articles';
    } else if (newRoute.type === 'buy-tokens') {
      setIsBuyTokensModalOpen(false);
      path = '/buy-tokens';
    } else if (newRoute.type === 'admin') {
      path = '/admin';
    } else if (newRoute.type === 'fx-gold-pair' && newRoute.assetId) {
      path = `/prices/${newRoute.assetId}`;
    } else if (newRoute.type === 'bullion') {
      path = '/bullion';
    } else if (newRoute.type === 'compare-gold') {
      path = newRoute.isHubMode
        ? newRoute.karatSlug
          ? `/gold-prices/${newRoute.karatSlug}`
          : '/gold-prices'
        : '/gold-prices/compare';
    } else if (newRoute.type === 'gold-history') {
      path = newRoute.slug && newRoute.slug !== 'global' ? `/gold-prices/${newRoute.slug}/history` : '/gold-prices/history';
    } else if (newRoute.type === 'watchlist') {
      path = '/watchlist';
    } else if (newRoute.type === 'portfolio') {
      path = '/portfolio';
    } else if (newRoute.type === 'calendar') {
      path = '/calendar';
    } else if (newRoute.type === 'gold' && newRoute.slug) {
      path = newRoute.karatSlug
        ? `/gold-prices/${newRoute.slug}/${newRoute.karatSlug}`
        : `/gold-prices/${newRoute.slug}`;
    } else if (newRoute.type === 'silver' && newRoute.slug) {
      path = newRoute.isGlobalHub ? '/silver-prices' : `/silver-prices/${newRoute.slug}`;
    } else if (newRoute.type === 'news') {
      path = newRoute.newsSlug ? `/news/${newRoute.newsSlug}` : '/news';
    } else if (newRoute.type === 'news-preview') {
      path = newRoute.newsSlug ? `/preview/news/${newRoute.newsSlug}` : '/preview/news';
    } else if (newRoute.type === 'library') {
      path = '/library';
    } else if (newRoute.type === 'library-category') {
      path = newRoute.librarySubSlug
        ? `/library/category/${newRoute.libraryCatSlug}/${newRoute.librarySubSlug}`
        : `/library/category/${newRoute.libraryCatSlug || ''}`;
    } else if (newRoute.type === 'library-article' && newRoute.libraryArtSlug) {
      path = `/library/${newRoute.libraryArtSlug}`;
    } else if (newRoute.type === 'library-preview' && newRoute.libraryArtSlug) {
      path = `/preview/library/${newRoute.libraryArtSlug}`;
    } else if (newRoute.type === 'legal' && newRoute.legalSlug) {
      path = `/${newRoute.legalSlug}`;
    } else if (newRoute.type === 'auth-page') {
      if (newRoute.subSection === 'register') path = '/register';
      else if (newRoute.subSection === 'forgot') path = '/forgot-password';
      else path = '/login';
    } else if (newRoute.type === 'community') {
      if (newRoute.communitySection === 'post' && newRoute.communitySlug) {
        path = `/community/post/${encodeURIComponent(newRoute.communitySlug)}`;
      } else if (newRoute.communitySection === 'profile' && newRoute.communitySlug) {
        path = `/community/u/${encodeURIComponent(newRoute.communitySlug)}`;
      } else if (newRoute.communitySection === 'requests') {
        path = '/community/requests';
      } else if (newRoute.communitySection === 'messages') {
        path = newRoute.communitySlug
          ? `/community/messages/${encodeURIComponent(newRoute.communitySlug)}`
          : '/community/messages';
      } else {
        path = '/community';
      }
    } else if (newRoute.type === 'al-sagha') {
      const sec = newRoute.saghaSection || 'home';
      const sl = newRoute.saghaSlug ? encodeURIComponent(newRoute.saghaSlug) : '';
      const subSl = newRoute.saghaSubSlug ? encodeURIComponent(newRoute.saghaSubSlug) : '';
      if (sec === 'search') path = '/al-sagha/search';
      else if (sec === 'location' && sl) path = subSl ? `/al-sagha/location/${sl}/${subSl}` : `/al-sagha/location/${sl}`;
      else if (sec === 'governorate' && sl) path = subSl ? `/al-sagha/governorate/${sl}/${subSl}` : `/al-sagha/governorate/${sl}`;
      else if (sec === 'category' && sl) path = `/al-sagha/category/${sl}`;
      else if (sec === 'used-gold') path = '/al-sagha/used-gold';
      else if (sec === 'listing-detail' && sl) path = `/al-sagha/used-gold/${sl}`;
      else if (sec === 'shops') path = '/al-sagha/shops';
      else if (sec === 'shop-detail' && sl) path = `/al-sagha/shops/${sl}`;
      else if (sec === 'stores') path = '/al-sagha/stores';
      else if (sec === 'store-detail' && sl) path = `/al-sagha/stores/${sl}`;
      else if (sec === 'products') path = '/al-sagha/products';
      else if (sec === 'product-detail' && sl) path = `/al-sagha/products/${sl}`;
      else if (sec === 'bullion') path = '/al-sagha/bullion';
      else if (sec === 'sell') path = '/al-sagha/sell';
      else if (sec === 'edit-listing' && sl) path = `/al-sagha/edit-listing/${sl}`;
      else if (sec === 'register-shop') path = '/al-sagha/register-shop';
      else if (sec === 'my-account') path = '/al-sagha/my-account';
      else path = '/al-sagha';
    }

    setActiveTab(getActiveTabForRoute(newRoute));

    // Preserve the active /{lang} prefix (default language ar stays unprefixed)
    const activeLocale =
      overrideLocale !== undefined ? overrideLocale : extractLocaleFromPath(window.location.pathname);
    if (activeLocale && activeLocale !== 'ar') {
      path = buildLocalizedPath(path, activeLocale);
    }

    const activeQuery =
      newRoute.saghaQuery ||
      (newRoute.type === 'community' && newRoute.communitySection === 'feed' && newRoute.communityTag
        ? `tag=${encodeURIComponent(newRoute.communityTag)}`
        : '');
    const finalTargetUrl = activeQuery ? `${path}?${activeQuery}` : path;
    const strippedCurrentPath = stripBasePath(window.location.pathname);
    const currentFullUrl = activeQuery
      ? `${strippedCurrentPath}${window.location.search}`
      : strippedCurrentPath;

    if (currentFullUrl !== finalTargetUrl) {
      window.history.pushState(null, '', finalTargetUrl);
    }
    window.dispatchEvent(new Event('goldprice:route'));
    window.scrollTo({ top: 0, behavior: 'auto' });
    // Defer non-critical route telemetry so tab click paints immediately in <16ms
    window.setTimeout(() => {
      clientDiagnosticsService.reportCurrentRoute(finalTargetUrl);
      ga4Service.trackPageView(finalTargetUrl);
    }, 80);
  }, []);

  // Listen for browser Back / Forward buttons
  useEffect(() => {
    const handlePopState = () => {
      const parsed = parsePathToRoute(`${window.location.pathname}${window.location.search}`);
      setRoute(parsed);
      const urlLocale = extractLocaleFromPath(window.location.pathname);
      setLanguage(isNativeCapacitorApp() ? getNativePreferredLanguage() : (urlLocale || 'ar'));
      ga4Service.trackPageView(window.location.pathname);
      setActiveTab(getActiveTabForRoute(parsed));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Keep latest navigation/modal state accessible inside native Capacitor hardware back & deep-link listeners
  const nativeBridgeStateRef = useRef({
    route,
    isAllSectionsOpen,
    isSearchOpen,
    isMonitoringOpen,
    isSitemapOpen,
    isBuyTokensModalOpen,
    authMode,
    selectedAssetSymbol,
    checkoutItem,
    navigateTo,
    parsePathToRoute,
    setLanguage,
  });
  nativeBridgeStateRef.current = {
    route,
    isAllSectionsOpen,
    isSearchOpen,
    isMonitoringOpen,
    isSitemapOpen,
    isBuyTokensModalOpen,
    authMode,
    selectedAssetSymbol,
    checkoutItem,
    navigateTo,
    parsePathToRoute,
    setLanguage,
  };

  const aiAssistantEnabled = useAiAssistantEnabled();

  useEffect(() => {
    remoteFeatureFlagsService.start();
    aiVisibilityAnalytics.captureInitialSessionAttribution();
    const unsubNetwork = nativeMobileService.subscribeNetworkStatus((online) => {
      setIsOffline(!online);
      if (online) {
        void remoteFeatureFlagsService.refresh('native_network_online', true);
      }
    });

    const unsubShell = nativeMobileService.initNativeShell({
      onDeepLink: (rawPath: string) => {
        const ref = nativeBridgeStateRef.current;
        const [withoutHash] = rawPath.split('#');
        const qIdx = withoutHash.indexOf('?');
        const pathWithoutQuery = (qIdx >= 0 ? withoutHash.slice(0, qIdx) : withoutHash) || '/';
        const queryPart = qIdx >= 0 ? withoutHash.slice(qIdx) : '';
        const targetLocale: Language = isNativeCapacitorApp()
          ? getNativePreferredLanguage()
          : (extractLocaleFromPath(pathWithoutQuery) || 'ar');
        ref.setLanguage(targetLocale);
        const parsed = ref.parsePathToRoute(withoutHash);
        ref.navigateTo(parsed, targetLocale);
        if (queryPart && typeof window !== 'undefined' && window.location.search !== queryPart) {
          window.history.replaceState(null, '', `${window.location.pathname}${queryPart}`);
          window.dispatchEvent(new Event('goldprice:route'));
        }
      },
      onBackRequest: (canGoBack: boolean) => {
        const ref = nativeBridgeStateRef.current;
        if (ref.isAllSectionsOpen) {
          setIsAllSectionsOpen(false);
          return true;
        }
        if (ref.isSearchOpen) {
          setIsSearchOpen(false);
          return true;
        }
        if (ref.authMode !== 'none') {
          setAuthMode('none');
          return true;
        }
        if (ref.checkoutItem !== null) {
          setCheckoutItem(null);
          return true;
        }
        if (ref.selectedAssetSymbol !== null) {
          setSelectedAssetSymbol(null);
          return true;
        }
        if (ref.isMonitoringOpen) {
          setIsMonitoringOpen(false);
          return true;
        }
        if (ref.isSitemapOpen) {
          setIsSitemapOpen(false);
          return true;
        }
        if (ref.isBuyTokensModalOpen) {
          setIsBuyTokensModalOpen(false);
          return true;
        }
        if (ref.route.type !== 'home') {
          if (canGoBack && typeof window !== 'undefined' && window.history.length > 1) {
            window.history.back();
          } else {
            ref.navigateTo({ type: 'home' });
          }
          return true;
        }
        return false;
      },
    });

    return () => {
      unsubNetwork();
      unsubShell();
    };
  }, []);

  // Signal healthy first mount to inline/native boot watchdogs & restore route after WebView recovery
  useEffect(() => {
    const initialPath =
      typeof window !== 'undefined' ? `${window.location.pathname || '/'}${window.location.search || ''}` : '/';
    clientDiagnosticsService.notifyAppMounted(initialPath);

    let cancelled = false;
    void clientDiagnosticsService.consumePendingRestoreRoute().then((recoveredRoute) => {
      if (cancelled || !recoveredRoute) return;
      const ref = nativeBridgeStateRef.current;
      const targetLocale = isNativeCapacitorApp()
        ? getNativePreferredLanguage()
        : (extractLocaleFromPath(recoveredRoute) || 'ar');
      ref.setLanguage(targetLocale);
      ref.navigateTo(ref.parsePathToRoute(recoveredRoute), targetLocale);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Native Android Self-Hosted Signed OTA Live Update lifecycle + route restore
  useEffect(() => {
    const restoredRoute = liveUpdateService.consumePendingRestoreRoute();
    if (restoredRoute) {
      const ref = nativeBridgeStateRef.current;
      const targetLocale = isNativeCapacitorApp()
        ? getNativePreferredLanguage()
        : (extractLocaleFromPath(restoredRoute) || 'ar');
      ref.setLanguage(targetLocale);
      ref.navigateTo(ref.parsePathToRoute(restoredRoute), targetLocale);
    }

    const unsubVersionGate = versionGateService.subscribe((nextGate) => {
      setMandatoryGateState(nextGate);
    });
    const disposeVersionGateLifecycle = versionGateService.initLifecycle();

    const unsubOta = liveUpdateService.initLiveUpdateLifecycle({
      isBusyWithCheckout: () => nativeBridgeStateRef.current.checkoutItem !== null,
      isBusy: () => admobService.isAnalysisLocked() || admobService.isFullScreenAdShowing(),
      onBanner: (info) => setOtaBanner(info),
    });

    return () => {
      unsubOta();
      unsubVersionGate();
      disposeVersionGateLifecycle();
    };
  }, []);

  const handleRetryNetwork = useCallback(() => {
    void nativeMobileService.checkOnlineNow().then((online) => {
      setIsOffline(!online);
      if (online && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('online'));
      }
    });
  }, []);

  // Sync language from URL prefix on first load (Web only; native uses explicit preference or English default)
  useEffect(() => {
    if (isNativeCapacitorApp()) return;
    const urlLocale = extractLocaleFromPath(window.location.pathname);
    if (urlLocale && urlLocale !== language) setLanguage(urlLocale);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Generic path navigation used by crypto pages / SEO link mesh
  const handleCryptoNavigate = useCallback((href: string) => {
    const clean = stripLocalePrefix((href || '/').split('#')[0].split('?')[0]).toLowerCase() || '/';
    const nextRoute = parsePathToRoute(clean);
    const ref = nativeBridgeStateRef.current;
    const overlayActive = Boolean(
      ref.isAllSectionsOpen ||
        ref.isSearchOpen ||
        ref.isMonitoringOpen ||
        ref.isSitemapOpen ||
        ref.isBuyTokensModalOpen ||
        ref.authMode !== 'none' ||
        ref.selectedAssetSymbol ||
        ref.checkoutItem
    );
    void navigationInterstitialCoordinator.navigateWithOptionalInterstitial({
      fromTab: getActiveTabForRoute(ref.route),
      toTab: clean.replace(/^\//, '') || 'home',
      targetRouteType: nextRoute.type,
      hasActiveOverlayOrFlow: overlayActive,
      performNavigate: () => navigateTo(nextRoute),
    });
  }, [navigateTo]);

  // Sync language dir attribute
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  // Sync route AdSense eligibility + Consent gating + 404 / Auth page metadata
  useEffect(() => {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    adsenseComplianceManager.syncRoute(pathname, route.type === 'not-found' ? 404 : 200);

    if (route.type === 'not-found') {
      const isAr = language === 'ar';
      updateHeadMetaData({
        title: isAr ? 'الصفحة غير موجودة (404) | نبض الذهب مباشر' : 'Page Not Found (404) | نبض الذهب مباشر',
        description: isAr
          ? 'عذراً، المسار المطلوب غير موجود أو تم نقله على منصة نبض الذهب مباشر.'
          : 'Sorry, the requested page could not be found on GoldPulse Live.',
        noIndex: true,
        lang: language,
      });
    } else if (route.type === 'auth-page') {
      const isAr = language === 'ar';
      updateHeadMetaData({
        title: isAr ? 'تسجيل الدخول وإدارة الحساب | نبض الذهب مباشر' : 'Sign In & Account Access | نبض الذهب مباشر',
        description: isAr
          ? 'بوابة تسجيل الدخول وإنشاء الحساب في منصة نبض الذهب مباشر.'
          : 'GoldPulse Live account login and registration portal.',
        noIndex: true,
        lang: language,
      });
    }
  }, [
    route.type,
    route.slug,
    route.legalSlug,
    route.newsSlug,
    route.subSection,
    route.saghaSection,
    route.saghaSlug,
    route.assetId,
    route.articleSlug,
    route.libraryCatSlug,
    route.libraryArtSlug,
    route.communitySection,
    route.communitySlug,
    route.communityTag,
    language,
  ]);

  // Sync native Android AdMob route guard, theme, and active modal/checkout suppression
  useEffect(() => {
    const hasActiveOverlayOrModal = Boolean(
      isAllSectionsOpen ||
        isSearchOpen ||
        isMonitoringOpen ||
        isSitemapOpen ||
        isBuyTokensModalOpen ||
        authMode !== 'none' ||
        selectedAssetSymbol ||
        checkoutItem ||
        otaBanner ||
        mandatoryGateState.locked
    );
    const isPaymentInProgress = Boolean(
      checkoutItem || pendingSubscribeItem || paymentReturnNotice?.kind === 'pending'
    );
    const isLightTheme =
      theme === 'light' ||
      (typeof document !== 'undefined' && document.documentElement.classList.contains('light'));

    admobService.syncEnvironmentState({
      routeType: route.type,
      legalSlug: route.legalSlug,
      saghaSection: route.saghaSection,
      hasActiveOverlayOrModal,
      isPaymentInProgress,
      isLightTheme,
      language: language === 'ar' ? 'ar' : 'en',
    });
  }, [
    route.type,
    route.legalSlug,
    route.saghaSection,
    theme,
    language,
    isAllSectionsOpen,
    isSearchOpen,
    isMonitoringOpen,
    isSitemapOpen,
    isBuyTokensModalOpen,
    authMode,
    selectedAssetSymbol,
    checkoutItem,
    pendingSubscribeItem,
    paymentReturnNotice?.kind,
    otaBanner,
    mandatoryGateState.locked,
  ]);

  // Sync homepage + new hub routes client SEO metadata (canonical, 14 hreflang tags & priority keywords)
  useEffect(() => {
    const isAr = language === 'ar';
    if (route.type === 'home') {
      const canonicalPath = buildLocalizedPath('/', language);
      updateHeadMetaData({
        title: isAr
          ? 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات'
          : 'GoldPulse Live — Real-Time Gold Prices in Egypt, Saudi Arabia & UAE',
        description: isAr
          ? 'نبض الذهب مباشر (goldpulselive.com): سعر الذهب لحظة بلحظة في مصر والسعودية والإمارات والعالم لعيارات 24 و22 و21 و18، الجنيه الذهب، السبائك، التحليل الفني المباشر، تحليل الشارت بالذكاء الاصطناعي، ومجتمع نبض الذهب.'
          : 'GoldPulse Live (goldpulselive.com): Real-time 24K, 22K, 21K & 18K gold prices in Egypt, Saudi Arabia, UAE & worldwide, live technical analysis, AI chart analyst, gold calculators & interactive community.',
        canonicalUrl: `https://goldpulselive.com${canonicalPath}`,
        ogType: 'website',
        lang: language,
        keywords: isAr
          ? [
              'نبض الذهب مباشر',
              'نبض الذهب',
              'سعر الذهب لحظة بلحظة',
              'سعر الذهب اليوم في مصر',
              'سعر الذهب اليوم في السعودية',
              'سعر الذهب اليوم في الإمارات',
              'سعر جرام الذهب عيار 21',
              'التحليل الفني المباشر للذهب',
              'تحليل الشارت بالذكاء الاصطناعي',
              'goldpulselive.com',
            ]
          : [
              'GoldPulse Live',
              'Live Gold Price Egypt Saudi UAE',
              'Gold Price Today',
              'AI Chart Analyst',
              'Gold Technical Analysis',
              '21K Gold Price',
              '24K Gold Price',
              'Silver & Forex Rates',
            ],
        schemas: [
          {
            '@type': 'WebSite',
            '@id': 'https://goldpulselive.com/#website',
            url: 'https://goldpulselive.com/',
            name: 'نبض الذهب مباشر - سعر الذهب لحظة بلحظة في مصر و السعودية و الامارات',
            alternateName: [
              'نبض الذهب مباشر',
              'نبض الذهب',
              'GoldPulse Live',
              'goldpulselive.com',
            ],
            inLanguage: isAr ? 'ar' : 'en',
          },
          {
            '@type': 'Organization',
            '@id': 'https://goldpulselive.com/#organization',
            name: 'نبض الذهب مباشر | GoldPulse Live',
            alternateName: 'GoldPulse Live',
            url: 'https://goldpulselive.com/',
            logo: 'https://goldpulselive.com/assets/goldprice/processed/goldprice-gp-icon.png',
          },
        ],
      });
      return;
    }

    if (route.type === 'app-landing') {
      updateHeadMetaData({
        title: isAr
          ? 'تطبيق نبض الذهب مباشر لمتابعة أسعار الذهب والفوركس والعملات لحظة بلحظة'
          : 'Official GoldPulse Live App (Google Play & Windows/iOS PWA)',
        description: isAr
          ? 'حمّل تطبيق نبض الذهب مباشر للأندرويد عبر Google Play (com.goldpulselive.app) أو ثبّت نسخة الويب التقدمية PWA على Windows وiPhone لمتابعة أسعار الذهب والفوركس وحاسبات الصاغة.'
          : 'Download the official GoldPulse Live Android app on Google Play or install the standalone PWA on Windows, iOS, and macOS for live gold and forex rates.',
        canonicalUrl: `https://goldpulselive.com${buildLocalizedPath('/app', language)}`,
        ogType: 'website',
        lang: language,
      });
    } else if (route.type === 'gold-index') {
      updateHeadMetaData({
        title: isAr
          ? 'مؤشر الذهب العالمي ومؤشر الذهب في مصر لحظة بلحظة'
          : 'Global & Egypt Live Gold Index (XAU/USD & Multi-FX)',
        description: isAr
          ? 'رصد مباشر لمؤشر الذهب مقابل الجنيه المصري والدولار واليورو ومؤشر الدولار DXY مع مقارنة القوة الشرائية بالعملات الرئيسية.'
          : 'Real-time Gold Index across USD, EUR, EGP, SAR, AED, KWD, and GBP paired with US Dollar Index (DXY) correlation.',
        canonicalUrl: `https://goldpulselive.com${buildLocalizedPath('/gold-index', language)}`,
        ogType: 'website',
        lang: language,
      });
    } else if (route.type === 'forex' || route.type === 'forex-pair') {
      const targetPath = route.type === 'forex-pair' && route.slug ? `/forex/${route.slug}` : '/forex';
      updateHeadMetaData({
        title:
          route.type === 'forex-pair' && route.slug
            ? isAr
              ? `سعر صرف ${route.slug.toUpperCase()} اليوم وتحويل العملات مباشر`
              : `Live ${route.slug.toUpperCase()} Forex Exchange Rate & Gold Impact`
            : isAr
              ? 'أسعار الفوركس وأزواج العملات المباشرة (الدولار، اليورو، الإسترليني، الجنيه)'
              : 'Live Forex Currency Pairs & Exchange Rates',
        description: isAr
          ? 'متابعة حية لأسعار الفوركس وأزواج العملات العالمية والعربية USD/EGP وEUR/USD وGBP/USD وUSD/SAR وUSD/AED مع محول عملات فوري وتأثيرها على الذهب.'
          : 'Live foreign exchange rates for USD/EGP, EUR/USD, GBP/USD, USD/SAR, USD/AED, USD/KWD, USD/JPY, and USD/CHF with gold parity analysis.',
        canonicalUrl: `https://goldpulselive.com${buildLocalizedPath(targetPath, language)}`,
        ogType: 'website',
        lang: language,
      });
    } else if (route.type === 'articles' && !route.articleSlug) {
      updateHeadMetaData({
        title: isAr
          ? 'مكتبة المقالات المالية الشاملة: الذهب والفوركس والعملات الرقمية (34 مقالاً)'
          : 'GoldPulse Live Knowledge Hub: Gold, Forex & Crypto Articles (34 Guides)',
        description: isAr
          ? 'موسوعة مقالات GoldPulse Live المتخصصة في تحليل أسعار الذهب وعيارات الصاغة، تعليم الفوركس، وفهم العملات الرقمية والأمان المالي.'
          : 'In-depth bilingual research guides covering gold pricing mechanics, bullion vs. jewelry, Forex trading, and digital asset fundamentals.',
        canonicalUrl: `https://goldpulselive.com${buildLocalizedPath('/articles', language)}`,
        ogType: 'website',
        lang: language,
      });
    }
  }, [route.type, route.slug, route.articleSlug, language]);

  // Non-blocking runtime config hydration (Design --gp-* tokens, appDownloads, maintenance notice, top banners & SEO overrides)
  useEffect(() => {
    if (route.type === 'not-found' || route.type === 'auth-page') return;
    let cancelled = false;
    const currentCleanRoute =
      typeof window !== 'undefined'
        ? stripLocalePrefix(window.location.pathname).replace(/\/+$/, '') || '/'
        : '/';

    masterAdminService
      .fetchPublicRuntimeConfig(currentCleanRoute, language)
      .then((payload) => {
        if (cancelled || !payload?.success) return;
        applyValidatedDesignTokens(payload.designTokens);
        if (payload.config) {
          setRuntimeConfig((prev) =>
            prev && prev.updatedAt && prev.updatedAt === payload.config.updatedAt
              ? prev
              : payload.config
          );
          adsManagerService.hydrateFromRuntimeConfig(payload.config.adSlots);
          appSettingsService.hydrateFromRuntimeConfig(
            payload.config.appDownloads,
            payload.config.updatedAt
          );
        }
        if (payload.seo && (payload.seo.title || payload.seo.metaDescription || payload.seo.canonicalUrl)) {
          const cleanTitle = String(payload.seo.title || '').replace(/\s*\|\s*GoldPulse Live\s*$/i, '').trim();
          const metaDesc = String(payload.seo.metaDescription || '').trim();
          if (cleanTitle || metaDesc) {
            updateHeadMetaData({
              title: cleanTitle || document.title.replace(/\s*\|\s*GoldPulse Live\s*$/i, ''),
              description:
                metaDesc ||
                document.querySelector('meta[name="description"]')?.getAttribute('content') ||
                'GoldPulse Live',
              canonicalUrl: payload.seo.canonicalUrl || undefined,
              ogImage: payload.seo.ogImage || undefined,
              noIndex:
                route.type === 'admin' ||
                route.type === 'dashboard' ||
                /noindex/i.test(String(payload.seo.robots || '')),
              lang: language,
              keywords: Array.isArray(payload.seo.keywords) ? payload.seo.keywords : undefined,
            });
          }
          if (payload.seo.robots && route.type !== 'admin' && route.type !== 'dashboard') {
            let robotsMeta = document.querySelector('meta[name="robots"]');
            if (!robotsMeta) {
              robotsMeta = document.createElement('meta');
              robotsMeta.setAttribute('name', 'robots');
              document.head.appendChild(robotsMeta);
            }
            robotsMeta.setAttribute('content', String(payload.seo.robots));
          }
        }
      })
      .catch(() => {
        // Non-blocking fallback to built-in defaults
      });

    return () => {
      cancelled = true;
    };
  }, [route.type, route.slug, route.legalSlug, route.newsSlug, route.articleSlug, route.assetId, route.saghaSection, route.saghaSlug, language]);

  // Refresh Server CMS articles cleanly when visiting web home or news routes (skipped on lightweight Android App Dashboard)
  useEffect(() => {
    if (route.type === 'home' && isAndroidAppHomeMode) return;
    if (route.type === 'home' || route.type === 'news' || route.type === 'news-preview') {
      void newsService.syncServerCmsArticles().catch(() => {});
    }
  }, [route.type, route.newsSlug, isAndroidAppHomeMode]);

  // Secure Payment Gateway Redirect Callback Verification (NEVER credits from URL params alone)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const paymentStatus = (params.get('payment_status') || '').trim().toLowerCase();
    const orderId = (params.get('orderId') || params.get('merchantOrderId') || '').trim();
    const paypalToken = (params.get('token') || '').trim();
    if (!paymentStatus) return;

    // Strip callback query params cleanly from address bar
    params.delete('payment_status');
    params.delete('orderId');
    params.delete('merchantOrderId');
    params.delete('token');
    params.delete('PayerID');
    const cleanQuery = params.toString();
    const cleanUrl = `${window.location.pathname}${cleanQuery ? `?${cleanQuery}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', cleanUrl);

    if (paymentStatus === 'paypal_cancelled' || paymentStatus === 'cancelled') {
      setPaymentReturnNotice({
        kind: 'error',
        text: language === 'ar'
          ? 'تم إلغاء عملية الدفع قبل إتمامها. لم يتم خصم أي مبلغ أو تعديل الرصيد.'
          : 'Payment was cancelled before completion. No balance changes were made.',
      });
      return;
    }

    if (!orderId || !authService.isLoggedIn()) {
      setPaymentReturnNotice({
        kind: 'pending',
        text: language === 'ar'
          ? 'جاري مراجعة حالة الدفع من الخادم. يُرجى تسجيل الدخول ومراجعة رصيدك.'
          : 'Sign in to verify your server-side payment confirmation.',
      });
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        setPaymentReturnNotice({
          kind: 'pending',
          text: language === 'ar'
            ? `جارٍ التحقق الرسمي من الدفع لدى الخادم للطلب #${orderId}...`
            : `Verifying payment server-side for order #${orderId}...`,
        });

        const endpoint =
          paymentStatus === 'paypal_return' && paypalToken
            ? '/api/payments/paypal/capture-order'
            : '/api/payments/verify-order';
        const payload =
          endpoint === '/api/payments/paypal/capture-order'
            ? { orderId, paypalOrderId: paypalToken }
            : { orderId };

        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
          body: JSON.stringify(payload),
        });
        const data = await res.json().catch(() => null);
        if (cancelled) return;

        if (res.ok && data?.verified && data?.status === 'completed') {
          const { chartAnalystService } = await import('./services/chartAnalystService');
          const curUser = authService.getCurrentUser();
          await chartAnalystService.refreshUserTokenBalance(curUser?.id, curUser?.email);
          setPaymentReturnNotice({
            kind: 'success',
            text: language === 'ar'
              ? `تم تأكيد الدفع من الخادم وتحديث حسابك بنجاح للطلب #${orderId}.`
              : `Server verified your payment and updated your account for order #${orderId}.`,
          });
        } else {
          setPaymentReturnNotice({
            kind: 'pending',
            text:
              data?.error ||
              (language === 'ar'
                ? `الطلب #${orderId} لم يُؤكَّد كمدفوع بعد من بوابة الدفع. لن يُضاف أي رصيد إلا بعد تأكيد الخادم.`
                : `Order #${orderId} is not yet confirmed paid by the payment gateway.`),
          });
        }
      } catch {
        if (!cancelled) {
          setPaymentReturnNotice({
            kind: 'error',
            text: language === 'ar'
              ? 'تعذر الاتصال بالخادم للتحقق من حالة الدفع. يرجى المحاولة بعد قليل.'
              : 'Could not reach the server to verify payment status. Please retry shortly.',
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const [foregroundPushBanner, setForegroundPushBanner] = useState<{
    id: string;
    title: string;
    body: string;
    link: string;
    campaignId?: string | null;
  } | null>(null);

  // Service Worker Push Notification Click + Subscription Refresh + Native Capacitor FCM Bridge
  // Handles Foreground (in-app tappable banner), Background (resume + navigate), and Terminated (cold-start pending route).
  useEffect(() => {
    const navigateFromPushDestination = (rawLink: unknown, campaignId?: string | null) => {
      const safeLink = sanitizeNotificationDestination(rawLink);
      if (campaignId) {
        capturePendingPushArticleAttribution(campaignId, safeLink);
      }
      if (typeof window !== 'undefined') {
        window.history.replaceState(null, '', safeLink);
      }
      navigateTo(parsePathToRoute(safeLink));
    };

    const onSwMessage = (event: MessageEvent) => {
      const msg = event?.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.type === 'GP_NOTIFICATION_CLICK' && (typeof msg.link === 'string' || typeof msg.destination === 'string')) {
        navigateFromPushDestination(msg.destination || msg.route || msg.link, msg.campaignId || null);
      } else if (msg.type === 'GP_PUSH_SUBSCRIPTION_CHANGED') {
        void import('./services/pushNotificationService')
          .then((m) => m.pushNotificationService.subscribeBrowserToWebPush())
          .catch(() => {});
      }
    };

    const onNativePushTap = (event: Event) => {
      const detail = (event as CustomEvent)?.detail;
      const raw = typeof detail === 'string' ? detail : detail?.destination || detail?.route || detail?.link;
      const cid = typeof detail === 'object' && detail ? detail.campaignId || null : null;
      if (raw) {
        navigateFromPushDestination(raw, cid);
      }
    };

    let fgDismissTimer: number | undefined;
    const onForegroundPush = (event: Event) => {
      const d = (event as CustomEvent)?.detail;
      if (!d || typeof d.title !== 'string' || !d.title.trim()) return;
      const safeLink = sanitizeNotificationDestination(d.destination || d.route || d.link);
      setForegroundPushBanner({
        id: String(d.id || `fg_${Date.now()}`),
        title: d.title.trim(),
        body: typeof d.body === 'string' ? d.body.trim() : '',
        link: safeLink,
        campaignId: d.campaignId || null,
      });
      if (fgDismissTimer !== undefined) window.clearTimeout(fgDismissTimer);
      fgDismissTimer = window.setTimeout(() => {
        setForegroundPushBanner(null);
      }, 10_000);
    };

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', onSwMessage);
    }
    window.addEventListener('gp-native-push-tap', onNativePushTap);
    window.addEventListener('gp-foreground-push-received', onForegroundPush);

    // Consume any cold-start push destination injected before React mounted (Terminated state)
    const pendingColdStart = (window as any).__GP_PENDING_PUSH_NAV__;
    if (typeof pendingColdStart === 'string' && pendingColdStart.trim()) {
      try {
        delete (window as any).__GP_PENDING_PUSH_NAV__;
      } catch {
        (window as any).__GP_PENDING_PUSH_NAV__ = null;
      }
      navigateFromPushDestination(pendingColdStart);
    }

    // Register & sync FCM token for ALL Android/iOS users who installed the app and allowed notifications
    // (both guests and logged-in users), and open GoldPulse Live directly on notification tap.
    const syncNativePush = () => {
      void import('./services/pushNotificationService')
        .then((m) =>
          m.pushNotificationService.registerNativeCapacitorPushIfAvailable((link) => {
            navigateFromPushDestination(link);
          })
        )
        .catch(() => {});
    };
    syncNativePush();
    const unsubAuthPush = authService.subscribe(syncNativePush);

    return () => {
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', onSwMessage);
      }
      window.removeEventListener('gp-native-push-tap', onNativePushTap);
      window.removeEventListener('gp-foreground-push-received', onForegroundPush);
      if (fgDismissTimer !== undefined) window.clearTimeout(fgDismissTimer);
      unsubAuthPush();
    };
  }, [navigateTo]);

  const handleTabChange = (tabId: string, slug?: string) => {
    const previousTab = activeTab;
    let targetRoute: AppRoute;
    if (tabId === 'community') {
      targetRoute = slug ? parsePathToRoute(`/community/${slug}`) : { type: 'community', communitySection: 'feed' };
    } else if (tabId.startsWith('community/')) {
      targetRoute = parsePathToRoute(`/${tabId}`);
    } else if (tabId === 'al-sagha' || tabId === 'alsagha') {
      targetRoute = { type: 'al-sagha', saghaSection: slug || 'home' };
    } else if (tabId.startsWith('al-sagha/')) {
      targetRoute = parsePathToRoute(`/${tabId}`);
    } else if (tabId === 'dashboard') {
      targetRoute = { type: 'dashboard', dashboardTab: slug || 'overview' };
    } else if (tabId.startsWith('dashboard/')) {
      targetRoute = { type: 'dashboard', dashboardTab: tabId.replace('dashboard/', '') || 'overview' };
    } else if (['notifications', 'support', 'profile', 'settings', 'subscription', 'wallet'].includes(tabId)) {
      targetRoute = { type: 'dashboard', dashboardTab: tabId };
    } else if (tabId === 'prices') {
      if (slug === 'egypt-silver' || slug === 'silver' || slug === 'silver-prices') {
        targetRoute = { type: 'silver', slug: 'egypt' };
      } else if (slug === 'egypt-gold' || slug === 'gold') {
        targetRoute = { type: 'gold', slug: 'egypt' };
      } else if (slug === 'worldwide') {
        targetRoute = { type: 'prices' };
      } else {
        targetRoute = { type: 'prices', subSection: slug };
      }
    } else if (tabId === 'worldwide') {
      targetRoute = { type: 'prices' };
    } else if (tabId === 'crypto-hub' || tabId === 'cryptocurrencies') {
      targetRoute = { type: 'crypto-hub' };
    } else if (tabId === 'crypto' || tabId === 'prices/crypto') {
      targetRoute = { type: 'prices', subSection: 'crypto' };
    } else if (tabId === 'technical') {
      targetRoute = { type: 'technical' };
    } else if (tabId === 'tools') {
      targetRoute = { type: 'tools', slug };
    } else if (tabId === 'affiliate') {
      targetRoute = { type: 'affiliate' };
    } else if (tabId === 'chart-analyst' || tabId === 'ai-chart-analyst') {
      targetRoute = { type: 'crypto-hub' };
    } else if (tabId === 'news') {
      targetRoute = { type: 'news', newsSlug: slug };
    } else if (tabId === 'articles') {
      targetRoute = slug ? { type: 'articles', articleSlug: slug } : { type: 'articles' };
    } else if (tabId.startsWith('articles/')) {
      targetRoute = parsePathToRoute(`/${tabId}`);
    } else if (tabId === 'forex') {
      targetRoute = slug ? { type: 'forex-pair', slug } : { type: 'forex' };
    } else if (tabId.startsWith('forex/')) {
      targetRoute = parsePathToRoute(`/${tabId}`);
    } else if (tabId === 'gold-index') {
      targetRoute = { type: 'gold-index' };
    } else if (tabId === 'app') {
      targetRoute = { type: 'app-landing' };
    } else if (tabId === 'library' || tabId === 'encyclopedia') {
      targetRoute = slug ? { type: 'library-article', libraryArtSlug: slug } : { type: 'library' };
    } else if (tabId === 'admin' || tabId === 'admin-login') {
      targetRoute = { type: 'admin' };
    } else if (tabId === 'bullion') {
      targetRoute = { type: 'bullion' };
    } else if (tabId === 'compare-gold' || tabId === 'compare' || tabId === 'gold-prices/compare') {
      targetRoute = { type: 'compare-gold' };
    } else if (tabId === 'watchlist') {
      targetRoute = { type: 'watchlist' };
    } else if (tabId === 'portfolio') {
      targetRoute = { type: 'portfolio' };
    } else if (tabId === 'calendar' || tabId === 'economic-calendar') {
      targetRoute = { type: 'calendar' };
    } else if (tabId === 'egypt-gold' || tabId === 'gold-prices/egypt') {
      targetRoute = { type: 'gold', slug: 'egypt' };
    } else if (tabId === 'egypt-silver' || tabId === 'silver-prices/egypt') {
      targetRoute = { type: 'silver', slug: 'egypt' };
    } else if (tabId === 'gold') {
      targetRoute = { type: 'gold', slug: slug || 'egypt' };
    } else if (tabId === 'silver') {
      targetRoute = { type: 'silver', slug: slug || 'egypt' };
    } else if (tabId.startsWith('legal-')) {
      targetRoute = { type: 'legal', legalSlug: tabId.replace('legal-', '') };
    } else if (['privacy', 'terms', 'cookies', 'disclaimer', 'risk-disclosure', 'refund-policy', 'editorial-policy', 'methodology', 'corrections-policy', 'delete-account', 'about', 'contact', 'faq', 'help-center'].includes(tabId)) {
      targetRoute = { type: 'legal', legalSlug: tabId };
    } else if (findGoldSeoTopicByPath(`/${tabId}`)) {
      targetRoute = { type: 'gold-topic', goldTopicSlug: findGoldSeoTopicByPath(`/${tabId}`)!.slug };
    } else if (tabId.startsWith('tools/') || tabId.startsWith('gold-prices/')) {
      targetRoute = parsePathToRoute(`/${tabId}`);
    } else if (tabId === 'buy-tokens' || tabId === 'buyTokens' || tabId === 'tokens' || tabId === 'buy-credits') {
      targetRoute = { type: 'buy-tokens' };
    } else if (tabId === 'downloads' || tabId === 'download-center' || tabId === 'download') {
      targetRoute = { type: 'download-center' };
    } else if (tabId === 'home') {
      targetRoute = { type: 'home' };
    } else {
      setActiveTab(tabId);
      targetRoute = { type: 'home' };
    }

    const overlayOrFlowBlocking = Boolean(
      isAllSectionsOpen ||
        isSearchOpen ||
        isMonitoringOpen ||
        isSitemapOpen ||
        isBuyTokensModalOpen ||
        authMode !== 'none' ||
        selectedAssetSymbol ||
        checkoutItem ||
        pendingSubscribeItem ||
        otaBanner ||
        mandatoryGateState.locked
    );
    const effectiveToTab = slug ? `${tabId}/${slug}` : tabId;
    const shouldNavigate =
      targetRoute.type !== 'home' || tabId === 'home' || route.type !== 'home';

    void navigationInterstitialCoordinator.navigateWithOptionalInterstitial({
      fromTab: previousTab,
      toTab: effectiveToTab,
      targetRouteType: targetRoute.type,
      hasActiveOverlayOrFlow: overlayOrFlowBlocking,
      performNavigate: () => {
        if (shouldNavigate) {
          navigateTo(targetRoute);
        }
      },
    });
  };

  const handleDashboardTileNavigate = useCallback(
    (params: { tileKey: string; targetRouteType: string; perform: () => void }) => {
      const ref = nativeBridgeStateRef.current;
      const overlayActive = Boolean(
        ref.isAllSectionsOpen ||
          ref.isSearchOpen ||
          ref.isMonitoringOpen ||
          ref.isSitemapOpen ||
          ref.isBuyTokensModalOpen ||
          ref.authMode !== 'none' ||
          ref.selectedAssetSymbol ||
          ref.checkoutItem
      );
      void navigationInterstitialCoordinator.navigateWithOptionalInterstitial({
        fromTab: 'home',
        toTab: params.tileKey,
        targetRouteType: params.targetRouteType,
        isDashboardTile: true,
        hasActiveOverlayOrFlow: overlayActive,
        performNavigate: params.perform,
      });
    },
    []
  );

  // Render User Dashboard in full screen view
  if (route.type === 'dashboard') {
    return (
      <>
        <OfflineBanner language={language} isOffline={isOffline} onRetry={handleRetryNetwork} />
        <React.Suspense fallback={<RouteSuspenseFallback />}>
          <UserDashboard
            initialTab={route.dashboardTab || 'overview'}
            onLogout={() => {
              authService.logout();
              navigateTo({ type: 'home' });
            }}
            onNavigateHome={() => navigateTo({ type: 'home' })}
            onOpenAuth={(mode) => setAuthMode(mode)}
            onSubscribePlan={handleSubscribePlan}
          />
          {authMode !== 'none' && (
            <AuthModals
              isOpen={true}
              mode={authMode === 'register' ? 'register' : authMode === 'forgot' ? 'forgot' : 'login'}
              onClose={() => setAuthMode('none')}
              onSwitchMode={(newMode) => setAuthMode(newMode)}
              onSuccessLogin={() => {
                if (pendingSubscribeItem) {
                  const targetItem = pendingSubscribeItem;
                  setPendingSubscribeItem(null);
                  setAuthMode('none');
                  setCheckoutItem(targetItem);
                } else {
                  setAuthMode('none');
                  const loggedInUser = authService.getCurrentUser();
                  if (authService.isAdminUser(loggedInUser)) {
                    navigateTo({ type: 'admin' });
                  }
                }
              }}
            />
          )}
          {checkoutItem && (
            <CheckoutModal
              isOpen={!!checkoutItem}
              onClose={() => {
                checkoutSuccessCallbackRef.current = null;
                setCheckoutItem(null);
              }}
              item={checkoutItem}
              onPaymentSuccess={() => {
                const cb = checkoutSuccessCallbackRef.current;
                const isSaghaItem = checkoutItem.type === 'sagha_store';
                checkoutSuccessCallbackRef.current = null;
                if (cb) {
                  cb();
                }
                if (!isSaghaItem) {
                  setCheckoutItem(null);
                  navigateTo({ type: 'dashboard', dashboardTab: 'subscription' });
                }
              }}
            />
          )}
        </React.Suspense>
      </>
    );
  }

  if (route.type === 'admin') {
    return (
      <>
        <OfflineBanner language={language} isOffline={isOffline} onRetry={handleRetryNetwork} />
        <React.Suspense fallback={<RouteSuspenseFallback />}>
          <AdminContainer onNavigateHome={() => navigateTo({ type: 'home' })} />
        </React.Suspense>
      </>
    );
  }

  const allowShellAds =
    route.type !== 'not-found' &&
    route.type !== 'auth-page' &&
    route.type !== 'app-landing' &&
    route.type !== 'buy-tokens' &&
    route.type !== 'watchlist' &&
    route.type !== 'portfolio' &&
    route.type !== 'chart-analyst' &&
    route.type !== 'news-preview' &&
    route.type !== 'library-preview' &&
    !(
      route.type === 'community' &&
      (route.communitySection === 'requests' ||
        route.communitySection === 'messages' ||
        String(route.communitySection) === 'settings')
    ) &&
    !(
      route.type === 'al-sagha' &&
      ['sell', 'edit-listing', 'register-shop', 'my-account', 'search', 'subscribe', 'upgrade', 'merchant'].includes(
        route.saghaSection || ''
      )
    ) &&
    route.legalSlug !== 'delete-account';

  const showBottomLinksMesh =
    route.type !== 'home' &&
    route.type !== 'gold' &&
    route.type !== 'silver' &&
    route.type !== 'community' &&
    route.type !== 'not-found' &&
    route.type !== 'auth-page' &&
    route.type !== 'buy-tokens' &&
    route.type !== 'watchlist' &&
    route.type !== 'portfolio' &&
    route.legalSlug !== 'delete-account';

  const showGlobalFooter = route.type !== 'community';

  return (
    <div className="gp-app-shell min-h-[100dvh] w-full max-w-full bg-[#050506] goldprice-page-bg text-[#F5F6F8] transition-colors duration-300 selection:bg-[#C9A24B]/30 selection:text-[#F5F6F8]">

        {/* Fixed Header */}
        <Header
          language={language}
          onLanguageChange={setUserLanguage}
          theme={theme}
          onThemeToggle={toggleTheme}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenAuth={(mode) => setAuthMode(mode)}
          onOpenMonitoring={() => setIsMonitoringOpen(true)}
          onNavigateTab={handleTabChange}
          isAllSectionsOpen={isAllSectionsOpen}
          onOpenAllSections={() => setIsAllSectionsOpen(true)}
          activeTab={activeTab}
        />

        <OfflineBanner language={language} isOffline={isOffline} onRetry={handleRetryNetwork} />
        <ReconnectingBanner />

        {runtimeConfig?.maintenanceMode?.enabled && !isAdminUser && (
          <div
            role="status"
            className="bg-[#111115] border-y border-[#C9A24B]/45 text-[#F5F6F8] py-2.5 px-4 text-center text-xs font-bold flex items-center justify-center gap-2"
          >
            <AlertTriangle className="w-4 h-4 text-[#D4D7DE] shrink-0" />
            <span>
              {language === 'ar'
                ? runtimeConfig.maintenanceMode.messageAr || 'تخضع المنصة حالياً لأعمال صيانة وتطوير مجدولة.'
                : runtimeConfig.maintenanceMode.messageEn ||
                  runtimeConfig.maintenanceMode.messageAr ||
                  'Platform maintenance is currently in progress.'}
            </span>
          </div>
        )}

        {(() => {
          const topBanner = runtimeConfig?.banners?.find(
            (b) => b && b.active && b.placement === 'top' && b.id !== dismissedBannerId
          );
          if (!topBanner) return null;
          const label =
            language === 'ar' ? topBanner.titleAr : topBanner.titleEn || topBanner.titleAr;
          if (!label) return null;
          return (
            <div className="bg-[#0A0A0D] border-b border-[#C9A24B]/30 text-[#D4D7DE] py-2 px-4 text-xs font-semibold flex items-center justify-center gap-3 relative">
              {topBanner.destination ? (
                <button
                  type="button"
                  onClick={() => {
                    const dest = String(topBanner.destination || '').trim();
                    if (/^https?:\/\//i.test(dest)) {
                      nativeMobileService.openExternalSafe(dest);
                    } else if (dest.startsWith('/')) {
                      handleCryptoNavigate(dest);
                    }
                  }}
                  className="hover:text-[#F5F6F8] transition underline-offset-4 hover:underline cursor-pointer"
                >
                  {label}
                </button>
              ) : (
                <span>{label}</span>
              )}
              <button
                type="button"
                aria-label={language === 'ar' ? 'إغلاق الإشعار' : 'Dismiss notice'}
                onClick={() => setDismissedBannerId(topBanner.id)}
                className="p-1 rounded-lg text-[#8A8F99] hover:text-[#F5F6F8] hover:bg-white/5 transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })()}

        {/* Verified Payment Return Status Banner */}
        {paymentReturnNotice && (
          <div className="px-3 sm:px-6 lg:px-8 pt-3">
            <div className="max-w-7xl mx-auto">
              <div
                role="status"
                dir={language === 'ar' ? 'rtl' : 'ltr'}
                className={`rounded-2xl px-4 py-3 border flex items-center justify-between gap-3 text-xs sm:text-sm font-bold ${
                  paymentReturnNotice.kind === 'success'
                    ? 'bg-[#111115] border-emerald-500/45 text-[#F5F6F8]'
                    : paymentReturnNotice.kind === 'pending'
                    ? 'bg-[#111115] border-[#C9A24B]/50 text-[#F5F6F8]'
                    : 'bg-[#111115] border-rose-500/45 text-[#F5F6F8]'
                }`}
              >
                <span>{paymentReturnNotice.text}</span>
                <button
                  type="button"
                  onClick={() => setPaymentReturnNotice(null)}
                  aria-label="Close"
                  className="p-1 rounded-lg hover:bg-white/10 text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Non-Dismissible Central Mandatory Update Lock Screen (replaces legacy dismissible banner) */}
        <MandatoryUpdateModal
          state={
            mandatoryGateState.locked
              ? mandatoryGateState
              : otaBanner?.kind === 'native_required'
              ? {
                  ...mandatoryGateState,
                  locked: true,
                  playStoreUrl: otaBanner.playStoreUrl || mandatoryGateState.playStoreUrl,
                }
              : mandatoryGateState
          }
          language={language}
          onUpdateNow={() => {
            void versionGateService.triggerUpdateAction();
          }}
          onRecheck={() => {
            void versionGateService.checkPolicyNow();
          }}
        />

        {/* Main Page Content (unmounted/blocked when mandatory update lock is active) */}
        {!(mandatoryGateState.locked || otaBanner?.kind === 'native_required') && (
        <main
          className={`w-full min-w-0 px-3 sm:px-6 lg:px-8 pt-5 sm:pt-7 ${
            showGlobalFooter
              ? 'pb-8 lg:pb-12'
              : 'pb-[var(--gp-bottom-nav-clearance,106px)] lg:pb-10'
          }`}
        >
          <div className="max-w-7xl w-full min-w-0 mx-auto">
          {/* Unified Top-of-Content Banner Ad across eligible pages (normal flow, zero title overlap) */}
          <TopContentBannerAd
            routeType={route.type}
            routeKey={`${route.type}:${route.slug || route.assetId || route.newsSlug || route.articleSlug || route.saghaSection || 'root'}`}
            legalSlug={route.legalSlug}
            saghaSection={route.saghaSection}
            language={language}
            isNativeAppHomeDashboard={route.type === 'home' && isAndroidAppHomeMode}
          />
          <React.Suspense fallback={<RouteSuspenseFallback />}>
          {route.type === 'prices' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مركز الأسواق والأسعار' : 'Unable to display Markets & Prices Hub'}>
              {route.subSection === 'crypto' ? (
                <CryptoLandingPage
                  onSelectAsset={(id) => navigateTo({ type: 'market-asset', assetId: id })}
                  onNavigateTab={handleTabChange}
                />
              ) : route.subSection === 'stocks' ? (
                <StocksLandingPage
                  onSelectAsset={(id) => navigateTo({ type: 'market-asset', assetId: id })}
                  onNavigateTab={handleTabChange}
                />
              ) : (
                <GlobalPricesHub
                  onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                  onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
                  onNavigateTab={handleTabChange}
                />
              )}
            </ErrorBoundary>
          )}

          {route.type === 'crypto-hub' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض سوق العملات الرقمية' : 'Unable to display Cryptocurrency Markets'}>
              <CryptocurrenciesHubPage onNavigate={handleCryptoNavigate} />
            </ErrorBoundary>
          )}

          {route.type === 'crypto-coin' && route.slug && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة العملة الرقمية' : 'Unable to display Cryptocurrency Details'}>
              <CryptoCoinDetailPage slug={route.slug} onNavigate={handleCryptoNavigate} />
            </ErrorBoundary>
          )}

          {route.type === 'market-asset' && route.assetId && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة الأصل المالي' : 'Unable to display Market Asset Details'}>
              <MarketAssetRouteView
                assetId={route.assetId}
                language={language}
                onBackToPrices={() => navigateTo({ type: 'prices' })}
                onSelectAsset={(id) => navigateTo({ type: 'market-asset', assetId: id })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'technical' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة التحليل الفني المباشر' : 'Unable to display Live Technical Analysis'}>
              <TechnicalAnalysisLandingPage
                onNavigateToTab={handleTabChange}
                onOpenAuth={(mode) => setAuthMode(mode)}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
              />
            </ErrorBoundary>
          )}

          {route.type === 'tools' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة الأدوات والحاسبات' : 'Unable to display Calculators & Tools'}>
              <GoldPulseToolsPage
                initialToolSlug={route.slug}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'affiliate' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة التسويق بالعمولة' : 'Unable to display Affiliate Program'}>
              <AffiliateProgramPage
                onOpenAuth={(mode) => setAuthMode(mode)}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'chart-analyst' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض خدمة تحليل الشارت بالذكاء الاصطناعي' : 'Unable to display AI Chart Analyst'}>
              <div className="space-y-8 w-full max-w-full min-w-0">
                <ChartAnalystWorkspace
                  onOpenBuyCoins={() => navigateTo({ type: 'buy-tokens' })}
                  onOpenAuth={(mode) => setAuthMode(mode)}
                  initialFile={pendingChartFile}
                  onInitialFileConsumed={() => setPendingChartFile(null)}
                />
                <ChartAnalystLanding
                  onStartAnalysis={() => {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onOpenBuyCoins={() => navigateTo({ type: 'buy-tokens' })}
                />
              </div>
            </ErrorBoundary>
          )}

          {route.type === 'buy-tokens' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة شراء توكنز التحليل بالذكاء الاصطناعي' : 'Unable to display Buy Tokens Page'}>
              <BuyTokensTab
                user={authService.getCurrentUser()}
                onNavigateTab={handleTabChange}
                onSubscribePlan={handleSubscribePlan}
                onOpenAuth={(mode) => setAuthMode(mode)}
              />
            </ErrorBoundary>
          )}

          {route.type === 'bullion' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مركز السبائك والمسكوكات' : 'Unable to display Gold Bullion Center'}>
              <GoldBullionCenter
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateCompare={() => navigateTo({ type: 'compare-gold' })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'compare-gold' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مقارنة أسعار الذهب بين الدول' : 'Unable to display Global Gold Comparison'}>
              <MultiCountryGoldComparison
                isHubMode={Boolean(route.isHubMode)}
                initialKarat={route.karatSlug}
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateBullion={() => navigateTo({ type: 'bullion' })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
              />
            </ErrorBoundary>
          )}

          {route.type === 'fx-gold-pair' && route.assetId && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة زوج العملة والذهب' : 'Unable to display Currency Gold Pair'}>
              <CurrencyGoldPairPage
                pairSlug={route.assetId}
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
                onNavigateToHistory={(slug) => navigateTo({ type: 'gold-history', slug })}
                onNavigatePair={(pairSlug) => navigateTo({ type: 'fx-gold-pair', assetId: pairSlug })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'gold-history' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض الأرشيف التاريخي لأسعار الذهب' : 'Unable to display Historical Gold Archive'}>
              <GoldHistoricalArchivePage
                countrySlug={route.slug}
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
                onNavigateToHistory={(slug) => navigateTo({ type: 'gold-history', slug })}
                onNavigatePair={(pairSlug) => navigateTo({ type: 'fx-gold-pair', assetId: pairSlug })}
              />
            </ErrorBoundary>
          )}

          {route.type === 'watchlist' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض قائمة المتابعة الشخصية' : 'Unable to display Personal Watchlist'}>
              <PersonalWatchlistView
                onOpenAssetDetails={(symbol) => setSelectedAssetSymbol(symbol)}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'portfolio' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض محفظة الذهب الافتراضية' : 'Unable to display Virtual Gold Portfolio'}>
              <VirtualGoldPortfolio
                onNavigateTab={handleTabChange}
                onOpenAuth={(mode) => setAuthMode(mode)}
              />
            </ErrorBoundary>
          )}

          {route.type === 'calendar' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض التقويم الاقتصادي للذهب' : 'Unable to display Economic Calendar'}>
              <GoldMarketCalendarPage onNavigateTab={handleTabChange} />
            </ErrorBoundary>
          )}

          {route.type === 'gold' && route.slug && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض أسعار الذهب لهذه الدولة' : 'Unable to display Country Gold Prices'}>
              <CountryGoldPrices
                countrySlug={route.slug}
                initialKarat={route.karatSlug}
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {route.type === 'silver' && route.slug && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض أسعار الفضة لهذه الدولة' : 'Unable to display Country Silver Prices'}>
              <CountrySilverPrices
                countrySlug={route.slug}
                isGlobalHub={Boolean(route.isGlobalHub)}
                onBackToHub={() => navigateTo({ type: 'prices' })}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {(route.type === 'news' || route.type === 'news-preview') && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض المقال الإخباري' : 'Unable to display News Article'}>
              {(() => {
                const isNewsHubRoute =
                  route.type !== 'news-preview' &&
                  (!route.newsSlug || Boolean(getSubcategoryBySlug(route.newsSlug)));
                if (isNewsHubRoute) {
                  return (
                    <PublicNewsHub
                      currentCategorySlug={route.newsSlug}
                      onNavigateToCategory={(catSlug) => {
                        if (catSlug) navigateTo({ type: 'news', newsSlug: catSlug });
                        else navigateTo({ type: 'news' });
                      }}
                      onNavigateToArticle={(s) => navigateTo({ type: 'news', newsSlug: s })}
                      onNavigateTab={handleTabChange}
                    />
                  );
                }

                return (
                  <PublicNewsDetailPage
                    slug={route.newsSlug || ''}
                    isPreviewMode={route.type === 'news-preview'}
                    onBack={() => navigateTo({ type: 'news' })}
                    onNavigateToNews={(s) => navigateTo({ type: 'news', newsSlug: s })}
                    onNavigateTab={handleTabChange}
                  />
                );
              })()}
            </ErrorBoundary>
          )}

          {(route.type === 'library' ||
            route.type === 'library-category' ||
            route.type === 'library-article' ||
            route.type === 'library-preview') && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض الموسوعة المالية' : 'Unable to display Financial Encyclopedia'}>
              <EncyclopediaHubAndArticle
                mode={
                  route.type === 'library-preview'
                    ? 'preview'
                    : route.type === 'library-article'
                    ? 'article'
                    : route.type === 'library-category'
                    ? 'category'
                    : 'hub'
                }
                categorySlug={route.libraryCatSlug}
                subCategorySlug={route.librarySubSlug}
                articleSlug={route.libraryArtSlug}
                onNavigatePath={(targetPath) => {
                  const clean = stripLocalePrefix((targetPath || '/').split('#')[0].split('?')[0]).toLowerCase() || '/';
                  navigateTo(parsePathToRoute(clean));
                }}
              />
            </ErrorBoundary>
          )}

          {route.type === 'legal' && route.legalSlug && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض الصفحة القانونية' : 'Unable to display Legal Page'}>
              <LegalPageView
                slug={route.legalSlug}
                onNavigateTab={handleTabChange}
                onOpenAuth={(mode) => setAuthMode(mode)}
              />
            </ErrorBoundary>
          )}

          {route.type === 'download-center' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مركز التحميل' : 'Unable to display Download Center'}>
              <DownloadCenterHub onNavigateTab={handleTabChange} />
            </ErrorBoundary>
          )}

          {route.type === 'app-landing' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة تحميل التطبيق' : 'Unable to display App Landing Page'}>
              <AppMarketingLandingPage
                onNavigatePath={handleCryptoNavigate}
                onNavigateTab={handleTabChange}
              />
            </ErrorBoundary>
          )}

          {(route.type === 'forex' || route.type === 'forex-pair') && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض أسعار الفوركس' : 'Unable to display Forex Rates'}>
              <ForexHubAndPairPage
                pairSlug={route.type === 'forex-pair' ? route.slug : undefined}
                onNavigatePath={handleCryptoNavigate}
              />
            </ErrorBoundary>
          )}

          {route.type === 'gold-index' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مؤشر الذهب' : 'Unable to display Gold Index'}>
              <GoldIndexPage onNavigatePath={handleCryptoNavigate} />
            </ErrorBoundary>
          )}

          {route.type === 'articles' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مكتبة المقالات' : 'Unable to display Knowledge Hub'}>
              <KnowledgeHubView
                articleSlug={route.articleSlug}
                onNavigatePath={handleCryptoNavigate}
              />
            </ErrorBoundary>
          )}

          {route.type === 'community' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض مجتمع نبض الذهب مباشر' : 'Unable to display GoldPulse Live Community'}>
              <React.Suspense
                fallback={
                  <div className="max-w-2xl mx-auto rounded-2xl border border-[#C9A24B]/25 bg-[#0F1117] p-10 text-center text-sm font-bold text-[#B0B5BF]">
                    {language === 'ar' ? 'جارٍ تحميل مجتمع نبض الذهب مباشر...' : 'Loading GoldPulse Live Community...'}
                  </div>
                }
              >
                <CommunityHubPage
                  section={route.communitySection || 'feed'}
                  slug={route.communitySlug}
                  initialTag={route.communityTag}
                  language={language === 'en' ? 'en' : 'ar'}
                  onOpenAuth={(mode) => setAuthMode(mode)}
                  onNavigatePath={(p) => navigateTo(parsePathToRoute(p))}
                />
              </React.Suspense>
            </ErrorBoundary>
          )}

          {route.type === 'al-sagha' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض سوق الصاغة' : 'Unable to display Al-Sagha Marketplace'}>
              <React.Suspense
                fallback={
                  <div className="rounded-2xl bg-[#FAF8F4] border border-[#E8E2D5] p-10 text-center text-sm font-bold text-[#4B5563]">
                    {language === 'ar' ? 'جارٍ تحميل منصة الصاغة...' : 'Loading Al-Sagha Marketplace...'}
                  </div>
                }
              >
                <AlSaghaApp
                  section={route.saghaSection || 'home'}
                  slug={route.saghaSlug}
                  subSlug={route.saghaSubSlug}
                  queryString={route.saghaQuery}
                  onOpenAuth={(mode) => setAuthMode(mode)}
                  onOpenCheckout={handleOpenSaghaCheckout}
                  onNavigatePath={(p) => navigateTo(parsePathToRoute(p))}
                />
              </React.Suspense>
            </ErrorBoundary>
          )}

          {route.type === 'auth-page' && (
            <div className="max-w-lg mx-auto my-10 rounded-3xl border border-[#C9A24B]/35 bg-[#0A0A0D] p-8 text-center space-y-4">
              <h1 className="text-2xl font-black text-[#F5F6F8]">
                {language === 'ar'
                  ? route.subSection === 'register'
                    ? 'إنشاء حساب في GoldPulse Live'
                    : route.subSection === 'forgot'
                      ? 'استعادة كلمة المرور'
                      : 'تسجيل الدخول إلى GoldPulse Live'
                  : route.subSection === 'register'
                    ? 'Create GoldPulse Live Account'
                    : route.subSection === 'forgot'
                      ? 'Reset Password'
                      : 'Sign In to GoldPulse Live'}
              </h1>
              <p className="text-xs text-[#B0B5BF]">
                {language === 'ar'
                  ? 'بوابة الدخول الآمن لإدارة اشتراكك ومحفظتك وتنبيهات أسعار الذهب.'
                  : 'Secure portal to manage your memberships, gold watchlist, and market alerts.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    setAuthMode(
                      route.subSection === 'register'
                        ? 'register'
                        : route.subSection === 'forgot'
                          ? 'forgot'
                          : 'login'
                    )
                  }
                  className="px-6 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer"
                >
                  {language === 'ar' ? 'فتح نافذة الدخول' : 'Open Sign-In Form'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo({ type: 'home' })}
                  className="px-6 py-3 rounded-2xl bg-[#111115] border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer"
                >
                  {language === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}
                </button>
              </div>
            </div>
          )}

          {route.type === 'gold-topic' && route.goldTopicSlug && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض صفحة أسعار الذهب' : 'Unable to display Gold Price Topic Page'}>
              <ArabicGoldSeoTopicPage
                topicSlug={route.goldTopicSlug}
                onNavigatePath={handleCryptoNavigate}
              />
            </ErrorBoundary>
          )}

          {route.type === 'not-found' && (
            <div className="max-w-2xl mx-auto my-12 rounded-3xl border border-[#C9A24B]/35 bg-[#0A0A0D] p-8 sm:p-10 text-center space-y-5 shadow-2xl">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 text-[#C9A24B]">
                <AlertTriangle className="w-7 h-7" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">
                {language === 'ar' ? '404 — الصفحة غير موجودة' : '404 — Page Not Found'}
              </h1>
              <p className="text-sm text-[#B0B5BF] leading-relaxed">
                {language === 'ar'
                  ? 'عذراً، الرابط الذي طلبته غير متاح أو تم نقله. يمكنك تصفح أسعار الذهب المباشرة أو الحاسبات من الروابط التالية.'
                  : 'Sorry, the requested page does not exist or has been moved. Explore live gold prices and tools using the links below.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <a
                  href={buildLocalizedPath('/', language)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo({ type: 'home' });
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs"
                >
                  {language === 'ar' ? 'الرئيسية — أسعار الذهب' : 'Home — Live Gold Prices'}
                </a>
                <a
                  href={buildLocalizedPath('/gold-prices/egypt', language)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo({ type: 'gold', slug: 'egypt' });
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-[#F5F6F8] font-bold text-xs"
                >
                  {language === 'ar' ? 'سعر الذهب في مصر' : 'Gold Price in Egypt'}
                </a>
                <a
                  href={buildLocalizedPath('/tools', language)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo({ type: 'tools' });
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-[#F5F6F8] font-bold text-xs"
                >
                  {language === 'ar' ? 'أدوات وحاسبات الذهب' : 'Gold Calculators'}
                </a>
                <a
                  href={buildLocalizedPath('/news', language)}
                  onClick={(e) => {
                    e.preventDefault();
                    navigateTo({ type: 'news' });
                  }}
                  className="px-5 py-2.5 rounded-2xl bg-[#111115] border border-white/15 hover:border-[#C9A24B]/50 text-[#F5F6F8] font-bold text-xs"
                >
                  {language === 'ar' ? 'أخبار السوق' : 'Market News'}
                </a>
              </div>
            </div>
          )}

          {route.type === 'home' && (
            <ErrorBoundary fallbackTitle={language === 'ar' ? 'عفواً، تعذر عرض الصفحة الرئيسية لنبض الذهب مباشر' : 'Unable to display GoldPulse Live Home'}>
              <GoldPulseLiveHome
                onNavigateTab={handleTabChange}
                onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
                onNavigatePath={handleCryptoNavigate}
                onOpenAssetDetails={(symbol) => setSelectedAssetSymbol(symbol)}
                onOpenAuth={(mode) => setAuthMode(mode)}
                onStartChartWithFile={(file) => {
                  setPendingChartFile(file);
                  navigateTo({ type: 'chart-analyst' });
                }}
                onNavigateToNewsArticle={(slug) => navigateTo({ type: 'news', newsSlug: slug })}
              />
            </ErrorBoundary>
          )}
          </React.Suspense>
          </div>
        </main>
        )}

        {/* Internal SEO Discovery Hub across secondary public pages */}
        {showBottomLinksMesh && (
          <div className="px-3 sm:px-6 lg:px-8 pb-4">
            <div className="max-w-7xl mx-auto">
              <React.Suspense fallback={null}>
                <SeoInternalLinksMesh onNavigate={handleCryptoNavigate} />
              </React.Suspense>
            </div>
          </div>
        )}

        {/* Before Footer Ad */}
        {allowShellAds && (
          <div className="px-3 sm:px-6 lg:px-8 my-4">
            <div className="max-w-7xl mx-auto">
              <AdSlot placement="before-footer" />
            </div>
          </div>
        )}

        {/* Footer */}
        {showGlobalFooter && (
          <Footer onTabChange={handleTabChange} onOpenSitemap={() => setIsSitemapOpen(true)} />
        )}

        {/* On-Demand Lazy Modals & Drawers */}
        <React.Suspense fallback={null}>
          {isSearchOpen && (
            <SearchModal
              isOpen={isSearchOpen}
              onClose={() => setIsSearchOpen(false)}
              onSelectAsset={(symbol) => setSelectedAssetSymbol(symbol)}
              onSelectArticle={(s) => navigateTo({ type: 'articles', articleSlug: s })}
              onNavigateTab={handleTabChange}
              onNavigateCountry={(slug, isSilver) => navigateTo({ type: isSilver ? 'silver' : 'gold', slug })}
              onNavigateTool={(toolSlug) => navigateTo({ type: 'tools', slug: toolSlug })}
            />
          )}

          {authMode !== 'none' && (
            <AuthModals
              isOpen={true}
              mode={authMode === 'register' ? 'register' : authMode === 'forgot' ? 'forgot' : 'login'}
              onClose={() => setAuthMode('none')}
              onSwitchMode={(newMode) => setAuthMode(newMode)}
              onSuccessLogin={() => {
                if (pendingSubscribeItem) {
                  const targetItem = pendingSubscribeItem;
                  setPendingSubscribeItem(null);
                  setAuthMode('none');
                  setCheckoutItem(targetItem);
                } else {
                  setAuthMode('none');
                  const loggedInUser = authService.getCurrentUser();
                  const goAdmin = authService.isAdminUser(loggedInUser);
                  if (goAdmin) {
                    navigateTo({ type: 'admin' });
                  } else if (route.type !== 'al-sagha') {
                    navigateTo({ type: 'dashboard' });
                  }
                }
              }}
            />
          )}

          {checkoutItem && (
            <CheckoutModal
              isOpen={!!checkoutItem}
              onClose={() => {
                checkoutSuccessCallbackRef.current = null;
                setCheckoutItem(null);
              }}
              item={checkoutItem}
              onPaymentSuccess={() => {
                const cb = checkoutSuccessCallbackRef.current;
                const isSaghaItem = checkoutItem.type === 'sagha_store';
                checkoutSuccessCallbackRef.current = null;
                if (cb) {
                  cb();
                }
                if (!isSaghaItem) {
                  setCheckoutItem(null);
                  navigateTo({ type: 'dashboard', dashboardTab: 'subscription' });
                }
              }}
            />
          )}

          {selectedAssetSymbol && (
            <AssetDetailModal
              symbol={selectedAssetSymbol}
              onClose={() => setSelectedAssetSymbol(null)}
            />
          )}

          {isMonitoringOpen && (
            <SystemMonitoringModal
              isOpen={isMonitoringOpen}
              onClose={() => setIsMonitoringOpen(false)}
            />
          )}

          {isSitemapOpen && (
            <SitemapModal
              isOpen={isSitemapOpen}
              onClose={() => setIsSitemapOpen(false)}
              onNavigateToGold={(slug) => navigateTo({ type: 'gold', slug })}
              onNavigateToSilver={(slug) => navigateTo({ type: 'silver', slug })}
            />
          )}

          {isBuyTokensModalOpen && (
            <BuyTokensModal
              isOpen={isBuyTokensModalOpen}
              onClose={() => setIsBuyTokensModalOpen(false)}
              user={authService.getCurrentUser()}
              onNavigateTab={handleTabChange}
              onOpenAuth={(mode) => setAuthMode(mode)}
              onSubscribePlan={handleSubscribePlan}
            />
          )}

          {isAllSectionsOpen && (
            <AllSectionsDrawer
              isOpen={isAllSectionsOpen}
              onClose={() => setIsAllSectionsOpen(false)}
              language={language}
              activeTab={activeTab}
              onNavigateTab={handleTabChange}
              onOpenAuth={(mode) => setAuthMode(mode)}
              onOpenSearch={() => setIsSearchOpen(true)}
              onLogout={() => {
                authService.logout();
                navigateTo({ type: 'home' });
              }}
            />
          )}
        </React.Suspense>

        {/* Foreground Breaking Push Notification Tappable Toast Banner */}
        {foregroundPushBanner && (
          <div
            role="status"
            aria-live="polite"
            className="fixed top-3 inset-x-3 sm:left-auto sm:right-4 sm:w-[390px] z-[95] rounded-2xl border border-[#DFBE6F]/45 bg-[#0A0A0D]/95 backdrop-blur-md shadow-2xl shadow-black/70 p-3.5 flex items-start gap-3"
          >
            <button
              type="button"
              onClick={() => {
                const dest = sanitizeNotificationDestination(foregroundPushBanner.link);
                if (foregroundPushBanner.campaignId) {
                  capturePendingPushArticleAttribution(foregroundPushBanner.campaignId, dest);
                }
                setForegroundPushBanner(null);
                if (typeof window !== 'undefined') {
                  window.history.replaceState(null, '', dest);
                }
                navigateTo(parsePathToRoute(dest));
              }}
              className="flex-1 text-start min-w-0 flex items-start gap-2.5"
            >
              <img
                src="/assets/goldprice/goldprice-gp-icon-sm.webp"
                alt="GoldPulse Live"
                className="w-9 h-9 rounded-xl border border-[#DFBE6F]/40 object-cover shrink-0 mt-0.5"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#DFBE6F] animate-pulse" />
                  <span className="text-[10px] font-bold text-[#DFBE6F]">
                    {language === 'en' ? 'GoldPulse Live Alert' : 'إشعار GoldPulse Live عاجل'}
                  </span>
                </div>
                <div className="text-xs sm:text-sm font-black text-[#F5F6F8] leading-snug break-words">
                  {foregroundPushBanner.title}
                </div>
                {foregroundPushBanner.body && (
                  <div className="text-[11px] text-[#C8CDD6] mt-0.5 line-clamp-2">
                    {foregroundPushBanner.body}
                  </div>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={() => setForegroundPushBanner(null)}
              aria-label={language === 'en' ? 'Dismiss' : 'إغلاق'}
              className="text-[#8A8F99] hover:text-white p-1 rounded-lg shrink-0 text-xs font-bold"
            >
              ✕
            </button>
          </div>
        )}

        {/* Web Push Notification Initial Permission Prompt, Consent Mode v2 CMP Banner & Web Interstitial */}
        <React.Suspense fallback={null}>
          <PushNotificationPrompt />
          <ConsentBanner />
          <WebNavigationInterstitialModal language={language} />
        </React.Suspense>

        {/* Independent Fixed Bottom Ad Bar — mounted ONCE directly above Bottom Navigation across all eligible pages */}
        <ErrorBoundary silentOnError>
          <StickyBottomAdBar
            routeType={route.type}
            routeKey={`${route.type}:${route.slug || route.assetId || route.newsSlug || route.articleSlug || route.saghaSection || route.communitySection || 'root'}`}
            legalSlug={route.legalSlug}
            saghaSection={route.saghaSection}
            communitySection={route.communitySection}
            hasActiveOverlayOrModal={Boolean(
              isAllSectionsOpen ||
                isSearchOpen ||
                isMonitoringOpen ||
                isSitemapOpen ||
                isBuyTokensModalOpen ||
                authMode !== 'none' ||
                selectedAssetSymbol ||
                checkoutItem ||
                otaBanner ||
                mandatoryGateState.locked
            )}
          />
        </ErrorBoundary>

        {/* Persistent GoldPulse Live AI Expert Launcher & Panel (Web + Android + iOS) */}
        {aiAssistantEnabled && (
          <ErrorBoundary fallbackTitle="">
            <React.Suspense fallback={null}>
              <GoldPriceAiLauncher
                language={language}
                onOpenAuth={(mode) => setAuthMode(mode)}
                currentRoute={typeof window !== 'undefined' ? stripBasePath(window.location.pathname) : '/'}
                hidden={Boolean(
                  activeTab === 'admin' ||
                    isAllSectionsOpen ||
                    isSearchOpen ||
                    authMode !== 'none' ||
                    checkoutItem ||
                    mandatoryGateState.locked ||
                    otaBanner?.kind === 'native_required'
                )}
              />
            </React.Suspense>
          </ErrorBoundary>
        )}

        {/* Mobile & Tablet Fixed Bottom Navigation */}
        {!(mandatoryGateState.locked || otaBanner?.kind === 'native_required') && (
          <MobileBottomNav
            activeTab={activeTab}
            onTabChange={handleTabChange}
            onOpenAuth={(mode) => setAuthMode(mode)}
            language={language}
            onLanguageChange={setUserLanguage}
            theme={theme}
            onThemeToggle={toggleTheme}
          />
        )}

      </div>
  );
}

export default function App() {
  const rootFallbackTitle =
    typeof document !== 'undefined' && document.documentElement?.lang === 'ar'
      ? 'عفواً، تعذر تحميل منصة نبض الذهب مباشر حالياً'
      : 'Sorry, unable to load GoldPulse Live right now';
  return (
    <ErrorBoundary fallbackTitle={rootFallbackTitle}>
      <AppConfigProvider>
        <MarketDataProvider>
          <AppInner />
        </MarketDataProvider>
      </AppConfigProvider>
    </ErrorBoundary>
  );
}
