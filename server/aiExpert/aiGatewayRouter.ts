/**
 * GoldPulse Live AI EXPERT — Authenticated User AI Gateway Router (Sections 2, 8, 9, 10, 12)
 * -------------------------------------------------------------------------------------
 * Endpoints:
 *  - GET    /api/ai/config               (Public-safe config + preserves ChartAnalyst fields!)
 *  - GET    /api/ai/suggestions          (Authenticated — ranked Suggested Questions)
 *  - GET    /api/ai/conversations        (Authenticated — caller's own conversations)
 *  - POST   /api/ai/conversations        (Authenticated — create conversation)
 *  - GET    /api/ai/conversations/:id    (Authenticated — strict user ownership check)
 *  - DELETE /api/ai/conversations/:id    (Authenticated — strict ownership + cascade purge)
 *  - POST   /api/ai/chat                 (Authenticated — JSON + SSE streaming + disconnect abort)
 *  - POST   /api/ai/feedback             (Authenticated — thumbs up/down quality rating)
 *  - GET    /api/ai/usage                (Authenticated — caller's daily quota & usage)
 */
import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { getAiExpertDb } from './db';
import { getAiExpertSettings } from './settingsService';
import type { AiMarketToolsInstance } from './marketTools';
import {
  detectLanguageVariant,
  getRankedSuggestedQuestions,
  inspectPromptSecurity,
  logAiSecurityEvent,
  lookupSafeResponseCache,
  normalizeArabicAndLatinText,
  recordPrivacySafeQuestionAggregate,
  storeSafeResponseCache,
} from './cacheAndSuggestions';
import { executeHybridProviderRoute } from './providerRouter';
import { redactSecretsFromText } from './secretVault';
import { getAiAssistantFlagState } from '../masterAdmin/cmsAndConfigStore';
import type {
  AiConversationRecord,
  AiLanguageVariant,
  AiMessageRecord,
  CitationSourceItem,
} from './types';

export interface AiGatewayRouterDeps {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  marketTools: AiMarketToolsInstance;
  getLegacyChartConfig?: () => Record<string, unknown>;
}

const activeConcurrentByUser = new Map<string, number>();
const burstWindowByUser = new Map<string, { count: number; resetAtMs: number }>();

function checkUserBurstRateLimit(userId: string, maxPerMin = 15): boolean {
  const now = Date.now();
  const cur = burstWindowByUser.get(userId);
  if (!cur || cur.resetAtMs <= now) {
    burstWindowByUser.set(userId, { count: 1, resetAtMs: now + 60_000 });
    return true;
  }
  if (cur.count >= maxPerMin) {
    return false;
  }
  cur.count += 1;
  return true;
}

function getNextUtcMidnightIso(): string {
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return d.toISOString();
}

