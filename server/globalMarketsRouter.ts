import { Router, Request, Response } from 'express';
import { ALL_COUNTRIES } from '../src/data/countriesData';

/**
 * Global markets router (Wave 2 mounts it with: app.use(globalMarketsRouter)).
 *
 * Routes:
 *   GET /api/markets/fx-rates
 *   GET /api/markets/gold-country/:slug
 *   GET /api/markets/cryptocurrencies
 *   GET /api/markets/cryptocurrencies/:slug
 *
 * All upstreams are free/public (open.er-api.com, fawazahmed0 currency API, Yahoo chart,
 * CoinGecko public, Binance public, CryptoCompare public). No paid APIs, no invented history.
 */
export const globalMarketsRouter = Router();

const OUNCE_GRAMS = 31.1034768;
const TAX_DISCLAIMER = 'الأسعار غير شاملة الضريبة والدمغة.';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------
async function fetchJson(url: string, timeoutMs = 5000, headers: Record<string, string> = {}): Promise<any | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers: { 'User-Agent': UA, Accept: 'application/json', ...headers } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const inflight = new Map<string, Promise<any>>();
function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

const isPos = (n: any): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const num = (n: any): number | null => (typeof n === 'number' && Number.isFinite(n) ? n : null);

// ---------------------------------------------------------------------------
// FX rates (USD base, per-currency genuine rate; never derived through EGP)
// ---------------------------------------------------------------------------
interface FxSnapshot {
  rates: Record<string, number>;
  liveCurrencies: string[];
  fallbackCurrencies: string[];
  source: string;
  updatedAt: string;
  fetchedAt: number;
}

const FX_TTL_MS = 5 * 60_000;
let fxCache: FxSnapshot | null = null;

function countryCurrencies(): string[] {
  return Array.from(new Set(ALL_COUNTRIES.map((c) => c.currencyCode.toUpperCase())));
}

async function loadFxRates(): Promise<FxSnapshot> {
  if (fxCache && Date.now() - fxCache.fetchedAt < FX_TTL_MS) return fxCache;
  return dedupe('fx', async () => {
    const live: Record<string, number> = {};
    let source = '';

    const er = await fetchJson('https://open.er-api.com/v6/latest/USD', 5000);
    if (er?.rates && typeof er.rates === 'object') {
      for (const [k, v] of Object.entries(er.rates)) if (isPos(v)) live[k.toUpperCase()] = v as number;
      if (Object.keys(live).length) source = 'open.er-api.com';
    }

    // Fill currencies missing from the primary feed with a second free feed
    const needed = countryCurrencies();
    if (needed.some((c) => c !== 'USD' && !live[c])) {
      const fa =
        (await fetchJson('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', 5000)) ||
        (await fetchJson('https://latest.currency-api.pages.dev/v1/currencies/usd.json', 5000));
      const map = fa?.usd;
      if (map && typeof map === 'object') {
        let used = false;
        for (const c of needed) {
          const v = map[c.toLowerCase()];
          if (!live[c] && isPos(v)) {
            live[c] = v;
            used = true;
          }
        }
        if (used) source = source ? `${source} + fawazahmed0/currency-api` : 'fawazahmed0/currency-api';
      }
    }

    live.USD = 1;
    const rates: Record<string, number> = {};
    const liveCurrencies: string[] = [];
    const fallbackCurrencies: string[] = [];
    for (const c of ALL_COUNTRIES) {
      const code = c.currencyCode.toUpperCase();
      if (rates[code] !== undefined) continue;
      if (isPos(live[code])) {
        rates[code] = live[code];
        liveCurrencies.push(code);
      } else if (fxCache && isPos(fxCache.rates[code]) && fxCache.liveCurrencies.includes(code)) {
        rates[code] = fxCache.rates[code]; // stale-but-real beats static default
        liveCurrencies.push(code);
      } else {
        rates[code] = c.defaultExchangeRate;
        fallbackCurrencies.push(code);
      }
    }

    const snap: FxSnapshot = {
      rates,
      liveCurrencies,
      fallbackCurrencies,
      source: source || 'defaultExchangeRate (static fallback)',
      updatedAt: new Date().toISOString(),
      fetchedAt: Date.now(),
    };
    fxCache = snap;
    return snap;
  });
}

globalMarketsRouter.get('/api/markets/fx-rates', async (_req: Request, res: Response) => {
  try {
    const fx = await loadFxRates();
    res.set('Cache-Control', 'public, max-age=60');
    return res.json({
      ok: true,
      base: 'USD',
      rates: fx.rates,
      liveCurrencies: fx.liveCurrencies,
      fallbackCurrencies: fx.fallbackCurrencies,
      updatedAt: fx.updatedAt,
      source: fx.source,
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'FX rates unavailable' });
  }
});

// ---------------------------------------------------------------------------
// Gold spot (XAU/USD)
// ---------------------------------------------------------------------------
interface GoldSpot {
  price: number;
  source: string;
  fetchedAt: number;
}
const GOLD_TTL_MS = 15_000;
let goldCache: GoldSpot | null = null;

async function loadGoldSpot(): Promise<GoldSpot | null> {
  if (goldCache && Date.now() - goldCache.fetchedAt < GOLD_TTL_MS) return goldCache;
  return dedupe('gold', async () => {
    let price = 0;
    let source = '';

    // 1. Swissquote Interbank Spot XAU/USD BBO (true spot gold, zero futures contango bias)
    const sq = await fetchJson('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAU/USD', 3500);
    const sqProfile = Array.isArray(sq) ? sq[0]?.spreadProfilePrices?.[0] : null;
    if (sqProfile && isPos(sqProfile.bid) && isPos(sqProfile.ask) && sqProfile.ask >= sqProfile.bid) {
      price = Number(((sqProfile.bid + sqProfile.ask) * 0.5).toFixed(2));
      source = 'Swissquote Interbank Spot XAU/USD';
    }

    // 2. GoldAPI.io (if configured)
    if (!price && process.env.GOLDAPI_KEY) {
      const j = await fetchJson('https://www.goldapi.io/api/XAU/USD', 3500, { 'x-access-token': process.env.GOLDAPI_KEY });
      if (isPos(j?.price)) {
        price = j.price;
        source = 'GoldAPI.io XAU/USD';
      }
    }

    // 3. Gold-API Public Spot Feed
    if (!price) {
      const ga = await fetchJson('https://api.gold-api.com/price/XAU', 3500);
      if (isPos(ga?.price)) {
        price = Number(ga.price.toFixed(2));
        source = 'Gold-API Spot XAU/USD';
      }
    }

    if (price) {
      goldCache = { price, source, fetchedAt: Date.now() };
      return goldCache;
    }
    return goldCache; // stale (possibly null)
  });
}

const r2 = (n: number) => Number(n.toFixed(2));

