import crypto from 'crypto';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { requireAuth } from '../authRouter';
import { serverAuthService } from '../authService';
import { hasPermission, resolveUserRole } from '../masterAdmin/rbacMiddleware';
import { getUsdToEgpRate } from '../payments/liveGateways';
import { getSaghaDb, runInSaghaTransaction } from './db';
import {
  SaghaMediaError,
  savePrivateKycDocument,
  savePublicSaghaImage,
  streamPrivateKycDocument,
} from './mediaService';
import {
  SAGHA_SHOP_DISCLAIMER_AR,
  SAGHA_SHOP_DISCLAIMER_EN,
  VALID_SAGHA_GOLD_TYPES,
  VALID_SAGHA_KARATS,
  VALID_SAGHA_STOCK_STATUSES,
  countApprovedSaghaItemsForScope,
  generateUniqueSaghaSlug,
  getActiveShopSubscription,
  getGramPriceForKarat,
  getLiveEgyptGoldSnapshot,
  getLocationsHierarchy,
  getSaghaSettings,
  isSaghaStoreSlugAvailable,
  notifySaghaAdmins,
  resolveCategoryId,
  resolveLocationId,
  serializeCategoryRow,
  serializeListingRow,
  serializeProductRow,
  serializeShopRow,
  serializeStorePlanRow,
  serializeSubscriptionRow,
  serializeVerificationRow,
  slugifySaghaText,
  validateAndPriceSaghaStoreOrder,
  validateLocationHierarchy,
} from './saghaService';
import type {
  SaghaGoldType,
  SaghaSettingsConfig,
  SaghaStockStatus,
  StoredKycDocumentMeta,
} from './types';

export const saghaPublicRouter = Router();

function getClientIp(req: Request): string {
  const trustForwarded = process.env.TRUST_PROXY === 'true';
  const forwarded = trustForwarded ? req.headers['x-forwarded-for'] : undefined;
  const raw = Array.isArray(forwarded)
    ? forwarded[0]
    : typeof forwarded === 'string'
    ? forwarded.split(',')[0]
    : req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw || 'unknown').trim();
}

