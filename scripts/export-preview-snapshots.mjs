import fs from 'node:fs';
import path from 'node:path';

const BASE_URL = (process.env.PREVIEW_EXPORT_SERVER_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const OUT_DIR = path.resolve(process.cwd(), 'public', 'preview-data');

const SNAPSHOT_ENDPOINTS = [
  ['egypt-local-gold.json', '/api/markets/egypt-local-gold'],
  ['metals.json', '/api/markets/metals'],
  ['fx-rates.json', '/api/markets/fx-rates'],
  ['gold-direction-analysis.json', '/api/markets/gold-direction-analysis'],
  ['technical-summary.json', '/api/markets/technical-summary?symbol=XAU%2FUSD&timeframe=1H'],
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
];

async function run() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  let failed = 0;

  for (const [filename, endpoint] of SNAPSHOT_ENDPOINTS) {
    const targetUrl = `${BASE_URL}${endpoint}`;
    const outPath = path.join(OUT_DIR, filename);
    try {
      const res = await fetch(targetUrl, {
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const text = await res.text();
      const parsed = JSON.parse(text);
      fs.writeFileSync(outPath, JSON.stringify(parsed));
      const sizeKb = (Buffer.byteLength(text, 'utf8') / 1024).toFixed(1);
      console.log(`Exported ${filename} (${sizeKb} KB)`);
    } catch (err) {
      failed += 1;
      console.error(`Failed ${filename} from ${endpoint}:`, err?.message || err);
    }
  }

  if (failed > 0) {
    process.exitCode = 1;
  }
}

run();
