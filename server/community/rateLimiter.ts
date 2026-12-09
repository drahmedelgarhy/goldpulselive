import type { Request, Response, NextFunction } from 'express';

interface RateBucket {
  timestamps: number[];
}

export interface CommunityRateLimitOptions {
  name: string;
  windowMs: number;
  max: number;
  keyBy?: 'user_or_ip' | 'ip' | 'user';
  message?: string;
}

const allStores = new Map<string, Map<string, RateBucket>>();
let lastPruneMs = Date.now();

function resolveClientIp(req: Request): string {
  const trustProxy = process.env.TRUST_PROXY === 'true';
  const fwd = trustProxy ? req.headers['x-forwarded-for'] : undefined;
  const raw = Array.isArray(fwd)
    ? fwd[0]
    : typeof fwd === 'string'
      ? fwd.split(',')[0]
      : req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw || 'unknown').trim().slice(0, 80);
}

function pruneStaleBuckets(now: number): void {
  if (now - lastPruneMs < 60_000) return;
  lastPruneMs = now;
  for (const store of allStores.values()) {
    for (const [k, bucket] of store.entries()) {
      if (bucket.timestamps.length === 0 || now - bucket.timestamps[bucket.timestamps.length - 1] > 15 * 60_000) {
        store.delete(k);
      }
    }
  }
}

export function resetCommunityRateLimiters(): void {
  for (const store of allStores.values()) {
    store.clear();
  }
}

export function createCommunityRateLimiter(opts: CommunityRateLimitOptions) {
  let store = allStores.get(opts.name);
  if (!store) {
    store = new Map<string, RateBucket>();
    allStores.set(opts.name, store);
  }

  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    pruneStaleBuckets(now);

    const userId = req.user?.userId ? String(req.user.userId) : '';
    const ip = resolveClientIp(req);
    const keyMode = opts.keyBy || 'user_or_ip';
    const key =
      keyMode === 'ip'
        ? `ip:${ip}`
        : keyMode === 'user'
          ? `u:${userId || ip}`
          : userId
            ? `u:${userId}`
            : `ip:${ip}`;

    const windowStart = now - opts.windowMs;
    const bucket = store!.get(key) || { timestamps: [] };
    bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

    if (bucket.timestamps.length >= opts.max) {
      const oldestInWindow = bucket.timestamps[0] || now;
      const retryAfterSec = Math.max(1, Math.ceil((oldestInWindow + opts.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        retryAfterSec,
        error:
          opts.message ||
          'لقد تجاوزت الحد المسموح للطلبات مؤقتًا. يرجى المحاولة بعد قليل.',
      });
    }

    bucket.timestamps.push(now);
    store!.set(key, bucket);
    return next();
  };
}