function createSaghaRateLimiter(opts: { windowMs: number; max: number; keyPrefix: string }) {
  const hits = new Map<string, number[]>();
  return (req: Request, res: Response, next: NextFunction) => {
    const now = Date.now();
    const actor = req.user?.userId || getClientIp(req);
    const key = `${opts.keyPrefix}:${actor}`;
    const recent = (hits.get(key) || []).filter((ts) => ts > now - opts.windowMs);
    if (recent.length >= opts.max) {
      const retryAfterSec = Math.max(1, Math.ceil((recent[0] + opts.windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        success: false,
        code: 'RATE_LIMITED',
        error: 'تم تجاوز الحد المسموح من الطلبات، يرجى الانتظار قليلاً والمحاولة مجدداً.',
        retryAfterSec,
      });
    }
    recent.push(now);
    hits.set(key, recent);
    if (hits.size > 4000) {
      for (const [k, list] of hits.entries()) {
        if (list.every((ts) => ts <= now - opts.windowMs)) hits.delete(k);
      }
    }
    return next();
  };
}

const uploadImageLimiter = createSaghaRateLimiter({
  windowMs: 5 * 60_000,
  max: 30,
  keyPrefix: 'sagha_upload',
});
const reportLimiter = createSaghaRateLimiter({
  windowMs: 10 * 60_000,
  max: 10,
  keyPrefix: 'sagha_report',
});
const analyticsLimiter = createSaghaRateLimiter({
  windowMs: 60_000,
  max: 120,
  keyPrefix: 'sagha_events',
});

function hasAdminSaghaView(req: Request): boolean {
  if (!req.user?.userId) return false;
  const liveUser = serverAuthService.getUserById(req.user.userId);
  if (!liveUser || liveUser.status !== 'active') return false;
  const role = resolveUserRole(liveUser, req.fbCustomClaims || null);
  return hasPermission(role, 'al_sagha', 'view');
}

function getViewerContext(req: Request, db: ReturnType<typeof getSaghaDb>) {
  return {
    viewerAuthenticated: Boolean(req.user?.userId),
    settings: getSaghaSettings(db),
  };
}

function sanitizeSearchQuery(raw: unknown): string {
  return String(raw || '')
    .replace(/[\u0000-\u001F]+/g, ' ')
    .trim()
    .slice(0, 120);
}

function clampPage(raw: unknown): number {
  return Math.min(500, Math.max(1, Math.floor(Number(raw) || 1)));
}

function clampLimit(raw: unknown, defaultLimit = 12): number {
  return Math.min(48, Math.max(1, Math.floor(Number(raw) || defaultLimit)));
}

function sanitizeImageUrlInput(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 600) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:') ||
    lower.endsWith('.svg')
  ) {
    return null;
  }
  if (trimmed.startsWith('/uploads/') || /^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function getSellerDisplayName(userId: string): string {
  const user = serverAuthService.getUserById(userId);
  if (!user) return 'عضو في الصاغة';
  return user.fullName || user.username || 'عضو في الصاغة';
}

const LISTING_SELECT_JOINS = `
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
`;

function buildShopsSelectSql(nowParamPlaceholder = '?') {
  return `
    SELECT
      sh.*,
      g.slug AS gov_slug,
      g.name_ar AS gov_name_ar,
      g.name_en AS gov_name_en,
      ci.slug AS city_slug,
      ci.name_ar AS city_name_ar,
      ci.name_en AS city_name_en,
      d.slug AS dist_slug,
      d.name_ar AS dist_name_ar,
      d.name_en AS dist_name_en,
      CASE
        WHEN sh.shop_status = 'active'
          AND COALESCE(sh.store_admin_suspended, 0) = 0
          AND EXISTS (
            SELECT 1 FROM sagha_shop_subscriptions sub
            WHERE sub.shop_id = sh.id
              AND sub.status IN ('active', 'trial')
              AND sub.expires_at IS NOT NULL
              AND sub.expires_at > ${nowParamPlaceholder}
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
      ) AS active_products_count
    FROM sagha_shops sh
    JOIN sagha_locations g ON g.id = sh.governorate_id
    JOIN sagha_locations ci ON ci.id = sh.city_id
    JOIN sagha_locations d ON d.id = sh.district_id
  `;
}

const PRODUCT_SELECT_JOINS = `
  SELECT
    p.*,
    sh.slug AS shop_slug,
    sh.store_slug AS shop_store_slug,
    sh.name_ar AS shop_name_ar,
    sh.name_en AS shop_name_en,
    sh.store_name_ar AS shop_store_name_ar,
    sh.store_name_en AS shop_store_name_en,
    sh.store_admin_suspended AS shop_store_admin_suspended,
    sh.logo_url AS shop_logo_url,
    sh.phone AS shop_phone,
    sh.whatsapp AS shop_whatsapp,
    sh.verification_status AS shop_verification_status,
    c.slug AS category_slug,
    c.name_ar AS category_name_ar,
    c.name_en AS category_name_en,
    c.scope AS category_scope,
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
`;

function loadImagesForListingIds(db: ReturnType<typeof getSaghaDb>, ids: string[]) {
  const map = new Map<string, any[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT * FROM sagha_listing_images WHERE listing_id IN (${placeholders}) ORDER BY is_primary DESC, sort_order ASC`
    )
    .all(...ids) as any[];
  for (const r of rows) {
    const arr = map.get(r.listing_id) || [];
    arr.push(r);
    map.set(r.listing_id, arr);
  }
  return map;
}

function loadImagesForProductIds(db: ReturnType<typeof getSaghaDb>, ids: string[]) {
  const map = new Map<string, any[]>();
  if (ids.length === 0) return map;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(
      `SELECT * FROM sagha_product_images WHERE product_id IN (${placeholders}) ORDER BY is_primary DESC, sort_order ASC`
    )
    .all(...ids) as any[];
  for (const r of rows) {
    const arr = map.get(r.product_id) || [];
    arr.push(r);
    map.set(r.product_id, arr);
  }
  return map;
}

function queryPublicListings(
  db: ReturnType<typeof getSaghaDb>,
  query: Record<string, any>,
  liveGold: ReturnType<typeof getLiveEgyptGoldSnapshot>,
  viewerCtx?: { viewerAuthenticated?: boolean; settings?: SaghaSettingsConfig }
) {
  const settings = viewerCtx?.settings || getSaghaSettings(db);
  const viewerAuthenticated = Boolean(viewerCtx?.viewerAuthenticated);
  const nowIso = new Date().toISOString();
  const where: string[] = [
    "l.status = 'published'",
    "l.moderation_status = 'approved'",
    'l.deleted_at IS NULL',
    '(l.expires_at IS NULL OR l.expires_at > ?)',
  ];
  const params: any[] = [nowIso];

  const q = sanitizeSearchQuery(query.q);
  if (q) {
    const like = `%${q}%`;
    where.push(
      '(l.title LIKE ? OR l.description LIKE ? OR COALESCE(l.piece_type, \'\') LIKE ? OR g.name_ar LIKE ? OR ci.name_ar LIKE ? OR d.name_ar LIKE ?)'
    );
    params.push(like, like, like, like, like, like);
  }

  const catId = resolveCategoryId(db, query.category || query.categoryId);
  if (catId) {
    where.push('l.category_id = ?');
    params.push(catId);
  }

  const pieceType = String(query.pieceType || '').trim().slice(0, 80);
  if (pieceType && pieceType.toLowerCase() !== 'all') {
    where.push("LOWER(COALESCE(l.piece_type, '')) LIKE ?");
    params.push(`%${pieceType.toLowerCase()}%`);
  }

  if (query.karat && VALID_SAGHA_KARATS.has(Number(query.karat))) {
    where.push('l.karat = ?');
    params.push(Number(query.karat));
  }

  if (query.minWeight !== undefined && query.minWeight !== '' && Number(query.minWeight) > 0) {
    where.push('l.weight_grams >= ?');
    params.push(Number(query.minWeight));
  }
  if (query.maxWeight !== undefined && query.maxWeight !== '' && Number(query.maxWeight) > 0) {
    where.push('l.weight_grams <= ?');
    params.push(Number(query.maxWeight));
  }
  if (query.minPrice !== undefined && query.minPrice !== '' && Number(query.minPrice) > 0) {
    where.push('l.asking_price_egp >= ?');
    params.push(Number(query.minPrice));
  }
  if (query.maxPrice !== undefined && query.maxPrice !== '' && Number(query.maxPrice) > 0) {
    where.push('l.asking_price_egp <= ?');
    params.push(Number(query.maxPrice));
  }

  const govId = resolveLocationId(db, query.governorate || query.governorateId, 'governorate');
  if (govId !== null) {
    where.push('l.governorate_id = ?');
    params.push(govId);
  }
  const cityId = resolveLocationId(db, query.city || query.cityId, 'city');
  if (cityId !== null) {
    where.push('l.city_id = ?');
    params.push(cityId);
  }
  const distId = resolveLocationId(db, query.district || query.districtId, 'district');
  if (distId !== null) {
    where.push('l.district_id = ?');
    params.push(distId);
  }

  const cond = String(query.condition || '').trim().toLowerCase();
  if (cond && cond !== 'all' && cond !== 'used') {
    where.push('LOWER(l.item_condition) = ?');
    params.push(cond);
  }

  const sort = String(query.sort || 'newest').trim().toLowerCase();
  let orderBy = 'l.published_at DESC, l.created_at DESC';
  if (sort === 'price_asc') orderBy = 'l.asking_price_egp ASC, l.created_at DESC';
  else if (sort === 'price_desc') orderBy = 'l.asking_price_egp DESC, l.created_at DESC';
  else if (sort === 'weight_desc') orderBy = 'l.weight_grams DESC, l.created_at DESC';
  else if (sort === 'most_viewed') orderBy = 'l.views_count DESC, l.created_at DESC';

  const page = clampPage(query.page);
  const limit = clampLimit(query.limit, 12);
  const offset = (page - 1) * limit;

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM sagha_used_listings l
       JOIN sagha_locations g ON g.id = l.governorate_id
       JOIN sagha_locations ci ON ci.id = l.city_id
       JOIN sagha_locations d ON d.id = l.district_id
       ${whereSql}`
    )
    .get(...params) as { cnt: number };

  const total = Number(countRow?.cnt || 0);
  const rows = db
    .prepare(`${LISTING_SELECT_JOINS} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as any[];

  const imgMap = loadImagesForListingIds(
    db,
    rows.map((r) => r.id)
  );
  const listings = rows.map((r) => {
    r.seller_name = getSellerDisplayName(r.user_id);
    return serializeListingRow(r, imgMap.get(r.id) || [], liveGold, {
      isOwnerOrAdmin: false,
      viewerAuthenticated,
      settings,
    });
  });

  return {
    listings,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

function queryPublicShops(
  db: ReturnType<typeof getSaghaDb>,
  query: Record<string, any>,
  viewerCtx?: { viewerAuthenticated?: boolean; settings?: SaghaSettingsConfig }
) {
  const settings = viewerCtx?.settings || getSaghaSettings(db);
  const viewerAuthenticated = Boolean(viewerCtx?.viewerAuthenticated);
  const nowIso = new Date().toISOString();
  const where: string[] = ["sh.shop_status = 'active'", 'sh.deleted_at IS NULL'];
  const whereParams: any[] = [];

  const q = sanitizeSearchQuery(query.q);
  if (q) {
    const like = `%${q}%`;
    where.push(
      `(sh.name_ar LIKE ? OR sh.name_en LIKE ? OR COALESCE(sh.store_name_ar, '') LIKE ? OR COALESCE(sh.store_name_en, '') LIKE ? OR sh.description_ar LIKE ? OR COALESCE(sh.store_description_ar, '') LIKE ? OR g.name_ar LIKE ? OR ci.name_ar LIKE ? OR d.name_ar LIKE ?)`
    );
    whereParams.push(like, like, like, like, like, like, like, like, like);
  }

  const govId = resolveLocationId(db, query.governorate || query.governorateId, 'governorate');
  if (govId !== null) {
    where.push('sh.governorate_id = ?');
    whereParams.push(govId);
  }
  const cityId = resolveLocationId(db, query.city || query.cityId, 'city');
  if (cityId !== null) {
    where.push('sh.city_id = ?');
    whereParams.push(cityId);
  }
  const distId = resolveLocationId(db, query.district || query.districtId, 'district');
  if (distId !== null) {
    where.push('sh.district_id = ?');
    whereParams.push(distId);
  }

  const verifiedOnly = query.verifiedOnly === '1' || query.verifiedOnly === 'true' || query.verifiedOnly === true;
  if (verifiedOnly) {
    where.push("sh.verification_status = 'verified'");
  }

  const featuredOnly = query.featuredOnly === '1' || query.featuredOnly === 'true' || query.featuredOnly === true;
  if (featuredOnly) {
    where.push('sh.is_featured = 1');
  }

  const hasStore = query.hasStore === '1' || query.hasStore === 'true' || query.hasStore === true;
  if (hasStore) {
    where.push('COALESCE(sh.store_admin_suspended, 0) = 0');
    where.push(`
      EXISTS (
        SELECT 1 FROM sagha_shop_subscriptions sub
        WHERE sub.shop_id = sh.id
          AND sub.status IN ('active', 'trial')
          AND sub.expires_at IS NOT NULL
          AND sub.expires_at > ?
      )
    `);
    whereParams.push(nowIso);
  }

  const sort = String(query.sort || 'newest').trim().toLowerCase();
  let orderBy = "sh.is_featured DESC, (sh.verification_status = 'verified') DESC, sh.created_at DESC";
  if (sort === 'most_viewed') orderBy = 'sh.views_count DESC, sh.created_at DESC';
  else if (sort === 'newest') orderBy = 'sh.created_at DESC';

  const page = clampPage(query.page);
  const limit = clampLimit(query.limit, 12);
  const offset = (page - 1) * limit;

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM sagha_shops sh
       JOIN sagha_locations g ON g.id = sh.governorate_id
       JOIN sagha_locations ci ON ci.id = sh.city_id
       JOIN sagha_locations d ON d.id = sh.district_id
       ${whereSql}`
    )
    .get(...whereParams) as { cnt: number };

  const total = Number(countRow?.cnt || 0);
  const rows = db
    .prepare(`${buildShopsSelectSql('?')} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(nowIso, ...whereParams, limit, offset) as any[];

  const shops = rows.map((r) =>
    serializeShopRow(r, { includePrivate: false, viewerAuthenticated, settings })
  );

  return {
    shops,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

function queryPublicProducts(
  db: ReturnType<typeof getSaghaDb>,
  query: Record<string, any>,
  liveGold: ReturnType<typeof getLiveEgyptGoldSnapshot>,
  opts?: {
    bullionOnly?: boolean;
    shopId?: string;
    defaultSort?: string;
    allowPreviewInactiveStore?: boolean;
    viewerAuthenticated?: boolean;
    settings?: SaghaSettingsConfig;
  }
) {
  const settings = opts?.settings || getSaghaSettings(db);
  const viewerAuthenticated = Boolean(opts?.viewerAuthenticated);
  const nowIso = new Date().toISOString();
  const where: string[] = [
    'p.deleted_at IS NULL',
    "p.moderation_status = 'approved'",
    "p.stock_status != 'hidden'",
    'sh.deleted_at IS NULL',
  ];
  const params: any[] = [];

  if (!opts?.allowPreviewInactiveStore) {
    where.push("sh.shop_status = 'active'");
    where.push('COALESCE(sh.store_admin_suspended, 0) = 0');
    where.push(`EXISTS (
      SELECT 1 FROM sagha_shop_subscriptions sub
      WHERE sub.shop_id = sh.id
        AND sub.status IN ('active', 'trial')
        AND sub.expires_at IS NOT NULL
        AND sub.expires_at > ?
    )`);
    params.push(nowIso);
  }

  if (opts?.shopId) {
    where.push('p.shop_id = ?');
    params.push(opts.shopId);
  }

  if (opts?.bullionOnly) {
    where.push("(c.id IN ('bullion', 'gold-coins') OR c.scope = 'bullion' OR p.gold_type IN ('bullion_24k', 'gold_coin'))");
  }

  const q = sanitizeSearchQuery(query.q);
  if (q) {
    const like = `%${q}%`;
    where.push(
      "(p.name_ar LIKE ? OR p.name_en LIKE ? OR p.description_ar LIKE ? OR p.brand_or_mint LIKE ? OR COALESCE(p.piece_type, '') LIKE ? OR sh.name_ar LIKE ? OR COALESCE(sh.store_name_ar, '') LIKE ?)"
    );
    params.push(like, like, like, like, like, like, like);
  }

  const catId = resolveCategoryId(db, query.category || query.categoryId);
  if (catId) {
    where.push('p.category_id = ?');
    params.push(catId);
  }

  const pieceType = String(query.pieceType || '').trim().slice(0, 80);
  if (pieceType && pieceType.toLowerCase() !== 'all') {
    where.push("LOWER(COALESCE(p.piece_type, '')) LIKE ?");
    params.push(`%${pieceType.toLowerCase()}%`);
  }

  const goldType = String(query.goldType || '').trim().toLowerCase() as SaghaGoldType;
  if (goldType && VALID_SAGHA_GOLD_TYPES.has(goldType)) {
    where.push('p.gold_type = ?');
    params.push(goldType);
  }

  if (query.karat && VALID_SAGHA_KARATS.has(Number(query.karat))) {
    where.push('p.karat = ?');
    params.push(Number(query.karat));
  }

  if (query.minWeight !== undefined && query.minWeight !== '' && Number(query.minWeight) > 0) {
    where.push('p.weight_grams >= ?');
    params.push(Number(query.minWeight));
  }
  if (query.maxWeight !== undefined && query.maxWeight !== '' && Number(query.maxWeight) > 0) {
    where.push('p.weight_grams <= ?');
    params.push(Number(query.maxWeight));
  }
  if (query.minPrice !== undefined && query.minPrice !== '' && Number(query.minPrice) > 0) {
    where.push('p.final_price_egp >= ?');
    params.push(Number(query.minPrice));
  }
  if (query.maxPrice !== undefined && query.maxPrice !== '' && Number(query.maxPrice) > 0) {
    where.push('p.final_price_egp <= ?');
    params.push(Number(query.maxPrice));
  }

  const govId = resolveLocationId(db, query.governorate || query.governorateId, 'governorate');
  if (govId !== null) {
    where.push('sh.governorate_id = ?');
    params.push(govId);
  }
  const cityId = resolveLocationId(db, query.city || query.cityId, 'city');
  if (cityId !== null) {
    where.push('sh.city_id = ?');
    params.push(cityId);
  }
  const distId = resolveLocationId(db, query.district || query.districtId, 'district');
  if (distId !== null) {
    where.push('sh.district_id = ?');
    params.push(distId);
  }

  const verifiedOnly = query.verifiedOnly === '1' || query.verifiedOnly === 'true' || query.verifiedOnly === true;
  if (verifiedOnly) {
    where.push("sh.verification_status = 'verified'");
  }

  const inStockOnly = query.inStockOnly === '1' || query.inStockOnly === 'true' || query.inStockOnly === true;
  if (inStockOnly) {
    where.push("p.stock_status IN ('in_stock', 'made_to_order')");
  }

  const featuredOnly = query.featuredOnly === '1' || query.featuredOnly === 'true' || query.featuredOnly === true;
  if (featuredOnly) {
    where.push('COALESCE(p.is_featured, 0) = 1');
  }

  const sort = String(query.sort || opts?.defaultSort || 'newest').trim().toLowerCase();
  let orderBy = 'p.created_at DESC';
  if (sort === 'featured') {
    orderBy = 'COALESCE(p.is_featured, 0) DESC, COALESCE(p.sort_order, 0) ASC, p.created_at DESC';
  } else if (sort === 'price_asc') {
    orderBy = 'p.final_price_egp ASC, p.created_at DESC';
  } else if (sort === 'price_desc') {
    orderBy = 'p.final_price_egp DESC, p.created_at DESC';
  } else if (sort === 'weight_desc') {
    orderBy = 'p.weight_grams DESC, p.created_at DESC';
  } else if (sort === 'most_viewed') {
    orderBy = 'p.views_count DESC, p.created_at DESC';
  }

  const page = clampPage(query.page);
  const limit = clampLimit(query.limit, 12);
  const offset = (page - 1) * limit;

  const whereSql = `WHERE ${where.join(' AND ')}`;
  const countRow = db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM sagha_shop_products p
       JOIN sagha_shops sh ON sh.id = p.shop_id
       JOIN sagha_categories c ON c.id = p.category_id
       ${whereSql}`
    )
    .get(...params) as { cnt: number };

  const total = Number(countRow?.cnt || 0);
  const rows = db
    .prepare(`${PRODUCT_SELECT_JOINS} ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
    .all(...params, limit, offset) as any[];

  const imgMap = loadImagesForProductIds(
    db,
    rows.map((r) => r.id)
  );
  const products = rows.map((r) =>
    serializeProductRow(r, imgMap.get(r.id) || [], liveGold, {
      includePrivate: false,
      viewerAuthenticated,
      settings,
    })
  );

  return {
    products,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// ============================================================================
// 1. BOOTSTRAP, HOME, UNIFIED SEARCH & LOCAL LANDING ROUTES
// ============================================================================

saghaPublicRouter.get('/bootstrap', (_req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const categories = (
      db
        .prepare('SELECT * FROM sagha_categories WHERE is_active = 1 ORDER BY sort_order ASC, id ASC')
        .all() as any[]
    ).map(serializeCategoryRow);

    const { locations, governorates, locationsTree } = getLocationsHierarchy(db);
    const storePlans = (
      db.prepare('SELECT * FROM sagha_store_plans WHERE is_active = 1 ORDER BY monthly_price_egp ASC').all() as any[]
    ).map(serializeStorePlanRow);

    const settings = getSaghaSettings(db);
    const liveGold = getLiveEgyptGoldSnapshot();

    return res.json({
      success: true,
      categories,
      governorates,
      locations,
      locationsTree,
      storePlans,
      settings,
      liveGold: {
        available: liveGold.available,
        k24: liveGold.k24,
        k22: liveGold.k22,
        k21: liveGold.k21,
        k18: liveGold.k18,
        k14: liveGold.k14,
        pound: liveGold.pound,
        ounceUsd: liveGold.ounceUsd,
        egpRate: liveGold.egpRate,
        updatedAt: liveGold.updatedAt,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحميل بيانات الصاغة الأساسية.' });
  }
});

saghaPublicRouter.get('/home', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const nowIso = new Date().toISOString();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);

    const latestListings = queryPublicListings(db, { limit: 8, page: 1, sort: 'newest' }, liveGold, viewerCtx).listings;
    const featuredShops = queryPublicShops(db, { featuredOnly: true, limit: 6, page: 1 }, viewerCtx).shops;
    const verifiedShops = queryPublicShops(db, { verifiedOnly: true, limit: 8, page: 1 }, viewerCtx).shops;
    const latestShops = queryPublicShops(db, { limit: 8, page: 1 }, viewerCtx).shops;
    const activeStores = queryPublicShops(db, { hasStore: true, limit: 8, page: 1 }, viewerCtx).shops;
    const latestProducts = queryPublicProducts(db, { limit: 8, page: 1 }, liveGold, viewerCtx).products;
    const bullionProducts = queryPublicProducts(
      db,
      { limit: 8, page: 1 },
      liveGold,
      { ...viewerCtx, bullionOnly: true }
    ).products;

    const publishedListings = Number(
      (
        db
          .prepare(
            "SELECT COUNT(*) AS c FROM sagha_used_listings WHERE status = 'published' AND moderation_status = 'approved' AND deleted_at IS NULL AND (expires_at IS NULL OR expires_at > ?)"
          )
          .get(nowIso) as any
      )?.c || 0
    );
    const activeShops = Number(
      (
        db
          .prepare("SELECT COUNT(*) AS c FROM sagha_shops WHERE shop_status = 'active' AND deleted_at IS NULL")
          .get() as any
      )?.c || 0
    );
    const verifiedShopsCount = Number(
      (
        db
          .prepare(
            "SELECT COUNT(*) AS c FROM sagha_shops WHERE shop_status = 'active' AND deleted_at IS NULL AND verification_status = 'verified'"
          )
          .get() as any
      )?.c || 0
    );
    const activeStoresCount = Number(
      (
        db
          .prepare(`
            SELECT COUNT(DISTINCT sh.id) AS c
            FROM sagha_shops sh
            JOIN sagha_shop_subscriptions sub ON sub.shop_id = sh.id
            WHERE sh.shop_status = 'active'
              AND COALESCE(sh.store_admin_suspended, 0) = 0
              AND sh.deleted_at IS NULL
              AND sub.status IN ('active', 'trial')
              AND sub.expires_at IS NOT NULL
              AND sub.expires_at > ?
          `)
          .get(nowIso) as any
      )?.c || 0
    );

    return res.json({
      success: true,
      liveGold,
      settings: viewerCtx.settings,
      latestListings,
      featuredShops,
      verifiedShops,
      latestShops,
      activeStores,
      latestProducts,
      bullionProducts,
      stats: {
        publishedListings,
        activeShops,
        verifiedShops: verifiedShopsCount,
        activeStores: activeStoresCount,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحميل واجهة الصاغة.' });
  }
});

saghaPublicRouter.get('/search', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const tab = String(req.query.tab || 'all').trim().toLowerCase();
    const cond = String(req.query.condition || '').trim().toLowerCase();
    const page = clampPage(req.query.page);
    const limit = clampLimit(req.query.limit, 12);

    if (tab === 'listings' || tab === 'used' || tab === 'used-gold') {
      const { listings, pagination } = queryPublicListings(db, req.query, liveGold, viewerCtx);
      const items = listings.map((item) => ({ kind: 'listing', ...item }));
      return res.json({ success: true, items, listings, shops: [], products: [], pagination });
    }

    if (tab === 'shops') {
      const { shops, pagination } = queryPublicShops(db, req.query, viewerCtx);
      const items = shops.map((item) => ({ kind: 'shop', ...item }));
      return res.json({ success: true, items, listings: [], shops, products: [], pagination });
    }

    if (tab === 'stores') {
      const { shops, pagination } = queryPublicShops(db, { ...req.query, hasStore: true }, viewerCtx);
      const items = shops.map((item) => ({ kind: 'store', ...item }));
      return res.json({ success: true, items, listings: [], shops, products: [], pagination });
    }

    if (tab === 'products' || tab === 'bullion') {
      const { products, pagination } = queryPublicProducts(db, req.query, liveGold, {
        ...viewerCtx,
        bullionOnly: tab === 'bullion',
      });
      const items = products.map((item) => ({ kind: 'product', ...item }));
      return res.json({ success: true, items, listings: [], shops: [], products, pagination });
    }

    // Unified tab === 'all'
    const includeListings = cond !== 'new';
    const includeProducts = cond !== 'used';

    const listingsRes = includeListings
      ? queryPublicListings(db, { ...req.query, page, limit }, liveGold, viewerCtx)
      : { listings: [], pagination: { page, limit, total: 0, totalPages: 1 } };
    const shopsRes = queryPublicShops(db, { ...req.query, page, limit }, viewerCtx);
    const productsRes = includeProducts
      ? queryPublicProducts(db, { ...req.query, page, limit }, liveGold, viewerCtx)
      : { products: [], pagination: { page, limit, total: 0, totalPages: 1 } };

    const items = [
      ...listingsRes.listings.map((item) => ({ kind: 'listing', ...item })),
      ...productsRes.products.map((item) => ({ kind: 'product', ...item })),
      ...shopsRes.shops.map((item) => ({ kind: 'shop', ...item })),
    ];
    const total =
      listingsRes.pagination.total + productsRes.pagination.total + shopsRes.pagination.total;

    return res.json({
      success: true,
      items,
      listings: listingsRes.listings,
      shops: shopsRes.shops,
      products: productsRes.products,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تنفيذ البحث في الصاغة.' });
  }
});

// Local SEO Landing API (/api/sagha/location/:govSlug and /api/sagha/location/:govSlug/:citySlug)
function handleLocationLanding(req: Request, res: Response) {
  try {
    const db = getSaghaDb();
    const nowIso = new Date().toISOString();
    const govSlug = String(req.params.govSlug || '').trim().toLowerCase();
    const citySlug = req.params.citySlug ? String(req.params.citySlug).trim().toLowerCase() : null;

    if (!govSlug) {
      return res.status(404).json({ success: false, error: 'المحافظة غير موجودة.' });
    }

    const gov = db
      .prepare(
        "SELECT id, slug, name_ar, name_en FROM sagha_locations WHERE LOWER(slug) = ? AND level = 'governorate' AND is_active = 1 LIMIT 1"
      )
      .get(govSlug) as { id: number; slug: string; name_ar: string; name_en: string } | undefined;

    if (!gov) {
      return res.status(404).json({ success: false, error: 'المحافظة المطلوبة غير موجودة.' });
    }

    let city: { id: number; parent_id: number; slug: string; name_ar: string; name_en: string } | null = null;
    if (citySlug) {
      const foundCity = db
        .prepare(
          "SELECT id, parent_id, slug, name_ar, name_en FROM sagha_locations WHERE LOWER(slug) = ? AND parent_id = ? AND level = 'city' AND is_active = 1 LIMIT 1"
        )
        .get(citySlug, gov.id) as
        | { id: number; parent_id: number; slug: string; name_ar: string; name_en: string }
        | undefined;
      if (!foundCity) {
        return res.status(404).json({ success: false, error: 'المدينة المطلوبة غير موجودة في هذه المحافظة.' });
      }
      city = foundCity;
    }

    const counts = countApprovedSaghaItemsForScope(
      db,
      {
        governorateId: Number(gov.id),
        ...(city ? { cityId: Number(city.id) } : {}),
      },
      nowIso
    );

    if (counts.totalCount === 0) {
      return res.status(404).json({
        success: false,
        error: 'لا توجد إعلانات أو محلات معتمدة في هذه المنطقة حالياً.',
        totalItems: 0,
      });
    }

    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const scopeFilter: Record<string, any> = {
      ...req.query,
      governorateId: gov.id,
      ...(city ? { cityId: city.id } : {}),
      limit: clampLimit(req.query.limit, 24),
      page: clampPage(req.query.page),
    };

    const listingsRes = queryPublicListings(db, scopeFilter, liveGold, viewerCtx);
    const shopsRes = queryPublicShops(db, scopeFilter, viewerCtx);
    const storesRes = queryPublicShops(db, { ...scopeFilter, hasStore: true }, viewerCtx);

    return res.json({
      success: true,
      governorate: {
        id: Number(gov.id),
        slug: gov.slug,
        nameAr: gov.name_ar,
        nameEn: gov.name_en,
      },
      city: city
        ? {
            id: Number(city.id),
            parentId: Number(city.parent_id),
            slug: city.slug,
            nameAr: city.name_ar,
            nameEn: city.name_en,
          }
        : null,
      listings: listingsRes.listings,
      shops: shopsRes.shops,
      stores: storesRes.shops,
      totalItems: counts.totalCount,
      counts,
      liveGold,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحميل بيانات المنطقة.' });
  }
}

saghaPublicRouter.get('/location/:govSlug', handleLocationLanding);
saghaPublicRouter.get('/location/:govSlug/:citySlug', handleLocationLanding);

// ============================================================================
// 2. USED GOLD LISTINGS (/api/sagha/listings)
// ============================================================================

saghaPublicRouter.get('/listings', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const { listings, pagination } = queryPublicListings(db, req.query, liveGold, viewerCtx);
    return res.json({ success: true, listings, pagination });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب إعلانات الذهب المستعمل.' });
  }
});

saghaPublicRouter.get('/listings/mine', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;

    const rows = db
      .prepare(
        `${LISTING_SELECT_JOINS} WHERE l.user_id = ? AND l.deleted_at IS NULL ORDER BY l.created_at DESC`
      )
      .all(userId) as any[];

    const imgMap = loadImagesForListingIds(
      db,
      rows.map((r) => r.id)
    );
    const listings = rows.map((r) => {
      r.seller_name = getSellerDisplayName(r.user_id);
      return serializeListingRow(r, imgMap.get(r.id) || [], liveGold, {
        isOwnerOrAdmin: true,
        viewerAuthenticated: true,
        settings,
      });
    });

    return res.json({ success: true, listings });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب إعلاناتك.' });
  }
});

saghaPublicRouter.get('/listings/:slugOrId', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const slugOrId = String(req.params.slugOrId || '').trim();
    const nowIso = new Date().toISOString();

    const row = db
      .prepare(`${LISTING_SELECT_JOINS} WHERE (l.slug = ? OR l.id = ?) AND l.deleted_at IS NULL LIMIT 1`)
      .get(slugOrId, slugOrId) as any;

    if (!row) {
      return res.status(404).json({ success: false, error: 'الإعلان المطلوب غير موجود.' });
    }

    const isOwner = Boolean(req.user?.userId && req.user.userId === row.user_id);
    const isAdmin = hasAdminSaghaView(req);
    const isPubliclyVisible =
      row.status === 'published' &&
      row.moderation_status === 'approved' &&
      (!row.expires_at || row.expires_at > nowIso);

    if (!isPubliclyVisible && !isOwner && !isAdmin) {
      return res.status(404).json({ success: false, error: 'هذا الإعلان غير منشور أو قيد المراجعة.' });
    }

    const images = db
      .prepare('SELECT * FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(row.id) as any[];
    row.seller_name = getSellerDisplayName(row.user_id);

    const listing = serializeListingRow(row, images, liveGold, {
      isOwnerOrAdmin: isOwner || isAdmin,
      viewerAuthenticated: viewerCtx.viewerAuthenticated,
      settings: viewerCtx.settings,
    });

    const relatedRows = db
      .prepare(
        `${LISTING_SELECT_JOINS}
         WHERE l.id != ?
           AND l.status = 'published'
           AND l.moderation_status = 'approved'
           AND l.deleted_at IS NULL
           AND (l.expires_at IS NULL OR l.expires_at > ?)
           AND (l.category_id = ? OR l.governorate_id = ?)
         ORDER BY l.published_at DESC
         LIMIT 4`
      )
      .all(row.id, nowIso, row.category_id, row.governorate_id) as any[];
    const relImgMap = loadImagesForListingIds(
      db,
      relatedRows.map((r) => r.id)
    );
    const relatedListings = relatedRows.map((r) => {
      r.seller_name = getSellerDisplayName(r.user_id);
      return serializeListingRow(r, relImgMap.get(r.id) || [], liveGold, {
        isOwnerOrAdmin: false,
        viewerAuthenticated: viewerCtx.viewerAuthenticated,
        settings: viewerCtx.settings,
      });
    });

    return res.json({
      success: true,
      listing,
      relatedListings,
      isPreview: !isPubliclyVisible,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب تفاصيل الإعلان.' });
  }
});

saghaPublicRouter.post('/listings', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    if (!settings.enableUsedGold) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'قسم إعلانات الذهب المستعمل متوقف مؤقتاً من إعدادات المنصة.',
      });
    }

    const userId = req.user!.userId;
    const liveUser = serverAuthService.getUserById(userId);
    if (!liveUser || liveUser.status !== 'active') {
      return res.status(403).json({ success: false, error: 'يجب أن يكون الحساب نشطاً لإضافة إعلان.' });
    }

    const body = req.body || {};
    const saveAsDraft = Boolean(body.saveAsDraft);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const categoryId = String(body.categoryId || body.category_id || '').trim();
    const pieceType = body.pieceType ? String(body.pieceType).trim().slice(0, 80) : null;
    const karat = Number(body.karat);
    const weightGrams = Number(body.weightGrams ?? body.weight_grams);
    const askingPriceEgp = Number(body.askingPriceEgp ?? body.asking_price_egp);
    const makingFeeEgp = Math.max(0, Number(body.makingFeeEgp ?? body.making_fee_egp ?? 0) || 0);
    const itemCondition = String(body.itemCondition || body.item_condition || 'excellent').trim().slice(0, 40);
    const governorateId = Number(body.governorateId ?? body.governorate_id);
    const cityId = Number(body.cityId ?? body.city_id);
    const districtId = Number(body.districtId ?? body.district_id);
    const addressDetail = body.addressDetail ? String(body.addressDetail).trim().slice(0, 240) : null;
    const latitude = body.latitude !== undefined && body.latitude !== null && body.latitude !== '' ? Number(body.latitude) : null;
    const longitude = body.longitude !== undefined && body.longitude !== null && body.longitude !== '' ? Number(body.longitude) : null;
    const contactPhone = String(body.contactPhone || (liveUser as any).phone || '').trim().slice(0, 30);
    const contactWhatsapp = String(body.contactWhatsapp || contactPhone || '').trim().slice(0, 30);
    const showPhone =
      body.showPhone !== undefined
        ? body.showPhone === false || body.showPhone === 0
          ? 0
          : 1
        : settings.defaultShowPhone
        ? 1
        : 0;
    const showWhatsapp =
      body.showWhatsapp !== undefined
        ? body.showWhatsapp === false || body.showWhatsapp === 0
          ? 0
          : 1
        : settings.defaultShowWhatsapp
        ? 1
        : 0;

    // Profile completeness check
    const hasName = Boolean((liveUser.fullName && liveUser.fullName.trim()) || (liveUser.username && liveUser.username.trim()));
    if (!hasName || (!contactPhone && !contactWhatsapp)) {
      return res.status(400).json({
        success: false,
        error: 'يرجى استكمال الاسم ورقم الهاتف أو واتساب للتواصل قبل نشر الإعلان.',
      });
    }

    if (title.length < 5 || title.length > 140) {
      return res.status(400).json({ success: false, error: 'عنوان الإعلان يجب أن يكون بين 5 و140 حرفاً.' });
    }
    if (description.length < 10 || description.length > 4000) {
      return res.status(400).json({ success: false, error: 'وصف القطعة يجب أن يكون بين 10 و4000 حرف.' });
    }

    const catRow = db
      .prepare('SELECT id FROM sagha_categories WHERE id = ? AND is_active = 1 LIMIT 1')
      .get(categoryId) as { id: string } | undefined;
    if (!catRow) {
      return res.status(400).json({ success: false, error: 'يرجى اختيار قسم صحيح للقطعة الذهبية.' });
    }

    if (!VALID_SAGHA_KARATS.has(karat)) {
      return res.status(400).json({ success: false, error: 'عيار الذهب المحدد غير صالح (المسموح: 24, 22, 21, 18, 14, 12, 9).' });
    }
    if (!Number.isFinite(weightGrams) || weightGrams <= 0 || weightGrams > 50_000) {
      return res.status(400).json({ success: false, error: 'يرجى إدخال وزن صحيح بالجرام أكبر من صفر.' });
    }
    if (!Number.isFinite(askingPriceEgp) || askingPriceEgp <= 0) {
      return res.status(400).json({ success: false, error: 'يرجى إدخال السعر المطلوب بالجنيه المصري بشكل صحيح.' });
    }

    const locCheck = validateLocationHierarchy(db, governorateId, cityId, districtId);
    if (!locCheck.ok) {
      return res.status(400).json({ success: false, error: locCheck.error });
    }

    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length > settings.maxImagesPerListing) {
      return res.status(400).json({
        success: false,
        error: `الحد الأقصى لصور الإعلان هو ${settings.maxImagesPerListing} صور.`,
      });
    }

    const validImages: Array<{
      imageUrl: string;
      isPrimary: number;
      width: number | null;
      height: number | null;
      sizeBytes: number | null;
    }> = [];
    for (let i = 0; i < rawImages.length; i++) {
      const item = rawImages[i];
      const url = sanitizeImageUrlInput(typeof item === 'string' ? item : item?.imageUrl || item?.url);
      if (!url) {
        return res.status(400).json({ success: false, error: 'أحد روابط الصور المرفقة غير صالح.' });
      }
      validImages.push({
        imageUrl: url,
        isPrimary: item?.isPrimary ? 1 : 0,
        width: item?.width ? Number(item.width) : null,
        height: item?.height ? Number(item.height) : null,
        sizeBytes: item?.sizeBytes ? Number(item.sizeBytes) : null,
      });
    }

    if (!saveAsDraft && validImages.length < 1) {
      return res.status(400).json({
        success: false,
        error: 'يرجى إرفاق صورة واحدة حقيقية على الأقل للقطعة قبل إرسال الإعلان للمراجعة.',
      });
    }
    if (validImages.length > 0 && !validImages.some((im) => im.isPrimary === 1)) {
      validImages[0].isPrimary = 1;
    }

    const status = saveAsDraft ? 'draft' : 'pending_review';
    const moderationStatus = saveAsDraft ? 'not_submitted' : 'pending';
    const nowIso = new Date().toISOString();

    const createdId = runInSaghaTransaction((txDb) => {
      const id = `slst_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const slug = generateUniqueSaghaSlug(txDb, 'sagha_used_listings', `${title}-${karat}k`, 'gold-listing', true);

      txDb
        .prepare(`
          INSERT INTO sagha_used_listings (
            id, slug, user_id, title, description, category_id, piece_type,
            karat, weight_grams, asking_price_egp, making_fee_egp, item_condition,
            governorate_id, city_id, district_id, address_detail, latitude, longitude,
            contact_phone, contact_whatsapp, show_phone, show_whatsapp,
            status, moderation_status, renewals_count, expiry_warned_at, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?)
        `)
        .run(
          id,
          slug,
          userId,
          title,
          description,
          categoryId,
          pieceType,
          karat,
          weightGrams,
          askingPriceEgp,
          makingFeeEgp,
          itemCondition,
          governorateId,
          cityId,
          districtId,
          addressDetail,
          Number.isFinite(latitude) ? latitude : null,
          Number.isFinite(longitude) ? longitude : null,
          contactPhone || null,
          contactWhatsapp || null,
          showPhone,
          showWhatsapp,
          status,
          moderationStatus,
          nowIso,
          nowIso
        );

      const insImg = txDb.prepare(`
        INSERT INTO sagha_listing_images (
          id, listing_id, image_url, width, height, size_bytes, is_primary, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (let i = 0; i < validImages.length; i++) {
        const im = validImages[i];
        insImg.run(
          `slimg_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
          id,
          im.imageUrl,
          im.width,
          im.height,
          im.sizeBytes,
          im.isPrimary,
          i,
          nowIso
        );
      }

      return id;
    });

    const createdRow = db
      .prepare(`${LISTING_SELECT_JOINS} WHERE l.id = ? LIMIT 1`)
      .get(createdId) as any;
    const createdImgs = db
      .prepare('SELECT * FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(createdId) as any[];
    createdRow.seller_name = getSellerDisplayName(userId);

    return res.status(201).json({
      success: true,
      message: saveAsDraft
        ? 'تم حفظ الإعلان كمسودة بنجاح.'
        : 'تم إرسال إعلانك للمراجعة، وسيظهر في الصاغة فور اعتماده من الإدارة.',
      listing: serializeListingRow(createdRow, createdImgs, getLiveEgyptGoldSnapshot(), {
        isOwnerOrAdmin: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر إنشاء الإعلان.' });
  }
});

saghaPublicRouter.put('/listings/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    if (!settings.enableUsedGold) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'قسم إعلانات الذهب المستعمل متوقف مؤقتاً من إعدادات المنصة.',
      });
    }

    const userId = req.user!.userId;
    const listingId = String(req.params.id || '').trim();

    const existing = db
      .prepare('SELECT * FROM sagha_used_listings WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(listingId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'الإعلان غير موجود.' });
    }
    if (existing.user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بتعديل إعلان يخص مستخدماً آخر.' });
    }

    const body = req.body || {};
    const title = body.title !== undefined ? String(body.title).trim() : existing.title;
    const description = body.description !== undefined ? String(body.description).trim() : existing.description;
    const categoryId = body.categoryId !== undefined ? String(body.categoryId).trim() : existing.category_id;
    const pieceType =
      body.pieceType !== undefined ? (body.pieceType ? String(body.pieceType).trim().slice(0, 80) : null) : existing.piece_type;
    const karat = body.karat !== undefined ? Number(body.karat) : Number(existing.karat);
    const weightGrams =
      body.weightGrams !== undefined ? Number(body.weightGrams) : Number(existing.weight_grams);
    const askingPriceEgp =
      body.askingPriceEgp !== undefined ? Number(body.askingPriceEgp) : Number(existing.asking_price_egp);
    const makingFeeEgp =
      body.makingFeeEgp !== undefined ? Math.max(0, Number(body.makingFeeEgp) || 0) : Number(existing.making_fee_egp || 0);
    const itemCondition =
      body.itemCondition !== undefined ? String(body.itemCondition).trim().slice(0, 40) : existing.item_condition;
    const governorateId =
      body.governorateId !== undefined ? Number(body.governorateId) : Number(existing.governorate_id);
    const cityId = body.cityId !== undefined ? Number(body.cityId) : Number(existing.city_id);
    const districtId =
      body.districtId !== undefined ? Number(body.districtId) : Number(existing.district_id);
    const addressDetail =
      body.addressDetail !== undefined
        ? body.addressDetail
          ? String(body.addressDetail).trim().slice(0, 240)
          : null
        : existing.address_detail;
    const contactPhone =
      body.contactPhone !== undefined ? String(body.contactPhone || '').trim().slice(0, 30) : existing.contact_phone;
    const contactWhatsapp =
      body.contactWhatsapp !== undefined
        ? String(body.contactWhatsapp || '').trim().slice(0, 30)
        : existing.contact_whatsapp;
    const showPhone =
      body.showPhone !== undefined ? (body.showPhone === false || body.showPhone === 0 ? 0 : 1) : existing.show_phone;
    const showWhatsapp =
      body.showWhatsapp !== undefined
        ? body.showWhatsapp === false || body.showWhatsapp === 0
          ? 0
          : 1
        : existing.show_whatsapp;

    if (title.length < 5 || title.length > 140) {
      return res.status(400).json({ success: false, error: 'عنوان الإعلان يجب أن يكون بين 5 و140 حرفاً.' });
    }
    if (description.length < 10 || description.length > 4000) {
      return res.status(400).json({ success: false, error: 'وصف القطعة يجب أن يكون بين 10 و4000 حرف.' });
    }
    if (!VALID_SAGHA_KARATS.has(karat)) {
      return res.status(400).json({ success: false, error: 'عيار الذهب غير صالح.' });
    }
    if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
      return res.status(400).json({ success: false, error: 'الوزن غير صالح.' });
    }
    if (!Number.isFinite(askingPriceEgp) || askingPriceEgp <= 0) {
      return res.status(400).json({ success: false, error: 'السعر المطلوب غير صالح.' });
    }

    const catRow = db
      .prepare('SELECT id FROM sagha_categories WHERE id = ? AND is_active = 1 LIMIT 1')
      .get(categoryId) as { id: string } | undefined;
    if (!catRow) {
      return res.status(400).json({ success: false, error: 'القسم المحدد غير صالح.' });
    }

    const locCheck = validateLocationHierarchy(db, governorateId, cityId, districtId);
    if (!locCheck.ok) {
      return res.status(400).json({ success: false, error: locCheck.error });
    }

    let imagesChanged = false;
    let nextImages: Array<{
      imageUrl: string;
      isPrimary: number;
      width: number | null;
      height: number | null;
      sizeBytes: number | null;
    }> | null = null;

    if (Array.isArray(body.images)) {
      if (body.images.length > settings.maxImagesPerListing) {
        return res.status(400).json({
          success: false,
          error: `الحد الأقصى لصور الإعلان هو ${settings.maxImagesPerListing} صور.`,
        });
      }
      nextImages = [];
      for (const item of body.images) {
        const url = sanitizeImageUrlInput(typeof item === 'string' ? item : item?.imageUrl || item?.url);
        if (!url) {
          return res.status(400).json({ success: false, error: 'أحد روابط الصور غير صالح.' });
        }
        nextImages.push({
          imageUrl: url,
          isPrimary: item?.isPrimary ? 1 : 0,
          width: item?.width ? Number(item.width) : null,
          height: item?.height ? Number(item.height) : null,
          sizeBytes: item?.sizeBytes ? Number(item.sizeBytes) : null,
        });
      }
      if (existing.status !== 'draft' && nextImages.length < 1) {
        return res.status(400).json({ success: false, error: 'يجب إبقاء صورة واحدة على الأقل للإعلان.' });
      }
      if (nextImages.length > 0 && !nextImages.some((im) => im.isPrimary === 1)) {
        nextImages[0].isPrimary = 1;
      }

      const currentImgs = db
        .prepare('SELECT image_url FROM sagha_listing_images WHERE listing_id = ? ORDER BY sort_order ASC')
        .all(listingId) as Array<{ image_url: string }>;
      const oldSig = currentImgs.map((x) => x.image_url).join('|');
      const newSig = nextImages.map((x) => x.imageUrl).join('|');
      if (oldSig !== newSig) {
        imagesChanged = true;
      }
    }

    const materialChanged =
      title !== existing.title ||
      description !== existing.description ||
      categoryId !== existing.category_id ||
      karat !== Number(existing.karat) ||
      Math.abs(weightGrams - Number(existing.weight_grams)) > 0.0001 ||
      Math.abs(askingPriceEgp - Number(existing.asking_price_egp)) > 0.01 ||
      Math.abs(makingFeeEgp - Number(existing.making_fee_egp || 0)) > 0.01 ||
      imagesChanged;

    let nextStatus = existing.status;
    let nextModerationStatus = existing.moderation_status;
    let clearRejection = false;

    if (
      existing.status === 'changes_requested' ||
      (materialChanged &&
        ['published', 'approved', 'rejected', 'changes_requested'].includes(String(existing.status)))
    ) {
      nextStatus = 'pending_review';
      nextModerationStatus = 'pending';
      clearRejection = true;
    }

    const nowIso = new Date().toISOString();
    runInSaghaTransaction((txDb) => {
      txDb
        .prepare(`
          UPDATE sagha_used_listings
          SET title = ?,
              description = ?,
              category_id = ?,
              piece_type = ?,
              karat = ?,
              weight_grams = ?,
              asking_price_egp = ?,
              making_fee_egp = ?,
              item_condition = ?,
              governorate_id = ?,
              city_id = ?,
              district_id = ?,
              address_detail = ?,
              contact_phone = ?,
              contact_whatsapp = ?,
              show_phone = ?,
              show_whatsapp = ?,
              status = ?,
              moderation_status = ?,
              rejection_reason = CASE WHEN ? = 1 THEN NULL ELSE rejection_reason END,
              updated_at = ?
          WHERE id = ?
        `)
        .run(
          title,
          description,
          categoryId,
          pieceType,
          karat,
          weightGrams,
          askingPriceEgp,
          makingFeeEgp,
          itemCondition,
          governorateId,
          cityId,
          districtId,
          addressDetail,
          contactPhone || null,
          contactWhatsapp || null,
          showPhone,
          showWhatsapp,
          nextStatus,
          nextModerationStatus,
          clearRejection ? 1 : 0,
          nowIso,
          listingId
        );

      if (nextImages) {
        txDb.prepare('DELETE FROM sagha_listing_images WHERE listing_id = ?').run(listingId);
        const insImg = txDb.prepare(`
          INSERT INTO sagha_listing_images (
            id, listing_id, image_url, width, height, size_bytes, is_primary, sort_order, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `);
        for (let i = 0; i < nextImages.length; i++) {
          const im = nextImages[i];
          insImg.run(
            `slimg_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
            listingId,
            im.imageUrl,
            im.width,
            im.height,
            im.sizeBytes,
            im.isPrimary,
            i,
            nowIso
          );
        }
      }
    });

    const updatedRow = db
      .prepare(`${LISTING_SELECT_JOINS} WHERE l.id = ? LIMIT 1`)
      .get(listingId) as any;
    const updatedImgs = db
      .prepare('SELECT * FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(listingId) as any[];
    updatedRow.seller_name = getSellerDisplayName(userId);

    return res.json({
      success: true,
      requeuedForReview: nextStatus === 'pending_review' && existing.status !== 'pending_review',
      listing: serializeListingRow(updatedRow, updatedImgs, getLiveEgyptGoldSnapshot(), {
        isOwnerOrAdmin: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث الإعلان.' });
  }
});

saghaPublicRouter.post('/listings/:id/action', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const listingId = String(req.params.id || '').trim();
    const action = String(req.body?.action || '').trim().toLowerCase();

    const existing = db
      .prepare('SELECT * FROM sagha_used_listings WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(listingId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'الإعلان غير موجود.' });
    }
    if (existing.user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بتنفيذ هذا الإجراء.' });
    }

    if ((action === 'renew' || action === 'submit_review' || action === 'resume') && !settings.enableUsedGold) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'قسم إعلانات الذهب المستعمل متوقف مؤقتاً من إعدادات المنصة.',
      });
    }

    const nowIso = new Date().toISOString();
    let nextStatus = existing.status;
    let nextModStatus = existing.moderation_status;
    let nextRenewalsCount = Number(existing.renewals_count || 0);
    let nextExpiresAt = existing.expires_at;
    let resetExpiryWarn = false;

    if (action === 'mark_sold') {
      nextStatus = 'sold';
    } else if (action === 'pause') {
      if (existing.status !== 'published') {
        return res.status(400).json({ success: false, error: 'يمكن إيقاف الإعلانات المنشورة فقط مؤقتاً.' });
      }
      nextStatus = 'suspended';
    } else if (action === 'resume') {
      if (existing.moderation_status === 'suspended') {
        return res.status(403).json({
          success: false,
          error: 'تم تعليق هذا الإعلان بواسطة الإدارة ولا يمكن استئنافه ذاتياً.',
        });
      }
      const notExpired = !existing.expires_at || existing.expires_at > nowIso;
      if (existing.moderation_status === 'approved' && notExpired) {
        nextStatus = 'published';
      } else {
        nextStatus = 'pending_review';
        nextModStatus = 'pending';
      }
    } else if (action === 'renew') {
      if (existing.moderation_status === 'suspended') {
        return res.status(403).json({
          success: false,
          error: 'تم تعليق هذا الإعلان بواسطة الإدارة ولا يمكن تجديده ذاتياً.',
        });
      }
      if (nextRenewalsCount >= settings.maxListingRenewals) {
        return res.status(400).json({
          success: false,
          code: 'MAX_RENEWALS_REACHED',
          error: `لقد وصلت إلى الحد الأقصى المسموح لتجديد الإعلان (${settings.maxListingRenewals} مرات).`,
        });
      }
      nextRenewalsCount += 1;
      resetExpiryWarn = true;
      if (existing.moderation_status === 'approved' && ['expired', 'published'].includes(String(existing.status))) {
        const baseMs =
          existing.expires_at && Date.parse(existing.expires_at) > Date.now()
            ? Date.parse(existing.expires_at)
            : Date.now();
        nextExpiresAt = new Date(baseMs + settings.listingRenewalDays * 86_400_000).toISOString();
        nextStatus = 'published';
      } else {
        nextStatus = 'pending_review';
        nextModStatus = 'pending';
      }
    } else if (action === 'submit_review') {
      const imgCount = Number(
        (
          db
            .prepare('SELECT COUNT(*) AS c FROM sagha_listing_images WHERE listing_id = ?')
            .get(listingId) as any
        )?.c || 0
      );
      if (imgCount < 1) {
        return res.status(400).json({
          success: false,
          error: 'يرجى إرفاق صورة واحدة على الأقل قبل إرسال الإعلان للمراجعة.',
        });
      }
      nextStatus = 'pending_review';
      nextModStatus = 'pending';
    } else {
      return res.status(400).json({ success: false, error: 'الإجراء المطلوب غير مدعوم.' });
    }

    db.prepare(`
      UPDATE sagha_used_listings
      SET status = ?,
          moderation_status = ?,
          renewals_count = ?,
          expires_at = ?,
          expiry_warned_at = CASE WHEN ? = 1 THEN NULL ELSE expiry_warned_at END,
          updated_at = ?
      WHERE id = ?
    `).run(
      nextStatus,
      nextModStatus,
      nextRenewalsCount,
      nextExpiresAt,
      resetExpiryWarn ? 1 : 0,
      nowIso,
      listingId
    );

    const updatedRow = db
      .prepare(`${LISTING_SELECT_JOINS} WHERE l.id = ? LIMIT 1`)
      .get(listingId) as any;
    const updatedImgs = db
      .prepare('SELECT * FROM sagha_listing_images WHERE listing_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(listingId) as any[];
    updatedRow.seller_name = getSellerDisplayName(userId);

    return res.json({
      success: true,
      listing: serializeListingRow(updatedRow, updatedImgs, getLiveEgyptGoldSnapshot(), {
        isOwnerOrAdmin: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث حالة الإعلان.' });
  }
});

saghaPublicRouter.delete('/listings/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const userId = req.user!.userId;
    const listingId = String(req.params.id || '').trim();

    const existing = db
      .prepare('SELECT * FROM sagha_used_listings WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(listingId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'الإعلان غير موجود.' });
    }
    if (existing.user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بحذف إعلان مستخدم آخر.' });
    }

    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE sagha_used_listings
      SET deleted_at = ?, status = 'suspended', updated_at = ?
      WHERE id = ?
    `).run(nowIso, nowIso, listingId);

    return res.json({ success: true, message: 'تم حذف الإعلان بنجاح.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر حذف الإعلان.' });
  }
});

// ============================================================================
// 3. SHOPS DIRECTORY & PRIVATE KYC (/api/sagha/shops)
// ============================================================================

saghaPublicRouter.get('/shops', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const viewerCtx = getViewerContext(req, db);
    const { shops, pagination } = queryPublicShops(db, req.query, viewerCtx);
    return res.json({ success: true, shops, pagination });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب دليل محلات الذهب.' });
  }
});

