/**
 * GoldPulse Live AI EXPERT — Typed Frontend & Capacitor API Client
 * -----------------------------------------------------------
 * Security & Architecture Rules:
 * - Communicates EXCLUSIVELY with GoldPulse Live backend `/api/ai/*` and `/api/admin/ai-expert/*`
 *   via `resolveApiUrl` (Web + Android + iOS Capacitor compatible).
 * - Browser and mobile clients NEVER communicate directly with external AI providers.
 */
import { resolveApiUrl } from './capacitorRuntimeBridge';
import { authService } from './authService';
import { remoteFeatureFlagsService } from './remoteFeatureFlagsService';

export type AiLanguageVariant = 'ar-EG' | 'ar' | 'en';
export type MarketFreshnessStatus = 'live' | 'cached_fresh' | 'stale' | 'unavailable';
export type SuggestionCategory =
  | 'popular'
  | 'today_market'
  | 'contextual'
  | 'beginner'
  | 'advanced';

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

export interface AiConversationSummary {
  id: string;
  userId: string;
  title: string;
  language: AiLanguageVariant;
  messageCount: number;
  lastMessageAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AiChatMessageItem {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  providerUsed?: string;
  modelUsed?: string;
  cachedHit?: boolean;
  latencyMs?: number;
  status?: 'completed' | 'cancelled' | 'failed' | 'streaming';
  sources?: CitationSourceItem[];
  userRating?: 1 | -1 | null;
  createdAt: string;
}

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

export interface AiPublicConfigPayload {
  enabled: boolean;
  operatingMode: 'hybrid';
  accessMode: 'authenticated_only';
  userPrice: 'free';
  sessionAuthenticated: boolean;
  assistantNameAr: string;
  assistantNameEn: string;
  supportEgyptianDialect: boolean;
  supportedLanguages: AiLanguageVariant[];
  quotas: {
    dailyMessagesPerUser: number;
    maxConcurrentRequestsPerUser: number;
    maxOutputTokens: number;
    maxPromptChars: number;
  };
}

export interface AiUserUsageSummary {
  success: boolean;
  dateUtc: string;
  usedMessages: number;
  remainingMessages: number;
  dailyLimit: number;
  activeConcurrent: number;
  maxConcurrent: number;
  inputTokensToday: number;
  outputTokensToday: number;
  cachedResponsesToday: number;
  resetAtUtc: string;
}

export const AI_EXPERT_OPEN_EVENT = 'gp-open-ai-expert';

export function openGoldPriceAiPanel(prefillPrompt?: string): void {
  if (!remoteFeatureFlagsService.isAiAssistantEnabled() || typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(AI_EXPERT_OPEN_EVENT, {
      detail: { prefillPrompt: prefillPrompt || '' },
    })
  );
}

function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(extra || {}),
  };
  const token = authService.getAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(resolveApiUrl(path), {
    ...init,
    credentials: 'include',
    headers: buildAuthHeaders(init?.headers as Record<string, string> | undefined),
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err: any = new Error(data?.error || `HTTP ${resp.status}`);
    err.status = resp.status;
    err.code = data?.code;
    err.payload = data;
    throw err;
  }
  return data as T;
}

