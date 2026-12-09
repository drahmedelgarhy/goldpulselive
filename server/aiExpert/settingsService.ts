/**
 * GoldPulse Live AI EXPERT — Non-Secret Runtime Settings & Retention Service
 */
import { DEFAULT_AI_EXPERT_SETTINGS, getAiExpertDb } from './db';
import { validatePrivateInferenceEndpoint } from './providerRouter';
import type { AiExpertSettings } from './types';

let cachedSettings: { value: AiExpertSettings; expiresAtMs: number } | null = null;

function sanitizeSettingsObject(raw: Partial<AiExpertSettings>): AiExpertSettings {
  const base = DEFAULT_AI_EXPERT_SETTINGS;
  const merged: AiExpertSettings = {
    enabled: typeof raw.enabled === 'boolean' ? raw.enabled : base.enabled,
    operatingMode: 'hybrid',
    accessMode: 'authenticated_only',
    userPrice: 'free',
    dailyMessagesPerUser: Math.min(
      500,
      Math.max(1, Math.round(Number(raw.dailyMessagesPerUser ?? base.dailyMessagesPerUser)))
    ),
    maxConcurrentRequestsPerUser: Math.min(
      20,
      Math.max(
        1,
        Math.round(Number(raw.maxConcurrentRequestsPerUser ?? base.maxConcurrentRequestsPerUser))
      )
    ),
    maxOutputTokens: Math.min(
      4096,
      Math.max(128, Math.round(Number(raw.maxOutputTokens ?? base.maxOutputTokens)))
    ),
    maxPromptChars: Math.min(
      8000,
      Math.max(100, Math.round(Number(raw.maxPromptChars ?? base.maxPromptChars)))
    ),
    maxContextMessages: Math.min(
      24,
      Math.max(2, Math.round(Number(raw.maxContextMessages ?? base.maxContextMessages)))
    ),
    conversationRetentionDays: Math.min(
      365,
      Math.max(7, Math.round(Number(raw.conversationRetentionDays ?? base.conversationRetentionDays)))
    ),
    exactMarketCacheTtlSec: Math.min(
      300,
      Math.max(5, Math.round(Number(raw.exactMarketCacheTtlSec ?? base.exactMarketCacheTtlSec)))
    ),
    evergreenSemanticCacheTtlSec: Math.min(
      86400,
      Math.max(
        60,
        Math.round(Number(raw.evergreenSemanticCacheTtlSec ?? base.evergreenSemanticCacheTtlSec))
      )
    ),
    primaryProvider: {
      enabled:
        typeof raw.primaryProvider?.enabled === 'boolean'
          ? raw.primaryProvider.enabled
          : base.primaryProvider.enabled,
      kind:
        raw.primaryProvider?.kind === 'openai_compatible_oss'
          ? 'openai_compatible_oss'
          : 'ollama',
      endpointUrl: String(
        raw.primaryProvider?.endpointUrl || base.primaryProvider.endpointUrl
      ).trim(),
      modelId: String(raw.primaryProvider?.modelId || base.primaryProvider.modelId)
        .trim()
        .slice(0, 120),
      timeoutMs: Math.min(
        60000,
        Math.max(1500, Math.round(Number(raw.primaryProvider?.timeoutMs ?? base.primaryProvider.timeoutMs)))
      ),
      maxRetries: Math.min(
        2,
        Math.max(0, Math.round(Number(raw.primaryProvider?.maxRetries ?? base.primaryProvider.maxRetries)))
      ),
      estimatedCostPer1kTokensUsd: Math.max(
        0.00001,
        Number(
          raw.primaryProvider?.estimatedCostPer1kTokensUsd ??
            base.primaryProvider.estimatedCostPer1kTokensUsd
        )
      ),
      egyptianArabicApproved:
        typeof raw.primaryProvider?.egyptianArabicApproved === 'boolean'
          ? raw.primaryProvider.egyptianArabicApproved
          : base.primaryProvider.egyptianArabicApproved,
    },
    fallbackProvider: {
      enabled:
        typeof raw.fallbackProvider?.enabled === 'boolean'
          ? raw.fallbackProvider.enabled
          : base.fallbackProvider.enabled,
      kind:
        raw.fallbackProvider?.kind === 'openai_external'
          ? 'openai_external'
          : 'gemini_external',
      endpointUrl: String(
        raw.fallbackProvider?.endpointUrl || base.fallbackProvider.endpointUrl
      ).trim(),
      modelId: String(raw.fallbackProvider?.modelId || base.fallbackProvider.modelId)
        .trim()
        .slice(0, 120),
      timeoutMs: Math.min(
        60000,
        Math.max(
          1500,
          Math.round(Number(raw.fallbackProvider?.timeoutMs ?? base.fallbackProvider.timeoutMs))
        )
      ),
      maxRetries: Math.min(
        2,
        Math.max(
          0,
          Math.round(Number(raw.fallbackProvider?.maxRetries ?? base.fallbackProvider.maxRetries))
        )
      ),
      allowComplexRoutingRule: Boolean(
        raw.fallbackProvider?.allowComplexRoutingRule ??
          base.fallbackProvider.allowComplexRoutingRule
      ),
      inputCostPer1kTokensUsd: Math.max(
        0,
        Number(
          raw.fallbackProvider?.inputCostPer1kTokensUsd ??
            base.fallbackProvider.inputCostPer1kTokensUsd
        )
      ),
      outputCostPer1kTokensUsd: Math.max(
        0,
        Number(
          raw.fallbackProvider?.outputCostPer1kTokensUsd ??
            base.fallbackProvider.outputCostPer1kTokensUsd
        )
      ),
      dailyBudgetLimitUsd: Math.max(
        0,
        Number(
          raw.fallbackProvider?.dailyBudgetLimitUsd ?? base.fallbackProvider.dailyBudgetLimitUsd
        )
      ),
      monthlyBudgetLimitUsd: Math.max(
        0,
        Number(
          raw.fallbackProvider?.monthlyBudgetLimitUsd ??
            base.fallbackProvider.monthlyBudgetLimitUsd
        )
      ),
    },
    personality: {
      assistantNameAr: String(
        raw.personality?.assistantNameAr || base.personality.assistantNameAr
      )
        .trim()
        .slice(0, 80),
      assistantNameEn: String(
        raw.personality?.assistantNameEn || base.personality.assistantNameEn
      )
        .trim()
        .slice(0, 80),
      systemPromptAddonAr: String(
        raw.personality?.systemPromptAddonAr ?? base.personality.systemPromptAddonAr
      )
        .trim()
        .slice(0, 1500),
      systemPromptAddonEn: String(
        raw.personality?.systemPromptAddonEn ?? base.personality.systemPromptAddonEn
      )
        .trim()
        .slice(0, 1500),
      supportEgyptianDialect:
        typeof raw.personality?.supportEgyptianDialect === 'boolean'
          ? raw.personality.supportEgyptianDialect
          : base.personality.supportEgyptianDialect,
      enforceRiskDisclosure:
        typeof raw.personality?.enforceRiskDisclosure === 'boolean'
          ? raw.personality.enforceRiskDisclosure
          : base.personality.enforceRiskDisclosure,
    },
  };

  return merged;
}