saghaPublicRouter.get('/shops/mine', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const nowIso = new Date().toISOString();

    const rows = db
      .prepare(
        `${buildShopsSelectSql('?')} WHERE sh.owner_user_id = ? AND sh.deleted_at IS NULL ORDER BY sh.created_at DESC`
      )
      .all(nowIso, userId) as any[];

    const shops = rows.map((r) => {
      const serialized = serializeShopRow(r, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      });
      const gallery = (
        db
          .prepare('SELECT id, image_url, caption, sort_order FROM sagha_shop_gallery WHERE shop_id = ? ORDER BY sort_order ASC')
          .all(r.id) as any[]
      ).map((g) => ({
        id: g.id,
        imageUrl: g.image_url,
        caption: g.caption || null,
        sortOrder: Number(g.sort_order || 0),
      }));
      return { ...serialized, gallery };
    });

    const shopIds = rows.map((r) => r.id);
    let verifications: any[] = [];
    let subscriptions: any[] = [];

    if (shopIds.length > 0) {
      const placeholders = shopIds.map(() => '?').join(',');
      verifications = (
        db
          .prepare(
            `SELECT * FROM sagha_shop_verifications WHERE shop_id IN (${placeholders}) ORDER BY created_at DESC`
          )
          .all(...shopIds) as any[]
      ).map((v) => serializeVerificationRow(v, { isAdmin: false }));

      subscriptions = (
        db
          .prepare(`
            SELECT s.*, p.name_ar AS plan_name_ar, p.name_en AS plan_name_en, p.max_products, p.max_images_per_product
            FROM sagha_shop_subscriptions s
            JOIN sagha_store_plans p ON p.id = s.plan_id
            WHERE s.shop_id IN (${placeholders})
            ORDER BY s.created_at DESC
          `)
          .all(...shopIds) as any[]
      ).map(serializeSubscriptionRow);
    }

    return res.json({
      success: true,
      shops,
      verifications,
      subscriptions,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب بيانات محلاتك.' });
  }
});

