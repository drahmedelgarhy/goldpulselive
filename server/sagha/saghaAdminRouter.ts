import crypto from 'crypto';
import { Router, type Request, type Response } from 'express';
import { serverAuthService } from '../authService';
import { hasPermission, requirePermission } from '../masterAdmin/rbacMiddleware';
import type { PermissionAction } from '../masterAdmin/types';
import {
  createSaghaBackup,
  getSaghaDb,
  getSaghaMigrationStatus,
  runInSaghaTransaction,
} from './db';
import { streamPrivateKycDocument } from './mediaService';
import {
  generateUniqueSaghaSlug,
  getActiveShopSubscription,
  getLiveEgyptGoldSnapshot,
  getLocationsHierarchy,
  getSaghaSettings,
  logSaghaModeration,
  notifySaghaAdmins,
  notifySaghaUser,
  recordSaghaAudit,
  runSaghaLifecycleSweep,
  serializeCategoryRow,
  serializeListingRow,
  serializeProductRow,
  serializeShopRow,
  serializeStorePlanRow,
  serializeSubscriptionRow,
  serializeVerificationRow,
  updateSaghaSettings,
  validateLocationHierarchy,
} from './saghaService';
import type { StoredKycDocumentMeta } from './types';

export const saghaAdminRouter = Router();

function getActor(req: Request) {
  return {
    userId: req.adminActor?.userId || req.user?.userId || 'admin',
    email: req.adminActor?.email || req.user?.email || 'admin@goldpulselive.com',
    role: req.adminActor?.role || 'Admin',
  };
}

function assertAnyAction(req: Request, res: Response, actions: PermissionAction[]): boolean {
  const role = req.adminActor?.role;
  if (actions.some((act) => hasPermission(role, 'al_sagha', act))) {
    return true;
  }
  const actor = getActor(req);
  recordSaghaAudit({
    actorId: actor.userId,
    actorEmail: actor.email,
    actorRole: actor.role,
    module: 'al_sagha',
    action: `denied_${actions.join('_or_')}`,
    reason: `Missing required permission (${actions.join(' | ')}) on al_sagha`,
    status: 'denied',
  });
  res.status(403).json({
    success: false,
    error: `غير مصرح لك بتنفيذ هذا الإجراء في وحدة الصاغة (${actions.join(' / ')}).`,
  });
  return false;
}

function getUserSummary(userId?: string | null) {
  if (!userId) return null;
  const u = serverAuthService.getUserById(userId);
  if (!u) {
    return { id: userId, fullName: 'حساب غير موجود / محذوف', email: '', phone: null, status: 'deleted' };
  }
  return {
    id: u.id,
    username: u.username,
    fullName: u.fullName,
    email: u.email,
    phone: (u as any).phone || null,
    status: u.status,
    membershipPlan: u.membershipPlan,
  };
}

const ADMIN_SHOPS_SELECT_SQL = `
  SELECT
    sh.*,
    g.slug AS gov_slug, g.name_ar AS gov_name_ar, g.name_en AS gov_name_en,
    ci.slug AS city_slug, ci.name_ar AS city_name_ar, ci.name_en AS city_name_en,
    d.slug AS dist_slug, d.name_ar AS dist_name_ar, d.name_en AS dist_name_en,
    CASE
      WHEN sh.shop_status = 'active'
        AND COALESCE(sh.store_admin_suspended, 0) = 0
        AND EXISTS (
          SELECT 1 FROM sagha_shop_subscriptions sub
          WHERE sub.shop_id = sh.id
            AND sub.status IN ('active', 'trial')
            AND sub.expires_at IS NOT NULL
            AND sub.expires_at > ?
        )
      THEN 1
      ELSE 0
    END AS has_active_store,
    EXISTS (
      SELECT 1 FROM sagha_shop_subscriptions sp
      WHERE sp.shop_id = sh.id
        AND sp.status = 'pending_payment'
    ) AS has_pending_sub,
    (
      SELECT s2.status
      FROM sagha_shop_subscriptions s2
      WHERE s2.shop_id = sh.id
      ORDER BY s2.created_at DESC
      LIMIT 1
    ) AS latest_sub_status,
    (
      SELECT s3.expires_at
      FROM sagha_shop_subscriptions s3
      WHERE s3.shop_id = sh.id
      ORDER BY s3.created_at DESC
      LIMIT 1
    ) AS latest_sub_expires_at,
    (
      SELECT COUNT(*) FROM sagha_shop_products pr
      WHERE pr.shop_id = sh.id
        AND pr.deleted_at IS NULL
        AND pr.moderation_status = 'approved'
        AND pr.stock_status != 'hidden'
    ) AS active_products_count,
    (
      SELECT COUNT(*) FROM sagha_shop_products pr2
      WHERE pr2.shop_id = sh.id
        AND pr2.deleted_at IS NULL
    ) AS total_products_count
  FROM sagha_shops sh
  JOIN sagha_locations g ON g.id = sh.governorate_id
  JOIN sagha_locations ci ON ci.id = sh.city_id
  JOIN sagha_locations d ON d.id = sh.district_id
`;

// ============================================================================
// 1. ADMIN DASHBOARD KPIs (12+ KPIs + Recent Moderation Logs)
// ============================================================================

saghaAdminRouter.get(
  '/dashboard',
  requirePermission('al_sagha', 'view'),
  (_req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const nowIso = new Date().toISOString();

      const countScalar = (sql: string, ...args: any[]) =>
        Number((db.prepare(sql).get(...args) as any)?.c || 0);

      const totalListings = countScalar(
        'SELECT COUNT(*) AS c FROM sagha_used_listings WHERE deleted_at IS NULL'
      );
      const pendingListings = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_used_listings WHERE deleted_at IS NULL AND status = 'pending_review'"
      );
      const changesRequestedListings = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_used_listings WHERE deleted_at IS NULL AND status = 'changes_requested'"
      );
      const publishedListings = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_used_listings WHERE deleted_at IS NULL AND status = 'published' AND moderation_status = 'approved' AND (expires_at IS NULL OR expires_at > ?)",
        nowIso
      );
      const rejectedListings = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_used_listings WHERE deleted_at IS NULL AND status = 'rejected'"
      );

      const totalShops = countScalar(
        'SELECT COUNT(*) AS c FROM sagha_shops WHERE deleted_at IS NULL'
      );
      const verifiedShops = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_shops WHERE deleted_at IS NULL AND verification_status = 'verified'"
      );
      const pendingVerificationShops = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_shops WHERE deleted_at IS NULL AND verification_status = 'pending'"
      );

      const paidStoresCount = countScalar(
        `SELECT COUNT(DISTINCT s.shop_id) AS c
         FROM sagha_shop_subscriptions s
         JOIN sagha_shops sh ON sh.id = s.shop_id
         WHERE s.status IN ('active', 'trial')
           AND s.expires_at IS NOT NULL
           AND s.expires_at > ?
           AND sh.deleted_at IS NULL
           AND sh.shop_status = 'active'
           AND COALESCE(sh.store_admin_suspended, 0) = 0`,
        nowIso
      );
      const activeSubscriptionsCount = countScalar(
        `SELECT COUNT(*) AS c
         FROM sagha_shop_subscriptions
         WHERE status IN ('active', 'trial')
           AND expires_at IS NOT NULL
           AND expires_at > ?`,
        nowIso
      );
      const expiredSubscriptionsCount = countScalar(
        `SELECT COUNT(*) AS c
         FROM sagha_shop_subscriptions
         WHERE status = 'expired'
            OR (status IN ('active', 'trial') AND expires_at IS NOT NULL AND expires_at <= ?)`,
        nowIso
      );

      const totalProducts = countScalar(
        'SELECT COUNT(*) AS c FROM sagha_shop_products WHERE deleted_at IS NULL'
      );
      const pendingProducts = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_shop_products WHERE deleted_at IS NULL AND moderation_status = 'pending_review'"
      );
      const openReportsCount = countScalar(
        "SELECT COUNT(*) AS c FROM sagha_reports WHERE status IN ('open', 'investigating')"
      );

      const recentLogs = (
        db
          .prepare('SELECT * FROM sagha_moderation_logs ORDER BY created_at DESC LIMIT 20')
          .all() as any[]
      ).map((l) => ({
        id: l.id,
        entityType: l.entity_type,
        entityId: l.entity_id,
        action: l.action,
        moderatorId: l.moderator_id,
        moderatorEmail: l.moderator_email,
        moderatorRole: l.moderator_role,
        reason: l.reason,
        createdAt: l.created_at,
      }));

      const settings = getSaghaSettings(db);
      const plans = (db.prepare('SELECT * FROM sagha_store_plans ORDER BY monthly_price_egp ASC').all() as any[]).map(
        serializeStorePlanRow
      );

      return res.json({
        success: true,
        kpis: {
          totalListings,
          pendingListings,
          changesRequestedListings,
          publishedListings,
          rejectedListings,
          totalShops,
          verifiedShops,
          pendingVerificationShops,
          paidStoresCount,
          activeSubscriptionsCount,
          expiredSubscriptionsCount,
          totalProducts,
          pendingProducts,
          openReportsCount,
        },
        totalListings,
        pendingListings,
        changesRequestedListings,
        publishedListings,
        rejectedListings,
        totalShops,
        verifiedShops,
        pendingVerificationShops,
        paidStoresCount,
        activeSubscriptionsCount,
        expiredSubscriptionsCount,
        totalProducts,
        pendingProducts,
        openReportsCount,
        recentModerationLogs: recentLogs,
        settings,
        plans,
        migrationStatus: getSaghaMigrationStatus(db),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب لوحة مؤشرات الصاغة.' });
    }
  }
);