globalMarketsRouter.get('/api/markets/gold-country/:slug', async (req: Request, res: Response) => {
  const slug = String(req.params.slug || '').toLowerCase().trim();
  const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === slug);
  if (!country) return res.status(404).json({ ok: false, error: 'Unsupported country slug' });

  try {
    const [fx, spot] = await Promise.all([loadFxRates(), loadGoldSpot()]);
    if (!spot) {
      return res.status(503).json({ ok: false, error: 'Live XAU/USD spot price temporarily unavailable' });
    }
    const code = country.currencyCode.toUpperCase();
    const rate = fx.rates[code] ?? country.defaultExchangeRate;
    const rateIsLive = fx.liveCurrencies.includes(code);

    const ounceUsd = spot.price;
    const gram24Usd = ounceUsd / OUNCE_GRAMS;
    const gram24 = gram24Usd * rate;
    const karat = (k: number) => r2(gram24 * (k / 24));

    const prices = {
      k24: karat(24),
      k22: karat(22),
      k21: karat(21),
      k18: karat(18),
      k14: karat(14),
      pound: r2(gram24 * (21 / 24) * 8), // Gold Pound = 8g of 21K
      ounce: r2(ounceUsd * rate),
    };
    const pricesUsd = {
      k24: r2(gram24Usd),
      k22: r2(gram24Usd * (22 / 24)),
      k21: r2(gram24Usd * (21 / 24)),
      k18: r2(gram24Usd * (18 / 24)),
      k14: r2(gram24Usd * (14 / 24)),
      pound: r2(gram24Usd * (21 / 24) * 8),
      ounce: r2(ounceUsd),
    };

    res.set('Cache-Control', 'public, max-age=15');
    return res.json({
      ok: true,
      country: {
        slug: country.slug,
        nameAr: country.nameAr,
        nameEn: country.nameEn,
        flag: country.flag,
        region: country.region,
        currencyCode: code,
        currencyNameAr: country.currencyNameAr,
        currencyNameEn: country.currencyNameEn,
        symbolNative: country.symbolNative,
      },
      currency: code,
      fxRate: rate,
      fxRateSource: rateIsLive ? fx.source : 'defaultExchangeRate (static fallback)',
      fxRateIsLive: rateIsLive,
      spotUsdPerOunce: r2(ounceUsd),
      prices,
      pricesUsd,
      units: { gram: 'g', ounceGrams: OUNCE_GRAMS, goldPound: '8g of 21K' },
      taxDisclaimer: TAX_DISCLAIMER,
      source: `${spot.source} × ${code}/USD (${rateIsLive ? fx.source : 'static fallback'})`,
      stale: Date.now() - spot.fetchedAt > 5 * 60_000,
      localMarketEndpoint: country.slug === 'egypt' ? '/api/markets/metals' : undefined,
      updatedAt: new Date(spot.fetchedAt).toISOString(),
      fxUpdatedAt: fx.updatedAt,
      timestamp: new Date().toISOString(),
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to compute country gold prices' });
  }
});

// ---------------------------------------------------------------------------
// Cryptocurrencies
// ---------------------------------------------------------------------------
type CuratedCoin = {
  slug: string;
  cgId: string;
  symbol: string;
  name: string;
  nameAr: string;
  category: string;
  binance: string | null; // Binance USDT pair base asset
};

// [slug, coingeckoId, symbol, name, nameAr, category, binanceBase]
const CURATED_RAW: Array<[string, string, string, string, string, string, string | null]> = [
  ['bitcoin', 'bitcoin', 'BTC', 'Bitcoin', 'بيتكوين', 'Layer 1', 'BTC'],
  ['ethereum', 'ethereum', 'ETH', 'Ethereum', 'إيثيريوم', 'Layer 1', 'ETH'],
  ['tether', 'tether', 'USDT', 'Tether', 'تيثر', 'Stablecoins', null],
  ['bnb', 'binancecoin', 'BNB', 'BNB', 'بي إن بي', 'Exchange', 'BNB'],
  ['solana', 'solana', 'SOL', 'Solana', 'سولانا', 'Layer 1', 'SOL'],
  ['xrp', 'ripple', 'XRP', 'XRP', 'ريبل', 'Payments', 'XRP'],
  ['usd-coin', 'usd-coin', 'USDC', 'USDC', 'يو إس دي كوين', 'Stablecoins', null],
  ['dogecoin', 'dogecoin', 'DOGE', 'Dogecoin', 'دوجكوين', 'Meme', 'DOGE'],
  ['cardano', 'cardano', 'ADA', 'Cardano', 'كاردانو', 'Layer 1', 'ADA'],
  ['tron', 'tron', 'TRX', 'TRON', 'ترون', 'Layer 1', 'TRX'],
  ['toncoin', 'the-open-network', 'TON', 'Toncoin', 'تون كوين', 'Layer 1', 'TON'],
  ['avalanche', 'avalanche-2', 'AVAX', 'Avalanche', 'أفالانش', 'Layer 1', 'AVAX'],
  ['shiba-inu', 'shiba-inu', 'SHIB', 'Shiba Inu', 'شيبا إينو', 'Meme', 'SHIB'],
  ['chainlink', 'chainlink', 'LINK', 'Chainlink', 'تشين لينك', 'Oracle', 'LINK'],
  ['polkadot', 'polkadot', 'DOT', 'Polkadot', 'بولكادوت', 'Layer 1', 'DOT'],
  ['bitcoin-cash', 'bitcoin-cash', 'BCH', 'Bitcoin Cash', 'بيتكوين كاش', 'Payments', 'BCH'],
  ['sui', 'sui', 'SUI', 'Sui', 'سوي', 'Layer 1', 'SUI'],
  ['near-protocol', 'near', 'NEAR', 'NEAR Protocol', 'نير', 'Layer 1', 'NEAR'],
  ['litecoin', 'litecoin', 'LTC', 'Litecoin', 'لايتكوين', 'Payments', 'LTC'],
  ['polygon', 'matic-network', 'POL', 'Polygon', 'بوليغون', 'Layer 2', 'POL'],
  ['uniswap', 'uniswap', 'UNI', 'Uniswap', 'يوني سواب', 'DeFi', 'UNI'],
  ['internet-computer', 'internet-computer', 'ICP', 'Internet Computer', 'إنترنت كمبيوتر', 'Layer 1', 'ICP'],
  ['pepe', 'pepe', 'PEPE', 'Pepe', 'بيبي', 'Meme', 'PEPE'],
  ['aptos', 'aptos', 'APT', 'Aptos', 'أبتوس', 'Layer 1', 'APT'],
  ['stellar', 'stellar', 'XLM', 'Stellar', 'ستيلار', 'Payments', 'XLM'],
  ['ethereum-classic', 'ethereum-classic', 'ETC', 'Ethereum Classic', 'إيثيريوم كلاسيك', 'Layer 1', 'ETC'],
  ['cronos', 'crypto-com-chain', 'CRO', 'Cronos', 'كرونوس', 'Exchange', null],
  ['filecoin', 'filecoin', 'FIL', 'Filecoin', 'فايل كوين', 'Storage', 'FIL'],
  ['hedera', 'hedera-hashgraph', 'HBAR', 'Hedera', 'هيديرا', 'Layer 1', 'HBAR'],
  ['cosmos', 'cosmos', 'ATOM', 'Cosmos', 'كوزموس', 'Layer 1', 'ATOM'],
  ['arbitrum', 'arbitrum', 'ARB', 'Arbitrum', 'أربيتروم', 'Layer 2', 'ARB'],
  ['optimism', 'optimism', 'OP', 'Optimism', 'أوبتيميزم', 'Layer 2', 'OP'],
  ['vechain', 'vechain', 'VET', 'VeChain', 'في تشين', 'Layer 1', 'VET'],
  ['aave', 'aave', 'AAVE', 'Aave', 'آف', 'DeFi', 'AAVE'],
  ['maker', 'maker', 'MKR', 'Maker', 'ميكر', 'DeFi', 'MKR'],
  ['render', 'render-token', 'RENDER', 'Render', 'رندر', 'AI', 'RENDER'],
  ['bittensor', 'bittensor', 'TAO', 'Bittensor', 'بيتنسور', 'AI', 'TAO'],
  ['fetch-ai', 'fetch-ai', 'FET', 'Fetch.ai', 'فيتش', 'AI', 'FET'],
  ['injective', 'injective-protocol', 'INJ', 'Injective', 'إنجكتيف', 'DeFi', 'INJ'],
  ['the-graph', 'the-graph', 'GRT', 'The Graph', 'ذا جراف', 'AI', 'GRT'],
  ['algorand', 'algorand', 'ALGO', 'Algorand', 'ألجورناد', 'Layer 1', 'ALGO'],
  ['kaspa', 'kaspa', 'KAS', 'Kaspa', 'كاسبا', 'Layer 1', null],
  ['monero', 'monero', 'XMR', 'Monero', 'مونيرو', 'Privacy', null],
  ['immutable', 'immutable-x', 'IMX', 'Immutable', 'إميوتابل', 'Gaming', 'IMX'],
  ['sei', 'sei-network', 'SEI', 'Sei', 'سي', 'Layer 1', 'SEI'],
  ['stacks', 'blockstack', 'STX', 'Stacks', 'ستاكس', 'Layer 2', 'STX'],
  ['lido-dao', 'lido-dao', 'LDO', 'Lido DAO', 'ليدو', 'DeFi', 'LDO'],
  ['bonk', 'bonk', 'BONK', 'Bonk', 'بونك', 'Meme', 'BONK'],
  ['floki', 'floki', 'FLOKI', 'FLOKI', 'فلوكي', 'Meme', 'FLOKI'],
  ['dogwifhat', 'dogwifcoin', 'WIF', 'dogwifhat', 'دوج ويف هات', 'Meme', 'WIF'],
  ['the-sandbox', 'the-sandbox', 'SAND', 'The Sandbox', 'ذا ساندبوكس', 'Gaming', 'SAND'],
  ['decentraland', 'decentraland', 'MANA', 'Decentraland', 'ديسنترالاند', 'Gaming', 'MANA'],
  ['axie-infinity', 'axie-infinity', 'AXS', 'Axie Infinity', 'أكسي إنفينيتي', 'Gaming', 'AXS'],
  ['gala', 'gala', 'GALA', 'Gala', 'جالا', 'Gaming', 'GALA'],
  ['theta-network', 'theta-token', 'THETA', 'Theta Network', 'ثيتا', 'Layer 1', 'THETA'],
  ['eos', 'eos', 'EOS', 'EOS', 'إي أو إس', 'Layer 1', 'EOS'],
  ['flow', 'flow', 'FLOW', 'Flow', 'فلو', 'Layer 1', 'FLOW'],
  ['quant', 'quant-network', 'QNT', 'Quant', 'كوانت', 'Layer 1', 'QNT'],
  ['tezos', 'tezos', 'XTZ', 'Tezos', 'تيزوس', 'Layer 1', 'XTZ'],
  ['neo', 'neo', 'NEO', 'NEO', 'نيو', 'Layer 1', 'NEO'],
  ['curve-dao', 'curve-dao-token', 'CRV', 'Curve DAO', 'كيرف', 'DeFi', 'CRV'],
  ['pancakeswap', 'pancakeswap-token', 'CAKE', 'PancakeSwap', 'بانكيك سواب', 'DeFi', 'CAKE'],
  ['jupiter', 'jupiter-exchange-solana', 'JUP', 'Jupiter', 'جوبيتر', 'DeFi', 'JUP'],
  ['pyth-network', 'pyth-network', 'PYTH', 'Pyth Network', 'بايث', 'Oracle', 'PYTH'],
  ['celestia', 'celestia', 'TIA', 'Celestia', 'سيليستيا', 'Layer 1', 'TIA'],
  ['ethena', 'ethena', 'ENA', 'Ethena', 'إيثينا', 'DeFi', 'ENA'],
  ['worldcoin', 'worldcoin-wld', 'WLD', 'Worldcoin', 'ورلد كوين', 'AI', 'WLD'],
  ['dai', 'dai', 'DAI', 'Dai', 'داي', 'Stablecoins', null],
  ['first-digital-usd', 'first-digital-usd', 'FDUSD', 'First Digital USD', 'فيرست ديجيتال', 'Stablecoins', null],
  ['chiliz', 'chiliz', 'CHZ', 'Chiliz', 'تشيليز', 'Gaming', 'CHZ'],
  ['1inch', '1inch', '1INCH', '1inch', 'ون إنش', 'DeFi', '1INCH'],
  ['compound', 'compound-governance-token', 'COMP', 'Compound', 'كومباوند', 'DeFi', 'COMP'],
  ['zcash', 'zcash', 'ZEC', 'Zcash', 'زي كاش', 'Privacy', 'ZEC'],
  ['dash', 'dash', 'DASH', 'Dash', 'داش', 'Payments', 'DASH'],
  ['iota', 'iota', 'IOTA', 'IOTA', 'أيوتا', 'Layer 1', 'IOTA'],
  ['kava', 'kava', 'KAVA', 'Kava', 'كافا', 'DeFi', 'KAVA'],
  ['thorchain', 'thorchain', 'RUNE', 'THORChain', 'ثور تشين', 'DeFi', 'RUNE'],
  ['mantle', 'mantle', 'MNT', 'Mantle', 'مانتل', 'Layer 2', null],
  ['ondo', 'ondo-finance', 'ONDO', 'Ondo', 'أوندو', 'DeFi', 'ONDO'],
  ['arweave', 'arweave', 'AR', 'Arweave', 'أروِيف', 'Storage', 'AR'],
  ['starknet', 'starknet', 'STRK', 'Starknet', 'ستارك نت', 'Layer 2', 'STRK'],
  ['mina', 'mina-protocol', 'MINA', 'Mina', 'مينا', 'Layer 1', 'MINA'],
  ['zilliqa', 'zilliqa', 'ZIL', 'Zilliqa', 'زيليكا', 'Layer 1', 'ZIL'],
  ['enjin-coin', 'enjincoin', 'ENJ', 'Enjin Coin', 'إنجين', 'Gaming', 'ENJ'],
  ['basic-attention-token', 'basic-attention-token', 'BAT', 'Basic Attention Token', 'باسيك أتنشن', 'Payments', 'BAT'],
];

const CURATED: CuratedCoin[] = CURATED_RAW.map(([slug, cgId, symbol, name, nameAr, category, binance]) => ({
  slug, cgId, symbol, name, nameAr, category, binance,
}));
const CURATED_BY_CGID = new Map(CURATED.map((c) => [c.cgId, c]));

const MAX_COINS = 120;

interface CoinRow {
  id: string; // coingecko id
  slug: string;
  symbol: string;
  name: string;
  nameAr: string;
  nameEn: string;
  image: string | null;
  category: string;
  rank: number | null;
  price: number | null;
  change24h: number | null;
  change7d: number | null;
  marketCap: number | null;
  volume24h: number | null;
  high24h: number | null;
  low24h: number | null;
  circulatingSupply: number | null;
  totalSupply: number | null;
  maxSupply: number | null;
  ath: number | null;
  athDate: string | null;
  atl: number | null;
  atlDate: string | null;
  binanceSymbol: string | null;
  tvSymbol: string | null;
  lastUpdated: string;
}

interface CryptoSnapshot {
  coins: CoinRow[];
  source: string;
  updatedAt: string;
  fetchedAt: number;
}

const CRYPTO_TTL_MS = 60_000;
let cryptoCache: CryptoSnapshot | null = null;

function slugifyId(id: string): string {
  return String(id).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
}

function baseRow(id: string, symbol: string, name: string, now: string): CoinRow {
  const cur = CURATED_BY_CGID.get(id);
  const binance = cur ? cur.binance : null;
  return {
    id,
    slug: cur ? cur.slug : slugifyId(id),
    symbol: symbol.toUpperCase(),
    name: cur ? cur.name : name,
    nameAr: cur ? cur.nameAr : name,
    nameEn: cur ? cur.name : name,
    image: null,
    category: cur ? cur.category : 'Other',
    rank: null,
    price: null,
    change24h: null,
    change7d: null,
    marketCap: null,
    volume24h: null,
    high24h: null,
    low24h: null,
    circulatingSupply: null,
    totalSupply: null,
    maxSupply: null,
    ath: null,
    athDate: null,
    atl: null,
    atlDate: null,
    binanceSymbol: binance ? `${binance}USDT` : null,
    tvSymbol: binance ? `BINANCE:${binance}USDT` : null,
    lastUpdated: now,
  };
}

async function fromCoinGecko(): Promise<CoinRow[] | null> {
  const url =
    'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=120&page=1&sparkline=false&price_change_percentage=24h,7d';
  const data = await fetchJson(url, 8000);
  if (!Array.isArray(data) || !data.length) return null;
  const now = new Date().toISOString();
  const rows: CoinRow[] = [];
  for (const c of data) {
    if (!c?.id || !isPos(c.current_price)) continue;
    const row = baseRow(String(c.id), String(c.symbol || ''), String(c.name || c.id), now);
    row.image = c.image || null;
    row.rank = num(c.market_cap_rank);
    row.price = c.current_price;
    row.change24h = num(c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h);
    row.change7d = num(c.price_change_percentage_7d_in_currency);
    row.marketCap = num(c.market_cap);
    row.volume24h = num(c.total_volume);
    row.high24h = num(c.high_24h);
    row.low24h = num(c.low_24h);
    row.circulatingSupply = num(c.circulating_supply);
    row.totalSupply = num(c.total_supply);
    row.maxSupply = num(c.max_supply);
    row.ath = num(c.ath);
    row.athDate = c.ath_date || null;
    row.atl = num(c.atl);
    row.atlDate = c.atl_date || null;
    if (!row.tvSymbol && c.symbol) {
      row.tvSymbol = null; // unknown listing; do not guess
    }
    row.lastUpdated = c.last_updated || now;
    rows.push(row);
  }
  return rows.length ? rows : null;
}

async function fromBinance(): Promise<CoinRow[] | null> {
  const data = await fetchJson('https://api.binance.com/api/v3/ticker/24hr', 8000);
  if (!Array.isArray(data) || !data.length) return null;
  const bySymbol = new Map<string, any>();
  for (const t of data) if (t?.symbol) bySymbol.set(String(t.symbol), t);
  const now = new Date().toISOString();
  const rows: CoinRow[] = [];
  for (const cur of CURATED) {
    if (!cur.binance) continue;
    const t = bySymbol.get(`${cur.binance}USDT`);
    const price = t ? parseFloat(t.lastPrice) : NaN;
    if (!t || !isPos(price)) continue;
    const row = baseRow(cur.cgId, cur.symbol, cur.name, now);
    row.price = price;
    row.change24h = num(parseFloat(t.priceChangePercent));
    row.volume24h = num(parseFloat(t.quoteVolume));
    row.high24h = num(parseFloat(t.highPrice));
    row.low24h = num(parseFloat(t.lowPrice));
    rows.push(row);
  }
  // Binance has no market cap; order by quote volume (honest proxy, rank stays null)
  rows.sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0));
  return rows.length ? rows : null;
}

