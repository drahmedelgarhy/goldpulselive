import fs from 'fs';
import path from 'path';
import type {
  CmsArticleRecord,
  CmsArticleStatus,
  CmsSourceRef,
  EditorialFormat,
  NewsDiscoveryCandidate,
  NewsSourceRecord,
} from './types';
import { appendAuditLog } from './auditAndVersioning';
import {
  createCmsArticle,
  getPlatformConfig,
  listCmsArticles,
  sanitizeHtmlContent,
  updateCmsArticle,
  validateNavDestination,
} from './cmsAndConfigStore';
import {
  getLocalAiStatus,
  runLocalEditorialModel,
  sanitizeArabicEditorialProse,
  stripPromptMetadataLeaks,
  truncateOnWordBoundary,
} from './localAiManager';
import { generateEditorialNewsCoverWebp } from './editorialCoverGenerator';

const SOURCES_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'newsroom_sources_store.json');
const CANDIDATES_STORE_PATH = path.join(process.cwd(), 'src', 'data', 'newsroom_candidates_store.json');

export const EDITORIAL_FORMATS_11: readonly EditorialFormat[] = [
  'breaking_news',
  'daily_market_news',
  'gold_analysis',
  'silver_analysis',
  'currency_report',
  'stock_market_report',
  'global_economic_report',
  'weekly_review',
  'monthly_review',
  'country_gold_report',
  'crypto_market_report',
] as const;

export interface CandidateVerificationDetails {
  duplicateScore: number;
  eventDateValid: boolean;
  dateValidationNote: string;
  entities: string[];
  factualPoints: string[];
  commentaryPoints: string[];
  sourceReferences: CmsSourceRef[];
  checksPassed: number;
  checksTotal: number;
  verificationSummary: string;
}

export interface NewsDiscoveryCandidateRecord extends NewsDiscoveryCandidate {
  language?: 'ar' | 'en';
  verificationDetails?: CandidateVerificationDetails;
  reviewerNote?: string;
}

export interface QualityGateCheckItem {
  key: string;
  label: string;
  passed: boolean;
  critical: boolean;
  points: number;
  message: string;
}

export interface QualityGateReport {
  passed: boolean;
  score: number;
  duplicateScore: number;
  issues: string[];
  checks: QualityGateCheckItem[];
}

const DEFAULT_NEWS_SOURCES: NewsSourceRecord[] = [
  {
    id: 'src_gdelt_gold',
    name: 'GDELT 2.0 Doc API',
    website: 'https://www.gdeltproject.org/',
    endpoint:
      'https://api.gdeltproject.org/api/v2/doc/doc?query=(gold%20OR%20XAU%20OR%20bullion%20OR%20%22federal%20reserve%22)%20sourcelang:eng&mode=ArtList&maxrecords=20&format=json',
    sourceKind: 'gdelt',
    language: 'en',
    region: 'global',
    categories: ['global-spot-metals', 'central-banks-fed'],
    pollingMinutes: 30,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public open metadata & links only — never copy full copyrighted body text; synthesize original prose with source attribution.',
    enabled: true,
  },
  {
    id: 'src_investing_commodities',
    name: 'Investing.com Commodities RSS',
    website: 'https://www.investing.com/',
    endpoint: 'https://www.investing.com/rss/news_25.rss',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categories: ['global-spot-metals', 'inflation-and-usd'],
    pollingMinutes: 20,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public RSS headlines & snippets only — independent rewrite and explicit source link required.',
    enabled: true,
  },
  {
    id: 'src_fxstreet_macro',
    name: 'FXStreet Gold & Macro RSS',
    website: 'https://www.fxstreet.com/',
    endpoint: 'https://www.fxstreet.com/rss/news',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categories: ['global-spot-metals', 'central-banks-fed'],
    pollingMinutes: 20,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public RSS metadata & summary only — corroborate claims across independent sources before publishing.',
    enabled: true,
  },
  {
    id: 'src_fed_press',
    name: 'Federal Reserve Press Releases RSS',
    website: 'https://www.federalreserve.gov/',
    endpoint: 'https://www.federalreserve.gov/feeds/press_all.xml',
    sourceKind: 'rss',
    language: 'en',
    region: 'north-america',
    categories: ['central-banks-fed', 'inflation-and-usd'],
    pollingMinutes: 30,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Official Federal Reserve public releases — attribute Federal Reserve directly and preserve exact policy figures.',
    enabled: true,
  },
  {
    id: 'src_ecb_press',
    name: 'ECB Press Releases RSS',
    website: 'https://www.ecb.europa.eu/',
    endpoint: 'https://www.ecb.europa.eu/rss/press.html',
    sourceKind: 'rss',
    language: 'en',
    region: 'europe',
    categories: ['central-banks-fed', 'global-spot-metals'],
    pollingMinutes: 30,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Official European Central Bank releases — attribute ECB directly with publication timestamp.',
    enabled: true,
  },
  {
    id: 'src_coindesk_rss',
    name: 'CoinDesk RSS',
    website: 'https://www.coindesk.com/',
    endpoint: 'https://www.coindesk.com/arc/outboundfeeds/rss/',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categories: ['crypto-market-report'],
    pollingMinutes: 30,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public RSS metadata & summary only — rewrite independently with CoinDesk attribution.',
    enabled: true,
  },
  {
    id: 'src_gdelt_silver_metals',
    name: 'GDELT 2.0 Silver & Precious Metals API',
    website: 'https://www.gdeltproject.org/',
    endpoint:
      'https://api.gdeltproject.org/api/v2/doc/doc?query=(silver%20OR%20XAG%20OR%20%22precious%20metals%22%20OR%20LBMA%20OR%20bullion)%20sourcelang:eng&mode=ArtList&maxrecords=20&format=json',
    sourceKind: 'gdelt',
    language: 'en',
    region: 'global',
    categories: ['silver-and-platinum', 'global-spot-metals'],
    pollingMinutes: 30,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public open metadata & links only — never copy full copyrighted body text; synthesize original prose with source attribution.',
    enabled: true,
  },
  {
    id: 'src_investing_metals_silver',
    name: 'Investing.com Precious Metals & Silver RSS',
    website: 'https://www.investing.com/',
    endpoint: 'https://www.investing.com/rss/commodities_Metals.rss',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categories: ['silver-and-platinum', 'global-spot-metals'],
    pollingMinutes: 25,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Public RSS headlines & snippets only — independent rewrite and explicit source link required.',
    enabled: true,
  },
  {
    id: 'src_boe_central_bank',
    name: 'Bank of England Monetary Policy RSS',
    website: 'https://www.bankofengland.co.uk/',
    endpoint: 'https://www.bankofengland.co.uk/rss/news',
    sourceKind: 'rss',
    language: 'en',
    region: 'europe',
    categories: ['central-banks-fed', 'global-spot-metals'],
    pollingMinutes: 45,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Official Bank of England public releases — attribute Bank of England directly with publication timestamp.',
    enabled: true,
  },
  {
    id: 'src_bis_central_banks',
    name: 'BIS Central Bankers Speeches RSS',
    website: 'https://www.bis.org/',
    endpoint: 'https://www.bis.org/doclist/cbspeeches.rss',
    sourceKind: 'rss',
    language: 'en',
    region: 'global',
    categories: ['central-banks-fed', 'inflation-and-usd'],
    pollingMinutes: 45,
    lastCheckedAt: null,
    lastSuccessAt: null,
    healthStatus: 'untested',
    usageRestriction:
      'Official Bank for International Settlements central bank releases — attribute BIS and speaking institution directly.',
    enabled: true,
  },
];

function safeWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore temp file cleanup error
    }
  }
}

function loadAllCmsArticles(): CmsArticleRecord[] {
  const first = listCmsArticles({ page: 1, limit: 200 });
  const all = [...first.items];
  for (let p = 2; p <= first.totalPages; p++) {
    const next = listCmsArticles({ page: p, limit: 200 });
    all.push(...next.items);
  }
  return all;
}