// ============================================================================
// 2. LISTINGS MODERATION (/api/admin/sagha/listings)
// ============================================================================

saghaAdminRouter.get(
  '/listings',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const liveGold = getLiveEgyptGoldSnapshot();
      const status = String(req.query.status || 'all').trim().toLowerCase();
      const q = String(req.query.q || '').trim().slice(0, 120);
      const govId = req.query.governorateId ? Number(req.query.governorateId) : null;
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const where: string[] = ['l.deleted_at IS NULL'];
      const params: any[] = [];

      if (status && status !== 'all') {
        where.push('l.status = ?');
        params.push(status);
      }
      if (govId && Number.isInteger(govId)) {
        where.push('l.governorate_id = ?');
        params.push(govId);
      }
      if (q) {
        const like = `%${q}%`;
        where.push('(l.title LIKE ? OR l.description LIKE ? OR l.slug LIKE ? OR l.contact_phone LIKE ?)');
        params.push(like, like, like, like);
      }

      const whereSql = `WHERE ${where.join(' AND ')}`;
      const total = Number(
        (
          db.prepare(`SELECT COUNT(*) AS c FROM sagha_used_listings l ${whereSql}`).get(...params) as any
        )?.c || 0
      );

      const rows = db
        .prepare(`
          SELECT
            l.*,
            c.slug AS category_slug,
            c.name_ar AS category_name_ar,
            c.name_en AS category_name_en,
            g.slug AS gov_slug,
            g.name_ar AS gov_name_ar,
            g.name_en AS gov_name_en,
            ci.slug AS city_slug,
            ci.name_ar AS city_name_ar,
            ci.name_en AS city_name_en,
            d.slug AS dist_slug,
            d.name_ar AS dist_name_ar,
            d.name_en AS dist_name_en
          FROM sagha_used_listings l
          JOIN sagha_categories c ON c.id = l.category_id
          JOIN sagha_locations g ON g.id = l.governorate_id
          JOIN sagha_locations ci ON ci.id = l.city_id
          JOIN sagha_locations d ON d.id = l.district_id
          ${whereSql}
          ORDER BY (l.status = 'pending_review') DESC, l.created_at DESC
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset) as any[];

      const listings = rows.map((r) => {
        const imgs = db
          .prepare('SELECT * FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC')
          .all(r.id) as any[];
        const advertiser = getUserSummary(r.user_id);
        r.seller_name = advertiser?.fullName || advertiser?.username || 'عضو الصاغة';
        return {
          ...serializeListingRow(r, imgs, liveGold, {
            isOwnerOrAdmin: true,
            viewerAuthenticated: true,
            settings,
          }),
          advertiser,
        };
      });

      return res.json({
        success: true,
        listings,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب الإعلانات للإدارة.' });
    }
  }
);

saghaAdminRouter.post(
  '/listings/:id/moderate',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const action = String(req.body?.action || '').trim().toLowerCase();
      const reason = String(req.body?.reason || '').trim();

      if (!['approve', 'reject', 'request_changes', 'suspend', 'delete'].includes(action)) {
        return res.status(400).json({ success: false, error: 'إجراء المراجعة غير صالح.' });
      }

      if (action === 'approve' || action === 'reject') {
        if (!assertAnyAction(req, res, ['approve'])) return;
      } else if (action === 'request_changes' || action === 'suspend') {
        if (!assertAnyAction(req, res, ['approve', 'edit'])) return;
      } else if (action === 'delete') {
        if (!assertAnyAction(req, res, ['delete'])) return;
      }

      if ((action === 'reject' || action === 'request_changes') && !reason) {
        return res.status(400).json({
          success: false,
          error:
            action === 'request_changes'
              ? 'يجب كتابة التعديلات المطلوبة لتظهر لصاحب الإعلان.'
              : 'يجب كتابة سبب الرفض ليظهر لصاحب الإعلان.',
        });
      }

      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const listingId = String(req.params.id || '').trim();
      const existing = db
        .prepare('SELECT * FROM sagha_used_listings WHERE id = ? LIMIT 1')
        .get(listingId) as any;

      if (!existing || existing.deleted_at) {
        return res.status(404).json({ success: false, error: 'الإعلان غير موجود.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();

      let nextStatus = existing.status;
      let nextModStatus = existing.moderation_status;
      let publishedAt = existing.published_at;
      let expiresAt = existing.expires_at;
      let deletedAt: string | null = null;
      let rejectionReason: string | null = existing.rejection_reason;
      let resetExpiryWarn = false;

      if (action === 'approve') {
        nextStatus = 'published';
        nextModStatus = 'approved';
        publishedAt = nowIso;
        expiresAt = new Date(Date.now() + settings.listingExpiryDays * 86_400_000).toISOString();
        rejectionReason = null;
        resetExpiryWarn = true;
      } else if (action === 'reject') {
        nextStatus = 'rejected';
        nextModStatus = 'rejected';
        rejectionReason = reason;
      } else if (action === 'request_changes') {
        nextStatus = 'changes_requested';
        nextModStatus = 'changes_requested';
        rejectionReason = reason;
      } else if (action === 'suspend') {
        nextStatus = 'suspended';
        nextModStatus = 'suspended';
        if (reason) rejectionReason = reason;
      } else if (action === 'delete') {
        nextStatus = 'suspended';
        nextModStatus = 'suspended';
        deletedAt = nowIso;
      }

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_used_listings
            SET status = ?,
                moderation_status = ?,
                rejection_reason = ?,
                reviewed_by = ?,
                reviewed_at = ?,
                published_at = ?,
                expires_at = ?,
                expiry_warned_at = CASE WHEN ? = 1 THEN NULL ELSE expiry_warned_at END,
                deleted_at = COALESCE(?, deleted_at),
                updated_at = ?
            WHERE id = ?
          `)
          .run(
            nextStatus,
            nextModStatus,
            rejectionReason,
            actor.email,
            nowIso,
            publishedAt,
            expiresAt,
            resetExpiryWarn ? 1 : 0,
            deletedAt,
            nowIso,
            listingId
          );

        logSaghaModeration(txDb, {
          entityType: 'listing',
          entityId: listingId,
          action: `listing_${action}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: reason || undefined,
          before: { status: existing.status, moderation_status: existing.moderation_status },
          after: { status: nextStatus, moderation_status: nextModStatus, deleted_at: deletedAt },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `listing_${action}`,
        targetId: listingId,
        previousValue: { status: existing.status, moderationStatus: existing.moderation_status },
        newValue: { status: nextStatus, moderationStatus: nextModStatus },
        reason: reason || `Listing ${action}`,
        status: 'success',
      });

      if (action === 'approve') {
        notifySaghaUser({
          userId: existing.user_id,
          title: 'تم قبول ونشر إعلانك في الصاغة',
          body: `تمت الموافقة على إعلانك "${existing.title}" وأصبح متاحاً الآن للمشترين في الصاغة.`,
          link: `/al-sagha/used-gold/${existing.slug}`,
        });
      } else if (action === 'reject') {
        notifySaghaUser({
          userId: existing.user_id,
          title: 'تم رفض إعلانك في الصاغة',
          body: `تم رفض إعلانك: ${reason}`,
          link: '/al-sagha/my-account',
        });
      } else if (action === 'request_changes') {
        notifySaghaUser({
          userId: existing.user_id,
          title: 'مطلوب تعديل على إعلانك في الصاغة',
          body: `مطلوب تعديل على إعلانك في الصاغة: ${reason}`,
          link: '/al-sagha/my-account',
        });
      } else if (action === 'suspend') {
        notifySaghaUser({
          userId: existing.user_id,
          title: 'تم تعليق إعلانك في الصاغة',
          body: reason ? `تم تعليق إعلانك "${existing.title}": ${reason}` : `تم تعليق إعلانك "${existing.title}".`,
          link: '/al-sagha/my-account',
        });
      }

      return res.json({
        success: true,
        listingId,
        status: nextStatus,
        moderationStatus: nextModStatus,
        listing: {
          id: listingId,
          status: nextStatus,
          moderationStatus: nextModStatus,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تنفيذ إجراء المراجعة.' });
    }
  }
);

// ============================================================================
// 3. SHOPS, STORES, PRIVATE KYC STREAMING & VERIFICATION
// ============================================================================

saghaAdminRouter.get(
  '/shops',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const nowIso = new Date().toISOString();
      const verificationStatus = String(req.query.verificationStatus || 'all').trim().toLowerCase();
      const shopStatus = String(req.query.shopStatus || 'all').trim().toLowerCase();
      const q = String(req.query.q || '').trim().slice(0, 120);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const where: string[] = ['sh.deleted_at IS NULL'];
      const params: any[] = [];

      if (verificationStatus && verificationStatus !== 'all') {
        where.push('sh.verification_status = ?');
        params.push(verificationStatus);
      }
      if (shopStatus && shopStatus !== 'all') {
        where.push('sh.shop_status = ?');
        params.push(shopStatus);
      }
      if (q) {
        const like = `%${q}%`;
        where.push('(sh.name_ar LIKE ? OR sh.name_en LIKE ? OR sh.phone LIKE ? OR sh.slug LIKE ? OR COALESCE(sh.store_slug, \'\') LIKE ?)');
        params.push(like, like, like, like, like);
      }

      const whereSql = `WHERE ${where.join(' AND ')}`;
      const total = Number(
        (db.prepare(`SELECT COUNT(*) AS c FROM sagha_shops sh ${whereSql}`).get(...params) as any)?.c || 0
      );

      const rows = db
        .prepare(`
          ${ADMIN_SHOPS_SELECT_SQL}
          ${whereSql}
          ORDER BY (sh.verification_status = 'pending') DESC, sh.created_at DESC
          LIMIT ? OFFSET ?
        `)
        .all(nowIso, ...params, limit, offset) as any[];

      const shops = rows.map((r) => {
        const latestVerif = db
          .prepare('SELECT * FROM sagha_shop_verifications WHERE shop_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(r.id) as any;
        const latestSub = db
          .prepare(`
            SELECT s.*, p.name_ar AS plan_name_ar, p.name_en AS plan_name_en, p.max_products, p.max_images_per_product
            FROM sagha_shop_subscriptions s
            JOIN sagha_store_plans p ON p.id = s.plan_id
            WHERE s.shop_id = ?
            ORDER BY s.created_at DESC
            LIMIT 1
          `)
          .get(r.id) as any;

        return {
          ...serializeShopRow(r, {
            includePrivate: true,
            viewerAuthenticated: true,
            settings,
          }),
          owner: getUserSummary(r.owner_user_id),
          latestVerification: latestVerif ? serializeVerificationRow(latestVerif, { isAdmin: true }) : null,
          latestSubscription: latestSub ? serializeSubscriptionRow(latestSub) : null,
        };
      });

      return res.json({
        success: true,
        shops,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب المحلات للإدارة.' });
    }
  }
);

saghaAdminRouter.get(
  '/stores',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const nowIso = new Date().toISOString();
      const storeStatusFilter = String(req.query.storeStatus || req.query.status || 'all')
        .trim()
        .toLowerCase();
      const q = String(req.query.q || '').trim().slice(0, 120);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

      const where: string[] = [
        'sh.deleted_at IS NULL',
        `(
          sh.store_slug IS NOT NULL
          OR sh.store_name_ar IS NOT NULL
          OR COALESCE(sh.store_admin_suspended, 0) = 1
          OR EXISTS (SELECT 1 FROM sagha_shop_subscriptions s WHERE s.shop_id = sh.id)
        )`,
      ];
      const params: any[] = [];

      if (q) {
        const like = `%${q}%`;
        where.push(
          `(sh.name_ar LIKE ? OR sh.name_en LIKE ? OR COALESCE(sh.store_name_ar, '') LIKE ? OR COALESCE(sh.store_name_en, '') LIKE ? OR sh.slug LIKE ? OR COALESCE(sh.store_slug, '') LIKE ? OR sh.phone LIKE ?)`
        );
        params.push(like, like, like, like, like, like, like);
      }

      const whereSql = `WHERE ${where.join(' AND ')}`;
      const allCandidateRows = db
        .prepare(`
          ${ADMIN_SHOPS_SELECT_SQL}
          ${whereSql}
          ORDER BY has_active_store DESC, sh.updated_at DESC
        `)
        .all(nowIso, ...params) as any[];

      let mappedStores = allCandidateRows.map((r) => {
        const serialized = serializeShopRow(r, {
          includePrivate: true,
          viewerAuthenticated: true,
          settings,
        });
        const activeSub = getActiveShopSubscription(db, r.id, nowIso);
        const latestSub = db
          .prepare(`
            SELECT s.*, p.name_ar AS plan_name_ar, p.name_en AS plan_name_en, p.max_products, p.max_images_per_product
            FROM sagha_shop_subscriptions s
            JOIN sagha_store_plans p ON p.id = s.plan_id
            WHERE s.shop_id = ?
            ORDER BY s.created_at DESC
            LIMIT 1
          `)
          .get(r.id) as any;

        return {
          ...serialized,
          productsCount: Number(r.total_products_count || 0),
          activeProductsCount: Number(r.active_products_count || 0),
          storeViewsCount: Number(r.store_views_count || 0),
          activeSubscription: activeSub ? serializeSubscriptionRow(activeSub) : null,
          latestSubscription: latestSub ? serializeSubscriptionRow(latestSub) : null,
          owner: getUserSummary(r.owner_user_id),
        };
      });

      if (storeStatusFilter && storeStatusFilter !== 'all') {
        mappedStores = mappedStores.filter((st) => st.storeStatus === storeStatusFilter);
      }

      const total = mappedStores.length;
      const offset = (page - 1) * limit;
      const stores = mappedStores.slice(offset, offset + limit);

      return res.json({
        success: true,
        stores,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب المتاجر للإدارة.' });
    }
  }
);

saghaAdminRouter.post(
  '/stores/:shopId/moderate',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      if (!assertAnyAction(req, res, ['approve', 'edit'])) return;

      const db = getSaghaDb();
      const shopId = String(req.params.shopId || '').trim();
      const action = String(req.body?.action || '').trim().toLowerCase();
      const reason = String(req.body?.reason || '').trim();

      if (!['activate', 'suspend'].includes(action)) {
        return res.status(400).json({
          success: false,
          error: 'إجراء إدارة المتجر غير صالح (المسموح: activate | suspend).',
        });
      }
      if (!reason) {
        return res.status(400).json({
          success: false,
          error: 'يجب توضيح سبب الإجراء الإداري لتوثيقه في سجل المراجعة.',
        });
      }

      const shop = db
        .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
        .get(shopId) as any;
      if (!shop) {
        return res.status(404).json({ success: false, error: 'المتجر / المحل غير موجود.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();
      const nextSuspendedFlag = action === 'suspend' ? 1 : 0;

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_shops
            SET store_admin_suspended = ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(nextSuspendedFlag, nowIso, shopId);

        logSaghaModeration(txDb, {
          entityType: 'store',
          entityId: shopId,
          action: `store_${action}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason,
          before: { store_admin_suspended: Number(shop.store_admin_suspended || 0) },
          after: { store_admin_suspended: nextSuspendedFlag },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `store_${action}`,
        targetId: shopId,
        previousValue: { storeAdminSuspended: Boolean(Number(shop.store_admin_suspended || 0)) },
        newValue: { storeAdminSuspended: Boolean(nextSuspendedFlag) },
        reason,
        status: 'success',
      });

      const storeLabel = shop.store_name_ar || shop.name_ar;
      notifySaghaUser({
        userId: shop.owner_user_id,
        title: action === 'suspend' ? 'تعليق عرض متجرك التجاري في الصاغة' : 'إعادة تفعيل متجرك التجاري في الصاغة',
        body:
          action === 'suspend'
            ? `تم تعليق عرض متجر "${storeLabel}" في الصاغة: ${reason}`
            : `تمت إعادة تفعيل عرض متجر "${storeLabel}" في الصاغة (${reason}).`,
        link: '/al-sagha/my-account',
      });

      return res.json({
        success: true,
        shopId,
        action,
        storeAdminSuspended: Boolean(nextSuspendedFlag),
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث حالة المتجر.' });
    }
  }
);