export function getAiExpertSettings(): AiExpertSettings {
  const now = Date.now();
  if (cachedSettings && cachedSettings.expiresAtMs > now) {
    return cachedSettings.value;
  }
  const db = getAiExpertDb();
  const row = db
    .prepare(`SELECT value_json FROM ai_settings WHERE key = 'core_config'`)
    .get() as { value_json?: string } | undefined;

  let parsed: Partial<AiExpertSettings> = {};
  if (row?.value_json) {
    try {
      parsed = JSON.parse(row.value_json);
    } catch {
      parsed = {};
    }
  }
  const clean = sanitizeSettingsObject(parsed);
  cachedSettings = { value: clean, expiresAtMs: now + 5000 };
  return clean;
}

export function updateAiExpertSettings(
  patch: Partial<AiExpertSettings>,
  updatedBy: string
): AiExpertSettings {
  const current = getAiExpertSettings();
  const candidate = sanitizeSettingsObject({
    ...current,
    ...patch,
    primaryProvider: {
      ...current.primaryProvider,
      ...(patch.primaryProvider || {}),
    },
    fallbackProvider: {
      ...current.fallbackProvider,
      ...(patch.fallbackProvider || {}),
    },
    personality: {
      ...current.personality,
      ...(patch.personality || {}),
    },
  });

  // Strict Section 3 & 12 check: refuse public Internet / SSRF URLs for Primary OSS inference!
  const check = validatePrivateInferenceEndpoint(candidate.primaryProvider.endpointUrl);
  if (!check.valid) {
    throw new Error(check.reason || 'Invalid primary inference endpoint');
  }

  const db = getAiExpertDb();
  const nowIso = new Date().toISOString();
  db.prepare(
    `INSERT INTO ai_settings (key, value_json, updated_by, updated_at)
     VALUES ('core_config', ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value_json = excluded.value_json,
       updated_by = excluded.updated_by,
       updated_at = excluded.updated_at`
  ).run(JSON.stringify(candidate), updatedBy, nowIso);

  cachedSettings = { value: candidate, expiresAtMs: Date.now() + 5000 };
  return candidate;
}

export function invalidateAiSettingsCache(): void {
  cachedSettings = null;
}

export function pruneExpiredAiConversations(retentionDays?: number): number {
  const days = retentionDays ?? getAiExpertSettings().conversationRetentionDays;
  const cutoffIso = new Date(Date.now() - days * 86_400_000).toISOString();
  const db = getAiExpertDb();
  const res = db
    .prepare(`DELETE FROM ai_conversations WHERE last_message_at < ?`)
    .run(cutoffIso);
  return Number(res.changes || 0);
}
