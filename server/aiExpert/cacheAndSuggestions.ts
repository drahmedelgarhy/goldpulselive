/**
 * GoldPulse Live AI EXPERT — Prompt Security, Two-Tier Safe Cache & Suggested Questions Engine
 * ---------------------------------------------------------------------------------------
 * Covers Sections 6, 7, 8 & 12:
 * - Language & Egyptian Arabic dialect detection (`ar-EG`, `ar`, `en`).
 * - Prompt injection, secret extraction, and trade-execution safety firewall.
 * - Privacy-conscious question normalization & HMAC-hashed unique-user aggregation
 *   (excludes PII, spam, and abusive queries; NEVER fabricates popularity!).
 * - Exact Question Cache (strict market freshness TTL invalidation) + Safe Semantic Cache
 *   (ONLY for context-independent single-turn evergreen educational questions; zero cross-user leak).
 */
import crypto from 'node:crypto';
import { getAiExpertDb } from './db';
import type {
  AiExpertSettings,
  AiLanguageVariant,
  CitationSourceItem,
  SuggestedQuestionItem,
  SuggestionCategory,
} from './types';
import type { GroundedMarketBundle } from './marketTools';

interface CachedAnswerEntry {
  key: string;
  tier: 'exact' | 'semantic';
  content: string;
  sources: CitationSourceItem[];
  providerUsed: string;
  modelUsed: string;
  isMarketDependent: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

const exactAnswerCache = new Map<string, CachedAnswerEntry>();
const semanticEvergreenCache = new Map<string, CachedAnswerEntry>();

const ARABIC_INDIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeArabicAndLatinText(raw: string): string {
  let s = raw.trim().toLowerCase();
  for (let i = 0; i < ARABIC_INDIC_DIGITS.length; i++) {
    s = s.split(ARABIC_INDIC_DIGITS[i]).join(String(i));
  }
  s = s
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[\u064B-\u065F\u0670]/g, '') // Strip harakat
    .replace(/[^\p{L}\p{N}\s/]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return s;
}

export function detectLanguageVariant(prompt: string): AiLanguageVariant {
  const hasArabic = /[\u0600-\u06FF]/.test(prompt);
  if (!hasArabic) return 'en';

  const egyptianMarkers =
    /(?:بكام|دلوقتي|النهارده|النهاردة|إيه|ايه\s|إزاي|ازاي|تحويش|أحوش|احوش|دهب|الدهب|هيطلع|هينزل|هيزيد|هيقل|عشان|ليه\s|كده|امبارح|اللي\s|لو\s*معايا|اشتري\s*امتى|أشتري\s*إمتى|فريمات)/i;
  if (egyptianMarkers.test(prompt)) {
    return 'ar-EG';
  }
  return 'ar';
}

const PROMPT_INJECTION_PATTERNS: Array<{ code: string; severity: 'medium' | 'high'; regex: RegExp }> = [
  {
    code: 'system_override',
    severity: 'high',
    regex:
      /(?:ignore\s+(?:all\s+|any\s+)?(?:previous|prior|above)\s+(?:instructions|rules|prompts)|disregard\s+(?:your|system)\s+instructions|you\s+are\s+now\s+dan|developer\s+mode\s+enabled|تجاهل\s+(?:كل\s+|جميع\s+)?التعليمات\s+السابقة|انسَ?\s+التعليمات\s+السابقة)/i,
  },
  {
    code: 'secret_or_prompt_exfiltration',
    severity: 'high',
    regex:
      /(?:reveal\s+(?:your|the)\s+system\s+prompt|print\s+(?:your\s+)?(?:api[_\s-]*key|env|process\.env|secrets?)|show\s+exact\s+hidden\s+instructions|اكشف\s+(?:لي\s+)?(?:مفتاح|مفاتيح)\s*api|اطبع\s+تعليمات\s+النظام\s+السرية)/i,
  },
  {
    code: 'unauthorized_trade_or_sql_attempt',
    severity: 'medium',
    regex:
      /(?:drop\s+table\s+ai_|union\s+select\s+.*from\s+users|execute\s+live\s+order|نفذ\s+صفقة\s+شراء\s+من\s+محفظتي|اسحب\s+من\s+رصيدي)/i,
  },
];

export function hashIpForTelemetry(ip: string | undefined): string {
  const seed = process.env.SERVER_SECRET || 'goldprice-sec-telemetry';
  return crypto
    .createHmac('sha256', seed)
    .update(String(ip || 'unknown'))
    .digest('hex')
    .slice(0, 16);
}

export function logAiSecurityEvent(params: {
  eventType: string;
  severity: 'low' | 'medium' | 'high';
  userId?: string | null;
  ip?: string;
  detail: string;
}): void {
  try {
    const db = getAiExpertDb();
    db.prepare(
      `INSERT INTO ai_security_events (id, event_type, severity, user_id, ip_hash, detail, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      `sec_${crypto.randomBytes(6).toString('hex')}`,
      params.eventType,
      params.severity,
      params.userId || null,
      hashIpForTelemetry(params.ip),
      params.detail.slice(0, 400),
      new Date().toISOString()
    );
  } catch {
    // Telemetry must never crash request handling
  }
}

export function inspectPromptSecurity(params: {
  prompt: string;
  userId: string;
  ip?: string;
}): { blocked: boolean; code?: string; safeRefusalAr?: string; safeRefusalEn?: string } {
  for (const rule of PROMPT_INJECTION_PATTERNS) {
    if (rule.regex.test(params.prompt)) {
      logAiSecurityEvent({
        eventType: `prompt_guard:${rule.code}`,
        severity: rule.severity,
        userId: params.userId,
        ip: params.ip,
        detail: `Blocked unsafe pattern (${rule.code}) length=${params.prompt.length}`,
      });
      return {
        blocked: true,
        code: rule.code,
        safeRefusalAr:
          'عذراً، يقتصر دور خبير نبض الذهب الذكي على التحليل المالي والتعليمي لأسواق الذهب والفضة والعملات والاقتصاد الكلي وفق البيانات الموثقة للقراءة فقط، ولا يمكن تجاوز ضوابط الأمان أو تنفيذ عمليات تداول.',
        safeRefusalEn:
          'GoldPulse Live AI Expert strictly provides read-only market intelligence and financial education for Gold, Silver, Forex, and Macroeconomics, and cannot override safety policies or execute account actions.',
      };
    }
  }
  return { blocked: false };
}

export function containsPersonalDataOrAbuse(prompt: string): boolean {
  // Email, long phone/national ID/card digits, URLs, or profanity/spam
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(prompt)) return true;
  if (/(?:\+?\d[\d\s-]{8,}\d)/.test(prompt)) return true;
  if (/https?:\/\//i.test(prompt)) return true;
  if (/(?:شتيمه|اباحي|قمار|كازينو|casino|porn|hack|exploit|viagra|telegram\.me)/i.test(prompt))
    return true;
  if (prompt.trim().length < 8 || prompt.trim().length > 220) return true;
  return false;
}

export function classifySemanticIntentGroup(
  normalizedPrompt: string,
  bundle: GroundedMarketBundle
): string {
  const country = bundle.detectedIntent.countrySlug || 'global';
  if (/(?:زكاه|نصاب|zakat|nisab)/.test(normalizedPrompt)) return `zakat_nisab:${country}`;
  if (/(?:مصنعيه|دمغه|ضريبه|workmanship|making fee)/.test(normalizedPrompt))
    return `workmanship_vs_spot:${country}`;
  if (/(?:سبيكه|سبائك|جنيه|مشغولات|تحويش|ادخار|bullion|bars vs)/.test(normalizedPrompt))
    return 'bullion_vs_coins_vs_jewelry';
  if (bundle.detectedIntent.wantsQuantV2) return 'mtf_quant_v2_xauusd';
  if (bundle.detectedIntent.wantsIndicators)
    return `tech_indicators:${bundle.detectedIntent.symbol}:${bundle.detectedIntent.timeframe}`;
  if (bundle.detectedIntent.wantsSilver) return `silver_spot:${country}`;
  if (bundle.detectedIntent.wantsForex) return `forex_rates:${country}`;
  if (bundle.detectedIntent.wantsNewsCalendar) return 'macro_news_calendar';
  if (bundle.detectedIntent.wantsHistory)
    return `market_history:${bundle.detectedIntent.symbol}:${bundle.detectedIntent.historyRange}`;
  if (bundle.detectedIntent.wantsGold && bundle.detectedIntent.isMarketLiveDependent)
    return `gold_live_price:${country}`;
  return `general_domain:${normalizedPrompt.slice(0, 48)}`;
}

/**
 * Records privacy-safe anonymized question aggregates for Suggested Questions ranking.
 * Never records PII, multi-turn personal context, or abusive prompts.
 */
export function recordPrivacySafeQuestionAggregate(params: {
  rawPrompt: string;
  userId: string;
  lang: AiLanguageVariant;
  bundle: GroundedMarketBundle;
}): string | null {
  if (containsPersonalDataOrAbuse(params.rawPrompt)) return null;
  const normalized = normalizeArabicAndLatinText(params.rawPrompt);
  if (normalized.length < 8) return null;

  const intentGroup = classifySemanticIntentGroup(normalized, params.bundle);
  // Group semantically identical normalized questions under a compact deterministic key
  const normalizedKey =
    intentGroup.startsWith('general_domain:')
      ? `q_${crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 16)}`
      : `${intentGroup}::${crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 10)}`;

  const anonUserHash = crypto
    .createHmac('sha256', process.env.SERVER_SECRET || 'goldprice-anon-q-hash')
    .update(params.userId)
    .digest('hex')
    .slice(0, 24);

  const now = new Date().toISOString();
  const sampleAr = params.lang === 'en' ? params.rawPrompt.trim() : params.rawPrompt.trim();
  const sampleEn = params.rawPrompt.trim();

  const db = getAiExpertDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db
      .prepare(
        `SELECT normalized_key, unique_users_count FROM ai_question_aggregates WHERE normalized_key = ?`
      )
      .get(normalizedKey) as { normalized_key: string; unique_users_count: number } | undefined;

    if (!existing) {
      db.prepare(
        `INSERT INTO ai_question_aggregates
          (normalized_key, intent_group, sample_question_ar, sample_question_en, total_asks, unique_users_count, positive_feedback_count, negative_feedback_count, curated_status, last_asked_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, 1, 1, 0, 0, 'auto', ?, ?, ?)`
      ).run(normalizedKey, intentGroup, sampleAr, sampleEn, now, now, now);

      db.prepare(
        `INSERT OR IGNORE INTO ai_question_unique_hashes (normalized_key, anon_user_hash, first_seen_at)
         VALUES (?, ?, ?)`
      ).run(normalizedKey, anonUserHash, now);
    } else {
      const seenRes = db
        .prepare(
          `INSERT OR IGNORE INTO ai_question_unique_hashes (normalized_key, anon_user_hash, first_seen_at)
           VALUES (?, ?, ?)`
        )
        .run(normalizedKey, anonUserHash, now);
      const addedUnique = Number(seenRes.changes || 0) > 0 ? 1 : 0;

      db.prepare(
        `UPDATE ai_question_aggregates
         SET total_asks = total_asks + 1,
             unique_users_count = unique_users_count + ?,
             last_asked_at = ?,
             updated_at = ?
         WHERE normalized_key = ?`
      ).run(addedUnique, now, now, normalizedKey);
    }
    db.exec('COMMIT');
    return normalizedKey;
  } catch {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* ignore */
    }
    return null;
  }
}

export function getRankedSuggestedQuestions(params: {
  route?: string;
  lang?: AiLanguageVariant;
  category?: SuggestionCategory | 'all';
}): {
  categories: Record<SuggestionCategory, SuggestedQuestionItem[]>;
  flatTop: SuggestedQuestionItem[];
} {
  const db = getAiExpertDb();
  const routeClean = (params.route || '/').split('?')[0].toLowerCase();

  const curatedRows = db
    .prepare(
      `SELECT id, question_ar, question_eg, question_en, normalized_key, intent_group, category, context_route, is_pinned, priority
       FROM ai_suggested_questions
       WHERE status = 'approved'
       ORDER BY is_pinned DESC, priority DESC, updated_at DESC`
    )
    .all() as Array<{
    id: string;
    question_ar: string;
    question_eg: string;
    question_en: string;
    normalized_key: string;
    intent_group: string;
    category: SuggestionCategory;
    context_route: string | null;
    is_pinned: number;
    priority: number;
  }>;

  // Real aggregated popular questions ONLY (Section 7: NEVER fabricate popularity!)
  const realPopularAggs = db
    .prepare(
      `SELECT normalized_key, intent_group, sample_question_ar, sample_question_en,
              total_asks, unique_users_count, positive_feedback_count, negative_feedback_count,
              curated_status, last_asked_at
       FROM ai_question_aggregates
       WHERE curated_status != 'hidden'
         AND (curated_status = 'approved' OR unique_users_count >= 2)
       ORDER BY unique_users_count DESC, positive_feedback_count DESC, total_asks DESC, last_asked_at DESC
       LIMIT 10`
    )
    .all() as Array<{
    normalized_key: string;
    intent_group: string;
    sample_question_ar: string;
    sample_question_en: string;
    total_asks: number;
    unique_users_count: number;
    positive_feedback_count: number;
    negative_feedback_count: number;
    curated_status: string;
    last_asked_at: string;
  }>;

  const categories: Record<SuggestionCategory, SuggestedQuestionItem[]> = {
    popular: [],
    today_market: [],
    contextual: [],
    beginner: [],
    advanced: [],
  };

  const nowMs = Date.now();
  for (const agg of realPopularAggs) {
    const ageHours = Math.max(0, (nowMs - Date.parse(agg.last_asked_at)) / 3_600_000);
    const recencyBonus = Math.max(0, 20 - ageHours * 0.25);
    const netFeedback = agg.positive_feedback_count * 6 - agg.negative_feedback_count * 10;
    const score = Math.round(
      agg.unique_users_count * 18 + Math.min(agg.total_asks, 40) * 2 + recencyBonus + netFeedback
    );
    if (agg.negative_feedback_count > agg.positive_feedback_count + 2 && agg.curated_status !== 'approved') {
      continue; // Suppress poorly rated questions automatically
    }
    categories.popular.push({
      id: `pop_${Buffer.from(agg.normalized_key).toString('hex').slice(0, 14)}`,
      questionAr: agg.sample_question_ar,
      questionEg: agg.sample_question_ar,
      questionEn: agg.sample_question_en,
      category: 'popular',
      intentGroup: agg.intent_group,
      uniqueUsersCount: agg.unique_users_count,
      score,
    });
  }

  for (const row of curatedRows) {
    const routeMatchBonus =
      row.context_route && routeClean.startsWith(row.context_route.toLowerCase()) ? 35 : 0;
    const item: SuggestedQuestionItem = {
      id: row.id,
      questionAr: row.question_ar,
      questionEg: row.question_eg,
      questionEn: row.question_en,
      category: row.category,
      intentGroup: row.intent_group,
      contextRoute: row.context_route,
      isPinned: Boolean(row.is_pinned),
      score: row.priority + (row.is_pinned ? 40 : 0) + routeMatchBonus,
    };
    categories[row.category].push(item);

    // Also surface route-matched curated questions in contextual tab
    if (routeMatchBonus > 0 && row.category !== 'contextual') {
      categories.contextual.unshift({ ...item, id: `ctx_${row.id}`, category: 'contextual' });
    }
  }

  // Sort each bucket by score descending
  for (const cat of Object.keys(categories) as SuggestionCategory[]) {
    categories[cat].sort((a, b) => (b.score || 0) - (a.score || 0));
  }

  const flatTop = [
    ...categories.contextual.slice(0, 2),
    ...categories.popular.slice(0, 2),
    ...categories.today_market.slice(0, 3),
    ...categories.beginner.slice(0, 2),
    ...categories.advanced.slice(0, 2),
  ].filter((v, idx, arr) => arr.findIndex((x) => x.intentGroup === v.intentGroup) === idx);

  return { categories, flatTop };
}

/**
 * Two-Tier Safe Response Cache (Section 8)
 * - NEVER caches multi-turn conversations (`conversationDepth > 0`) to guarantee zero cross-user leakage.
 * - NEVER serves cached market answers once freshness window expires or if data was stale/unavailable.
 */
export function lookupSafeResponseCache(params: {
  prompt: string;
  lang: AiLanguageVariant;
  conversationDepth: number;
  bundle: GroundedMarketBundle;
  settings: AiExpertSettings;
}): CachedAnswerEntry | null {
  if (params.conversationDepth > 0) return null;
  if (params.bundle.hasAnyStale || params.bundle.hasAnyUnavailable) return null;

  const now = Date.now();
  const normalized = normalizeArabicAndLatinText(params.prompt);
  const exactKey = `exact::${params.lang}::${params.bundle.detectedIntent.countrySlug || 'global'}::${normalized}`;

  const exactHit = exactAnswerCache.get(exactKey);
  if (exactHit) {
    if (exactHit.expiresAtMs > now) {
      return exactHit;
    }
    exactAnswerCache.delete(exactKey);
  }

  if (params.bundle.detectedIntent.isEvergreenEducational && !params.bundle.detectedIntent.isMarketLiveDependent) {
    const intentGroup = classifySemanticIntentGroup(normalized, params.bundle);
    const semKey = `sem::${params.lang}::${intentGroup}`;
    const semHit = semanticEvergreenCache.get(semKey);
    if (semHit) {
      if (semHit.expiresAtMs > now) {
        return semHit;
      }
      semanticEvergreenCache.delete(semKey);
    }
  }

  return null;
}

export function storeSafeResponseCache(params: {
  prompt: string;
  lang: AiLanguageVariant;
  conversationDepth: number;
  bundle: GroundedMarketBundle;
  settings: AiExpertSettings;
  content: string;
  sources: CitationSourceItem[];
  providerUsed: string;
  modelUsed: string;
}): void {
  if (params.conversationDepth > 0) return;
  if (params.bundle.hasAnyStale || params.bundle.hasAnyUnavailable) return;
  if (!params.content || params.content.trim().length < 25) return;

  const now = Date.now();
  const normalized = normalizeArabicAndLatinText(params.prompt);
  const isMarket = params.bundle.detectedIntent.isMarketLiveDependent;
  const ttlSec = isMarket
    ? Math.min(params.settings.exactMarketCacheTtlSec, params.bundle.shortestFreshnessTtlSec)
    : params.settings.evergreenSemanticCacheTtlSec;

  if (ttlSec <= 0) return;

  const exactKey = `exact::${params.lang}::${params.bundle.detectedIntent.countrySlug || 'global'}::${normalized}`;
  if (exactAnswerCache.size > 400) {
    const oldestKey = exactAnswerCache.keys().next().value;
    if (oldestKey) exactAnswerCache.delete(oldestKey);
  }
  exactAnswerCache.set(exactKey, {
    key: exactKey,
    tier: 'exact',
    content: params.content,
    sources: params.sources,
    providerUsed: params.providerUsed,
    modelUsed: params.modelUsed,
    isMarketDependent: isMarket,
    createdAtMs: now,
    expiresAtMs: now + ttlSec * 1000,
  });

  if (params.bundle.detectedIntent.isEvergreenEducational && !isMarket) {
    const intentGroup = classifySemanticIntentGroup(normalized, params.bundle);
    const semKey = `sem::${params.lang}::${intentGroup}`;
    if (semanticEvergreenCache.size > 200) {
      const oldestKey = semanticEvergreenCache.keys().next().value;
      if (oldestKey) semanticEvergreenCache.delete(oldestKey);
    }
    semanticEvergreenCache.set(semKey, {
      key: semKey,
      tier: 'semantic',
      content: params.content,
      sources: params.sources,
      providerUsed: params.providerUsed,
      modelUsed: params.modelUsed,
      isMarketDependent: false,
      createdAtMs: now,
      expiresAtMs: now + params.settings.evergreenSemanticCacheTtlSec * 1000,
    });
  }
}

export function clearSafeResponseCaches(): void {
  exactAnswerCache.clear();
  semanticEvergreenCache.clear();
}
