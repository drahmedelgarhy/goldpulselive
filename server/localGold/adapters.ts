/**
 * GoldPulse Live Egyptian Local Gold Pricing — Pluggable Source Adapters
 * ---------------------------------------------------------------------------
 * ZERO unauthorized scraping! Every external adapter requires an explicit
 * commercial API key or B2B partner contract via server-side environment vars.
 *
 * Adapters included:
 *  1. `rapidapi_egypt_gold` — Egyptian Gold Data API (RapidAPI / PyraNext)
 *  2. `b2b_dahab_masr`      — Future Direct B2B Feed / Webhook (Dahab Masr)
 *  3. `b2b_isagha`          — Future Direct B2B Feed / Webhook (iSagha)
 *  4. `b2b_gold_bullion`    — Future Direct B2B Feed / Webhook (Gold Bullion Egypt)
 *  5. `manual_admin`        — Approved Manual Local Override with strict TTL expiry
 */
import {
  aggregateQuotesMedian,
  buildKaratQuote,
  deriveKaratsFrom21k,
} from './pricingMath';
import type { LocalGoldStorage } from './storage';
import type {
  LocalEgyptKarats,
  LocalGoldAdapter,
  LocalGoldAdapterResult,
  LocalGoldSourceId,
  RawAdapterQuote,
} from './types';

function toPositiveNumber(val: unknown): number {
  if (typeof val === 'number') return Number.isFinite(val) && val > 0 ? val : 0;
  if (typeof val === 'string') {
    const clean = val.replace(/ج\.م|EGP|USD|\$|[,،\s]/gi, '').trim();
    const n = Number(clean);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }
  return 0;
}

function extractSellBuy(obj: any): { sell: number; buy: number } | null {
  if (!obj || typeof obj !== 'object') return null;
  const sell = toPositiveNumber(obj.SELL ?? obj.sell ?? obj.sellPrice ?? obj.ask ?? obj.sale ?? obj.price);
  const buy = toPositiveNumber(obj.BUY ?? obj.buy ?? obj.buyPrice ?? obj.bid ?? obj.purchase ?? sell);
  if (sell <= 0 || buy <= 0) return null;
  return { sell, buy };
}

function normalizeGenericKaratsObject(raw: any): LocalEgyptKarats | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw.karats || raw.gold || raw.prices || raw;

  const k21 =
    extractSellBuy(src.price21 || src.k21 || src['21'] || src['21k'] || src['21K'] || src.karat21 || src.gold_21) ||
    (toPositiveNumber(src.k21Sell || src.gold21Sell) > 0
      ? {
          sell: toPositiveNumber(src.k21Sell || src.gold21Sell),
          buy: toPositiveNumber(src.k21Buy || src.gold21Buy || src.k21Sell || src.gold21Sell),
        }
      : null);

  if (!k21) return null;

  const derived = deriveKaratsFrom21k(k21.sell, k21.buy);
  const k24 = extractSellBuy(src.price24 || src.k24 || src['24'] || src['24k'] || src['24K'] || src.karat24 || src.gold_24);
  const k22 = extractSellBuy(src.price22 || src.k22 || src['22'] || src['22k'] || src['22K'] || src.karat22 || src.gold_22);
  const k18 = extractSellBuy(src.price18 || src.k18 || src['18'] || src['18k'] || src['18K'] || src.karat18 || src.gold_18);
  const k14 = extractSellBuy(src.price14 || src.k14 || src['14'] || src['14k'] || src['14K'] || src.karat14 || src.gold_14);
  const gp = extractSellBuy(src.pricecoin || src.goldPound || src.gold_pound || src.pound || src.coin);

  return {
    k24: k24 ? buildKaratQuote(k24.sell, k24.buy) : derived.k24,
    k22: k22 ? buildKaratQuote(k22.sell, k22.buy) : derived.k22,
    k21: buildKaratQuote(k21.sell, k21.buy),
    k18: k18 ? buildKaratQuote(k18.sell, k18.buy) : derived.k18,
    k14: k14 ? buildKaratQuote(k14.sell, k14.buy) : derived.k14,
    goldPound: gp ? buildKaratQuote(gp.sell, gp.buy) : derived.goldPound,
  };
}

