import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.PREVIEW_EXPORT_SERVER_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const OUT_DIR = path.resolve(process.cwd(), 'public', 'preview-data');
const HISTORY_DIR = path.join(OUT_DIR, 'history');

const SNAPSHOT_ENDPOINTS = [
  ['egypt-local-gold.json', '/api/markets/egypt-local-gold'],
  ['metals.json', '/api/markets/metals'],
  ['fx-rates.json', '/api/markets/fx-rates'],
  ['gold-direction-analysis.json', '/api/markets/gold-direction-analysis'],
  ['technical-summary.json', '/api/markets/technical-summary?symbol=XAU%2FUSD&timeframe=4H'],
  ['history-xau.json', '/api/markets/history?symbol=XAU%2FUSD&range=1M&unit=ounce'],
  ['indices.json', '/api/markets/indices'],
  ['crypto.json', '/api/markets/crypto'],
  ['cryptocurrencies.json', '/api/markets/cryptocurrencies?limit=120&sort=market_cap'],
  ['news-feed.json', '/api/news/feed'],
  ['encyclopedia-categories.json', '/api/encyclopedia/categories'],
  ['encyclopedia-articles.json', '/api/encyclopedia/articles?limit=100'],
  ['runtime-config.json', '/api/platform/runtime-config'],
  ['feature-flags.json', '/api/public/feature-flags'],
  ['community-feed.json', '/api/community/feed?limit=20&tab=for_you'],
  ['sagha-home.json', '/api/sagha/home'],
  ['calendar.json', '/api/markets/calendar'],
];

const HISTORY_MATRIX = [
  ['XAU/USD', 'xau-usd', 'ounce'],
  ['XAG/USD', 'xag-usd', 'ounce'],
  ['BTC/USD', 'btc-usd', 'unit'],
  ['EUR/USD', 'eur-usd', 'unit'],
  ['USD/EGP', 'usd-egp', 'unit'],
  ['USOIL', 'usoil', 'unit'],
  ['NAS100', 'nas100', 'unit'],
];

const HISTORY_RANGES = ['1D', '1W', '1M', '6M', '1Y', 'ALL'];

async function fetchJson(endpoint) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.json();
}

async function fetchHistoryWithFallback(symbol, range, unit) {
  const tryRanges = [range, ...(range === '1D' ? ['1W', '1M'] : range === '1W' ? ['1M'] : ['1M', '1Y'])];
  for (const r of tryRanges) {
    try {
      const qs = new URLSearchParams({ symbol, range: r, currency: 'USD', unit });
      const data = await fetchJson(`/api/markets/history?${qs.toString()}`);
      if (data?.success && Array.isArray(data.points) && data.points.length >= 2) {
        return { ...data, requestedRange: range };
      }
    } catch {
      // try fallback range
    }
  }
  return null;
}

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.mkdirSync(HISTORY_DIR, { recursive: true });
  let failed = 0;

  for (const [filename, endpoint] of SNAPSHOT_ENDPOINTS) {
    const outPath = path.join(OUT_DIR, filename);
    try {
      const parsed = await fetchJson(endpoint);
      const text = JSON.stringify(parsed);
      fs.writeFileSync(outPath, text);
      const sizeKb = (Buffer.byteLength(text, 'utf8') / 1024).toFixed(1);
      console.log(`Exported ${filename} (${sizeKb} KB)`);
    } catch (err) {
      failed += 1;
      console.error(`Failed ${filename} from ${endpoint}:`, err?.message || err);
    }
  }

  for (const [symbol, symSlug, unit] of HISTORY_MATRIX) {
    for (const range of HISTORY_RANGES) {
      const outName = `${symSlug}-${range.toLowerCase()}.json`;
      const outPath = path.join(HISTORY_DIR, outName);
      try {
        const data = await fetchHistoryWithFallback(symbol, range, unit);
        if (!data) {
          throw new Error(`No points returned for ${symbol} ${range}`);
        }
        const text = JSON.stringify(data);
        fs.writeFileSync(outPath, text);
        console.log(`Exported history/${outName} (${data.points.length} pts, ${data.source})`);
      } catch (err) {
        failed += 1;
        console.error(`Failed history/${outName}:`, err?.message || err);
      }
    }
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

run();
