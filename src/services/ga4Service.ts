// Google Analytics 4 (GA4) & Google Tag Manager (GTM) Unified Service
// Linked with Firebase project goldprice-55a8f (Web Stream + Native Android Firebase Analytics Bridge)
// Enforces strict GTM vs direct gtag.js mutual exclusion (ZERO duplicate events) and ZERO PII leakage.
import {
  getResolvedGa4ClientConfig,
  isRealGa4MeasurementId,
} from './firebaseConfigHelper';
import { consentManagerService } from './consentManagerService';
import {
  platformAnalyticsService,
  sanitizeAnalyticsParams,
} from './platformAnalyticsService';

declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
    GA_MEASUREMENT_ID?: string;
    GTM_CONTAINER_ID?: string;
    __GP_RUNTIME_ANALYTICS__?: {
      ga4MeasurementId?: string;
      gtmContainerId?: string;
      gtmEnabled?: boolean;
    };
  }
}

const STORAGE_KEY = 'goldpulse_ga4_config';
const GTM_STORAGE_KEY = 'goldpulse_google_services_config_v1';

export interface GA4Config {
  measurementId: string;
  gtmContainerId?: string;
  isEnabled: boolean;
  eventsCount: number;
  lastEventTime?: string;
}

export interface Ga4RouteDimensions {
  language: string;
  page_type: string;
  country: string;
  currency: string;
  metal: string;
}

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  egypt: 'EGP',
  'saudi-arabia': 'SAR',
  uae: 'AED',
  usa: 'USD',
  jordan: 'JOD',
  kuwait: 'KWD',
  qatar: 'QAR',
  bahrain: 'BHD',
  oman: 'OMR',
  iraq: 'IQD',
  lebanon: 'LBP',
  morocco: 'MAD',
  algeria: 'DZD',
  tunisia: 'TND',
  libya: 'LYD',
  palestine: 'ILS',
  yemen: 'YER',
  sudan: 'SDG',
  syria: 'SYP',
  mauritania: 'MRU',
  uk: 'GBP',
};

export function isValidGtmContainerId(id?: string | null): boolean {
  if (!id) return false;
  const trimmed = String(id).trim();
  return /^GTM-[A-Z0-9]{4,12}$/i.test(trimmed) && !/XXXX|PLACEHOLDER|EXAMPLE|00000/i.test(trimmed);
}