saghaAdminRouter.get(
  '/verifications/:verificationId/documents/:docIndex',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const verificationId = String(req.params.verificationId || '').trim();
      const docIndex = Number(req.params.docIndex);

      const verif = db
        .prepare('SELECT * FROM sagha_shop_verifications WHERE id = ? LIMIT 1')
        .get(verificationId) as any;
      if (!verif) {
        return res.status(404).json({ success: false, error: 'طلب التوثيق غير موجود.' });
      }

      const docs: StoredKycDocumentMeta[] = JSON.parse(verif.documents_json || '[]');
      if (!Number.isInteger(docIndex) || docIndex < 0 || docIndex >= docs.length) {
        return res.status(404).json({ success: false, error: 'المستند المطلوب غير موجود.' });
      }

      return streamPrivateKycDocument(res, docs[docIndex]);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر فتح ملف التوثيق.' });
    }
  }
);

saghaAdminRouter.post(
  '/shops/:id/verify',
  requirePermission('al_sagha', 'approve'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const shopId = String(req.params.id || '').trim();
      const action = String(req.body?.action || '').trim().toLowerCase();
      const reason = String(req.body?.reason || '').trim();

      if (!['verify', 'reject', 'suspend'].includes(action)) {
        return res.status(400).json({ success: false, error: 'إجراء التوثيق غير صالح.' });
      }
      if ((action === 'reject' || action === 'suspend') && !reason) {
        return res.status(400).json({
          success: false,
          error: 'يجب توضيح سبب رفض أو تعليق التوثيق.',
        });
      }

      const shop = db
        .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
        .get(shopId) as any;
      if (!shop) {
        return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();
      const nextVerifStatus =
        action === 'verify' ? 'verified' : action === 'reject' ? 'rejected' : 'suspended';

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_shops
            SET verification_status = ?,
                verification_rejection_reason = ?,
                verified_at = CASE WHEN ? = 'verified' THEN ? ELSE verified_at END,
                updated_at = ?
            WHERE id = ?
          `)
          .run(
            nextVerifStatus,
            action === 'verify' ? null : reason,
            nextVerifStatus,
            nowIso,
            nowIso,
            shopId
          );

        const latestVerif = txDb
          .prepare('SELECT id FROM sagha_shop_verifications WHERE shop_id = ? ORDER BY created_at DESC LIMIT 1')
          .get(shopId) as { id: string } | undefined;

        if (latestVerif) {
          txDb
            .prepare(`
              UPDATE sagha_shop_verifications
              SET status = ?,
                  reviewed_by = ?,
                  reviewed_at = ?,
                  rejection_reason = ?
              WHERE id = ?
            `)
            .run(nextVerifStatus, actor.email, nowIso, action === 'verify' ? null : reason, latestVerif.id);
        }

        logSaghaModeration(txDb, {
          entityType: 'shop',
          entityId: shopId,
          action: `shop_${action}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: reason || undefined,
          before: { verification_status: shop.verification_status },
          after: { verification_status: nextVerifStatus },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `shop_${action}`,
        targetId: shopId,
        previousValue: { verificationStatus: shop.verification_status },
        newValue: { verificationStatus: nextVerifStatus },
        reason: reason || `Shop verification ${action}`,
        status: 'success',
      });

      notifySaghaUser({
        userId: shop.owner_user_id,
        title:
          action === 'verify'
            ? 'تم توثيق محلك في الصاغة'
            : action === 'reject'
            ? 'ملاحظات على طلب توثيق محلك'
            : 'تحديث حالة توثيق محلك',
        body:
          action === 'verify'
            ? `تمت مراجعة المستندات ومنح محل "${shop.name_ar}" شارة التوثيق الرسمية في دليل الصاغة.`
            : `تم ${action === 'reject' ? 'رفض' : 'تعليق'} طلب التوثيق لمحل "${shop.name_ar}": ${reason}`,
        link: `/al-sagha/shops/${shop.slug}`,
      });

      return res.json({
        success: true,
        shopId,
        verificationStatus: nextVerifStatus,
        shop: {
          id: shopId,
          verificationStatus: nextVerifStatus,
        },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث حالة التوثيق.' });
    }
  }
);