function loadSourcesFromDisk(): NewsSourceRecord[] {
  try {
    if (fs.existsSync(SOURCES_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SOURCES_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // Fall back to default legal sources
  }
  return DEFAULT_NEWS_SOURCES.map((s) => ({ ...s, categories: [...s.categories] }));
}

function saveSourcesToDisk(sources: NewsSourceRecord[]): void {
  safeWriteJson(SOURCES_STORE_PATH, sources);
}

function loadCandidatesFromDisk(): NewsDiscoveryCandidateRecord[] {
  try {
    if (fs.existsSync(CANDIDATES_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CANDIDATES_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Empty initial candidates
  }
  return [];
}

function saveCandidatesToDisk(candidates: NewsDiscoveryCandidateRecord[]): void {
  safeWriteJson(CANDIDATES_STORE_PATH, candidates.slice(0, 600));
}

function assertSafeExternalHttpUrl(rawUrl: string): string {
  const clean = String(rawUrl || '').trim();
  let parsed: URL;
  try {
    parsed = new URL(clean);
  } catch {
    throw new Error('Invalid source URL');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Source endpoint must use http or https');
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host === '0.0.0.0' ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(host)
  ) {
    throw new Error('Private or loopback network source URLs are forbidden');
  }
  return parsed.toString();
}

export function getSources(): NewsSourceRecord[] {
  return loadSourcesFromDisk();
}

export function upsertSource(
  input: Partial<NewsSourceRecord> & { name: string; endpoint: string },
  actorEmail = 'admin@goldpulselive.com'
): NewsSourceRecord {
  const safeEndpoint = assertSafeExternalHttpUrl(input.endpoint);
  const safeWebsite = input.website
    ? assertSafeExternalHttpUrl(input.website)
    : new URL(safeEndpoint).origin;

  const sources = loadSourcesFromDisk();
  const existingIdx = input.id ? sources.findIndex((s) => s.id === input.id) : -1;
  const pollingMinutes = Math.min(1440, Math.max(5, Number(input.pollingMinutes) || 30));

  const record: NewsSourceRecord = {
    id: input.id && input.id.trim() ? input.id.trim() : `src_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    name: String(input.name || '').trim(),
    website: safeWebsite,
    endpoint: safeEndpoint,
    sourceKind: input.sourceKind === 'gdelt' || input.sourceKind === 'official_json' ? input.sourceKind : 'rss',
    language: input.language === 'ar' ? 'ar' : 'en',
    region: String(input.region || 'global').trim(),
    categories: Array.isArray(input.categories) && input.categories.length > 0 ? input.categories.map(String) : ['global-spot-metals'],
    pollingMinutes,
    lastCheckedAt: existingIdx >= 0 ? sources[existingIdx].lastCheckedAt ?? null : null,
    lastSuccessAt: existingIdx >= 0 ? sources[existingIdx].lastSuccessAt ?? null : null,
    healthStatus: input.healthStatus || (existingIdx >= 0 ? sources[existingIdx].healthStatus : 'untested'),
    usageRestriction:
      String(input.usageRestriction || '').trim() ||
      'Public feed metadata only — independent rewrite and attribution required.',
    enabled: input.enabled !== undefined ? Boolean(input.enabled) : true,
  };

  if (!record.name) {
    throw new Error('Source name is required');
  }

  const prev = existingIdx >= 0 ? sources[existingIdx] : null;
  if (existingIdx >= 0) {
    sources[existingIdx] = record;
  } else {
    sources.push(record);
  }
  saveSourcesToDisk(sources);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'automated_newsroom',
      action: existingIdx >= 0 ? 'update_news_source' : 'create_news_source',
      targetId: record.id,
      previousValue: prev,
      newValue: record,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return record;
}

export function toggleSource(
  sourceId: string,
  enabled: boolean,
  actorEmail = 'admin@goldpulselive.com'
): NewsSourceRecord | null {
  const sources = loadSourcesFromDisk();
  const idx = sources.findIndex((s) => s.id === sourceId);
  if (idx < 0) return null;
  const prev = sources[idx].enabled;
  sources[idx] = { ...sources[idx], enabled: Boolean(enabled) };
  saveSourcesToDisk(sources);
  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'automated_newsroom',
      action: 'toggle_news_source',
      targetId: sourceId,
      previousValue: prev,
      newValue: Boolean(enabled),
      status: 'success',
    });
  } catch {
    // Non-fatal
  }
  return sources[idx];
}

export function deleteSource(sourceId: string, actorEmail = 'admin@goldpulselive.com'): boolean {
  const sources = loadSourcesFromDisk();
  const idx = sources.findIndex((s) => s.id === sourceId);
  if (idx < 0) return false;
  const removed = sources[idx];
  sources.splice(idx, 1);
  saveSourcesToDisk(sources);
  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'automated_newsroom',
      action: 'delete_news_source',
      targetId: sourceId,
      previousValue: removed,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }
  return true;
}

// ==========================================
// TEXT NORMALIZATION & 3-GRAM SHINGLE ENGINE
// ==========================================

function decodeXmlEntities(raw: string): string {
  return String(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCharCode(code) : '';
    })
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeUrlForDedupe(rawUrl: string): string {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    const paramsToDrop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid'];
    for (const p of paramsToDrop) parsed.searchParams.delete(p);
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    const qs = parsed.searchParams.toString();
    return `${parsed.hostname.toLowerCase()}${cleanPath}${qs ? `?${qs}` : ''}`;
  } catch {
    return String(rawUrl || '').trim().toLowerCase();
  }
}

function normalizeTextForShingles(text: string): string {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function build3GramShingles(text: string): Set<string> {
  const norm = normalizeTextForShingles(text);
  const shingles = new Set<string>();
  if (!norm) return shingles;
  if (norm.length < 3) {
    shingles.add(norm);
    return shingles;
  }
  for (let i = 0; i <= norm.length - 3; i++) {
    shingles.add(norm.slice(i, i + 3));
  }
  // Also add 3-word shingles for multi-word phrase overlap
  const words = norm.split(' ').filter((w) => w.length > 1);
  for (let i = 0; i <= words.length - 3; i++) {
    shingles.add(`w:${words[i]}_${words[i + 1]}_${words[i + 2]}`);
  }
  return shingles;
}

export function computeJaccard3Gram(textA: string, textB: string): number {
  const a = build3GramShingles(textA);
  const b = build3GramShingles(textB);
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union > 0 ? Number((intersection / union).toFixed(4)) : 0;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'after', 'amid', 'into', 'over', 'says', 'said',
  'today', 'news', 'report', 'market', 'markets', 'price', 'prices', 'are', 'was', 'were', 'has', 'have',
  'will', 'more', 'than', 'about', 'near', 'around', 'في', 'من', 'على', 'إلى', 'عن', 'مع', 'اليوم', 'أسعار',
]);

function extractKeywords(text: string): Set<string> {
  const norm = normalizeTextForShingles(text);
  const tokens = norm.split(' ').filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
  return new Set(tokens);
}

// ==========================================
// 10-STEP VERIFICATION HELPERS
// ==========================================

const KNOWN_ENTITIES: Array<{ pattern: RegExp; canonical: string }> = [
  { pattern: /\b(federal reserve|the fed|fomc)\b|الاحتياطي الفيدرالي|الفيدرالي/i, canonical: 'Federal Reserve' },
  { pattern: /\b(ecb|european central bank)\b|المركزي الأوروبي/i, canonical: 'ECB' },
  { pattern: /\b(lbma|london bullion)\b/i, canonical: 'LBMA' },
  { pattern: /\b(wgc|world gold council)\b|مجلس الذهب العالمي/i, canonical: 'WGC' },
  { pattern: /\b(imf|international monetary fund)\b|صندوق النقد/i, canonical: 'IMF' },
  { pattern: /\b(comex|cme group)\b/i, canonical: 'COMEX' },
  { pattern: /\b(bank of england|boe)\b/i, canonical: 'Bank of England' },
  { pattern: /\b(bank of japan|boj)\b/i, canonical: 'Bank of Japan' },
  { pattern: /\b(pboc|people's bank of china)\b/i, canonical: 'PBOC' },
  { pattern: /\b(central bank of egypt|cbe)\b|البنك المركزي المصري/i, canonical: 'CBE' },
  { pattern: /\b(sama|saudi central bank)\b|البنك المركزي السعودي/i, canonical: 'SAMA' },
  { pattern: /\b(world bank)\b|البنك الدولي/i, canonical: 'World Bank' },
  { pattern: /\b(sec|u\.s\. treasury|treasury)\b/i, canonical: 'US Treasury / SEC' },
];

function extractEntities(text: string): string[] {
  const found: string[] = [];
  for (const item of KNOWN_ENTITIES) {
    if (item.pattern.test(text)) found.push(item.canonical);
  }
  return Array.from(new Set(found));
}

export function extractNumericClaims(text: string): { claims: string[]; sanityIssues: string[] } {
  const matches =
    text.match(
      /(?:\$\s?\d[\d,]*(?:\.\d+)?|\d[\d,]*(?:\.\d+)?\s?(?:USD|EGP|SAR|AED|JOD|KWD|EUR|GBP|%|bps|basis points|نقطة أساس|دولار|جنيه|ريال|درهم|دينار))/gi
    ) || [];
  const claims = Array.from(new Set(matches.map((m) => m.replace(/\s+/g, ' ').trim()))).slice(0, 12);
  const sanityIssues: string[] = [];

  // Strict word-boundary regex so words like "bounce" or "announce" never trigger false ounce alerts
  const hasPreciousMetalOunceContext =
    /\b(gold|xau|silver|xag|ounce|bullion)\b|أونصة|الذهب|الفضة/i.test(text);
  const hasMacroAggregateScale =
    /\b(million|billion|trillion|tonnes|tons|reserve|reserves|etf|inflow|outflow)\b|مليون|مليار|تريليون|طن|احتياطي/i.test(
      text
    );

  for (const claim of claims) {
    const numMatch = claim.match(/(\d[\d,]*(?:\.\d+)?)/);
    if (!numMatch) continue;
    const val = Number(numMatch[1].replace(/,/g, ''));
    if (!Number.isFinite(val)) continue;
    if (claim.includes('%') && val > 500) {
      sanityIssues.push(`Implausible percentage claim detected: ${claim}`);
    }
    if ((claim.includes('$') || /\busd\b/i.test(claim)) && hasPreciousMetalOunceContext && !hasMacroAggregateScale) {
      if (val > 25000 && val < 1000000) {
        sanityIssues.push(`Implausible XAU/USD ounce claim detected: ${claim}`);
      }
    }
  }
  return { claims, sanityIssues };
}

const RELEVANT_PRECIOUS_METALS_OR_MACRO_PATTERNS: Array<{ label: string; regex: RegExp }> = [
  {
    label: 'precious_metals',
    regex:
      /\b(gold|xau|xauusd|silver|xag|xagusd|platinum|palladium|bullion|precious metals?|karat|carat|24k|22k|21k|18k|troy ounce|lbma|comex|world gold council|wgc|sovereign gold|gold coins?|gold bars?|silver bars?|gold reserves?|gold etfs?|silver etfs?|gold miners?|gold mining|silver mining)\b|الذهب|ذهب|الفضة|فضة|سبائك|سبيكة|أونصة|أوقية|عيار\s*(?:24|22|21|18)|الصاغة|جنيه\s*ذهب|المعادن\s*الثمينة|المعادن\s*النفيسة|المعدن\s*الأصفر|البلاتين/i,
  },
  {
    label: 'central_banks_monetary',
    regex:
      /\b(federal reserve|fomc|the fed|fed chair|powell|ecb|european central bank|lagarde|bank of england|boe|bank of japan|boj|pboc|imf|bis|central banks?|monetary policy|interest rates?|rate cuts?|rate hikes?|basis points|bps|quantitative tightening|quantitative easing|sovereign reserves?)\b|الفيدرالي|الاحتياطي\s*الفيدرالي|البنك\s*المركزي|البنوك\s*المركزية|أسعار\s*الفائدة|سعر\s*الفائدة|السياسة\s*النقدية|نقطة\s*أساس|صندوق\s*النقد/i,
  },
  {
    label: 'inflation_yields_fx',
    regex:
      /\b(inflation|deflation|stagflation|cpi|pce|core inflation|treasury yields?|bond yields?|real yields?|10-year yield|us dollar|dollar index|dxy|exchange rates?|devaluation|currency peg|foreign reserves?|usd\/egp|usd\/sar|usd\/aed|usd\/jod|usd\/kwd|safe[- ]haven)\b|التضخم|مؤشر\s*أسعار\s*المستهلكين|عوائد\s*السندات|العوائد\s*الحقيقية|مؤشر\s*الدولار|سعر\s*الصرف|أسعار\s*الصرف|الاحتياطي\s*النقدي|ملاذ\s*آمن|الجنيه\s*المصري|الريال\s*السعودي|الدرهم\s*الإماراتي|الدينار/i,
  },
];

const EXPLICIT_OFF_TOPIC_PATTERNS =
  /\b(pet insurance|vet bills?|veterinary|dog food|cat food|godaddy|netflix|spotify|gaming console|celebrity|box office|nba|nfl|premier league|champions league|clinical trial|fda approval|cancer drug|weight[- ]loss drug|vaccine trial|airline baggage|restaurant chain|fast food)\b/i;

export function evaluateTopicRelevance(
  title: string,
  snippet: string,
  _categoryHint?: string
): { relevant: boolean; reason: string; matchedTerms: string[] } {
  const combined = `${String(title || '')} ${String(snippet || '')}`.trim();
  if (!combined) {
    return { relevant: false, reason: 'off_topic_not_precious_metals_or_macro', matchedTerms: [] };
  }

  const matchedTerms: string[] = [];
  for (const group of RELEVANT_PRECIOUS_METALS_OR_MACRO_PATTERNS) {
    const match = combined.match(group.regex);
    if (match && match[0]) {
      matchedTerms.push(`${group.label}:${match[0].toLowerCase()}`);
    }
  }

  const hasDirectMetalsMention = matchedTerms.some((m) => m.startsWith('precious_metals:'));
  if (EXPLICIT_OFF_TOPIC_PATTERNS.test(combined) && !hasDirectMetalsMention) {
    return {
      relevant: false,
      reason: 'off_topic_not_precious_metals_or_macro',
      matchedTerms: [],
    };
  }

  if (matchedTerms.length === 0) {
    return {
      relevant: false,
      reason: 'off_topic_not_precious_metals_or_macro',
      matchedTerms: [],
    };
  }

  return {
    relevant: true,
    reason: 'relevant_precious_metals_or_macro',
    matchedTerms,
  };
}

function detectPriceDirection(text: string): 'up' | 'down' | 'mixed' | 'neutral' {
  const lower = text.toLowerCase();
  const upMatch = /\b(surge[sd]?|rally|rallies|jump[sd]?|climb[sd]?|rise[sd]?|rose|gain[sd]?|soar[sd]?|higher|advance[sd]?)\b|يرتفع|ارتفع|صعد|يصعد|قفز|مكاسب/i.test(
    lower
  );
  const downMatch = /\b(drop[sd]?|plunge[sd]?|fall[sd]?|fell|decline[sd]?|slump[sd]?|dip[sd]?|lower|retreat[sd]?|tumble[sd]?)\b|يهبط|هبط|تراجع|يتراجع|انخفض|خسائر/i.test(
    lower
  );
  if (upMatch && downMatch) return 'mixed';
  if (upMatch) return 'up';
  if (downMatch) return 'down';
  return 'neutral';
}

const MAX_CORROBORATION_PROXIMITY_MS = 72 * 3600_000;

export function detectTopicsOverlap(
  aText: string,
  bText: string,
  aEntities: string[],
  bEntities: string[],
  aPublishedAt?: string,
  bPublishedAt?: string
): boolean {
  if (aPublishedAt !== undefined || bPublishedAt !== undefined) {
    const msA = Date.parse(String(aPublishedAt || ''));
    const msB = Date.parse(String(bPublishedAt || ''));
    if (Number.isNaN(msA) || Number.isNaN(msB)) {
      return false;
    }
    if (Math.abs(msA - msB) > MAX_CORROBORATION_PROXIMITY_MS) {
      return false;
    }
  }

  const kwA = extractKeywords(aText);
  const kwB = extractKeywords(bText);
  let sharedKeywords = 0;
  for (const k of kwA) {
    if (kwB.has(k)) sharedKeywords++;
  }
  const sharedEntities = aEntities.filter((e) => bEntities.includes(e)).length;
  // Disjoint institutional entities (e.g. Federal Reserve vs ECB vs BoE) must not falsely corroborate each other
  if (aEntities.length > 0 && bEntities.length > 0 && sharedEntities === 0) {
    return false;
  }
  const jaccard = computeJaccard3Gram(aText, bText);
  return jaccard >= 0.16 || sharedKeywords >= 4 || (sharedEntities >= 1 && sharedKeywords >= 2);
}

function separateFactAndCommentary(text: string): { factualPoints: string[]; commentaryPoints: string[] } {
  const sentences = text
    .split(/(?<=[.!?؟])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);
  const factualPoints: string[] = [];
  const commentaryPoints: string[] = [];
  const commentaryRegex = /\b(expect[sd]?|forecast[sd]?|analyst[sd]?|strategist[sd]?|may|might|could|outlook|projected|opinion|view)\b|يتوقع|يرجح|تقديرات|محلل|رأي|احتمال/i;

  for (const s of sentences) {
    if (commentaryRegex.test(s)) commentaryPoints.push(s);
    else factualPoints.push(s);
  }
  return { factualPoints, commentaryPoints };
}

export function validatePublicationAndEventDate(
  publishedAtRaw: string,
  text: string
): { valid: boolean; iso: string; note: string } {
  const cleanRaw = String(publishedAtRaw || '').trim();
  const parsedMs = Date.parse(cleanRaw);
  if (!cleanRaw || Number.isNaN(parsedMs)) {
    return {
      valid: false,
      iso: '',
      note: 'Missing or unparseable publication date.',
    };
  }
  const nowMs = Date.now();
  const futureLimitMs = nowMs + 24 * 3600_000;
  const staleLimitMs = nowMs - 60 * 24 * 3600_000;

  if (parsedMs > futureLimitMs) {
    return {
      valid: false,
      iso: new Date(parsedMs).toISOString(),
      note: 'Publication date is more than 24h in the future.',
    };
  }
  if (parsedMs < staleLimitMs) {
    return {
      valid: false,
      iso: new Date(parsedMs).toISOString(),
      note: 'Publication date is older than 60 days.',
    };
  }
  // Check if body explicitly cites an outdated year far from publication year
  const pubYear = new Date(parsedMs).getUTCFullYear();
  const yearMentions = (text.match(/\b(20\d{2})\b/g) || []).map(Number);
  const suspiciousOldYear = yearMentions.find((y) => y < pubYear - 2 && !/since|from|compar|منذ|مقارنة/i.test(text));
  if (suspiciousOldYear) {
    return {
      valid: false,
      iso: new Date(parsedMs).toISOString(),
      note: `Event year mismatch (${suspiciousOldYear} vs publication year ${pubYear}).`,
    };
  }
  return {
    valid: true,
    iso: new Date(parsedMs).toISOString(),
    note: 'Publication and event dates validated.',
  };
}

function classifyNewsCategory(text: string, fallbackCategory?: string): string {
  const lower = text.toLowerCase();
  if (/egypt|cairo|egp|مصر|الصاغة/.test(lower)) return 'egypt-local-gold';
  if (/saudi|uae|dubai|qatar|kuwait|gcc|السعودية|الإمارات|الخليج/.test(lower)) return 'arab-markets';
  if (/fed|fomc|ecb|central bank|powell|lagarde|rate cut|rate hike|الفيدرالي/.test(lower)) return 'central-banks-fed';
  if (/silver|platinum|palladium|xag|الفضة|البلاتين/.test(lower)) return 'silver-and-platinum';
  if (/bitcoin|btc|ethereum|eth|crypto|coindesk|البيتكوين|العملات الرقمية/.test(lower)) return 'crypto-market-report';
  if (/inflation|cpi|pce|dollar|dxy|yield|التضخم|الدولار/.test(lower)) return 'inflation-and-usd';
  return fallbackCategory || 'global-spot-metals';
}

interface RawFetchedItem {
  sourceId: string;
  sourceName: string;
  title: string;
  url: string;
  publishedAt: string;
  snippet: string;
  category?: string;
  language?: 'ar' | 'en';
}

function parseFeedDate(raw: string): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (/^\d{8}T\d{6}Z$/.test(clean)) {
    return `${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T${clean.slice(9, 11)}:${clean.slice(11, 13)}:${clean.slice(13, 15)}Z`;
  }
  const normalized = /^\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2}$/.test(clean)
    ? `${clean.replace(' ', 'T')}Z`
    : clean;
  const ms = Date.parse(normalized);
  return Number.isNaN(ms) ? '' : new Date(ms).toISOString();
}

async function fetchFromSource(src: NewsSourceRecord): Promise<{
  ok: boolean;
  httpStatus: number | null;
  latencyMs: number;
  items: RawFetchedItem[];
  error?: string;
}> {
  const startedAt = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const safeUrl = assertSafeExternalHttpUrl(src.endpoint);
    const resp = await fetch(safeUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'GoldPulse Live-Newsroom/2.0' },
    });
    const latencyMs = Math.max(1, Date.now() - startedAt);
    if (!resp.ok) {
      return { ok: false, httpStatus: resp.status, latencyMs, items: [], error: `HTTP ${resp.status}` };
    }

    if (src.sourceKind === 'gdelt' || src.sourceKind === 'official_json') {
      const json: any = await resp.json().catch(() => null);
      const articles = Array.isArray(json?.articles) ? json.articles : Array.isArray(json?.items) ? json.items : [];
      const mapped: RawFetchedItem[] = articles.slice(0, 15).map((art: any) => {
        const rawDate = art.seendate || art.publishedAt || art.date || '';
        const isoDate = parseFeedDate(String(rawDate));
        return {
          sourceId: src.id,
          sourceName: src.name,
          title: decodeXmlEntities(String(art.title || '')),
          url: String(art.url || art.link || '').trim(),
          publishedAt: isoDate,
          snippet: decodeXmlEntities(String(art.snippet || art.description || art.title || '')),
          category: src.categories[0],
          language: src.language,
        };
      });
      return { ok: true, httpStatus: resp.status, latencyMs, items: mapped.filter((m) => m.title && m.url) };
    }

    const xml = await resp.text();
    const rssItems = xml.match(/<item[\s\S]*?<\/item>/gi) || [];
    const atomEntries = rssItems.length === 0 ? xml.match(/<entry[\s\S]*?<\/entry>/gi) || [] : [];
    const blocks = rssItems.length > 0 ? rssItems : atomEntries;
    const mapped: RawFetchedItem[] = [];

    for (const block of blocks.slice(0, 15)) {
      const title = decodeXmlEntities((block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '');
      const linkText = decodeXmlEntities((block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || [])[1] || '');
      const linkHref = (block.match(/<link[^>]*href=["']([^"']+)["']/i) || [])[1] || '';
      const url = (linkText || linkHref || '').trim();
      const desc = decodeXmlEntities(
        (block.match(/<(?:description|summary|content)[^>]*>([\s\S]*?)<\/(?:description|summary|content)>/i) || [])[1] || ''
      );
      const pubRaw = decodeXmlEntities(
        (block.match(/<(?:pubDate|published|updated|dc:date)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated|dc:date)>/i) || [])[1] || ''
      );
      const publishedAt = parseFeedDate(pubRaw);

      if (title) {
        mapped.push({
          sourceId: src.id,
          sourceName: src.name,
          title,
          url: url || src.website,
          publishedAt,
          snippet: desc || title,
          category: src.categories[0],
          language: src.language,
        });
      }
    }
    return { ok: true, httpStatus: resp.status, latencyMs, items: mapped };
  } catch (err: any) {
    return {
      ok: false,
      httpStatus: null,
      latencyMs: Math.max(1, Date.now() - startedAt),
      items: [],
      error: err?.name === 'AbortError' ? 'timeout' : String(err?.message || 'fetch_failed'),
    };
  } finally {
    clearTimeout(timer);
  }
}

export interface DiscoverySourceResult {
  sourceId: string;
  sourceName: string;
  sourceKind: string;
  endpoint: string;
  ok: boolean;
  httpStatus: number | null;
  itemsFetched: number;
  latencyMs: number;
  healthStatus: string;
  error: string | null;
  sampleTitles: string[];
}

export interface DiscoveryScanResult {
  scannedAt: string;
  dryRun: boolean;
  sourcesChecked: number;
  discoveredCount: number;
  verifiedCount: number;
  awaitingReviewCount: number;
  duplicateCount: number;
  rejectedCount: number;
  sourceResults?: DiscoverySourceResult[];
  candidates: NewsDiscoveryCandidateRecord[];
}

/**
 * Scan enabled legal sources (or deterministic fixtureItems for testing) and run the full
 * 10-step verification pipeline before queuing any story for review or original drafting.
 */
export async function runNewsDiscoveryScan(opts?: {
  sourceIds?: string[];
  dryRun?: boolean;
  fixtureItems?: any[];
  actorEmail?: string;
  respectPollingCooldown?: boolean;
}): Promise<DiscoveryScanResult> {
  const dryRun = Boolean(opts?.dryRun);
  const actorEmail = opts?.actorEmail || 'newsroom@goldpulselive.com';
  const sources = loadSourcesFromDisk();
  const existingCandidates = loadCandidatesFromDisk();
  const existingArticles = loadAllCmsArticles();

  const rawItems: RawFetchedItem[] = [];
  const sourceResults: DiscoverySourceResult[] = [];
  let sourcesChecked = 0;

  if (Array.isArray(opts?.fixtureItems)) {
    sourcesChecked = opts.fixtureItems.length;
    for (const item of opts.fixtureItems) {
      if (!item || typeof item !== 'object') continue;
      rawItems.push({
        sourceId: String(item.sourceId || item.sourceName || 'fixture_source'),
        sourceName: String(item.sourceName || item.source || 'Fixture Source'),
        title: String(item.title || '').trim(),
        url: String(item.url || '').trim(),
        publishedAt: String(item.publishedAt || ''),
        snippet: String(item.snippet || item.description || '').trim(),
        category: item.category ? String(item.category) : undefined,
        language: item.language === 'ar' ? 'ar' : 'en',
      });
    }
  } else {
    const nowMs = Date.now();
    const activeSources = sources.filter((s) => {
      if (!s.enabled) return false;
      if (opts?.sourceIds && opts.sourceIds.length > 0) {
        return opts.sourceIds.includes(s.id);
      }
      if (opts?.respectPollingCooldown && s.lastCheckedAt) {
        const lastMs = Date.parse(s.lastCheckedAt);
        const cooldownMs = Math.max(5, Number(s.pollingMinutes) || 20) * 60_000;
        if (!Number.isNaN(lastMs) && nowMs - lastMs < cooldownMs) {
          return false;
        }
      }
      return true;
    });
    sourcesChecked = activeSources.length;

    const results = await Promise.all(activeSources.map(async (src) => ({ src, res: await fetchFromSource(src) })));
    const nowIso = new Date().toISOString();

    for (const { src, res } of results) {
      const idx = sources.findIndex((s) => s.id === src.id);
      const nextHealth = res.ok ? (res.items.length > 0 ? 'healthy' : 'degraded') : 'offline';
      if (idx >= 0) {
        sources[idx].lastCheckedAt = nowIso;
        if (res.ok) {
          sources[idx].lastSuccessAt = nowIso;
          sources[idx].healthStatus = nextHealth;
        } else {
          sources[idx].healthStatus = 'offline';
        }
      }
      sourceResults.push({
        sourceId: src.id,
        sourceName: src.name,
        sourceKind: src.sourceKind,
        endpoint: src.endpoint,
        ok: res.ok,
        httpStatus: res.httpStatus,
        itemsFetched: res.items.length,
        latencyMs: res.latencyMs,
        healthStatus: nextHealth,
        error: res.error || null,
        sampleTitles: res.items.slice(0, 3).map((it) => it.title),
      });
      if (res.ok) {
        rawItems.push(...res.items);
      }
    }
    if (!dryRun) {
      saveSourcesToDisk(sources);
    }
  }

  // Pre-extract entities, numeric claims, and directions across the batch for multi-source corroboration & conflict checks
  const batchMeta = rawItems.map((item) => {
    const combined = `${item.title} ${item.snippet}`.trim();
    const entities = extractEntities(combined);
    const { claims, sanityIssues } = extractNumericClaims(combined);
    const direction = detectPriceDirection(combined);
    return { item, combined, entities, claims, sanityIssues, direction };
  });

  const processedBatch: NewsDiscoveryCandidateRecord[] = [];
  const comparisonPool: Array<{
    id: string;
    sourceId: string;
    sourceName: string;
    title: string;
    url: string;
    combined: string;
    entities: string[];
    claims: string[];
    direction: 'up' | 'down' | 'mixed' | 'neutral';
    publishedAt: string;
  }> = existingCandidates
    .filter((c) => c.verificationStatus !== 'duplicate' && c.verificationStatus !== 'rejected')
    .slice(0, 120)
    .map((c) => {
      const combined = `${c.title} ${c.snippet}`;
      return {
        id: c.id,
        sourceId: c.sourceId,
        sourceName: c.sourceName,
        title: c.title,
        url: c.url,
        combined,
        entities: c.verificationDetails?.entities || extractEntities(combined),
        claims: c.numericClaims || [],
        direction: detectPriceDirection(combined),
        publishedAt: c.publishedAt,
      };
    });

  for (let i = 0; i < batchMeta.length; i++) {
    const entry = batchMeta[i];
    const { item, combined, entities, claims, sanityIssues, direction } = entry;
    const candidateId = `cand_${Date.now().toString(36)}_${i}_${Math.random().toString(36).slice(2, 6)}`;
    const normUrl = normalizeUrlForDedupe(item.url);

    // Step 1: URL + Title + 3-gram Jaccard duplicate check against existing candidates & CMS articles
    let duplicateOfId: string | null = null;
    let maxDuplicateScore = 0;

    for (const existing of existingCandidates) {
      if (normUrl && normalizeUrlForDedupe(existing.url) === normUrl) {
        duplicateOfId = existing.id;
        maxDuplicateScore = 1;
        break;
      }
      const titleScore = computeJaccard3Gram(item.title, existing.title);
      const bodyScore = computeJaccard3Gram(combined, `${existing.title} ${existing.snippet}`);
      const best = Math.max(titleScore, bodyScore);
      if (best > maxDuplicateScore) maxDuplicateScore = best;
      if (titleScore >= 0.68 || bodyScore >= 0.58) {
        duplicateOfId = existing.id;
        break;
      }
    }

    if (!duplicateOfId) {
      for (const art of existingArticles) {
        const titleScore = computeJaccard3Gram(item.title, `${art.title} ${art.titleEn || ''}`);
        const bodyScore = computeJaccard3Gram(combined, `${art.title} ${art.shortDescription}`);
        const best = Math.max(titleScore, bodyScore);
        if (best > maxDuplicateScore) maxDuplicateScore = best;
        if (titleScore >= 0.68 || bodyScore >= 0.58) {
          duplicateOfId = art.id;
          break;
        }
      }
    }

    if (!duplicateOfId) {
      for (const prevProcessed of processedBatch) {
        if (normUrl && normalizeUrlForDedupe(prevProcessed.url) === normUrl) {
          duplicateOfId = prevProcessed.id;
          maxDuplicateScore = 1;
          break;
        }
        const titleScore = computeJaccard3Gram(item.title, prevProcessed.title);
        const bodyScore = computeJaccard3Gram(combined, `${prevProcessed.title} ${prevProcessed.snippet}`);
        if (titleScore >= 0.72 || bodyScore >= 0.62) {
          duplicateOfId = prevProcessed.id;
          maxDuplicateScore = Math.max(maxDuplicateScore, titleScore, bodyScore);
          break;
        }
      }
    }

    // Step 2: Publication & event date validation
    const dateCheck = validatePublicationAndEventDate(item.publishedAt, combined);

    // Step 2b: Precious-Metals / Monetary / FX topic relevance filter
    const relevanceCheck = evaluateTopicRelevance(item.title, item.snippet, item.category);

    // Step 3 & Step 4: Independent multi-source corroboration & conflict detection (<= 72h proximity enforced)
    const corroboratedBySet = new Set<string>();
    const sourceRefs: CmsSourceRef[] = [
      {
        name: item.sourceName,
        url: item.url,
        publishedAt: dateCheck.iso || undefined,
        verified: false,
      },
    ];
    const conflicts: string[] = [...sanityIssues];

    const allPeers = [
      ...comparisonPool,
      ...batchMeta.map((b, idx) => ({
        id: `batch_${idx}`,
        sourceId: b.item.sourceId,
        sourceName: b.item.sourceName,
        title: b.item.title,
        url: b.item.url,
        combined: b.combined,
        entities: b.entities,
        claims: b.claims,
        direction: b.direction,
        publishedAt: b.item.publishedAt,
      })),
    ];

    if (relevanceCheck.relevant && dateCheck.valid) {
      for (const peer of allPeers) {
        if (peer.sourceId === item.sourceId && peer.sourceName === item.sourceName) continue;
        if (
          !detectTopicsOverlap(
            combined,
            peer.combined,
            entities,
            peer.entities,
            dateCheck.iso,
            peer.publishedAt
          )
        ) {
          continue;
        }

        corroboratedBySet.add(peer.sourceName);
        if (peer.url && !sourceRefs.some((r) => r.url === peer.url)) {
          sourceRefs.push({
            name: peer.sourceName,
            url: peer.url,
            publishedAt: peer.publishedAt || dateCheck.iso,
            verified: true,
          });
        }

        // Direction contradiction check
        if (
          (direction === 'up' && peer.direction === 'down') ||
          (direction === 'down' && peer.direction === 'up')
        ) {
          conflicts.push(
            `Directional conflict with ${peer.sourceName}: "${item.sourceName}" indicates ${direction} while "${peer.sourceName}" indicates ${peer.direction}.`
          );
        }

        // Basis points / rate cut vs hike contradiction
        const bpsA = combined.match(/(\d+)\s?(?:bps|basis points)/i)?.[1];
        const bpsB = peer.combined.match(/(\d+)\s?(?:bps|basis points)/i)?.[1];
        if (bpsA && bpsB && bpsA !== bpsB) {
          conflicts.push(
            `Rate basis-points discrepancy (${bpsA} bps vs ${bpsB} bps between ${item.sourceName} and ${peer.sourceName}).`
          );
        }

        // Spot gold price divergence (> 3%)
        const goldSpotA = Number((combined.match(/\$\s?([1234]\d{3}(?:\.\d+)?)/)?.[1] || '').replace(/,/g, ''));
        const goldSpotB = Number((peer.combined.match(/\$\s?([1234]\d{3}(?:\.\d+)?)/)?.[1] || '').replace(/,/g, ''));
        if (goldSpotA > 1000 && goldSpotB > 1000) {
          const pctDiff = Math.abs(goldSpotA - goldSpotB) / Math.min(goldSpotA, goldSpotB);
          if (pctDiff > 0.03) {
            conflicts.push(`Gold spot figure divergence ($${goldSpotA} vs $${goldSpotB} across sources).`);
          }
        }
      }
    }

    const corroboratedBy = Array.from(corroboratedBySet);
    if (corroboratedBy.length > 0 && conflicts.length === 0 && relevanceCheck.relevant) {
      sourceRefs[0].verified = true;
    }

    // Step 7: Fact vs commentary separation
    const { factualPoints, commentaryPoints } = separateFactAndCommentary(combined);

    // Step 8: Empty / unsupported claim check
    const isEmptyOrUnsupported =
      item.title.trim().length < 10 ||
      (item.snippet.trim().length < 18 && claims.length === 0 && entities.length === 0);

    // Step 10: Strict routing decision (NEVER auto-publish unverified/single-source/conflicting/off-topic!)
    let verificationStatus: NewsDiscoveryCandidate['verificationStatus'] = 'awaiting_review';
    let rejectionReason: string | undefined;
    let checksPassed = 0;

    if (duplicateOfId) {
      verificationStatus = 'duplicate';
    } else if (!relevanceCheck.relevant) {
      verificationStatus = 'rejected';
      rejectionReason = 'off_topic_not_precious_metals_or_macro';
    } else if (isEmptyOrUnsupported || sanityIssues.length > 0) {
      verificationStatus = 'rejected';
      rejectionReason = sanityIssues.length > 0 ? 'implausible_numeric_claim' : 'empty_or_unsupported';
    } else if (!dateCheck.valid || conflicts.length > 0 || corroboratedBy.length === 0) {
      verificationStatus = 'awaiting_review';
    } else {
      verificationStatus = 'verified_multi_source';
    }

    if (!duplicateOfId) checksPassed++;
    if (dateCheck.valid) checksPassed++;
    if (corroboratedBy.length > 0) checksPassed++;
    if (conflicts.length === 0) checksPassed++;
    if (sanityIssues.length === 0) checksPassed++;
    if (entities.length > 0 || relevanceCheck.relevant) checksPassed++;
    if (factualPoints.length > 0 || claims.length > 0) checksPassed++;
    if (!isEmptyOrUnsupported && relevanceCheck.relevant) checksPassed++;
    if (sourceRefs.length > 0) checksPassed++;
    if (verificationStatus === 'verified_multi_source') checksPassed++;

    const candidate: NewsDiscoveryCandidateRecord = {
      id: candidateId,
      sourceId: item.sourceId,
      sourceName: item.sourceName,
      title: item.title,
      url: item.url,
      publishedAt: dateCheck.iso,
      snippet: item.snippet,
      category: relevanceCheck.relevant ? classifyNewsCategory(combined, item.category) : 'off-topic',
      corroboratedBy,
      verificationStatus,
      rejectionReason,
      duplicateOfId,
      numericClaims: claims,
      conflicts,
      draftArticleId: null,
      createdAt: new Date().toISOString(),
      language: item.language || 'en',
      reviewerNote: rejectionReason,
      verificationDetails: {
        duplicateScore: maxDuplicateScore,
        eventDateValid: dateCheck.valid,
        dateValidationNote: dateCheck.note,
        entities,
        factualPoints: factualPoints.slice(0, 4),
        commentaryPoints: commentaryPoints.slice(0, 3),
        sourceReferences: sourceRefs,
        checksPassed,
        checksTotal: 10,
        verificationSummary:
          verificationStatus === 'verified_multi_source'
            ? `Verified across ${corroboratedBy.length + 1} independent sources within 72h with 0 conflicts.`
            : verificationStatus === 'duplicate'
              ? `Duplicate detected against ${duplicateOfId} (score ${maxDuplicateScore}).`
              : verificationStatus === 'rejected'
                ? rejectionReason === 'off_topic_not_precious_metals_or_macro'
                  ? 'Rejected (off_topic_not_precious_metals_or_macro): topic unrelated to precious metals, central banks, or FX.'
                  : 'Rejected due to empty/unsupported or implausible claims.'
                : `Routed strictly to awaiting_review (${corroboratedBy.length === 0 ? 'single-source uncorroborated' : conflicts[0] || dateCheck.note}).`,
      },
    };

    processedBatch.push(candidate);
  }

  // Stop appending repeated duplicate rows onto newsroom_candidates_store.json while keeping existing records intact
  const nonDuplicatesToSave = processedBatch.filter((c) => c.verificationStatus !== 'duplicate');
  if (!dryRun && nonDuplicatesToSave.length > 0) {
    const merged = [...nonDuplicatesToSave, ...existingCandidates].slice(0, 600);
    saveCandidatesToDisk(merged);
    try {
      appendAuditLog({
        actorId: actorEmail,
        actorEmail,
        actorRole: 'Admin',
        module: 'automated_newsroom',
        action: 'run_news_discovery_scan',
        newValue: {
          sourcesChecked,
          discoveredCount: processedBatch.length,
          persistedNonDuplicatesCount: nonDuplicatesToSave.length,
          skippedDuplicatesCount: processedBatch.length - nonDuplicatesToSave.length,
          verifiedCount: processedBatch.filter((c) => c.verificationStatus === 'verified_multi_source').length,
          awaitingReviewCount: processedBatch.filter((c) => c.verificationStatus === 'awaiting_review').length,
          rejectedCount: processedBatch.filter((c) => c.verificationStatus === 'rejected').length,
        },
        status: 'success',
      });
    } catch {
      // Non-fatal
    }
  }

  return {
    scannedAt: new Date().toISOString(),
    dryRun,
    sourcesChecked,
    discoveredCount: processedBatch.length,
    verifiedCount: processedBatch.filter((c) => c.verificationStatus === 'verified_multi_source').length,
    awaitingReviewCount: processedBatch.filter((c) => c.verificationStatus === 'awaiting_review').length,
    duplicateCount: processedBatch.filter((c) => c.verificationStatus === 'duplicate').length,
    rejectedCount: processedBatch.filter((c) => c.verificationStatus === 'rejected').length,
    sourceResults,
    candidates: processedBatch,
  };
}

export function getDiscoveryCandidates(filters?: {
  status?: NewsDiscoveryCandidate['verificationStatus'];
  sourceId?: string;
  limit?: number;
}): NewsDiscoveryCandidateRecord[] {
  let list = loadCandidatesFromDisk();
  if (filters?.status) {
    list = list.filter((c) => c.verificationStatus === filters.status);
  }
  if (filters?.sourceId) {
    list = list.filter((c) => c.sourceId === filters.sourceId);
  }
  if (filters?.limit && filters.limit > 0) {
    list = list.slice(0, filters.limit);
  }
  return list;
}

export function updateCandidateStatus(
  candidateId: string,
  verificationStatus: NewsDiscoveryCandidate['verificationStatus'],
  actorEmail = 'admin@goldpulselive.com',
  reviewerNote?: string
): NewsDiscoveryCandidateRecord | null {
  const list = loadCandidatesFromDisk();
  const idx = list.findIndex((c) => c.id === candidateId);
  if (idx < 0) return null;
  const prev = list[idx].verificationStatus;
  list[idx] = {
    ...list[idx],
    verificationStatus,
    reviewerNote: reviewerNote || list[idx].reviewerNote,
  };
  saveCandidatesToDisk(list);
  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'automated_newsroom',
      action: 'update_candidate_status',
      targetId: candidateId,
      previousValue: prev,
      newValue: verificationStatus,
      reason: reviewerNote,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }
  return list[idx];
}

// ==========================================
// 11-POINT PRE-PUBLISH QUALITY GATE
// ==========================================

export function evaluateArticleQualityGate(
  article: Partial<CmsArticleRecord>,
  existingArticles: CmsArticleRecord[] = [],
  sourceSnippet?: string
): QualityGateReport {
  const title = String(article.title || '').trim();
  const shortDesc = String(article.shortDescription || '').trim();
  const rawContent = String(article.content || '').trim();
  const plainBody = rawContent.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const seoTitle = String(article.seoTitle || '').trim();
  const metaDesc = String(article.metaDescription || '').trim();
  const canonicalUrl = String(article.canonicalUrl || '').trim();
  const slug = String(article.slug || '').trim();
  const internalLinks = Array.isArray(article.internalLinks) ? article.internalLinks : [];
  const sourceRefs = Array.isArray(article.sourceReferences) ? article.sourceReferences : [];

  let duplicateScore = 0;
  for (const existing of existingArticles) {
    if (article.id && existing.id === article.id) continue;
    if (article.publicationKey && existing.publicationKey && article.publicationKey === existing.publicationKey) {
      duplicateScore = 1;
      break;
    }
    const datedSeriesRe = /^(?:gold_daily|daily_news|daily_analysis|daily_local|daily_comparison):.*?\b(\d{4}-\d{2}-\d{2})\b/;
    const matchA = article.publicationKey ? article.publicationKey.match(datedSeriesRe) : null;
    const matchB = existing.publicationKey ? existing.publicationKey.match(datedSeriesRe) : null;
    if (matchA && matchB && matchA[1] && matchB[1] && matchA[1] !== matchB[1]) {
      continue;
    }
    const sim = computeJaccard3Gram(`${title} ${shortDesc}`, `${existing.title} ${existing.shortDescription}`);
    if (sim > duplicateScore) duplicateScore = sim;
  }
  if (sourceSnippet && sourceSnippet.trim().length > 20) {
    const snippetSim = computeJaccard3Gram(plainBody, sourceSnippet);
    if (snippetSim > duplicateScore) duplicateScore = snippetSim;
  }

  const forbiddenHypeRegex =
    /(?:مضمون\s*100%|مؤكد\s*100%|سيرتفع\s+حتماً|سيهبط\s+حتماً|ثراء\s*سريع|أرباح\s*مضمونة|guaranteed\s+profit|risk-free\s+returns|حصرياً?\s*:)/i;
  const promptLeakRegex = /\b(?:Entities|Observed Figures|Figures|Prompt|System Prompt)\s*:/i;
  const unsafeHtmlRegex = /<script\b|javascript:|onerror\s*=|onload\s*=/i;
  const mixedLanguageDefect =
    article.language === 'ar' && Boolean(article.titleEn && String(article.titleEn).trim()) && !Boolean(article.contentEn && String(article.contentEn).trim());

  const checks: QualityGateCheckItem[] = [
    {
      key: 'title_quality',
      label: 'Title length & clarity',
      passed: title.length >= 12 && title.length <= 150 && !promptLeakRegex.test(title),
      critical: true,
      points: 10,
      message:
        title.length >= 12 && !promptLeakRegex.test(title)
          ? 'Title length and cleanliness valid.'
          : 'Title is too short (<12 chars) or contains prompt metadata.',
    },
    {
      key: 'short_description',
      label: 'Short editorial summary',
      passed: shortDesc.length >= 35 && shortDesc.length <= 360 && !promptLeakRegex.test(shortDesc),
      critical: true,
      points: 10,
      message: shortDesc.length >= 35 ? 'Summary length valid.' : 'Short description is missing or too brief.',
    },
    {
      key: 'body_depth',
      label: 'Body editorial depth & structure',
      passed:
        plainBody.length >= 160 &&
        /<(?:p|h2|h3|ul|table)/i.test(rawContent) &&
        !promptLeakRegex.test(plainBody),
      critical: true,
      points: 15,
      message:
        plainBody.length >= 160 && !promptLeakRegex.test(plainBody)
          ? 'Structured editorial body meets depth criteria.'
          : 'Editorial body is insufficient (<160 chars), unstructured, or contains prompt metadata leaks.',
    },
    {
      key: 'originality_dedupe',
      label: 'Originality & non-duplication check',
      passed: duplicateScore < 0.48,
      critical: true,
      points: 15,
      message: duplicateScore < 0.48 ? `Original prose verified (overlap ${duplicateScore}).` : `High overlap/duplication detected (${duplicateScore}).`,
    },
    {
      key: 'format_and_category',
      label: 'Editorial format & category assigned',
      passed: Boolean(article.format && article.category),
      critical: false,
      points: 8,
      message: article.format && article.category ? 'Format and category present.' : 'Missing format or category.',
    },
    {
      key: 'language_valid',
      label: 'Language tag & bilingual completeness consistency',
      passed: (article.language === 'ar' || article.language === 'en') && !mixedLanguageDefect,
      critical: true,
      points: 7,
      message: mixedLanguageDefect
        ? 'Mixed-language defect: titleEn is set while contentEn is empty.'
        : article.language === 'ar' || article.language === 'en'
          ? 'Valid language consistency.'
          : 'Invalid language code.',
    },
    {
      key: 'seo_metadata',
      label: 'SEO title, slug & meta description',
      passed:
        seoTitle.length >= 12 &&
        seoTitle.length <= 65 &&
        metaDesc.length >= 40 &&
        metaDesc.length <= 160 &&
        slug.length >= 3,
      critical: false,
      points: 10,
      message:
        seoTitle.length >= 12 && seoTitle.length <= 65 && metaDesc.length >= 40 && metaDesc.length <= 160
          ? 'SEO metadata complete and within character limits.'
          : 'Incomplete or out-of-bounds SEO title (12-65) / meta description (40-160) / slug.',
    },
    {
      key: 'canonical_and_internal_links',
      label: 'Canonical URL & validated internal links',
      passed:
        canonicalUrl.startsWith('https://') &&
        internalLinks.length >= 1 &&
        internalLinks.every((l) => validateNavDestination(l.path, { allowExternal: false }).valid),
      critical: false,
      points: 7,
      message:
        canonicalUrl.startsWith('https://') && internalLinks.length >= 1
          ? 'Canonical & valid internal links present.'
          : 'Missing canonical URL or invalid internal links.',
    },
    {
      key: 'source_attribution',
      label: 'Source reference attribution',
      passed: sourceRefs.length >= 1 && Boolean(sourceRefs[0]?.name && sourceRefs[0]?.url),
      critical: true,
      points: 8,
      message: sourceRefs.length >= 1 ? 'Attributed source references verified.' : 'Missing source references.',
    },
    {
      key: 'html_safety',
      label: 'HTML XSS / script safety',
      passed: !unsafeHtmlRegex.test(rawContent),
      critical: true,
      points: 5,
      message: !unsafeHtmlRegex.test(rawContent) ? 'Clean HTML.' : 'Unsafe HTML script/event attribute detected.',
    },
    {
      key: 'compliance_and_claims',
      label: 'No false exclusives or guaranteed-profit hype',
      passed: !forbiddenHypeRegex.test(`${title} ${shortDesc} ${plainBody}`),
      critical: true,
      points: 5,
      message: !forbiddenHypeRegex.test(`${title} ${shortDesc} ${plainBody}`)
        ? 'Editorial compliance passed.'
        : 'Forbidden hype or unauthorized exclusive wording detected.',
    },
  ];

  const score = checks.reduce((acc, c) => acc + (c.passed ? c.points : 0), 0);
  const criticalFailure = checks.some((c) => c.critical && !c.passed);
  const issues = checks.filter((c) => !c.passed).map((c) => c.message);

  return {
    passed: score >= 75 && !criticalFailure,
    score,
    duplicateScore,
    issues,
    checks,
  };
}

// ==========================================
// ORIGINAL EDITORIAL COMPOSER (11 FORMATS)
// ==========================================

const FORMAT_LABELS: Record<
  EditorialFormat,
  { arTitlePrefix: string; enTitlePrefix: string; category: string; internalLink: { labelAr: string; labelEn: string; path: string } }
> = {
  breaking_news: {
    arTitlePrefix: 'متابعة عاجلة',
    enTitlePrefix: 'Market Update',
    category: 'breaking-gold',
    internalLink: { labelAr: 'متابعة أخبار الذهب اللحظية', labelEn: 'Live Gold News', path: '/news' },
  },
  daily_market_news: {
    arTitlePrefix: 'التقرير اليومي للأسواق',
    enTitlePrefix: 'Daily Market Briefing',
    category: 'global-spot-metals',
    internalLink: { labelAr: 'أسعار الذهب المباشرة', labelEn: 'Live Gold Prices', path: '/' },
  },
  gold_analysis: {
    arTitlePrefix: 'تحليل سوق الذهب',
    enTitlePrefix: 'Gold Market Analysis',
    category: 'global-spot-metals',
    internalLink: { labelAr: 'أسعار الذهب في مصر', labelEn: 'Egypt Gold Prices', path: '/gold-prices/egypt' },
  },
  silver_analysis: {
    arTitlePrefix: 'تحليل سوق الفضة',
    enTitlePrefix: 'Silver Market Analysis',
    category: 'silver-and-platinum',
    internalLink: { labelAr: 'أسعار الفضة المباشرة', labelEn: 'Live Silver Prices', path: '/silver-prices' },
  },
  currency_report: {
    arTitlePrefix: 'تقرير العملات وأسعار الصرف',
    enTitlePrefix: 'FX & Currency Briefing',
    category: 'inflation-and-usd',
    internalLink: { labelAr: 'حاسبة تحويل العملات', labelEn: 'Currency Tools', path: '/tools' },
  },
  stock_market_report: {
    arTitlePrefix: 'ملخص أسواق الأسهم والمؤشرات',
    enTitlePrefix: 'Equities & Indices Report',
    category: 'global-spot-metals',
    internalLink: { labelAr: 'تغطية الأسواق العالمية', labelEn: 'Global Markets', path: '/markets' },
  },
  global_economic_report: {
    arTitlePrefix: 'تقرير الاقتصاد الكلي والبنوك المركزية',
    enTitlePrefix: 'Global Macro & Central Bank Report',
    category: 'central-banks-fed',
    internalLink: { labelAr: 'التقويم الاقتصادي', labelEn: 'Economic Calendar', path: '/news' },
  },
  weekly_review: {
    arTitlePrefix: 'الحصاد الأسبوعي للذهب والأسواق',
    enTitlePrefix: 'Weekly Precious Metals Review',
    category: 'global-spot-metals',
    internalLink: { labelAr: 'مقارنة أسعار الذهب', labelEn: 'Compare Gold Rates', path: '/gold-prices/compare' },
  },
  monthly_review: {
    arTitlePrefix: 'التقرير الشهري لحركة الذهب والعملات',
    enTitlePrefix: 'Monthly Gold & Macro Review',
    category: 'forecasts-and-institutional',
    internalLink: { labelAr: 'أكاديمية التداول', labelEn: 'Trading Academy', path: '/academy' },
  },
  country_gold_report: {
    arTitlePrefix: 'تقرير أسعار الذهب المحلية',
    enTitlePrefix: 'Country Gold Price Report',
    category: 'egypt-local-gold',
    internalLink: { labelAr: 'أسعار الذهب حسب الدولة', labelEn: 'Gold Prices by Country', path: '/gold-prices' },
  },
  crypto_market_report: {
    arTitlePrefix: 'تقرير الأصول الرقمية والبيتكوين',
    enTitlePrefix: 'Digital Assets & Bitcoin Briefing',
    category: 'crypto-market-report',
    internalLink: { labelAr: 'متابعة العملات الرقمية', labelEn: 'Crypto Markets', path: '/markets' },
  },
  academy_lesson: {
    arTitlePrefix: 'دليل تعليمي',
    enTitlePrefix: 'Educational Guide',
    category: 'learn-trading',
    internalLink: { labelAr: 'الأكاديمية التعليمية', labelEn: 'GoldPulse Live Academy', path: '/academy' },
  },
  landing_page: {
    arTitlePrefix: 'دليل منصة نبض الذهب مباشر',
    enTitlePrefix: 'GoldPulse Live Platform Guide',
    category: 'global-spot-metals',
    internalLink: { labelAr: 'الصفحة الرئيسية', labelEn: 'Home', path: '/' },
  },
};

function makeSafeSlug(text: string, prefix = 'report'): string {
  const ascii = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 56);
  const suffix = Date.now().toString(36).slice(-5);
  return `${ascii || prefix}-${suffix}`;
}

export interface ComposeAiExecution {
  assignedModel: string;
  assignedModelStatus: string;
  ollamaOnline: boolean;
  llamaCppOnline: boolean;
  modelUsed: string;
  providerUsed: 'ollama' | 'llama_cpp' | 'native_rule_engine';
  neuralLocalModelUsed: boolean;
  fallbackUsed: boolean;
  latencyMs: number;
  allowPaidApis: false;
  blockedReason: string | null;
}

const ENTITY_ARABIC_NAMES: Record<string, string> = {
  'Federal Reserve': 'الاحتياطي الفيدرالي FOMC',
  ECB: 'البنك المركزي الأوروبي ECB',
  LBMA: 'سوق لندن للسبائك LBMA',
  WGC: 'مجلس الذهب العالمي WGC',
  IMF: 'صندوق النقد الدولي IMF',
  COMEX: 'بورصة العقود COMEX',
  'Bank of England': 'بنك إنجلترا BOE',
  'Bank of Japan': 'بنك اليابان BOJ',
  PBOC: 'بنك الشعب الصيني PBOC',
  CBE: 'البنك المركزي المصري CBE',
  SAMA: 'البنك المركزي السعودي SAMA',
  'World Bank': 'البنك الدولي',
  'US Treasury / SEC': 'الخزانة الأمريكية',
};

export async function composeOriginalArticle(params: {
  candidate: NewsDiscoveryCandidateRecord;
  format: EditorialFormat;
  language?: 'ar' | 'en';
  allowExclusive?: boolean;
  existingArticles?: CmsArticleRecord[];
}): Promise<{ draft: Partial<CmsArticleRecord>; qualityChecks: QualityGateReport; aiExecution: ComposeAiExecution }> {
  const { candidate, format } = params;
  const lang = params.language || 'ar';
  const meta = FORMAT_LABELS[format] || FORMAT_LABELS.daily_market_news;
  const details = candidate.verificationDetails;
  const entities = details?.entities || extractEntities(`${candidate.title} ${candidate.snippet}`);
  const claims = candidate.numericClaims || [];
  const validPubIso =
    candidate.publishedAt && !Number.isNaN(Date.parse(candidate.publishedAt))
      ? new Date(candidate.publishedAt).toISOString()
      : new Date().toISOString();
  const sourceRefs: CmsSourceRef[] =
    details?.sourceReferences && details.sourceReferences.length > 0
      ? details.sourceReferences.map((r) => ({
          ...r,
          publishedAt: r.publishedAt && !Number.isNaN(Date.parse(r.publishedAt)) ? r.publishedAt : validPubIso,
        }))
      : [
          {
            name: candidate.sourceName,
            url: candidate.url,
            publishedAt: validPubIso,
            verified: candidate.corroboratedBy.length > 0,
          },
        ];

  const aiTaskKey = lang === 'ar' ? 'arabic_writing' : 'english_writing';
  const aiStatus = await getLocalAiStatus();
  const assignedModel = aiStatus.config.taskAssignments[aiTaskKey] || 'native-editorial-composer';
  const assignedModelMeta = aiStatus.config.models.find((m) => m.id === assignedModel);

  const entitiesArabicList = entities.map((e) => ENTITY_ARABIC_NAMES[e] || sanitizeArabicEditorialProse(e)).filter(Boolean);
  const entityLabelAr = entitiesArabicList.length > 0 ? entitiesArabicList.join(' و') : 'أسواق المعادن النفيسة والبنوك المركزية';
  const entityLabelEn = entities.length > 0 ? entities.join(' & ') : 'Global Precious Metals & Monetary Markets';

  // Synthesize fresh topic phrasing using structured input (zero "Entities:" / "Figures:" prompt metadata leaks)
  const modelSynthesis = await runLocalEditorialModel(
    aiTaskKey,
    {
      title: candidate.title,
      text: `${candidate.title}. ${String(candidate.snippet || '').slice(0, 240)}`,
      claims,
      topicAr: entityLabelAr,
    },
    { preferNeuralIfInstalled: true }
  );
  const summarySynthesis =
    lang === 'ar'
      ? await runLocalEditorialModel(
          'summarization',
          {
            title: candidate.title,
            text: `${candidate.title}. ${String(candidate.snippet || '').slice(0, 220)}`,
            claims,
            topicAr: entityLabelAr,
          },
          { preferNeuralIfInstalled: true }
        )
      : null;

  const neuralLocalModelUsed =
    modelSynthesis.providerUsed === 'ollama' || modelSynthesis.providerUsed === 'llama_cpp';
  const aiExecution: ComposeAiExecution = {
    assignedModel,
    assignedModelStatus: assignedModelMeta?.status || 'unknown',
    ollamaOnline: aiStatus.ollamaOnline,
    llamaCppOnline: aiStatus.llamaCppOnline,
    modelUsed: modelSynthesis.modelUsed,
    providerUsed: modelSynthesis.providerUsed,
    neuralLocalModelUsed,
    fallbackUsed: modelSynthesis.fallbackUsed,
    latencyMs: modelSynthesis.latencyMs + (summarySynthesis ? summarySynthesis.latencyMs : 0),
    allowPaidApis: false,
    blockedReason: neuralLocalModelUsed
      ? null
      : !aiStatus.ollamaOnline && !aiStatus.llamaCppOnline
        ? `No neural Local LLM runtime is online/installed on this host (ollamaOnline=${aiStatus.ollamaOnline}, llamaCppOnline=${aiStatus.llamaCppOnline}); assigned model "${assignedModel}" (${assignedModelMeta?.status || 'not_installed'}) fell back to deterministic native_rule_engine (${modelSynthesis.modelUsed}).`
        : `Assigned neural model "${assignedModel}" (${assignedModelMeta?.status || 'not_installed'}) was unavailable and fell back to ${modelSynthesis.modelUsed}.`,
  };

  const claimsArCleaned = claims
    .slice(0, 5)
    .map((c) => sanitizeArabicEditorialProse(c))
    .filter(Boolean);
  const claimsLabelAr = claimsArCleaned.length > 0 ? claimsArCleaned.join('، ') : 'مستويات التداول الفورية الموثقة';
  const claimsLabelEn = claims.length > 0 ? claims.slice(0, 5).join(', ') : 'verified spot benchmarks';
  const pubDateFormatted = validPubIso.slice(0, 10);

  const secondaryInternalLink =
    meta.internalLink.path === '/silver-prices'
      ? { labelAr: 'أسعار الذهب حسب الدولة', labelEn: 'Gold Prices by Country', path: '/gold-prices' }
      : { labelAr: 'أسعار الفضة المباشرة', labelEn: 'Live Silver Prices', path: '/silver-prices' };
  const thirdInternalLink = {
    labelAr: 'الأدوات والحاسبات المالية',
    labelEn: 'Financial Calculators & Tools',
    path: '/tools',
  };

  let title: string;
  let shortDescription: string;
  let contentHtml: string;

  if (lang === 'ar') {
    const cleanSynthesisParagraph = sanitizeArabicEditorialProse(modelSynthesis.output);
    const summaryClean = sanitizeArabicEditorialProse(String(summarySynthesis?.output || ''))
      .replace(/[.!؟]+$/, '')
      .trim();
    const headlineClause =
      truncateOnWordBoundary(summaryClean.split(/[،.؛]/)[0] || '', 72) ||
      `مستجدات ${entityLabelAr} وحركة الذهب والفضة`;
    title = truncateOnWordBoundary(
      `${params.allowExclusive ? 'حصري: ' : ''}${meta.arTitlePrefix}: ${headlineClause} (${pubDateFormatted})`,
      138
    );

    const baseSummary =
      summaryClean.length >= 30
        ? summaryClean
        : `متابعة تحليلية ترصد مستجدات ${entityLabelAr} وتأثيراتها على تسعير أونصة الذهب XAU/USD والفضة XAG/USD وفق القراءات المرجعية (${claimsLabelAr})`;
    shortDescription = truncateOnWordBoundary(
      `${baseSummary} — تغطية تحليلية موثقة بتاريخ ${pubDateFormatted} عبر منصة نبض الذهب مباشر.`,
      320
    );

    const refsHtml = sourceRefs
      .map(
        (r) =>
          `<li><a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.name}</a>${r.publishedAt ? ` (${r.publishedAt.slice(0, 10)})` : ''}</li>`
      )
      .join('');

    contentHtml = `
      <h2>ملخص التطورات الاقتصادية وسياق التحقق المرجعي</h2>
      <p>تتابع غرفة الأخبار في منصة نبض الذهب مباشر المستجدات المرتبطة بملف <strong>${entityLabelAr}</strong> بتاريخ ${pubDateFormatted}، استناداً إلى التحقق المرجعي المتقاطع من البيانات المنشورة عبر المصادر الرسمية والمهنية الموثقة. وتأتي هذه المتابعة لتوضيح انعكاسات السياسة النقدية وحركة السيولة الدولية على عقود الذهب الفورية XAU/USD والفضة XAG/USD في الأسواق العالمية والعربية.</p>
      <p>${cleanSynthesisParagraph}</p>
      <h2>البيانات الموثقة والمؤشرات المرجعية المرصودة</h2>
      <ul>
        <li><strong>القراءات والأرقام الموثقة:</strong> ${claimsLabelAr}</li>
        <li><strong>المؤسسات والجهات المرتبطة بالحدث:</strong> ${entityLabelAr}</li>
        <li><strong>درجة التوثيق التحريري:</strong> ${candidate.verificationStatus === 'verified_multi_source' ? `تحقق متقاطع عبر ${sourceRefs.length} مصادر مستقلة` : 'مرصود من مصدر معلن مع فصل صارم بين الوقائع والتعليقات'}</li>
        <li><strong>توقيت الرصد المرجعي:</strong> ${pubDateFormatted} (UTC)</li>
      </ul>
      <h2>قراءة تحليلية لأثر الحدث على الذهب والفضة وأسعار الصرف</h2>
      <p>تتفاعل أسعار المعادن الثمينة بصورة وثيقة مع إشارات البنوك المركزية وتغيرات العوائد الحقيقية للسندات ومؤشر الدولار DXY؛ إذ يؤدي تراجع تكلفة الفرصة البديلة للاحتفاظ بالأصول غير المدرة للعائد إلى تعزيز جاذبية السبائك الذهبية عيار 24K والفضة النقية عيار 999 بوصفها أدوات تحوطية تقليدية، بينما تنعكس تقلبات أسعار الصرف مباشرة على التسعير المحلي لعيار 21K وعيار 18K. ويمكن متابعة التحديثات الفورية عبر صفحة <a href="${meta.internalLink.path}">${meta.internalLink.labelAr}</a> وكذلك مقارنة حركة المعادن عبر <a href="${secondaryInternalLink.path}">${secondaryInternalLink.labelAr}</a> واستخدام <a href="${thirdInternalLink.path}">${thirdInternalLink.labelAr}</a> لحساب القيمة الفعلية.</p>
      <h2>فصل الحقائق المعلنة عن السيناريوهات السوقية وإخلاء المسؤولية</h2>
      <p>تلتزم منصة نبض الذهب مباشر بالفصل المنهجي التام بين الأرقام الرسمية المسجلة في البيانات المرجعية وبين قراءات المحللين التي تظل مرهونة بصدور بيانات التضخم والوظائف وقرارات الفائدة المقبلة دون أي جزم باتجاه سعري مضمون. <strong>تنبيه قانوني وإخلاء مسؤولية:</strong> تُنشر هذه المادة لأغراض إعلامية وتحليلية فقط، وليست نصيحة استثمارية ولا تُعد توصية بالبيع أو الشراء.</p>
      <h2>المصادر المرجعية الموثقة</h2>
      <ul>${refsHtml}</ul>
    `.trim();
  } else {
    const directionPhrase =
      detectPriceDirection(`${candidate.title} ${candidate.snippet}`) === 'up'
        ? 'upward momentum'
        : detectPriceDirection(`${candidate.title} ${candidate.snippet}`) === 'down'
          ? 'downward pressure'
          : 'balanced two-way session positioning';

    title = truncateOnWordBoundary(
      `${params.allowExclusive ? 'Exclusive: ' : ''}${meta.enTitlePrefix}: ${entityLabelEn} & Precious Metals Impact (${pubDateFormatted})`,
      138
    );
    shortDescription = truncateOnWordBoundary(
      `Independent GoldPulse Live newsroom analysis examining ${directionPhrase} linked to ${entityLabelEn} and verified benchmarks (${claimsLabelEn}) across ${sourceRefs.length} attributed source(s) on ${pubDateFormatted}.`,
      320
    );

    const refsHtml = sourceRefs
      .map(
        (r) =>
          `<li><a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.name}</a>${r.publishedAt ? ` (${r.publishedAt.slice(0, 10)})` : ''}</li>`
      )
      .join('');

    contentHtml = `
      <h2>Verified Market Overview & Macro Context</h2>
      <p>GoldPulse Live editorial intelligence tracks ${directionPhrase} connected to <strong>${entityLabelEn}</strong> as of ${pubDateFormatted}, synthesized independently from verified public disclosures by ${sourceRefs.map((s) => s.name).join(' and ')}. Institutional desks continue to weigh real sovereign yields, currency liquidity, and central bank balance-sheet guidance across spot XAU/USD and XAG/USD markets.</p>
      <p>${stripPromptMetadataLeaks(modelSynthesis.output)}</p>
      <h2>Documented Data Points & Institutional Entities</h2>
      <ul>
        <li><strong>Verified Benchmarks:</strong> ${claimsLabelEn}</li>
        <li><strong>Institutions Referenced:</strong> ${entityLabelEn}</li>
        <li><strong>Corroboration Status:</strong> ${candidate.verificationStatus === 'verified_multi_source' ? `Cross-checked across ${sourceRefs.length} independent sources within 72 hours` : 'Single-source attributed release queued for editorial review'}</li>
      </ul>
      <h2>Transmission to Spot Bullion & Regional Pricing</h2>
      <p>Shifts in monetary policy expectations and foreign-exchange spreads directly influence international troy ounce benchmarks as well as physical 24K and 21K retail pricing. Readers can monitor live spot updates on <a href="${meta.internalLink.path}">${meta.internalLink.labelEn}</a>, track industrial and monetary silver trends via <a href="${secondaryInternalLink.path}">${secondaryInternalLink.labelEn}</a>, and evaluate gram conversions with <a href="${thirdInternalLink.path}">${thirdInternalLink.labelEn}</a>.</p>
      <h2>Fact vs. Commentary Attribution & Risk Disclosure</h2>
      <p>Reported numerical benchmarks reflect published institutional releases and exchange quotes, whereas forward-looking rate or price paths represent market commentary subject to upcoming macroeconomic data. <strong>Risk Disclaimer:</strong> This report is published for informational and analytical purposes only and does not constitute financial or investment advice.</p>
      <h2>Attributed References</h2>
      <ul>${refsHtml}</ul>
    `.trim();
  }

  const cleanContent = sanitizeHtmlContent ? sanitizeHtmlContent(contentHtml) : contentHtml;
  const slug = makeSafeSlug(candidate.title || `${format}-${pubDateFormatted}`, format);
  const seoTitle = truncateOnWordBoundary(title, 62, ' | نبض الذهب مباشر');
  const metaDescription = truncateOnWordBoundary(shortDescription, 158);
  const canonicalUrl = `https://goldpulselive.com/news/${slug}`;
  const nowIso = new Date().toISOString();
  const resolvedCategory =
    candidate.category && candidate.category !== 'off-topic' ? candidate.category : meta.category;
  const generatedCover = await generateEditorialNewsCoverWebp({
    slug,
    title,
    category: resolvedCategory,
    language: lang,
  });
  const featuredImage = generatedCover.imageUrl;
  const schemaType: 'NewsArticle' | 'Article' = format === 'academy_lesson' ? 'Article' : 'NewsArticle';

  const draft: Partial<CmsArticleRecord> = {
    format,
    title,
    // Strictly avoid mixed-language defect: never set titleEn while leaving contentEn empty
    titleEn: lang === 'en' ? title : undefined,
    slug,
    shortDescription,
    shortDescriptionEn: lang === 'en' ? shortDescription : undefined,
    content: cleanContent,
    contentEn: lang === 'en' ? cleanContent : undefined,
    featuredImage,
    imageAlt: generatedCover.imageAlt,
    category: resolvedCategory,
    tags: Array.from(
      new Set(
        lang === 'ar'
          ? [...entitiesArabicList, 'الذهب', 'الفضة', 'GoldPulse Live']
          : [...entities, format, 'GoldPulse Live']
      )
    ).slice(0, 8),
    author: 'GoldPulse Live Editorial Desk',
    isFeatured: false,
    isUrgent: format === 'breaking_news' && candidate.verificationStatus === 'verified_multi_source',
    language: lang,
    status: 'awaiting_review',
    seoTitle,
    metaDescription,
    canonicalUrl,
    internalLinks: [
      {
        label: lang === 'ar' ? meta.internalLink.labelAr : meta.internalLink.labelEn,
        path: meta.internalLink.path,
      },
      {
        label: lang === 'ar' ? secondaryInternalLink.labelAr : secondaryInternalLink.labelEn,
        path: secondaryInternalLink.path,
      },
      {
        label: lang === 'ar' ? thirdInternalLink.labelAr : thirdInternalLink.labelEn,
        path: thirdInternalLink.path,
      },
    ],
    relatedArticleIds: [],
    sourceReferences: sourceRefs,
    schemaType,
    schemaJsonLd: {
      '@context': 'https://schema.org',
      '@type': schemaType,
      headline: truncateOnWordBoundary(title, 110),
      description: metaDescription,
      datePublished: validPubIso,
      dateModified: nowIso,
      inLanguage: lang,
      author: {
        '@type': 'Organization',
        name: 'GoldPulse Live Editorial Desk',
      },
      publisher: {
        '@type': 'Organization',
        name: 'GoldPulse Live',
        url: 'https://goldpulselive.com',
      },
      image: [`https://goldpulselive.com${featuredImage}`],
      mainEntityOfPage: {
        '@type': 'WebPage',
        '@id': canonicalUrl,
      },
    },
    publicationKey: `newsroom:${candidate.id}:${format}:${lang}`,
  };

  const qualityChecks = evaluateArticleQualityGate(draft, params.existingArticles || [], candidate.snippet);
  draft.qualityChecks = {
    passed: qualityChecks.passed,
    score: qualityChecks.score,
    duplicateScore: qualityChecks.duplicateScore,
    issues: qualityChecks.issues,
  };

  return { draft, qualityChecks, aiExecution };
}

/**
 * Compose an original draft across any of the 11 editorial formats and queue it in CMS.
 * Unverified/single-source/conflicting candidates or low-quality drafts are strictly blocked from publishing.
 */
export async function composeAndQueueCandidate(
  candidateId: string,
  format: EditorialFormat = 'daily_market_news',
  actorEmail = 'newsroom@goldpulselive.com',
  opts?: {
    language?: 'ar' | 'en';
    publishIfVerified?: boolean;
    saveAsDraft?: boolean;
    saveAsStatus?: 'draft' | 'awaiting_review';
  }
): Promise<{
  candidate: NewsDiscoveryCandidateRecord;
  article: CmsArticleRecord;
  qualityChecks: QualityGateReport;
  aiExecution: ComposeAiExecution;
}> {
  const candidates = loadCandidatesFromDisk();
  const idx = candidates.findIndex((c) => c.id === candidateId);
  if (idx < 0) {
    throw new Error(`Discovery candidate not found: ${candidateId}`);
  }
  const candidate = candidates[idx];
  if (candidate.verificationStatus === 'duplicate' || candidate.verificationStatus === 'rejected') {
    throw new Error(`Cannot compose article from ${candidate.verificationStatus} candidate`);
  }

  const existingArticles = loadAllCmsArticles();
  const { draft, qualityChecks, aiExecution } = await composeOriginalArticle({
    candidate,
    format,
    language: opts?.language || 'ar',
    existingArticles,
  });

  const platformCfg = getPlatformConfig();
  const newsroomAutoPublishAllowed = Boolean(platformCfg.featureFlags?.newsroomAutoPublishEnabled);

  // Strict editorial governance: NEVER auto-publish when global Auto-Publish is OFF,
  // nor for single-source, conflicting, or <75 score items.
  const eligibleToPublish =
    Boolean(opts?.publishIfVerified) &&
    newsroomAutoPublishAllowed &&
    !opts?.saveAsDraft &&
    opts?.saveAsStatus !== 'draft' &&
    candidate.verificationStatus === 'verified_multi_source' &&
    candidate.conflicts.length === 0 &&
    candidate.corroboratedBy.length >= 1 &&
    qualityChecks.passed &&
    qualityChecks.score >= 75;

  const targetStatus: CmsArticleStatus = eligibleToPublish
    ? 'published'
    : opts?.saveAsDraft || opts?.saveAsStatus === 'draft'
      ? 'draft'
      : 'awaiting_review';
  let created = createCmsArticle(
    {
      ...draft,
      status: targetStatus,
      publishedAt: targetStatus === 'published' ? new Date().toISOString() : null,
    },
    actorEmail
  );

  if (targetStatus === 'published' && created.status !== 'published') {
    const transitioned = updateCmsArticle(
      created.id,
      {
        status: 'published',
        publishedAt: new Date().toISOString(),
        reviewerNote: 'Verified multi-source + quality gate >= 75',
      },
      actorEmail
    );
    if (transitioned) created = transitioned;
  }

  candidates[idx] = {
    ...candidate,
    draftArticleId: created.id,
  };
  saveCandidatesToDisk(candidates);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'automated_newsroom',
      action: 'compose_and_queue_candidate',
      targetId: created.id,
      newValue: {
        candidateId,
        format,
        status: created.status,
        qualityScore: qualityChecks.score,
        modelUsed: aiExecution.modelUsed,
        providerUsed: aiExecution.providerUsed,
        neuralLocalModelUsed: aiExecution.neuralLocalModelUsed,
      },
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return {
    candidate: candidates[idx],
    article: created,
    qualityChecks,
    aiExecution,
  };
}