/**
 * Pure parser for Egyptian Gold Data API (RapidAPI / PyraNext) payloads.
 * Supports single-source JSON as well as `source=all` multi-source objects/arrays,
 * computing a clean outlier-resistant Median when multiple sub-sources are present.
 */
export function parseRapidApiEgyptGoldPayload(
  rawPayload: any,
  preferredSubSources?: string[],
  latencyMs = 0
): RawAdapterQuote | null {
  if (!rawPayload || typeof rawPayload !== 'object') return null;
  const nowIso = new Date().toISOString();

  // Case A: Multi-source container (`{ data: { isagha: {...}, edahab: {...} } }` or `{ sources: [...] }` or top-level keyed)
  const container = rawPayload.data || rawPayload.sources || rawPayload.results || rawPayload;
  const subQuotes: RawAdapterQuote[] = [];
  const allowedFilter =
    Array.isArray(preferredSubSources) && preferredSubSources.length > 0
      ? new Set(preferredSubSources.map((s) => s.toLowerCase().trim()))
      : null;

  if (Array.isArray(container)) {
    for (const item of container) {
      const subName = String(item?.source || item?.provider || item?.name || 'source').toLowerCase().trim();
      if (allowedFilter && !allowedFilter.has(subName)) continue;
      const karats = normalizeGenericKaratsObject(item);
      if (!karats) continue;
      subQuotes.push({
        sourceId: 'rapidapi_egypt_gold',
        sourceLabelAr: `مصدر محلي (${subName})`,
        sourceLabelEn: `Local Source (${subName})`,
        subSourcesUsed: [subName],
        karats,
        providerUpdatedAt: String(
          item?.generated_at || item?.updatedAt || item?.updated_at || item?.timestamp || rawPayload.generated_at || rawPayload.updatedAt || nowIso
        ),
        fetchedAt: nowIso,
        latencyMs,
      });
    }
  } else if (container && typeof container === 'object') {
    // Check if container itself is a single quote first
    const directKarats = normalizeGenericKaratsObject(container);
    if (directKarats) {
      const subName = String(rawPayload.source || container.source || 'egypt_gold_api').trim();
      return {
        sourceId: 'rapidapi_egypt_gold',
        sourceLabelAr: `Egyptian Gold Data API (${subName})`,
        sourceLabelEn: `Egyptian Gold Data API (${subName})`,
        isMultiSourceAverage: false,
        subSourcesUsed: [subName],
        karats: directKarats,
        providerUpdatedAt: String(
          container.generated_at || container.updatedAt || container.updated_at || rawPayload.generated_at || rawPayload.updatedAt || nowIso
        ),
        fetchedAt: nowIso,
        latencyMs,
        metadata:
          typeof container.cache_age_seconds === 'number'
            ? { cacheAgeSeconds: container.cache_age_seconds }
            : undefined,
      };
    }

    // Otherwise iterate sub-source keys (e.g. isagha, gold_bullion, gold_era, edahab, masrawy)
    for (const [key, val] of Object.entries(container)) {
      if (!val || typeof val !== 'object') continue;
      const normKey = key.toLowerCase().trim();
      if (allowedFilter && !allowedFilter.has(normKey)) continue;
      const karats = normalizeGenericKaratsObject(val);
      if (!karats) continue;
      subQuotes.push({
        sourceId: 'rapidapi_egypt_gold',
        sourceLabelAr: `مصدر محلي (${normKey})`,
        sourceLabelEn: `Local Source (${normKey})`,
        subSourcesUsed: [normKey],
        karats,
        providerUpdatedAt: String(
          (val as any).generated_at || (val as any).updatedAt || (val as any).updated_at || rawPayload.generated_at || rawPayload.updatedAt || nowIso
        ),
        fetchedAt: nowIso,
        latencyMs,
      });
    }
  }

  if (subQuotes.length === 0) return null;
  if (subQuotes.length === 1) {
    const single = subQuotes[0];
    return {
      ...single,
      sourceLabelAr: `سوق الصاغة المصري عبر Egyptian Gold Data API (${single.subSourcesUsed?.[0]})`,
      sourceLabelEn: `Egyptian Sagha via Egyptian Gold Data API (${single.subSourcesUsed?.[0]})`,
      isMultiSourceAverage: false,
    };
  }

  const medianKarats = aggregateQuotesMedian(subQuotes);
  const used = subQuotes.flatMap((q) => q.subSourcesUsed || []);
  const latestTs = subQuotes
    .map((q) => Date.parse(q.providerUpdatedAt))
    .filter((ms) => Number.isFinite(ms))
    .sort((a, b) => b - a)[0];

  return {
    sourceId: 'rapidapi_egypt_gold',
    sourceLabelAr: `متوسط مصادر الصاغة المصرية (${used.length} مصادر)`,
    sourceLabelEn: `Egyptian Sagha Multi-Source Median (${used.length} sources)`,
    isMultiSourceAverage: true,
    subSourcesUsed: used,
    karats: medianKarats,
    providerUpdatedAt: latestTs ? new Date(latestTs).toISOString() : nowIso,
    fetchedAt: nowIso,
    latencyMs,
  };
}

