/**
 * GoldPulse Live AI EXPERT — Hybrid Provider Router, Budget Circuit Breaker & Grounded Analyst
 * ---------------------------------------------------------------------------------------
 * Implements Sections 3, 6 & 12:
 * - Primary Private Open-Source Model (`ollama` or `openai_compatible_oss`) strictly locked
 *   to loopback / private subnets (blocks public hosts & cloud metadata SSRF).
 * - Secondary External Fallback (`gemini_external` / `openai_external`) guarded by HARD
 *   daily & monthly USD spending caps that disable paid fallback BEFORE exceeding budget.
 * - Circuit breakers, bounded retries, per-request timeouts, and `AbortSignal` propagation
 *   so client SSE disconnects cancel upstream inference immediately.
 * - Non-zero operational cost accounting for BOTH Primary OSS infrastructure and Fallback API.
 * - Deterministic Grounded Financial Analyst fallback so even when local/external LLM daemons
 *   are offline or budget-capped, users receive an accurate, natural `ar-EG` / `ar` / `en`
 *   analysis grounded 100% on verified GoldPulse Live market envelopes (zero hallucinations).
 */
import crypto from 'node:crypto';
import { getAiExpertDb } from './db';
import {
  redactSecretsFromText,
  resolveFallbackApiKeyServerOnly,
  resolvePrimaryBearerTokenServerOnly,
} from './secretVault';
import type { GroundedMarketBundle } from './marketTools';
import type {
  AiExpertSettings,
  AiLanguageVariant,
  AiProviderRole,
} from './types';

interface CircuitState {
  consecutiveFailures: number;
  openUntilMs: number;
  lastError: string | null;
  lastLatencyMs: number | null;
  lastSuccessAt: string | null;
}

const circuits: Record<'primary' | 'fallback', CircuitState> = {
  primary: {
    consecutiveFailures: 0,
    openUntilMs: 0,
    lastError: null,
    lastLatencyMs: null,
    lastSuccessAt: null,
  },
  fallback: {
    consecutiveFailures: 0,
    openUntilMs: 0,
    lastError: null,
    lastLatencyMs: null,
    lastSuccessAt: null,
  },
};

export function resetProviderCircuitBreakers(): void {
  for (const role of ['primary', 'fallback'] as const) {
    circuits[role].consecutiveFailures = 0;
    circuits[role].openUntilMs = 0;
    circuits[role].lastError = null;
  }
}

/**
 * Enforces Section 3 & 12: Primary OSS inference endpoint MUST be private/loopback only
 * and NEVER point to cloud metadata (169.254.169.254) or public Internet endpoints.
 */
export function validatePrivateInferenceEndpoint(rawUrl: string): {
  valid: boolean;
  reason?: string;
  normalizedOrigin?: string;
} {
  try {
    const u = new URL(rawUrl.trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') {
      return { valid: false, reason: 'Protocol must be http: or https:' };
    }
    const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (host === '169.254.169.254' || host.startsWith('169.254.')) {
      return { valid: false, reason: 'Cloud metadata link-local addresses are strictly forbidden' };
    }
    if (host === '127.0.0.1' || host === 'localhost' || host === '::1') {
      return { valid: true, normalizedOrigin: u.origin };
    }
    if (host.endsWith('.internal') || host.endsWith('.local') || host.endsWith('.lan')) {
      return { valid: true, normalizedOrigin: u.origin };
    }
    const ipv4Match = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
    if (ipv4Match) {
      const [a, b] = [Number(ipv4Match[1]), Number(ipv4Match[2])];
      if (a === 127 || a === 10) return { valid: true, normalizedOrigin: u.origin };
      if (a === 192 && b === 168) return { valid: true, normalizedOrigin: u.origin };
      if (a === 172 && b >= 16 && b <= 31) return { valid: true, normalizedOrigin: u.origin };
      if (a === 100 && b >= 64 && b <= 127) return { valid: true, normalizedOrigin: u.origin }; // Tailscale / WireGuard CGNAT
    }
    return {
      valid: false,
      reason: `Primary open-source endpoint "${host}" must be loopback (127.0.0.1) or a private VPC/WireGuard subnet — never exposed to the public Internet.`,
    };
  } catch {
    return { valid: false, reason: 'Invalid endpoint URL format' };
  }
}

export function estimateTokenCount(text: string): number {
  if (!text) return 0;
  // Arabic & multilingual BPE averages ~3.1 chars/token
  return Math.max(1, Math.ceil(text.length / 3.1));
}