async function fromCryptoCompare(): Promise<CoinRow[] | null> {
  const j = await fetchJson('https://min-api.cryptocompare.com/data/top/mktcapfull?limit=100&tsym=USD', 8000);
  if (!Array.isArray(j?.Data) || !j.Data.length) return null;
  const bySymbol = new Map(CURATED.map((c) => [c.symbol, c]));
  const now = new Date().toISOString();
  const rows: CoinRow[] = [];
  let i = 0;
  for (const item of j.Data) {
    i++;
    const info = item?.CoinInfo || {};
    const raw = item?.RAW?.USD;
    const sym = String(info.Name || '').toUpperCase();
    if (!sym || !raw || !isPos(raw.PRICE)) continue;
    const cur = bySymbol.get(sym);
    const id = cur ? cur.cgId : slugifyId(String(info.FullName || sym));
    const row = baseRow(id, sym, String(info.FullName || sym), now);
    row.image = info.ImageUrl ? `https://www.cryptocompare.com${info.ImageUrl}` : null;
    row.rank = i;
    row.price = raw.PRICE;
    row.change24h = num(raw.CHANGEPCT24HOUR);
    row.marketCap = num(raw.MKTCAP);
    row.volume24h = num(raw.TOTALVOLUME24HTO);
    row.high24h = num(raw.HIGH24HOUR);
    row.low24h = num(raw.LOW24HOUR);
    row.circulatingSupply = num(raw.CIRCULATINGSUPPLY ?? raw.SUPPLY);
    row.maxSupply = num(info.MaxSupply) && info.MaxSupply > 0 ? info.MaxSupply : null;
    rows.push(row);
  }
  return rows.length ? rows : null;
}