saghaPublicRouter.get(
  '/shops/:shopId/verifications/:verificationId/documents/:docIndex',
  requireAuth,
  (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const shopId = String(req.params.shopId || '').trim();
      const verificationId = String(req.params.verificationId || '').trim();
      const docIndex = Number(req.params.docIndex);

      const shop = db
        .prepare('SELECT id, owner_user_id FROM sagha_shops WHERE id = ? LIMIT 1')
        .get(shopId) as { id: string; owner_user_id: string } | undefined;
      if (!shop) {
        return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
      }

      const isOwner = shop.owner_user_id === req.user!.userId;
      const isAdmin = hasAdminSaghaView(req);
      if (!isOwner && !isAdmin) {
        return res.status(403).json({ success: false, error: 'غير مصرح لك بالاطلاع على مستندات هذا المحل.' });
      }

      const verif = db
        .prepare('SELECT * FROM sagha_shop_verifications WHERE id = ? AND shop_id = ? LIMIT 1')
        .get(verificationId, shopId) as any;
      if (!verif) {
        return res.status(404).json({ success: false, error: 'طلب التوثيق غير موجود.' });
      }

      const docs: StoredKycDocumentMeta[] = JSON.parse(verif.documents_json || '[]');
      if (!Number.isInteger(docIndex) || docIndex < 0 || docIndex >= docs.length) {
        return res.status(404).json({ success: false, error: 'المستند المطلوب غير موجود.' });
      }

      return streamPrivateKycDocument(res, docs[docIndex]);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'تعذر قراءة المستند.' });
    }
  }
);

saghaPublicRouter.get('/shops/:slugOrId', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const viewerCtx = getViewerContext(req, db);
    const nowIso = new Date().toISOString();
    const slugOrId = String(req.params.slugOrId || '').trim();

    const row = db
      .prepare(`${buildShopsSelectSql('?')} WHERE (sh.slug = ? OR sh.store_slug = ? OR sh.id = ?) AND sh.deleted_at IS NULL LIMIT 1`)
      .get(nowIso, slugOrId, slugOrId, slugOrId) as any;

    if (!row) {
      return res.status(404).json({ success: false, error: 'صفحة المحل غير موجودة.' });
    }

    const isOwner = Boolean(req.user?.userId && req.user.userId === row.owner_user_id);
    const isAdmin = hasAdminSaghaView(req);
    if (row.shop_status !== 'active' && !isOwner && !isAdmin) {
      return res.status(404).json({ success: false, error: 'صفحة المحل غير متاحة حالياً.' });
    }

    const shop = serializeShopRow(row, {
      includePrivate: isOwner || isAdmin,
      viewerAuthenticated: viewerCtx.viewerAuthenticated,
      settings: viewerCtx.settings,
    });
    const gallery = (
      db
        .prepare('SELECT id, image_url, caption, sort_order FROM sagha_shop_gallery WHERE shop_id = ? ORDER BY sort_order ASC')
        .all(row.id) as any[]
    ).map((g) => ({
      id: g.id,
      imageUrl: g.image_url,
      caption: g.caption || null,
      sortOrder: Number(g.sort_order || 0),
    }));

    const activeSubRow = getActiveShopSubscription(db, row.id, nowIso);
    const hasActiveStore = Boolean(
      activeSubRow &&
        row.shop_status === 'active' &&
        Number(row.store_admin_suspended || 0) === 0
    );
    const activeSubscriptionSummary = activeSubRow ? serializeSubscriptionRow(activeSubRow) : null;

    const liveGold = getLiveEgyptGoldSnapshot();
    const storeProducts = hasActiveStore
      ? queryPublicProducts(
          db,
          { limit: 24, page: 1, sort: 'featured' },
          liveGold,
          { ...viewerCtx, shopId: row.id, defaultSort: 'featured' }
        ).products
      : [];

    return res.json({
      success: true,
      shop,
      gallery,
      hasActiveStore,
      storeStatus: shop.storeStatus,
      activeSubscriptionSummary: isOwner || isAdmin ? activeSubscriptionSummary : hasActiveStore ? {
        status: activeSubscriptionSummary?.status,
        expiresAt: activeSubscriptionSummary?.expiresAt,
      } : null,
      storeProducts,
      disclaimerAr: SAGHA_SHOP_DISCLAIMER_AR,
      disclaimerEn: SAGHA_SHOP_DISCLAIMER_EN,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب بيانات المحل.' });
  }
});