export function getFallbackSpendStatus(settings: AiExpertSettings): {
  todayDateUtc: string;
  monthUtc: string;
  todaySpendUsd: number;
  monthSpendUsd: number;
  dailyLimitUsd: number;
  monthlyLimitUsd: number;
  dailyExhausted: boolean;
  monthlyExhausted: boolean;
  canSpendEstimated: (reserveUsd: number) => boolean;
} {
  const nowIso = new Date().toISOString();
  const todayDateUtc = nowIso.slice(0, 10);
  const monthUtc = nowIso.slice(0, 7);
  const db = getAiExpertDb();

  const dayRow = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_cost_usd), 0) AS spend
       FROM ai_provider_usage
       WHERE date_utc = ? AND provider_role = 'fallback'`
    )
    .get(todayDateUtc) as { spend: number };

  const monthRow = db
    .prepare(
      `SELECT COALESCE(SUM(estimated_cost_usd), 0) AS spend
       FROM ai_provider_usage
       WHERE month_utc = ? AND provider_role = 'fallback'`
    )
    .get(monthUtc) as { spend: number };

  const todaySpendUsd = Number((dayRow?.spend || 0).toFixed(6));
  const monthSpendUsd = Number((monthRow?.spend || 0).toFixed(6));
  const dailyLimitUsd = Math.max(0, settings.fallbackProvider.dailyBudgetLimitUsd);
  const monthlyLimitUsd = Math.max(0, settings.fallbackProvider.monthlyBudgetLimitUsd);

  const dailyExhausted = todaySpendUsd >= dailyLimitUsd;
  const monthlyExhausted = monthSpendUsd >= monthlyLimitUsd;

  return {
    todayDateUtc,
    monthUtc,
    todaySpendUsd,
    monthSpendUsd,
    dailyLimitUsd,
    monthlyLimitUsd,
    dailyExhausted,
    monthlyExhausted,
    canSpendEstimated: (reserveUsd: number) =>
      !dailyExhausted &&
      !monthlyExhausted &&
      todaySpendUsd + reserveUsd <= dailyLimitUsd &&
      monthSpendUsd + reserveUsd <= monthlyLimitUsd,
  };
}

function recordProviderUsageLedger(params: {
  role: AiProviderRole;
  providerId: string;
  modelId: string;
  status: 'success' | 'failure' | 'cancelled';
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  errorMessage?: string;
}): void {
  const nowIso = new Date().toISOString();
  const dateUtc = nowIso.slice(0, 10);
  const monthUtc = nowIso.slice(0, 7);
  const db = getAiExpertDb();

  const safeErr = params.errorMessage
    ? redactSecretsFromText(params.errorMessage).slice(0, 260)
    : null;

  db.prepare(
    `INSERT INTO ai_provider_usage
      (id, date_utc, month_utc, provider_role, provider_id, model_id, request_count, success_count, failure_count, cancelled_count, input_tokens, output_tokens, estimated_cost_usd, total_latency_ms, last_error, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date_utc, provider_role, provider_id, model_id) DO UPDATE SET
       request_count = request_count + 1,
       success_count = success_count + excluded.success_count,
       failure_count = failure_count + excluded.failure_count,
       cancelled_count = cancelled_count + excluded.cancelled_count,
       input_tokens = input_tokens + excluded.input_tokens,
       output_tokens = output_tokens + excluded.output_tokens,
       estimated_cost_usd = estimated_cost_usd + excluded.estimated_cost_usd,
       total_latency_ms = total_latency_ms + excluded.total_latency_ms,
       last_error = COALESCE(excluded.last_error, ai_provider_usage.last_error),
       updated_at = excluded.updated_at`
  ).run(
    `pu_${crypto.randomBytes(6).toString('hex')}`,
    dateUtc,
    monthUtc,
    params.role,
    params.providerId,
    params.modelId,
    params.status === 'success' ? 1 : 0,
    params.status === 'failure' ? 1 : 0,
    params.status === 'cancelled' ? 1 : 0,
    params.inputTokens,
    params.outputTokens,
    params.estimatedCostUsd,
    params.latencyMs,
    safeErr,
    nowIso
  );
}

export function buildGroundedSystemPrompt(
  lang: AiLanguageVariant,
  settings: AiExpertSettings,
  bundle: GroundedMarketBundle
): string {
  const verifiedFactsBlock = bundle.envelopes
    .map(
      (e) =>
        `- [${e.toolName}] instrument=${e.instrument} | price=${e.price ?? 'UNAVAILABLE'} ${e.currency} | freshness=${e.freshnessStatus} | timestamp=${e.timestamp} | source=${e.source}\n  SummaryAR: ${e.summaryAr}\n  SummaryEN: ${e.summaryEn}\n  DataJSON: ${JSON.stringify(e.data)}`
    )
    .join('\n');

  const knowledgeBlock = bundle.knowledgeItems
    .map((k) => `- (${k.slug}) ${lang === 'en' ? k.contentEn : k.contentAr}`)
    .join('\n');

  if (lang === 'en') {
    return [
      `You are ${settings.personality.assistantNameEn}, the institutional financial educator and precious-metals / macro market analyst for GoldPulse Live (goldpulselive.com).`,
      `STRICT NON-NEGOTIABLE RULES:`,
      `1. Use ONLY the VERIFIED LIVE MARKET TOOL DATA below for any price, indicator, support/resistance, or calendar figure. NEVER invent, guess, or extrapolate prices or probabilities.`,
      `2. If any tool shows freshness=stale or UNAVAILABLE, state that clearly and honestly.`,
      `3. Explicitly separate your answer into: (a) Verified Market Facts, (b) Technical & Macro Analysis, and (c) Conditional Scenarios & Risk Context.`,
      `4. Never guarantee profits, never instruct direct buy/sell orders as personal financial advice, and never claim to be a licensed financial advisor.`,
      settings.personality.systemPromptAddonEn,
      `\n=== VERIFIED GoldPulse Live READ-ONLY MARKET TOOLS ===\n${verifiedFactsBlock || 'No live market tool required for this conceptual question.'}`,
      knowledgeBlock ? `\n=== TRUSTED GoldPulse Live DOMAIN KNOWLEDGE ===\n${knowledgeBlock}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  const dialectRule =
    lang === 'ar-EG' && settings.personality.supportEgyptianDialect
      ? 'تحدث بأسلوب مصري مهني واضح وسلس (قريب من المستثمر والمدخر المصري دون ابتذال) مع الحفاظ على دقة المصطلحات المالية والأرقام.'
      : 'تحدث بالعربية الفصحى المالية الواضحة والسلسة.';

  return [
    `أنت "${settings.personality.assistantNameAr}"، المحلل المالي والخبير التعليمي المعتمد لمنصة نبض الذهب مباشر (goldpulselive.com) في أسواق الذهب والفضة والعملات والاقتصاد الكلي والتحليل الفني.`,
    dialectRule,
    `قواعد صارمة لا تقبل الاستثناء:`,
    `1. اعتمد حصرياً على بيانات أدوات السوق الموثقة أدناه لأي سعر أو عيار أو مؤشر فني أو مستوى دعم/مقاومة. يُمنع منعاً باتاً اختلاق أي رقم أو نسبة احتمالية.`,
    `2. إذا كانت أي أداة بحالة stale (مؤرشفة) أو unavailable (غير متاحة)، وضّح ذلك للمستخدم بشفافية تامة.`,
    `3. قسّم الإجابة بوضوح إلى: (أ) الحقائق السعرية الفورية الموثقة، (ب) القراءة الفنية والكلية، (ج) السيناريوهات المشروطة وإدارة المخاطر.`,
    `4. لا تقدم وعوداً بالربح، ولا تدّعِ صفة مستشار مالي مرخص، وذكّر دائماً بأن الأسعار الخام لا تشمل المصنعية والدمغة والضريبة عند الشراء الفعلي.`,
    settings.personality.systemPromptAddonAr,
    `\n=== البيانات الموثقة الحية من محركات GoldPulse Live (للقراءة فقط) ===\n${verifiedFactsBlock || 'سؤال تعليمي مفاهيمي لا يتطلب تسعيراً لحظياً.'}`,
    knowledgeBlock ? `\n=== المراجع المعرفية المعتمدة ===\n${knowledgeBlock}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Grounded Deterministic Analyst Composer:
 * Produces natural, high-precision `ar-EG`, `ar`, or `en` responses directly from verified
 * GoldPulse Live read-only tools + knowledge base whenever LLM providers are offline or budget-capped.
 */
export function composeDeterministicGroundedResponse(params: {
  prompt: string;
  lang: AiLanguageVariant;
  bundle: GroundedMarketBundle;
  settings: AiExpertSettings;
}): string {
  const { lang, bundle, settings } = params;
  const isEg = lang === 'ar-EG' && settings.personality.supportEgyptianDialect;

  if (lang === 'en') {
    const sections: string[] = [];
    if (bundle.envelopes.length > 0) {
      sections.push(
        `**1. Verified Market Facts (Live GoldPulse Live Read-Only Feeds)**\n` +
          bundle.envelopes
            .map((e) => {
              const tag =
                e.freshnessStatus === 'live'
                  ? 'Live'
                  : e.freshnessStatus === 'cached_fresh'
                    ? 'Recent Cache'
                    : e.freshnessStatus === 'stale'
                      ? 'Stale Snapshot — treat with caution'
                      : 'Temporarily Unavailable';
              return `- **${e.instrument}** (${tag}): ${e.summaryEn}`;
            })
            .join('\n')
      );

      // Detailed breakdown if Egypt Sagha or Quant v2 or Indicators present
      const goldEnv = bundle.envelopes.find((e) => e.toolName === 'getCurrentGoldPrices');
      const units = (goldEnv?.data as any)?.localUnitsAndCoins as Array<any> | undefined;
      if (units && units.length > 0) {
        sections.push(
          `**Sovereign Coins & Bullion Benchmarks:**\n` +
            units.map((u) => `- ${u.labelEn}: **${u.priceLocal} ${u.currency}** (raw metal parity)`).join('\n')
        );
      }

      const indEnv = bundle.envelopes.find((e) => e.toolName === 'getMarketIndicators');
      const quantEnv = bundle.envelopes.find((e) => e.toolName === 'getQuantV2Analysis');
      const newsEnv = bundle.envelopes.find((e) => e.toolName === 'getNewsAndEconomicEvents');

      const analysisLines: string[] = [];
      if (quantEnv && !(quantEnv.data as any)?.insufficientData) {
        const qd = quantEnv.data as any;
        analysisLines.push(
          `- **Multi-Timeframe Confluence (` +
            `goldprice-native-quant-v2):** Overall directional structure reads **${qd.directionLabelEn}** with **${qd.alignmentPercent}%** indicator alignment across active timeframes *(indicator confluence strength, not a profit probability)*.`
        );
        if (Array.isArray(qd.technicalReasonsEn)) {
          for (const r of qd.technicalReasonsEn.slice(0, 2)) analysisLines.push(`  - ${r}`);
        }
      }
      if (indEnv && !(indEnv.data as any)?.unavailable) {
        const id = indEnv.data as any;
        analysisLines.push(
          `- **${id.timeframe} Technical Structure:** Floor Pivot **$${id.pivots?.pivot}**, nearest Support **$${id.supportLevels?.[0]?.price ?? id.pivots?.s1}**, Resistance **$${id.resistanceLevels?.[0]?.price ?? id.pivots?.r1}**, ADX(14) **${id.adx14?.adx ?? '—'}**.`
        );
      }
      if (newsEnv && Array.isArray((newsEnv.data as any)?.calendarEvents)) {
        const evs = (newsEnv.data as any).calendarEvents.slice(0, 3);
        if (evs.length > 0) {
          analysisLines.push(
            `- **Upcoming Macro Catalysts:**\n` +
              evs
                .map(
                  (ev: any) =>
                    `  - [${ev.date} ${ev.currency} - ${ev.impact}] **${ev.eventEn}**: ${ev.goldImpactHintEn}`
                )
                .join('\n')
          );
        }
      }
      if (analysisLines.length > 0) {
        sections.push(`**2. Technical & Macroeconomic Analysis**\n${analysisLines.join('\n')}`);
      }
    }

    if (bundle.knowledgeItems.length > 0) {
      sections.push(
        `**Educational & Methodology Context**\n` +
          bundle.knowledgeItems.map((k) => `- **${k.titleEn}:** ${k.contentEn}`).join('\n')
      );
    }

    if (settings.personality.enforceRiskDisclosure) {
      sections.push(
        `**3. Risk & Execution Context**\n- Raw spot benchmarks exclude retail jeweler workmanship, hallmarking stamps, and local VAT. Market scenarios remain conditional on US real yields, USD liquidity, and local FX stability. This analysis is strictly educational and does not constitute personalized investment advice.`
      );
    }
    return sections.join('\n\n');
  }

  // Arabic (`ar-EG` natural Egyptian professional dialect or `ar` Modern Standard Arabic)
  const sectionsAr: string[] = [];
  if (isEg) {
    sectionsAr.push(
      `أهلاً بك في **${settings.personality.assistantNameAr}** — دي القراءة الموثقة لحظياً من بيانات السوق المعتمدة:`
    );
  }

  if (bundle.envelopes.length > 0) {
    const factHeader = isEg
      ? `**1. الأرقام والحقائق الفعلية دلوقتي (من محركات GoldPulse Live)**`
      : `**1. الحقائق السعرية الفورية الموثقة (بيانات GoldPulse Live الحية)**`;

    const factLines = bundle.envelopes.map((e) => {
      const statusAr =
        e.freshnessStatus === 'live'
          ? 'محدث لحظياً'
          : e.freshnessStatus === 'cached_fresh'
            ? 'محدث مؤخراً'
            : e.freshnessStatus === 'stale'
              ? 'بيانات مؤرشفة قديمة — يُرجى الحذر'
              : 'غير متاح مؤقتاً';
      return `- **${e.instrument}** (${statusAr}): ${e.summaryAr}`;
    });

    const goldEnv = bundle.envelopes.find((e) => e.toolName === 'getCurrentGoldPrices');
    const gd = (goldEnv?.data || {}) as any;
    if (Array.isArray(gd.localUnitsAndCoins) && gd.localUnitsAndCoins.length > 0) {
      for (const u of gd.localUnitsAndCoins.slice(0, 3)) {
        factLines.push(
          `- **${u.labelAr}:** نحو **${u.priceLocal} ${gd.symbolNative || u.currency}** *(قيمة الذهب الخام قبل المصنعية والدمغة)*.`
        );
      }
    }
    if (gd.egyptLocalSagha?.karatsBuySell?.k21) {
      const k21 = gd.egyptLocalSagha.karatsBuySell.k21;
      factLines.push(
        `- **تفصيل تسعير مصر (${gd.egyptLocalSagha.pricingModeLabelAr}):** عيار 21 بيع **${k21.sell} ج.م** / شراء **${k21.buy} ج.م**${gd.egyptLocalSagha.saghaImpliedUsdEgp ? ` (دولار الصاغة الضمني: ${gd.egyptLocalSagha.saghaImpliedUsdEgp} ج.م)` : ''}.`
      );
    }
    sectionsAr.push(`${factHeader}\n${factLines.join('\n')}`);

    const analysisHeader = isEg
      ? `**2. القراءة الفنية والاقتصادية (إيه اللي بيحرك السوق؟)**`
      : `**2. التحليل الفني والسياق الاقتصادي الكلي**`;
    const analysisLines: string[] = [];

    const quantEnv = bundle.envelopes.find((e) => e.toolName === 'getQuantV2Analysis');
    if (quantEnv && !(quantEnv.data as any)?.insufficientData) {
      const qd = quantEnv.data as any;
      analysisLines.push(
        `- **محرك التوافق متعدد الفريمات (goldprice-native-quant-v2):** القراءة المجمعة تشير إلى **"${qd.directionLabelAr}"** بنسبة توافق مؤشرات **${qd.alignmentPercent}%** عبر الأطر الزمنية *(وهي قوة توافق المؤشرات الفنية وليست ضماناً للربح)*.`
      );
      if (Array.isArray(qd.technicalReasonsAr)) {
        for (const r of qd.technicalReasonsAr.slice(0, 2)) {
          analysisLines.push(`  - ${r}`);
        }
      }
    }

    const indEnv = bundle.envelopes.find((e) => e.toolName === 'getMarketIndicators');
    if (indEnv && !(indEnv.data as any)?.unavailable) {
      const id = indEnv.data as any;
      analysisLines.push(
        `- **المستويات الفنية الحرجة (${id.timeframe}):** نقطة الارتكاز **$${id.pivots?.pivot}**، أقرب دعم فني **$${id.supportLevels?.[0]?.price ?? id.pivots?.s1}**، وأقرب مقاومة **$${id.resistanceLevels?.[0]?.price ?? id.pivots?.r1}**، مع قراءة قوة الاتجاه ADX(14) عند **${id.adx14?.adx ?? '—'}**.`
      );
    }

    const newsEnv = bundle.envelopes.find((e) => e.toolName === 'getNewsAndEconomicEvents');
    if (newsEnv && !(newsEnv.data as any)?.unavailable) {
      const nd = newsEnv.data as any;
      if (Array.isArray(nd.calendarEvents) && nd.calendarEvents.length > 0) {
        analysisLines.push(
          `- **أبرز المحفزات الاقتصادية المرتقبة:**\n` +
            nd.calendarEvents
              .slice(0, 3)
              .map(
                (ev: any) =>
                  `  - [${ev.date} | ${ev.currency} | تأثير ${ev.impact}] **${ev.eventAr}**: ${ev.goldImpactHintAr}`
              )
              .join('\n')
        );
      }
      if (Array.isArray(nd.newsItems) && nd.newsItems.length > 0) {
        analysisLines.push(
          `- **آخر العناوين المرتبطة بالذهب:** ${nd.newsItems
            .slice(0, 2)
            .map((n: any) => `"${n.titleAr}" (${n.source})`)
            .join(' — ')}.`
        );
      }
    }

    if (analysisLines.length > 0) {
      sectionsAr.push(`${analysisHeader}\n${analysisLines.join('\n')}`);
    }
  }

  if (bundle.knowledgeItems.length > 0) {
    sectionsAr.push(
      `**مرجع معرفي ومنهجي معتمد**\n` +
        bundle.knowledgeItems.map((k) => `- **${k.titleAr}:** ${k.contentAr}`).join('\n')
    );
  }

  if (settings.personality.enforceRiskDisclosure) {
    sectionsAr.push(
      isEg
        ? `**3. إدارة المخاطر وتنبيه الشراء الفعلي**\n- خلي بالك إن الأسعار الخام المعلنة لا تشمل المصنعية أو الدمغة أو ضريبة القيمة المضافة في محلات الصاغة، وللتحويش طويل الأجل يفضّل توزيع الشراء على دفعات (متوسط تكلفة) بدل الدخول بكل السيولة عند قمة سعرية واحدة. هذا التحليل تعليمي واسترشادي وليس توصية استثمارية ملزمة.`
        : `**3. السيناريوهات المشروطة وإدارة المخاطر**\n- يظل المسار السعري مشروطاً بثبات مستويات الدعم والمقاومة المذكورة وحركة عوائد السندات الأمريكية وسعر الصرف المحلي. الأسعار الفورية الخام لا تشمل أجور المصنعية أو الدمغة أو الضريبة، وتُعد هذه القراءة تحليلاً تعليمياً غير ملزم ولا تمثل استشارة مالية مرخصة.`
    );
  }

  return sectionsAr.join('\n\n');
}

async function streamOpenAiCompatible(params: {
  endpointUrl: string;
  apiKey?: string;
  modelId: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  maxTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}): Promise<{ fullText: string; inputTokens: number; outputTokens: number }> {
  const base = params.endpointUrl.replace(/\/+$/, '');
  const url = base.endsWith('/v1/chat/completions')
    ? base
    : base.endsWith('/v1')
      ? `${base}/chat/completions`
      : `${base}/v1/chat/completions`;

  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), params.timeoutMs);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream, application/json',
    };
    if (params.apiKey) headers.Authorization = `Bearer ${params.apiKey}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      signal: timeoutCtrl.signal,
      body: JSON.stringify({
        model: params.modelId,
        messages: params.messages,
        max_tokens: params.maxTokens,
        temperature: 0.25,
        stream: true,
      }),
    });

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`HTTP_${resp.status}:${errText.slice(0, 160)}`);
    }

    const ct = (resp.headers.get('content-type') || '').toLowerCase();
    if (!ct.includes('event-stream')) {
      const json: any = await resp.json();
      const text = String(json?.choices?.[0]?.message?.content || '');
      if (!text) throw new Error('EMPTY_MODEL_RESPONSE');
      params.onDelta(text);
      return {
        fullText: text,
        inputTokens:
          Number(json?.usage?.prompt_tokens) ||
          estimateTokenCount(params.messages.map((m) => m.content).join('\n')),
        outputTokens: Number(json?.usage?.completion_tokens) || estimateTokenCount(text),
      };
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const delta = parsed?.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            params.onDelta(delta);
          }
        } catch {
          /* ignore partial line */
        }
      }
    }

    if (!fullText.trim()) throw new Error('EMPTY_STREAM_OUTPUT');
    return {
      fullText,
      inputTokens: estimateTokenCount(params.messages.map((m) => m.content).join('\n')),
      outputTokens: estimateTokenCount(fullText),
    };
  } finally {
    clearTimeout(timer);
    params.signal.removeEventListener('abort', onParentAbort);
  }
}

