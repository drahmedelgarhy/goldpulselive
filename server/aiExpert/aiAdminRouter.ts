/**
 * GoldPulse Live AI EXPERT — Admin Control Center & RBAC API Router (Section 11 & 12)
 * ------------------------------------------------------------------------------
 * Strictly protected by GoldPulse Live Master Admin RBAC (`requirePermission`) and
 * audited via `appendAuditLog`.
 *
 * Security Guarantees:
 * - Write-only provider secret management (`setWriteOnlyProviderSecrets`); GET responses
 *   NEVER return raw API keys, partial prefixes, or SQLite secrets.
 * - Rejects non-private Primary OSS endpoints (SSRF / public exposure protection).
 */
import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { requirePermission } from '../masterAdmin/rbacMiddleware';
import { appendAuditLog } from '../masterAdmin/auditAndVersioning';
import {
  getAiAssistantFlagState,
  setAiAssistantEnabledFlag,
} from '../masterAdmin/cmsAndConfigStore';
import { getAiExpertDb } from './db';
import {
  getAiExpertSettings,
  updateAiExpertSettings,
} from './settingsService';
import {
  getSecretPresenceSummary,
  setWriteOnlyProviderSecrets,
} from './secretVault';
import {
  getFallbackSpendStatus,
  probeProviderRuntimeHealth,
  resetProviderCircuitBreakers,
} from './providerRouter';
import {
  clearSafeResponseCaches,
  normalizeArabicAndLatinText,
} from './cacheAndSuggestions';
import type { SuggestionCategory } from './types';

function auditAdminAction(req: Request, action: string, targetId?: string, summary?: string) {
  try {
    const actor = req.adminActor;
    if (!actor) return;
    appendAuditLog({
      actorId: actor.userId,
      actorEmail: actor.email,
      actorRole: actor.role,
      module: 'chart_analyst',
      action,
      targetId,
      reason: summary,
      ip: req.ip,
      userAgent: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      status: 'success',
    });
  } catch {
    /* non-blocking */
  }
}