/**
 * 1. Egyptian Gold Data API Adapter (RapidAPI Hub — PyraNext)
 * Strictly inactive until RAPIDAPI_EGYPT_GOLD_KEY is configured in server .env.
 */
export function createRapidApiEgyptGoldAdapter(): LocalGoldAdapter {
  return {
    id: 'rapidapi_egypt_gold',
    nameAr: 'Egyptian Gold Data API (RapidAPI — متعدد المصادر)',
    nameEn: 'Egyptian Gold Data API (RapidAPI Multi-Source)',
    kind: 'commercial_api',
    commercialNotesAr:
      'API عبر RapidAPI (مزود Pyranext / warherome) يجمع iSagha وGold Bullion وGold Era وeDahab وMasrawy عبر GET /prices?source=all|1..5. لا توجد باقة مجانية ($0): Basic $5/شهر (29 طلبًا فقط + $0.99 للطلب الإضافي)، Pro $50/شهر (50,000 طلب)، Ultra $119/شهر (500,000 طلب). معطّل افتراضيًا لحين موافقتك.',
    envVarsRequired: ['RAPIDAPI_EGYPT_GOLD_KEY'],
    isConfigured() {
      return Boolean(process.env.RAPIDAPI_EGYPT_GOLD_KEY?.trim());
    },
    async fetchQuote({ timeoutMs, subSources, customFetcher }) {
      const apiKey = process.env.RAPIDAPI_EGYPT_GOLD_KEY?.trim();
      if (!apiKey) {
        return { ok: false, configured: false, reason: 'rapidapi_key_not_configured' };
      }
      const host =
        process.env.RAPIDAPI_EGYPT_GOLD_HOST?.trim() || 'egyptian-gold-data-api.p.rapidapi.com';
      const sourceIdMap: Record<string, string> = {
        isagha: '1',
        gold_bullion: '2',
        goldbullioneg: '2',
        gold_era: '3',
        edahab: '4',
        masrawy: '5',
      };
      const querySource =
        Array.isArray(subSources) && subSources.length === 1
          ? encodeURIComponent(sourceIdMap[subSources[0].toLowerCase().trim()] || subSources[0])
          : 'all';
      const url = `https://${host}/prices?source=${querySource}`;

      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.max(1500, timeoutMs || 6000));
      try {
        const fetchFn = customFetcher || fetch;
        const res = await fetchFn(url, {
          method: 'GET',
          headers: {
            'x-rapidapi-key': apiKey,
            'x-rapidapi-host': host,
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        const latencyMs = Date.now() - started;
        if (!res.ok) {
          return {
            ok: false,
            configured: true,
            httpStatus: res.status,
            latencyMs,
            reason: `rapidapi_http_${res.status}`,
          };
        }
        const json = await res.json();
        const quote = parseRapidApiEgyptGoldPayload(json, subSources, latencyMs);
        if (!quote) {
          return {
            ok: false,
            configured: true,
            httpStatus: res.status,
            latencyMs,
            reason: 'rapidapi_unparseable_payload',
          };
        }
        return { ok: true, configured: true, httpStatus: res.status, latencyMs, quote };
      } catch (err: any) {
        return {
          ok: false,
          configured: true,
          latencyMs: Date.now() - started,
          reason: err?.name === 'AbortError' ? 'rapidapi_timeout' : err?.message || 'rapidapi_network_error',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * 2. Generic Future Direct B2B Partner Adapter (supports Pull REST API OR Signed Push Webhook)
 */
function createB2bPartnerAdapter(opts: {
  id: 'b2b_dahab_masr' | 'b2b_isagha' | 'b2b_gold_bullion';
  nameAr: string;
  nameEn: string;
  urlEnv: string;
  keyEnv: string;
  webhookSecretEnv: string;
  commercialNotesAr: string;
  storage: LocalGoldStorage;
}): LocalGoldAdapter {
  return {
    id: opts.id,
    nameAr: opts.nameAr,
    nameEn: opts.nameEn,
    kind: 'b2b_partner',
    commercialNotesAr: opts.commercialNotesAr,
    envVarsRequired: [opts.urlEnv, opts.keyEnv],
    isConfigured() {
      const hasPull = Boolean(process.env[opts.urlEnv]?.trim() && process.env[opts.keyEnv]?.trim());
      const hasWebhook = Boolean(process.env[opts.webhookSecretEnv]?.trim() && opts.storage.getB2bWebhookQuote(opts.id));
      return hasPull || hasWebhook;
    },
    async fetchQuote({ timeoutMs, customFetcher }) {
      // 1. Prefer fresh signed B2B Push Webhook snapshot if available
      const webhookQuote = opts.storage.getB2bWebhookQuote(opts.id);
      const url = process.env[opts.urlEnv]?.trim();
      const apiKey = process.env[opts.keyEnv]?.trim();

      if (!url || !apiKey) {
        if (webhookQuote) {
          return { ok: true, configured: true, latencyMs: 1, quote: webhookQuote };
        }
        return { ok: false, configured: false, reason: 'b2b_partner_credentials_not_configured' };
      }

      const started = Date.now();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), Math.max(1500, timeoutMs || 6000));
      try {
        const fetchFn = customFetcher || fetch;
        const res = await fetchFn(url, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'X-API-Key': apiKey,
            Accept: 'application/json',
          },
          signal: controller.signal,
        });
        const latencyMs = Date.now() - started;
        if (!res.ok) {
          if (webhookQuote) {
            return { ok: true, configured: true, latencyMs, quote: webhookQuote };
          }
          return {
            ok: false,
            configured: true,
            httpStatus: res.status,
            latencyMs,
            reason: `b2b_http_${res.status}`,
          };
        }
        const raw = await res.json();
        const karats = normalizeGenericKaratsObject(raw?.data || raw);
        if (!karats) {
          return { ok: false, configured: true, httpStatus: res.status, latencyMs, reason: 'b2b_invalid_payload' };
        }
        const nowIso = new Date().toISOString();
        return {
          ok: true,
          configured: true,
          httpStatus: res.status,
          latencyMs,
          quote: {
            sourceId: opts.id,
            sourceLabelAr: opts.nameAr,
            sourceLabelEn: opts.nameEn,
            karats,
            providerUpdatedAt: String(raw?.updatedAt || raw?.data?.updatedAt || nowIso),
            fetchedAt: nowIso,
            latencyMs,
          },
        };
      } catch (err: any) {
        if (webhookQuote) {
          return { ok: true, configured: true, latencyMs: Date.now() - started, quote: webhookQuote };
        }
        return {
          ok: false,
          configured: true,
          latencyMs: Date.now() - started,
          reason: err?.name === 'AbortError' ? 'b2b_timeout' : err?.message || 'b2b_network_error',
        };
      } finally {
        clearTimeout(timer);
      }
    },
  };
}

/**
 * 3. Approved Manual Admin Override Adapter (strict TTL expiry enforcement)
 */
export function createManualAdminAdapter(storage: LocalGoldStorage): LocalGoldAdapter {
  return {
    id: 'manual_admin',
    nameAr: 'إدخال محلي معتمد من لوحة الإدارة (Manual Override)',
    nameEn: 'Admin Approved Manual Local Price',
    kind: 'manual',
    commercialNotesAr:
      'يسمح للمالك بإدخال سعر محلي معتمد من الصاغة بمدة صلاحية محددة (TTL) وسجل تدقيق كامل، ويُعرض دائمًا بوسم «سعر محلي محدّث يدويًا» وليس Live API.',
    envVarsRequired: [],
    isConfigured(nowMs?: number) {
      return Boolean(storage.getActiveManualOverride(nowMs ?? Date.now()).active);
    },
    async fetchQuote(ctx) {
      const nowMs = ctx?.nowMs ?? Date.now();
      const { active, latestExpired } = storage.getActiveManualOverride(nowMs);
      if (!active) {
        return {
          ok: false,
          configured: false,
          reason: latestExpired ? 'manual_override_expired' : 'no_active_manual_override',
        };
      }
      const k22Sell = Math.round((active.k21Sell * 22) / 21);
      const k22Buy = Math.round((active.k21Buy * 22) / 21);
      return {
        ok: true,
        configured: true,
        latencyMs: 1,
        quote: {
          sourceId: 'manual_admin',
          sourceLabelAr: active.sourceLabelAr || 'تسعيرة محلية معتمدة يدويًا من الإدارة',
          sourceLabelEn: active.sourceLabelEn || 'Admin-Approved Manual Local Quote',
          karats: {
            k24: buildKaratQuote(active.k24Sell, active.k24Buy),
            k22: buildKaratQuote(k22Sell, k22Buy),
            k21: buildKaratQuote(active.k21Sell, active.k21Buy),
            k18: buildKaratQuote(active.k18Sell, active.k18Buy),
            k14: buildKaratQuote(active.k14Sell, active.k14Buy),
            goldPound: buildKaratQuote(Math.round(active.k21Sell * 8), Math.round(active.k21Buy * 8)),
          },
          providerUpdatedAt: active.createdAt,
          fetchedAt: new Date().toISOString(),
          latencyMs: 1,
          metadata: {
            overrideId: active.id,
            expiresAt: active.expiresAt,
            reason: active.reason,
            actorEmail: active.actorEmail,
          },
        },
      };
    },
  };
}

export function createDefaultLocalGoldAdapters(storage: LocalGoldStorage): Record<LocalGoldSourceId, LocalGoldAdapter> {
  return {
    rapidapi_egypt_gold: createRapidApiEgyptGoldAdapter(),
    b2b_dahab_masr: createB2bPartnerAdapter({
      id: 'b2b_dahab_masr',
      nameAr: 'شراكة B2B — دهب مصر (Dahab Masr)',
      nameEn: 'B2B Partner — Dahab Masr',
      urlEnv: 'B2B_DAHAB_MASR_API_URL',
      keyEnv: 'B2B_DAHAB_MASR_API_KEY',
      webhookSecretEnv: 'B2B_DAHAB_MASR_WEBHOOK_SECRET',
      commercialNotesAr:
        'منفذ جاهز للربط التجاري المباشر (Pull API أو Push Webhook) مع حلول B2B لشركة دهب مصر (dahabmasr.com — 17170) بعد التعاقد.',
      storage,
    }),
    b2b_isagha: createB2bPartnerAdapter({
      id: 'b2b_isagha',
      nameAr: 'شراكة B2B — آي صاغة (iSagha)',
      nameEn: 'B2B Partner — iSagha',
      urlEnv: 'B2B_ISAGHA_API_URL',
      keyEnv: 'B2B_ISAGHA_API_KEY',
      webhookSecretEnv: 'B2B_ISAGHA_WEBHOOK_SECRET',
      commercialNotesAr:
        'منفذ جاهز للشراكة التجارية المباشرة مع منصة آي صاغة (info@isagha.com) بدون أي Scraping غير مصرح به.',
      storage,
    }),
    b2b_gold_bullion: createB2bPartnerAdapter({
      id: 'b2b_gold_bullion',
      nameAr: 'شراكة B2B — جولد بيليون مصر (Gold Bullion)',
      nameEn: 'B2B Partner — Gold Bullion Egypt',
      urlEnv: 'B2B_GOLD_BULLION_API_URL',
      keyEnv: 'B2B_GOLD_BULLION_API_KEY',
      webhookSecretEnv: 'B2B_GOLD_BULLION_WEBHOOK_SECRET',
      commercialNotesAr:
        'منفذ جاهز للربط المباشر مع جولد بيليون مصر (goldbullioneg.com) عند توقيع اتفاقية بيانات تجارية.',
      storage,
    }),
    manual_admin: createManualAdminAdapter(storage),
  };
}

export { normalizeGenericKaratsObject };