async function loadCrypto(): Promise<CryptoSnapshot | null> {
  if (cryptoCache && Date.now() - cryptoCache.fetchedAt < CRYPTO_TTL_MS) return cryptoCache;
  return dedupe('crypto', async () => {
    let coins: CoinRow[] | null = null;
    let source = '';
    coins = await fromCoinGecko();
    if (coins) source = 'CoinGecko';
    if (!coins) {
      coins = await fromCryptoCompare();
      if (coins) source = 'CryptoCompare';
    }
    if (!coins) {
      coins = await fromBinance();
      if (coins) source = 'Binance (24h tickers; market cap unavailable)';
    }
    if (coins) {
      // Enrich fallback rows with last known supply/ATH data from a prior CoinGecko snapshot
      if (cryptoCache && source !== 'CoinGecko') {
        const prev = new Map(cryptoCache.coins.map((c) => [c.id, c]));
        for (const c of coins) {
          const p = prev.get(c.id);
          if (!p) continue;
          c.image = c.image || p.image;
          c.circulatingSupply = c.circulatingSupply ?? p.circulatingSupply;
          c.totalSupply = c.totalSupply ?? p.totalSupply;
          c.maxSupply = c.maxSupply ?? p.maxSupply;
          c.ath = c.ath ?? p.ath;
          c.athDate = c.athDate ?? p.athDate;
          c.atl = c.atl ?? p.atl;
          c.atlDate = c.atlDate ?? p.atlDate;
          c.marketCap = c.marketCap ?? p.marketCap;
          c.rank = c.rank ?? p.rank;
        }
      }
      cryptoCache = { coins: coins.slice(0, MAX_COINS), source, updatedAt: new Date().toISOString(), fetchedAt: Date.now() };
      return cryptoCache;
    }
    return cryptoCache; // stale or null
  });
}

/** Deterministic slugs: curated list first, then cached real coins by rank; max 120. */
export function getSupportedCryptoSlugs(): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const push = (s: string) => {
    if (s && !seen.has(s) && out.length < MAX_COINS) {
      seen.add(s);
      out.push(s);
    }
  };
  for (const c of CURATED) push(c.slug);
  if (cryptoCache) {
    const extras = cryptoCache.coins
      .filter((c) => !CURATED_BY_CGID.has(c.id))
      .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9) || a.slug.localeCompare(b.slug));
    for (const c of extras) push(c.slug);
  }
  return out;
}

function resolveSlug(raw: string): { slug: string; cur?: CuratedCoin; cached?: CoinRow } | null {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return null;
  const cur = CURATED.find((c) => c.slug === s || c.cgId === s || c.symbol.toLowerCase() === s);
  if (cur) return { slug: cur.slug, cur, cached: cryptoCache?.coins.find((c) => c.id === cur.cgId) };
  const cached = cryptoCache?.coins.find((c) => c.slug === s || c.id === s || c.symbol.toLowerCase() === s);
  if (cached && getSupportedCryptoSlugs().includes(cached.slug)) return { slug: cached.slug, cached };
  return null;
}

const ALL_CATEGORIES = ['Layer 1', 'Layer 2', 'DeFi', 'Exchange', 'Stablecoins', 'AI', 'Meme', 'Payments', 'Oracle', 'Storage', 'Gaming', 'Privacy', 'Other'];

