import fs from 'fs';
import path from 'path';
import sharp, { type OverlayOptions } from 'sharp';
import type { DailyPublishingBucket } from './types';
import { truncateOnWordBoundary } from './localAiManager';

const PUBLIC_COVERS_DIR = path.join(process.cwd(), 'public', 'uploads', 'news_covers');
const RUNTIME_COVERS_DIR = path.join(process.cwd(), 'uploads', 'news_covers');
const PLATES_DIR = path.join(process.cwd(), 'public', 'assets', 'goldprice', 'editorial_plates');
const BRAND_ICON_PATH = path.join(
  process.cwd(),
  'public',
  'assets',
  'goldprice',
  'processed',
  'goldprice-gp-icon.png'
);

export interface EditorialPlateDefinition {
  id: string;
  fileName: string;
  accentHex: string;
  secondaryHex: string;
  allowMirror: boolean;
  themeLabelAr: string;
  themeLabelEn: string;
}

export const EDITORIAL_PLATES_CATALOG: Record<string, EditorialPlateDefinition> = {
  'spot-gold-vault': {
    id: 'spot-gold-vault',
    fileName: 'spot-gold-vault.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#FDE68A',
    allowMirror: true,
    themeLabelAr: 'سبائك الذهب الخالصة في الخزائن المعتمدة',
    themeLabelEn: 'Certified Fine Gold Bullion Vault',
  },
  'spot-gold-trading-desk': {
    id: 'spot-gold-trading-desk',
    fileName: 'spot-gold-trading-desk.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#10B981',
    allowMirror: true,
    themeLabelAr: 'منصة تداول المعادن الثمينة الفورية',
    themeLabelEn: 'Institutional Precious Metals Trading Desk',
  },
  'egypt-cairo-bullion': {
    id: 'egypt-cairo-bullion',
    fileName: 'egypt-cairo-bullion.webp',
    accentHex: '#D4AF37',
    secondaryHex: '#F59E0B',
    allowMirror: false,
    themeLabelAr: 'سوق الذهب المصري بالقاهرة والصاغة',
    themeLabelEn: 'Cairo & Egyptian Gold Bullion Market',
  },
  'egypt-gold-craft': {
    id: 'egypt-gold-craft',
    fileName: 'egypt-gold-craft.webp',
    accentHex: '#D4AF37',
    secondaryHex: '#FDE68A',
    allowMirror: true,
    themeLabelAr: 'العملات والسبائك الذهبية في الصاغة المصرية',
    themeLabelEn: 'Egyptian Sovereign Gold Coins & Ingots',
  },
  'gulf-skyline-bullion': {
    id: 'gulf-skyline-bullion',
    fileName: 'gulf-skyline-bullion.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#38BDF8',
    allowMirror: false,
    themeLabelAr: 'أسواق الذهب والمراكز المالية الخليجية',
    themeLabelEn: 'Arabian Gulf Financial Hub & Gold Bullion',
  },
  'gulf-gold-showcase': {
    id: 'gulf-gold-showcase',
    fileName: 'gulf-gold-showcase.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#F59E0B',
    allowMirror: true,
    themeLabelAr: 'أسواق السبائك والمشغولات في الخليج العربي',
    themeLabelEn: 'Gulf Gold Souq & Bullion Showcase',
  },
  'gulf-bullion-scale': {
    id: 'gulf-bullion-scale',
    fileName: 'gulf-bullion-scale.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#E2E8F0',
    allowMirror: true,
    themeLabelAr: 'ميزان السبائك وتقييم العيارات الذهبية',
    themeLabelEn: 'Precision Bullion Assay & Karat Balance',
  },
  'central-bank-facade': {
    id: 'central-bank-facade',
    fileName: 'central-bank-facade.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#60A5FA',
    allowMirror: false,
    themeLabelAr: 'البنوك المركزية وقرارات السياسة النقدية',
    themeLabelEn: 'Central Bank Monetary Policy & Rates',
  },
  'sovereign-reserve-vault': {
    id: 'sovereign-reserve-vault',
    fileName: 'sovereign-reserve-vault.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#94A3B8',
    allowMirror: false,
    themeLabelAr: 'احتياطيات الذهب السيادية لدى البنوك المركزية',
    themeLabelEn: 'Sovereign Central Bank Gold Reserves',
  },
  'macro-fx-liquidity': {
    id: 'macro-fx-liquidity',
    fileName: 'macro-fx-liquidity.webp',
    accentHex: '#38BDF8',
    secondaryHex: '#C9A24B',
    allowMirror: true,
    themeLabelAr: 'سيولة العملات الأجنبية ومؤشرات التضخم',
    themeLabelEn: 'Global FX Liquidity & Macro Yield Dynamics',
  },
  'global-macro-globe': {
    id: 'global-macro-globe',
    fileName: 'global-macro-globe.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#38BDF8',
    allowMirror: false,
    themeLabelAr: 'حركة الذهب والاقتصاد العالمي عبر القارات',
    themeLabelEn: 'Global Macroeconomics & Precious Metals Parity',
  },
  'silver-platinum-bullion': {
    id: 'silver-platinum-bullion',
    fileName: 'silver-platinum-bullion.webp',
    accentHex: '#CBD5E1',
    secondaryHex: '#C9A24B',
    allowMirror: true,
    themeLabelAr: 'سبائك الفضة النقية والبلاتين والذهب',
    themeLabelEn: 'Pure Silver, Platinum & Fine Gold Bullion',
  },
  'digital-gold-fintech': {
    id: 'digital-gold-fintech',
    fileName: 'digital-gold-fintech.webp',
    accentHex: '#F59E0B',
    secondaryHex: '#2DD4BF',
    allowMirror: true,
    themeLabelAr: 'الأصول الرقمية والتكنولوجيا المالية للمعادن',
    themeLabelEn: 'Digital Assets & Institutional Financial Networks',
  },
  'academy-wealth-research': {
    id: 'academy-wealth-research',
    fileName: 'academy-wealth-research.webp',
    accentHex: '#C9A24B',
    secondaryHex: '#34D399',
    allowMirror: true,
    themeLabelAr: 'أبحاث وأدلة الادخار في الذهب والمعادن',
    themeLabelEn: 'Precious Metals Research & Wealth Guide',
  },
};

