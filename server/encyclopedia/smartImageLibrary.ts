import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import sharp from 'sharp';
import type {
  EncyclopediaArticle,
  EncyclopediaCategory,
  EncyclopediaImageAsset,
  EncyclopediaTopicIdea,
  EncyclopediaVisualArchetype,
} from './types';
import { ENCYCLOPEDIA_CATEGORIES_14, safeWriteEncyclopediaJson } from './taxonomyAndTopics';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
export const IMAGES_STORE_PATH = path.join(DATA_DIR, 'encyclopedia_images_store.json');

const ENC_UPLOAD_ROOT = path.join(process.cwd(), 'public', 'uploads', 'encyclopedia');
const HERO_DIR = path.join(ENC_UPLOAD_ROOT, 'hero');
const THUMB_DIR = path.join(ENC_UPLOAD_ROOT, 'thumbs');
const FALLBACK_DIR = path.join(ENC_UPLOAD_ROOT, 'fallbacks');

const ACCENT_BY_CATEGORY: Record<string, { primary: string; secondary: string; badge: string }> = {
  'precious-metals': { primary: '#C9A24B', secondary: '#E5E7EB', badge: 'BULLION & METALS' },
  'forex-currencies': { primary: '#38BDF8', secondary: '#C9A24B', badge: 'GLOBAL FX & PAIRS' },
  'technical-analysis': { primary: '#10B981', secondary: '#EF4444', badge: 'PRICE STRUCTURE' },
  'fundamental-analysis': { primary: '#818CF8', secondary: '#C9A24B', badge: 'FUNDAMENTAL & MACRO' },
  'stocks-exchanges': { primary: '#60A5FA', secondary: '#34D399', badge: 'EQUITIES & INDICES' },
  'investment-portfolios': { primary: '#F59E0B', secondary: '#38BDF8', badge: 'ASSET ALLOCATION' },
  'crypto-blockchain': { primary: '#A78BFA', secondary: '#2DD4BF', badge: 'DISTRIBUTED LEDGER' },
  'macroeconomics-inflation-rates': { primary: '#F87171', secondary: '#C9A24B', badge: 'INFLATION & RATES' },
  'risk-money-management': { primary: '#FB7185', secondary: '#34D399', badge: 'CAPITAL PROTECTION' },
  'trading-psychology': { primary: '#C084FC', secondary: '#FBBF24', badge: 'BEHAVIORAL EDGE' },
  'trading-tools-platforms': { primary: '#22D3EE', secondary: '#C9A24B', badge: 'EXECUTION & TOOLS' },
  'financial-terminology': { primary: '#E2E8F0', secondary: '#C9A24B', badge: 'FINANCIAL LEXICON' },
  'beginner-advanced-guides': { primary: '#34D399', secondary: '#FBBF24', badge: 'LEARNING ROADMAP' },
  'egypt-arab-global-markets': { primary: '#C9A24B', secondary: '#38BDF8', badge: 'MENA & GLOBAL HUBS' },
};