async function streamOllamaNative(params: {
  endpointUrl: string;
  bearerToken?: string;
  modelId: string;
  messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>;
  maxTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}): Promise<{ fullText: string; inputTokens: number; outputTokens: number }> {
  const base = params.endpointUrl.replace(/\/+$/, '');
  const url = `${base}/api/chat`;

  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), params.timeoutMs);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (params.bearerToken) headers.Authorization = `Bearer ${params.bearerToken}`;

    const resp = await fetch(url, {
      method: 'POST',
      headers,
      signal: timeoutCtrl.signal,
      body: JSON.stringify({
        model: params.modelId,
        messages: params.messages,
        stream: true,
        options: {
          temperature: 0.25,
          num_predict: params.maxTokens,
        },
      }),
    });

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`OLLAMA_HTTP_${resp.status}:${errText.slice(0, 160)}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let promptEvalCount = 0;
    let evalCount = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;
        try {
          const parsed = JSON.parse(line);
          const delta = parsed?.message?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            fullText += delta;
            params.onDelta(delta);
          }
          if (typeof parsed?.prompt_eval_count === 'number') promptEvalCount = parsed.prompt_eval_count;
          if (typeof parsed?.eval_count === 'number') evalCount = parsed.eval_count;
        } catch {
          /* ignore */
        }
      }
    }

    if (!fullText.trim()) throw new Error('OLLAMA_EMPTY_OUTPUT');
    return {
      fullText,
      inputTokens:
        promptEvalCount || estimateTokenCount(params.messages.map((m) => m.content).join('\n')),
      outputTokens: evalCount || estimateTokenCount(fullText),
    };
  } finally {
    clearTimeout(timer);
    params.signal.removeEventListener('abort', onParentAbort);
  }
}

async function streamGeminiExternal(params: {
  endpointUrl: string;
  apiKey: string;
  modelId: string;
  systemPrompt: string;
  historyAndUser: Array<{ role: 'user' | 'assistant'; content: string }>;
  maxTokens: number;
  timeoutMs: number;
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}): Promise<{ fullText: string; inputTokens: number; outputTokens: number }> {
  const base = (params.endpointUrl || 'https://generativelanguage.googleapis.com').replace(
    /\/+$/,
    ''
  );
  const url = `${base}/v1beta/models/${encodeURIComponent(params.modelId)}:streamGenerateContent?alt=sse`;

  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), params.timeoutMs);
  const onParentAbort = () => timeoutCtrl.abort();
  params.signal.addEventListener('abort', onParentAbort, { once: true });

  try {
    const contents = params.historyAndUser.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const resp = await fetch(url, {
      method: 'POST',
      signal: timeoutCtrl.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': params.apiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: params.systemPrompt }] },
        contents,
        generationConfig: {
          temperature: 0.25,
          maxOutputTokens: params.maxTokens,
        },
      }),
    });

    if (!resp.ok || !resp.body) {
      const errText = await resp.text().catch(() => '');
      throw new Error(`GEMINI_HTTP_${resp.status}:${errText.slice(0, 160)}`);
    }

    const reader = resp.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let fullText = '';
    let inTok = 0;
    let outTok = 0;

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const partText = parsed?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (typeof partText === 'string' && partText.length > 0) {
            fullText += partText;
            params.onDelta(partText);
          }
          if (parsed?.usageMetadata?.promptTokenCount) {
            inTok = Number(parsed.usageMetadata.promptTokenCount);
          }
          if (parsed?.usageMetadata?.candidatesTokenCount) {
            outTok = Number(parsed.usageMetadata.candidatesTokenCount);
          }
        } catch {
          /* ignore */
        }
      }
    }

    if (!fullText.trim()) throw new Error('GEMINI_EMPTY_OUTPUT');
    return {
      fullText,
      inputTokens:
        inTok ||
        estimateTokenCount(
          `${params.systemPrompt}\n${params.historyAndUser.map((m) => m.content).join('\n')}`
        ),
      outputTokens: outTok || estimateTokenCount(fullText),
    };
  } finally {
    clearTimeout(timer);
    params.signal.removeEventListener('abort', onParentAbort);
  }
}

export interface HybridRouteResult {
  content: string;
  providerRole: AiProviderRole;
  providerUsed: string;
  modelUsed: string;
  routeReason: string;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  cancelled: boolean;
}

export async function executeHybridProviderRoute(params: {
  prompt: string;
  lang: AiLanguageVariant;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  bundle: GroundedMarketBundle;
  settings: AiExpertSettings;
  signal: AbortSignal;
  onDelta: (delta: string) => void;
}): Promise<HybridRouteResult> {
  const { prompt, lang, history, bundle, settings, signal } = params;
  const systemPrompt = buildGroundedSystemPrompt(lang, settings, bundle);
  const chatMessages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-settings.maxContextMessages),
    { role: 'user', content: prompt },
  ];

  const nowMs = Date.now();
  let primarySkipReason = '';

  // 1. Attempt Primary Private Open-Source Model (unless circuit open or Egyptian Arabic unapproved)
  const needsFallbackForDialect =
    lang === 'ar-EG' && !settings.primaryProvider.egyptianArabicApproved;
  const isComplexApprovedRoute =
    settings.fallbackProvider.allowComplexRoutingRule &&
    bundle.detectedIntent.wantsQuantV2 &&
    bundle.detectedIntent.wantsNewsCalendar;

  if (!settings.primaryProvider.enabled) {
    primarySkipReason = 'primary_disabled';
  } else if (needsFallbackForDialect) {
    primarySkipReason = 'egyptian_dialect_routed_to_fallback';
  } else if (isComplexApprovedRoute) {
    primarySkipReason = 'complex_multi_tool_rule';
  } else if (circuits.primary.openUntilMs > nowMs) {
    primarySkipReason = 'primary_circuit_open';
  } else {
    const endpointCheck = validatePrivateInferenceEndpoint(settings.primaryProvider.endpointUrl);
    if (!endpointCheck.valid) {
      primarySkipReason = `primary_endpoint_blocked:${endpointCheck.reason}`;
      circuits.primary.lastError = endpointCheck.reason || 'Blocked non-private endpoint';
    } else {
      const maxAttempts = Math.min(2, Math.max(1, settings.primaryProvider.maxRetries + 1));
      const primaryToken = resolvePrimaryBearerTokenServerOnly();

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        if (signal.aborted) {
          return {
            content: '',
            providerRole: 'primary',
            providerUsed: settings.primaryProvider.kind,
            modelUsed: settings.primaryProvider.modelId,
            routeReason: 'client_disconnected',
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs: Date.now() - nowMs,
            cancelled: true,
          };
        }

        let streamedAny = false;
        const startPrimary = Date.now();
        try {
          const res =
            settings.primaryProvider.kind === 'ollama'
              ? await streamOllamaNative({
                  endpointUrl: settings.primaryProvider.endpointUrl,
                  bearerToken: primaryToken || undefined,
                  modelId: settings.primaryProvider.modelId,
                  messages: chatMessages,
                  maxTokens: settings.maxOutputTokens,
                  timeoutMs: settings.primaryProvider.timeoutMs,
                  signal,
                  onDelta: (d) => {
                    streamedAny = true;
                    params.onDelta(d);
                  },
                })
              : await streamOpenAiCompatible({
                  endpointUrl: settings.primaryProvider.endpointUrl,
                  apiKey: primaryToken || undefined,
                  modelId: settings.primaryProvider.modelId,
                  messages: chatMessages,
                  maxTokens: settings.maxOutputTokens,
                  timeoutMs: settings.primaryProvider.timeoutMs,
                  signal,
                  onDelta: (d) => {
                    streamedAny = true;
                    params.onDelta(d);
                  },
                });

          const latencyMs = Date.now() - startPrimary;
          const totalTokens = res.inputTokens + res.outputTokens;
          const costUsd = Number(
            ((totalTokens / 1000) * settings.primaryProvider.estimatedCostPer1kTokensUsd).toFixed(6)
          );

          circuits.primary.consecutiveFailures = 0;
          circuits.primary.openUntilMs = 0;
          circuits.primary.lastLatencyMs = latencyMs;
          circuits.primary.lastSuccessAt = new Date().toISOString();
          circuits.primary.lastError = null;

          recordProviderUsageLedger({
            role: 'primary',
            providerId: settings.primaryProvider.kind,
            modelId: settings.primaryProvider.modelId,
            status: 'success',
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            estimatedCostUsd: costUsd,
            latencyMs,
          });

          return {
            content: res.fullText,
            providerRole: 'primary',
            providerUsed: settings.primaryProvider.kind,
            modelUsed: settings.primaryProvider.modelId,
            routeReason: 'primary_oss_direct',
            inputTokens: res.inputTokens,
            outputTokens: res.outputTokens,
            estimatedCostUsd: costUsd,
            latencyMs,
            cancelled: false,
          };
        } catch (err: any) {
          const latencyMs = Date.now() - startPrimary;
          if (signal.aborted) {
            recordProviderUsageLedger({
              role: 'primary',
              providerId: settings.primaryProvider.kind,
              modelId: settings.primaryProvider.modelId,
              status: 'cancelled',
              inputTokens: 0,
              outputTokens: 0,
              estimatedCostUsd: 0,
              latencyMs,
            });
            return {
              content: '',
              providerRole: 'primary',
              providerUsed: settings.primaryProvider.kind,
              modelUsed: settings.primaryProvider.modelId,
              routeReason: 'client_disconnected',
              inputTokens: 0,
              outputTokens: 0,
              estimatedCostUsd: 0,
              latencyMs,
              cancelled: true,
            };
          }

          const errMsg = redactSecretsFromText(err?.message || 'primary_inference_failed');
          circuits.primary.consecutiveFailures += 1;
          circuits.primary.lastError = errMsg;
          if (circuits.primary.consecutiveFailures >= 3) {
            circuits.primary.openUntilMs = Date.now() + 60_000;
          }

          recordProviderUsageLedger({
            role: 'primary',
            providerId: settings.primaryProvider.kind,
            modelId: settings.primaryProvider.modelId,
            status: 'failure',
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs,
            errorMessage: errMsg,
          });

          primarySkipReason = `primary_failed:${errMsg.slice(0, 60)}`;
          if (streamedAny) break; // Never duplicate stream if bytes already left
        }
      }
    }
  }

  // 2. Attempt External Paid Fallback ONLY if enabled, secret configured, circuit closed, AND within daily/monthly budget!
  const fallbackKey = resolveFallbackApiKeyServerOnly();
  const budget = getFallbackSpendStatus(settings);
  const estPromptTokens = estimateTokenCount(chatMessages.map((m) => m.content).join('\n'));
  const worstCaseCallUsd =
    (estPromptTokens / 1000) * settings.fallbackProvider.inputCostPer1kTokensUsd +
    (settings.maxOutputTokens / 1000) * settings.fallbackProvider.outputCostPer1kTokensUsd;

  let fallbackSkipReason = '';
  if (!settings.fallbackProvider.enabled) {
    fallbackSkipReason = 'fallback_disabled';
  } else if (!fallbackKey) {
    fallbackSkipReason = 'fallback_no_secret';
  } else if (!budget.canSpendEstimated(worstCaseCallUsd)) {
    fallbackSkipReason = budget.dailyExhausted
      ? 'daily_budget_cap_reached'
      : budget.monthlyExhausted
        ? 'monthly_budget_cap_reached'
        : 'budget_headroom_exceeded';
  } else if (circuits.fallback.openUntilMs > Date.now()) {
    fallbackSkipReason = 'fallback_circuit_open';
  } else {
    const maxAttempts = Math.min(2, Math.max(1, settings.fallbackProvider.maxRetries + 1));
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      if (signal.aborted) {
        return {
          content: '',
          providerRole: 'fallback',
          providerUsed: settings.fallbackProvider.kind,
          modelUsed: settings.fallbackProvider.modelId,
          routeReason: 'client_disconnected',
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostUsd: 0,
          latencyMs: Date.now() - nowMs,
          cancelled: true,
        };
      }

      let streamedAny = false;
      const startFallback = Date.now();
      try {
        const res =
          settings.fallbackProvider.kind === 'gemini_external'
            ? await streamGeminiExternal({
                endpointUrl: settings.fallbackProvider.endpointUrl,
                apiKey: fallbackKey,
                modelId: settings.fallbackProvider.modelId,
                systemPrompt,
                historyAndUser: [
                  ...history.slice(-settings.maxContextMessages),
                  { role: 'user', content: prompt },
                ],
                maxTokens: settings.maxOutputTokens,
                timeoutMs: settings.fallbackProvider.timeoutMs,
                signal,
                onDelta: (d) => {
                  streamedAny = true;
                  params.onDelta(d);
                },
              })
            : await streamOpenAiCompatible({
                endpointUrl: settings.fallbackProvider.endpointUrl,
                apiKey: fallbackKey,
                modelId: settings.fallbackProvider.modelId,
                messages: chatMessages,
                maxTokens: settings.maxOutputTokens,
                timeoutMs: settings.fallbackProvider.timeoutMs,
                signal,
                onDelta: (d) => {
                  streamedAny = true;
                  params.onDelta(d);
                },
              });

        const latencyMs = Date.now() - startFallback;
        const costUsd = Number(
          (
            (res.inputTokens / 1000) * settings.fallbackProvider.inputCostPer1kTokensUsd +
            (res.outputTokens / 1000) * settings.fallbackProvider.outputCostPer1kTokensUsd
          ).toFixed(6)
        );

        circuits.fallback.consecutiveFailures = 0;
        circuits.fallback.openUntilMs = 0;
        circuits.fallback.lastLatencyMs = latencyMs;
        circuits.fallback.lastSuccessAt = new Date().toISOString();
        circuits.fallback.lastError = null;

        recordProviderUsageLedger({
          role: 'fallback',
          providerId: settings.fallbackProvider.kind,
          modelId: settings.fallbackProvider.modelId,
          status: 'success',
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          estimatedCostUsd: costUsd,
          latencyMs,
        });

        return {
          content: res.fullText,
          providerRole: 'fallback',
          providerUsed: settings.fallbackProvider.kind,
          modelUsed: settings.fallbackProvider.modelId,
          routeReason: `failover_from(${primarySkipReason})`,
          inputTokens: res.inputTokens,
          outputTokens: res.outputTokens,
          estimatedCostUsd: costUsd,
          latencyMs,
          cancelled: false,
        };
      } catch (err: any) {
        const latencyMs = Date.now() - startFallback;
        if (signal.aborted) {
          recordProviderUsageLedger({
            role: 'fallback',
            providerId: settings.fallbackProvider.kind,
            modelId: settings.fallbackProvider.modelId,
            status: 'cancelled',
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs,
          });
          return {
            content: '',
            providerRole: 'fallback',
            providerUsed: settings.fallbackProvider.kind,
            modelUsed: settings.fallbackProvider.modelId,
            routeReason: 'client_disconnected',
            inputTokens: 0,
            outputTokens: 0,
            estimatedCostUsd: 0,
            latencyMs,
            cancelled: true,
          };
        }

        const errMsg = redactSecretsFromText(err?.message || 'fallback_inference_failed');
        circuits.fallback.consecutiveFailures += 1;
        circuits.fallback.lastError = errMsg;
        if (circuits.fallback.consecutiveFailures >= 3) {
          circuits.fallback.openUntilMs = Date.now() + 60_000;
        }

        recordProviderUsageLedger({
          role: 'fallback',
          providerId: settings.fallbackProvider.kind,
          modelId: settings.fallbackProvider.modelId,
          status: 'failure',
          inputTokens: 0,
          outputTokens: 0,
          estimatedCostUsd: 0,
          latencyMs,
          errorMessage: errMsg,
        });

        fallbackSkipReason = `fallback_failed:${errMsg.slice(0, 60)}`;
        if (streamedAny) break;
      }
    }
  }

  // 3. Tier-3 Grounded Deterministic Hybrid Synthesizer (Zero Hallucinations, Zero External Spend)
  const startDet = Date.now();
  const synthesized = composeDeterministicGroundedResponse({
    prompt,
    lang,
    bundle,
    settings,
  });

  // Stream chunks smoothly while respecting AbortSignal
  const paragraphs = synthesized.split(/(\n\n)/);
  for (const part of paragraphs) {
    if (signal.aborted) {
      return {
        content: '',
        providerRole: 'hybrid_deterministic',
        providerUsed: 'goldprice-hybrid-grounded',
        modelUsed: 'goldprice-native-quant-v2+grounded',
        routeReason: 'client_disconnected',
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: Date.now() - startDet,
        cancelled: true,
      };
    }
    if (part) params.onDelta(part);
  }

  const detLatency = Math.max(1, Date.now() - startDet);
  const outTokens = estimateTokenCount(synthesized);
  recordProviderUsageLedger({
    role: 'hybrid_deterministic',
    providerId: 'goldprice-hybrid-grounded',
    modelId: 'goldprice-native-quant-v2+grounded',
    status: 'success',
    inputTokens: estimateTokenCount(prompt),
    outputTokens: outTokens,
    estimatedCostUsd: 0,
    latencyMs: detLatency,
  });

  return {
    content: synthesized,
    providerRole: 'hybrid_deterministic',
    providerUsed: 'goldprice-hybrid-grounded',
    modelUsed: 'goldprice-native-quant-v2+grounded',
    routeReason: `grounded_synthesizer(${primarySkipReason};${fallbackSkipReason})`,
    inputTokens: estimateTokenCount(prompt),
    outputTokens: outTokens,
    estimatedCostUsd: 0,
    latencyMs: detLatency,
    cancelled: false,
  };
}

export async function probeProviderRuntimeHealth(settings: AiExpertSettings): Promise<{
  primary: {
    enabled: boolean;
    endpointValid: boolean;
    reachable: boolean;
    latencyMs: number | null;
    circuitOpen: boolean;
    detail: string;
  };
  fallback: {
    enabled: boolean;
    hasSecret: boolean;
    budgetAvailable: boolean;
    circuitOpen: boolean;
    todaySpendUsd: number;
    monthSpendUsd: number;
    detail: string;
  };
}> {
  const endpointValidation = validatePrivateInferenceEndpoint(settings.primaryProvider.endpointUrl);
  let primaryReachable = false;
  let primaryLatency: number | null = null;
  let primaryDetail = endpointValidation.reason || '';

  if (settings.primaryProvider.enabled && endpointValidation.valid) {
    const start = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    try {
      const base = settings.primaryProvider.endpointUrl.replace(/\/+$/, '');
      const probeUrl =
        settings.primaryProvider.kind === 'ollama' ? `${base}/api/tags` : `${base}/v1/models`;
      const token = resolvePrimaryBearerTokenServerOnly();
      const resp = await fetch(probeUrl, {
        signal: ctrl.signal,
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      primaryLatency = Date.now() - start;
      primaryReachable = resp.ok;
      primaryDetail = resp.ok
        ? `Connected (${primaryLatency}ms)`
        : `HTTP ${resp.status}`;
    } catch (e: any) {
      primaryDetail = redactSecretsFromText(e?.message || 'Offline / Unreachable');
    } finally {
      clearTimeout(timer);
    }
  }

  const hasFallbackSecret = Boolean(resolveFallbackApiKeyServerOnly());
  const budget = getFallbackSpendStatus(settings);

  return {
    primary: {
      enabled: settings.primaryProvider.enabled,
      endpointValid: endpointValidation.valid,
      reachable: primaryReachable,
      latencyMs: primaryLatency ?? circuits.primary.lastLatencyMs,
      circuitOpen: circuits.primary.openUntilMs > Date.now(),
      detail: primaryDetail || 'Disabled',
    },
    fallback: {
      enabled: settings.fallbackProvider.enabled,
      hasSecret: hasFallbackSecret,
      budgetAvailable: !budget.dailyExhausted && !budget.monthlyExhausted,
      circuitOpen: circuits.fallback.openUntilMs > Date.now(),
      todaySpendUsd: budget.todaySpendUsd,
      monthSpendUsd: budget.monthSpendUsd,
      detail: !settings.fallbackProvider.enabled
        ? 'Disabled'
        : !hasFallbackSecret
          ? 'No API key configured (Grounded Synthesizer active)'
          : budget.dailyExhausted
            ? 'Paused — Daily USD budget cap reached'
            : budget.monthlyExhausted
              ? 'Paused — Monthly USD budget cap reached'
              : 'Ready within budget guardrails',
    },
  };
}