function slugCat(x: string): string {
  return String(x).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function publicRow(c: CoinRow) {
  return {
    id: c.id,
    slug: c.slug,
    symbol: c.symbol,
    name: c.name,
    nameAr: c.nameAr,
    nameEn: c.nameEn,
    image: c.image,
    logo: c.image,
    category: c.category,
    rank: c.rank,
    price: c.price,
    change24h: c.change24h,
    change7d: c.change7d,
    marketCap: c.marketCap,
    volume24h: c.volume24h,
    high24h: c.high24h,
    low24h: c.low24h,
    circulatingSupply: c.circulatingSupply,
    tvSymbol: c.tvSymbol,
  };
}

globalMarketsRouter.get('/api/markets/cryptocurrencies', async (req: Request, res: Response) => {
  try {
    const snap = await loadCrypto();
    if (!snap || !snap.coins.length) {
      return res.status(503).json({ ok: false, error: 'Cryptocurrency market data temporarily unavailable' });
    }
    const search = String(req.query.search || '').toLowerCase().trim();
    const category = String(req.query.category || '').trim();
    const sort = String(req.query.sort || 'market_cap').toLowerCase();
    const order = String(req.query.order || '').toLowerCase();
    const page = Math.max(1, parseInt(String(req.query.page || '1'), 10) || 1);
    const limit = Math.min(MAX_COINS, Math.max(1, parseInt(String(req.query.limit || '50'), 10) || 50));

    const all = snap.coins;
    let list = all.slice();
    if (category && category.toLowerCase() !== 'all') {
      list = list.filter((c) => slugCat(c.category) === slugCat(category));
    }
    if (search) {
      list = list.filter(
        (c) =>
          c.name.toLowerCase().includes(search) ||
          c.symbol.toLowerCase().includes(search) ||
          c.slug.includes(search) ||
          c.nameAr.includes(search)
      );
    }

    const keyFn: Record<string, (c: CoinRow) => number> = {
      market_cap: (c) => c.marketCap ?? -1,
      price: (c) => c.price ?? -1,
      change_24h: (c) => c.change24h ?? -Infinity,
      volume: (c) => c.volume24h ?? -1,
      volume_24h: (c) => c.volume24h ?? -1,
    };
    const key = keyFn[sort] || keyFn.market_cap;
    const baseOrder = new Map(all.map((c, i) => [c.id, i]));
    list.sort((a, b) => {
      const d = key(b) - key(a);
      if (d !== 0 && Number.isFinite(d)) return order === 'asc' ? -d : d;
      return (baseOrder.get(a.id) ?? 0) - (baseOrder.get(b.id) ?? 0);
    });

    const total = list.length;
    const start = (page - 1) * limit;
    const pageItems = list.slice(start, start + limit).map(publicRow);

    const withChange = all.filter((c) => c.change24h !== null);
    const topGainers = withChange.slice().sort((a, b) => (b.change24h as number) - (a.change24h as number)).slice(0, 5).filter((c) => (c.change24h as number) > 0).map(publicRow);
    const topLosers = withChange.slice().sort((a, b) => (a.change24h as number) - (b.change24h as number)).slice(0, 5).filter((c) => (c.change24h as number) < 0).map(publicRow);
    const mostTraded = all.filter((c) => c.volume24h !== null).sort((a, b) => (b.volume24h as number) - (a.volume24h as number)).slice(0, 5).map(publicRow);

    const present = new Set(all.map((c) => c.category));
    const categories = ALL_CATEGORIES.filter((c) => present.has(c)).map((name) => ({
      name,
      count: all.filter((c) => c.category === name).length,
    }));

    const totalMarketCap = all.reduce((s, c) => s + (c.marketCap || 0), 0);
    const totalVolume = all.reduce((s, c) => s + (c.volume24h || 0), 0);

    res.set('Cache-Control', 'public, max-age=30');
    return res.json({
      ok: true,
      coins: pageItems,
      items: pageItems,
      total,
      page,
      limit,
      pages: Math.max(1, Math.ceil(total / limit)),
      topGainers,
      topLosers,
      mostTraded,
      categories,
      summary: {
        coinsTracked: all.length,
        totalMarketCap: totalMarketCap || null,
        totalVolume24h: totalVolume || null,
      },
      stale: Date.now() - snap.fetchedAt > 10 * 60_000,
      source: snap.source,
      updatedAt: snap.updatedAt,
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to load cryptocurrencies' });
  }
});

// --- Detail: description/supply/ATH from CoinGecko coin endpoint (cached 10 min) ---
interface CoinDetailExtra {
  description: string | null;
  homepage: string | null;
  genesisDate: string | null;
  hashingAlgorithm: string | null;
  row: Partial<CoinRow>;
  fetchedAt: number;
}
const detailCache = new Map<string, CoinDetailExtra>();
const DETAIL_TTL_MS = 10 * 60_000;

async function loadDetailExtra(cgId: string): Promise<CoinDetailExtra | null> {
  const hit = detailCache.get(cgId);
  if (hit && Date.now() - hit.fetchedAt < DETAIL_TTL_MS) return hit;
  return dedupe(`detail:${cgId}`, async () => {
    const j = await fetchJson(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(cgId)}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`,
      8000
    );
    if (!j?.market_data) return hit || null;
    const md = j.market_data;
    const desc = typeof j.description?.en === 'string' ? j.description.en.replace(/<[^>]+>/g, '').trim() : '';
    const extra: CoinDetailExtra = {
      description: desc ? desc.slice(0, 1800) : null,
      homepage: Array.isArray(j.links?.homepage) ? j.links.homepage.find((h: string) => h) || null : null,
      genesisDate: j.genesis_date || null,
      hashingAlgorithm: j.hashing_algorithm || null,
      row: {
        image: j.image?.large || j.image?.small || null,
        rank: num(j.market_cap_rank),
        price: num(md.current_price?.usd),
        change24h: num(md.price_change_percentage_24h),
        change7d: num(md.price_change_percentage_7d),
        marketCap: num(md.market_cap?.usd),
        volume24h: num(md.total_volume?.usd),
        high24h: num(md.high_24h?.usd),
        low24h: num(md.low_24h?.usd),
        circulatingSupply: num(md.circulating_supply),
        totalSupply: num(md.total_supply),
        maxSupply: num(md.max_supply),
        ath: num(md.ath?.usd),
        athDate: md.ath_date?.usd || null,
        atl: num(md.atl?.usd),
        atlDate: md.atl_date?.usd || null,
      },
      fetchedAt: Date.now(),
    };
    detailCache.set(cgId, extra);
    return extra;
  });
}

// --- Chart: Binance klines, fallback CoinGecko OHLC/market_chart ---
type ChartRange = '1D' | '1W' | '1M' | '6M' | '1Y';
const RANGE_CFG: Record<ChartRange, { interval: string; limit: number; days: number }> = {
  '1D': { interval: '15m', limit: 96, days: 1 },
  '1W': { interval: '1h', limit: 168, days: 7 },
  '1M': { interval: '4h', limit: 180, days: 30 },
  '6M': { interval: '1d', limit: 180, days: 180 },
  '1Y': { interval: '1d', limit: 365, days: 365 },
};

interface Candle { time: number; open: number; high: number; low: number; close: number; volume: number | null }
const chartCache = new Map<string, { candles: Candle[]; source: string; fetchedAt: number }>();
const CHART_TTL_MS = 2 * 60_000;

async function loadChart(row: { binanceSymbol: string | null; id: string }, range: ChartRange) {
  const key = `${row.id}:${range}`;
  const hit = chartCache.get(key);
  if (hit && Date.now() - hit.fetchedAt < CHART_TTL_MS) return hit;
  return dedupe(`chart:${key}`, async () => {
    const cfg = RANGE_CFG[range];
    let candles: Candle[] = [];
    let source = '';
    if (row.binanceSymbol) {
      const k = await fetchJson(
        `https://api.binance.com/api/v3/klines?symbol=${row.binanceSymbol}&interval=${cfg.interval}&limit=${cfg.limit}`,
        6000
      );
      if (Array.isArray(k)) {
        candles = k
          .map((x: any[]) => ({
            time: Number(x[0]),
            open: parseFloat(x[1]),
            high: parseFloat(x[2]),
            low: parseFloat(x[3]),
            close: parseFloat(x[4]),
            volume: num(parseFloat(x[5])),
          }))
          .filter((c) => isPos(c.close) && isPos(c.open) && isPos(c.high) && isPos(c.low));
        if (candles.length >= 2) source = `Binance klines ${row.binanceSymbol} ${cfg.interval}`;
        else candles = [];
      }
    }
    if (!candles.length) {
      const d = cfg.days <= 1 ? 1 : cfg.days <= 7 ? 7 : cfg.days <= 30 ? 30 : cfg.days <= 90 ? 90 : cfg.days <= 180 ? 180 : 365;
      const o = await fetchJson(`https://api.coingecko.com/api/v3/coins/${encodeURIComponent(row.id)}/ohlc?vs_currency=usd&days=${d}`, 7000);
      if (Array.isArray(o)) {
        candles = o
          .map((x: any[]) => ({ time: Number(x[0]), open: Number(x[1]), high: Number(x[2]), low: Number(x[3]), close: Number(x[4]), volume: null }))
          .filter((c) => isPos(c.close) && isPos(c.open) && isPos(c.high) && isPos(c.low));
        if (candles.length >= 2) source = `CoinGecko OHLC (${d}d)`;
        else candles = [];
      }
    }
    if (candles.length) {
      const entry = { candles, source, fetchedAt: Date.now() };
      chartCache.set(key, entry);
      return entry;
    }
    return hit || null; // stale real data if any; otherwise null (never invented)
  });
}

function buildFaqs(c: CoinRow) {
  const fmt = (n: number | null) =>
    n === null ? null : n >= 1 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 }) : n.toPrecision(4);
  const faqs: Array<{ q: string; a: string; qAr: string; aAr: string }> = [];
  if (c.price !== null) {
    faqs.push({
      q: `What is the current price of ${c.name} (${c.symbol})?`,
      a: `${c.name} is trading at about $${fmt(c.price)} USD${c.change24h !== null ? `, with a 24-hour change of ${c.change24h.toFixed(2)}%` : ''}.`,
      qAr: `كم سعر ${c.nameAr} (${c.symbol}) الآن؟`,
      aAr: `يتداول ${c.nameAr} عند نحو $${fmt(c.price)} دولار${c.change24h !== null ? ` بتغير خلال 24 ساعة بلغ ${c.change24h.toFixed(2)}%` : ''}.`,
    });
  }
  if (c.rank !== null && c.marketCap !== null) {
    faqs.push({
      q: `What is the market cap of ${c.name}?`,
      a: `${c.name} ranks #${c.rank} by market capitalization at roughly $${fmt(c.marketCap)} USD.`,
      qAr: `ما القيمة السوقية لـ ${c.nameAr}؟`,
      aAr: `يحتل ${c.nameAr} المرتبة #${c.rank} من حيث القيمة السوقية بنحو $${fmt(c.marketCap)} دولار.`,
    });
  }
  if (c.circulatingSupply !== null) {
    faqs.push({
      q: `What is the circulating supply of ${c.symbol}?`,
      a: `About ${fmt(c.circulatingSupply)} ${c.symbol} are in circulation${c.maxSupply ? `, out of a maximum supply of ${fmt(c.maxSupply)}` : c.totalSupply ? ` out of a total supply of ${fmt(c.totalSupply)}` : ''}.`,
      qAr: `ما المعروض المتداول من ${c.symbol}؟`,
      aAr: `يبلغ المعروض المتداول نحو ${fmt(c.circulatingSupply)} ${c.symbol}${c.maxSupply ? ` من أصل حد أقصى ${fmt(c.maxSupply)}` : ''}.`,
    });
  }
  if (c.ath !== null) {
    faqs.push({
      q: `What is the all-time high of ${c.name}?`,
      a: `${c.name}'s all-time high is $${fmt(c.ath)} USD${c.athDate ? ` (${c.athDate.slice(0, 10)})` : ''}.`,
      qAr: `ما أعلى سعر تاريخي لـ ${c.nameAr}؟`,
      aAr: `أعلى سعر تاريخي لـ ${c.nameAr} هو $${fmt(c.ath)} دولار${c.athDate ? ` (${c.athDate.slice(0, 10)})` : ''}.`,
    });
  }
  faqs.push({
    q: 'Is this investment advice?',
    a: 'No. Prices are informational, sourced from public market feeds, and cryptocurrencies are highly volatile.',
    qAr: 'هل هذه نصيحة استثمارية؟',
    aAr: 'لا. الأسعار للاطلاع فقط من مصادر سوق عامة، والعملات الرقمية شديدة التقلب.',
  });
  return faqs;
}

