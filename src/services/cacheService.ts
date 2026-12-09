// Smart Cache Service with TTL support
interface CacheItem<T> {
  data: T;
  timestamp: number;
  ttlMs: number;
  provider: string;
}

class CacheService {
  private cache: Map<string, CacheItem<any>> = new Map();

  public set<T>(key: string, data: T, ttlMs: number = 30000, provider: string = 'Primary'): void {
    this.cache.set(key, {
      data,
      timestamp: Date.now(),
      ttlMs,
      provider,
    });
  }

  public get<T>(key: string): { data: T | null; isStale: boolean; provider?: string; ageSeconds?: number } {
    const item = this.cache.get(key);
    if (!item) {
      return { data: null, isStale: true };
    }

    const now = Date.now();
    const ageSeconds = Math.floor((now - item.timestamp) / 1000);
    const isStale = now - item.timestamp > item.ttlMs;

    return {
      data: item.data as T,
      isStale,
      provider: item.provider,
      ageSeconds,
    };
  }

  public clear(key?: string): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }

  public getStats() {
    const entries: Array<{ key: string; ageSeconds: number; isStale: boolean; provider: string }> = [];
    const now = Date.now();
    this.cache.forEach((value, key) => {
      entries.push({
        key,
        ageSeconds: Math.floor((now - value.timestamp) / 1000),
        isStale: now - value.timestamp > value.ttlMs,
        provider: value.provider,
      });
    });
    return entries;
  }
}

export const cacheService = new CacheService();