saghaPublicRouter.post('/shops', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    if (!settings.enableShopsDirectory) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'تسجيل محلات جديدة في الدليل متوقف مؤقتاً من إعدادات المنصة.',
      });
    }

    const userId = req.user!.userId;
    const body = req.body || {};

    const nameAr = String(body.nameAr || body.name_ar || '').trim();
    const nameEn = body.nameEn || body.name_en ? String(body.nameEn || body.name_en).trim().slice(0, 120) : null;
    const descriptionAr = body.descriptionAr ? String(body.descriptionAr).trim().slice(0, 3000) : null;
    const descriptionEn = body.descriptionEn ? String(body.descriptionEn).trim().slice(0, 3000) : null;
    const activityType = String(body.activityType || 'retail_jewelry').trim().slice(0, 60);
    const managerName = body.managerName ? String(body.managerName).trim().slice(0, 120) : null;
    const logoUrl = body.logoUrl ? sanitizeImageUrlInput(body.logoUrl) : null;
    const coverUrl = body.coverUrl ? sanitizeImageUrlInput(body.coverUrl) : null;
    const governorateId = Number(body.governorateId ?? body.governorate_id);
    const cityId = Number(body.cityId ?? body.city_id);
    const districtId = Number(body.districtId ?? body.district_id);
    const addressDetail = body.addressDetail ? String(body.addressDetail).trim().slice(0, 240) : null;
    const latitude = body.latitude !== undefined && body.latitude !== null && body.latitude !== '' ? Number(body.latitude) : null;
    const longitude = body.longitude !== undefined && body.longitude !== null && body.longitude !== '' ? Number(body.longitude) : null;
    const phone = String(body.phone || '').trim().slice(0, 30);
    const whatsapp = body.whatsapp ? String(body.whatsapp).trim().slice(0, 30) : null;

    if (nameAr.length < 3 || nameAr.length > 120) {
      return res.status(400).json({ success: false, error: 'اسم المحل بالعربية مطلوب (3 إلى 120 حرفاً).' });
    }
    if (phone.length < 7) {
      return res.status(400).json({ success: false, error: 'رقم هاتف المحل مطلوب وبصيغة صحيحة.' });
    }

    const locCheck = validateLocationHierarchy(db, governorateId, cityId, districtId);
    if (!locCheck.ok) {
      return res.status(400).json({ success: false, error: locCheck.error });
    }

    const rawGallery = Array.isArray(body.gallery) ? body.gallery : [];
    if (rawGallery.length > settings.maxShopGalleryImages) {
      return res.status(400).json({
        success: false,
        error: `الحد الأقصى لصور معرض المحل هو ${settings.maxShopGalleryImages} صورة.`,
      });
    }
    const cleanGallery: Array<{ imageUrl: string; caption: string | null }> = [];
    for (const g of rawGallery) {
      const url = sanitizeImageUrlInput(typeof g === 'string' ? g : g?.imageUrl || g?.url);
      if (!url) {
        return res.status(400).json({ success: false, error: 'أحد روابط صور معرض المحل غير صالح.' });
      }
      cleanGallery.push({
        imageUrl: url,
        caption: g?.caption ? String(g.caption).trim().slice(0, 140) : null,
      });
    }

    const businessHoursJson =
      body.businessHours && typeof body.businessHours === 'object'
        ? JSON.stringify(body.businessHours)
        : null;
    const socialLinksJson =
      body.socialLinks && typeof body.socialLinks === 'object'
        ? JSON.stringify(body.socialLinks)
        : null;

    const nowIso = new Date().toISOString();
    const createdId = runInSaghaTransaction((txDb) => {
      const id = `sshp_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const slug = generateUniqueSaghaSlug(txDb, 'sagha_shops', nameEn || nameAr, 'gold-shop');

      txDb
        .prepare(`
          INSERT INTO sagha_shops (
            id, owner_user_id, name_ar, name_en, slug,
            description_ar, description_en, activity_type, manager_name,
            logo_url, cover_url, governorate_id, city_id, district_id,
            address_detail, latitude, longitude, phone, whatsapp,
            business_hours_json, social_links_json,
            verification_status, shop_status, is_featured,
            created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'not_submitted', 'active', 0, ?, ?)
        `)
        .run(
          id,
          userId,
          nameAr,
          nameEn,
          slug,
          descriptionAr,
          descriptionEn,
          activityType,
          managerName,
          logoUrl,
          coverUrl,
          governorateId,
          cityId,
          districtId,
          addressDetail,
          Number.isFinite(latitude) ? latitude : null,
          Number.isFinite(longitude) ? longitude : null,
          phone,
          whatsapp,
          businessHoursJson,
          socialLinksJson,
          nowIso,
          nowIso
        );

      const insGal = txDb.prepare(`
        INSERT INTO sagha_shop_gallery (id, shop_id, image_url, caption, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (let i = 0; i < cleanGallery.length; i++) {
        insGal.run(
          `sgal_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
          id,
          cleanGallery[i].imageUrl,
          cleanGallery[i].caption,
          i,
          nowIso
        );
      }
      return id;
    });

    const createdRow = db
      .prepare(`${buildShopsSelectSql('?')} WHERE sh.id = ? LIMIT 1`)
      .get(nowIso, createdId) as any;

    return res.status(201).json({
      success: true,
      message: 'تم إنشاء صفحة المحل التعريفية مجاناً في دليل الصاغة.',
      shop: serializeShopRow(createdRow, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر إنشاء صفحة المحل.' });
  }
});

saghaPublicRouter.put('/shops/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const shopId = String(req.params.id || '').trim();

    const existing = db
      .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(shopId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
    }
    if (existing.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بتعديل محل لا تملكه.' });
    }

    const body = req.body || {};
    const nameAr = body.nameAr !== undefined ? String(body.nameAr).trim() : existing.name_ar;
    const nameEn =
      body.nameEn !== undefined
        ? body.nameEn
          ? String(body.nameEn).trim().slice(0, 120)
          : null
        : existing.name_en;
    const descriptionAr =
      body.descriptionAr !== undefined
        ? body.descriptionAr
          ? String(body.descriptionAr).trim().slice(0, 3000)
          : null
        : existing.description_ar;
    const descriptionEn =
      body.descriptionEn !== undefined
        ? body.descriptionEn
          ? String(body.descriptionEn).trim().slice(0, 3000)
          : null
        : existing.description_en;
    const activityType =
      body.activityType !== undefined ? String(body.activityType).trim().slice(0, 60) : existing.activity_type;
    const managerName =
      body.managerName !== undefined
        ? body.managerName
          ? String(body.managerName).trim().slice(0, 120)
          : null
        : existing.manager_name;
    const logoUrl =
      body.logoUrl !== undefined ? (body.logoUrl ? sanitizeImageUrlInput(body.logoUrl) : null) : existing.logo_url;
    const coverUrl =
      body.coverUrl !== undefined
        ? body.coverUrl
          ? sanitizeImageUrlInput(body.coverUrl)
          : null
        : existing.cover_url;
    const governorateId =
      body.governorateId !== undefined ? Number(body.governorateId) : Number(existing.governorate_id);
    const cityId = body.cityId !== undefined ? Number(body.cityId) : Number(existing.city_id);
    const districtId =
      body.districtId !== undefined ? Number(body.districtId) : Number(existing.district_id);
    const addressDetail =
      body.addressDetail !== undefined
        ? body.addressDetail
          ? String(body.addressDetail).trim().slice(0, 240)
          : null
        : existing.address_detail;
    const phone = body.phone !== undefined ? String(body.phone).trim().slice(0, 30) : existing.phone;
    const whatsapp =
      body.whatsapp !== undefined
        ? body.whatsapp
          ? String(body.whatsapp).trim().slice(0, 30)
          : null
        : existing.whatsapp;

    if (nameAr.length < 3 || nameAr.length > 120) {
      return res.status(400).json({ success: false, error: 'اسم المحل بالعربية غير صالح.' });
    }
    if (phone.length < 7) {
      return res.status(400).json({ success: false, error: 'رقم هاتف المحل غير صالح.' });
    }

    const locCheck = validateLocationHierarchy(db, governorateId, cityId, districtId);
    if (!locCheck.ok) {
      return res.status(400).json({ success: false, error: locCheck.error });
    }

    let nextGallery: Array<{ imageUrl: string; caption: string | null }> | null = null;
    if (Array.isArray(body.gallery)) {
      if (body.gallery.length > settings.maxShopGalleryImages) {
        return res.status(400).json({
          success: false,
          error: `الحد الأقصى لصور المعرض هو ${settings.maxShopGalleryImages} صورة.`,
        });
      }
      nextGallery = [];
      for (const g of body.gallery) {
        const url = sanitizeImageUrlInput(typeof g === 'string' ? g : g?.imageUrl || g?.url);
        if (!url) {
          return res.status(400).json({ success: false, error: 'أحد روابط صور المعرض غير صالح.' });
        }
        nextGallery.push({
          imageUrl: url,
          caption: g?.caption ? String(g.caption).trim().slice(0, 140) : null,
        });
      }
    }

    const businessHoursJson =
      body.businessHours !== undefined
        ? body.businessHours && typeof body.businessHours === 'object'
          ? JSON.stringify(body.businessHours)
          : null
        : existing.business_hours_json;
    const socialLinksJson =
      body.socialLinks !== undefined
        ? body.socialLinks && typeof body.socialLinks === 'object'
          ? JSON.stringify(body.socialLinks)
          : null
        : existing.social_links_json;

    const nowIso = new Date().toISOString();
    runInSaghaTransaction((txDb) => {
      txDb
        .prepare(`
          UPDATE sagha_shops
          SET name_ar = ?,
              name_en = ?,
              description_ar = ?,
              description_en = ?,
              activity_type = ?,
              manager_name = ?,
              logo_url = ?,
              cover_url = ?,
              governorate_id = ?,
              city_id = ?,
              district_id = ?,
              address_detail = ?,
              phone = ?,
              whatsapp = ?,
              business_hours_json = ?,
              social_links_json = ?,
              updated_at = ?
          WHERE id = ?
        `)
        .run(
          nameAr,
          nameEn,
          descriptionAr,
          descriptionEn,
          activityType,
          managerName,
          logoUrl,
          coverUrl,
          governorateId,
          cityId,
          districtId,
          addressDetail,
          phone,
          whatsapp,
          businessHoursJson,
          socialLinksJson,
          nowIso,
          shopId
        );

      if (nextGallery) {
        txDb.prepare('DELETE FROM sagha_shop_gallery WHERE shop_id = ?').run(shopId);
        const insGal = txDb.prepare(`
          INSERT INTO sagha_shop_gallery (id, shop_id, image_url, caption, sort_order, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (let i = 0; i < nextGallery.length; i++) {
          insGal.run(
            `sgal_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
            shopId,
            nextGallery[i].imageUrl,
            nextGallery[i].caption,
            i,
            nowIso
          );
        }
      }
    });

    const updatedRow = db
      .prepare(`${buildShopsSelectSql('?')} WHERE sh.id = ? LIMIT 1`)
      .get(nowIso, shopId) as any;

    return res.json({
      success: true,
      shop: serializeShopRow(updatedRow, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث بيانات المحل.' });
  }
});

saghaPublicRouter.post('/shops/:id/verification', requireAuth, async (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const shopId = String(req.params.id || '').trim();

    const shop = db
      .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(shopId) as any;
    if (!shop) {
      return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
    }
    if (shop.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بتقديم طلب توثيق لمحل لا تملكه.' });
    }

    const docsInput = Array.isArray(req.body?.documents) ? req.body.documents : [];
    const notes = req.body?.notes ? String(req.body.notes).trim().slice(0, 1000) : null;

    if (docsInput.length < 1 || docsInput.length > settings.maxKycDocs) {
      return res.status(400).json({
        success: false,
        error: `يرجى إرفاق مستند واحد على الأقل وبحد أقصى ${settings.maxKycDocs} مستندات رسمية.`,
      });
    }

    const storedDocs: StoredKycDocumentMeta[] = [];
    for (let i = 0; i < docsInput.length; i++) {
      const doc = docsInput[i];
      const saved = await savePrivateKycDocument({
        dataUrl: doc?.dataUrl || doc?.fileData || '',
        fileName: doc?.fileName,
        docType: doc?.docType || 'commercial_registry',
        shopId: shop.id,
        userId,
        index: i,
        maxSizeMb: settings.maxImageSizeMb,
      });
      storedDocs.push(saved);
    }

    const nowIso = new Date().toISOString();
    const verificationId = `sver_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    runInSaghaTransaction((txDb) => {
      txDb
        .prepare(`
          INSERT INTO sagha_shop_verifications (
            id, shop_id, submitted_by_user_id, documents_json, notes, status, created_at
          ) VALUES (?, ?, ?, ?, ?, 'pending', ?)
        `)
        .run(verificationId, shop.id, userId, JSON.stringify(storedDocs), notes, nowIso);

      txDb
        .prepare(`
          UPDATE sagha_shops
          SET verification_status = 'pending',
              verification_rejection_reason = NULL,
              updated_at = ?
          WHERE id = ?
        `)
        .run(nowIso, shop.id);
    });

    const createdVerif = db
      .prepare('SELECT * FROM sagha_shop_verifications WHERE id = ? LIMIT 1')
      .get(verificationId) as any;

    return res.status(201).json({
      success: true,
      message: 'تم استلام مستندات التوثيق بنجاح وهي الآن قيد المراجعة اليدوية من الإدارة.',
      verification: serializeVerificationRow(createdVerif, { isAdmin: false }),
    });
  } catch (err: any) {
    if (err instanceof SaghaMediaError) {
      return res.status(err.statusCode).json({ success: false, error: err.message });
    }
    return res.status(500).json({ success: false, error: err?.message || 'تعذر حفظ طلب التوثيق.' });
  }
});

// ============================================================================
// 4. PAID STORES, PRODUCTS, SUBSCRIPTIONS & MERCHANT ANALYTICS
// ============================================================================

saghaPublicRouter.put('/stores/mine/:shopId', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const isAdmin = hasAdminSaghaView(req);
    if (!settings.enableMerchantStores && !isAdmin) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'خدمة المتاجر التجارية متوقفة مؤقتاً من إعدادات المنصة.',
      });
    }

    const userId = req.user!.userId;
    const shopId = String(req.params.shopId || '').trim();
    const existing = db
      .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(shopId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'المحل غير موجود.' });
    }
    if (existing.owner_user_id !== userId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بإدارة متجر لا تملكه.' });
    }

    const body = req.body || {};
    let nextStoreSlug: string | null = existing.store_slug || null;
    if (body.storeSlug !== undefined) {
      const rawSlug = String(body.storeSlug || '').trim();
      if (!rawSlug) {
        nextStoreSlug = null;
      } else {
        const cleaned = slugifySaghaText(rawSlug, '');
        if (!cleaned || cleaned.length < 3) {
          return res.status(400).json({
            success: false,
            error: 'رابط المتجر المخصص يجب أن يتكون من 3 أحرف أو أرقام على الأقل.',
          });
        }
        if (cleaned !== existing.slug && !isSaghaStoreSlugAvailable(db, cleaned, shopId)) {
          return res.status(409).json({
            success: false,
            error: 'رابط المتجر المختار مستخدم بالفعل أو محجوز؛ يرجى اختيار رابط آخر.',
          });
        }
        nextStoreSlug = cleaned;
      }
    }

    const storeNameAr =
      body.storeNameAr !== undefined
        ? body.storeNameAr
          ? String(body.storeNameAr).trim().slice(0, 140)
          : null
        : existing.store_name_ar;
    const storeNameEn =
      body.storeNameEn !== undefined
        ? body.storeNameEn
          ? String(body.storeNameEn).trim().slice(0, 140)
          : null
        : existing.store_name_en;
    const storeDescriptionAr =
      body.storeDescriptionAr !== undefined
        ? body.storeDescriptionAr
          ? String(body.storeDescriptionAr).trim().slice(0, 4000)
          : null
        : existing.store_description_ar;
    const storeDescriptionEn =
      body.storeDescriptionEn !== undefined
        ? body.storeDescriptionEn
          ? String(body.storeDescriptionEn).trim().slice(0, 4000)
          : null
        : existing.store_description_en;
    const storeBannerUrl =
      body.storeBannerUrl !== undefined
        ? body.storeBannerUrl
          ? sanitizeImageUrlInput(body.storeBannerUrl)
          : null
        : existing.store_banner_url;
    const storeAnnouncement =
      body.storeAnnouncement !== undefined
        ? body.storeAnnouncement
          ? String(body.storeAnnouncement).trim().slice(0, 500)
          : null
        : existing.store_announcement;

    // Optional contact/hours/media updates
    const phone = body.phone !== undefined ? String(body.phone).trim().slice(0, 30) : existing.phone;
    const whatsapp =
      body.whatsapp !== undefined
        ? body.whatsapp
          ? String(body.whatsapp).trim().slice(0, 30)
          : null
        : existing.whatsapp;
    const logoUrl =
      body.logoUrl !== undefined ? (body.logoUrl ? sanitizeImageUrlInput(body.logoUrl) : null) : existing.logo_url;
    const coverUrl =
      body.coverUrl !== undefined
        ? body.coverUrl
          ? sanitizeImageUrlInput(body.coverUrl)
          : null
        : existing.cover_url;
    const addressDetail =
      body.addressDetail !== undefined
        ? body.addressDetail
          ? String(body.addressDetail).trim().slice(0, 240)
          : null
        : existing.address_detail;
    const businessHoursJson =
      body.businessHours !== undefined
        ? body.businessHours && typeof body.businessHours === 'object'
          ? JSON.stringify(body.businessHours)
          : null
        : existing.business_hours_json;
    const socialLinksJson =
      body.socialLinks !== undefined
        ? body.socialLinks && typeof body.socialLinks === 'object'
          ? JSON.stringify(body.socialLinks)
          : null
        : existing.social_links_json;

    if (phone.length < 7) {
      return res.status(400).json({ success: false, error: 'رقم هاتف التواصل غير صالح.' });
    }

    let nextGallery: Array<{ imageUrl: string; caption: string | null }> | null = null;
    if (Array.isArray(body.gallery)) {
      if (body.gallery.length > settings.maxShopGalleryImages) {
        return res.status(400).json({
          success: false,
          error: `الحد الأقصى لصور المعرض هو ${settings.maxShopGalleryImages} صورة.`,
        });
      }
      nextGallery = [];
      for (const g of body.gallery) {
        const url = sanitizeImageUrlInput(typeof g === 'string' ? g : g?.imageUrl || g?.url);
        if (!url) {
          return res.status(400).json({ success: false, error: 'أحد روابط صور المعرض غير صالح.' });
        }
        nextGallery.push({
          imageUrl: url,
          caption: g?.caption ? String(g.caption).trim().slice(0, 140) : null,
        });
      }
    }

    const nowIso = new Date().toISOString();
    runInSaghaTransaction((txDb) => {
      txDb
        .prepare(`
          UPDATE sagha_shops
          SET store_slug = ?,
              store_name_ar = ?,
              store_name_en = ?,
              store_description_ar = ?,
              store_description_en = ?,
              store_banner_url = ?,
              store_announcement = ?,
              phone = ?,
              whatsapp = ?,
              logo_url = ?,
              cover_url = ?,
              address_detail = ?,
              business_hours_json = ?,
              social_links_json = ?,
              updated_at = ?
          WHERE id = ?
        `)
        .run(
          nextStoreSlug,
          storeNameAr,
          storeNameEn,
          storeDescriptionAr,
          storeDescriptionEn,
          storeBannerUrl,
          storeAnnouncement,
          phone,
          whatsapp,
          logoUrl,
          coverUrl,
          addressDetail,
          businessHoursJson,
          socialLinksJson,
          nowIso,
          shopId
        );

      if (nextGallery) {
        txDb.prepare('DELETE FROM sagha_shop_gallery WHERE shop_id = ?').run(shopId);
        const insGal = txDb.prepare(`
          INSERT INTO sagha_shop_gallery (id, shop_id, image_url, caption, sort_order, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (let i = 0; i < nextGallery.length; i++) {
          insGal.run(
            `sgal_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
            shopId,
            nextGallery[i].imageUrl,
            nextGallery[i].caption,
            i,
            nowIso
          );
        }
      }
    });

    const updatedRow = db
      .prepare(`${buildShopsSelectSql('?')} WHERE sh.id = ? LIMIT 1`)
      .get(nowIso, shopId) as any;
    const serialized = serializeShopRow(updatedRow, {
      includePrivate: true,
      viewerAuthenticated: true,
      settings,
    });
    const gallery = (
      db
        .prepare('SELECT id, image_url, caption, sort_order FROM sagha_shop_gallery WHERE shop_id = ? ORDER BY sort_order ASC')
        .all(shopId) as any[]
    ).map((g) => ({
      id: g.id,
      imageUrl: g.image_url,
      caption: g.caption || null,
      sortOrder: Number(g.sort_order || 0),
    }));

    return res.json({
      success: true,
      message: 'تم حفظ إعدادات وهوية المتجر التجاري بنجاح.',
      store: serialized,
      shop: serialized,
      gallery,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر حفظ إعدادات المتجر.' });
  }
});

