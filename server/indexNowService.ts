import crypto from 'crypto';

const DEFAULT_INDEXNOW_SEED = 'goldpulselive.com:indexnow:key:v1';
const FALLBACK_KEY = crypto
  .createHash('sha256')
  .update(DEFAULT_INDEXNOW_SEED, 'utf8')
  .digest('hex')
  .slice(0, 32);

export const STATIC_DEFAULT_INDEXNOW_KEY = 'c8a4f29e71b34d50a9e6c1820f7b3d94';

export function getIndexNowKey(): string {
  const envKey = String(process.env.INDEXNOW_KEY || '').trim();
  if (/^[a-zA-Z0-9-]{16,128}$/.test(envKey)) {
    return envKey;
  }
  return STATIC_DEFAULT_INDEXNOW_KEY || FALLBACK_KEY;
}

export function getCoreIndexNowUrls(baseUrl = 'https://goldpulselive.com'): string[] {
  const root = baseUrl.replace(/\/$/, '');
  return [
    `${root}/`,
    `${root}/gold-prices/egypt`,
    `${root}/gold-prices/saudi-arabia`,
    `${root}/gold-prices/uae`,
    `${root}/gold-prices`,
    `${root}/gold-prices/21k`,
    `${root}/gold-prices/24k`,
    `${root}/gold-prices/18k`,
    `${root}/gold-prices/egypt/21k`,
    `${root}/gold-prices/egypt/24k`,
    `${root}/gold-prices/egypt/18k`,
    `${root}/bullion`,
    `${root}/silver-prices`,
    `${root}/cryptocurrencies`,
    `${root}/forex`,
    `${root}/prices/usd-egp`,
    `${root}/tools`,
    `${root}/technical-analysis`,
    `${root}/news`,
    `${root}/articles`,
    `${root}/methodology`,
    `${root}/about`,
    `${root}/editorial-policy`,
    `${root}/faq`,
    `${root}/en`,
  ];
}

export interface IndexNowSubmitResult {
  ok: boolean;
  status: number;
  submittedCount: number;
  keyLocation: string;
  message: string;
}

export async function submitUrlsToIndexNow(
  urls: string[],
  baseUrl = 'https://goldpulselive.com'
): Promise<IndexNowSubmitResult> {
  const root = baseUrl.replace(/\/$/, '');
  const host = new URL(root).hostname;
  const key = getIndexNowKey();
  const keyLocation = `${root}/${key}.txt`;

  const cleanList = Array.from(
    new Set(
      (urls || [])
        .map((u) => String(u || '').trim())
        .filter((u) => {
          if (!u) return false;
          try {
            const parsed = new URL(u);
            return parsed.protocol === 'https:' && parsed.hostname === host;
          } catch {
            return false;
          }
        })
    )
  ).slice(0, 1000);

  if (cleanList.length === 0) {
    return {
      ok: false,
      status: 0,
      submittedCount: 0,
      keyLocation,
      message: 'No valid same-host HTTPS URLs to submit.',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const resp = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'GoldPulseLive-IndexNow/1.0 (+https://goldpulselive.com)',
      },
      body: JSON.stringify({
        host,
        key,
        keyLocation,
        urlList: cleanList,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    const ok = resp.status === 200 || resp.status === 202;
    return {
      ok,
      status: resp.status,
      submittedCount: cleanList.length,
      keyLocation,
      message: ok ? 'IndexNow accepted URL batch.' : `IndexNow returned HTTP ${resp.status}`,
    };
  } catch (err: any) {
    clearTimeout(timer);
    return {
      ok: false,
      status: 0,
      submittedCount: cleanList.length,
      keyLocation,
      message: err?.message || 'IndexNow network error',
    };
  }
}
