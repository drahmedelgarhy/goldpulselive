/**
 * GoldPulse Live AI EXPERT — Isolated Persistent SQLite WAL Database & Migrations
 * ---------------------------------------------------------------------------
 * Implements all 9 mandatory Section 9 tables + security/abuse telemetry:
 *  1. ai_conversations
 *  2. ai_messages
 *  3. ai_message_feedback
 *  4. ai_suggested_questions
 *  5. ai_question_aggregates (+ privacy-hashed ai_question_user_seen)
 *  6. ai_usage_daily
 *  7. ai_provider_usage
 *  8. ai_knowledge_sources
 *  9. ai_settings (strictly ZERO provider API secrets stored in DB rows!)
 *  +  ai_security_events (prompt injection, IDOR, rate-limit, abnormal usage logs)
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import type { AiExpertSettings } from './types';

const FORBIDDEN_DEPLOY_SEGMENTS = new Set(['dist', 'build', '.next', 'public', 'uploads']);

let activeDb: DatabaseSync | null = null;
let activeDbPath: string | null = null;

export function assertSafeAiDbPath(targetPath: string): void {
  const resolved = path.resolve(targetPath);
  const parts = resolved.split(path.sep).map((p) => p.toLowerCase());
  for (const seg of parts) {
    if (FORBIDDEN_DEPLOY_SEGMENTS.has(seg)) {
      throw new Error(
        `[AI Expert DB] Refusing to place SQLite database inside replaceable/public directory ("${seg}"): ${resolved}`
      );
    }
  }
}

function canWriteDirectory(dirPath: string): boolean {
  try {
    fs.mkdirSync(dirPath, { recursive: true });
    fs.accessSync(dirPath, fs.constants.W_OK);
    return true;
  } catch {
    return false;
  }
}

export function getAiExpertDataDir(): string {
  const custom = process.env.AI_EXPERT_DATA_DIR?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertSafeAiDbPath(resolved);
    fs.mkdirSync(resolved, { recursive: true });
    return resolved;
  }
  if (process.platform !== 'win32' && process.env.NODE_ENV === 'production') {
    const sibling = path.resolve(process.cwd(), '..', 'goldpulselive_persistent_data', 'ai_expert');
    if (canWriteDirectory(sibling)) {
      assertSafeAiDbPath(sibling);
      return sibling;
    }
    const homeFallback = path.resolve(os.homedir(), 'goldpulselive_persistent_data', 'ai_expert');
    if (canWriteDirectory(homeFallback)) {
      assertSafeAiDbPath(homeFallback);
      return homeFallback;
    }
  }
  const localDir = path.resolve(process.cwd(), 'persistent_data', 'ai_expert');
  assertSafeAiDbPath(localDir);
  fs.mkdirSync(localDir, { recursive: true });
  return localDir;
}

export function getAiExpertDbPath(): string {
  const custom = process.env.AI_EXPERT_DB_PATH?.trim();
  if (custom) {
    const resolved = path.resolve(custom);
    assertSafeAiDbPath(resolved);
    fs.mkdirSync(path.dirname(resolved), { recursive: true });
    return resolved;
  }
  const resolved = path.resolve(getAiExpertDataDir(), 'ai_expert.sqlite');
  assertSafeAiDbPath(resolved);
  return resolved;
}

export const DEFAULT_AI_EXPERT_SETTINGS: AiExpertSettings = {
  enabled: true,
  operatingMode: 'hybrid',
  accessMode: 'authenticated_only',
  userPrice: 'free',
  dailyMessagesPerUser: 20,
  maxConcurrentRequestsPerUser: 5,
  maxOutputTokens: 2000,
  maxPromptChars: 2000,
  maxContextMessages: 10,
  conversationRetentionDays: 90,
  exactMarketCacheTtlSec: 45,
  evergreenSemanticCacheTtlSec: 3600,
  primaryProvider: {
    enabled: true,
    kind: 'ollama',
    endpointUrl: process.env.AI_PRIMARY_BASE_URL?.trim() || 'http://127.0.0.1:11434',
    modelId: process.env.AI_PRIMARY_MODEL?.trim() || 'qwen2.5:7b-instruct',
    timeoutMs: 18000,
    maxRetries: 1,
    estimatedCostPer1kTokensUsd: 0.00018, // Realistic private compute accounting ($0.18 / 1M tokens)
    egyptianArabicApproved: true,
  },
  fallbackProvider: {
    enabled: true,
    kind: 'gemini_external',
    endpointUrl: 'https://generativelanguage.googleapis.com',
    modelId: process.env.AI_FALLBACK_MODEL?.trim() || 'gemini-2.5-flash',
    timeoutMs: 16000,
    maxRetries: 1,
    allowComplexRoutingRule: false,
    inputCostPer1kTokensUsd: 0.00015,
    outputCostPer1kTokensUsd: 0.0006,
    dailyBudgetLimitUsd: 1.5,
    monthlyBudgetLimitUsd: 25.0,
  },
  personality: {
    assistantNameAr: 'خبير نبض الذهب الذكي',
    assistantNameEn: 'GoldPulse Live AI Expert',
    systemPromptAddonAr:
      'التزم بالحياد المؤسسي، وفرّق بوضوح بين الحقيقة السعرية الفورية والتحليل الفني والتوقعات المشروطة.',
    systemPromptAddonEn:
      'Maintain institutional neutrality and explicitly separate verified live facts, technical analysis, and conditional scenarios.',
    supportEgyptianDialect: true,
    enforceRiskDisclosure: true,
  },
};

const MIGRATION_V1_SQL = `
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA busy_timeout = 8000;
  PRAGMA temp_store = MEMORY;

  CREATE TABLE IF NOT EXISTS ai_schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at TEXT NOT NULL
  );

  -- 1. Conversations (Strict user ownership)
  CREATE TABLE IF NOT EXISTS ai_conversations (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    language TEXT NOT NULL DEFAULT 'ar',
    message_count INTEGER NOT NULL DEFAULT 0,
    last_message_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    deleted_at TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_ai_conv_user_updated
    ON ai_conversations(user_id, deleted_at, last_message_at DESC);
  CREATE INDEX IF NOT EXISTS idx_ai_conv_created
    ON ai_conversations(created_at DESC);

  -- 2. Messages (Strict conversation + user ownership)
  CREATE TABLE IF NOT EXISTS ai_messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    content TEXT NOT NULL,
    provider_used TEXT NOT NULL DEFAULT 'none',
    model_used TEXT NOT NULL DEFAULT 'none',
    route_reason TEXT NOT NULL DEFAULT '',
    cached_hit INTEGER NOT NULL DEFAULT 0,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd REAL NOT NULL DEFAULT 0,
    latency_ms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'completed' CHECK(status IN ('completed', 'cancelled', 'failed')),
    sources_json TEXT NOT NULL DEFAULT '[]',
    market_snapshot_json TEXT NOT NULL DEFAULT '{}',
    error_code TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (conversation_id) REFERENCES ai_conversations(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_ai_msg_conv_created
    ON ai_messages(conversation_id, created_at ASC);
  CREATE INDEX IF NOT EXISTS idx_ai_msg_user_created
    ON ai_messages(user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_ai_msg_status_created
    ON ai_messages(status, created_at DESC);

  -- 3. Message Feedback (Thumbs up / down + optional note)
  CREATE TABLE IF NOT EXISTS ai_message_feedback (
    id TEXT PRIMARY KEY,
    message_id TEXT NOT NULL,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating IN (-1, 1)),
    reason TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(message_id, user_id),
    FOREIGN KEY (message_id) REFERENCES ai_messages(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_ai_fb_conv ON ai_message_feedback(conversation_id);
  CREATE INDEX IF NOT EXISTS idx_ai_fb_rating_created ON ai_message_feedback(rating, created_at DESC);

  -- 4. Curated & Admin-Approved Suggested Questions
  CREATE TABLE IF NOT EXISTS ai_suggested_questions (
    id TEXT PRIMARY KEY,
    question_ar TEXT NOT NULL,
    question_eg TEXT NOT NULL,
    question_en TEXT NOT NULL,
    normalized_key TEXT NOT NULL,
    intent_group TEXT NOT NULL,
    category TEXT NOT NULL CHECK(category IN ('popular', 'today_market', 'contextual', 'beginner', 'advanced')),
    context_route TEXT,
    status TEXT NOT NULL DEFAULT 'approved' CHECK(status IN ('approved', 'pending', 'rejected')),
    is_pinned INTEGER NOT NULL DEFAULT 0,
    priority INTEGER NOT NULL DEFAULT 50,
    created_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_sq_cat_status
    ON ai_suggested_questions(status, category, is_pinned DESC, priority DESC);
  CREATE INDEX IF NOT EXISTS idx_ai_sq_norm
    ON ai_suggested_questions(normalized_key);

  -- 5. Privacy-Conscious Question Aggregates (Zero raw PII; Never fake popularity!)
  CREATE TABLE IF NOT EXISTS ai_question_aggregates (
    normalized_key TEXT PRIMARY KEY,
    intent_group TEXT NOT NULL,
    sample_question_ar TEXT NOT NULL,
    sample_question_en TEXT NOT NULL,
    total_asks INTEGER NOT NULL DEFAULT 0,
    unique_users_count INTEGER NOT NULL DEFAULT 0,
    positive_feedback_count INTEGER NOT NULL DEFAULT 0,
    negative_feedback_count INTEGER NOT NULL DEFAULT 0,
    curated_status TEXT NOT NULL DEFAULT 'auto' CHECK(curated_status IN ('auto', 'approved', 'hidden')),
    last_asked_at TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_qa_rank
    ON ai_question_aggregates(curated_status, unique_users_count DESC, total_asks DESC, last_asked_at DESC);

  CREATE TABLE IF NOT EXISTS ai_question_unique_hashes (
    normalized_key TEXT NOT NULL,
    anon_user_hash TEXT NOT NULL,
    first_seen_at TEXT NOT NULL,
    PRIMARY KEY (normalized_key, anon_user_hash),
    FOREIGN KEY (normalized_key) REFERENCES ai_question_aggregates(normalized_key) ON DELETE CASCADE
  );

  -- 6. Per-User Daily Usage & Quota Ledger
  CREATE TABLE IF NOT EXISTS ai_usage_daily (
    user_id TEXT NOT NULL,
    date_utc TEXT NOT NULL,
    messages_count INTEGER NOT NULL DEFAULT 0,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    cached_responses INTEGER NOT NULL DEFAULT 0,
    blocked_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL,
    PRIMARY KEY (user_id, date_utc)
  );
  CREATE INDEX IF NOT EXISTS idx_ai_ud_date ON ai_usage_daily(date_utc DESC);

  -- 7. Provider Usage, Latency & Cost Accounting Ledger (Daily + Monthly Aggregation Keys)
  CREATE TABLE IF NOT EXISTS ai_provider_usage (
    id TEXT PRIMARY KEY,
    date_utc TEXT NOT NULL,
    month_utc TEXT NOT NULL,
    provider_role TEXT NOT NULL CHECK(provider_role IN ('primary', 'fallback', 'hybrid_deterministic')),
    provider_id TEXT NOT NULL,
    model_id TEXT NOT NULL,
    request_count INTEGER NOT NULL DEFAULT 0,
    success_count INTEGER NOT NULL DEFAULT 0,
    failure_count INTEGER NOT NULL DEFAULT 0,
    cancelled_count INTEGER NOT NULL DEFAULT 0,
    input_tokens INTEGER NOT NULL DEFAULT 0,
    output_tokens INTEGER NOT NULL DEFAULT 0,
    estimated_cost_usd REAL NOT NULL DEFAULT 0,
    total_latency_ms INTEGER NOT NULL DEFAULT 0,
    last_error TEXT,
    updated_at TEXT NOT NULL,
    UNIQUE(date_utc, provider_role, provider_id, model_id)
  );
  CREATE INDEX IF NOT EXISTS idx_ai_pu_month_role ON ai_provider_usage(month_utc, provider_role);
  CREATE INDEX IF NOT EXISTS idx_ai_pu_date ON ai_provider_usage(date_utc DESC);

  -- 8. Trusted Domain Knowledge Sources (Curated Methodology, Karats, Zakat, Macro Rules)
  CREATE TABLE IF NOT EXISTS ai_knowledge_sources (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title_ar TEXT NOT NULL,
    title_en TEXT NOT NULL,
    category TEXT NOT NULL,
    content_ar TEXT NOT NULL,
    content_en TEXT NOT NULL,
    canonical_url TEXT NOT NULL,
    is_enabled INTEGER NOT NULL DEFAULT 1,
    priority INTEGER NOT NULL DEFAULT 50,
    updated_by TEXT NOT NULL DEFAULT 'system',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_ks_enabled_cat ON ai_knowledge_sources(is_enabled, category, priority DESC);

  -- 9. Non-Secret Runtime Settings (Secrets strictly prohibited here!)
  CREATE TABLE IF NOT EXISTS ai_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_by TEXT NOT NULL DEFAULT 'system',
    updated_at TEXT NOT NULL
  );

  -- Security & Abuse Telemetry Events
  CREATE TABLE IF NOT EXISTS ai_security_events (
    id TEXT PRIMARY KEY,
    event_type TEXT NOT NULL,
    severity TEXT NOT NULL CHECK(severity IN ('low', 'medium', 'high')),
    user_id TEXT,
    ip_hash TEXT,
    detail TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ai_sec_created ON ai_security_events(created_at DESC);
`;

function seedInitialKnowledgeAndSuggestions(db: DatabaseSync): void {
  const now = new Date().toISOString();

  const existingSettings = db
    .prepare(`SELECT key FROM ai_settings WHERE key = 'core_config'`)
    .get() as { key?: string } | undefined;
  if (!existingSettings) {
    db.prepare(
      `INSERT INTO ai_settings (key, value_json, updated_by, updated_at) VALUES (?, ?, 'system', ?)`
    ).run('core_config', JSON.stringify(DEFAULT_AI_EXPERT_SETTINGS), now);
  }

  const ksCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM ai_knowledge_sources`).get() as { cnt: number }
  ).cnt;
  if (ksCount === 0) {
    const insertKs = db.prepare(`
      INSERT INTO ai_knowledge_sources
        (id, slug, title_ar, title_en, category, content_ar, content_en, canonical_url, is_enabled, priority, updated_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 'system', ?, ?)
    `);

    const defaultSources = [
      {
        slug: 'pricing-formula-and-purity',
        titleAr: 'معادلة تسعير الذهب القياسية ونسب نقاء الأعيرة',
        titleEn: 'Standard Gold Pricing Formula & Karat Purity Ratios',
        cat: 'gold',
        ar: 'تُشتق القيمة المرجعية الخام لجرام الذهب عيار 24 بقسمة سعر أونصة الذهب الفوري العالمي (XAU/USD) على 31.1034768 جرام (الأونصة الترويسية) ثم الضرب في سعر الصرف الحي للعملة المحلية. نسب النقاء القياسية: عيار 24 (999.9)، عيار 22 (916.7 = 22/24)، عيار 21 (875 = 21/24)، عيار 18 (750 = 18/24)، عيار 14 (585 = 14/24). الأسعار المرجعية الخام لا تشمل مصنعية الصائغ أو الدمغة أو الضريبة.',
        en: 'Pure 24K reference gram parity equals (Spot XAU/USD ÷ 31.1034768 troy ounce grams) × live local FX rate. Standard fineness: 24K (999.9), 22K (22/24 = 916.7), 21K (21/24 = 875), 18K (18/24 = 750), 14K (14/24 = 585). Raw spot prices exclude retail jeweler workmanship, hallmarking stamps, and VAT.',
        url: 'https://goldpulselive.com/how-gold-price-is-calculated',
        prio: 95,
      },
      {
        slug: 'arab-coins-mithqal-lira-pound',
        titleAr: 'المسكوكات والوحدات الذهبية في الأسواق العربية',
        titleEn: 'Traditional Arab Gold Coins, Pounds, Liras & Mithqal',
        cat: 'gold',
        ar: 'الجنيه الذهب المصري والسعودي يزن 8 جرامات من عيار 21 (يعادل 7 جرامات ذهب صافي عيار 24). المثقال الذهبي العراقي القياسي يزن 5 جرامات من عيار 21. الليرة الرشادي في الأردن وفلسطين تزن 7 جرامات عيار 21، والليرة الإنجليزي تزن 8 جرامات عيار 21. قطعة اللويز في المغرب العربي تزن 6.4516 جرام بنقاء 900، والتولة الخليجية تزن 11.6638 جرام عيار 24.',
        en: 'The Egyptian/Saudi Gold Pound weighs 8.0g of 21K gold (7.0g fine 24K). The Iraqi Mithqal equals 5.0g of 21K gold. The Jordanian/Palestinian Rashadi Lira weighs 7.0g of 21K, while the English Lira weighs 8.0g of 21K. The Maghreb Louis d’Or weighs 6.4516g (900 fine), and the Gulf Tola equals 11.6638g of 24K gold.',
        url: 'https://goldpulselive.com/gold-pound-price',
        prio: 90,
      },
      {
        slug: 'zakat-and-bullion-vs-jewelry',
        titleAr: 'ضوابط زكاة الذهب ومقارنة السبائك بالمشغولات',
        titleEn: 'Gold Zakat Nisab & Bullion vs Jewelry Economics',
        cat: 'education',
        ar: 'نصاب زكاة الذهب يعادل 85 جراماً من الذهب الخالص عيار 24 (نحو 97.14 جراماً من عيار 21 أو 113.33 جراماً من عيار 18)، وتجب بنسبة 2.5% بعد مرور حول قمري كامل على الذهب المدخر. للادخار، تمتاز سبائك عيار 24 والجنيهات المغلفة بانخفاض المصنعية واسترداد جزء منها (كاش باك) مقارنة بالمشغولات ذات المصنعية الأعلى.',
        en: 'Gold Zakat nisab equals 85g of pure 24K gold (~97.14g of 21K or ~113.33g of 18K) at 2.5% after one lunar year (Hawl) on investment/savings holdings. Certified 24K bars and sealed sovereign coins minimize making-fee loss compared to high-craftsmanship jewelry.',
        url: 'https://goldpulselive.com/tools/gold-zakat',
        prio: 88,
      },
      {
        slug: 'macro-drivers-dxy-yields-fed',
        titleAr: 'علاقة الذهب بالدولار (DXY) وعوائد السندات الحقيقية والفيدرالي',
        titleEn: 'Macro Drivers: DXY, Real Treasury Yields & Central Banks',
        cat: 'macro',
        ar: 'يرتبط الذهب عالمياً (XAU/USD) بعلاقة عكسية تاريخية مع العوائد الحقيقية لسندات الخزانة الأمريكية ومؤشر الدولار (DXY): خفض الفائدة أو تراجع العوائد الحقيقية يقلل تكلفة الفرصة البديلة لحيازة الذهب الذي لا يدر عائداً دورياً، بينما ترفع مشتريات البنوك المركزية والتوترات الجيوسياسية الطلب التحوطي.',
        en: 'Spot gold (XAU/USD) exhibits a structural inverse relationship with US real Treasury yields and the US Dollar Index (DXY). Lower real yields reduce the opportunity cost of holding non-yielding bullion, while central-bank reserve accumulation and geopolitical risk support safe-haven demand.',
        url: 'https://goldpulselive.com/articles',
        prio: 85,
      },
    ];

    for (const s of defaultSources) {
      insertKs.run(
        `ks_${crypto.randomBytes(6).toString('hex')}`,
        s.slug,
        s.titleAr,
        s.titleEn,
        s.cat,
        s.ar,
        s.en,
        s.url,
        s.prio,
        now,
        now
      );
    }
  }

  // Seed non-popular curated starter suggestions (NOTE: 'popular' category is NEVER seeded with fake data — Section 7!)
  const sqCount = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM ai_suggested_questions`).get() as { cnt: number }
  ).cnt;
  if (sqCount === 0) {
    const insertSq = db.prepare(`
      INSERT INTO ai_suggested_questions
        (id, question_ar, question_eg, question_en, normalized_key, intent_group, category, context_route, status, is_pinned, priority, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, 'system', ?, ?)
    `);

    const starterQuestions: Array<{
      ar: string;
      eg: string;
      en: string;
      key: string;
      group: string;
      cat: 'today_market' | 'contextual' | 'beginner' | 'advanced';
      route: string | null;
      pinned: number;
      prio: number;
    }> = [
      {
        ar: 'ما سعر الذهب عيار 21 وعيار 24 والجنيه الذهب الآن في مصر؟',
        eg: 'سعر الدهب عيار 21 والجنيه الدهب كام دلوقتي في مصر؟',
        en: 'What are the live 21K, 24K, and Gold Pound prices in Egypt right now?',
        key: 'live_egypt_gold_21k_pound',
        group: 'gold_live_price',
        cat: 'today_market',
        route: '/gold-prices/egypt',
        pinned: 1,
        prio: 95,
      },
      {
        ar: 'ما قراءة المؤشرات الفنية الحية (RSI وMACD والدعوم والمقاومات) لأونصة الذهب XAU/USD اليوم؟',
        eg: 'إيه وضع مؤشرات الذهب XAU/USD النهارده وفين أهم الدعوم والمقاومات؟',
        en: 'What do live RSI, MACD, and Support/Resistance levels show for XAU/USD today?',
        key: 'today_xauusd_quant_indicators',
        group: 'technical_analysis',
        cat: 'today_market',
        route: '/technical-analysis',
        pinned: 1,
        prio: 92,
      },
      {
        ar: 'ما أهم أخبار الذهب والبيانات الاقتصادية المرتقبة في المفكرة هذا الأسبوع؟',
        eg: 'إيه أهم أخبار الذهب وقرارات الفيدرالي في المفكرة الاقتصادية الأسبوع ده؟',
        en: 'What are the key gold news and upcoming macroeconomic calendar events this week?',
        key: 'today_gold_news_and_calendar',
        group: 'macro_calendar',
        cat: 'today_market',
        route: '/calendar',
        pinned: 0,
        prio: 88,
      },
      {
        ar: 'كيف أفرّق بين السعر الخام للذهب وسعر الشراء الفعلي بالمصنعية والدمغة؟',
        eg: 'إزاي أحسب مصنعية الدهب والدمغة صح قبل ما أشتري من الصاغة؟',
        en: 'How do I calculate retail gold workmanship, stamp fees, and VAT vs raw spot?',
        key: 'beginner_workmanship_vs_raw_gold',
        group: 'gold_education',
        cat: 'beginner',
        route: '/tools/gold-making-fee',
        pinned: 1,
        prio: 90,
      },
      {
        ar: 'أيهما أنسب للادخار طويل الأجل: السبائك عيار 24 أم الجنيه الذهب أم المشغولات؟',
        eg: 'الأفضل للتحويش: سبيكة عيار 24 ولا جنيه دهب ولا مشغولات؟',
        en: 'Which is more cost-effective for long-term savings: 24K bars, Gold Pounds, or jewelry?',
        key: 'beginner_bars_vs_coins_vs_jewelry',
        group: 'gold_education',
        cat: 'beginner',
        route: '/bullion',
        pinned: 0,
        prio: 86,
      },
      {
        ar: 'كيف يتم حساب نصاب زكاة الذهب لعيار 21 وعيار 24 بالأسعار الحالية؟',
        eg: 'نصاب زكاة الدهب عيار 21 كام جرام وبكام جنيه بالأسعار الحالية؟',
        en: 'How is the 85g 24K Gold Zakat nisab calculated at current live prices?',
        key: 'contextual_zakat_nisab_live',
        group: 'zakat_calculation',
        cat: 'contextual',
        route: '/tools/gold-zakat',
        pinned: 0,
        prio: 85,
      },
      {
        ar: 'قارن توافق الاتجاه الفني للذهب عبر أطر 1D و4H و1H مع حالة التذبذب ATR(14)',
        eg: 'حلل لي توافق الفريمات 1D و4H و1H للذهب مع قوة الاتجاه ADX والتذبذب ATR',
        en: 'Analyze multi-timeframe XAU/USD alignment across 1D, 4H, and 1H with ADX & ATR(14) regime',
        key: 'advanced_mtf_quant_v2_alignment',
        group: 'advanced_quant',
        cat: 'advanced',
        route: '/chart-analyst',
        pinned: 1,
        prio: 91,
      },
      {
        ar: 'كيف يؤثر تحرك زوج الدولار واليورو وأسعار الفضة XAG/USD على نسبة الذهب إلى الفضة؟',
        eg: 'إيه علاقة حركة الفضة XAG/USD والدولار بنسبة الذهب للفضة دلوقتي؟',
        en: 'How are live XAG/USD silver and major FX rates impacting the Gold-to-Silver ratio?',
        key: 'advanced_gold_silver_ratio_fx',
        group: 'silver_forex',
        cat: 'advanced',
        route: '/silver-prices',
        pinned: 0,
        prio: 84,
      },
    ];

    for (const q of starterQuestions) {
      insertSq.run(
        `sq_${crypto.randomBytes(6).toString('hex')}`,
        q.ar,
        q.eg,
        q.en,
        q.key,
        q.group,
        q.cat,
        q.route,
        q.pinned,
        q.prio,
        now,
        now
      );
    }
  }
}

export function getAiExpertDb(): DatabaseSync {
  const targetPath = getAiExpertDbPath();
  if (activeDb && activeDbPath === targetPath) {
    return activeDb;
  }
  if (activeDb) {
    try {
      activeDb.close();
    } catch {
      /* ignore */
    }
    activeDb = null;
  }

  const db = new DatabaseSync(targetPath);
  db.exec(MIGRATION_V1_SQL);

  const applied = db
    .prepare(`SELECT version FROM ai_schema_migrations WHERE version = 1`)
    .get() as { version?: number } | undefined;
  if (!applied) {
    db.prepare(
      `INSERT INTO ai_schema_migrations (version, name, applied_at) VALUES (1, 'v1_ai_expert_core_9_tables', ?)`
    ).run(new Date().toISOString());
  }

  seedInitialKnowledgeAndSuggestions(db);
  activeDb = db;
  activeDbPath = targetPath;
  return db;
}

export function closeAiExpertDb(): void {
  if (activeDb) {
    try {
      activeDb.close();
    } catch {
      /* ignore */
    }
    activeDb = null;
    activeDbPath = null;
  }
}

/**
 * Purges all private user conversations, messages, feedback, and daily quota counters
 * upon permanent account deletion (Section 12 Privacy & Retention Policy).
 */
export function purgeUserAiExpertData(userId: string): { deletedConversations: number } {
  if (!userId) return { deletedConversations: 0 };
  const db = getAiExpertDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`DELETE FROM ai_message_feedback WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM ai_messages WHERE user_id = ?`).run(userId);
    const convRes = db.prepare(`DELETE FROM ai_conversations WHERE user_id = ?`).run(userId);
    db.prepare(`DELETE FROM ai_usage_daily WHERE user_id = ?`).run(userId);
    db.exec('COMMIT');
    return { deletedConversations: Number(convRes.changes || 0) };
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      /* ignore */
    }
    throw err;
  }
}
