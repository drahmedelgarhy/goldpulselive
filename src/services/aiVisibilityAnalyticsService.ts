import { ga4Service } from './ga4Service';

export type AiVisibilityEventType = 'ai_referral' | 'organic_search' | 'google_play_click';

export interface AttributionResult {
  eventType: 'ai_referral' | 'organic_search';
  sourceName: string;
  queryHint?: string;
}

const SESSION_FLAG = 'gp_ai_visibility_attributed_v1';

const AI_ENGINE_RULES: Array<{ test: RegExp; name: string }> = [
  { test: /(^|\.)chatgpt\.com$|chat\.openai\.com|^chatgpt$/i, name: 'ChatGPT' },
  { test: /(^|\.)perplexity\.ai$|^perplexity$/i, name: 'Perplexity' },
  { test: /(^|\.)gemini\.google\.com$|(^|\.)bard\.google\.com$|^gemini$/i, name: 'Google Gemini' },
  { test: /(^|\.)claude\.ai$|^claude$|^anthropic$/i, name: 'Claude' },
  { test: /(^|\.)copilot\.microsoft\.com$|edgeservices\.bing\.com|^copilot$/i, name: 'Microsoft Copilot' },
  { test: /(^|\.)you\.com$/i, name: 'You.com' },
  { test: /(^|\.)phind\.com$/i, name: 'Phind' },
  { test: /(^|\.)poe\.com$/i, name: 'Poe' },
  { test: /(^|\.)meta\.ai$/i, name: 'Meta AI' },
  { test: /(^|\.)grok\.com$|^grok$/i, name: 'Grok' },
];

const ORGANIC_ENGINE_RULES: Array<{ test: RegExp; name: string }> = [
  { test: /(^|\.)google\./i, name: 'Google Search' },
  { test: /(^|\.)bing\.com$/i, name: 'Bing Search' },
  { test: /(^|\.)duckduckgo\.com$/i, name: 'DuckDuckGo' },
  { test: /(^|\.)yahoo\.com$/i, name: 'Yahoo Search' },
  { test: /(^|\.)yandex\./i, name: 'Yandex' },
  { test: /(^|\.)search\.brave\.com$/i, name: 'Brave Search' },
];

export function classifyIncomingAttribution(
  referrerRaw: string,
  searchRaw: string
): AttributionResult | null {
  try {
    const params = new URLSearchParams(searchRaw || '');
    const utmSource = (params.get('utm_source') || params.get('ref') || params.get('source') || '').trim();
    const utmMedium = (params.get('utm_medium') || '').trim();

    let refHost = '';
    if (referrerRaw && referrerRaw.trim()) {
      try {
        refHost = new URL(referrerRaw).hostname.toLowerCase();
      } catch {
        refHost = referrerRaw.toLowerCase();
      }
    }

    for (const candidate of [utmSource, refHost]) {
      if (!candidate) continue;
      for (const rule of AI_ENGINE_RULES) {
        if (rule.test.test(candidate)) {
          return {
            eventType: 'ai_referral',
            sourceName: rule.name,
            queryHint: utmSource || utmMedium || refHost,
          };
        }
      }
    }

    for (const candidate of [refHost, utmSource]) {
      if (!candidate) continue;
      for (const rule of ORGANIC_ENGINE_RULES) {
        if (rule.test.test(candidate)) {
          return {
            eventType: 'organic_search',
            sourceName: rule.name,
            queryHint: refHost || utmSource,
          };
        }
      }
    }
  } catch {
    return null;
  }
  return null;
}

function sendTelemetryHit(payload: {
  eventType: AiVisibilityEventType;
  sourceName: string;
  landingPath: string;
  queryHint?: string;
}): void {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return;
  try {
    void fetch('/api/analytics/ai-visibility-hit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Non-blocking telemetry
  }
}

class AiVisibilityAnalyticsService {
  public captureInitialSessionAttribution(explicitPath?: string): void {
    if (typeof window === 'undefined') return;
    const landingPath = (explicitPath || window.location.pathname || '/').split('?')[0] || '/';
    if (
      landingPath.toLowerCase().startsWith('/admin') ||
      landingPath.toLowerCase().startsWith('/login') ||
      landingPath.toLowerCase().startsWith('/checkout')
    ) {
      return;
    }

    try {
      if (window.sessionStorage?.getItem(SESSION_FLAG)) {
        return;
      }
    } catch {
      // ignore storage errors
    }

    const attr = classifyIncomingAttribution(document.referrer || '', window.location.search || '');
    if (!attr) return;

    try {
      window.sessionStorage?.setItem(SESSION_FLAG, `${attr.eventType}:${attr.sourceName}`);
    } catch {
      // ignore storage errors
    }

    if (attr.eventType === 'ai_referral') {
      ga4Service.trackEvent('ai_referral_visit', {
        ai_source: attr.sourceName,
        landing_page: landingPath,
        query_hint: attr.queryHint || '',
        transport_type: 'beacon',
      });
    } else {
      ga4Service.trackEvent('organic_search_visit', {
        search_engine: attr.sourceName,
        landing_page: landingPath,
        query_hint: attr.queryHint || '',
        transport_type: 'beacon',
      });
    }

    sendTelemetryHit({
      eventType: attr.eventType,
      sourceName: attr.sourceName,
      landingPath,
      queryHint: attr.queryHint,
    });
  }

  public trackStoreClick(
    store: 'google_play' | 'app_store' | 'other',
    destinationUrl: string,
    placement: string
  ): void {
    if (typeof window === 'undefined') return;
    const pagePath = window.location.pathname || '/';
    ga4Service.trackEvent(store === 'google_play' ? 'google_play_click' : 'app_store_click', {
      store,
      destination_url: destinationUrl,
      placement,
      page_path: pagePath,
      transport_type: 'beacon',
    });

    if (store === 'google_play') {
      sendTelemetryHit({
        eventType: 'google_play_click',
        sourceName: placement,
        landingPath: pagePath,
      });
    }
  }
}

export const aiVisibilityAnalytics = new AiVisibilityAnalyticsService();