saghaPublicRouter.get('/stores', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const viewerCtx = getViewerContext(req, db);
    const { shops, pagination } = queryPublicShops(db, { ...req.query, hasStore: true }, viewerCtx);
    return res.json({ success: true, stores: shops, shops, pagination });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب المتاجر المعتمدة.' });
  }
});

saghaPublicRouter.get('/stores/:shopSlug', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const viewerCtx = getViewerContext(req, db);
    const nowIso = new Date().toISOString();
    const shopSlug = String(req.params.shopSlug || '').trim();

    const row = db
      .prepare(
        `${buildShopsSelectSql('?')} WHERE (sh.store_slug = ? OR sh.slug = ? OR sh.id = ?) AND sh.deleted_at IS NULL LIMIT 1`
      )
      .get(nowIso, shopSlug, shopSlug, shopSlug) as any;

    if (!row) {
      return res.status(404).json({ success: false, error: 'المتجر المطلوب غير موجود.' });
    }

    const isOwner = Boolean(req.user?.userId && req.user.userId === row.owner_user_id);
    const isAdmin = hasAdminSaghaView(req);
    const previewRequested = req.query.preview === '1' || req.query.preview === 'true';
    const canPreview = (isOwner || isAdmin) && previewRequested;

    const activeSub = getActiveShopSubscription(db, row.id, nowIso);
    const isStorePubliclyActive =
      row.shop_status === 'active' &&
      Number(row.store_admin_suspended || 0) === 0 &&
      Boolean(activeSub);

    if (!isStorePubliclyActive && !canPreview) {
      return res.status(404).json({
        success: false,
        error: 'هذا المتجر غير نشط أو انتهى اشتراكه التجاري حالياً.',
      });
    }

    const liveGold = getLiveEgyptGoldSnapshot();
    const store = serializeShopRow(row, {
      includePrivate: isOwner || isAdmin,
      viewerAuthenticated: viewerCtx.viewerAuthenticated,
      settings: viewerCtx.settings,
    });
    const gallery = (
      db
        .prepare('SELECT id, image_url, caption, sort_order FROM sagha_shop_gallery WHERE shop_id = ? ORDER BY sort_order ASC')
        .all(row.id) as any[]
    ).map((g) => ({
      id: g.id,
      imageUrl: g.image_url,
      caption: g.caption || null,
      sortOrder: Number(g.sort_order || 0),
    }));

    const categoriesInStore = (
      db
        .prepare(`
          SELECT DISTINCT c.*
          FROM sagha_categories c
          JOIN sagha_shop_products p ON p.category_id = c.id
          WHERE p.shop_id = ?
            AND p.deleted_at IS NULL
            AND p.moderation_status = 'approved'
            AND p.stock_status != 'hidden'
            AND c.is_active = 1
          ORDER BY c.sort_order ASC, c.id ASC
        `)
        .all(row.id) as any[]
    ).map(serializeCategoryRow);

    const featuredProducts = queryPublicProducts(
      db,
      { featuredOnly: true, limit: 8, page: 1, sort: 'featured' },
      liveGold,
      {
        ...viewerCtx,
        shopId: row.id,
        defaultSort: 'featured',
        allowPreviewInactiveStore: canPreview,
      }
    ).products;

    const { products, pagination } = queryPublicProducts(db, req.query, liveGold, {
      ...viewerCtx,
      shopId: row.id,
      defaultSort: 'featured',
      allowPreviewInactiveStore: canPreview,
    });

    const fullSubSummary = activeSub ? serializeSubscriptionRow(activeSub) : null;

    return res.json({
      success: true,
      store,
      shop: store,
      gallery,
      hasActiveStore: isStorePubliclyActive,
      storeStatus: isStorePubliclyActive ? 'active' : store.storeStatus,
      isPreview: !isStorePubliclyActive,
      activeSubscriptionSummary:
        isOwner || isAdmin
          ? fullSubSummary
          : fullSubSummary
          ? {
              status: fullSubSummary.status,
              expiresAt: fullSubSummary.expiresAt,
              planNameAr: fullSubSummary.planNameAr,
              planNameEn: fullSubSummary.planNameEn,
            }
          : null,
      categoriesInStore,
      featuredProducts,
      products,
      pagination,
      liveGold,
      disclaimerAr: SAGHA_SHOP_DISCLAIMER_AR,
      disclaimerEn: SAGHA_SHOP_DISCLAIMER_EN,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب صفحة المتجر.' });
  }
});

saghaPublicRouter.get('/products', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const { products, pagination } = queryPublicProducts(db, req.query, liveGold, viewerCtx);
    return res.json({ success: true, products, pagination, liveGold });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب منتجات المتاجر.' });
  }
});

saghaPublicRouter.get('/bullion', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const liveGold = getLiveEgyptGoldSnapshot();
    const viewerCtx = getViewerContext(req, db);
    const { products, pagination } = queryPublicProducts(db, req.query, liveGold, {
      ...viewerCtx,
      bullionOnly: true,
    });
    return res.json({
      success: true,
      products,
      bullionProducts: products,
      pagination,
      liveGold,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب السبائك والجنيهات الذهبية.' });
  }
});

saghaPublicRouter.get('/products/mine', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const shopIdFilter = String(req.query.shopId || '').trim();
    const liveGold = getLiveEgyptGoldSnapshot();

    const params: any[] = [userId];
    let extraWhere = '';
    if (shopIdFilter) {
      extraWhere = 'AND p.shop_id = ?';
      params.push(shopIdFilter);
    }

    const rows = db
      .prepare(
        `${PRODUCT_SELECT_JOINS}
         WHERE sh.owner_user_id = ?
           AND p.deleted_at IS NULL
           ${extraWhere}
         ORDER BY COALESCE(p.is_featured, 0) DESC, COALESCE(p.sort_order, 0) ASC, p.created_at DESC`
      )
      .all(...params) as any[];

    const imgMap = loadImagesForProductIds(
      db,
      rows.map((r) => r.id)
    );
    const products = rows.map((r) =>
      serializeProductRow(r, imgMap.get(r.id) || [], liveGold, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      })
    );

    return res.json({ success: true, products });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب منتجات متجرك.' });
  }
});