export function createAiExpertAdminRouter() {
  const router = Router();

  /**
   * 1. GET /api/admin/ai-expert/overview
   * Full telemetry, budget caps, provider health, feedback stats, failed requests & security events
   */
  router.get(
    '/api/admin/ai-expert/overview',
    requirePermission('chart_analyst', 'view'),
    async (_req: Request, res: Response) => {
      const settings = {
        ...getAiExpertSettings(),
        enabled: getAiAssistantFlagState().aiAssistantEnabled,
      };
      const secretSummary = getSecretPresenceSummary();
      const budgetStatus = getFallbackSpendStatus(settings);
      const providerHealth = await probeProviderRuntimeHealth(settings);
      const db = getAiExpertDb();
      const todayUtc = new Date().toISOString().slice(0, 10);

      const convStats = db
        .prepare(
          `SELECT COUNT(*) AS totalConversations, COUNT(DISTINCT user_id) AS uniqueUsers
           FROM ai_conversations
           WHERE deleted_at IS NULL`
        )
        .get() as { totalConversations: number; uniqueUsers: number };

      const msgStats = db
        .prepare(
          `SELECT
             COUNT(*) AS totalMessages,
             COALESCE(SUM(CASE WHEN role = 'assistant' AND cached_hit = 1 THEN 1 ELSE 0 END), 0) AS cachedHits,
             COALESCE(SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END), 0) AS failedMessages,
             COALESCE(SUM(CASE WHEN status = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelledMessages,
             COALESCE(SUM(input_tokens), 0) AS totalInputTokens,
             COALESCE(SUM(output_tokens), 0) AS totalOutputTokens,
             COALESCE(SUM(estimated_cost_usd), 0) AS totalCostUsd
           FROM ai_messages`
        )
        .get() as {
        totalMessages: number;
        cachedHits: number;
        failedMessages: number;
        cancelledMessages: number;
        totalInputTokens: number;
        totalOutputTokens: number;
        totalCostUsd: number;
      };

      const todayUsage = db
        .prepare(
          `SELECT
             COALESCE(SUM(messages_count), 0) AS todayMessages,
             COALESCE(SUM(blocked_count), 0) AS todayQuotaBlocks,
             COUNT(DISTINCT user_id) AS activeUsersToday
           FROM ai_usage_daily
           WHERE date_utc = ?`
        )
        .get(todayUtc) as {
        todayMessages: number;
        todayQuotaBlocks: number;
        activeUsersToday: number;
      };

      const feedbackStats = db
        .prepare(
          `SELECT
             COALESCE(SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END), 0) AS positiveCount,
             COALESCE(SUM(CASE WHEN rating = -1 THEN 1 ELSE 0 END), 0) AS negativeCount
           FROM ai_message_feedback`
        )
        .get() as { positiveCount: number; negativeCount: number };

      const providerUsageRows = db
        .prepare(
          `SELECT
             provider_role AS providerRole,
             provider_id AS providerId,
             model_id AS modelId,
             SUM(request_count) AS requestCount,
             SUM(success_count) AS successCount,
             SUM(failure_count) AS failureCount,
             SUM(cancelled_count) AS cancelledCount,
             SUM(input_tokens) AS inputTokens,
             SUM(output_tokens) AS outputTokens,
             ROUND(SUM(estimated_cost_usd), 6) AS estimatedCostUsd,
             CASE WHEN SUM(request_count) > 0 THEN ROUND(CAST(SUM(total_latency_ms) AS REAL) / SUM(request_count), 1) ELSE 0 END AS avgLatencyMs,
             MAX(last_error) AS lastError
           FROM ai_provider_usage
           GROUP BY provider_role, provider_id, model_id
           ORDER BY requestCount DESC`
        )
        .all();

      const dailySeries = db
        .prepare(
          `SELECT
             date_utc AS dateUtc,
             SUM(request_count) AS requests,
             SUM(input_tokens + output_tokens) AS totalTokens,
             ROUND(SUM(estimated_cost_usd), 6) AS costUsd
           FROM ai_provider_usage
           GROUP BY date_utc
           ORDER BY date_utc DESC
           LIMIT 14`
        )
        .all()
        .reverse();

      const recentSecurityEvents = db
        .prepare(
          `SELECT id, event_type AS eventType, severity, user_id AS userId, ip_hash AS ipHash, detail, created_at AS createdAt
           FROM ai_security_events
           ORDER BY created_at DESC
           LIMIT 30`
        )
        .all();

      const recentFeedbackItems = db
        .prepare(
          `SELECT f.id, f.rating, f.reason, f.comment, f.created_at AS createdAt,
                  SUBSTR(m.content, 1, 180) AS messagePreview, m.provider_used AS providerUsed
           FROM ai_message_feedback f
           JOIN ai_messages m ON m.id = f.message_id
           ORDER BY f.updated_at DESC
           LIMIT 20`
        )
        .all();

      return res.json({
        success: true,
        settings,
        secretSummary,
        budgetStatus: {
          todayDateUtc: budgetStatus.todayDateUtc,
          monthUtc: budgetStatus.monthUtc,
          todaySpendUsd: budgetStatus.todaySpendUsd,
          monthSpendUsd: budgetStatus.monthSpendUsd,
          dailyLimitUsd: budgetStatus.dailyLimitUsd,
          monthlyLimitUsd: budgetStatus.monthlyLimitUsd,
          dailyExhausted: budgetStatus.dailyExhausted,
          monthlyExhausted: budgetStatus.monthlyExhausted,
        },
        providerHealth,
        kpis: {
          uniqueUsers: convStats?.uniqueUsers || 0,
          activeUsersToday: todayUsage?.activeUsersToday || 0,
          totalConversations: convStats?.totalConversations || 0,
          totalMessages: msgStats?.totalMessages || 0,
          todayMessages: todayUsage?.todayMessages || 0,
          todayQuotaBlocks: todayUsage?.todayQuotaBlocks || 0,
          cachedHits: msgStats?.cachedHits || 0,
          failedMessages: msgStats?.failedMessages || 0,
          cancelledMessages: msgStats?.cancelledMessages || 0,
          totalInputTokens: msgStats?.totalInputTokens || 0,
          totalOutputTokens: msgStats?.totalOutputTokens || 0,
          totalCostUsd: Number((msgStats?.totalCostUsd || 0).toFixed(6)),
          positiveFeedback: feedbackStats?.positiveCount || 0,
          negativeFeedback: feedbackStats?.negativeCount || 0,
        },
        providerUsage: providerUsageRows,
        dailySeries,
        recentSecurityEvents,
        recentFeedbackItems,
      });
    }
  );

  /**
   * 2. PUT /api/admin/ai-expert/settings
   * Updates settings + optional write-only secrets (requires `system_config:configure`)
   */
  router.put(
    '/api/admin/ai-expert/settings',
    requirePermission('system_config', 'configure'),
    (req: Request, res: Response) => {
      try {
        const actorEmail = req.adminActor?.email || 'admin';
        const { secrets, ...settingsPatch } = req.body || {};

        const updatedSettings = updateAiExpertSettings(settingsPatch, actorEmail);
        if (typeof settingsPatch.enabled === 'boolean') {
          setAiAssistantEnabledFlag(settingsPatch.enabled, actorEmail);
        }

        if (secrets && typeof secrets === 'object') {
          setWriteOnlyProviderSecrets({
            fallbackApiKey:
              typeof secrets.fallbackApiKey === 'string' ? secrets.fallbackApiKey : undefined,
            primaryBearerToken:
              typeof secrets.primaryBearerToken === 'string'
                ? secrets.primaryBearerToken
                : undefined,
            clearFallbackKey: Boolean(secrets.clearFallbackKey),
            clearPrimaryToken: Boolean(secrets.clearPrimaryToken),
            updatedBy: actorEmail,
          });
        }

        clearSafeResponseCaches();
        resetProviderCircuitBreakers();
        auditAdminAction(
          req,
          'update_ai_expert_settings',
          'core_config',
          `Updated AI Expert settings (enabled=${updatedSettings.enabled})`
        );

        return res.json({
          success: true,
          settings: updatedSettings,
          secretSummary: getSecretPresenceSummary(),
        });
      } catch (err: any) {
        return res.status(400).json({
          success: false,
          error: err?.message || 'تعذر حفظ إعدادات خبير الذكاء الاصطناعي.',
        });
      }
    }
  );

  /**
   * 3. POST /api/admin/ai-expert/test-providers
   */
  router.post(
    '/api/admin/ai-expert/test-providers',
    requirePermission('system_config', 'configure'),
    async (req: Request, res: Response) => {
      resetProviderCircuitBreakers();
      const settings = {
        ...getAiExpertSettings(),
        enabled: getAiAssistantFlagState().aiAssistantEnabled,
      };
      const health = await probeProviderRuntimeHealth(settings);
      auditAdminAction(req, 'probe_ai_expert_providers', 'providers');
      return res.json({ success: true, providerHealth: health });
    }
  );

  /**
   * 4. Knowledge Sources CRUD (`ai_knowledge_sources`)
   */
  router.get(
    '/api/admin/ai-expert/knowledge',
    requirePermission('chart_analyst', 'view'),
    (_req: Request, res: Response) => {
      const db = getAiExpertDb();
      const items = db
        .prepare(
          `SELECT id, slug, title_ar AS titleAr, title_en AS titleEn, category,
                  content_ar AS contentAr, content_en AS contentEn, canonical_url AS canonicalUrl,
                  is_enabled AS isEnabled, priority, updated_by AS updatedBy, updated_at AS updatedAt
           FROM ai_knowledge_sources
           ORDER BY priority DESC, updated_at DESC`
        )
        .all();
      return res.json({ success: true, items });
    }
  );

  router.post(
    '/api/admin/ai-expert/knowledge',
    requirePermission('chart_analyst', 'edit'),
    (req: Request, res: Response) => {
      const b = req.body || {};
      const titleAr = String(b.titleAr || '').trim();
      const titleEn = String(b.titleEn || titleAr).trim();
      const contentAr = String(b.contentAr || '').trim();
      const contentEn = String(b.contentEn || contentAr).trim();
      if (!titleAr || !contentAr) {
        return res.status(400).json({ success: false, error: 'العنوان والمحتوى العربي مطلوبان.' });
      }
      const slug =
        String(b.slug || '')
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9-]+/g, '-')
          .replace(/^-|-$/g, '') || `ks-${Date.now()}`;
      const category = String(b.category || 'gold').trim();
      const canonicalUrl = String(b.canonicalUrl || 'https://goldpulselive.com').trim();
      const priority = Math.min(100, Math.max(1, Number(b.priority || 60)));
      const isEnabled = b.isEnabled === false ? 0 : 1;
      const id = `ks_${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      const actor = req.adminActor?.email || 'admin';

      const db = getAiExpertDb();
      db.prepare(
        `INSERT INTO ai_knowledge_sources
          (id, slug, title_ar, title_en, category, content_ar, content_en, canonical_url, is_enabled, priority, updated_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        id,
        slug,
        titleAr,
        titleEn,
        category,
        contentAr,
        contentEn,
        canonicalUrl,
        isEnabled,
        priority,
        actor,
        now,
        now
      );

      clearSafeResponseCaches();
      auditAdminAction(req, 'create_ai_knowledge_source', id, slug);
      return res.status(201).json({ success: true, id });
    }
  );

  router.put(
    '/api/admin/ai-expert/knowledge/:id',
    requirePermission('chart_analyst', 'edit'),
    (req: Request, res: Response) => {
      const id = String(req.params.id || '').trim();
      const b = req.body || {};
      const db = getAiExpertDb();
      const existing = db
        .prepare(`SELECT id FROM ai_knowledge_sources WHERE id = ?`)
        .get(id) as { id: string } | undefined;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'المصدر المعرفي غير موجود.' });
      }

      const now = new Date().toISOString();
      const actor = req.adminActor?.email || 'admin';
      db.prepare(
        `UPDATE ai_knowledge_sources
         SET title_ar = COALESCE(?, title_ar),
             title_en = COALESCE(?, title_en),
             category = COALESCE(?, category),
             content_ar = COALESCE(?, content_ar),
             content_en = COALESCE(?, content_en),
             canonical_url = COALESCE(?, canonical_url),
             is_enabled = COALESCE(?, is_enabled),
             priority = COALESCE(?, priority),
             updated_by = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        typeof b.titleAr === 'string' ? b.titleAr.trim() : null,
        typeof b.titleEn === 'string' ? b.titleEn.trim() : null,
        typeof b.category === 'string' ? b.category.trim() : null,
        typeof b.contentAr === 'string' ? b.contentAr.trim() : null,
        typeof b.contentEn === 'string' ? b.contentEn.trim() : null,
        typeof b.canonicalUrl === 'string' ? b.canonicalUrl.trim() : null,
        typeof b.isEnabled === 'boolean' ? (b.isEnabled ? 1 : 0) : null,
        typeof b.priority === 'number' ? Math.min(100, Math.max(1, b.priority)) : null,
        actor,
        now,
        id
      );

      clearSafeResponseCaches();
      auditAdminAction(req, 'update_ai_knowledge_source', id);
      return res.json({ success: true, id });
    }
  );

  router.delete(
    '/api/admin/ai-expert/knowledge/:id',
    requirePermission('chart_analyst', 'delete'),
    (req: Request, res: Response) => {
      const id = String(req.params.id || '').trim();
      const db = getAiExpertDb();
      db.prepare(`DELETE FROM ai_knowledge_sources WHERE id = ?`).run(id);
      clearSafeResponseCaches();
      auditAdminAction(req, 'delete_ai_knowledge_source', id);
      return res.json({ success: true, deletedId: id });
    }
  );

  /**
   * 5. Suggested Questions & Popular Aggregates Curation
   */
  router.get(
    '/api/admin/ai-expert/suggestions',
    requirePermission('chart_analyst', 'view'),
    (_req: Request, res: Response) => {
      const db = getAiExpertDb();
      const curated = db
        .prepare(
          `SELECT id, question_ar AS questionAr, question_eg AS questionEg, question_en AS questionEn,
                  normalized_key AS normalizedKey, intent_group AS intentGroup, category,
                  context_route AS contextRoute, status, is_pinned AS isPinned, priority, updated_at AS updatedAt
           FROM ai_suggested_questions
           ORDER BY is_pinned DESC, priority DESC, updated_at DESC`
        )
        .all();

      const aggregates = db
        .prepare(
          `SELECT normalized_key AS normalizedKey, intent_group AS intentGroup,
                  sample_question_ar AS sampleQuestionAr, sample_question_en AS sampleQuestionEn,
                  total_asks AS totalAsks, unique_users_count AS uniqueUsersCount,
                  positive_feedback_count AS positiveFeedbackCount,
                  negative_feedback_count AS negativeFeedbackCount,
                  curated_status AS curatedStatus, last_asked_at AS lastAskedAt
           FROM ai_question_aggregates
           ORDER BY unique_users_count DESC, total_asks DESC
           LIMIT 50`
        )
        .all();

      return res.json({ success: true, curated, aggregates });
    }
  );

  router.post(
    '/api/admin/ai-expert/suggestions',
    requirePermission('chart_analyst', 'edit'),
    (req: Request, res: Response) => {
      const b = req.body || {};
      const questionAr = String(b.questionAr || '').trim();
      if (!questionAr) {
        return res.status(400).json({ success: false, error: 'نص السؤال بالعربية مطلوب.' });
      }
      const questionEg = String(b.questionEg || questionAr).trim();
      const questionEn = String(b.questionEn || questionAr).trim();
      const validCats = new Set(['popular', 'today_market', 'contextual', 'beginner', 'advanced']);
      const category: SuggestionCategory = validCats.has(b.category) ? b.category : 'today_market';
      const contextRoute = typeof b.contextRoute === 'string' && b.contextRoute.trim() ? b.contextRoute.trim() : null;
      const isPinned = b.isPinned ? 1 : 0;
      const priority = Math.min(100, Math.max(1, Number(b.priority || 70)));
      const normalizedKey = normalizeArabicAndLatinText(questionAr).slice(0, 64) || `sq_${Date.now()}`;
      const intentGroup = String(b.intentGroup || normalizedKey.slice(0, 32)).trim();
      const id = `sq_${crypto.randomBytes(6).toString('hex')}`;
      const now = new Date().toISOString();
      const actor = req.adminActor?.email || 'admin';

      const db = getAiExpertDb();
      db.prepare(
        `INSERT INTO ai_suggested_questions
          (id, question_ar, question_eg, question_en, normalized_key, intent_group, category, context_route, status, is_pinned, priority, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'approved', ?, ?, ?, ?, ?)`
      ).run(
        id,
        questionAr,
        questionEg,
        questionEn,
        normalizedKey,
        intentGroup,
        category,
        contextRoute,
        isPinned,
        priority,
        actor,
        now,
        now
      );

      auditAdminAction(req, 'create_ai_suggested_question', id, questionAr.slice(0, 50));
      return res.status(201).json({ success: true, id });
    }
  );

  router.put(
    '/api/admin/ai-expert/suggestions/:id',
    requirePermission('chart_analyst', 'edit'),
    (req: Request, res: Response) => {
      const id = String(req.params.id || '').trim();
      const b = req.body || {};
      const db = getAiExpertDb();
      const now = new Date().toISOString();

      db.prepare(
        `UPDATE ai_suggested_questions
         SET question_ar = COALESCE(?, question_ar),
             question_eg = COALESCE(?, question_eg),
             question_en = COALESCE(?, question_en),
             category = COALESCE(?, category),
             context_route = COALESCE(?, context_route),
             status = COALESCE(?, status),
             is_pinned = COALESCE(?, is_pinned),
             priority = COALESCE(?, priority),
             updated_at = ?
         WHERE id = ?`
      ).run(
        typeof b.questionAr === 'string' ? b.questionAr.trim() : null,
        typeof b.questionEg === 'string' ? b.questionEg.trim() : null,
        typeof b.questionEn === 'string' ? b.questionEn.trim() : null,
        typeof b.category === 'string' ? b.category : null,
        typeof b.contextRoute === 'string' ? b.contextRoute.trim() : null,
        typeof b.status === 'string' ? b.status : null,
        typeof b.isPinned === 'boolean' ? (b.isPinned ? 1 : 0) : null,
        typeof b.priority === 'number' ? b.priority : null,
        now,
        id
      );

      auditAdminAction(req, 'update_ai_suggested_question', id);
      return res.json({ success: true, id });
    }
  );

  router.delete(
    '/api/admin/ai-expert/suggestions/:id',
    requirePermission('chart_analyst', 'delete'),
    (req: Request, res: Response) => {
      const id = String(req.params.id || '').trim();
      const db = getAiExpertDb();
      db.prepare(`DELETE FROM ai_suggested_questions WHERE id = ?`).run(id);
      auditAdminAction(req, 'delete_ai_suggested_question', id);
      return res.json({ success: true, deletedId: id });
    }
  );

  router.patch(
    '/api/admin/ai-expert/aggregates',
    requirePermission('chart_analyst', 'edit'),
    (req: Request, res: Response) => {
      const normalizedKey = String(req.body?.normalizedKey || '').trim();
      const curatedStatus = String(req.body?.curatedStatus || '').trim();
      if (!normalizedKey || !['auto', 'approved', 'hidden'].includes(curatedStatus)) {
        return res.status(400).json({ success: false, error: 'بيانات غير صالحة.' });
      }
      const db = getAiExpertDb();
      db.prepare(
        `UPDATE ai_question_aggregates SET curated_status = ?, updated_at = ? WHERE normalized_key = ?`
      ).run(curatedStatus, new Date().toISOString(), normalizedKey);
      auditAdminAction(req, 'curate_ai_question_aggregate', normalizedKey, curatedStatus);
      return res.json({ success: true, normalizedKey, curatedStatus });
    }
  );

  return router;
}