saghaAdminRouter.put(
  '/shops/:id',
  requirePermission('al_sagha', 'edit'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const shopId = String(req.params.id || '').trim();
      const body = req.body || {};
      const adminReason = String(body.adminReason || body.reason || '').trim();

      if (!adminReason) {
        return res.status(400).json({
          success: false,
          error: 'يجب إدخال سبب التعديل الإداري (adminReason) لتوثيقه في سجل المراجعة.',
        });
      }

      const existing = db
        .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
        .get(shopId) as any;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
      }

      const nameAr = body.nameAr !== undefined ? String(body.nameAr).trim() : existing.name_ar;
      const nameEn =
        body.nameEn !== undefined ? (body.nameEn ? String(body.nameEn).trim() : null) : existing.name_en;
      const phone = body.phone !== undefined ? String(body.phone).trim() : existing.phone;
      const whatsapp =
        body.whatsapp !== undefined ? (body.whatsapp ? String(body.whatsapp).trim() : null) : existing.whatsapp;
      const addressDetail =
        body.addressDetail !== undefined
          ? body.addressDetail
            ? String(body.addressDetail).trim()
            : null
          : existing.address_detail;
      const isFeatured =
        body.isFeatured !== undefined ? (body.isFeatured ? 1 : 0) : Number(existing.is_featured || 0);
      const shopStatus =
        body.shopStatus && ['active', 'suspended', 'deleted'].includes(body.shopStatus)
          ? body.shopStatus
          : existing.shop_status;
      const governorateId =
        body.governorateId !== undefined ? Number(body.governorateId) : Number(existing.governorate_id);
      const cityId = body.cityId !== undefined ? Number(body.cityId) : Number(existing.city_id);
      const districtId =
        body.districtId !== undefined ? Number(body.districtId) : Number(existing.district_id);

      const locCheck = validateLocationHierarchy(db, governorateId, cityId, districtId);
      if (!locCheck.ok) {
        return res.status(400).json({ success: false, error: locCheck.error });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_shops
            SET name_ar = ?,
                name_en = ?,
                phone = ?,
                whatsapp = ?,
                address_detail = ?,
                is_featured = ?,
                shop_status = ?,
                governorate_id = ?,
                city_id = ?,
                district_id = ?,
                deleted_at = CASE WHEN ? = 'deleted' THEN ? ELSE deleted_at END,
                updated_at = ?
            WHERE id = ?
          `)
          .run(
            nameAr,
            nameEn,
            phone,
            whatsapp,
            addressDetail,
            isFeatured,
            shopStatus,
            governorateId,
            cityId,
            districtId,
            shopStatus,
            nowIso,
            nowIso,
            shopId
          );

        logSaghaModeration(txDb, {
          entityType: 'shop',
          entityId: shopId,
          action: 'admin_edit_shop',
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: adminReason,
          before: {
            name_ar: existing.name_ar,
            shop_status: existing.shop_status,
            is_featured: existing.is_featured,
          },
          after: { name_ar: nameAr, shop_status: shopStatus, is_featured: isFeatured },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'admin_edit_shop',
        targetId: shopId,
        previousValue: { nameAr: existing.name_ar, shopStatus: existing.shop_status, isFeatured: existing.is_featured },
        newValue: { nameAr, shopStatus, isFeatured },
        reason: adminReason,
        status: 'success',
      });

      return res.json({ success: true, shopId, shopStatus, isFeatured: Boolean(isFeatured) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تعديل بيانات المحل.' });
    }
  }
);

// ============================================================================
// 4. STORE SUBSCRIPTIONS, PLANS & SETTINGS (/api/admin/sagha/subscriptions, /plans, /settings)
// ============================================================================

saghaAdminRouter.get(
  '/subscriptions',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const statusFilter = String(req.query.status || 'all').trim().toLowerCase();
      const rows = db
        .prepare(`
          SELECT
            s.*,
            sh.name_ar AS shop_name_ar,
            sh.slug AS shop_slug,
            p.name_ar AS plan_name_ar,
            p.name_en AS plan_name_en,
            p.max_products,
            p.max_images_per_product
          FROM sagha_shop_subscriptions s
          JOIN sagha_shops sh ON sh.id = s.shop_id
          JOIN sagha_store_plans p ON p.id = s.plan_id
          ORDER BY s.created_at DESC
          LIMIT 200
        `)
        .all() as any[];

      let subscriptions = rows.map((r) => ({
        ...serializeSubscriptionRow(r),
        owner: getUserSummary(r.owner_user_id),
      }));

      if (statusFilter && statusFilter !== 'all') {
        subscriptions = subscriptions.filter((s) => s?.status === statusFilter);
      }

      return res.json({ success: true, subscriptions });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب اشتراكات المتاجر.' });
    }
  }
);

saghaAdminRouter.post(
  '/subscriptions/manage',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      if (!assertAnyAction(req, res, ['configure', 'approve'])) return;

      const db = getSaghaDb();
      const body = req.body || {};
      const action = String(body.action || '').trim().toLowerCase();
      const reason = String(body.reason || '').trim();
      const shopId = String(body.shopId || '').trim();
      const subscriptionId = body.subscriptionId ? String(body.subscriptionId).trim() : null;

      if (!['activate', 'extend', 'suspend', 'change_plan'].includes(action)) {
        return res.status(400).json({ success: false, error: 'إجراء إدارة الاشتراك غير صالح.' });
      }
      if (!reason) {
        return res.status(400).json({
          success: false,
          error: 'يجب كتابة سبب الإجراء الإداري لتوثيقه في سجل المراجعة.',
        });
      }

      const shop = shopId
        ? (db.prepare('SELECT * FROM sagha_shops WHERE id = ? LIMIT 1').get(shopId) as any)
        : subscriptionId
        ? (db
            .prepare(
              'SELECT sh.* FROM sagha_shops sh JOIN sagha_shop_subscriptions s ON s.shop_id = sh.id WHERE s.id = ? LIMIT 1'
            )
            .get(subscriptionId) as any)
        : null;

      if (!shop) {
        return res.status(404).json({ success: false, error: 'المحل المستهدف غير موجود.' });
      }

      const rawPlanId = String(body.planId || 'plan_sagha_standard').trim();
      const plan =
        (db
          .prepare('SELECT * FROM sagha_store_plans WHERE id = ? OR code = ? LIMIT 1')
          .get(rawPlanId, rawPlanId) as any) ||
        (db.prepare('SELECT * FROM sagha_store_plans ORDER BY updated_at DESC LIMIT 1').get() as any);

      if (!plan) {
        return res.status(400).json({ success: false, error: 'باقة المتجر غير موجودة.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();

      const targetSubId = runInSaghaTransaction((txDb) => {
        const existingSub = subscriptionId
          ? (txDb.prepare('SELECT * FROM sagha_shop_subscriptions WHERE id = ? LIMIT 1').get(subscriptionId) as any)
          : getActiveShopSubscription(txDb, shop.id, nowIso) ||
            (txDb
              .prepare('SELECT * FROM sagha_shop_subscriptions WHERE shop_id = ? ORDER BY created_at DESC LIMIT 1')
              .get(shop.id) as any);

        let resultSubId = existingSub?.id as string | undefined;

        if (action === 'activate') {
          const period = body.billingPeriod === 'annual' ? 'annual' : body.billingPeriod === 'trial' ? 'trial' : 'monthly';
          const days =
            Number(body.extendDays) > 0
              ? Number(body.extendDays)
              : period === 'annual'
              ? 365
              : period === 'trial'
              ? Math.max(7, Number(plan.trial_days || 14))
              : 30;
          const expiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
          const subStatus = period === 'trial' ? 'trial' : 'active';
          const amountEgp =
            period === 'trial'
              ? 0
              : period === 'annual'
              ? Number(plan.annual_price_egp)
              : Number(plan.monthly_price_egp);

          if (existingSub && existingSub.status === 'pending_payment') {
            resultSubId = existingSub.id;
            txDb
              .prepare(`
                UPDATE sagha_shop_subscriptions
                SET plan_id = ?, billing_period = ?, amount_egp = ?, status = ?,
                    starts_at = ?, expires_at = ?, expiry_warned_at = NULL, activated_by = ?, admin_reason = ?, updated_at = ?
                WHERE id = ?
              `)
              .run(
                plan.id,
                period,
                amountEgp,
                subStatus,
                nowIso,
                expiresAt,
                actor.email,
                reason,
                nowIso,
                resultSubId
              );
          } else {
            resultSubId = `ssub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            txDb
              .prepare(`
                INSERT INTO sagha_shop_subscriptions (
                  id, shop_id, owner_user_id, plan_id, billing_period,
                  amount_egp, currency, status, starts_at, expires_at,
                  payment_reference, gateway, activated_by, admin_reason, created_at, updated_at, expiry_warned_at
                ) VALUES (?, ?, ?, ?, ?, ?, 'EGP', ?, ?, ?, NULL, 'admin_manual', ?, ?, ?, ?, NULL)
              `)
              .run(
                resultSubId,
                shop.id,
                shop.owner_user_id,
                plan.id,
                period,
                amountEgp,
                subStatus,
                nowIso,
                expiresAt,
                actor.email,
                reason,
                nowIso,
                nowIso
              );
          }
        } else if (action === 'extend') {
          const days = Math.max(1, Math.min(730, Number(body.extendDays) || 30));
          if (existingSub) {
            resultSubId = existingSub.id;
            const baseMs =
              existingSub.expires_at && Date.parse(existingSub.expires_at) > Date.now()
                ? Date.parse(existingSub.expires_at)
                : Date.now();
            const newExpiresAt = new Date(baseMs + days * 86_400_000).toISOString();
            txDb
              .prepare(`
                UPDATE sagha_shop_subscriptions
                SET status = 'active',
                    starts_at = COALESCE(starts_at, ?),
                    expires_at = ?,
                    expiry_warned_at = NULL,
                    activated_by = ?,
                    admin_reason = ?,
                    updated_at = ?
                WHERE id = ?
              `)
              .run(nowIso, newExpiresAt, actor.email, reason, nowIso, resultSubId);
          } else {
            resultSubId = `ssub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
            const newExpiresAt = new Date(Date.now() + days * 86_400_000).toISOString();
            txDb
              .prepare(`
                INSERT INTO sagha_shop_subscriptions (
                  id, shop_id, owner_user_id, plan_id, billing_period,
                  amount_egp, currency, status, starts_at, expires_at,
                  payment_reference, gateway, activated_by, admin_reason, created_at, updated_at, expiry_warned_at
                ) VALUES (?, ?, ?, ?, 'monthly', 0, 'EGP', 'active', ?, ?, NULL, 'admin_manual', ?, ?, ?, ?, NULL)
              `)
              .run(resultSubId, shop.id, shop.owner_user_id, plan.id, nowIso, newExpiresAt, actor.email, reason, nowIso, nowIso);
          }
        } else if (action === 'suspend') {
          if (!existingSub) {
            throw new Error('لا يوجد اشتراك حالي لتعليقه لهذا المحل.');
          }
          resultSubId = existingSub.id;
          txDb
            .prepare(`
              UPDATE sagha_shop_subscriptions
              SET status = 'suspended', admin_reason = ?, updated_at = ?
              WHERE id = ?
            `)
            .run(reason, nowIso, resultSubId);
        } else if (action === 'change_plan') {
          if (!existingSub) {
            throw new Error('لا يوجد اشتراك حالي لتغيير باقته.');
          }
          resultSubId = existingSub.id;
          txDb
            .prepare(`
              UPDATE sagha_shop_subscriptions
              SET plan_id = ?, admin_reason = ?, updated_at = ?
              WHERE id = ?
            `)
            .run(plan.id, reason, nowIso, resultSubId);
        }

        logSaghaModeration(txDb, {
          entityType: 'subscription',
          entityId: resultSubId || shop.id,
          action: `subscription_${action}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason,
          before: existingSub ? { status: existingSub.status, expires_at: existingSub.expires_at } : null,
          after: { action, planId: plan.id },
        });

        return resultSubId!;
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `subscription_${action}`,
        targetId: targetSubId,
        newValue: { shopId: shop.id, action, planId: plan.id },
        reason,
        status: 'success',
      });

      notifySaghaUser({
        userId: shop.owner_user_id,
        title: 'تحديث اشتراك متجر الصاغة',
        body:
          action === 'suspend'
            ? `تم تعليق اشتراك متجر "${shop.name_ar}": ${reason}`
            : `تم تحديث اشتراك متجر "${shop.name_ar}" بواسطة الإدارة (${reason}).`,
        link: `/al-sagha/shops/${shop.slug}`,
      });

      const updatedSub = db
        .prepare(`
          SELECT s.*, p.name_ar AS plan_name_ar, p.name_en AS plan_name_en, p.max_products, p.max_images_per_product
          FROM sagha_shop_subscriptions s
          JOIN sagha_store_plans p ON p.id = s.plan_id
          WHERE s.id = ?
          LIMIT 1
        `)
        .get(targetSubId) as any;

      return res.json({
        success: true,
        subscription: serializeSubscriptionRow(updatedSub),
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'تعذر تنفيذ إجراء الاشتراك.' });
    }
  }
);

