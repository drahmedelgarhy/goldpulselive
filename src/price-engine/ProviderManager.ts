import { healthMonitor } from './HealthMonitor';
import { cacheManager } from './CacheManager';

export interface ProviderEndpoint {
  url: string;
  name: string;
  timeoutMs: number;
}

export class ProviderManager {
  private timeoutDefault = 5000;

  // Execute fetch with automatic multi-provider failover
  public async fetchWithFailover<T>(
    channelId: string,
    endpoints: ProviderEndpoint[],
    options: RequestInit = {}
  ): Promise<{ data: T | null; providerUsed: string; isFallback: boolean; latencyMs: number }> {
    const dedupeKey = `${channelId}_${endpoints[0]?.url}`;

    return cacheManager.deduplicateRequest(dedupeKey, async () => {
      for (let i = 0; i < endpoints.length; i++) {
        const ep = endpoints[i];
        const startTime = Date.now();

        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), ep.timeoutMs || this.timeoutDefault);

          const response = await fetch(ep.url, {
            ...options,
            signal: controller.signal,
          });

          clearTimeout(timer);

          if (!response.ok) {
            throw new Error(`HTTP Error ${response.status} from ${ep.name}`);
          }

          const data = await response.json();
          const latencyMs = Date.now() - startTime;

          healthMonitor.recordSuccess(channelId, latencyMs);

          if (typeof import.meta !== 'undefined' && (import.meta as any).env?.DEV) {
            console.log(`[GoldPulse Live Provider Response]`, {
              Provider: ep.name,
              Endpoint: ep.url,
              HttpStatus: response.status,
              Timestamp: new Date().toISOString(),
              Latency: `${latencyMs}ms`,
            });
          }

          return {
            data,
            providerUsed: ep.name,
            isFallback: i > 0,
            latencyMs,
          };
        } catch (err: any) {
          const latencyMs = Date.now() - startTime;
          healthMonitor.recordError(channelId, `[${ep.name}] ${err?.message || 'Network Timeout'}`);

          if (typeof import.meta !== 'undefined' && (import.meta as any).env?.DEV) {
            const fallbackProvider = endpoints[i + 1]?.name || 'Emergency Read-Only Engine';
            console.warn(`[Switching to Failover Provider]`, {
              CurrentProvider: ep.name,
              FallbackProvider: fallbackProvider,
              Reason: err?.message || 'Network Timeout',
              Latency: `${latencyMs}ms`,
              SwitchTimestamp: new Date().toISOString(),
            });
          }
          // Continue loop to next fallback provider automatically
        }
      }

      // If all external endpoints fail, return null to trigger local emergency state gracefully
      return {
        data: null,
        providerUsed: 'Local Fallback Engine',
        isFallback: true,
        latencyMs: 0,
      };
    });
  }
}

export const providerManager = new ProviderManager();