export const aiExpertClient = {
  async getPublicConfig(): Promise<AiPublicConfigPayload | null> {
    try {
      const data = await apiJson<{ aiExpert?: AiPublicConfigPayload }>('/api/ai/config');
      return data?.aiExpert || null;
    } catch {
      return null;
    }
  },

  async getSuggestions(route: string, lang: AiLanguageVariant) {
    return apiJson<{
      success: boolean;
      categories: Record<SuggestionCategory, SuggestedQuestionItem[]>;
      flatTop: SuggestedQuestionItem[];
    }>(`/api/ai/suggestions?route=${encodeURIComponent(route)}&lang=${encodeURIComponent(lang)}`);
  },

  async getUsage(): Promise<AiUserUsageSummary> {
    return apiJson<AiUserUsageSummary>('/api/ai/usage');
  },

  async listConversations(): Promise<AiConversationSummary[]> {
    const data = await apiJson<{ success: boolean; conversations: AiConversationSummary[] }>(
      '/api/ai/conversations'
    );
    return data.conversations || [];
  },

  async createConversation(title?: string, language: AiLanguageVariant = 'ar') {
    const data = await apiJson<{ success: boolean; conversation: AiConversationSummary }>(
      '/api/ai/conversations',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, language }),
      }
    );
    return data.conversation;
  },

  async getConversation(id: string) {
    return apiJson<{
      success: boolean;
      conversation: AiConversationSummary;
      messages: AiChatMessageItem[];
    }>(`/api/ai/conversations/${encodeURIComponent(id)}`);
  },

  async deleteConversation(id: string) {
    return apiJson<{ success: boolean; deletedId: string }>(
      `/api/ai/conversations/${encodeURIComponent(id)}`,
      { method: 'DELETE' }
    );
  },

  async submitFeedback(params: {
    messageId: string;
    rating: 1 | -1;
    reason?: string;
    comment?: string;
  }) {
    return apiJson<{ success: boolean; messageId: string; rating: 1 | -1 }>('/api/ai/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
  },

  /**
   * Streams an authenticated AI chat response over SSE (`POST /api/ai/chat`) with
   * full `AbortController` cancellation support.
   */
  streamChat(params: {
    prompt: string;
    conversationId?: string | null;
    routeContext?: string;
    signal: AbortSignal;
    onMeta?: (meta: {
      conversationId: string;
      userMessageId: string;
      assistantMessageId: string;
      sources: CitationSourceItem[];
    }) => void;
    onDelta: (delta: string) => void;
    onDone?: (done: {
      conversationId: string;
      messageId: string;
      providerUsed: string;
      modelUsed?: string;
      cachedHit: boolean;
      sources: CitationSourceItem[];
      remainingMessages: number;
    }) => void;
  }): Promise<void> {
    return (async () => {
      const resp = await fetch(resolveApiUrl('/api/ai/chat'), {
        method: 'POST',
        credentials: 'include',
        signal: params.signal,
        headers: buildAuthHeaders({
          'Content-Type': 'application/json',
          Accept: 'text/event-stream, application/json',
        }),
        body: JSON.stringify({
          prompt: params.prompt,
          conversationId: params.conversationId || undefined,
          routeContext: params.routeContext || window.location.pathname,
          stream: true,
        }),
      });

      if (!resp.ok || !resp.body) {
        const errBody = await resp.json().catch(() => ({}));
        const err: any = new Error(errBody?.error || `HTTP ${resp.status}`);
        err.status = resp.status;
        err.code = errBody?.code;
        throw err;
      }

      const reader = resp.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let currentEvent = 'message';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line) {
            currentEvent = 'message';
            continue;
          }
          if (line.startsWith('event:')) {
            currentEvent = line.slice(6).trim();
            continue;
          }
          if (line.startsWith('data:')) {
            const rawJson = line.slice(5).trim();
            if (!rawJson) continue;
            try {
              const payload = JSON.parse(rawJson);
              if (currentEvent === 'meta') {
                params.onMeta?.(payload);
              } else if (currentEvent === 'delta') {
                if (typeof payload?.delta === 'string') {
                  params.onDelta(payload.delta);
                }
              } else if (currentEvent === 'done') {
                params.onDone?.(payload);
              } else if (currentEvent === 'error') {
                throw new Error(payload?.error || 'Stream error');
              }
            } catch (parseErr: any) {
              if (currentEvent === 'error') throw parseErr;
            }
          }
        }
      }
    })();
  },

  // Admin Control Center API
  admin: {
    getOverview() {
      return apiJson<any>('/api/admin/ai-expert/overview');
    },
    saveSettings(payload: Record<string, unknown>) {
      return apiJson<any>('/api/admin/ai-expert/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    testProviders() {
      return apiJson<any>('/api/admin/ai-expert/test-providers', { method: 'POST' });
    },
    listKnowledge() {
      return apiJson<{ success: boolean; items: any[] }>('/api/admin/ai-expert/knowledge');
    },
    createKnowledge(payload: Record<string, unknown>) {
      return apiJson<{ success: boolean; id: string }>('/api/admin/ai-expert/knowledge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    updateKnowledge(id: string, payload: Record<string, unknown>) {
      return apiJson<{ success: boolean }>(`/api/admin/ai-expert/knowledge/${encodeURIComponent(id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    deleteKnowledge(id: string) {
      return apiJson<{ success: boolean }>(`/api/admin/ai-expert/knowledge/${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
    },
    listSuggestions() {
      return apiJson<{ success: boolean; curated: any[]; aggregates: any[] }>(
        '/api/admin/ai-expert/suggestions'
      );
    },
    createSuggestion(payload: Record<string, unknown>) {
      return apiJson<{ success: boolean; id: string }>('/api/admin/ai-expert/suggestions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    },
    updateSuggestion(id: string, payload: Record<string, unknown>) {
      return apiJson<{ success: boolean }>(
        `/api/admin/ai-expert/suggestions/${encodeURIComponent(id)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      );
    },
    deleteSuggestion(id: string) {
      return apiJson<{ success: boolean }>(
        `/api/admin/ai-expert/suggestions/${encodeURIComponent(id)}`,
        { method: 'DELETE' }
      );
    },
    curateAggregate(normalizedKey: string, curatedStatus: 'auto' | 'approved' | 'hidden') {
      return apiJson<{ success: boolean }>('/api/admin/ai-expert/aggregates', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ normalizedKey, curatedStatus }),
      });
    },
  },
};