saghaAdminRouter.get(
  '/plans',
  requirePermission('al_sagha', 'view'),
  (_req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const plans = (
        db.prepare('SELECT * FROM sagha_store_plans ORDER BY monthly_price_egp ASC').all() as any[]
      ).map(serializeStorePlanRow);
      const settings = getSaghaSettings(db);
      return res.json({ success: true, plans, settings });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب باقات الصاغة.' });
    }
  }
);

saghaAdminRouter.put(
  '/plans/:id',
  requirePermission('al_sagha', 'configure'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const planId = String(req.params.id || '').trim();
      const existing = db
        .prepare('SELECT * FROM sagha_store_plans WHERE id = ? OR code = ? LIMIT 1')
        .get(planId, planId) as any;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'الباقة غير موجودة.' });
      }

      const body = req.body || {};
      const nameAr = body.nameAr ?? body.name_ar ?? existing.name_ar;
      const nameEn = body.nameEn ?? body.name_en ?? existing.name_en;
      const monthlyPriceEgp = Number(
        body.monthlyPriceEgp ?? body.monthly_price_egp ?? existing.monthly_price_egp
      );
      const annualPriceEgp = Number(
        body.annualPriceEgp ?? body.annual_price_egp ?? existing.annual_price_egp
      );
      const launchDiscountPct = Math.max(
        0,
        Math.min(99, Number(body.launchDiscountPct ?? body.launch_discount_pct ?? existing.launch_discount_pct ?? 0))
      );
      const trialDays = Math.max(
        0,
        Math.min(90, Math.round(Number(body.trialDays ?? body.trial_days ?? existing.trial_days ?? 0)))
      );
      const maxProducts = Math.max(
        1,
        Math.min(5000, Math.round(Number(body.maxProducts ?? body.max_products ?? existing.max_products ?? 200)))
      );
      const maxImagesPerProduct = Math.max(
        1,
        Math.min(
          20,
          Math.round(Number(body.maxImagesPerProduct ?? body.max_images_per_product ?? existing.max_images_per_product ?? 8))
        )
      );
      const isActive =
        body.isActive !== undefined
          ? body.isActive
            ? 1
            : 0
          : body.is_active !== undefined
          ? body.is_active
            ? 1
            : 0
          : Number(existing.is_active ?? 1);
      const featuresJson = Array.isArray(body.features)
        ? JSON.stringify(body.features.map(String))
        : existing.features_json;

      if (!Number.isFinite(monthlyPriceEgp) || monthlyPriceEgp <= 0 || !Number.isFinite(annualPriceEgp) || annualPriceEgp <= 0) {
        return res.status(400).json({ success: false, error: 'أسعار الباقة الشهرية والسنوية يجب أن تكون أكبر من صفر.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_store_plans
            SET name_ar = ?,
                name_en = ?,
                monthly_price_egp = ?,
                annual_price_egp = ?,
                launch_discount_pct = ?,
                trial_days = ?,
                max_products = ?,
                max_images_per_product = ?,
                features_json = ?,
                is_active = ?,
                updated_at = ?
            WHERE id = ?
          `)
          .run(
            String(nameAr).trim(),
            String(nameEn).trim(),
            monthlyPriceEgp,
            annualPriceEgp,
            launchDiscountPct,
            trialDays,
            maxProducts,
            maxImagesPerProduct,
            featuresJson,
            isActive,
            nowIso,
            existing.id
          );

        logSaghaModeration(txDb, {
          entityType: 'plan',
          entityId: existing.id,
          action: 'update_store_plan',
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: body.reason || 'Updated store plan pricing/limits',
          before: serializeStorePlanRow(existing),
          after: { monthlyPriceEgp, annualPriceEgp, launchDiscountPct, trialDays, maxProducts, maxImagesPerProduct, isActive },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'update_store_plan',
        targetId: existing.id,
        previousValue: {
          monthlyPriceEgp: existing.monthly_price_egp,
          annualPriceEgp: existing.annual_price_egp,
        },
        newValue: {
          monthlyPriceEgp,
          annualPriceEgp,
          launchDiscountPct,
          trialDays,
          maxProducts,
          maxImagesPerProduct,
          isActive: Boolean(isActive),
        },
        reason: body.reason || 'Updated Al-Sagha store plan configuration',
        status: 'success',
      });

      const updated = db
        .prepare('SELECT * FROM sagha_store_plans WHERE id = ? LIMIT 1')
        .get(existing.id) as any;

      return res.json({ success: true, plan: serializeStorePlanRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث إعدادات الباقة.' });
    }
  }
);

saghaAdminRouter.get(
  '/settings',
  requirePermission('al_sagha', 'view'),
  (_req: Request, res: Response) => {
    try {
      return res.json({ success: true, settings: getSaghaSettings() });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب الإعدادات.' });
    }
  }
);

saghaAdminRouter.put(
  '/settings',
  requirePermission('al_sagha', 'configure'),
  (req: Request, res: Response) => {
    try {
      const actor = getActor(req);
      const before = getSaghaSettings();
      const updated = updateSaghaSettings(req.body || {}, actor.email);

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'update_sagha_settings',
        previousValue: before,
        newValue: updated,
        reason: req.body?.reason || 'Updated Al-Sagha platform, privacy, contact, and duration settings',
        status: 'success',
      });

      return res.json({ success: true, settings: updated });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر حفظ إعدادات الصاغة.' });
    }
  }
);

// ============================================================================
// 5. PRODUCTS, CATEGORIES, REPORTS, LIFECYCLE, AUDIT LOGS & BACKUP
// ============================================================================

saghaAdminRouter.get(
  '/products',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const liveGold = getLiveEgyptGoldSnapshot();
      const status = String(req.query.status || 'all').trim().toLowerCase();
      const q = String(req.query.q || '').trim().slice(0, 120);
      const page = Math.max(1, Number(req.query.page) || 1);
      const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
      const offset = (page - 1) * limit;

      const where: string[] = ['p.deleted_at IS NULL'];
      const params: any[] = [];

      if (status && status !== 'all') {
        where.push('p.moderation_status = ?');
        params.push(status);
      }
      if (q) {
        const like = `%${q}%`;
        where.push('(p.name_ar LIKE ? OR p.name_en LIKE ? OR sh.name_ar LIKE ? OR COALESCE(sh.store_name_ar, \'\') LIKE ?)');
        params.push(like, like, like, like);
      }

      const whereSql = `WHERE ${where.join(' AND ')}`;
      const total = Number(
        (
          db
            .prepare(
              `SELECT COUNT(*) AS c FROM sagha_shop_products p JOIN sagha_shops sh ON sh.id = p.shop_id ${whereSql}`
            )
            .get(...params) as any
        )?.c || 0
      );

      const rows = db
        .prepare(`
          SELECT
            p.*,
            sh.slug AS shop_slug,
            sh.store_slug AS shop_store_slug,
            sh.name_ar AS shop_name_ar,
            sh.name_en AS shop_name_en,
            sh.store_name_ar AS shop_store_name_ar,
            sh.store_name_en AS shop_store_name_en,
            sh.logo_url AS shop_logo_url,
            sh.phone AS shop_phone,
            sh.whatsapp AS shop_whatsapp,
            sh.verification_status AS shop_verification_status,
            c.slug AS category_slug,
            c.name_ar AS category_name_ar,
            c.name_en AS category_name_en,
            g.id AS gov_id,
            g.name_ar AS gov_name_ar,
            g.name_en AS gov_name_en,
            ci.name_ar AS city_name_ar,
            d.name_ar AS dist_name_ar
          FROM sagha_shop_products p
          JOIN sagha_shops sh ON sh.id = p.shop_id
          JOIN sagha_categories c ON c.id = p.category_id
          JOIN sagha_locations g ON g.id = sh.governorate_id
          JOIN sagha_locations ci ON ci.id = sh.city_id
          JOIN sagha_locations d ON d.id = sh.district_id
          ${whereSql}
          ORDER BY (p.moderation_status = 'pending_review') DESC, p.created_at DESC
          LIMIT ? OFFSET ?
        `)
        .all(...params, limit, offset) as any[];

      const products = rows.map((r) => {
        const imgs = db
          .prepare('SELECT * FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
          .all(r.id) as any[];
        return serializeProductRow(r, imgs, liveGold, {
          includePrivate: true,
          viewerAuthenticated: true,
          settings,
        });
      });

      return res.json({
        success: true,
        products,
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب منتجات المتاجر.' });
    }
  }
);

saghaAdminRouter.post(
  '/products/:id/moderate',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const action = String(req.body?.action || '').trim().toLowerCase();
      const reason = String(req.body?.reason || '').trim();

      if (!['approve', 'reject', 'suspend', 'delete'].includes(action)) {
        return res.status(400).json({ success: false, error: 'إجراء مراجعة المنتج غير صالح.' });
      }
      if (action === 'delete') {
        if (!assertAnyAction(req, res, ['delete'])) return;
      } else {
        if (!assertAnyAction(req, res, ['approve', 'edit'])) return;
      }

      const db = getSaghaDb();
      const productId = String(req.params.id || '').trim();
      const existing = db
        .prepare('SELECT * FROM sagha_shop_products WHERE id = ? AND deleted_at IS NULL LIMIT 1')
        .get(productId) as any;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'المنتج غير موجود.' });
      }

      const shop = db
        .prepare('SELECT id, owner_user_id, name_ar, slug, store_slug FROM sagha_shops WHERE id = ? LIMIT 1')
        .get(existing.shop_id) as any;

      const actor = getActor(req);
      const nowIso = new Date().toISOString();
      const nextModStatus =
        action === 'approve'
          ? 'approved'
          : action === 'reject'
          ? 'rejected'
          : 'suspended';
      const deletedAt = action === 'delete' ? nowIso : null;

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_shop_products
            SET moderation_status = ?,
                deleted_at = COALESCE(?, deleted_at),
                updated_at = ?
            WHERE id = ?
          `)
          .run(nextModStatus, deletedAt, nowIso, productId);

        logSaghaModeration(txDb, {
          entityType: 'product',
          entityId: productId,
          action: `product_${action}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: reason || undefined,
          before: { moderation_status: existing.moderation_status },
          after: { moderation_status: nextModStatus, deleted_at: deletedAt },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `product_${action}`,
        targetId: productId,
        previousValue: { moderationStatus: existing.moderation_status },
        newValue: { moderationStatus: nextModStatus },
        reason: reason || `Product ${action}`,
        status: 'success',
      });

      if (shop?.owner_user_id) {
        notifySaghaUser({
          userId: shop.owner_user_id,
          title:
            action === 'approve'
              ? 'تم اعتماد منتجك في متجر الصاغة'
              : 'تحديث مراجعة منتج في متجرك',
          body:
            action === 'approve'
              ? `تم اعتماد وعرض المنتج "${existing.name_ar}" في متجرك.`
              : `تم تحديث حالة المنتج "${existing.name_ar}" إلى (${nextModStatus})${reason ? `: ${reason}` : ''}.`,
          link: '/al-sagha/my-account',
        });
      }

      return res.json({ success: true, productId, moderationStatus: nextModStatus });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث حالة المنتج.' });
    }
  }
);

saghaAdminRouter.get(
  '/categories',
  requirePermission('al_sagha', 'view'),
  (_req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const categories = (
        db.prepare('SELECT * FROM sagha_categories ORDER BY sort_order ASC, id ASC').all() as any[]
      ).map(serializeCategoryRow);
      const locations = getLocationsHierarchy(db);
      return res.json({ success: true, categories, governorates: locations.governorates });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب الأقسام.' });
    }
  }
);

saghaAdminRouter.post(
  '/categories',
  requirePermission('al_sagha', 'configure'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const body = req.body || {};
      const nameAr = String(body.nameAr || body.name_ar || '').trim();
      const nameEn = String(body.nameEn || body.name_en || nameAr).trim();
      const scope = ['both', 'used', 'store', 'bullion'].includes(body.scope) ? body.scope : 'both';
      const icon = String(body.icon || 'Gem').trim().slice(0, 40);
      const sortOrder = Number(body.sortOrder ?? body.sort_order ?? 50) || 50;

      if (nameAr.length < 2) {
        return res.status(400).json({ success: false, error: 'اسم القسم بالعربية مطلوب.' });
      }

      const slug = generateUniqueSaghaSlug(db, 'sagha_categories', body.slug || nameEn || nameAr, 'cat');
      const id = body.id ? String(body.id).trim() : slug;

      db.prepare(`
        INSERT INTO sagha_categories (id, scope, slug, name_ar, name_en, icon, sort_order, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `).run(id, scope, slug, nameAr, nameEn, icon, sortOrder);

      const actor = getActor(req);
      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'create_category',
        targetId: id,
        newValue: { id, slug, nameAr, nameEn, scope },
        status: 'success',
      });

      const created = db.prepare('SELECT * FROM sagha_categories WHERE id = ?').get(id);
      return res.status(201).json({ success: true, category: serializeCategoryRow(created) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر إضافة القسم.' });
    }
  }
);

saghaAdminRouter.put(
  '/categories/:id',
  requirePermission('al_sagha', 'configure'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const catId = String(req.params.id || '').trim();
      const existing = db.prepare('SELECT * FROM sagha_categories WHERE id = ? LIMIT 1').get(catId) as any;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'القسم غير موجود.' });
      }

      const body = req.body || {};
      const nameAr = body.nameAr !== undefined ? String(body.nameAr).trim() : existing.name_ar;
      const nameEn = body.nameEn !== undefined ? String(body.nameEn).trim() : existing.name_en;
      const scope =
        body.scope && ['both', 'used', 'store', 'bullion'].includes(body.scope)
          ? body.scope
          : existing.scope;
      const icon = body.icon !== undefined ? String(body.icon).trim().slice(0, 40) : existing.icon;
      const sortOrder =
        body.sortOrder !== undefined ? Number(body.sortOrder) : Number(existing.sort_order || 0);
      const isActive =
        body.isActive !== undefined ? (body.isActive ? 1 : 0) : Number(existing.is_active ?? 1);

      db.prepare(`
        UPDATE sagha_categories
        SET name_ar = ?, name_en = ?, scope = ?, icon = ?, sort_order = ?, is_active = ?
        WHERE id = ?
      `).run(nameAr, nameEn, scope, icon, sortOrder, isActive, catId);

      const actor = getActor(req);
      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'update_category',
        targetId: catId,
        newValue: { nameAr, nameEn, scope, sortOrder, isActive },
        status: 'success',
      });

      const updated = db.prepare('SELECT * FROM sagha_categories WHERE id = ?').get(catId);
      return res.json({ success: true, category: serializeCategoryRow(updated) });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تعديل القسم.' });
    }
  }
);

saghaAdminRouter.get(
  '/reports',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const status = String(req.query.status || 'all').trim().toLowerCase();
      const whereSql = status && status !== 'all' ? 'WHERE status = ?' : '';
      const params = status && status !== 'all' ? [status] : [];

      const rows = db
        .prepare(`SELECT * FROM sagha_reports ${whereSql} ORDER BY created_at DESC LIMIT 200`)
        .all(...params) as any[];

      const reports = rows.map((r) => ({
        id: r.id,
        reporterUserId: r.reporter_user_id,
        reporter: r.reporter_user_id ? getUserSummary(r.reporter_user_id) : null,
        entityType: r.entity_type,
        entityId: r.entity_id,
        reason: r.reason,
        details: r.details,
        status: r.status,
        reviewedBy: r.reviewed_by,
        resolutionNote: r.resolution_note,
        reviewedAt: r.reviewed_at,
        createdAt: r.created_at,
      }));

      return res.json({ success: true, reports });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب البلاغات.' });
    }
  }
);

saghaAdminRouter.post(
  '/reports/:id/resolve',
  requirePermission('al_sagha', 'approve'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const reportId = String(req.params.id || '').trim();
      const status = String(req.body?.status || 'resolved').trim().toLowerCase();
      const resolutionNote = String(req.body?.resolutionNote || '').trim();
      const suspendTarget = Boolean(req.body?.suspendTarget);

      if (!['investigating', 'resolved', 'dismissed'].includes(status)) {
        return res.status(400).json({ success: false, error: 'حالة معالجة البلاغ غير صالحة.' });
      }

      const existing = db
        .prepare('SELECT * FROM sagha_reports WHERE id = ? LIMIT 1')
        .get(reportId) as any;
      if (!existing) {
        return res.status(404).json({ success: false, error: 'البلاغ غير موجود.' });
      }

      const actor = getActor(req);
      const nowIso = new Date().toISOString();
      let targetSuspended = false;

      runInSaghaTransaction((txDb) => {
        txDb
          .prepare(`
            UPDATE sagha_reports
            SET status = ?, reviewed_by = ?, resolution_note = ?, reviewed_at = ?
            WHERE id = ?
          `)
          .run(status, actor.email, resolutionNote || null, nowIso, reportId);

        if (suspendTarget) {
          const targetType = String(existing.entity_type || '').toLowerCase();
          const targetId = String(existing.entity_id || '').trim();
          const suspendReason = resolutionNote || `تم التعليق إثر مراجعة البلاغ #${reportId}`;

          if (targetType === 'listing') {
            const chg = txDb
              .prepare(`
                UPDATE sagha_used_listings
                SET status = 'suspended',
                    moderation_status = 'suspended',
                    rejection_reason = ?,
                    reviewed_by = ?,
                    reviewed_at = ?,
                    updated_at = ?
                WHERE id = ? OR slug = ?
              `)
              .run(suspendReason, actor.email, nowIso, nowIso, targetId, targetId);
            targetSuspended = Number(chg.changes) > 0;
          } else if (targetType === 'shop') {
            const chg = txDb
              .prepare(`
                UPDATE sagha_shops
                SET shop_status = 'suspended',
                    updated_at = ?
                WHERE id = ? OR slug = ? OR store_slug = ?
              `)
              .run(nowIso, targetId, targetId, targetId);
            targetSuspended = Number(chg.changes) > 0;
          } else if (targetType === 'store') {
            const chg = txDb
              .prepare(`
                UPDATE sagha_shops
                SET store_admin_suspended = 1,
                    updated_at = ?
                WHERE id = ? OR store_slug = ? OR slug = ?
              `)
              .run(nowIso, targetId, targetId, targetId);
            targetSuspended = Number(chg.changes) > 0;
          } else if (targetType === 'product') {
            const chg = txDb
              .prepare(`
                UPDATE sagha_shop_products
                SET moderation_status = 'suspended',
                    stock_status = 'hidden',
                    updated_at = ?
                WHERE id = ? OR slug = ?
              `)
              .run(nowIso, targetId, targetId);
            targetSuspended = Number(chg.changes) > 0;
          }

          if (targetSuspended) {
            logSaghaModeration(txDb, {
              entityType: targetType,
              entityId: targetId,
              action: 'report_suspend_target',
              moderatorId: actor.userId,
              moderatorEmail: actor.email,
              moderatorRole: actor.role,
              reason: suspendReason,
              before: { reportId },
              after: { suspended: true },
            });
          }
        }

        logSaghaModeration(txDb, {
          entityType: 'report',
          entityId: reportId,
          action: `report_${status}`,
          moderatorId: actor.userId,
          moderatorEmail: actor.email,
          moderatorRole: actor.role,
          reason: resolutionNote || undefined,
          before: { status: existing.status },
          after: { status, targetSuspended },
        });
      });

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: `report_${status}`,
        targetId: reportId,
        previousValue: { status: existing.status },
        newValue: { status, resolutionNote, suspendTarget, targetSuspended },
        reason: resolutionNote || `Report marked ${status}`,
        status: 'success',
      });

      notifySaghaAdmins({
        title: 'تحديث بلاغ في الصاغة',
        body: `تم تحديث البلاغ #${reportId} إلى (${status}) بواسطة ${actor.email}${targetSuspended ? ' مع تعليق العنصر المُبلّغ عنه' : ''}.`,
        link: '/admin',
      });

      if (existing.reporter_user_id) {
        notifySaghaUser({
          userId: existing.reporter_user_id,
          title: 'تحديث حالة بلاغك في الصاغة',
          body: resolutionNote
            ? `تحديث حالة بلاغك في الصاغة (${status}): ${resolutionNote}`
            : `تمت مراجعة بلاغك في الصاغة وتحديث حالته إلى (${status}).`,
          link: '/al-sagha',
        });
      }

      return res.json({ success: true, reportId, status, targetSuspended });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث حالة البلاغ.' });
    }
  }
);