export function deriveRouteDimensions(rawPath: string): Ga4RouteDimensions {
  const cleanUrl = (rawPath || '/').split('?')[0].split('#')[0];
  const localeMatch = cleanUrl.match(/^\/(en|fr|de|es|pt|it|tr|ru|zh|ja|ko|hi|id)(\/.*)?$/i);
  const language = localeMatch ? localeMatch[1].toLowerCase() : 'ar';
  const inner = (localeMatch ? localeMatch[2] || '/' : cleanUrl).toLowerCase().replace(/\/+$/, '') || '/';

  if (inner === '/') {
    return { language, page_type: 'home', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner === '/app') {
    return { language, page_type: 'app_landing', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner === '/portfolio') {
    return { language, page_type: 'wallet', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner === '/gold-index') {
    return { language, page_type: 'gold_index', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner === '/forex' || inner.startsWith('/forex/')) {
    return { language, page_type: inner === '/forex' ? 'forex_hub' : 'forex_pair', country: 'global', currency: 'USD', metal: 'forex' };
  }
  if (inner === '/articles' || inner.startsWith('/articles/')) {
    return { language, page_type: inner === '/articles' ? 'articles_hub' : 'knowledge_article', country: 'global', currency: 'USD', metal: 'multi' };
  }
  if (inner === '/gold-prices' || inner === '/gold-prices/compare') {
    return { language, page_type: inner === '/gold-prices' ? 'gold_hub' : 'gold_compare', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner === '/gold-prices/history') {
    return { language, page_type: 'gold_history', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (/^\/gold-prices\/(24k|22k|21k|18k|14k)$/i.test(inner)) {
    return { language, page_type: 'gold_karat_hub', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner.startsWith('/gold-prices/') && inner.endsWith('/history')) {
    const slug = inner.replace('/gold-prices/', '').replace(/\/history$/, '');
    return { language, page_type: 'gold_history_country', country: slug, currency: COUNTRY_TO_CURRENCY[slug] || 'LOCAL', metal: 'gold' };
  }
  if (/^\/gold-prices\/[^/]+\/(24k|22k|21k|18k|14k)$/i.test(inner)) {
    const parts = inner.replace('/gold-prices/', '').split('/');
    const slug = parts[0] || 'global';
    return { language, page_type: 'gold_country_karat', country: slug, currency: COUNTRY_TO_CURRENCY[slug] || 'LOCAL', metal: 'gold' };
  }
  if (inner.startsWith('/gold-prices/')) {
    const slug = inner.replace('/gold-prices/', '');
    return { language, page_type: 'gold_country', country: slug, currency: COUNTRY_TO_CURRENCY[slug] || 'LOCAL', metal: 'gold' };
  }
  if (inner === '/silver-prices') {
    return { language, page_type: 'silver_hub', country: 'global', currency: 'USD', metal: 'silver' };
  }
  if (inner.startsWith('/silver-prices/')) {
    const slug = inner.replace('/silver-prices/', '');
    return { language, page_type: 'silver_country', country: slug, currency: COUNTRY_TO_CURRENCY[slug] || 'LOCAL', metal: 'silver' };
  }
  if (inner === '/prices/usd-egp' || inner === '/prices/usd-sar' || inner === '/prices/usd-aed') {
    const pair = inner.replace('/prices/', '');
    const map: Record<string, { c: string; cur: string }> = {
      'usd-egp': { c: 'egypt', cur: 'EGP' },
      'usd-sar': { c: 'saudi-arabia', cur: 'SAR' },
      'usd-aed': { c: 'uae', cur: 'AED' },
    };
    return { language, page_type: 'fx_gold_pair', country: map[pair].c, currency: map[pair].cur, metal: 'gold' };
  }
  if (inner.startsWith('/news')) {
    return { language, page_type: inner === '/news' ? 'news_hub' : 'news_article', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner.startsWith('/academy')) {
    return { language, page_type: inner === '/academy' ? 'academy_hub' : 'academy_guide', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner.startsWith('/tools')) {
    return { language, page_type: 'calculator', country: 'global', currency: 'USD', metal: 'gold' };
  }
  if (inner.startsWith('/bullion')) {
    return { language, page_type: 'bullion', country: 'global', currency: 'USD', metal: 'gold' };
  }
  return { language, page_type: 'market_page', country: 'global', currency: 'USD', metal: 'multi' };
}

class GA4Service {
  private resolvedEnv = getResolvedGa4ClientConfig();
  private envGtmId = String(
    (typeof import.meta !== 'undefined' && (import.meta as any).env?.VITE_GTM_CONTAINER_ID) || ''
  ).trim();

  private config: GA4Config = {
    measurementId: this.resolvedEnv.measurementId || '',
    gtmContainerId: isValidGtmContainerId(this.envGtmId) ? this.envGtmId : '',
    isEnabled: true,
    eventsCount: 0,
  };

  private isScriptLoaded = false;
  private isGtmLoaded = false;
  private initialPageViewSent = false;
  private lastTrackedPath = '';
  private lastTrackedAtMs = 0;

  constructor() {
    this.loadSavedConfig();
    if (typeof window !== 'undefined') {
      consentManagerService.subscribe(() => {
        platformAnalyticsService.syncNativeConsent();
      });
    }
    this.initGA4();
  }

  private isDebugModeActive(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      const qs = window.location.search || '';
      if (/[?&](ga_debug|gtm_debug|debug_mode)=1\b/i.test(qs)) {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem('gp_ga4_debug_session', '1');
        }
        return true;
      }
      if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem('gp_ga4_debug_session') === '1') {
        return true;
      }
      if (typeof localStorage !== 'undefined' && localStorage.getItem('gp_ga4_debug') === '1') {
        return true;
      }
    } catch {
      // ignore storage errors
    }
    return false;
  }

  private isRealMeasurementId(id?: string): boolean {
    return isRealGa4MeasurementId(id);
  }

  private isGtmExclusiveMode(): boolean {
    return Boolean(this.config.isEnabled && isValidGtmContainerId(this.config.gtmContainerId));
  }

  private loadSavedConfig() {
    // 1. Authoritative SSR-injected public analytics config (available synchronously before first script injection)
    if (typeof window !== 'undefined' && window.__GP_RUNTIME_ANALYTICS__) {
      const rt = window.__GP_RUNTIME_ANALYTICS__;
      if (rt.ga4MeasurementId && isRealGa4MeasurementId(rt.ga4MeasurementId)) {
        this.config.measurementId = String(rt.ga4MeasurementId).trim();
      }
      if (rt.gtmEnabled === true && isValidGtmContainerId(rt.gtmContainerId)) {
        this.config.gtmContainerId = String(rt.gtmContainerId).trim();
      } else if (rt.gtmEnabled === false) {
        this.config.gtmContainerId = '';
      }
    }

    if (typeof localStorage === 'undefined') return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed?.isEnabled === 'boolean') {
          this.config.isEnabled = parsed.isEnabled;
        }
        if (parsed?.measurementId && isRealGa4MeasurementId(parsed.measurementId) && !this.config.measurementId) {
          this.config.measurementId = String(parsed.measurementId).trim();
        }
        const serverExplicitlyDisabledGtm =
          typeof window !== 'undefined' && window.__GP_RUNTIME_ANALYTICS__?.gtmEnabled === false;
        if (
          !serverExplicitlyDisabledGtm &&
          parsed?.gtmContainerId &&
          isValidGtmContainerId(parsed.gtmContainerId) &&
          !this.config.gtmContainerId
        ) {
          this.config.gtmContainerId = String(parsed.gtmContainerId).trim();
        }
      }
      const gServicesRaw = localStorage.getItem(GTM_STORAGE_KEY);
      const serverExplicitlyDisabledGtm =
        typeof window !== 'undefined' && window.__GP_RUNTIME_ANALYTICS__?.gtmEnabled === false;
      if (!serverExplicitlyDisabledGtm && gServicesRaw && !this.config.gtmContainerId) {
        const gs = JSON.parse(gServicesRaw);
        if (gs?.gtm?.enabled && isValidGtmContainerId(gs?.gtm?.containerId)) {
          this.config.gtmContainerId = String(gs.gtm.containerId).trim();
        }
      }
    } catch (e) {
      console.warn('Failed to parse saved GA4/GTM config:', e);
    }
  }

  public saveConfig(measurementId: string, isEnabled: boolean = true, gtmContainerId?: string) {
    const clean = String(measurementId || '').trim();
    this.config.measurementId = isRealGa4MeasurementId(clean) ? clean : this.resolvedEnv.measurementId || '';
    if (gtmContainerId !== undefined) {
      const cleanGtm = String(gtmContainerId || '').trim();
      this.config.gtmContainerId = isValidGtmContainerId(cleanGtm)
        ? cleanGtm
        : isValidGtmContainerId(this.envGtmId)
        ? this.envGtmId
        : '';
    }
    this.config.isEnabled = isEnabled;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
      }
    } catch (e) {
      console.error('Failed to save GA4 config:', e);
    }
    if (isEnabled) {
      this.initGA4();
    }
  }

  public configureGtmContainer(containerId: string, enabled: boolean) {
    const cleanGtm = String(containerId || '').trim();
    const nextGtmId = enabled && isValidGtmContainerId(cleanGtm) ? cleanGtm : '';
    const changed = this.config.gtmContainerId !== nextGtmId;
    this.config.gtmContainerId = nextGtmId;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.config));
      }
    } catch {
      // ignore storage quota errors
    }
    // Enforce strict mutual exclusion within a single page session:
    // Never inject gtm.js if direct gtag.js was already loaded on this document (takes effect cleanly on next page load).
    if (this.config.isEnabled && changed && !this.isScriptLoaded) {
      this.initGA4();
    }
  }

  public getConfig(): GA4Config {
    return { ...this.config };
  }

  public getStatus(): 'Connected' | 'Awaiting ID' {
    if (platformAnalyticsService.isAndroidNative()) return 'Connected';
    if (this.isGtmExclusiveMode() || this.isRealMeasurementId(this.config.measurementId)) {
      return 'Connected';
    }
    return 'Awaiting ID';
  }

  public getDiagnostics() {
    const id = this.isRealMeasurementId(this.config.measurementId) ? this.config.measurementId : null;
    const gtmId = isValidGtmContainerId(this.config.gtmContainerId) ? this.config.gtmContainerId || null : null;
    return {
      status: this.getStatus(),
      measurementId: id,
      gtmContainerId: gtmId,
      dispatchMode: platformAnalyticsService.isAndroidNative()
        ? 'android_firebase_native_sdk'
        : gtmId
        ? 'gtm_exclusive_dataLayer'
        : id
        ? 'direct_gtag_single_stream'
        : 'first_party_only',
      source: this.resolvedEnv.source !== 'none' ? this.resolvedEnv.source : id ? 'admin_override' : 'none',
      firebaseProjectId: this.resolvedEnv.projectId,
    };
  }

  public initGA4() {
    if (typeof window === 'undefined') return;
    if (!this.config.isEnabled) return;

    // Ensure Consent Mode v2 default/update is initialized first
    consentManagerService.getState();
    platformAnalyticsService.syncNativeConsent();

    // Native Android App: route exclusively through Firebase Analytics Android SDK (never inject web gtag/gtm scripts in WebView)
    if (platformAnalyticsService.isAndroidNative()) {
      this.fireInitialPageViewIfNeeded();
      return;
    }

    window.dataLayer = window.dataLayer || [];

    // Mutual Exclusion Mode A: GTM Container Active -> load gtm.js ONLY (suppress direct gtag('config') & Firebase Web Analytics)
    if (this.isGtmExclusiveMode() && this.config.gtmContainerId) {
      const containerId = this.config.gtmContainerId;
      window.GTM_CONTAINER_ID = containerId;
      if (!(window as any).__GP_GTM_JS_INITIALIZED__) {
        (window as any).__GP_GTM_JS_INITIALIZED__ = true;
        window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      }
      const existingGtm =
        typeof document !== 'undefined'
          ? document.querySelector('script[src*="googletagmanager.com/gtm.js"]')
          : null;
      if (!this.isGtmLoaded && !existingGtm && typeof document !== 'undefined') {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(containerId)}`;
        document.head.appendChild(script);
        this.isGtmLoaded = true;
      }
      this.fireInitialPageViewIfNeeded();
      return;
    }

    // Mutual Exclusion Mode B: Single Direct GA4 Web Stream via gtag.js (NO duplicate initFirebaseAnalyticsSafe() call)
    const { measurementId } = this.config;
    if (this.isRealMeasurementId(measurementId)) {
      const debugActive = this.isDebugModeActive();
      const currentPathname = window.location.pathname || '/';
      const initialPath = `${currentPathname}${window.location.search || ''}`;
      const initialDims = deriveRouteDimensions(initialPath);
      const initialTitle = (typeof document !== 'undefined' ? document.title : 'GoldPulse Live').slice(0, 120);
      const isAdminRoute = currentPathname.toLowerCase().startsWith('/admin');

      window.GA_MEASUREMENT_ID = measurementId;
      if (!window.gtag) {
        window.gtag = function () {
          window.dataLayer.push(arguments);
        };
      }
      if (debugActive) {
        window.gtag('set', 'debug_mode', true);
      }
      if (!(window as any).__GP_GTAG_JS_INITIALIZED__) {
        (window as any).__GP_GTAG_JS_INITIALIZED__ = true;
        window.gtag('js', new Date());
      }
      const existingTag =
        typeof document !== 'undefined'
          ? document.querySelector('script[src*="googletagmanager.com/gtag/js"]')
          : null;
      if (!this.isScriptLoaded && !existingTag && typeof document !== 'undefined' && !isAdminRoute) {
        const script = document.createElement('script');
        script.async = true;
        script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
        document.head.appendChild(script);
        this.isScriptLoaded = true;
      }
      if (
        !isAdminRoute &&
        (!(window as any).__GP_GTAG_CONFIGURED_ID__ || (window as any).__GP_GTAG_CONFIGURED_ID__ !== measurementId)
      ) {
        (window as any).__GP_GTAG_CONFIGURED_ID__ = measurementId;
        window.gtag('config', measurementId, {
          send_page_view: true, // Single authoritative initial page_view (prevents cloud Google Tag + manual event double-fire)
          page_path: initialPath,
          page_title: initialTitle,
          ...initialDims,
          anonymize_ip: true,
          ...(debugActive ? { debug_mode: true } : {}),
        });
      }
    }

    this.fireInitialPageViewIfNeeded();
  }

  private fireInitialPageViewIfNeeded() {
    if (typeof window === 'undefined' || this.initialPageViewSent) return;
    const currentPathname = window.location.pathname || '/';
    if (!currentPathname.toLowerCase().startsWith('/admin')) {
      this.initialPageViewSent = true;
      const initialPath = `${currentPathname}${window.location.search || ''}`;

      // On Web Direct gtag mode, gtag('config') above already dispatches the single initial GA4 page_view;
      // record only first-party server telemetry + dedupe state here so initial load NEVER fires 2x page_view.
      if (
        !platformAnalyticsService.isAndroidNative() &&
        !this.isGtmExclusiveMode() &&
        this.isRealMeasurementId(this.config.measurementId)
      ) {
        if (!platformAnalyticsService.isConsentGranted()) return;
        this.lastTrackedPath = initialPath;
        this.lastTrackedAtMs = Date.now();
        this.config.eventsCount++;
        this.config.lastEventTime = new Date().toISOString();
        const dims = deriveRouteDimensions(initialPath);
        platformAnalyticsService.sendFirstPartyCollect('page_view', initialPath, { ...dims });
        return;
      }

      this.trackPageView(initialPath, typeof document !== 'undefined' ? document.title : undefined);
    }
  }

  public trackPageView(path: string, title?: string) {
    if (!this.config.isEnabled) return;
    const cleanPath = String(path || '/').trim() || '/';
    if (cleanPath.toLowerCase().startsWith('/admin')) return;
    if (!platformAnalyticsService.isConsentGranted()) return;

    const now = Date.now();
    if (cleanPath === this.lastTrackedPath && now - this.lastTrackedAtMs < 600) {
      return;
    }
    this.lastTrackedPath = cleanPath;
    this.lastTrackedAtMs = now;

    this.config.eventsCount++;
    this.config.lastEventTime = new Date().toISOString();

    const dims = deriveRouteDimensions(cleanPath);
    const resolvedTitle = (title || (typeof document !== 'undefined' ? document.title : '') || 'GoldPulse Live').slice(0, 120);

    // 1. Always record privacy-safe first-party platform telemetry (separates web vs android_app)
    platformAnalyticsService.sendFirstPartyCollect('page_view', cleanPath, {
      ...dims,
    });

    // 2. Dispatch to Native Android Firebase SDK OR Web GTM OR Web gtag (strictly one path)
    if (platformAnalyticsService.isAndroidNative()) {
      platformAnalyticsService.logNativeScreen({
        screenName: cleanPath,
        language: dims.language,
        country: dims.country,
        pageType: dims.page_type,
      });
      return;
    }

    if (typeof window === 'undefined') return;

    if (this.isGtmExclusiveMode()) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: 'gp_page_view',
        page_path: cleanPath,
        page_title: resolvedTitle,
        ...dims,
        ...(this.isDebugModeActive() ? { debug_mode: true } : {}),
      });
      return;
    }

    if (window.gtag && this.isRealMeasurementId(this.config.measurementId)) {
      window.gtag('event', 'page_view', {
        page_path: cleanPath,
        page_title: resolvedTitle,
        ...dims,
        ...(this.isDebugModeActive() ? { debug_mode: true } : {}),
      });
    }
  }

  public trackEvent(eventName: string, params?: Record<string, any>) {
    if (!this.config.isEnabled) return;
    if (!platformAnalyticsService.isConsentGranted()) return;

    const currentPath = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
    if (currentPath.toLowerCase().startsWith('/admin')) return;

    const cleanEvent = String(eventName || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_')
      .slice(0, 40);
    if (!cleanEvent) return;

    const safeParams = sanitizeAnalyticsParams(params);
    this.config.eventsCount++;
    this.config.lastEventTime = new Date().toISOString();

    // 1. First-party server analytics store (Web vs Android App)
    platformAnalyticsService.sendFirstPartyCollect(cleanEvent, currentPath, safeParams);

    // 2. Native Android Firebase SDK OR Web GTM OR Web gtag (strictly one path)
    if (platformAnalyticsService.isAndroidNative()) {
      platformAnalyticsService.logNativeEvent(cleanEvent, safeParams);
      return;
    }

    if (typeof window === 'undefined') return;

    if (this.isGtmExclusiveMode()) {
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({
        event: cleanEvent,
        ...safeParams,
        ...(this.isDebugModeActive() ? { debug_mode: true } : {}),
      });
      return;
    }

    if (window.gtag && this.isRealMeasurementId(this.config.measurementId)) {
      window.gtag('event', cleanEvent, {
        ...safeParams,
        ...(this.isDebugModeActive() ? { debug_mode: true } : {}),
      });
    }
  }

  // Domain-specific GoldPulse Live conversion & engagement helpers (Zero PII)
  public trackAuthOutcome(action: 'sign_up' | 'login', method: 'email' | 'google'): void {
    this.trackEvent(action, { method });
  }

  public trackGoldPriceView(countrySlug: string, karat: string = '21K', currency: string = 'LOCAL'): void {
    this.trackEvent('gold_price_view', {
      country: countrySlug || 'global',
      karat: karat || '21K',
      currency: currency || 'LOCAL',
    });
  }

  public trackCalculatorUsed(toolSlug: string, karat?: string): void {
    this.trackEvent('calculator_used', {
      tool: toolSlug || 'gold-making-fee',
      ...(karat ? { karat } : {}),
    });
  }

  public trackWalletAction(action: 'open_metals' | 'open_tokens' | 'add_holding' | 'remove_holding'): void {
    this.trackEvent('wallet_action', { action });
  }

  public trackBeginCheckout(itemId: string, itemType: string, gateway: string): void {
    this.trackEvent('begin_checkout', {
      item_id: itemId,
      item_type: itemType,
      gateway,
    });
  }

  public trackPurchaseOutcome(
    status: 'purchased' | 'canceled' | 'pending' | 'failed',
    gateway: string,
    itemId?: string
  ): void {
    this.trackEvent('purchase_outcome', {
      status,
      gateway,
      ...(itemId ? { item_id: itemId } : {}),
    });
  }

  public trackAdDeliveryTech(params: {
    format: string;
    loaded: boolean;
    adapter?: string;
    metaParticipated?: boolean;
  }): void {
    this.trackEvent('ad_delivery_tech', {
      format: params.format,
      status: params.loaded ? 'loaded' : 'no_fill',
      adapter: (params.adapter || 'none').slice(0, 60),
      meta_rtb: Boolean(params.metaParticipated),
    });
  }

  public trackGooglePlayClick(placement: string, path?: string): void {
    this.trackEvent('google_play_cta_click', {
      placement,
      page_path: path || (typeof window !== 'undefined' ? window.location.pathname : '/app'),
    });
  }

  public trackPwaInstallEvent(
    action: 'prompt_opened' | 'accepted' | 'dismissed' | 'ios_instructions' | 'manual_instructions' | 'already_installed',
    platform: string
  ): void {
    this.trackEvent(`pwa_install_${action}`, {
      platform,
      page_path: typeof window !== 'undefined' ? window.location.pathname : '/app',
    });
  }

  public trackForexEngagement(pairSlug: string, action = 'view_pair'): void {
    this.trackEvent('forex_engagement', { pair_slug: pairSlug, action });
  }

  public trackArticleEngagement(articleSlug: string, category: string, action = 'read'): void {
    this.trackEvent('article_engagement', { article_slug: articleSlug, category, action });
  }

  public trackInternalNavigation(targetPath: string, sourceSurface: string): void {
    this.trackEvent('internal_hub_navigation', { target_path: targetPath, source_surface: sourceSurface });
  }
}

export const ga4Service = new GA4Service();
