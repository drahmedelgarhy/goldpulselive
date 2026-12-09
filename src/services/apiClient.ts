import { API_CONFIG } from '../config/apiConfig';
import { logger } from './logger';
import { healthCheckService } from './healthCheckService';

export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
  isOffline: boolean;
  latencyMs?: number;
  providerUsed?: string;
}

export async function fetchWithRetry<T>(
  url: string,
  options: RequestInit = {},
  channelKey: string = 'marketData',
  retries = API_CONFIG.RETRY_ATTEMPTS
): Promise<ApiResponse<T>> {
  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);

    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    const latencyMs = Date.now() - startTime;

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const data = await response.json();
    healthCheckService.recordSuccess(channelKey, 'primary', latencyMs);
    
    return { data, error: null, isOffline: false, latencyMs, providerUsed: 'Primary API' };
  } catch (err: any) {
    const latencyMs = Date.now() - startTime;

    if (retries > 0) {
      // Exponential backoff delay
      const backoffDelay = (API_CONFIG.RETRY_ATTEMPTS - retries + 1) * 600;
      await new Promise((res) => setTimeout(res, backoffDelay));
      return fetchWithRetry<T>(url, options, channelKey, retries - 1);
    }

    healthCheckService.recordError(channelKey, 'primary', err?.message || 'Network timeout or unreachable endpoint');

    return {
      data: null,
      error: err?.message || 'Network error, falling back to local fallback engine',
      isOffline: true,
      latencyMs,
      providerUsed: 'Emergency Fallback Engine',
    };
  }
}

export async function fetchWithFallbackUrls<T>(
  urls: string[],
  options: RequestInit = {},
  channelKey: string = 'marketData'
): Promise<ApiResponse<T>> {
  for (let i = 0; i < urls.length; i++) {
    const url = urls[i];
    const providerLabel = i === 0 ? 'primary' : i === 1 ? 'secondary' : 'emergency';
    const startTime = Date.now();

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.TIMEOUT_MS);

      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        throw new Error(`HTTP status ${response.status}`);
      }

      const data = await response.json();
      healthCheckService.recordSuccess(channelKey, providerLabel, latencyMs);

      return {
        data,
        error: null,
        isOffline: false,
        latencyMs,
        providerUsed: url,
      };
    } catch (err: any) {
      logger.warn('APIClient', `المزود ${providerLabel} (${url}) غير متاح: ${err?.message}. جاري تجربة البديل...`);
      if (i === urls.length - 1) {
        // Log health error only after ALL remote providers fail
        healthCheckService.recordError(channelKey, 'primary', err?.message || 'جميع مسارات API المباشرة غير متاحة حالياً');
      }
    }
  }

  return {
    data: null,
    error: 'تعذر الاتصال بالشبكة الخارجية، تم التفعيل الآلي لمحرك الطوارئ المباشر',
    isOffline: true,
    providerUsed: 'Emergency Fallback Engine',
  };
}