saghaAdminRouter.post(
  '/lifecycle/run',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      if (!assertAnyAction(req, res, ['configure', 'approve'])) return;
      const actor = getActor(req);
      const result = runSaghaLifecycleSweep();

      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'run_lifecycle_sweep',
        newValue: result,
        reason: 'Manual execution of Al-Sagha expiry & renewal warning sweep',
        status: 'success',
      });

      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر تشغيل فحص دورة حياة الإعلانات والاشتراكات.' });
    }
  }
);

saghaAdminRouter.get(
  '/audit-logs',
  requirePermission('al_sagha', 'view'),
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const limit = Math.min(300, Math.max(10, Number(req.query.limit) || 100));
      const rows = db
        .prepare('SELECT * FROM sagha_moderation_logs ORDER BY created_at DESC LIMIT ?')
        .all(limit) as any[];

      const logs = rows.map((l) => {
        let before: any = null;
        let after: any = null;
        try {
          if (l.before_json) before = JSON.parse(l.before_json);
        } catch {}
        try {
          if (l.after_json) after = JSON.parse(l.after_json);
        } catch {}
        return {
          id: l.id,
          entityType: l.entity_type,
          entityId: l.entity_id,
          action: l.action,
          moderatorId: l.moderator_id,
          moderatorEmail: l.moderator_email,
          moderatorRole: l.moderator_role,
          reason: l.reason,
          before,
          after,
          createdAt: l.created_at,
        };
      });

      return res.json({ success: true, logs });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب سجل المراجعة.' });
    }
  }
);

saghaAdminRouter.post(
  '/backups/create',
  requirePermission('al_sagha', 'configure'),
  (req: Request, res: Response) => {
    try {
      const actor = getActor(req);
      const snap = createSaghaBackup();
      recordSaghaAudit({
        actorId: actor.userId,
        actorEmail: actor.email,
        actorRole: actor.role,
        module: 'al_sagha',
        action: 'create_sqlite_backup',
        newValue: { sizeBytes: snap.sizeBytes, createdAt: snap.createdAt },
        reason: 'Manual Al-Sagha SQLite online backup',
        status: 'success',
      });
      return res.json({
        success: true,
        backupFileName: snap.backupPath.split(/[\\/]/).pop(),
        sizeBytes: snap.sizeBytes,
        createdAt: snap.createdAt,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر إنشاء نسخة احتياطية.' });
    }
  }
);