export function createAiGatewayRouter(deps: AiGatewayRouterDeps) {
  const router = Router();
  const { requireAuth, marketTools } = deps;

  const requireAiAssistantEnabled = (_req: Request, res: Response, next: NextFunction) => {
    if (!getAiAssistantFlagState().aiAssistantEnabled) {
      return res.status(503).json({
        success: false,
        code: 'AI_ASSISTANT_DISABLED',
        error: 'المساعد الذكي غير متاح حالياً.',
      });
    }
    return next();
  };

  /**
   * 1. GET /api/ai/config
   * Backward-compatible with `chartAnalystService.ts` while exposing safe public AI Expert config.
   */
  router.get('/api/ai/config', (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    const settings = getAiExpertSettings();
    const legacySafe = deps.getLegacyChartConfig ? deps.getLegacyChartConfig() : {};
    const flagState = getAiAssistantFlagState();
    const assistantEnabled = flagState.aiAssistantEnabled;

    return res.json({
      ...legacySafe,
      // Preserved ChartAnalyst contract (DO NOT REMOVE):
      activeProvider: 'native',
      model: 'goldprice-native-quant-v2',
      nativeEngineActive: true,
      requiresExternalApiKey: false,
      hasEnvKey: false,
      apiKeyMasked: 'غير مطلوب — محرك كمي محلي مجاني ($0.00)',
      aiAssistantEnabled: assistantEnabled,
      // New GoldPulse Live AI Expert v1.0 Public Contract (Zero secrets / Zero private URLs):
      aiExpert: {
        version: '1.0',
        enabled: assistantEnabled,
        operatingMode: settings.operatingMode,
        accessMode: settings.accessMode,
        userPrice: settings.userPrice,
        sessionAuthenticated: Boolean(req.user?.userId),
        assistantNameAr: settings.personality.assistantNameAr,
        assistantNameEn: settings.personality.assistantNameEn,
        supportEgyptianDialect: settings.personality.supportEgyptianDialect,
        supportedLanguages: ['ar-EG', 'ar', 'en'],
        quotas: {
          dailyMessagesPerUser: settings.dailyMessagesPerUser,
          maxConcurrentRequestsPerUser: settings.maxConcurrentRequestsPerUser,
          maxOutputTokens: settings.maxOutputTokens,
          maxPromptChars: settings.maxPromptChars,
        },
      },
    });
  });

  /**
   * 2. GET /api/ai/suggestions (Authenticated Only)
   */
  router.get('/api/ai/suggestions', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const route = typeof req.query.route === 'string' ? req.query.route : '/';
    const langRaw = typeof req.query.lang === 'string' ? req.query.lang : 'ar';
    const lang: AiLanguageVariant =
      langRaw === 'en' ? 'en' : langRaw === 'ar-EG' ? 'ar-EG' : 'ar';

    const ranked = getRankedSuggestedQuestions({ route, lang });
    return res.json({
      success: true,
      lang,
      route,
      categories: ranked.categories,
      flatTop: ranked.flatTop,
    });
  });

  /**
   * 3. GET /api/ai/usage (Authenticated Only)
   */
  router.get('/api/ai/usage', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const settings = getAiExpertSettings();
    const todayUtc = new Date().toISOString().slice(0, 10);
    const db = getAiExpertDb();

    const row = db
      .prepare(
        `SELECT messages_count, input_tokens, output_tokens, cached_responses, blocked_count
         FROM ai_usage_daily
         WHERE user_id = ? AND date_utc = ?`
      )
      .get(userId, todayUtc) as
      | {
          messages_count: number;
          input_tokens: number;
          output_tokens: number;
          cached_responses: number;
          blocked_count: number;
        }
      | undefined;

    const used = row?.messages_count || 0;
    const limit = settings.dailyMessagesPerUser;
    return res.json({
      success: true,
      dateUtc: todayUtc,
      usedMessages: used,
      remainingMessages: Math.max(0, limit - used),
      dailyLimit: limit,
      activeConcurrent: activeConcurrentByUser.get(userId) || 0,
      maxConcurrent: settings.maxConcurrentRequestsPerUser,
      inputTokensToday: row?.input_tokens || 0,
      outputTokensToday: row?.output_tokens || 0,
      cachedResponsesToday: row?.cached_responses || 0,
      resetAtUtc: getNextUtcMidnightIso(),
    });
  });

  /**
   * 4. GET /api/ai/conversations (Authenticated Only — strictly scoped to caller)
   */
  router.get('/api/ai/conversations', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const db = getAiExpertDb();
    const rows = db
      .prepare(
        `SELECT id, user_id, title, language, message_count, last_message_at, created_at, updated_at
         FROM ai_conversations
         WHERE user_id = ? AND deleted_at IS NULL
         ORDER BY last_message_at DESC
         LIMIT 50`
      )
      .all(userId) as Array<{
      id: string;
      user_id: string;
      title: string;
      language: AiLanguageVariant;
      message_count: number;
      last_message_at: string;
      created_at: string;
      updated_at: string;
    }>;

    const conversations: AiConversationRecord[] = rows.map((r) => ({
      id: r.id,
      userId: r.user_id,
      title: r.title,
      language: r.language,
      messageCount: r.message_count,
      lastMessageAt: r.last_message_at,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    }));

    return res.json({ success: true, conversations });
  });

  /**
   * 5. POST /api/ai/conversations (Authenticated Only)
   */
  router.post('/api/ai/conversations', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const rawTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const lang: AiLanguageVariant =
      req.body?.language === 'en' ? 'en' : req.body?.language === 'ar-EG' ? 'ar-EG' : 'ar';

    const title = (rawTitle || (lang === 'en' ? 'New Market Analysis' : 'محادثة تحليلية جديدة')).slice(
      0,
      100
    );
    const id = `conv_${crypto.randomBytes(9).toString('hex')}`;
    const now = new Date().toISOString();

    const db = getAiExpertDb();
    db.prepare(
      `INSERT INTO ai_conversations
        (id, user_id, title, language, message_count, last_message_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
    ).run(id, userId, title, lang, now, now, now);

    return res.status(201).json({
      success: true,
      conversation: {
        id,
        userId,
        title,
        language: lang,
        messageCount: 0,
        lastMessageAt: now,
        createdAt: now,
        updatedAt: now,
      },
    });
  });

  /**
   * 6. GET /api/ai/conversations/:id (Strict Ownership Check — Zero IDOR!)
   */
  router.get('/api/ai/conversations/:id', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const convId = String(req.params.id || '').trim();
    const db = getAiExpertDb();

    const conv = db
      .prepare(
        `SELECT id, user_id, title, language, message_count, last_message_at, created_at, updated_at, deleted_at
         FROM ai_conversations
         WHERE id = ?`
      )
      .get(convId) as
      | {
          id: string;
          user_id: string;
          title: string;
          language: AiLanguageVariant;
          message_count: number;
          last_message_at: string;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        }
      | undefined;

    if (!conv || conv.deleted_at) {
      return res.status(404).json({ success: false, error: 'المحادثة غير موجودة.' });
    }
    if (conv.user_id !== userId) {
      logAiSecurityEvent({
        eventType: 'cross_user_conversation_read_blocked',
        severity: 'high',
        userId,
        ip: req.ip,
        detail: `User ${userId} attempted to read conversation ${convId} owned by another user`,
      });
      return res.status(403).json({
        success: false,
        error: 'غير مصرح لك بالوصول إلى هذه المحادثة الخاصة.',
      });
    }

    const msgRows = db
      .prepare(
        `SELECT m.id, m.conversation_id, m.user_id, m.role, m.content, m.provider_used, m.model_used,
                m.route_reason, m.cached_hit, m.input_tokens, m.output_tokens, m.estimated_cost_usd,
                m.latency_ms, m.status, m.sources_json, m.created_at,
                f.rating AS user_rating
         FROM ai_messages m
         LEFT JOIN ai_message_feedback f ON f.message_id = m.id AND f.user_id = ?
         WHERE m.conversation_id = ? AND m.user_id = ?
         ORDER BY m.created_at ASC`
      )
      .all(userId, convId, userId) as Array<any>;

    const messages: AiMessageRecord[] = msgRows.map((m) => {
      let sources: CitationSourceItem[] = [];
      try {
        sources = JSON.parse(m.sources_json || '[]');
      } catch {
        sources = [];
      }
      return {
        id: m.id,
        conversationId: m.conversation_id,
        userId: m.user_id,
        role: m.role,
        content: m.content,
        providerUsed: m.provider_used,
        modelUsed: m.model_used,
        routeReason: m.route_reason,
        cachedHit: Boolean(m.cached_hit),
        inputTokens: m.input_tokens,
        outputTokens: m.output_tokens,
        estimatedCostUsd: m.estimated_cost_usd,
        latencyMs: m.latency_ms,
        status: m.status,
        sources,
        userRating: m.user_rating === 1 || m.user_rating === -1 ? m.user_rating : null,
        createdAt: m.created_at,
      };
    });

    return res.json({
      success: true,
      conversation: {
        id: conv.id,
        userId: conv.user_id,
        title: conv.title,
        language: conv.language,
        messageCount: conv.message_count,
        lastMessageAt: conv.last_message_at,
        createdAt: conv.created_at,
        updatedAt: conv.updated_at,
      },
      messages,
    });
  });

  /**
   * 7. DELETE /api/ai/conversations/:id (Strict Ownership + Hard Cascade Delete)
   */
  router.delete('/api/ai/conversations/:id', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const convId = String(req.params.id || '').trim();
    const db = getAiExpertDb();

    const conv = db
      .prepare(`SELECT id, user_id FROM ai_conversations WHERE id = ?`)
      .get(convId) as { id: string; user_id: string } | undefined;

    if (!conv) {
      return res.status(404).json({ success: false, error: 'المحادثة غير موجودة.' });
    }
    if (conv.user_id !== userId) {
      logAiSecurityEvent({
        eventType: 'cross_user_conversation_delete_blocked',
        severity: 'high',
        userId,
        ip: req.ip,
        detail: `User ${userId} attempted to delete conversation ${convId} owned by another user`,
      });
      return res.status(403).json({
        success: false,
        error: 'غير مصرح لك بحذف هذه المحادثة.',
      });
    }

    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(`DELETE FROM ai_message_feedback WHERE conversation_id = ? AND user_id = ?`).run(
        convId,
        userId
      );
      db.prepare(`DELETE FROM ai_messages WHERE conversation_id = ? AND user_id = ?`).run(
        convId,
        userId
      );
      db.prepare(`DELETE FROM ai_conversations WHERE id = ? AND user_id = ?`).run(convId, userId);
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw err;
    }

    return res.json({ success: true, deletedId: convId });
  });

  /**
   * 8. POST /api/ai/feedback (Authenticated Only — Thumbs Up / Down Rating)
   */
  router.post('/api/ai/feedback', requireAiAssistantEnabled, requireAuth, (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const messageId = String(req.body?.messageId || '').trim();
    const rating = Number(req.body?.rating);
    const reason = String(req.body?.reason || '').trim().slice(0, 120);
    const comment = String(req.body?.comment || '').trim().slice(0, 500);

    if (!messageId || (rating !== 1 && rating !== -1)) {
      return res.status(400).json({
        success: false,
        error: 'يرجى تحديد معرف الرسالة والتقييم (+1 أو -1).',
      });
    }

    const db = getAiExpertDb();
    const msg = db
      .prepare(
        `SELECT id, conversation_id, user_id, role FROM ai_messages WHERE id = ?`
      )
      .get(messageId) as
      | { id: string; conversation_id: string; user_id: string; role: string }
      | undefined;

    if (!msg) {
      return res.status(404).json({ success: false, error: 'الرسالة غير موجودة.' });
    }
    if (msg.user_id !== userId) {
      logAiSecurityEvent({
        eventType: 'cross_user_feedback_blocked',
        severity: 'medium',
        userId,
        ip: req.ip,
        detail: `Cross-user feedback blocked on message ${messageId}`,
      });
      return res.status(403).json({ success: false, error: 'غير مصرح بتقييم هذه الرسالة.' });
    }

    const prevFeedback = db
      .prepare(`SELECT rating FROM ai_message_feedback WHERE message_id = ? AND user_id = ?`)
      .get(messageId, userId) as { rating: number } | undefined;

    const now = new Date().toISOString();
    db.prepare(
      `INSERT INTO ai_message_feedback (id, message_id, conversation_id, user_id, rating, reason, comment, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(message_id, user_id) DO UPDATE SET
         rating = excluded.rating,
         reason = excluded.reason,
         comment = excluded.comment,
         updated_at = excluded.updated_at`
    ).run(
      `fb_${crypto.randomBytes(7).toString('hex')}`,
      messageId,
      msg.conversation_id,
      userId,
      rating,
      reason,
      comment,
      now,
      now
    );

    // Propagate positive/negative quality signal to matching normalized question aggregate if single-turn
    const priorUserMsg = db
      .prepare(
        `SELECT content FROM ai_messages
         WHERE conversation_id = ? AND role = 'user' AND created_at <= (SELECT created_at FROM ai_messages WHERE id = ?)
         ORDER BY created_at DESC LIMIT 1`
      )
      .get(msg.conversation_id, messageId) as { content?: string } | undefined;

    if (priorUserMsg?.content) {
      const norm = normalizeArabicAndLatinText(priorUserMsg.content);
      const hashTail = crypto.createHash('sha256').update(norm).digest('hex').slice(0, 10);
      if (!prevFeedback) {
        if (rating === 1) {
          db.prepare(
            `UPDATE ai_question_aggregates SET positive_feedback_count = positive_feedback_count + 1 WHERE normalized_key LIKE ?`
          ).run(`%${hashTail}`);
        } else {
          db.prepare(
            `UPDATE ai_question_aggregates SET negative_feedback_count = negative_feedback_count + 1 WHERE normalized_key LIKE ?`
          ).run(`%${hashTail}`);
        }
      }
    }

    return res.json({ success: true, messageId, rating });
  });

  /**
   * 9. POST /api/ai/chat (Authenticated Only — Full Hybrid Gateway + SSE Stream + Cancel)
   */
  router.post('/api/ai/chat', requireAiAssistantEnabled, requireAuth, async (req: Request, res: Response) => {
    const userId = req.user!.userId;
    const settings = getAiExpertSettings();

    if (!getAiAssistantFlagState().aiAssistantEnabled) {
      return res.status(503).json({
        success: false,
        code: 'AI_ASSISTANT_DISABLED',
        error: 'خبير نبض الذهب الذكي متوقف مؤقتاً للصيانة من قِبل الإدارة.',
      });
    }

    const rawPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
    const wantsStream = Boolean(req.body?.stream);
    const routeContext = typeof req.body?.routeContext === 'string' ? req.body.routeContext : '/';
    const requestedConvId =
      typeof req.body?.conversationId === 'string' ? req.body.conversationId.trim() : '';

    if (!rawPrompt) {
      return res.status(400).json({
        success: false,
        code: 'EMPTY_PROMPT',
        error: 'يرجى كتابة سؤالك أولاً.',
      });
    }

    if (rawPrompt.length > settings.maxPromptChars) {
      return res.status(400).json({
        success: false,
        code: 'PROMPT_TOO_LONG',
        error: `تجاوز السؤال الحد المسموح به (${settings.maxPromptChars} حرف).`,
      });
    }

    if (!checkUserBurstRateLimit(userId, 15)) {
      logAiSecurityEvent({
        eventType: 'burst_rate_limit_exceeded',
        severity: 'medium',
        userId,
        ip: req.ip,
        detail: 'Exceeded 15 AI chat requests per 60s burst window',
      });
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز معدل الطلبات المسموح به في الدقيقة. يرجى الانتظار لحظات.',
      });
    }

    const currentConcurrent = activeConcurrentByUser.get(userId) || 0;
    if (currentConcurrent >= settings.maxConcurrentRequestsPerUser) {
      logAiSecurityEvent({
        eventType: 'concurrent_limit_exceeded',
        severity: 'low',
        userId,
        ip: req.ip,
        detail: `Concurrent requests=${currentConcurrent} limit=${settings.maxConcurrentRequestsPerUser}`,
      });
      return res.status(429).json({
        success: false,
        code: 'CONCURRENCY_LIMIT',
        error: `لديك ${currentConcurrent} طلبات قيد المعالجة حالياً (الحد الأقصى ${settings.maxConcurrentRequestsPerUser}).`,
      });
    }

    const db = getAiExpertDb();
    const todayUtc = new Date().toISOString().slice(0, 10);

    // Validate existing conversation ownership BEFORE reserving daily quota
    let conversationId = requestedConvId;
    let priorHistory: Array<{ role: 'user' | 'assistant'; content: string }> = [];
    const detectedLang = detectLanguageVariant(rawPrompt);

    if (conversationId) {
      const existingConv = db
        .prepare(`SELECT id, user_id, deleted_at FROM ai_conversations WHERE id = ?`)
        .get(conversationId) as
        | { id: string; user_id: string; deleted_at: string | null }
        | undefined;

      if (!existingConv || existingConv.deleted_at) {
        return res.status(404).json({ success: false, error: 'المحادثة المطلوبة غير موجودة.' });
      }
      if (existingConv.user_id !== userId) {
        logAiSecurityEvent({
          eventType: 'cross_user_chat_append_blocked',
          severity: 'high',
          userId,
          ip: req.ip,
          detail: `User ${userId} attempted to post into conversation ${conversationId}`,
        });
        return res.status(403).json({
          success: false,
          error: 'غير مصرح لك بالإرسال داخل هذه المحادثة.',
        });
      }

      priorHistory = (
        db
          .prepare(
            `SELECT role, content
             FROM ai_messages
             WHERE conversation_id = ? AND user_id = ? AND status = 'completed'
             ORDER BY created_at DESC
             LIMIT ?`
          )
          .all(conversationId, userId, settings.maxContextMessages) as Array<{
          role: 'user' | 'assistant';
          content: string;
        }>
      ).reverse();
    }

    // Atomic Daily Quota Check & Increment
    let usedTodayAfterIncrement = 0;
    db.exec('BEGIN IMMEDIATE');
    try {
      const usageRow = db
        .prepare(`SELECT messages_count FROM ai_usage_daily WHERE user_id = ? AND date_utc = ?`)
        .get(userId, todayUtc) as { messages_count: number } | undefined;

      const currentCount = usageRow?.messages_count || 0;
      if (currentCount >= settings.dailyMessagesPerUser) {
        db.prepare(
          `INSERT INTO ai_usage_daily (user_id, date_utc, messages_count, blocked_count, updated_at)
           VALUES (?, ?, 0, 1, ?)
           ON CONFLICT(user_id, date_utc) DO UPDATE SET
             blocked_count = blocked_count + 1,
             updated_at = excluded.updated_at`
        ).run(userId, todayUtc, new Date().toISOString());
        db.exec('COMMIT');

        return res.status(429).json({
          success: false,
          code: 'DAILY_QUOTA_EXCEEDED',
          quotaExhausted: true,
          usedMessages: currentCount,
          dailyLimit: settings.dailyMessagesPerUser,
          resetAtUtc: getNextUtcMidnightIso(),
          error:
            detectedLang === 'en'
              ? `You have reached your free daily limit (${settings.dailyMessagesPerUser} messages/day). Quota resets at 00:00 UTC.`
              : `لقد استنفدت حصتك المجانية اليومية (${settings.dailyMessagesPerUser} رسالة يومياً). تتجدد الحصة تلقائياً الساعة 00:00 بتوقيت UTC.`,
        });
      }

      usedTodayAfterIncrement = currentCount + 1;
      db.prepare(
        `INSERT INTO ai_usage_daily (user_id, date_utc, messages_count, updated_at)
         VALUES (?, ?, 1, ?)
         ON CONFLICT(user_id, date_utc) DO UPDATE SET
           messages_count = messages_count + 1,
           updated_at = excluded.updated_at`
      ).run(userId, todayUtc, new Date().toISOString());
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        /* ignore */
      }
      throw err;
    }

    activeConcurrentByUser.set(userId, (activeConcurrentByUser.get(userId) || 0) + 1);
    const abortController = new AbortController();

    // Cancel upstream AI request cleanly if client closes SSE response socket prematurely
    const onResponseClose = () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    };
    res.on('close', onResponseClose);

    const writeSseEvent = (event: string, data: unknown) => {
      if (!wantsStream || res.writableEnded || abortController.signal.aborted) return;
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    };

    try {
      const nowIso = new Date().toISOString();
      if (!conversationId) {
        conversationId = `conv_${crypto.randomBytes(9).toString('hex')}`;
        const autoTitle = rawPrompt.replace(/\s+/g, ' ').slice(0, 72);
        db.prepare(
          `INSERT INTO ai_conversations
            (id, user_id, title, language, message_count, last_message_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
        ).run(conversationId, userId, autoTitle, detectedLang, nowIso, nowIso, nowIso);
      }

      const userMsgId = `msg_u_${crypto.randomBytes(8).toString('hex')}`;
      const assistantMsgId = `msg_a_${crypto.randomBytes(8).toString('hex')}`;

      db.prepare(
        `INSERT INTO ai_messages
          (id, conversation_id, user_id, role, content, provider_used, model_used, status, created_at)
         VALUES (?, ?, ?, 'user', ?, 'client', 'user_input', 'completed', ?)`
      ).run(userMsgId, conversationId, userId, rawPrompt, nowIso);

      if (wantsStream) {
        res.status(200);
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache, no-transform');
        res.setHeader('Connection', 'keep-alive');
        res.setHeader('X-Accel-Buffering', 'no');
        res.flushHeaders?.();
      }

      // Prompt Injection / Abuse Firewall Check
      const secCheck = inspectPromptSecurity({ prompt: rawPrompt, userId, ip: req.ip });
      if (secCheck.blocked) {
        const refusalText =
          detectedLang === 'en' ? secCheck.safeRefusalEn! : secCheck.safeRefusalAr!;
        const replyTime = new Date().toISOString();

        db.prepare(
          `INSERT INTO ai_messages
            (id, conversation_id, user_id, role, content, provider_used, model_used, route_reason, status, sources_json, created_at)
           VALUES (?, ?, ?, 'assistant', ?, 'security-guard', 'prompt-firewall-v1', ?, 'completed', '[]', ?)`
        ).run(
          assistantMsgId,
          conversationId,
          userId,
          refusalText,
          `blocked:${secCheck.code}`,
          replyTime
        );

        db.prepare(
          `UPDATE ai_conversations
           SET message_count = message_count + 2, last_message_at = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        ).run(replyTime, replyTime, conversationId, userId);

        if (wantsStream) {
          writeSseEvent('meta', {
            conversationId,
            userMessageId: userMsgId,
            assistantMessageId: assistantMsgId,
            sources: [],
          });
          writeSseEvent('delta', { delta: refusalText });
          writeSseEvent('done', {
            conversationId,
            messageId: assistantMsgId,
            providerUsed: 'security-guard',
            cachedHit: false,
            sources: [],
            remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
          });
          return res.end();
        }

        return res.json({
          success: true,
          conversationId,
          message: {
            id: assistantMsgId,
            conversationId,
            role: 'assistant',
            content: refusalText,
            providerUsed: 'security-guard',
            modelUsed: 'prompt-firewall-v1',
            cachedHit: false,
            sources: [],
            createdAt: replyTime,
          },
          usage: {
            usedMessages: usedTodayAfterIncrement,
            remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
            dailyLimit: settings.dailyMessagesPerUser,
          },
        });
      }

      // Gather verified Read-Only Market Intelligence & Knowledge Sources
      const bundle = await marketTools.gatherGroundedContextForPrompt(
        rawPrompt,
        routeContext,
        priorHistory.length
      );

      // Record privacy-safe question aggregate ONLY for single-turn non-PII questions
      if (priorHistory.length === 0) {
        recordPrivacySafeQuestionAggregate({
          rawPrompt,
          userId,
          lang: detectedLang,
          bundle,
        });
      }

      writeSseEvent('meta', {
        conversationId,
        userMessageId: userMsgId,
        assistantMessageId: assistantMsgId,
        sources: bundle.citations,
      });

      // Check Two-Tier Safe Cache
      const cacheHit = lookupSafeResponseCache({
        prompt: rawPrompt,
        lang: detectedLang,
        conversationDepth: priorHistory.length,
        bundle,
        settings,
      });

      if (cacheHit) {
        const replyTime = new Date().toISOString();
        db.prepare(
          `INSERT INTO ai_messages
            (id, conversation_id, user_id, role, content, provider_used, model_used, route_reason, cached_hit, input_tokens, output_tokens, estimated_cost_usd, latency_ms, status, sources_json, created_at)
           VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, 1, 0, 0, 0, 1, 'completed', ?, ?)`
        ).run(
          assistantMsgId,
          conversationId,
          userId,
          cacheHit.content,
          cacheHit.providerUsed,
          cacheHit.modelUsed,
          `cache_hit:${cacheHit.tier}`,
          JSON.stringify(cacheHit.sources),
          replyTime
        );

        db.prepare(
          `UPDATE ai_conversations
           SET message_count = message_count + 2, last_message_at = ?, updated_at = ?
           WHERE id = ? AND user_id = ?`
        ).run(replyTime, replyTime, conversationId, userId);

        db.prepare(
          `UPDATE ai_usage_daily SET cached_responses = cached_responses + 1 WHERE user_id = ? AND date_utc = ?`
        ).run(userId, todayUtc);

        if (wantsStream) {
          writeSseEvent('delta', { delta: cacheHit.content });
          writeSseEvent('done', {
            conversationId,
            messageId: assistantMsgId,
            providerUsed: cacheHit.providerUsed,
            modelUsed: cacheHit.modelUsed,
            cachedHit: true,
            sources: cacheHit.sources,
            remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
          });
          return res.end();
        }

        return res.json({
          success: true,
          conversationId,
          message: {
            id: assistantMsgId,
            conversationId,
            role: 'assistant',
            content: cacheHit.content,
            providerUsed: cacheHit.providerUsed,
            modelUsed: cacheHit.modelUsed,
            cachedHit: true,
            sources: cacheHit.sources,
            createdAt: replyTime,
          },
          usage: {
            usedMessages: usedTodayAfterIncrement,
            remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
            dailyLimit: settings.dailyMessagesPerUser,
          },
        });
      }

      // Execute Hybrid Provider Router (Primary OSS -> Budget-Guarded External Fallback -> Grounded Synthesizer)
      const routeResult = await executeHybridProviderRoute({
        prompt: rawPrompt,
        lang: detectedLang,
        history: priorHistory,
        bundle,
        settings,
        signal: abortController.signal,
        onDelta: (delta) => {
          writeSseEvent('delta', { delta });
        },
      });

      const replyTime = new Date().toISOString();
      const msgStatus = routeResult.cancelled ? 'cancelled' : 'completed';
      const savedContent = routeResult.cancelled
        ? detectedLang === 'en'
          ? '[Generation stopped by user]'
          : '[تم إيقاف التوليد بناءً على طلب المستخدم]'
        : routeResult.content;

      db.prepare(
        `INSERT INTO ai_messages
          (id, conversation_id, user_id, role, content, provider_used, model_used, route_reason, cached_hit, input_tokens, output_tokens, estimated_cost_usd, latency_ms, status, sources_json, market_snapshot_json, created_at)
         VALUES (?, ?, ?, 'assistant', ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        assistantMsgId,
        conversationId,
        userId,
        savedContent,
        routeResult.providerUsed,
        routeResult.modelUsed,
        routeResult.routeReason,
        routeResult.inputTokens,
        routeResult.outputTokens,
        routeResult.estimatedCostUsd,
        routeResult.latencyMs,
        msgStatus,
        JSON.stringify(bundle.citations),
        JSON.stringify({
          intent: bundle.detectedIntent,
          envelopesCount: bundle.envelopes.length,
        }),
        replyTime
      );

      db.prepare(
        `UPDATE ai_conversations
         SET message_count = message_count + 2, last_message_at = ?, updated_at = ?
         WHERE id = ? AND user_id = ?`
      ).run(replyTime, replyTime, conversationId, userId);

      db.prepare(
        `UPDATE ai_usage_daily
         SET input_tokens = input_tokens + ?, output_tokens = output_tokens + ?, updated_at = ?
         WHERE user_id = ? AND date_utc = ?`
      ).run(routeResult.inputTokens, routeResult.outputTokens, replyTime, userId, todayUtc);

      if (!routeResult.cancelled) {
        storeSafeResponseCache({
          prompt: rawPrompt,
          lang: detectedLang,
          conversationDepth: priorHistory.length,
          bundle,
          settings,
          content: routeResult.content,
          sources: bundle.citations,
          providerUsed: routeResult.providerUsed,
          modelUsed: routeResult.modelUsed,
        });
      }

      if (wantsStream) {
        if (!res.writableEnded && !abortController.signal.aborted) {
          writeSseEvent('done', {
            conversationId,
            messageId: assistantMsgId,
            providerUsed: routeResult.providerUsed,
            modelUsed: routeResult.modelUsed,
            routeReason: routeResult.routeReason,
            cachedHit: false,
            latencyMs: routeResult.latencyMs,
            sources: bundle.citations,
            remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
          });
          res.end();
        }
        return;
      }

      return res.json({
        success: true,
        conversationId,
        message: {
          id: assistantMsgId,
          conversationId,
          role: 'assistant',
          content: savedContent,
          providerUsed: routeResult.providerUsed,
          modelUsed: routeResult.modelUsed,
          routeReason: routeResult.routeReason,
          cachedHit: false,
          latencyMs: routeResult.latencyMs,
          sources: bundle.citations,
          createdAt: replyTime,
        },
        usage: {
          usedMessages: usedTodayAfterIncrement,
          remainingMessages: Math.max(0, settings.dailyMessagesPerUser - usedTodayAfterIncrement),
          dailyLimit: settings.dailyMessagesPerUser,
        },
      });
    } catch (err: any) {
      const safeErr = redactSecretsFromText(err?.message || 'Internal AI Gateway Error');
      if (wantsStream) {
        if (!res.writableEnded) {
          writeSseEvent('error', { error: 'حدث خطأ أثناء معالجة الطلب التحليلي.' });
          res.end();
        }
        return;
      }
      return res.status(500).json({
        success: false,
        error: 'حدث خطأ أثناء معالجة الطلب التحليلي.',
        detail: process.env.NODE_ENV === 'production' ? undefined : safeErr,
      });
    } finally {
      res.off('close', onResponseClose);
      const nextCount = Math.max(0, (activeConcurrentByUser.get(userId) || 1) - 1);
      if (nextCount === 0) activeConcurrentByUser.delete(userId);
      else activeConcurrentByUser.set(userId, nextCount);
    }
  });

  return router;
}