saghaPublicRouter.get('/products/:slugOrId', (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const viewerCtx = getViewerContext(req, db);
    const nowIso = new Date().toISOString();
    const liveGold = getLiveEgyptGoldSnapshot();
    const slugOrId = String(req.params.slugOrId || '').trim();

    const row = db
      .prepare(`${PRODUCT_SELECT_JOINS} WHERE (p.slug = ? OR p.id = ?) AND p.deleted_at IS NULL LIMIT 1`)
      .get(slugOrId, slugOrId) as any;

    if (!row) {
      return res.status(404).json({ success: false, error: 'المنتج غير موجود.' });
    }

    const shopRow = db
      .prepare(`${buildShopsSelectSql('?')} WHERE sh.id = ? LIMIT 1`)
      .get(nowIso, row.shop_id) as any;
    const isOwner = Boolean(req.user?.userId && shopRow && req.user.userId === shopRow.owner_user_id);
    const isAdmin = hasAdminSaghaView(req);

    const activeSub = getActiveShopSubscription(db, row.shop_id, nowIso);
    const isPubliclyVisible =
      Boolean(activeSub) &&
      shopRow?.shop_status === 'active' &&
      Number(shopRow?.store_admin_suspended || 0) === 0 &&
      !shopRow?.deleted_at &&
      row.moderation_status === 'approved' &&
      row.stock_status !== 'hidden';

    if (!isPubliclyVisible && !isOwner && !isAdmin) {
      return res.status(404).json({ success: false, error: 'هذا المنتج غير متاح للعرض حالياً.' });
    }

    const imgs = db
      .prepare('SELECT * FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(row.id) as any[];

    const product = serializeProductRow(row, imgs, liveGold, {
      includePrivate: isOwner || isAdmin,
      viewerAuthenticated: viewerCtx.viewerAuthenticated,
      settings: viewerCtx.settings,
    });
    const shop = shopRow
      ? serializeShopRow(shopRow, {
          includePrivate: isOwner || isAdmin,
          viewerAuthenticated: viewerCtx.viewerAuthenticated,
          settings: viewerCtx.settings,
        })
      : null;

    const relatedProducts = isPubliclyVisible
      ? queryPublicProducts(db, { limit: 4, page: 1 }, liveGold, {
          ...viewerCtx,
          shopId: row.shop_id,
          defaultSort: 'featured',
        }).products.filter((p) => p.id !== product.id)
      : [];

    return res.json({
      success: true,
      product,
      shop,
      priceBreakdown: product.priceBreakdown,
      relatedProducts,
      liveGold,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب تفاصيل المنتج.' });
  }
});

saghaPublicRouter.post('/products', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    if (!settings.enableMerchantStores) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'خدمة المتاجر التجارية متوقفة مؤقتاً من إعدادات المنصة.',
      });
    }

    const nowIso = new Date().toISOString();
    const userId = req.user!.userId;
    const body = req.body || {};

    const shopId = String(body.shopId || body.shop_id || '').trim();
    const shop = db
      .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(shopId) as any;
    if (!shop || shop.shop_status !== 'active') {
      return res.status(404).json({ success: false, error: 'المحل غير موجود أو غير نشط.' });
    }
    if (shop.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بإضافة منتجات لمتجر لا تملكه.' });
    }
    if (Number(shop.store_admin_suspended || 0) === 1) {
      return res.status(403).json({ success: false, error: 'هذا المتجر معلّق إدارياً حالياً.' });
    }

    const activeSub = getActiveShopSubscription(db, shop.id, nowIso);
    if (!activeSub) {
      return res.status(403).json({
        success: false,
        code: 'STORE_SUBSCRIPTION_REQUIRED',
        error: 'يتطلب إضافة منتجات تفعيل اشتراك متجر الصاغة التجاري (99 ج.م شهرياً).',
      });
    }

    const currentProdCount = Number(
      (
        db
          .prepare('SELECT COUNT(*) AS c FROM sagha_shop_products WHERE shop_id = ? AND deleted_at IS NULL')
          .get(shop.id) as any
      )?.c || 0
    );
    const maxProducts = Number(activeSub.max_products || 200);
    if (currentProdCount >= maxProducts) {
      return res.status(400).json({
        success: false,
        error: `لقد وصلت إلى الحد الأقصى لعدد المنتجات المسموح في باقتك (${maxProducts} منتج).`,
      });
    }

    const nameAr = String(body.nameAr || body.name_ar || '').trim();
    const nameEn = body.nameEn ? String(body.nameEn).trim().slice(0, 140) : null;
    const descriptionAr = body.descriptionAr ? String(body.descriptionAr).trim().slice(0, 4000) : null;
    const descriptionEn = body.descriptionEn ? String(body.descriptionEn).trim().slice(0, 4000) : null;
    const categoryId = String(body.categoryId || body.category_id || '').trim();
    const pieceType = body.pieceType ? String(body.pieceType).trim().slice(0, 80) : null;
    const rawGoldType = String(body.goldType || body.gold_type || 'yellow_gold').trim().toLowerCase() as SaghaGoldType;
    const goldType: SaghaGoldType = VALID_SAGHA_GOLD_TYPES.has(rawGoldType) ? rawGoldType : 'yellow_gold';
    const brandOrMint = body.brandOrMint ? String(body.brandOrMint).trim().slice(0, 80) : null;
    const karat = Number(body.karat);
    const weightGrams = Number(body.weightGrams ?? body.weight_grams);
    const pricingMode =
      body.pricingMode === 'live_reference_assisted' ? 'live_reference_assisted' : 'merchant_fixed';
    const makingFeeEgp = Math.max(0, Number(body.makingFeeEgp ?? body.making_fee_egp ?? 0) || 0);
    const additionalFeesEgp = Math.max(
      0,
      Number(body.additionalFeesEgp ?? body.additional_fees_egp ?? 0) || 0
    );
    const rawStockStatus = String(body.stockStatus || body.stock_status || 'in_stock').trim() as SaghaStockStatus;
    const stockStatus: SaghaStockStatus = VALID_SAGHA_STOCK_STATUSES.has(rawStockStatus)
      ? rawStockStatus
      : 'in_stock';
    const isFeatured = body.isFeatured || body.is_featured ? 1 : 0;
    const sortOrder = Math.max(0, Math.min(10000, Math.round(Number(body.sortOrder ?? body.sort_order ?? 0) || 0)));

    if (nameAr.length < 3 || nameAr.length > 140) {
      return res.status(400).json({ success: false, error: 'اسم المنتج بالعربية مطلوب (3 إلى 140 حرفاً).' });
    }
    const catRow = db
      .prepare('SELECT id FROM sagha_categories WHERE id = ? AND is_active = 1 LIMIT 1')
      .get(categoryId) as { id: string } | undefined;
    if (!catRow) {
      return res.status(400).json({ success: false, error: 'يرجى اختيار قسم صحيح للمنتج.' });
    }
    if (!VALID_SAGHA_KARATS.has(karat)) {
      return res.status(400).json({ success: false, error: 'عيار الذهب المحدد غير صالح.' });
    }
    if (!Number.isFinite(weightGrams) || weightGrams <= 0) {
      return res.status(400).json({ success: false, error: 'وزن المنتج بالجرام غير صالح.' });
    }

    const liveGold = getLiveEgyptGoldSnapshot();
    const liveGram = getGramPriceForKarat(karat, liveGold);
    const referenceGoldPriceEgp =
      liveGram ??
      (Number(body.referenceGoldPriceEgp) > 0 ? Number(body.referenceGoldPriceEgp) : null);

    let finalPriceEgp = Number(body.finalPriceEgp ?? body.final_price_egp ?? 0);
    if (pricingMode === 'live_reference_assisted' && referenceGoldPriceEgp && (!finalPriceEgp || finalPriceEgp <= 0)) {
      finalPriceEgp = Math.round(referenceGoldPriceEgp * weightGrams + makingFeeEgp + additionalFeesEgp);
    }
    if (!Number.isFinite(finalPriceEgp) || finalPriceEgp <= 0) {
      return res.status(400).json({ success: false, error: 'السعر النهائي بالجنيه المصري يجب أن يكون أكبر من صفر.' });
    }

    const maxImages = Number(activeSub.max_images_per_product || 8);
    const rawImages = Array.isArray(body.images) ? body.images : [];
    if (rawImages.length < 1 || rawImages.length > maxImages) {
      return res.status(400).json({
        success: false,
        error: `يرجى إرفاق صورة واحدة على الأقل وبحد أقصى ${maxImages} صور للمنتج.`,
      });
    }
    const cleanImages: Array<{ imageUrl: string; isPrimary: number }> = [];
    for (const im of rawImages) {
      const url = sanitizeImageUrlInput(typeof im === 'string' ? im : im?.imageUrl || im?.url);
      if (!url) {
        return res.status(400).json({ success: false, error: 'أحد روابط صور المنتج غير صالح.' });
      }
      cleanImages.push({ imageUrl: url, isPrimary: im?.isPrimary ? 1 : 0 });
    }
    if (!cleanImages.some((x) => x.isPrimary === 1)) {
      cleanImages[0].isPrimary = 1;
    }

    const initialModerationStatus = settings.requireProductModeration ? 'pending_review' : 'approved';

    const createdId = runInSaghaTransaction((txDb) => {
      const id = `sprd_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      const slug = generateUniqueSaghaSlug(
        txDb,
        'sagha_shop_products',
        `${nameEn || nameAr}-${karat}k`,
        'gold-product',
        true
      );

      txDb
        .prepare(`
          INSERT INTO sagha_shop_products (
            id, shop_id, slug, name_ar, name_en, description_ar, description_en,
            category_id, piece_type, gold_type, brand_or_mint, karat, weight_grams,
            pricing_mode, reference_gold_price_egp, making_fee_egp, additional_fees_egp, final_price_egp,
            stock_status, moderation_status, is_featured, sort_order, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          id,
          shop.id,
          slug,
          nameAr,
          nameEn,
          descriptionAr,
          descriptionEn,
          categoryId,
          pieceType,
          goldType,
          brandOrMint,
          karat,
          weightGrams,
          pricingMode,
          referenceGoldPriceEgp,
          makingFeeEgp,
          additionalFeesEgp,
          finalPriceEgp,
          stockStatus,
          initialModerationStatus,
          isFeatured,
          sortOrder,
          nowIso,
          nowIso
        );

      const insImg = txDb.prepare(`
        INSERT INTO sagha_product_images (id, product_id, image_url, is_primary, sort_order, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      for (let i = 0; i < cleanImages.length; i++) {
        insImg.run(
          `spimg_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
          id,
          cleanImages[i].imageUrl,
          cleanImages[i].isPrimary,
          i,
          nowIso
        );
      }
      return id;
    });

    const createdRow = db
      .prepare(`${PRODUCT_SELECT_JOINS} WHERE p.id = ? LIMIT 1`)
      .get(createdId) as any;
    const createdImgs = db
      .prepare('SELECT * FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(createdId) as any[];

    return res.status(201).json({
      success: true,
      pendingModeration: initialModerationStatus === 'pending_review',
      product: serializeProductRow(createdRow, createdImgs, liveGold, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر إضافة المنتج.' });
  }
});

saghaPublicRouter.put('/products/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    if (!settings.enableMerchantStores) {
      return res.status(403).json({
        success: false,
        code: 'FEATURE_DISABLED',
        error: 'خدمة المتاجر التجارية متوقفة مؤقتاً من إعدادات المنصة.',
      });
    }

    const nowIso = new Date().toISOString();
    const userId = req.user!.userId;
    const productId = String(req.params.id || '').trim();

    const existing = db
      .prepare('SELECT * FROM sagha_shop_products WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(productId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'المنتج غير موجود.' });
    }

    const shop = db
      .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(existing.shop_id) as any;
    if (!shop || shop.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بتعديل هذا المنتج.' });
    }
    if (Number(shop.store_admin_suspended || 0) === 1) {
      return res.status(403).json({ success: false, error: 'هذا المتجر معلّق إدارياً حالياً.' });
    }

    const activeSub = getActiveShopSubscription(db, shop.id, nowIso);
    if (!activeSub) {
      return res.status(403).json({
        success: false,
        code: 'STORE_SUBSCRIPTION_REQUIRED',
        error: 'يلزم وجود اشتراك متجر نشط لتعديل المنتجات.',
      });
    }

    const body = req.body || {};
    const nameAr = body.nameAr !== undefined ? String(body.nameAr).trim() : existing.name_ar;
    const nameEn =
      body.nameEn !== undefined ? (body.nameEn ? String(body.nameEn).trim().slice(0, 140) : null) : existing.name_en;
    const descriptionAr =
      body.descriptionAr !== undefined
        ? body.descriptionAr
          ? String(body.descriptionAr).trim().slice(0, 4000)
          : null
        : existing.description_ar;
    const descriptionEn =
      body.descriptionEn !== undefined
        ? body.descriptionEn
          ? String(body.descriptionEn).trim().slice(0, 4000)
          : null
        : existing.description_en;
    const categoryId = body.categoryId !== undefined ? String(body.categoryId).trim() : existing.category_id;
    const pieceType =
      body.pieceType !== undefined
        ? body.pieceType
          ? String(body.pieceType).trim().slice(0, 80)
          : null
        : existing.piece_type;
    const rawGoldType =
      body.goldType !== undefined
        ? (String(body.goldType).trim().toLowerCase() as SaghaGoldType)
        : ((existing.gold_type || 'yellow_gold') as SaghaGoldType);
    const goldType: SaghaGoldType = VALID_SAGHA_GOLD_TYPES.has(rawGoldType) ? rawGoldType : 'yellow_gold';
    const brandOrMint =
      body.brandOrMint !== undefined
        ? body.brandOrMint
          ? String(body.brandOrMint).trim().slice(0, 80)
          : null
        : existing.brand_or_mint;
    const karat = body.karat !== undefined ? Number(body.karat) : Number(existing.karat);
    const weightGrams =
      body.weightGrams !== undefined ? Number(body.weightGrams) : Number(existing.weight_grams);
    const pricingMode =
      body.pricingMode !== undefined
        ? body.pricingMode === 'live_reference_assisted'
          ? 'live_reference_assisted'
          : 'merchant_fixed'
        : existing.pricing_mode;
    const makingFeeEgp =
      body.makingFeeEgp !== undefined ? Math.max(0, Number(body.makingFeeEgp) || 0) : Number(existing.making_fee_egp || 0);
    const additionalFeesEgp =
      body.additionalFeesEgp !== undefined
        ? Math.max(0, Number(body.additionalFeesEgp) || 0)
        : Number(existing.additional_fees_egp || 0);
    const stockStatus: SaghaStockStatus =
      body.stockStatus && VALID_SAGHA_STOCK_STATUSES.has(body.stockStatus as SaghaStockStatus)
        ? (body.stockStatus as SaghaStockStatus)
        : existing.stock_status;
    const isFeatured =
      body.isFeatured !== undefined
        ? body.isFeatured
          ? 1
          : 0
        : Number(existing.is_featured || 0);
    const sortOrder =
      body.sortOrder !== undefined
        ? Math.max(0, Math.min(10000, Math.round(Number(body.sortOrder) || 0)))
        : Number(existing.sort_order || 0);

    const liveGold = getLiveEgyptGoldSnapshot();
    const liveGram = getGramPriceForKarat(karat, liveGold);
    const referenceGoldPriceEgp = liveGram ?? existing.reference_gold_price_egp;

    let finalPriceEgp =
      body.finalPriceEgp !== undefined ? Number(body.finalPriceEgp) : Number(existing.final_price_egp);
    if (pricingMode === 'live_reference_assisted' && referenceGoldPriceEgp && body.finalPriceEgp === undefined) {
      finalPriceEgp = Math.round(referenceGoldPriceEgp * weightGrams + makingFeeEgp + additionalFeesEgp);
    }

    if (nameAr.length < 3 || !VALID_SAGHA_KARATS.has(karat) || weightGrams <= 0 || finalPriceEgp <= 0) {
      return res.status(400).json({ success: false, error: 'بيانات المنتج المحدثة غير صالحة.' });
    }

    const catRow = db
      .prepare('SELECT id FROM sagha_categories WHERE id = ? AND is_active = 1 LIMIT 1')
      .get(categoryId) as { id: string } | undefined;
    if (!catRow) {
      return res.status(400).json({ success: false, error: 'القسم المحدد غير صالح.' });
    }

    const maxImages = Number(activeSub.max_images_per_product || 8);
    let nextImages: Array<{ imageUrl: string; isPrimary: number }> | null = null;
    let imagesChanged = false;
    if (Array.isArray(body.images)) {
      if (body.images.length < 1 || body.images.length > maxImages) {
        return res.status(400).json({
          success: false,
          error: `يرجى إرفاق من 1 إلى ${maxImages} صور للمنتج.`,
        });
      }
      nextImages = [];
      for (const im of body.images) {
        const url = sanitizeImageUrlInput(typeof im === 'string' ? im : im?.imageUrl || im?.url);
        if (!url) {
          return res.status(400).json({ success: false, error: 'أحد روابط صور المنتج غير صالح.' });
        }
        nextImages.push({ imageUrl: url, isPrimary: im?.isPrimary ? 1 : 0 });
      }
      if (!nextImages.some((x) => x.isPrimary === 1)) nextImages[0].isPrimary = 1;

      const curImgs = db
        .prepare('SELECT image_url FROM sagha_product_images WHERE product_id = ? ORDER BY sort_order ASC')
        .all(productId) as Array<{ image_url: string }>;
      if (curImgs.map((x) => x.image_url).join('|') !== nextImages.map((x) => x.imageUrl).join('|')) {
        imagesChanged = true;
      }
    }

    const materialChanged =
      nameAr !== existing.name_ar ||
      nameEn !== existing.name_en ||
      descriptionAr !== existing.description_ar ||
      descriptionEn !== existing.description_en ||
      categoryId !== existing.category_id ||
      karat !== Number(existing.karat) ||
      Math.abs(weightGrams - Number(existing.weight_grams)) > 0.0001 ||
      Math.abs(finalPriceEgp - Number(existing.final_price_egp)) > 0.01 ||
      imagesChanged;

    const nextModStatus =
      settings.requireProductModeration && materialChanged && existing.moderation_status !== 'suspended'
        ? 'pending_review'
        : existing.moderation_status;

    runInSaghaTransaction((txDb) => {
      txDb
        .prepare(`
          UPDATE sagha_shop_products
          SET name_ar = ?,
              name_en = ?,
              description_ar = ?,
              description_en = ?,
              category_id = ?,
              piece_type = ?,
              gold_type = ?,
              brand_or_mint = ?,
              karat = ?,
              weight_grams = ?,
              pricing_mode = ?,
              reference_gold_price_egp = ?,
              making_fee_egp = ?,
              additional_fees_egp = ?,
              final_price_egp = ?,
              stock_status = ?,
              moderation_status = ?,
              is_featured = ?,
              sort_order = ?,
              updated_at = ?
          WHERE id = ?
        `)
        .run(
          nameAr,
          nameEn,
          descriptionAr,
          descriptionEn,
          categoryId,
          pieceType,
          goldType,
          brandOrMint,
          karat,
          weightGrams,
          pricingMode,
          referenceGoldPriceEgp,
          makingFeeEgp,
          additionalFeesEgp,
          finalPriceEgp,
          stockStatus,
          nextModStatus,
          isFeatured,
          sortOrder,
          nowIso,
          productId
        );

      if (nextImages) {
        txDb.prepare('DELETE FROM sagha_product_images WHERE product_id = ?').run(productId);
        const insImg = txDb.prepare(`
          INSERT INTO sagha_product_images (id, product_id, image_url, is_primary, sort_order, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `);
        for (let i = 0; i < nextImages.length; i++) {
          insImg.run(
            `spimg_${Date.now()}_${i}_${crypto.randomBytes(3).toString('hex')}`,
            productId,
            nextImages[i].imageUrl,
            nextImages[i].isPrimary,
            i,
            nowIso
          );
        }
      }
    });

    const updatedRow = db
      .prepare(`${PRODUCT_SELECT_JOINS} WHERE p.id = ? LIMIT 1`)
      .get(productId) as any;
    const updatedImgs = db
      .prepare('SELECT * FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(productId) as any[];

    return res.json({
      success: true,
      requeuedForReview: nextModStatus === 'pending_review' && existing.moderation_status !== 'pending_review',
      product: serializeProductRow(updatedRow, updatedImgs, liveGold, {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث المنتج.' });
  }
});

saghaPublicRouter.post('/products/:id/action', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const productId = String(req.params.id || '').trim();
    const action = String(req.body?.action || '').trim().toLowerCase();

    const existing = db
      .prepare('SELECT * FROM sagha_shop_products WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(productId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'المنتج غير موجود.' });
    }

    const shop = db
      .prepare('SELECT id, owner_user_id FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(existing.shop_id) as { id: string; owner_user_id: string } | undefined;
    if (!shop || shop.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بإدارة هذا المنتج.' });
    }

    const nowIso = new Date().toISOString();
    if (action === 'mark_sold') {
      db.prepare("UPDATE sagha_shop_products SET stock_status = 'sold', updated_at = ? WHERE id = ?").run(
        nowIso,
        productId
      );
    } else if (action === 'mark_in_stock') {
      db.prepare("UPDATE sagha_shop_products SET stock_status = 'in_stock', updated_at = ? WHERE id = ?").run(
        nowIso,
        productId
      );
    } else if (action === 'mark_out_of_stock') {
      db.prepare("UPDATE sagha_shop_products SET stock_status = 'out_of_stock', updated_at = ? WHERE id = ?").run(
        nowIso,
        productId
      );
    } else if (action === 'hide') {
      db.prepare("UPDATE sagha_shop_products SET stock_status = 'hidden', updated_at = ? WHERE id = ?").run(
        nowIso,
        productId
      );
    } else if (action === 'toggle_featured') {
      const nextFeatured = Number(existing.is_featured || 0) === 1 ? 0 : 1;
      db.prepare('UPDATE sagha_shop_products SET is_featured = ?, updated_at = ? WHERE id = ?').run(
        nextFeatured,
        nowIso,
        productId
      );
    } else if (action === 'reorder') {
      const nextOrder = Math.max(0, Math.min(10000, Math.round(Number(req.body?.sortOrder ?? 0) || 0)));
      db.prepare('UPDATE sagha_shop_products SET sort_order = ?, updated_at = ? WHERE id = ?').run(
        nextOrder,
        nowIso,
        productId
      );
    } else {
      return res.status(400).json({ success: false, error: 'إجراء المنتج غير صالح.' });
    }

    const updatedRow = db
      .prepare(`${PRODUCT_SELECT_JOINS} WHERE p.id = ? LIMIT 1`)
      .get(productId) as any;
    const updatedImgs = db
      .prepare('SELECT * FROM sagha_product_images WHERE product_id = ? ORDER BY is_primary DESC, sort_order ASC')
      .all(productId) as any[];

    return res.json({
      success: true,
      product: serializeProductRow(updatedRow, updatedImgs, getLiveEgyptGoldSnapshot(), {
        includePrivate: true,
        viewerAuthenticated: true,
        settings,
      }),
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تنفيذ إجراء المنتج.' });
  }
});

saghaPublicRouter.delete('/products/:id', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const userId = req.user!.userId;
    const productId = String(req.params.id || '').trim();

    const existing = db
      .prepare('SELECT * FROM sagha_shop_products WHERE id = ? AND deleted_at IS NULL LIMIT 1')
      .get(productId) as any;
    if (!existing) {
      return res.status(404).json({ success: false, error: 'المنتج غير موجود.' });
    }

    const shop = db
      .prepare('SELECT id, owner_user_id FROM sagha_shops WHERE id = ? LIMIT 1')
      .get(existing.shop_id) as { id: string; owner_user_id: string } | undefined;
    if (!shop || shop.owner_user_id !== userId) {
      return res.status(403).json({ success: false, error: 'غير مصرح لك بحذف هذا المنتج.' });
    }

    const nowIso = new Date().toISOString();
    db.prepare(`
      UPDATE sagha_shop_products
      SET deleted_at = ?, stock_status = 'hidden', updated_at = ?
      WHERE id = ?
    `).run(nowIso, nowIso, productId);

    return res.json({ success: true, message: 'تم حذف المنتج من المتجر.' });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر حذف المنتج.' });
  }
});

saghaPublicRouter.get('/merchant/analytics', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const liveGold = getLiveEgyptGoldSnapshot();
    const userId = req.user!.userId;
    const isAdmin = hasAdminSaghaView(req);
    const nowIso = new Date().toISOString();
    const requestedShopId = String(req.query.shopId || '').trim();

    let shopRows: any[];
    if (requestedShopId) {
      const one = db
        .prepare(`${buildShopsSelectSql('?')} WHERE sh.id = ? AND sh.deleted_at IS NULL LIMIT 1`)
        .get(nowIso, requestedShopId) as any;
      if (!one) {
        return res.status(404).json({ success: false, error: 'المحل المحدد غير موجود.' });
      }
      if (one.owner_user_id !== userId && !isAdmin) {
        return res.status(403).json({ success: false, error: 'غير مصرح لك بعرض إحصائيات هذا المحل.' });
      }
      shopRows = [one];
    } else {
      shopRows = db
        .prepare(
          `${buildShopsSelectSql('?')} WHERE sh.owner_user_id = ? AND sh.deleted_at IS NULL ORDER BY sh.created_at DESC`
        )
        .all(nowIso, userId) as any[];
    }

    const shops = shopRows.map((r) =>
      serializeShopRow(r, { includePrivate: true, viewerAuthenticated: true, settings })
    );
    const shopIds = shopRows.map((r) => r.id);

    const shopViews = shopRows.reduce((acc, r) => acc + Number(r.views_count || 0), 0);
    const storeViews = shopRows.reduce((acc, r) => acc + Number(r.store_views_count || 0), 0);
    const shopPhoneClicks = shopRows.reduce((acc, r) => acc + Number(r.phone_clicks_count || 0), 0);
    const shopWhatsappClicks = shopRows.reduce((acc, r) => acc + Number(r.whatsapp_clicks_count || 0), 0);

    let productViews = 0;
    let productPhoneClicks = 0;
    let productWhatsappClicks = 0;
    let totalProducts = 0;
    let activeProducts = 0;
    let soldProducts = 0;
    let topProducts: any[] = [];

    if (shopIds.length > 0) {
      const ph = shopIds.map(() => '?').join(',');
      const prodStats = db
        .prepare(`
          SELECT
            COUNT(*) AS total_products,
            SUM(CASE WHEN moderation_status = 'approved' AND stock_status IN ('in_stock', 'made_to_order') THEN 1 ELSE 0 END) AS active_products,
            SUM(CASE WHEN stock_status = 'sold' THEN 1 ELSE 0 END) AS sold_products,
            SUM(COALESCE(views_count, 0)) AS prod_views,
            SUM(COALESCE(phone_clicks_count, 0)) AS prod_phone,
            SUM(COALESCE(whatsapp_clicks_count, 0)) AS prod_wa
          FROM sagha_shop_products
          WHERE shop_id IN (${ph}) AND deleted_at IS NULL
        `)
        .get(...shopIds) as any;

      totalProducts = Number(prodStats?.total_products || 0);
      activeProducts = Number(prodStats?.active_products || 0);
      soldProducts = Number(prodStats?.sold_products || 0);
      productViews = Number(prodStats?.prod_views || 0);
      productPhoneClicks = Number(prodStats?.prod_phone || 0);
      productWhatsappClicks = Number(prodStats?.prod_wa || 0);

      const topRows = db
        .prepare(`
          ${PRODUCT_SELECT_JOINS}
          WHERE p.shop_id IN (${ph}) AND p.deleted_at IS NULL
          ORDER BY (COALESCE(p.views_count, 0) + COALESCE(p.phone_clicks_count, 0) * 3 + COALESCE(p.whatsapp_clicks_count, 0) * 3) DESC,
                   p.created_at DESC
          LIMIT 10
        `)
        .all(...shopIds) as any[];
      const imgMap = loadImagesForProductIds(
        db,
        topRows.map((r) => r.id)
      );
      topProducts = topRows.map((r) =>
        serializeProductRow(r, imgMap.get(r.id) || [], liveGold, {
          includePrivate: true,
          viewerAuthenticated: true,
          settings,
        })
      );
    }

    const listingStats = db
      .prepare(`
        SELECT
          COUNT(*) AS total_listings,
          SUM(CASE WHEN status = 'published' AND moderation_status = 'approved' AND (expires_at IS NULL OR expires_at > ?) THEN 1 ELSE 0 END) AS published_listings,
          SUM(COALESCE(views_count, 0)) AS listing_views,
          SUM(COALESCE(phone_clicks_count, 0)) AS listing_phone,
          SUM(COALESCE(whatsapp_clicks_count, 0)) AS listing_wa
        FROM sagha_used_listings
        WHERE user_id = ? AND deleted_at IS NULL
      `)
      .get(nowIso, userId) as any;

    const totalListings = Number(listingStats?.total_listings || 0);
    const publishedListings = Number(listingStats?.published_listings || 0);
    const listingViews = Number(listingStats?.listing_views || 0);
    const listingPhoneClicks = Number(listingStats?.listing_phone || 0);
    const listingWhatsappClicks = Number(listingStats?.listing_wa || 0);

    let shareClicks = 0;
    if (shopIds.length > 0) {
      const ph = shopIds.map(() => '?').join(',');
      const shareRow = db
        .prepare(`
          SELECT COUNT(*) AS cnt
          FROM sagha_analytics_events
          WHERE event_type = 'share_click'
            AND (
              shop_id IN (${ph})
              OR (entity_type = 'listing' AND entity_id IN (SELECT id FROM sagha_used_listings WHERE user_id = ? AND deleted_at IS NULL))
            )
        `)
        .get(...shopIds, userId) as { cnt: number };
      shareClicks = Number(shareRow?.cnt || 0);
    } else {
      const shareRow = db
        .prepare(`
          SELECT COUNT(*) AS cnt
          FROM sagha_analytics_events
          WHERE event_type = 'share_click'
            AND entity_type = 'listing'
            AND entity_id IN (SELECT id FROM sagha_used_listings WHERE user_id = ? AND deleted_at IS NULL)
        `)
        .get(userId) as { cnt: number };
      shareClicks = Number(shareRow?.cnt || 0);
    }

    const primaryShopId = shopRows[0]?.id || null;
    const latestSubRow = primaryShopId
      ? (db
          .prepare(`
            SELECT s.*, p.name_ar AS plan_name_ar, p.name_en AS plan_name_en, p.max_products, p.max_images_per_product
            FROM sagha_shop_subscriptions s
            JOIN sagha_store_plans p ON p.id = s.plan_id
            WHERE s.shop_id = ?
            ORDER BY CASE WHEN s.status IN ('active', 'trial') AND s.expires_at > ? THEN 0 ELSE 1 END, s.created_at DESC
            LIMIT 1
          `)
          .get(primaryShopId, nowIso) as any)
      : null;

    return res.json({
      success: true,
      overview: {
        shopViews,
        storeViews,
        productViews,
        listingViews,
        phoneClicks: shopPhoneClicks + productPhoneClicks + listingPhoneClicks,
        whatsappClicks: shopWhatsappClicks + productWhatsappClicks + listingWhatsappClicks,
        shareClicks,
        totalProducts,
        activeProducts,
        soldProducts,
        totalListings,
        publishedListings,
      },
      topProducts,
      shops,
      subscriptionSummary: latestSubRow ? serializeSubscriptionRow(latestSubRow) : null,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب إحصائيات التاجر.' });
  }
});

saghaPublicRouter.get('/subscriptions/plans', (_req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const plans = (
      db.prepare('SELECT * FROM sagha_store_plans WHERE is_active = 1 ORDER BY monthly_price_egp ASC').all() as any[]
    ).map(serializeStorePlanRow);
    return res.json({ success: true, plans });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب باقات المتاجر.' });
  }
});

saghaPublicRouter.post('/subscriptions/prepare-order', requireAuth, async (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const { shopId, planId, billingPeriod } = req.body || {};

    const validated = validateAndPriceSaghaStoreOrder({
      shopId: String(shopId || ''),
      planId: planId ? String(planId) : undefined,
      billingPeriod: billingPeriod ? String(billingPeriod) : 'monthly',
      actorUserId: userId,
      isAdmin: false,
    });

    if (!validated.ok) {
      return res.status(validated.statusCode || 400).json({ success: false, error: validated.error });
    }

    const fx = await getUsdToEgpRate();
    const amountEgp = validated.expectedPriceEgp!;
    const amountUsd = Number((amountEgp / Math.max(1, fx.rate)).toFixed(2));
    const orderId = `SAGHA-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const nowIso = new Date().toISOString();

    const subscriptionId = runInSaghaTransaction((txDb) => {
      const id = `ssub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      txDb
        .prepare(`
          INSERT INTO sagha_shop_subscriptions (
            id, shop_id, owner_user_id, plan_id, billing_period,
            amount_egp, currency, status, starts_at, expires_at,
            payment_reference, gateway, activated_by, admin_reason, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'EGP', 'pending_payment', NULL, NULL, NULL, NULL, NULL, NULL, ?, ?)
        `)
        .run(
          id,
          validated.shop.id,
          userId,
          validated.plan.id,
          validated.billingPeriod!,
          amountEgp,
          nowIso,
          nowIso
        );
      return id;
    });

    return res.json({
      success: true,
      subscriptionId,
      orderId,
      amountEgp,
      amountUsd,
      currency: 'EGP',
      billingPeriod: validated.billingPeriod,
      durationDays: validated.durationDays,
      plan: serializeStorePlanRow(validated.plan),
      shop: {
        id: validated.shop.id,
        nameAr: validated.shop.name_ar,
        slug: validated.shop.slug,
        storeSlug: validated.shop.store_slug || validated.shop.slug,
      },
      orderPayload: {
        id: orderId,
        subscriptionId,
        shopId: validated.shop.id,
        planId: validated.plan.id,
        billingPeriod: validated.billingPeriod,
        currency: 'EGP',
        gatewayCurrency: 'EGP',
        amountEgp,
        amountUsd,
        item: {
          id: validated.plan.id,
          type: 'sagha_store',
          shopId: validated.shop.id,
          planId: validated.plan.id,
          billingPeriod: validated.billingPeriod,
          nameAr: `${validated.plan.name_ar} (${validated.billingPeriod === 'annual' ? 'سنوي' : 'شهري'})`,
          nameEn: `${validated.plan.name_en} (${validated.billingPeriod})`,
          amountEgp,
          amountUsd,
        },
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تجهيز طلب اشتراك المتجر.' });
  }
});

// ============================================================================
// 5. PUBLIC IMAGE UPLOAD, FAVORITES, REPORTS & ANALYTICS EVENTS
// ============================================================================

saghaPublicRouter.post(
  '/upload-image',
  requireAuth,
  uploadImageLimiter,
  async (req: Request, res: Response) => {
    try {
      const db = getSaghaDb();
      const settings = getSaghaSettings(db);
      const dataUrl = String(req.body?.dataUrl || req.body?.fileData || '');
      const folder = String(req.body?.folder || 'listings');

      const uploaded = await savePublicSaghaImage({
        dataUrl,
        folder,
        maxImageSizeMb: settings.maxImageSizeMb,
      });

      return res.json(uploaded);
    } catch (err: any) {
      if (err instanceof SaghaMediaError) {
        return res.status(err.statusCode).json({ success: false, error: err.message });
      }
      return res.status(500).json({ success: false, error: err?.message || 'تعذر رفع الصورة.' });
    }
  }
);

saghaPublicRouter.get('/favorites', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const settings = getSaghaSettings(db);
    const userId = req.user!.userId;
    const nowIso = new Date().toISOString();
    const liveGold = getLiveEgyptGoldSnapshot();

    const favRows = db
      .prepare('SELECT * FROM sagha_favorites WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as Array<{ id: string; entity_type: string; entity_id: string; created_at: string }>;

    const listingIds = favRows.filter((f) => f.entity_type === 'listing').map((f) => f.entity_id);
    const shopIds = favRows
      .filter((f) => f.entity_type === 'shop' || f.entity_type === 'store')
      .map((f) => f.entity_id);
    const productIds = favRows.filter((f) => f.entity_type === 'product').map((f) => f.entity_id);

    let listings: any[] = [];
    if (listingIds.length > 0) {
      const ph = listingIds.map(() => '?').join(',');
      const lRows = db
        .prepare(
          `${LISTING_SELECT_JOINS}
           WHERE l.id IN (${ph})
             AND l.status = 'published'
             AND l.moderation_status = 'approved'
             AND l.deleted_at IS NULL
             AND (l.expires_at IS NULL OR l.expires_at > ?)`
        )
        .all(...listingIds, nowIso) as any[];
      const imgMap = loadImagesForListingIds(
        db,
        lRows.map((r) => r.id)
      );
      listings = lRows.map((r) => {
        r.seller_name = getSellerDisplayName(r.user_id);
        return serializeListingRow(r, imgMap.get(r.id) || [], liveGold, {
          isOwnerOrAdmin: false,
          viewerAuthenticated: true,
          settings,
        });
      });
    }

    let shops: any[] = [];
    if (shopIds.length > 0) {
      const ph = shopIds.map(() => '?').join(',');
      const sRows = db
        .prepare(
          `${buildShopsSelectSql('?')} WHERE sh.id IN (${ph}) AND sh.shop_status = 'active' AND sh.deleted_at IS NULL`
        )
        .all(nowIso, ...shopIds) as any[];
      shops = sRows.map((r) =>
        serializeShopRow(r, { includePrivate: false, viewerAuthenticated: true, settings })
      );
    }

    let products: any[] = [];
    if (productIds.length > 0) {
      const ph = productIds.map(() => '?').join(',');
      const pRows = db
        .prepare(
          `${PRODUCT_SELECT_JOINS}
           WHERE p.id IN (${ph})
             AND p.deleted_at IS NULL
             AND p.moderation_status = 'approved'
             AND p.stock_status != 'hidden'
             AND sh.shop_status = 'active'
             AND COALESCE(sh.store_admin_suspended, 0) = 0
             AND sh.deleted_at IS NULL
             AND EXISTS (
               SELECT 1 FROM sagha_shop_subscriptions sub
               WHERE sub.shop_id = sh.id
                 AND sub.status IN ('active', 'trial')
                 AND sub.expires_at IS NOT NULL
                 AND sub.expires_at > ?
             )`
        )
        .all(...productIds, nowIso) as any[];
      const imgMap = loadImagesForProductIds(
        db,
        pRows.map((r) => r.id)
      );
      products = pRows.map((r) =>
        serializeProductRow(r, imgMap.get(r.id) || [], liveGold, {
          includePrivate: false,
          viewerAuthenticated: true,
          settings,
        })
      );
    }

    return res.json({
      success: true,
      favorites: favRows.map((f) => ({
        id: f.id,
        entityType: f.entity_type,
        entityId: f.entity_id,
        createdAt: f.created_at,
      })),
      listings,
      shops,
      products,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر جلب المفضلة.' });
  }
});

saghaPublicRouter.post('/favorites/toggle', requireAuth, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const userId = req.user!.userId;
    const entityType = String(req.body?.entityType || '').trim().toLowerCase();
    const entityId = String(req.body?.entityId || '').trim();

    if (!['listing', 'shop', 'store', 'product'].includes(entityType) || !entityId) {
      return res.status(400).json({ success: false, error: 'نوع العنصر أو المعرف غير صالح.' });
    }

    const existing = db
      .prepare('SELECT id FROM sagha_favorites WHERE user_id = ? AND entity_type = ? AND entity_id = ? LIMIT 1')
      .get(userId, entityType, entityId) as { id: string } | undefined;

    if (existing) {
      db.prepare('DELETE FROM sagha_favorites WHERE id = ?').run(existing.id);
      return res.json({ success: true, favorited: false });
    }

    const id = `sfav_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(
      'INSERT INTO sagha_favorites (id, user_id, entity_type, entity_id, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(id, userId, entityType, entityId, new Date().toISOString());

    return res.json({ success: true, favorited: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تحديث المفضلة.' });
  }
});

saghaPublicRouter.post('/reports', reportLimiter, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const entityType = String(req.body?.entityType || '').trim().toLowerCase();
    const entityId = String(req.body?.entityId || '').trim();
    const reason = String(req.body?.reason || '').trim().slice(0, 160);
    const details = req.body?.details ? String(req.body.details).trim().slice(0, 1500) : null;

    if (!['listing', 'shop', 'store', 'product', 'user'].includes(entityType) || !entityId || reason.length < 3) {
      return res.status(400).json({ success: false, error: 'يرجى تحديد سبب البلاغ بشكل واضح.' });
    }

    const id = `srpt_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(`
      INSERT INTO sagha_reports (
        id, reporter_user_id, entity_type, entity_id, reason, details, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
    `).run(id, req.user?.userId || null, entityType, entityId, reason, details, new Date().toISOString());

    notifySaghaAdmins({
      title: 'بلاغ جديد في الصاغة',
      body: `بلاغ جديد في الصاغة (${entityType}): ${reason}`,
      link: '/admin',
    });

    return res.status(201).json({
      success: true,
      reportId: id,
      message: 'تم استلام بلاغك وسيتم فحصه من فريق مراجعة الصاغة.',
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر إرسال البلاغ.' });
  }
});

saghaPublicRouter.post('/events/track', analyticsLimiter, (req: Request, res: Response) => {
  try {
    const db = getSaghaDb();
    const entityType = String(req.body?.entityType || '').trim().toLowerCase();
    const entityId = String(req.body?.entityId || '').trim();
    const eventType = String(req.body?.eventType || '').trim().toLowerCase();

    if (
      !['listing', 'shop', 'store', 'product'].includes(entityType) ||
      !['view', 'phone_click', 'whatsapp_click', 'share_click'].includes(eventType) ||
      !entityId
    ) {
      return res.status(400).json({ success: false, error: 'بيانات الحدث غير صالحة.' });
    }

    const ip = getClientIp(req);
    const ua = String(req.headers['user-agent'] || '').slice(0, 120);
    const actorKey = req.user?.userId || `${ip}:${ua}`;
    const hourBucket = new Date().toISOString().slice(0, 13); // YYYY-MM-DDTHH
    const dedupeHash = crypto
      .createHash('sha256')
      .update(`${actorKey}|${entityType}|${entityId}|${eventType}|${hourBucket}`)
      .digest('hex')
      .slice(0, 32);

    const oneHourAgoIso = new Date(Date.now() - 3600_000).toISOString();
    const duplicate = db
      .prepare('SELECT id FROM sagha_analytics_events WHERE dedupe_hash = ? AND created_at > ? LIMIT 1')
      .get(dedupeHash, oneHourAgoIso);

    if (duplicate) {
      return res.json({ success: true, counted: false, deduplicated: true });
    }

    const nowIso = new Date().toISOString();
    runInSaghaTransaction((txDb) => {
      let shopId: string | null = null;
      if (entityType === 'shop' || entityType === 'store') {
        const sh = txDb
          .prepare('SELECT id FROM sagha_shops WHERE id = ? OR store_slug = ? OR slug = ? LIMIT 1')
          .get(entityId, entityId, entityId) as { id: string } | undefined;
        shopId = sh?.id || entityId;
      } else if (entityType === 'product') {
        const pr = txDb
          .prepare('SELECT id, shop_id FROM sagha_shop_products WHERE id = ? OR slug = ? LIMIT 1')
          .get(entityId, entityId) as { id: string; shop_id: string } | undefined;
        shopId = pr?.shop_id || null;
      }

      txDb
        .prepare(`
          INSERT INTO sagha_analytics_events (
            user_id, entity_type, entity_id, shop_id, event_type, dedupe_hash, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
        .run(req.user?.userId || null, entityType, entityId, shopId, eventType, dedupeHash, nowIso);

      if (entityType === 'listing') {
        const col =
          eventType === 'view'
            ? 'views_count'
            : eventType === 'phone_click'
            ? 'phone_clicks_count'
            : eventType === 'whatsapp_click'
            ? 'whatsapp_clicks_count'
            : null;
        if (col) {
          txDb
            .prepare(`UPDATE sagha_used_listings SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = ? OR slug = ?`)
            .run(entityId, entityId);
        }
      } else if (entityType === 'shop') {
        const col =
          eventType === 'view'
            ? 'views_count'
            : eventType === 'phone_click'
            ? 'phone_clicks_count'
            : eventType === 'whatsapp_click'
            ? 'whatsapp_clicks_count'
            : null;
        if (col && shopId) {
          txDb
            .prepare(`UPDATE sagha_shops SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = ?`)
            .run(shopId);
        }
      } else if (entityType === 'store') {
        const col =
          eventType === 'view'
            ? 'store_views_count'
            : eventType === 'phone_click'
            ? 'phone_clicks_count'
            : eventType === 'whatsapp_click'
            ? 'whatsapp_clicks_count'
            : null;
        if (col && shopId) {
          txDb
            .prepare(`UPDATE sagha_shops SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = ?`)
            .run(shopId);
        }
      } else if (entityType === 'product') {
        const col =
          eventType === 'view'
            ? 'views_count'
            : eventType === 'phone_click'
            ? 'phone_clicks_count'
            : eventType === 'whatsapp_click'
            ? 'whatsapp_clicks_count'
            : null;
        if (col) {
          txDb
            .prepare(`UPDATE sagha_shop_products SET ${col} = COALESCE(${col}, 0) + 1 WHERE id = ? OR slug = ?`)
            .run(entityId, entityId);
        }
      }
    });

    return res.json({ success: true, counted: true });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'تعذر تسجيل التفاعل.' });
  }
});