globalMarketsRouter.get('/api/markets/cryptocurrencies/:slug', async (req: Request, res: Response) => {
  try {
    // Make sure the cache is warm so extras (non-curated top coins) resolve
    const snap = await loadCrypto();
    const resolved = resolveSlug(String(req.params.slug || ''));
    if (!resolved) return res.status(404).json({ ok: false, error: 'Unsupported cryptocurrency' });

    const cur = resolved.cur;
    const id = cur ? cur.cgId : (resolved.cached as CoinRow).id;
    const cachedRow = snap?.coins.find((c) => c.id === id);
    const extra = await loadDetailExtra(id);

    const now = new Date().toISOString();
    const coin: CoinRow = cachedRow
      ? { ...cachedRow }
      : baseRow(id, cur ? cur.symbol : (resolved.cached as CoinRow).symbol, cur ? cur.name : (resolved.cached as CoinRow).name, now);
    if (extra) {
      for (const [k, v] of Object.entries(extra.row)) {
        if (v !== null && v !== undefined && ((coin as any)[k] === null || (coin as any)[k] === undefined)) (coin as any)[k] = v;
      }
      if (!coin.image && extra.row.image) coin.image = extra.row.image;
    }

    if (coin.price === null) {
      return res.status(503).json({ ok: false, error: 'Live price for this cryptocurrency is temporarily unavailable' });
    }

    const rangeQ = String(req.query.range || '1M').toUpperCase();
    const range = (['1D', '1W', '1M', '6M', '1Y'].includes(rangeQ) ? rangeQ : '1M') as ChartRange;
    const chart = await loadChart({ binanceSymbol: coin.binanceSymbol, id }, range);

    const similar = (snap?.coins || [])
      .filter((c) => c.id !== id && c.category === coin.category && c.price !== null)
      .sort((a, b) => (a.rank ?? 1e9) - (b.rank ?? 1e9))
      .slice(0, 6);
    const similarCoins = (similar.length
      ? similar
      : (snap?.coins || []).filter((c) => c.id !== id).slice(0, 6)
    ).map(publicRow);

    const description =
      extra?.description ||
      `${coin.name} (${coin.symbol}) is a ${coin.category === 'Other' ? 'digital asset' : `${coin.category} cryptocurrency`} tracked by GoldPulse Live using public market data feeds.`;

    res.set('Cache-Control', 'public, max-age=30');
    const candlesOut = chart ? chart.candles : [];
    const coinOut = {
        ...publicRow(coin),
        supply: {
          circulating: coin.circulatingSupply,
          total: coin.totalSupply,
          max: coin.maxSupply,
        },
        ath: { price: coin.ath, date: coin.athDate },
        atl: { price: coin.atl, date: coin.atlDate },
        binanceSymbol: coin.binanceSymbol,
        description,
        descriptionSource: extra?.description ? 'CoinGecko' : 'generated-from-metadata',
        homepage: extra?.homepage || null,
        genesisDate: extra?.genesisDate || null,
        hashingAlgorithm: extra?.hashingAlgorithm || null,
    };
    return res.json({
      ok: true,
      coin: coinOut,
      ...publicRow(coin),
      circulatingSupply: coin.circulatingSupply,
      totalSupply: coin.totalSupply,
      maxSupply: coin.maxSupply,
      ath: coin.ath,
      atl: coin.atl,
      athDate: coin.athDate,
      atlDate: coin.atlDate,
      description: coinOut.description,
      history: candlesOut,
      ohlcv: candlesOut,
      news: [],
      chart: {
        range,
        available: !!chart,
        candles: chart ? chart.candles : [],
        points: chart ? chart.candles.map((c) => ({ time: c.time, price: c.close })) : [],
        source: chart ? chart.source : null,
        message: chart ? undefined : 'Historical chart data is temporarily unavailable from free providers.',
      },
      similarCoins,
      faqs: buildFaqs(coin),
      meta: {
        title: `${coin.name} (${coin.symbol}) Price Today | نبض الذهب مباشر`,
        canonicalPath: `/cryptocurrencies/${resolved.slug}`,
        robots: 'index,follow',
      },
      stale: snap ? Date.now() - snap.fetchedAt > 10 * 60_000 : true,
      source: snap?.source || 'unknown',
      updatedAt: snap?.updatedAt || now,
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to load cryptocurrency' });
  }
});

// ---------------------------------------------------------------------------
// Silver spot (XAG/USD) for Currency + Gold/Silver Pair Endpoints
// ---------------------------------------------------------------------------
interface SilverSpot {
  price: number;
  source: string;
  fetchedAt: number;
}
const SILVER_TTL_MS = 15_000;
let silverCache: SilverSpot | null = null;

async function loadSilverSpot(): Promise<SilverSpot | null> {
  if (silverCache && Date.now() - silverCache.fetchedAt < SILVER_TTL_MS) return silverCache;
  return dedupe('silver', async () => {
    let price = 0;
    let source = '';

    const sq = await fetchJson('https://forex-data-feed.swissquote.com/public-quotes/bboquotes/instrument/XAG/USD', 3500);
    const sqProfile = Array.isArray(sq) ? sq[0]?.spreadProfilePrices?.[0] : null;
    if (sqProfile && isPos(sqProfile.bid) && isPos(sqProfile.ask) && sqProfile.ask >= sqProfile.bid) {
      price = Number(((sqProfile.bid + sqProfile.ask) * 0.5).toFixed(3));
      source = 'Swissquote Interbank Spot XAG/USD';
    }

    if (!price && process.env.GOLDAPI_KEY) {
      const j = await fetchJson('https://www.goldapi.io/api/XAG/USD', 3500, { 'x-access-token': process.env.GOLDAPI_KEY });
      if (isPos(j?.price)) {
        price = Number(j.price.toFixed(3));
        source = 'GoldAPI.io XAG/USD';
      }
    }

    if (!price) {
      const ga = await fetchJson('https://api.gold-api.com/price/XAG', 3500);
      if (isPos(ga?.price)) {
        price = Number(ga.price.toFixed(3));
        source = 'Gold-API Spot XAG/USD';
      }
    }

    if (price) {
      silverCache = { price, source, fetchedAt: Date.now() };
      return silverCache;
    }
    return silverCache;
  });
}

// ---------------------------------------------------------------------------
// Dedicated Gold-Anchored Currency Pair Endpoint (USD/EGP, USD/SAR, USD/AED)
// ---------------------------------------------------------------------------
interface FxGoldPairMeta {
  slug: string;
  pair: string;
  base: string;
  quote: string;
  yahooSymbol: string;
  countrySlug: string;
  countryAr: string;
  countryEn: string;
  currencyAr: string;
  currencyEn: string;
  isPegged: boolean;
  regimeAr: string;
  regimeEn: string;
  fxDriversAr: string[];
  fxDriversEn: string[];
}

const FX_GOLD_PAIR_CATALOG: Record<string, FxGoldPairMeta> = {
  'usd-egp': {
    slug: 'usd-egp',
    pair: 'USD/EGP',
    base: 'USD',
    quote: 'EGP',
    yahooSymbol: 'EGP=X',
    countrySlug: 'egypt',
    countryAr: 'مصر',
    countryEn: 'Egypt',
    currencyAr: 'الجنيه المصري',
    currencyEn: 'Egyptian Pound',
    isPegged: false,
    regimeAr: 'سعر صرف مرن تحدده آليات العرض والطلب في السوق المصرفية تحت إشراف البنك المركزي المصري (CBE).',
    regimeEn: 'Market-determined flexible exchange rate regime overseen by the Central Bank of Egypt (CBE).',
    fxDriversAr: [
      'سعر أوقية الذهب العالمية (XAU/USD) وتغيرات العوائد الأمريكية',
      'سعر صرف الدولار مقابل الجنيه في البنوك الرسمية المصرية',
      'الفجوة أو التوازن بين الطلب المحلي على السبائك والجنيهات الذهبية والتسعير العالمي'
    ],
    fxDriversEn: [
      'Global XAU/USD spot price and US Treasury yield shifts',
      'Official USD/EGP exchange rate across Egyptian commercial banks',
      'Domestic physical bullion & 21K gold pound demand relative to import parity'
    ],
  },
  'usd-sar': {
    slug: 'usd-sar',
    pair: 'USD/SAR',
    base: 'USD',
    quote: 'SAR',
    yahooSymbol: 'SAR=X',
    countrySlug: 'saudi-arabia',
    countryAr: 'السعودية',
    countryEn: 'Saudi Arabia',
    currencyAr: 'الريال السعودي',
    currencyEn: 'Saudi Riyal',
    isPegged: true,
    regimeAr: 'ربط رسمي مستقر للريال السعودي مع الدولار الأمريكي (~3.75 ريال) بإشراف البنك المركزي السعودي (ساما).',
    regimeEn: 'Official Saudi Riyal peg to the US Dollar (~3.75 SAR/USD) maintained by the Saudi Central Bank (SAMA).',
    fxDriversAr: [
      'استقرار ربط الريال بالدولار يجعل سعر الذهب بالريال انعكاسًا شبه مباشر لتحرك XAU/USD عالميًا',
      'سياسات الاحتياطي الفيدرالي الأمريكي ومعدل الفائدة المرجعية المتناغمة مع ساما',
      'الموسمية المحلية للمجوهرات والسبائك وتكلفة المصنعية وضريبة القيمة المضافة حسب العيار'
    ],
    fxDriversEn: [
      'Stable USD peg ensures SAR gold prices closely mirror global XAU/USD spot movements',
      'Federal Reserve interest rate path mirrored by SAMA monetary policy',
      'Local retail bullion & jewelry seasonality, making fees, and applicable VAT rules'
    ],
  },
  'usd-aed': {
    slug: 'usd-aed',
    pair: 'USD/AED',
    base: 'USD',
    quote: 'AED',
    yahooSymbol: 'AED=X',
    countrySlug: 'uae',
    countryAr: 'الإمارات',
    countryEn: 'United Arab Emirates',
    currencyAr: 'الدرهم الإماراتي',
    currencyEn: 'UAE Dirham',
    isPegged: true,
    regimeAr: 'ربط رسمي مستقر للدرهم الإماراتي مع الدولار الأمريكي (~3.6725 درهم) بإشراف مصرف الإمارات المركزي.',
    regimeEn: 'Official UAE Dirham peg to the US Dollar (~3.6725 AED/USD) overseen by the Central Bank of the UAE (CBUAE).',
    fxDriversAr: [
      'ثبات ربط الدرهم بالدولار ينقل تحركات الأوقية العالمية مباشرة إلى سوق الذهب في دبي وأبوظبي',
      'نشاط مركز دبي للسلع المتعددة (DMCC) وسوق الذهب التقليدي في التداول الإقليمي للسبائك',
      'فوارق المصنعية والسبائك الاستثمارية الخالصة مقارنة بالمجوهرات المصاغة'
    ],
    fxDriversEn: [
      'Fixed USD peg transmits global XAU/USD fluctuations directly into Dubai & Abu Dhabi gold benchmarks',
      'Dubai Multi Commodities Centre (DMCC) and regional physical bullion wholesale liquidity',
      'Workmanship fee spreads between investment-grade 24K bars and crafted jewelry'
    ],
  },
};

globalMarketsRouter.get('/api/markets/fx-gold-pair/:pairSlug', async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.pairSlug || '').trim().toLowerCase();
    const meta = FX_GOLD_PAIR_CATALOG[slug];
    if (!meta) {
      return res.status(404).json({ ok: false, error: 'Unsupported FX-gold pair slug' });
    }

    const [fx, gold, silver] = await Promise.all([loadFxRates(), loadGoldSpot(), loadSilverSpot()]);
    const rawRate = fx.rates[meta.quote];
    const fxRate = isPos(rawRate) ? Number(rawRate.toFixed(4)) : 0;
    const fxIsLive = fx.liveCurrencies.includes(meta.quote);

    const goldOunceUsd = gold && isPos(gold.price) ? Number(gold.price.toFixed(2)) : null;
    const silverOunceUsd = silver && isPos(silver.price) ? Number(silver.price.toFixed(3)) : null;
    const goldGram24Usd = goldOunceUsd !== null ? goldOunceUsd / OUNCE_GRAMS : null;
    const silverGram999Usd = silverOunceUsd !== null ? silverOunceUsd / OUNCE_GRAMS : null;

    const round2 = (v: number | null) => (v !== null && Number.isFinite(v) ? Number(v.toFixed(2)) : null);
    const goldGram24Local = goldGram24Usd !== null && fxRate > 0 ? round2(goldGram24Usd * fxRate) : null;
    const goldGram21Local = goldGram24Local !== null ? round2(goldGram24Local * (21 / 24)) : null;
    const goldGram18Local = goldGram24Local !== null ? round2(goldGram24Local * (18 / 24)) : null;
    const goldPound8g21Local = goldGram21Local !== null ? round2(goldGram21Local * 8) : null;
    const goldOunceLocal = goldOunceUsd !== null && fxRate > 0 ? round2(goldOunceUsd * fxRate) : null;
    const silverGram999Local = silverGram999Usd !== null && fxRate > 0 ? round2(silverGram999Usd * fxRate) : null;

    const sensitivityPcts = [-2, -1, 0, 1, 2];
    const sensitivityTable = sensitivityPcts.map((pct) => {
      const simFx = fxRate > 0 ? Number((fxRate * (1 + pct / 100)).toFixed(4)) : 0;
      const g24 = goldGram24Usd !== null && simFx > 0 ? round2(goldGram24Usd * simFx) : null;
      const g21 = g24 !== null ? round2(g24 * (21 / 24)) : null;
      const g18 = g24 !== null ? round2(g24 * (18 / 24)) : null;
      const pound = g21 !== null ? round2(g21 * 8) : null;
      return {
        fxChangePct: pct,
        fxRate: simFx,
        goldGram24Local: g24,
        goldGram21Local: g21,
        goldGram18Local: g18,
        goldPound8g21Local: pound,
      };
    });

    res.set('Cache-Control', 'public, max-age=30');
    return res.json({
      ok: true,
      pairMeta: meta,
      fxRate,
      fxIsLive,
      fxSource: fx.source,
      fxUpdatedAt: fx.updatedAt,
      metals: {
        goldOunceUsd,
        silverOunceUsd,
        goldSource: gold?.source || null,
        silverSource: silver?.source || null,
        goldOunceLocal,
        goldGram24Local,
        goldGram21Local,
        goldGram18Local,
        goldPound8g21Local,
        silverGram999Local,
      },
      sensitivityTable,
      taxDisclaimerAr: TAX_DISCLAIMER,
      taxDisclaimerEn: 'Spot parity estimates exclude local craftsmanship fees (making charges), dealer premiums, and statutory taxes.',
      countryGoldApiPath: `/api/markets/gold-country/${meta.countrySlug}`,
      updatedAt: new Date().toISOString(),
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to load FX-gold pair data' });
  }
});

// ---------------------------------------------------------------------------
// Annual Historical Gold Price Archive (Genuine Yahoo Monthly Series Only)
// ---------------------------------------------------------------------------
interface MonthlyCandleMap {
  [ym: string]: number;
}

interface AnnualGoldRow {
  year: number;
  monthsObserved: number;
  openUsd: number;
  closeUsd: number;
  highUsd: number;
  lowUsd: number;
  avgUsd: number;
  gram24AvgUsd: number;
  gram24CloseUsd: number;
  gram21CloseUsd: number;
  openLocal: number;
  closeLocal: number;
  highLocal: number;
  lowLocal: number;
  avgLocal: number;
  gram24AvgLocal: number;
  gram24CloseLocal: number;
  gram21AvgLocal: number;
  gram21CloseLocal: number;
  avgFxRate: number;
  closeFxRate: number;
  yoyUsdChangePct: number | null;
  yoyLocalChangePct: number | null;
}

interface AnnualGoldCachePayload {
  key: string;
  countrySlug: string;
  currencyCode: string;
  yahooFxSymbol: string | null;
  coverageStartYear: number | null;
  coverageEndYear: number | null;
  yearsCount: number;
  annualSeries: AnnualGoldRow[];
  source: string;
  methodologyAr: string;
  methodologyEn: string;
  updatedAt: string;
  fetchedAt: number;
}

const ANNUAL_HISTORY_TTL_MS = 12 * 3600_000;
const annualHistoryMemoryCache = new Map<string, AnnualGoldCachePayload>();

async function readAnnualHistoryFileCache(): Promise<Record<string, AnnualGoldCachePayload>> {
  try {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.join(process.cwd(), 'src', 'data', 'gold_annual_history_cache.json');
    if (!fs.existsSync(filePath)) return {};
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function writeAnnualHistoryFileCache(store: Record<string, AnnualGoldCachePayload>): Promise<void> {
  try {
    const fs = await import('fs');
    const path = await import('path');
    const filePath = path.join(process.cwd(), 'src', 'data', 'gold_annual_history_cache.json');
    fs.writeFileSync(filePath, JSON.stringify(store, null, 2), 'utf-8');
  } catch {
    // Non-fatal cache write error
  }
}

async function fetchYahooMonthlyCandles(symbol: string): Promise<{ months: MonthlyCandleMap; symbol: string } | null> {
  const encoded = encodeURIComponent(symbol);
  const urls = [
    `https://query1.finance.yahoo.com/v8/finance/chart/${encoded}?range=max&interval=1mo`,
    `https://query2.finance.yahoo.com/v8/finance/chart/${encoded}?range=max&interval=1mo`,
  ];

  for (const url of urls) {
    const json = await fetchJson(url, 8000);
    const result = json?.chart?.result?.[0];
    const timestamps = result?.timestamp;
    const adjClose = result?.indicators?.adjclose?.[0]?.adjclose;
    const rawClose = result?.indicators?.quote?.[0]?.close;
    if (!Array.isArray(timestamps) || !timestamps.length) continue;

    const months: MonthlyCandleMap = {};
    for (let i = 0; i < timestamps.length; i++) {
      const ts = timestamps[i];
      const val = isPos(adjClose?.[i]) ? adjClose[i] : isPos(rawClose?.[i]) ? rawClose[i] : null;
      if (!ts || !isPos(val)) continue;
      const d = new Date(ts * 1000);
      if (Number.isNaN(d.getTime())) continue;
      const ym = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
      months[ym] = Number(val);
    }
    if (Object.keys(months).length > 0) {
      return { months, symbol };
    }
  }
  return null;
}

async function buildAnnualGoldArchive(countrySlugInput?: string): Promise<AnnualGoldCachePayload | { error: string; status: number }> {
  const normalizedSlug = String(countrySlugInput || 'global').trim().toLowerCase() || 'global';
  const isGlobal = normalizedSlug === 'global';
  const country = isGlobal
    ? null
    : ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === normalizedSlug || c.currencyCode.toLowerCase() === normalizedSlug) || null;

  if (!isGlobal && !country) {
    return { error: 'Country not found for historical gold archive', status: 404 };
  }

  const key = isGlobal ? 'global' : country!.slug;
  const mem = annualHistoryMemoryCache.get(key);
  if (mem && Date.now() - mem.fetchedAt < ANNUAL_HISTORY_TTL_MS) {
    return mem;
  }

  const fileStore = await readAnnualHistoryFileCache();
  const fileCached = fileStore[key];
  if (fileCached && Date.now() - fileCached.fetchedAt < ANNUAL_HISTORY_TTL_MS && Array.isArray(fileCached.annualSeries) && fileCached.annualSeries.length > 0) {
    annualHistoryMemoryCache.set(key, fileCached);
    return fileCached;
  }

  return dedupe(`annual-gold-${key}`, async () => {
    const currencyCode = isGlobal ? 'USD' : country!.currencyCode.toUpperCase();
    const yahooFxSymbol = currencyCode === 'USD' ? null : `${currencyCode}=X`;

    const [goldSeries, fxSeries] = await Promise.all([
      fetchYahooMonthlyCandles('GC=F'),
      yahooFxSymbol ? fetchYahooMonthlyCandles(yahooFxSymbol) : Promise.resolve(null),
    ]);

    if (!goldSeries) {
      if (fileCached && Array.isArray(fileCached.annualSeries) && fileCached.annualSeries.length > 0) {
        return fileCached;
      }
      return { error: 'Historical Yahoo Finance gold feed temporarily unavailable', status: 503 };
    }

    if (yahooFxSymbol && !fxSeries) {
      if (fileCached && Array.isArray(fileCached.annualSeries) && fileCached.annualSeries.length > 0) {
        return fileCached;
      }
      return { error: `Historical Yahoo Finance FX feed (${yahooFxSymbol}) temporarily unavailable`, status: 503 };
    }

    // Align strictly by observed YYYY-MM where both XAU futures (GC=F) and currency series exist.
    const byYear = new Map<number, { ym: string; usd: number; fx: number; local: number }[]>();
    const sortedYms = Object.keys(goldSeries.months).sort();
    for (const ym of sortedYms) {
      const usdPrice = goldSeries.months[ym];
      const fxRate = yahooFxSymbol ? fxSeries!.months[ym] : 1;
      if (!isPos(usdPrice) || !isPos(fxRate)) continue;
      const yr = Number(ym.slice(0, 4));
      if (!Number.isInteger(yr)) continue;
      const list = byYear.get(yr) || [];
      list.push({ ym, usd: usdPrice, fx: fxRate, local: usdPrice * fxRate });
      byYear.set(yr, list);
    }

    const r2Local = (v: number) => Number(v.toFixed(2));
    const r4Fx = (v: number) => Number(v.toFixed(4));
    const yearsAsc = Array.from(byYear.keys()).sort((a, b) => a - b);
    const ascendingRows: AnnualGoldRow[] = [];

    for (let idx = 0; idx < yearsAsc.length; idx++) {
      const year = yearsAsc[idx];
      const pts = byYear.get(year) || [];
      if (pts.length < 1) continue;

      pts.sort((a, b) => a.ym.localeCompare(b.ym));
      const openUsd = r2Local(pts[0].usd);
      const closeUsd = r2Local(pts[pts.length - 1].usd);
      const highUsd = r2Local(Math.max(...pts.map((p) => p.usd)));
      const lowUsd = r2Local(Math.min(...pts.map((p) => p.usd)));
      const avgUsd = r2Local(pts.reduce((acc, p) => acc + p.usd, 0) / pts.length);

      const openLocal = r2Local(pts[0].local);
      const closeLocal = r2Local(pts[pts.length - 1].local);
      const highLocal = r2Local(Math.max(...pts.map((p) => p.local)));
      const lowLocal = r2Local(Math.min(...pts.map((p) => p.local)));
      const avgLocal = r2Local(pts.reduce((acc, p) => acc + p.local, 0) / pts.length);

      const avgFxRate = r4Fx(pts.reduce((acc, p) => acc + p.fx, 0) / pts.length);
      const closeFxRate = r4Fx(pts[pts.length - 1].fx);

      const gram24AvgUsd = r2Local(avgUsd / OUNCE_GRAMS);
      const gram24CloseUsd = r2Local(closeUsd / OUNCE_GRAMS);
      const gram21CloseUsd = r2Local(gram24CloseUsd * (21 / 24));

      const gram24AvgLocal = r2Local(avgLocal / OUNCE_GRAMS);
      const gram24CloseLocal = r2Local(closeLocal / OUNCE_GRAMS);
      const gram21AvgLocal = r2Local(gram24AvgLocal * (21 / 24));
      const gram21CloseLocal = r2Local(gram24CloseLocal * (21 / 24));

      const prev = ascendingRows.length > 0 ? ascendingRows[ascendingRows.length - 1] : null;
      const isConsecutive = prev !== null && prev.year === year - 1;
      const yoyUsdChangePct =
        isConsecutive && prev!.closeUsd > 0 ? r2Local(((closeUsd - prev!.closeUsd) / prev!.closeUsd) * 100) : null;
      const yoyLocalChangePct =
        isConsecutive && prev!.closeLocal > 0 ? r2Local(((closeLocal - prev!.closeLocal) / prev!.closeLocal) * 100) : null;

      ascendingRows.push({
        year,
        monthsObserved: pts.length,
        openUsd,
        closeUsd,
        highUsd,
        lowUsd,
        avgUsd,
        gram24AvgUsd,
        gram24CloseUsd,
        gram21CloseUsd,
        openLocal,
        closeLocal,
        highLocal,
        lowLocal,
        avgLocal,
        gram24AvgLocal,
        gram24CloseLocal,
        gram21AvgLocal,
        gram21CloseLocal,
        avgFxRate,
        closeFxRate,
        yoyUsdChangePct,
        yoyLocalChangePct,
      });
    }

    const annualSeries = [...ascendingRows].sort((a, b) => b.year - a.year);
    const payload: AnnualGoldCachePayload = {
      key,
      countrySlug: isGlobal ? 'global' : country!.slug,
      currencyCode,
      yahooFxSymbol,
      coverageStartYear: ascendingRows.length > 0 ? ascendingRows[0].year : null,
      coverageEndYear: ascendingRows.length > 0 ? ascendingRows[ascendingRows.length - 1].year : null,
      yearsCount: annualSeries.length,
      annualSeries,
      source: yahooFxSymbol
        ? `Yahoo Finance Monthly Series (GC=F & ${yahooFxSymbol})`
        : 'Yahoo Finance Monthly Series (GC=F)',
      methodologyAr: yahooFxSymbol
        ? `يتم احتساب كل سنة فقط من الأشهر التاريخية المشتركة المتوفرة فعليًا في بيانات أوقية الذهب العالمية (GC=F) وسعر الصرف (${yahooFxSymbol}) دون أي تقدير أو تعويض للسنوات السابقة لبداية السلسلة.`
        : 'يتم احتساب كل سنة مباشرة من بيانات الإغلاق الشهرية الفعلية لعقود الذهب العالمية (GC=F) بالدولار الأمريكي دون أي بيانات مقدّرة.',
      methodologyEn: yahooFxSymbol
        ? `Each annual row is aggregated strictly from overlapping historical monthly candles observed in both Yahoo Finance GC=F (USD/oz) and ${yahooFxSymbol}, with zero fabricated or extrapolated pre-series years.`
        : 'Each annual row is aggregated strictly from observed Yahoo Finance monthly closing candles for GC=F (USD/oz) with zero fabricated or extrapolated estimates.',
      updatedAt: new Date().toISOString(),
      fetchedAt: Date.now(),
    };

    annualHistoryMemoryCache.set(key, payload);
    fileStore[key] = payload;
    await writeAnnualHistoryFileCache(fileStore);
    return payload;
  });
}

globalMarketsRouter.get('/api/markets/gold-annual-history', async (_req: Request, res: Response) => {
  try {
    const out = await buildAnnualGoldArchive('global');
    if ('error' in out) {
      return res.status(out.status).json({ ok: false, error: out.error });
    }
    res.set('Cache-Control', 'public, max-age=3600');
    return res.json({ ok: true, ...out });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to build global annual gold history' });
  }
});

globalMarketsRouter.get('/api/markets/gold-annual-history/:countrySlug', async (req: Request, res: Response) => {
  try {
    const slug = String(req.params.countrySlug || '').trim().toLowerCase();
    const out = await buildAnnualGoldArchive(slug);
    if ('error' in out) {
      return res.status(out.status).json({ ok: false, error: out.error });
    }
    const country = ALL_COUNTRIES.find((c) => c.slug.toLowerCase() === out.countrySlug) || null;
    res.set('Cache-Control', 'public, max-age=3600');
    return res.json({
      ok: true,
      country: country
        ? {
            slug: country.slug,
            nameAr: country.nameAr,
            nameEn: country.nameEn,
            currencyCode: country.currencyCode,
            currencyNameAr: country.currencyNameAr,
            currencyNameEn: country.currencyNameEn,
          }
        : null,
      ...out,
    });
  } catch (e: any) {
    return res.status(500).json({ ok: false, error: e?.message || 'Failed to build country annual gold history' });
  }
});
