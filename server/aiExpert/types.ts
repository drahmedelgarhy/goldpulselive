/**
 * GoldPulse Live AI EXPERT — Strict Domain, Provider, Tool, Quota & API Types
 */

export type AiLanguageVariant = 'ar-EG' | 'ar' | 'en';
export type AiProviderRole = 'primary' | 'fallback' | 'hybrid_deterministic';
export type AiProviderKind = 'ollama' | 'openai_compatible_oss' | 'gemini_external' | 'openai_external' | 'deterministic_grounded';
export type MarketFreshnessStatus = 'live' | 'cached_fresh' | 'stale' | 'unavailable';

export interface MarketToolEnvelope<T = Record<string, unknown>> {
  toolName:
    | 'getCurrentGoldPrices'
    | 'getCurrentSilverPrices'
    | 'getForexPrices'
    | 'getHistoricalMarketData'
    | 'getMarketIndicators'
    | 'getNewsAndEconomicEvents'
    | 'getQuantV2Analysis';
  instrument: string;
  price: number | null;
  currency: string;
  source: string;
  timestamp: string;
  freshnessStatus: MarketFreshnessStatus;
  ageSeconds: number | null;
  readOnly: true;
  summaryAr: string;
  summaryEn: string;
  data: T;
}

export interface CitationSourceItem {
  id: string;
  label: string;
  instrument?: string;
  price?: number | null;
  currency?: string;
  source: string;
  timestamp: string;
  freshnessStatus: MarketFreshnessStatus;
  url?: string;
}

export interface AiExpertSettings {
  enabled: boolean;
  operatingMode: 'hybrid';
  accessMode: 'authenticated_only';
  userPrice: 'free';
  // User Quota & Guardrails (Configurable by Admin — Section 8 defaults)
  dailyMessagesPerUser: number; // default 20
  maxConcurrentRequestsPerUser: number; // default 5
  maxOutputTokens: number; // default 2000
  maxPromptChars: number; // default 2000
  maxContextMessages: number; // default 10
  conversationRetentionDays: number; // default 90
  // Caching Windows
  exactMarketCacheTtlSec: number; // default 45s (never served after freshness expires)
  evergreenSemanticCacheTtlSec: number; // default 3600s (strictly context-independent educational queries)
  // Primary Open-Source Inference Config (No secrets stored here!)
  primaryProvider: {
    enabled: boolean;
    kind: 'ollama' | 'openai_compatible_oss';
    endpointUrl: string; // private/loopback only by default e.g. http://127.0.0.1:11434
    modelId: string; // e.g. qwen2.5:7b-instruct
    timeoutMs: number;
    maxRetries: number;
    estimatedCostPer1kTokensUsd: number; // Non-zero infra compute cost accounting!
    egyptianArabicApproved: boolean;
  };
  // External Fallback Config (No secrets stored in DB — write-only secret store / env!)
  fallbackProvider: {
    enabled: boolean;
    kind: 'gemini_external' | 'openai_external';
    endpointUrl: string;
    modelId: string; // e.g. gemini-2.5-flash or gpt-4o-mini
    timeoutMs: number;
    maxRetries: number;
    allowComplexRoutingRule: boolean;
    inputCostPer1kTokensUsd: number;
    outputCostPer1kTokensUsd: number;
    dailyBudgetLimitUsd: number; // Hard daily cap
    monthlyBudgetLimitUsd: number; // Hard monthly cap
  };
  // Personality & System Prompt Controls
  personality: {
    assistantNameAr: string;
    assistantNameEn: string;
    systemPromptAddonAr: string;
    systemPromptAddonEn: string;
    supportEgyptianDialect: boolean;
    enforceRiskDisclosure: boolean;
  };
}

export interface AiConversationRecord {
  id: string;
  userId: string;
  title: string;
  language: AiLanguageVariant;
  messageCount: number;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiMessageRecord {
  id: string;
  conversationId: string;
  userId: string;
  role: 'user' | 'assistant';
  content: string;
  providerUsed: string;
  modelUsed: string;
  routeReason: string;
  cachedHit: boolean;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  status: 'completed' | 'cancelled' | 'failed';
  sources: CitationSourceItem[];
  userRating?: 1 | -1 | null;
  createdAt: string;
}

export type SuggestionCategory =
  | 'popular'
  | 'today_market'
  | 'contextual'
  | 'beginner'
  | 'advanced';

export interface SuggestedQuestionItem {
  id: string;
  questionAr: string;
  questionEg: string;
  questionEn: string;
  category: SuggestionCategory;
  intentGroup: string;
  contextRoute?: string | null;
  isPinned?: boolean;
  uniqueUsersCount?: number;
  score?: number;
}