function ensureImageDirs(): void {
  for (const dir of [HERO_DIR, THUMB_DIR, FALLBACK_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

let cachedImages: EncyclopediaImageAsset[] | null = null;

export function loadImagesStore(): EncyclopediaImageAsset[] {
  if (cachedImages) return cachedImages;
  ensureImageDirs();
  try {
    if (fs.existsSync(IMAGES_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(IMAGES_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        cachedImages = parsed;
        return cachedImages;
      }
    }
  } catch {
    // Re-initialize below
  }
  cachedImages = [];
  return cachedImages;
}

export function saveImagesStore(images: EncyclopediaImageAsset[]): void {
  cachedImages = images;
  safeWriteEncyclopediaJson(IMAGES_STORE_PATH, images);
}

function escapeSvgXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildVisualArchetypeSvg(
  archetype: EncyclopediaVisualArchetype,
  categoryId: string,
  shortAsciiSubtitle: string,
  seedNum: number
): string {
  const pal = ACCENT_BY_CATEGORY[categoryId] || ACCENT_BY_CATEGORY['precious-metals'];
  const shiftX = (seedNum % 5) * 14;
  const shiftY = (seedNum % 4) * 8;
  const safeSub = escapeSvgXml(shortAsciiSubtitle.slice(0, 56).toUpperCase());

  let centerGraphic = '';

  switch (archetype) {
    case 'candlestick_price_action':
    case 'trend_channel_fibonacci': {
      const bars = Array.from({ length: 12 }, (_, i) => {
        const up = (i + seedNum) % 3 !== 0;
        const h = 48 + ((i * 29 + seedNum * 17) % 130);
        const y = 390 - i * 16 - (up ? 35 : 0) + shiftY;
        const x = 160 + i * 74;
        const col = up ? pal.primary : '#EF4444';
        return `
          <line x1="${x + 12}" y1="${y - 24}" x2="${x + 12}" y2="${y + h + 24}" stroke="${col}" stroke-width="3" opacity="0.85" />
          <rect x="${x}" y="${y}" width="24" height="${h}" rx="4" fill="${col}" fill-opacity="0.88" />
        `;
      }).join('');
      centerGraphic = `
        <line x1="120" y1="430" x2="1080" y2="175" stroke="${pal.secondary}" stroke-width="2" stroke-dasharray="10 8" opacity="0.55" />
        <line x1="120" y1="505" x2="1080" y2="250" stroke="${pal.primary}" stroke-width="2" stroke-dasharray="6 6" opacity="0.35" />
        ${bars}
        <text x="145" y="135" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">OHLC STRUCTURE &amp; FIBONACCI LEVELS</text>
      `;
      break;
    }

    case 'technical_oscillator_rsi_macd': {
      centerGraphic = `
        <rect x="130" y="150" width="940" height="390" rx="18" fill="#0D0F14" stroke="#262B36" stroke-width="2" />
        <line x1="130" y1="245" x2="1070" y2="245" stroke="#EF4444" stroke-width="1.5" stroke-dasharray="8 8" opacity="0.6" />
        <line x1="130" y1="445" x2="1070" y2="445" stroke="#10B981" stroke-width="1.5" stroke-dasharray="8 8" opacity="0.6" />
        <path d="M160 ${390 + shiftY} C 280 210, 380 490, 500 280 S 730 190, 860 360 S 980 230, 1040 270" fill="none" stroke="${pal.primary}" stroke-width="5" />
        <path d="M160 410 C 300 270, 410 430, 530 320 S 750 240, 880 390 S 1000 290, 1040 310" fill="none" stroke="${pal.secondary}" stroke-width="2.5" opacity="0.7" />
        <text x="160" y="195" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">MOMENTUM OSCILLATOR BANDS (30 / 70 THRESHOLDS)</text>
      `;
      break;
    }

    case 'gold_karat_scale':
    case 'precious_metals_supply_demand':
    case 'central_bank_gold_reserves': {
      const bars = [
        { lbl: '24K · 999.9', pct: 99, x: 180 },
        { lbl: '22K · 916.7', pct: 91, x: 400 },
        { lbl: '21K · 875.0', pct: 87, x: 620 },
        { lbl: '18K · 750.0', pct: 75, x: 840 },
      ];
      centerGraphic = `
        ${bars
          .map((b) => {
            const h = Math.round(b.pct * 2.9);
            const y = 510 - h;
            return `
              <rect x="${b.x}" y="${y}" width="130" height="${h}" rx="12" fill="url(#goldGrad)" stroke="#FDE68A" stroke-opacity="0.45" stroke-width="1.5" />
              <text x="${b.x + 65}" y="${y - 16}" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">${b.lbl}</text>
            `;
          })
          .join('')}
        <text x="180" y="145" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">FINENESS, RESERVE WEIGHTS &amp; TROY OUNCE (31.1035g)</text>
      `;
      break;
    }

    case 'portfolio_asset_allocation':
    case 'diversification_correlation': {
      centerGraphic = `
        <circle cx="420" cy="345" r="155" fill="none" stroke="#1E293B" stroke-width="58" />
        <circle cx="420" cy="345" r="155" fill="none" stroke="${pal.primary}" stroke-width="58" stroke-dasharray="360 620" stroke-dashoffset="0" />
        <circle cx="420" cy="345" r="155" fill="none" stroke="${pal.secondary}" stroke-width="58" stroke-dasharray="280 700" stroke-dashoffset="-365" />
        <circle cx="420" cy="345" r="155" fill="none" stroke="#10B981" stroke-width="58" stroke-dasharray="210 770" stroke-dashoffset="-650" />
        <rect x="660" y="215" width="380" height="255" rx="18" fill="#0E1117" stroke="#262B36" stroke-width="2" />
        <circle cx="705" cy="275" r="10" fill="${pal.primary}" />
        <text x="730" y="282" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="20">CORE EQUITY / GROWTH</text>
        <circle cx="705" cy="340" r="10" fill="${pal.secondary}" />
        <text x="730" y="347" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="20">PRECIOUS METALS HEDGE</text>
        <circle cx="705" cy="405" r="10" fill="#10B981" />
        <text x="730" y="412" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="20">SOVEREIGN FIXED INCOME</text>
      `;
      break;
    }

    case 'position_sizing_risk_reward':
    case 'drawdown_recovery_math': {
      const rows = [
        { loss: '-10% DD', req: '+11.1% Recovery', w: 120 },
        { loss: '-25% DD', req: '+33.3% Recovery', w: 260 },
        { loss: '-50% DD', req: '+100.0% Recovery', w: 540 },
        { loss: '-75% DD', req: '+300.0% Recovery', w: 720 },
      ];
      centerGraphic = `
        ${rows
          .map((r, i) => {
            const y = 185 + i * 86;
            return `
              <text x="145" y="${y + 28}" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-size="20" font-weight="700">${r.loss}</text>
              <rect x="285" y="${y}" width="${r.w}" height="42" rx="8" fill="${i >= 2 ? '#EF4444' : pal.secondary}" fill-opacity="0.82" />
              <text x="${305 + Math.min(r.w, 560)}" y="${y + 28}" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="18">${r.req}</text>
            `;
          })
          .join('')}
        <text x="145" y="145" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">ASYMMETRIC DRAWDOWN MATH &amp; 1% RISK MODEL</text>
      `;
      break;
    }

    case 'blockchain_hash_ledger':
    case 'crypto_consensus_custody': {
      const blocks = [0, 1, 2];
      centerGraphic = `
        ${blocks
          .map((b) => {
            const x = 160 + b * 320;
            return `
              <rect x="${x}" y="${225 + (b % 2) * 20}" width="240" height="230" rx="20" fill="#10131C" stroke="${pal.primary}" stroke-width="2.5" />
              <text x="${x + 28}" y="${275 + (b % 2) * 20}" fill="${pal.primary}" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">BLOCK #${104 + b + (seedNum % 9)}</text>
              <line x1="${x + 24}" y1="${305 + (b % 2) * 20}" x2="${x + 216}" y2="${305 + (b % 2) * 20}" stroke="#2D3748" stroke-width="2" />
              <rect x="${x + 24}" y="${330 + (b % 2) * 20}" width="180" height="14" rx="4" fill="#334155" />
              <rect x="${x + 24}" y="${360 + (b % 2) * 20}" width="140" height="14" rx="4" fill="#334155" />
              <rect x="${x + 24}" y="${395 + (b % 2) * 20}" width="110" height="26" rx="6" fill="${pal.secondary}" fill-opacity="0.25" />
            `;
          })
          .join('')}
        <line x1="400" y1="340" x2="480" y2="340" stroke="${pal.secondary}" stroke-width="4" />
        <line x1="720" y1="340" x2="800" y2="340" stroke="${pal.secondary}" stroke-width="4" />
      `;
      break;
    }

    case 'inflation_purchasing_power':
    case 'interest_rate_yield_curve':
    case 'macro_economic_indicators': {
      centerGraphic = `
        <path d="M160 470 Q 340 440, 520 330 T 1040 190" fill="none" stroke="${pal.primary}" stroke-width="5" />
        <path d="M160 220 Q 420 265, 680 355 T 1040 465" fill="none" stroke="${pal.secondary}" stroke-width="4" stroke-dasharray="10 6" />
        <circle cx="595" cy="312" r="11" fill="#F8FAFC" />
        <rect x="155" y="135" width="440" height="58" rx="10" fill="#0F131A" stroke="#2D3748" />
        <text x="178" y="171" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="19" font-weight="700">REAL YIELD = NOMINAL RATE - INFLATION</text>
      `;
      break;
    }

    case 'fx_currency_pair_flow':
    case 'fx_session_liquidity':
    case 'egypt_gold_fx_transmission':
    case 'gulf_regional_markets':
    case 'global_liquidity_hubs': {
      centerGraphic = `
        <circle cx="310" cy="340" r="115" fill="#0F141D" stroke="${pal.primary}" stroke-width="3" />
        <text x="310" y="348" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800">BASE / XAU</text>
        <circle cx="890" cy="340" r="115" fill="#0F141D" stroke="${pal.secondary}" stroke-width="3" />
        <text x="890" y="348" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="800">FX / LOCAL</text>
        <line x1="435" y1="320" x2="765" y2="320" stroke="${pal.primary}" stroke-width="4" />
        <line x1="765" y1="365" x2="435" y2="365" stroke="${pal.secondary}" stroke-width="4" stroke-dasharray="10 6" />
        <rect x="485" y="210" width="230" height="50" rx="25" fill="#131924" stroke="#334155" />
        <text x="600" y="242" text-anchor="middle" fill="#E2E8F0" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">PARITY &amp; LIQUIDITY</text>
      `;
      break;
    }

    default: {
      // Structured analytical matrix for statements, stocks, psychology, tools, glossary & roadmaps
      const nodes = [0, 1, 2, 3];
      centerGraphic = `
        ${nodes
          .map((n) => {
            const x = 140 + n * 240;
            const y = 215 + ((n + seedNum) % 2) * 35;
            return `
              <rect x="${x}" y="${y}" width="205" height="215" rx="18" fill="#0F131B" stroke="${n % 2 === 0 ? pal.primary : pal.secondary}" stroke-width="2" />
              <circle cx="${x + 42}" cy="${y + 46}" r="18" fill="${n % 2 === 0 ? pal.primary : pal.secondary}" fill-opacity="0.22" />
              <text x="${x + 42}" y="${y + 52}" text-anchor="middle" fill="#F8FAFC" font-family="DejaVu Sans, Arial, sans-serif" font-size="18" font-weight="700">0${n + 1}</text>
              <rect x="${x + 24}" y="${y + 92}" width="150" height="14" rx="4" fill="#334155" />
              <rect x="${x + 24}" y="${y + 122}" width="120" height="14" rx="4" fill="#1E293B" />
              <rect x="${x + 24}" y="${y + 158}" width="155" height="24" rx="6" fill="${pal.primary}" fill-opacity="0.16" />
            `;
          })
          .join('')}
      `;
      break;
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#07080B"/>
      <stop offset="100%" stop-color="#11151E"/>
    </linearGradient>
    <linearGradient id="goldGrad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${pal.primary}"/>
      <stop offset="100%" stop-color="#785A1E"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#bgGrad)"/>
  <g opacity="0.12" stroke="#94A3B8" stroke-width="1">
    <line x1="0" y1="135" x2="1200" y2="135"/>
    <line x1="0" y1="270" x2="1200" y2="270"/>
    <line x1="0" y1="405" x2="1200" y2="405"/>
    <line x1="0" y1="540" x2="1200" y2="540"/>
    <line x1="240" y1="0" x2="240" y2="675"/>
    <line x1="480" y1="0" x2="480" y2="675"/>
    <line x1="720" y1="0" x2="720" y2="675"/>
    <line x1="960" y1="0" x2="960" y2="675"/>
  </g>
  <rect x="${50 + (shiftX % 10)}" y="44" width="1100" height="587" rx="28" fill="#0B0D13" fill-opacity="0.72" stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1.5"/>
  <rect x="86" y="74" width="290" height="36" rx="18" fill="${pal.primary}" fill-opacity="0.14" stroke="${pal.primary}" stroke-opacity="0.45"/>
  <text x="231" y="98" text-anchor="middle" fill="${pal.primary}" font-family="DejaVu Sans, Arial, sans-serif" font-size="14" font-weight="800">${escapeSvgXml(pal.badge)}</text>
  <text x="1110" y="98" text-anchor="end" fill="#CBD5E1" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="700">GoldPulse Live KNOWLEDGE LIBRARY</text>
  ${centerGraphic}
  <line x1="86" y1="575" x2="1114" y2="575" stroke="#FFFFFF" stroke-opacity="0.08"/>
  <text x="86" y="608" fill="#94A3B8" font-family="DejaVu Sans, Arial, sans-serif" font-size="16" font-weight="600">${safeSub}</text>
  <text x="1114" y="608" text-anchor="end" fill="${pal.primary}" font-family="DejaVu Sans, Arial, sans-serif" font-size="15" font-weight="700">EDUCATIONAL DIAGRAM · ORIGINAL</text>
</svg>`;
}

async function encodeDualRasterFormats(
  inputBuffer: Buffer,
  fileBaseName: string,
  subdir: 'hero' | 'thumbs' | 'fallbacks'
): Promise<{
  heroWebpUrl: string;
  heroAvifUrl: string;
  thumbWebpUrl: string;
  thumbAvifUrl: string;
}> {
  ensureImageDirs();
  const baseSafe = fileBaseName.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase();

  const heroTargetDir = subdir === 'fallbacks' ? FALLBACK_DIR : HERO_DIR;
  const thumbTargetDir = subdir === 'fallbacks' ? FALLBACK_DIR : THUMB_DIR;
  const heroPrefix = subdir === 'fallbacks' ? '/uploads/encyclopedia/fallbacks' : '/uploads/encyclopedia/hero';
  const thumbPrefix = subdir === 'fallbacks' ? '/uploads/encyclopedia/fallbacks' : '/uploads/encyclopedia/thumbs';

  const heroWebpFile = `${baseSafe}-hero.webp`;
  const heroAvifFile = `${baseSafe}-hero.avif`;
  const thumbWebpFile = `${baseSafe}-thumb.webp`;
  const thumbAvifFile = `${baseSafe}-thumb.avif`;

  const heroPipeline = sharp(inputBuffer).resize(1200, 675, { fit: 'cover', position: 'center' });
  await Promise.all([
    heroPipeline.clone().webp({ quality: 84 }).toFile(path.join(heroTargetDir, heroWebpFile)),
    heroPipeline.clone().avif({ quality: 68 }).toFile(path.join(heroTargetDir, heroAvifFile)),
  ]);

  const thumbPipeline = sharp(inputBuffer).resize(480, 270, { fit: 'cover', position: 'center' });
  await Promise.all([
    thumbPipeline.clone().webp({ quality: 80 }).toFile(path.join(thumbTargetDir, thumbWebpFile)),
    thumbPipeline.clone().avif({ quality: 64 }).toFile(path.join(thumbTargetDir, thumbAvifFile)),
  ]);

  return {
    heroWebpUrl: `${heroPrefix}/${heroWebpFile}`,
    heroAvifUrl: `${heroPrefix}/${heroAvifFile}`,
    thumbWebpUrl: `${thumbPrefix}/${thumbWebpFile}`,
    thumbAvifUrl: `${thumbPrefix}/${thumbAvifFile}`,
  };
}

export function validateImageLicenseStrict(asset: Partial<EncyclopediaImageAsset>): boolean {
  if (!asset.licenseVerified) return false;
  if (!asset.license || !String(asset.license).trim()) return false;
  if (!asset.attribution || !String(asset.attribution).trim()) return false;
  const disallowed = /unlicensed|unknown|copyrighted_restricted|all rights reserved only/i;
  if (disallowed.test(String(asset.license))) return false;
  return true;
}

export function computeImageMatchingScore(
  asset: EncyclopediaImageAsset,
  topic: {
    categoryId: string;
    subCategoryId: string;
    visualArchetype: EncyclopediaVisualArchetype;
    titleAr: string;
    titleEn: string;
    keywords: string[];
  },
  recentImageIdsInCategory: string[],
  recentImageIdsGlobal: string[]
): number {
  if (!validateImageLicenseStrict(asset)) return 0;

  let score = 0;
  if (asset.visualArchetype === topic.visualArchetype) score += 35;
  else if (asset.categoryId === topic.categoryId) score += 15;

  if (asset.categoryId === topic.categoryId) score += 20;
  if (asset.subCategoryId === topic.subCategoryId) score += 15;

  const topicBag = new Set(
    `${topic.titleAr} ${topic.titleEn} ${topic.keywords.join(' ')} ${topic.visualArchetype.replace(/_/g, ' ')}`
      .toLowerCase()
      .split(/[\s,._:/-]+/)
      .filter((t) => t.length >= 2)
  );
  const assetTags = (asset.tags || []).map((t) => t.toLowerCase());
  let tagHits = 0;
  for (const tag of assetTags) {
    if (topicBag.has(tag) || Array.from(topicBag).some((tk) => tk.includes(tag) || tag.includes(tk))) {
      tagHits++;
    }
  }
  score += Math.min(30, tagHits * 6);

  // Strict penalty to prevent adjacent articles sharing the exact same image
  if (recentImageIdsInCategory.includes(asset.id)) {
    score -= 65;
  } else if (recentImageIdsGlobal.includes(asset.id)) {
    score -= 35;
  }

  // Slight diminishing penalty for over-reused images
  score -= Math.min(20, asset.usageHistory.length * 6);

  return Math.max(0, Math.min(100, Math.round(score)));
}

async function tryFetchOfficialLicensedStock(
  topic: EncyclopediaTopicIdea,
  queryHint: string
): Promise<{
  source: 'pexels_api' | 'unsplash_api';
  originalUrl: string;
  license: string;
  attribution: string;
  buffer: Buffer;
  tags: string[];
} | null> {
  const pexelsKey = String(process.env.PEXELS_API_KEY || '').trim();
  const unsplashKey = String(process.env.UNSPLASH_ACCESS_KEY || '').trim();

  if (pexelsKey) {
    try {
      const url = `https://api.pexels.com/v1/search?query=${encodeURIComponent(queryHint)}&orientation=landscape&per_page=3`;
      const res = await fetch(url, {
        headers: { Authorization: pexelsKey },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data: any = await res.json();
        const photo = Array.isArray(data?.photos) ? data.photos[0] : null;
        const imgUrl = photo?.src?.landscape || photo?.src?.large2x;
        if (imgUrl) {
          const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(8000) });
          const ct = String(imgRes.headers.get('content-type') || '');
          if (imgRes.ok && ct.startsWith('image/')) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            if (buf.byteLength > 2048 && buf.byteLength < 12 * 1024 * 1024) {
              return {
                source: 'pexels_api',
                originalUrl: String(photo.url || imgUrl),
                license: 'Pexels Free Commercial License (Verified via Official API)',
                attribution: `Photo by ${photo.photographer || 'Pexels Contributor'} on Pexels`,
                buffer: buf,
                tags: queryHint.toLowerCase().split(/\s+/).filter(Boolean),
              };
            }
          }
        }
      }
    } catch {
      // Fallback cleanly to Unsplash or original financial diagram
    }
  }

  if (unsplashKey) {
    try {
      const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(queryHint)}&orientation=landscape&per_page=3`;
      const res = await fetch(url, {
        headers: { Authorization: `Client-ID ${unsplashKey}` },
        signal: AbortSignal.timeout(6000),
      });
      if (res.ok) {
        const data: any = await res.json();
        const photo = Array.isArray(data?.results) ? data.results[0] : null;
        const imgUrl = photo?.urls?.regular;
        if (imgUrl) {
          const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(8000) });
          const ct = String(imgRes.headers.get('content-type') || '');
          if (imgRes.ok && ct.startsWith('image/')) {
            const buf = Buffer.from(await imgRes.arrayBuffer());
            if (buf.byteLength > 2048 && buf.byteLength < 12 * 1024 * 1024) {
              return {
                source: 'unsplash_api',
                originalUrl: String(photo?.links?.html || imgUrl),
                license: 'Unsplash License (Verified via Official API)',
                attribution: `Photo by ${photo?.user?.name || 'Unsplash Contributor'} on Unsplash`,
                buffer: buf,
                tags: queryHint.toLowerCase().split(/\s+/).filter(Boolean),
              };
            }
          }
        }
      }
    } catch {
      // Fallback cleanly to original financial diagram
    }
  }

  return null;
}

export async function ensureCategoryFallbackImages(): Promise<EncyclopediaImageAsset[]> {
  const images = loadImagesStore();
  let changed = false;

  for (const cat of ENCYCLOPEDIA_CATEGORIES_14) {
    const existing = images.find((img) => img.isCategoryFallback && img.categoryId === cat.id);
    const hasFiles =
      existing &&
      fs.existsSync(path.join(process.cwd(), 'public', existing.heroWebpUrl.replace(/^\/+/, '')));
    if (existing && hasFiles) continue;

    const svg = buildVisualArchetypeSvg(
      cat.defaultVisualArchetype,
      cat.id,
      `${cat.nameEn} OVERVIEW`,
      cat.order
    );
    const paths = await encodeDualRasterFormats(Buffer.from(svg, 'utf-8'), `fallback-${cat.id}`, 'fallbacks');
    const asset: EncyclopediaImageAsset = {
      id: `enc_img_fallback_${cat.id}`,
      source: 'bespoke_financial_diagram',
      originalUrl: 'https://goldpulselive.com/library',
      license: 'GoldPulse Live Original Educational Asset (Owned)',
      attribution: 'GoldPulse Live Editorial Visual Studio',
      licenseVerified: true,
      categoryId: cat.id,
      subCategoryId: cat.subCategories[0]?.id || cat.id,
      visualArchetype: cat.defaultVisualArchetype,
      tags: [
        cat.id,
        cat.nameAr,
        cat.nameEn.toLowerCase(),
        cat.defaultVisualArchetype,
        'fallback',
      ],
      width: 1200,
      height: 675,
      ...paths,
      altTextAr: `مخطط توضيحي تعليمي لقسم ${cat.nameAr} في موسوعة نبض الذهب مباشر`,
      altTextEn: `Original educational diagram for ${cat.nameEn} in GoldPulse Live Encyclopedia`,
      isCategoryFallback: true,
      usageHistory: existing?.usageHistory || [],
      createdAt: new Date().toISOString(),
    };

    if (existing) {
      const idx = images.findIndex((i) => i.id === existing.id);
      if (idx >= 0) images[idx] = asset;
    } else {
      images.push(asset);
    }
    changed = true;
  }

  if (changed) {
    saveImagesStore(images);
  }
  return images;
}

export async function resolveOrCreateArticleImage(
  topic: EncyclopediaTopicIdea,
  articleId: string,
  existingArticles: EncyclopediaArticle[]
): Promise<{ asset: EncyclopediaImageAsset; matchingScore: number; reusedExisting: boolean }> {
  await ensureCategoryFallbackImages();
  const images = loadImagesStore();

  // Recent images in same category (last 8) & globally (last 5) to block repetitive visuals on adjacent articles
  const recentSameCat = existingArticles
    .filter((a) => a.categoryId === topic.categoryId)
    .slice(-8)
    .map((a) => a.heroImageId);
  const recentGlobal = existingArticles.slice(-5).map((a) => a.heroImageId);

  const matchTopicPayload = {
    categoryId: topic.categoryId,
    subCategoryId: topic.subCategoryId,
    visualArchetype: topic.visualArchetype,
    titleAr: topic.titleAr,
    titleEn: topic.titleEn,
    keywords: [topic.focusKeywordAr, ...topic.secondaryKeywords],
  };

  // 1. Check Smart Reuse first: do NOT generate/download a new image if a verified, non-adjacent match >= 82 exists
  let bestReuse: { asset: EncyclopediaImageAsset; score: number } | null = null;
  for (const img of images) {
    if (img.isCategoryFallback) continue;
    if (!validateImageLicenseStrict(img)) continue;
    if (recentSameCat.includes(img.id) || recentGlobal.includes(img.id)) continue;
    if (img.usageHistory.length >= 2) continue;

    const heroDisk = path.join(process.cwd(), 'public', img.heroWebpUrl.replace(/^\/+/, ''));
    if (!fs.existsSync(heroDisk)) continue;

    const score = computeImageMatchingScore(img, matchTopicPayload, recentSameCat, recentGlobal);
    if (score >= 82 && (!bestReuse || score > bestReuse.score)) {
      bestReuse = { asset: img, score };
    }
  }

  if (bestReuse) {
    bestReuse.asset.usageHistory.push({
      articleId,
      categoryId: topic.categoryId,
      usedAt: new Date().toISOString(),
    });
    saveImagesStore(images);
    return { asset: bestReuse.asset, matchingScore: bestReuse.score, reusedExisting: true };
  }

  // 2. Otherwise acquire via Official Licensed API (Pexels / Unsplash) if keys exist, OR generate topic-specific financial visual
  const hashSeed = parseInt(crypto.createHash('md5').update(topic.id).digest('hex').slice(0, 6), 16);
  const queryHint = `${topic.titleEn.replace(/[^a-zA-Z0-9\s]/g, ' ')} finance`.trim();
  const stockMatch = await tryFetchOfficialLicensedStock(topic, queryHint);

  const fileSlug = `${topic.categoryId}-${topic.slug.slice(0, 42)}-${hashSeed % 10000}`;
  let newAsset: EncyclopediaImageAsset;

  if (stockMatch) {
    const paths = await encodeDualRasterFormats(stockMatch.buffer, fileSlug, 'hero');
    newAsset = {
      id: `enc_img_${crypto.randomBytes(4).toString('hex')}`,
      source: stockMatch.source,
      originalUrl: stockMatch.originalUrl,
      license: stockMatch.license,
      attribution: stockMatch.attribution,
      licenseVerified: true,
      categoryId: topic.categoryId,
      subCategoryId: topic.subCategoryId,
      visualArchetype: topic.visualArchetype,
      tags: Array.from(
        new Set([
          topic.categoryId,
          topic.subCategoryId,
          topic.visualArchetype,
          ...topic.titleEn.toLowerCase().split(/\s+/).filter((w) => w.length > 2),
          ...stockMatch.tags,
        ])
      ),
      width: 1200,
      height: 675,
      ...paths,
      altTextAr: `صورة توضيحية مرخصة لموضوع: ${topic.titleAr}`,
      altTextEn: `${topic.titleEn} educational visual`,
      isCategoryFallback: false,
      usageHistory: [{ articleId, categoryId: topic.categoryId, usedAt: new Date().toISOString() }],
      createdAt: new Date().toISOString(),
    };
  } else {
    const svg = buildVisualArchetypeSvg(
      topic.visualArchetype,
      topic.categoryId,
      topic.titleEn,
      hashSeed
    );
    const paths = await encodeDualRasterFormats(Buffer.from(svg, 'utf-8'), fileSlug, 'hero');
    newAsset = {
      id: `enc_img_${crypto.randomBytes(4).toString('hex')}`,
      source: 'bespoke_financial_diagram',
      originalUrl: `https://goldpulselive.com/library/${topic.slug}`,
      license: 'GoldPulse Live Original Educational Diagram (Owned)',
      attribution: 'GoldPulse Live Financial Visual Studio',
      licenseVerified: true,
      categoryId: topic.categoryId,
      subCategoryId: topic.subCategoryId,
      visualArchetype: topic.visualArchetype,
      tags: Array.from(
        new Set([
          topic.categoryId,
          topic.subCategoryId,
          topic.visualArchetype,
          topic.focusKeywordAr,
          ...topic.titleEn.toLowerCase().split(/\s+/).filter((w) => w.length > 2),
        ])
      ),
      width: 1200,
      height: 675,
      ...paths,
      altTextAr: `مخطط مالي تعليمي أصلي يشرح: ${topic.titleAr}`,
      altTextEn: `Original analytical diagram for ${topic.titleEn}`,
      isCategoryFallback: false,
      usageHistory: [{ articleId, categoryId: topic.categoryId, usedAt: new Date().toISOString() }],
      createdAt: new Date().toISOString(),
    };
  }

  images.push(newAsset);
  saveImagesStore(images);
  const score = computeImageMatchingScore(newAsset, matchTopicPayload, recentSameCat, recentGlobal);

  return { asset: newAsset, matchingScore: score, reusedExisting: false };
}

export function getCategoryFallbackImage(categoryId: string): EncyclopediaImageAsset | undefined {
  const images = loadImagesStore();
  return images.find((img) => img.isCategoryFallback && img.categoryId === categoryId);
}