const RECENT_PLATE_RING: string[] = [];
const MAX_RECENT_RING = 6;

function fnv1aHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

let cachedWatermarkIconBuf: Buffer | null = null;

async function getWatermarkIconBuffer(): Promise<Buffer | null> {
  if (cachedWatermarkIconBuf) return cachedWatermarkIconBuf;
  if (!fs.existsSync(BRAND_ICON_PATH)) return null;
  try {
    cachedWatermarkIconBuf = await sharp(BRAND_ICON_PATH)
      .resize(36, 36, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();
    return cachedWatermarkIconBuf;
  } catch {
    return null;
  }
}

export function selectCandidatePlatesForArticle(params: {
  slug: string;
  title?: string;
  category?: string;
  bucket?: DailyPublishingBucket | string;
  scope?: string;
}): string[] {
  const combined = `${params.slug || ''} ${params.category || ''} ${params.bucket || ''} ${params.scope || ''} ${params.title || ''}`.toLowerCase();
  const cat = String(params.category || '').toLowerCase();
  const bucket = String(params.bucket || '').toLowerCase();

  // 1. Egypt / EGP / Sagha
  if (
    cat === 'egypt-local-gold' ||
    /\b(egypt|egp|cairo)\b|مصر|الصاغة|الجنيه الذهب|القاهرة/.test(combined)
  ) {
    if (/compare|مقارن/.test(combined)) {
      return ['gulf-bullion-scale', 'egypt-cairo-bullion', 'gulf-skyline-bullion'];
    }
    return ['egypt-cairo-bullion', 'egypt-gold-craft', 'gulf-bullion-scale'];
  }

  // 2. Gulf & Arab Regional Markets (Saudi, UAE, Kuwait, Qatar, Oman, Bahrain, Jordan)
  if (
    cat === 'arab-markets' ||
    /\b(saudi|sar|uae|aed|dubai|kuwait|kwd|qatar|qar|oman|omr|bahrain|bhd|jordan|jod|arab)\b|السعودية|الإمارات|دبي|الكويت|المباركية|قطر|عمان|عمّان|الأردن|البحرين|الخليج|العربية/.test(
      combined
    )
  ) {
    return ['gulf-skyline-bullion', 'gulf-gold-showcase', 'gulf-bullion-scale', 'global-macro-globe'];
  }

  // 3. Silver, Platinum & Gold-Silver Ratio / Comparisons
  if (
    cat === 'silver-and-platinum' ||
    /\b(silver|xag|platinum|palladium|gsr|ratio)\b|الفضة|فضة|البلاتين/.test(combined)
  ) {
    return ['silver-platinum-bullion', 'gulf-bullion-scale', 'spot-gold-trading-desk'];
  }

  // 4. Crypto & Digital Assets
  if (cat === 'crypto-market-report' || /\b(crypto|bitcoin|btc|ethereum|blockchain)\b|بيتكوين|العملات الرقمية/.test(combined)) {
    return ['digital-gold-fintech', 'macro-fx-liquidity'];
  }

  // 5. Educational Guides & Explainers
  if (
    cat === 'editorial-explainers' ||
    bucket === 'educational_articles' ||
    /^guide-|\b(academy|guide)\b|أكاديمية|دليل تعليمي|كيف تفرق/.test(combined)
  ) {
    return ['academy-wealth-research', 'gulf-bullion-scale', 'spot-gold-vault'];
  }

  // 6. Comparison Reports
  if (bucket === 'comparison_reports' || /^compare-|مقارنة/.test(combined)) {
    return ['gulf-bullion-scale', 'silver-platinum-bullion', 'global-macro-globe'];
  }

  // 7. Central Banks, Federal Reserve, FOMC, ECB, BOE, Sovereign Reserves
  if (
    cat === 'central-banks-fed' ||
    /\b(fed|fomc|powell|ecb|boe|bis|central-bank|reserve|monetary)\b|الفيدرالي|البنوك المركزية|البنك المركزي|الاحتياطيات|الفائدة/.test(
      combined
    )
  ) {
    return ['central-bank-facade', 'sovereign-reserve-vault', 'global-macro-globe'];
  }

  // 8. USD, FX, Treasury Yields & Inflation
  if (
    cat === 'inflation-and-usd' ||
    /\b(usd|fx|dxy|dollar|euro|eur|gbp|pound|yen|aud|inflation|cpi|pce|treasury|yield)\b|الدولار|التضخم|سعر الصرف|الخزانة|العوائد/.test(
      combined
    )
  ) {
    return ['macro-fx-liquidity', 'global-macro-globe', 'spot-gold-trading-desk', 'central-bank-facade'];
  }

  // 9. Market Analysis & Global Spot Gold (XAU/USD)
  if (bucket === 'market_analysis' || /^analysis-/.test(combined)) {
    return ['spot-gold-trading-desk', 'global-macro-globe', 'spot-gold-vault', 'macro-fx-liquidity'];
  }

  return ['spot-gold-vault', 'spot-gold-trading-desk', 'global-macro-globe', 'sovereign-reserve-vault'];
}

/**
 * Builds a 100% font-free vector overlay (zero <text> elements, so zero RTL/font failure
 * across Windows & headless Linux VPS) providing:
 *  - subtle top/bottom cinematic readability vignette for HTML card pills
 *  - delicate gold hairline inner frame
 *  - unique deterministic financial trend curve & micro-bars seeded by slug hash
 *  - frosted bottom-left seal backdrop for the official GoldPulse Live emblem
 */
function buildFontFreeEditorialOverlaySvg(seed: number, accentHex: string, secondaryHex: string): Buffer {
  const points: string[] = [];
  const bars: string[] = [];
  const stepCount = 9;
  for (let i = 0; i < stepCount; i++) {
    const x = 660 + i * 58;
    const wave = ((seed >> (i % 12)) & 0x3f) - 32;
    const trend = Math.round((stepCount - 1 - i) * 7.5);
    const y = Math.max(155, Math.min(475, 290 + trend + wave));
    points.push(`${x},${y}`);

    const barH = 22 + (((seed >> ((i * 2) % 14)) & 0x1f) % 44);
    const barY = 548 - barH;
    const barCol = i % 3 === 0 ? secondaryHex : accentHex;
    bars.push(
      `<rect x="${x - 6}" y="${barY}" width="10" height="${barH}" rx="3" fill="${barCol}" fill-opacity="0.16" />`
    );
  }

  const polylinePts = points.join(' ');
  const lastPt = points[points.length - 1].split(',');
  const dotX = Number(lastPt[0]);
  const dotY = Number(lastPt[1]);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="topScrim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#05060A" stop-opacity="0.52"/>
      <stop offset="28%" stop-color="#05060A" stop-opacity="0.06"/>
      <stop offset="68%" stop-color="#05060A" stop-opacity="0.08"/>
      <stop offset="100%" stop-color="#05060A" stop-opacity="0.62"/>
    </linearGradient>
    <radialGradient id="accentGlow" cx="82%" cy="44%" r="45%">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${accentHex}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="frameRule" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${accentHex}" stop-opacity="0.42"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.10"/>
      <stop offset="100%" stop-color="${secondaryHex}" stop-opacity="0.34"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#topScrim)"/>
  <rect width="1200" height="630" fill="url(#accentGlow)"/>
  <rect x="20" y="20" width="1160" height="590" rx="22" fill="none" stroke="url(#frameRule)" stroke-width="1.5"/>
  ${bars.join('\n  ')}
  <polyline points="${polylinePts}" fill="none" stroke="${accentHex}" stroke-opacity="0.28" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <circle cx="${dotX}" cy="${dotY}" r="9" fill="${accentHex}" fill-opacity="0.22"/>
  <circle cx="${dotX}" cy="${dotY}" r="4.5" fill="${accentHex}" fill-opacity="0.65"/>
  <circle cx="58" cy="572" r="25" fill="#07090F" fill-opacity="0.76" stroke="${accentHex}" stroke-opacity="0.55" stroke-width="1.4"/>
</svg>`;

  return Buffer.from(svg, 'utf-8');
}

export async function generateEditorialNewsCoverWebp(params: {
  slug: string;
  title: string;
  category?: string;
  bucket?: DailyPublishingBucket | string;
  scope?: string;
  language?: 'ar' | 'en';
  avoidRecentPlateIds?: string[];
}): Promise<{
  imageUrl: string;
  diskPath: string;
  imageAlt: string;
  plateId: string;
}> {
  const safeSlug =
    String(params.slug || `cover-${Date.now()}`)
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 96) || `cover-${Date.now()}`;

  const seed = fnv1aHash(`${safeSlug}::${params.category || ''}::${params.bucket || ''}`);
  const candidates = selectCandidatePlatesForArticle(params);
  const recentBlocked = new Set<string>([...(params.avoidRecentPlateIds || []), ...RECENT_PLATE_RING]);

  let chosenPlateId = candidates[seed % candidates.length];
  if (candidates.length > 1 && recentBlocked.has(chosenPlateId)) {
    const nonRecent = candidates.filter((id) => !recentBlocked.has(id));
    if (nonRecent.length > 0) {
      chosenPlateId = nonRecent[seed % nonRecent.length];
    }
  }

  RECENT_PLATE_RING.push(chosenPlateId);
  if (RECENT_PLATE_RING.length > MAX_RECENT_RING) {
    RECENT_PLATE_RING.shift();
  }

  const plateMeta = EDITORIAL_PLATES_CATALOG[chosenPlateId] || EDITORIAL_PLATES_CATALOG['spot-gold-vault'];
  let platePath = path.join(PLATES_DIR, plateMeta.fileName);
  if (!fs.existsSync(platePath)) {
    platePath = path.join(process.cwd(), 'public', 'assets', 'goldprice', 'gold-bullion-weights.webp');
  }

  // Subtle deterministic crop variation (94%..100% focal window) so covers using the same base plate look distinct
  const zoomVariant = seed % 5;
  const cropScale = zoomVariant === 0 ? 1.0 : 0.94 + (zoomVariant % 3) * 0.02;
  const extractW = Math.round(1200 * cropScale);
  const extractH = Math.round(630 * cropScale);
  const maxLeft = Math.max(0, 1200 - extractW);
  const maxTop = Math.max(0, 630 - extractH);
  const left = maxLeft > 0 ? (seed * 7) % (maxLeft + 1) : 0;
  const top = maxTop > 0 ? (seed * 11) % (maxTop + 1) : 0;
  const shouldFlop = plateMeta.allowMirror && ((seed >> 4) & 1) === 1;

  let basePipeline = sharp(platePath).resize(1200, 630, { fit: 'cover', position: 'center' });
  if (shouldFlop) {
    basePipeline = basePipeline.flop();
  }
  const normalizedBase = await basePipeline.toBuffer();

  let croppedPipeline = sharp(normalizedBase);
  if (extractW < 1200 && extractH < 630) {
    croppedPipeline = croppedPipeline
      .extract({ left, top, width: extractW, height: extractH })
      .resize(1200, 630, { fit: 'cover' });
  }

  // Slight editorial color-temperature & contrast nuance per seed
  const brightness = 0.97 + ((seed % 5) * 0.012);
  const saturation = 0.98 + (((seed >> 3) % 5) * 0.02);

  const overlaySvgBuf = buildFontFreeEditorialOverlaySvg(seed, plateMeta.accentHex, plateMeta.secondaryHex);
  const iconBuf = await getWatermarkIconBuffer();

  const composites: OverlayOptions[] = [{ input: overlaySvgBuf, top: 0, left: 0 }];
  if (iconBuf) {
    composites.push({ input: iconBuf, left: 40, top: 554 });
  }

  const finalWebpBuf = await croppedPipeline
    .modulate({ brightness, saturation })
    .composite(composites)
    .webp({ quality: 84, effort: 4 })
    .toBuffer();

  if (!fs.existsSync(PUBLIC_COVERS_DIR)) {
    fs.mkdirSync(PUBLIC_COVERS_DIR, { recursive: true });
  }
  if (!fs.existsSync(RUNTIME_COVERS_DIR)) {
    fs.mkdirSync(RUNTIME_COVERS_DIR, { recursive: true });
  }

  const publicDiskPath = path.join(PUBLIC_COVERS_DIR, `${safeSlug}.webp`);
  const runtimeDiskPath = path.join(RUNTIME_COVERS_DIR, `${safeSlug}.webp`);
  fs.writeFileSync(publicDiskPath, finalWebpBuf);
  fs.writeFileSync(runtimeDiskPath, finalWebpBuf);

  const isAr = (params.language || 'ar') === 'ar';
  const imageAlt = truncateOnWordBoundary(
    isAr
      ? `${params.title} — ${plateMeta.themeLabelAr} | منصة نبض الذهب مباشر`
      : `${params.title} — ${plateMeta.themeLabelEn} | نبض الذهب مباشر`,
    135
  );

  return {
    imageUrl: `/uploads/news_covers/${safeSlug}.webp`,
    diskPath: publicDiskPath,
    imageAlt,
    plateId: plateMeta.id,
  };
}
