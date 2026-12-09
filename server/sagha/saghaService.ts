import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';
import { appendAuditLog } from '../masterAdmin/auditAndVersioning';
import type { AuditLogEntry } from '../masterAdmin/types';
import { getSaghaDb, runInSaghaTransaction } from './db';
import { DEFAULT_SAGHA_SETTINGS } from './egyptLocationsSeed';
import {
  removePrivateShopKycFiles,
  removePublicSaghaUploadByUrl,
} from './mediaService';
import type {
  LiveEgyptGoldSnapshot,
  SaghaBillingPeriod,
  SaghaGoldType,
  SaghaKarat,
  SaghaLifecycleSweepResult,
  SaghaModuleDeps,
  SaghaPricingMode,
  SaghaReferenceGoldBreakdown,
  SaghaSettingsConfig,
  SaghaStockStatus,
  SaghaStoreStatus,
  StoredKycDocumentMeta,
} from './types';

export const VALID_SAGHA_KARATS = new Set<number>([24, 22, 21, 18, 14, 12, 9]);

export const VALID_SAGHA_GOLD_TYPES = new Set<SaghaGoldType>([
  'yellow_gold',
  'white_gold',
  'rose_gold',
  'bullion_24k',
  'gold_coin',
]);

export const VALID_SAGHA_STOCK_STATUSES = new Set<SaghaStockStatus>([
  'in_stock',
  'out_of_stock',
  'made_to_order',
  'sold',
  'hidden',
]);

export const RESERVED_SAGHA_STORE_SLUGS = new Set<string>([
  'post',
  'add-listing',
  'new-listing',
  'create-listing',
  'my-listings',
  'favorites',
  'create-shop',
  'register-shop',
  'my-shop',
  'merchant',
  'manage',
  'subscribe',
  'sell',
  'my-account',
  'edit-listing',
  'workspace',
  'used',
  'used-gold',
  'listings',
  'listing',
  'shops',
  'shop',
  'stores',
  'store',
  'products',
  'product',
  'bullion',
  'search',
  'location',
  'governorate',
  'category',
  'mine',
  'admin',
]);

export const SAGHA_SHOP_DISCLAIMER_AR =
  'صفحة تعريفية بالمحل في دليل الصاغة — المنصة لا تتوسط في عمليات البيع المباشر، وشارة التوثيق تعني مراجعة مستندات النشاط التجاري المقدمة فقط.';

export const SAGHA_SHOP_DISCLAIMER_EN =
  'Directory profile for informational discovery — نبض الذهب مباشر does not broker direct sales; verification indicates review of submitted commercial documents only.';

export const SAGHA_NON_BINDING_PRICE_NOTICE_AR =
  'السعر الاسترشادي للذهب الخام محسوب آلياً وفق المؤشر اللحظي؛ السعر النهائي المعروض من التاجر استرشادي غير ملزم بالتنفيذ الفوري ويخضع للتأكيد المباشر مع المتجر وقت الشراء.';

export const SAGHA_NON_BINDING_PRICE_NOTICE_EN =
  'Raw gold value is calculated from live spot indicators; the merchant final price is indicative and subject to direct confirmation with the store at the time of purchase.';

let moduleDeps: SaghaModuleDeps = {};

export function initSaghaModule(deps: SaghaModuleDeps): void {
  moduleDeps = { ...moduleDeps, ...deps };
  // Ensure SQLite DB + migrations + reference seed are initialized cleanly
  getSaghaDb();
}

export function notifySaghaUser(params: {
  userId: string;
  title: string;
  body: string;
  link?: string;
}): void {
  if (!params.userId || params.userId.startsWith('deleted_user_')) return;
  try {
    if (moduleDeps.notifyUser) {
      void Promise.resolve(moduleDeps.notifyUser(params)).catch(() => {});
    }
  } catch {
    // Non-blocking notification dispatch
  }
}

export function notifySaghaAdmins(params: {
  title: string;
  body: string;
  link?: string;
}): void {
  try {
    if (moduleDeps.notifyAdmins) {
      void Promise.resolve(moduleDeps.notifyAdmins(params)).catch(() => {});
    }
  } catch {
    // Non-blocking admin notification dispatch
  }
}

export function recordSaghaAudit(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): void {
  try {
    const logger = moduleDeps.auditLogger || appendAuditLog;
    logger(entry);
  } catch {
    // Never break business flow on audit write failure
  }
}

export function logSaghaModeration(
  db: DatabaseSync,
  params: {
    entityType: string;
    entityId: string;
    action: string;
    moderatorId: string;
    moderatorEmail?: string;
    moderatorRole?: string;
    reason?: string;
    before?: unknown;
    after?: unknown;
  }
): string {
  const id = `smod_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const nowIso = new Date().toISOString();
  db.prepare(`
    INSERT INTO sagha_moderation_logs (
      id, entity_type, entity_id, action,
      moderator_id, moderator_email, moderator_role, reason,
      before_json, after_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    params.entityType,
    params.entityId,
    params.action,
    params.moderatorId,
    params.moderatorEmail || null,
    params.moderatorRole || null,
    params.reason || null,
    params.before !== undefined ? JSON.stringify(params.before) : null,
    params.after !== undefined ? JSON.stringify(params.after) : null,
    nowIso
  );
  return id;
}

const AR_CHAR_MAP: Record<string, string> = {
  أ: 'a', إ: 'e', آ: 'a', ا: 'a', ء: 'a', ئ: 'e', ؤ: 'o',
  ب: 'b', ت: 't', ث: 'th', ج: 'g', ح: 'h', خ: 'kh',
  د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh',
  ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: 'a', غ: 'gh',
  ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n',
  ه: 'h', ة: 'a', و: 'w', ي: 'y', ى: 'a',
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
};

export function slugifySaghaText(raw: string, fallbackPrefix = 'item'): string {
  let out = '';
  for (const ch of String(raw || '').trim().toLowerCase()) {
    if (AR_CHAR_MAP[ch] !== undefined) {
      out += AR_CHAR_MAP[ch];
    } else if (/[a-z0-9]/.test(ch)) {
      out += ch;
    } else if (/[\s\-_/]+/.test(ch)) {
      out += '-';
    }
  }
  const cleaned = out
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 56);
  return cleaned || fallbackPrefix;
}

export function isSaghaStoreSlugAvailable(
  db: DatabaseSync,
  rawCandidate: string,
  excludeShopId?: string
): boolean {
  const clean = rawCandidate.trim().toLowerCase();
  if (!clean || clean.length < 3 || RESERVED_SAGHA_STORE_SLUGS.has(clean)) {
    return false;
  }
  const row = excludeShopId
    ? db
        .prepare(
          'SELECT 1 FROM sagha_shops WHERE (LOWER(slug) = ? OR LOWER(COALESCE(store_slug, \'\')) = ?) AND id != ? LIMIT 1'
        )
        .get(clean, clean, excludeShopId)
    : db
        .prepare(
          'SELECT 1 FROM sagha_shops WHERE LOWER(slug) = ? OR LOWER(COALESCE(store_slug, \'\')) = ? LIMIT 1'
        )
        .get(clean, clean);
  return !row;
}

export function generateUniqueSaghaSlug(
  db: DatabaseSync,
  table: 'sagha_used_listings' | 'sagha_shops' | 'sagha_shop_products' | 'sagha_categories',
  baseText: string,
  prefix: string,
  alwaysAppendShortId = false
): string {
  const baseSlug = slugifySaghaText(baseText, prefix);

  if (table === 'sagha_shops') {
    if (!alwaysAppendShortId && isSaghaStoreSlugAvailable(db, baseSlug)) {
      return baseSlug;
    }
    for (let i = 0; i < 8; i++) {
      const suffix = crypto.randomBytes(3).toString('hex');
      const candidate = `${baseSlug}-${suffix}`;
      if (isSaghaStoreSlugAvailable(db, candidate)) {
        return candidate;
      }
    }
    return `${baseSlug}-${Date.now().toString(36)}`;
  }

  const checkStmt = db.prepare(`SELECT 1 FROM ${table} WHERE slug = ? LIMIT 1`);

  if (!alwaysAppendShortId && !RESERVED_SAGHA_STORE_SLUGS.has(baseSlug)) {
    const exists = checkStmt.get(baseSlug);
    if (!exists) return baseSlug;
  }

  for (let i = 0; i < 8; i++) {
    const suffix = crypto.randomBytes(3).toString('hex');
    const candidate = `${baseSlug}-${suffix}`;
    if (!checkStmt.get(candidate)) {
      return candidate;
    }
  }
  return `${baseSlug}-${Date.now().toString(36)}`;
}

export function getLiveEgyptGoldSnapshot(): LiveEgyptGoldSnapshot {
  try {
    const snap = moduleDeps.getMetalsSnapshot?.();
    const gramsEgp = snap?.gramsEgp;
    const egpRate = typeof snap?.currencies?.EGP === 'number' && snap.currencies.EGP > 0 ? snap.currencies.EGP : null;
    const ounceUsd = typeof snap?.goldOunceUsd === 'number' && snap.goldOunceUsd > 0 ? snap.goldOunceUsd : null;

    if (gramsEgp && typeof gramsEgp.k21 === 'number' && gramsEgp.k21 > 0) {
      return {
        available: true,
        k24: Number(gramsEgp.k24) || null,
        k22: Number(gramsEgp.k22) || null,
        k21: Number(gramsEgp.k21) || null,
        k18: Number(gramsEgp.k18) || null,
        k14: Number(gramsEgp.k14) || null,
        k12: Number(gramsEgp.k12) || null,
        k9: Number(gramsEgp.k9) || null,
        pound: Number(gramsEgp.pound) || null,
        ounceUsd,
        egpRate,
        updatedAt: typeof snap?.lastUpdated === 'string' ? snap.lastUpdated : new Date().toISOString(),
      };
    }
  } catch {
    // ignore snapshot read error
  }

  return {
    available: false,
    k24: null,
    k22: null,
    k21: null,
    k18: null,
    k14: null,
    k12: null,
    k9: null,
    pound: null,
    ounceUsd: null,
    egpRate: null,
    updatedAt: null,
  };
}

export function getGramPriceForKarat(
  karat: number,
  liveGold: LiveEgyptGoldSnapshot
): number | null {
  switch (Number(karat)) {
    case 24:
      return liveGold.k24;
    case 22:
      return liveGold.k22;
    case 21:
      return liveGold.k21;
    case 18:
      return liveGold.k18;
    case 14:
      return liveGold.k14;
    case 12:
      return liveGold.k12;
    case 9:
      return liveGold.k9;
    default:
      return null;
  }
}

export function computeReferenceGoldBreakdown(
  params: {
    karat: number;
    weightGrams: number;
    pricingMode?: SaghaPricingMode | string;
    referenceGoldPriceEgp?: number | null;
    makingFeeEgp?: number | null;
    additionalFeesEgp?: number | null;
    finalPriceEgp: number;
  },
  liveGold: LiveEgyptGoldSnapshot
): SaghaReferenceGoldBreakdown {
  const karat = Number(params.karat);
  const weightGrams = Number(params.weightGrams);
  const liveGram = getGramPriceForKarat(karat, liveGold);
  const fallbackGram =
    typeof params.referenceGoldPriceEgp === 'number' && params.referenceGoldPriceEgp > 0
      ? params.referenceGoldPriceEgp
      : null;
  const referenceGramPriceEgp = liveGram ?? fallbackGram;
  const pureGoldValueEgp =
    referenceGramPriceEgp !== null && weightGrams > 0
      ? Math.round(referenceGramPriceEgp * weightGrams)
      : null;
  const makingFeeTotalEgp = Math.max(0, Number(params.makingFeeEgp || 0));
  const additionalFeesEgp = Math.max(0, Number(params.additionalFeesEgp || 0));

  const merchantFinalPriceEgp =
    params.pricingMode === 'live_reference_assisted' && pureGoldValueEgp !== null
      ? Math.max(1, Math.round(pureGoldValueEgp + makingFeeTotalEgp + additionalFeesEgp))
      : Math.round(Number(params.finalPriceEgp));

  return {
    karat,
    weightGrams,
    referenceGramPriceEgp,
    pureGoldValueEgp,
    makingFeeTotalEgp,
    additionalFeesEgp,
    merchantFinalPriceEgp,
    referenceUpdatedAt: liveGold.updatedAt,
    nonBindingNoticeAr: SAGHA_NON_BINDING_PRICE_NOTICE_AR,
    nonBindingNoticeEn: SAGHA_NON_BINDING_PRICE_NOTICE_EN,
  };
}

export function getSaghaSettings(db: DatabaseSync = getSaghaDb()): SaghaSettingsConfig {
  const rows = db
    .prepare('SELECT key, value_json FROM sagha_settings')
    .all() as unknown as Array<{ key: string; value_json: string }>;

  const merged: SaghaSettingsConfig = { ...DEFAULT_SAGHA_SETTINGS };
  for (const row of rows) {
    try {
      if (!(row.key in DEFAULT_SAGHA_SETTINGS)) continue;
      const expectedType = typeof (DEFAULT_SAGHA_SETTINGS as any)[row.key];
      const val = JSON.parse(row.value_json);

      if (expectedType === 'boolean' && typeof val === 'boolean') {
        (merged as any)[row.key] = val;
      } else if (expectedType === 'string' && typeof val === 'string') {
        (merged as any)[row.key] = val;
      } else if (expectedType === 'number' && typeof val === 'number' && Number.isFinite(val) && val >= 0) {
        (merged as any)[row.key] = val;
      }
    } catch {
      // ignore malformed setting
    }
  }
  return merged;
}

function coerceBool(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (val === 1 || val === '1' || val === 'true') return true;
  if (val === 0 || val === '0' || val === 'false') return false;
  return fallback;
}

function coerceInt(val: unknown, fallback: number, min: number, max: number): number {
  if (val === undefined || val === null || val === '') return fallback;
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

function coerceStr(val: unknown, fallback: string, maxLen: number): string {
  if (val === undefined || val === null) return fallback;
  return String(val).trim().slice(0, maxLen);
}

export function updateSaghaSettings(
  rawInput: Record<string, any>,
  updatedBy: string
): SaghaSettingsConfig {
  return runInSaghaTransaction((db) => {
    const current = getSaghaSettings(db);
    // Support flat keys OR grouped sub-objects (platform, privacy, contact, uploads, durations)
    const flat: Record<string, any> = {
      ...(typeof rawInput?.platform === 'object' && rawInput.platform ? rawInput.platform : {}),
      ...(typeof rawInput?.privacy === 'object' && rawInput.privacy ? rawInput.privacy : {}),
      ...(typeof rawInput?.contact === 'object' && rawInput.contact ? rawInput.contact : {}),
      ...(typeof rawInput?.uploads === 'object' && rawInput.uploads ? rawInput.uploads : {}),
      ...(typeof rawInput?.durations === 'object' && rawInput.durations ? rawInput.durations : {}),
      ...(typeof rawInput?.uploadsAndDurations === 'object' && rawInput.uploadsAndDurations
        ? rawInput.uploadsAndDurations
        : {}),
      ...(rawInput || {}),
    };

    const next: SaghaSettingsConfig = {
      // Platform
      enableUsedGold: coerceBool(flat.enableUsedGold, current.enableUsedGold),
      enableShopsDirectory: coerceBool(flat.enableShopsDirectory, current.enableShopsDirectory),
      enableMerchantStores: coerceBool(flat.enableMerchantStores, current.enableMerchantStores),
      requireProductModeration: coerceBool(flat.requireProductModeration, current.requireProductModeration),
      maintenanceBannerAr: coerceStr(flat.maintenanceBannerAr, current.maintenanceBannerAr, 500),
      maintenanceBannerEn: coerceStr(flat.maintenanceBannerEn, current.maintenanceBannerEn, 500),

      // Privacy
      defaultShowPhone: coerceBool(flat.defaultShowPhone, current.defaultShowPhone),
      defaultShowWhatsapp: coerceBool(flat.defaultShowWhatsapp, current.defaultShowWhatsapp),
      requireAuthToViewPhone: coerceBool(flat.requireAuthToViewPhone, current.requireAuthToViewPhone),
      hideExactMapPinByDefault: coerceBool(flat.hideExactMapPinByDefault, current.hideExactMapPinByDefault),

      // Contact
      supportPhone: coerceStr(flat.supportPhone, current.supportPhone, 40),
      supportWhatsapp: coerceStr(flat.supportWhatsapp, current.supportWhatsapp, 40),
      supportEmail: coerceStr(flat.supportEmail, current.supportEmail, 120),
      allowPhoneContact: coerceBool(flat.allowPhoneContact, current.allowPhoneContact),
      allowWhatsappContact: coerceBool(flat.allowWhatsappContact, current.allowWhatsappContact),

      // Uploads & Durations
      maxImagesPerListing: coerceInt(flat.maxImagesPerListing, current.maxImagesPerListing, 1, 20),
      maxImageSizeMb: coerceInt(flat.maxImageSizeMb, current.maxImageSizeMb, 1, 20),
      maxShopGalleryImages: coerceInt(flat.maxShopGalleryImages, current.maxShopGalleryImages, 1, 30),
      maxKycDocs: coerceInt(flat.maxKycDocs, current.maxKycDocs, 1, 10),
      listingExpiryDays: coerceInt(flat.listingExpiryDays, current.listingExpiryDays, 1, 365),
      listingRenewalDays: coerceInt(flat.listingRenewalDays, current.listingRenewalDays, 1, 365),
      maxListingRenewals: coerceInt(flat.maxListingRenewals, current.maxListingRenewals, 0, 50),
      listingExpiryWarningDays: coerceInt(flat.listingExpiryWarningDays, current.listingExpiryWarningDays, 0, 60),
      storeExpiryWarningDays: coerceInt(flat.storeExpiryWarningDays, current.storeExpiryWarningDays, 0, 60),
    };

    const nowIso = new Date().toISOString();
    const upsert = db.prepare(`
      INSERT INTO sagha_settings (key, value_json, updated_by, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_by = excluded.updated_by,
        updated_at = excluded.updated_at
    `);

    for (const [k, v] of Object.entries(next)) {
      upsert.run(k, JSON.stringify(v), updatedBy, nowIso);
    }
    return next;
  });
}

export function getLocationsHierarchy(db: DatabaseSync = getSaghaDb()) {
  const rows = db
    .prepare(`
      SELECT id, parent_id, level, slug, name_ar, name_en, sort_order, is_active
      FROM sagha_locations
      WHERE is_active = 1
      ORDER BY sort_order ASC, id ASC
    `)
    .all() as unknown as Array<{
      id: number;
      parent_id: number | null;
      level: string;
      slug: string;
      name_ar: string;
      name_en: string;
      sort_order: number;
      is_active: number;
    }>;

  const flatLocations = rows.map((r) => ({
    id: Number(r.id),
    parentId: r.parent_id !== null ? Number(r.parent_id) : null,
    level: r.level,
    slug: r.slug,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    sortOrder: Number(r.sort_order || 0),
  }));

  const districtsByCity = new Map<number, Array<{ id: number; parentId: number; slug: string; nameAr: string; nameEn: string }>>();
  const citiesByGov = new Map<
    number,
    Array<{
      id: number;
      parentId: number;
      slug: string;
      nameAr: string;
      nameEn: string;
      districts: Array<{ id: number; parentId: number; slug: string; nameAr: string; nameEn: string }>;
    }>
  >();

  for (const r of flatLocations) {
    if (r.level === 'district' && r.parentId !== null) {
      const list = districtsByCity.get(r.parentId) || [];
      list.push({
        id: r.id,
        parentId: r.parentId,
        slug: r.slug,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
      });
      districtsByCity.set(r.parentId, list);
    }
  }

  for (const r of flatLocations) {
    if (r.level === 'city' && r.parentId !== null) {
      const list = citiesByGov.get(r.parentId) || [];
      list.push({
        id: r.id,
        parentId: r.parentId,
        slug: r.slug,
        nameAr: r.nameAr,
        nameEn: r.nameEn,
        districts: districtsByCity.get(r.id) || [],
      });
      citiesByGov.set(r.parentId, list);
    }
  }

  const governorates = flatLocations
    .filter((r) => r.level === 'governorate')
    .map((g) => ({
      id: g.id,
      slug: g.slug,
      nameAr: g.nameAr,
      nameEn: g.nameEn,
      cities: citiesByGov.get(g.id) || [],
    }));

  return {
    locations: flatLocations,
    governorates,
    locationsTree: governorates,
  };
}

export function validateLocationHierarchy(
  db: DatabaseSync,
  governorateId: number,
  cityId: number,
  districtId: number
): {
  ok: boolean;
  error?: string;
  gov?: { id: number; slug: string; name_ar: string; name_en: string };
  city?: { id: number; parent_id: number; slug: string; name_ar: string; name_en: string };
  dist?: { id: number; parent_id: number; slug: string; name_ar: string; name_en: string };
} {
  const gId = Number(governorateId);
  const cId = Number(cityId);
  const dId = Number(districtId);
  if (!Number.isInteger(gId) || !Number.isInteger(cId) || !Number.isInteger(dId)) {
    return { ok: false, error: 'يرجى اختيار المحافظة والمدينة والمنطقة بشكل صحيح.' };
  }

  const stmt = db.prepare(
    'SELECT id, parent_id, level, slug, name_ar, name_en, is_active FROM sagha_locations WHERE id = ?'
  );
  const gov = stmt.get(gId) as any;
  const city = stmt.get(cId) as any;
  const dist = stmt.get(dId) as any;

  if (!gov || !gov.is_active || gov.level !== 'governorate' || gov.parent_id !== null) {
    return { ok: false, error: 'المحافظة المحددة غير صالحة.' };
  }
  if (!city || !city.is_active || city.level !== 'city' || Number(city.parent_id) !== gId) {
    return { ok: false, error: 'المدينة المحددة لا تتبع المحافظة المختارة.' };
  }
  if (!dist || !dist.is_active || dist.level !== 'district' || Number(dist.parent_id) !== cId) {
    return { ok: false, error: 'المنطقة/الحي المحدد لا يتبع المدينة المختارة.' };
  }

  return { ok: true, gov, city, dist };
}

export function resolveLocationId(
  db: DatabaseSync,
  rawIdOrSlug: unknown,
  expectedLevel?: 'governorate' | 'city' | 'district'
): number | null {
  const s = String(rawIdOrSlug ?? '').trim();
  if (!s || s === 'all') return null;

  if (/^\d+$/.test(s)) {
    const num = Number(s);
    const row = expectedLevel
      ? (db
          .prepare('SELECT id FROM sagha_locations WHERE id = ? AND level = ? LIMIT 1')
          .get(num, expectedLevel) as { id: number } | undefined)
      : (db.prepare('SELECT id FROM sagha_locations WHERE id = ? LIMIT 1').get(num) as
          | { id: number }
          | undefined);
    return row ? Number(row.id) : -1;
  }

  const lower = s.toLowerCase();
  const row = expectedLevel
    ? (db
        .prepare('SELECT id FROM sagha_locations WHERE LOWER(slug) = ? AND level = ? LIMIT 1')
        .get(lower, expectedLevel) as { id: number } | undefined)
    : (db.prepare('SELECT id FROM sagha_locations WHERE LOWER(slug) = ? LIMIT 1').get(lower) as
        | { id: number }
        | undefined);
  return row ? Number(row.id) : -1;
}

export function resolveCategoryId(db: DatabaseSync, rawIdOrSlug: unknown): string | null {
  const s = String(rawIdOrSlug ?? '').trim().toLowerCase();
  if (!s || s === 'all') return null;
  const row = db
    .prepare('SELECT id FROM sagha_categories WHERE LOWER(id) = ? OR LOWER(slug) = ? LIMIT 1')
    .get(s, s) as { id: string } | undefined;
  return row ? row.id : '__nonexistent_category__';
}

export function countApprovedSaghaItemsForScope(
  db: DatabaseSync,
  scope: { governorateId?: number; cityId?: number; categoryId?: string },
  nowIso: string = new Date().toISOString()
): { listingsCount: number; shopsCount: number; productsCount: number; totalCount: number } {
  let listingsCount = 0;
  let shopsCount = 0;
  let productsCount = 0;

  if (scope.categoryId) {
    listingsCount = Number(
      (
        db
          .prepare(`
            SELECT COUNT(*) AS c
            FROM sagha_used_listings
            WHERE category_id = ?
              AND status = 'published'
              AND moderation_status = 'approved'
              AND deleted_at IS NULL
              AND (expires_at IS NULL OR expires_at > ?)
          `)
          .get(scope.categoryId, nowIso) as any
      )?.c || 0
    );

    productsCount = Number(
      (
        db
          .prepare(`
            SELECT COUNT(*) AS c
            FROM sagha_shop_products p
            JOIN sagha_shops sh ON sh.id = p.shop_id
            WHERE p.category_id = ?
              AND p.deleted_at IS NULL
              AND p.moderation_status = 'approved'
              AND p.stock_status != 'hidden'
              AND sh.shop_status = 'active'
              AND sh.deleted_at IS NULL
              AND COALESCE(sh.store_admin_suspended, 0) = 0
              AND EXISTS (
                SELECT 1 FROM sagha_shop_subscriptions sub
                WHERE sub.shop_id = sh.id
                  AND sub.status IN ('active', 'trial')
                  AND sub.expires_at IS NOT NULL
                  AND sub.expires_at > ?
              )
          `)
          .get(scope.categoryId, nowIso) as any
      )?.c || 0
    );

    return {
      listingsCount,
      shopsCount: 0,
      productsCount,
      totalCount: listingsCount + productsCount,
    };
  }

  if (scope.governorateId !== undefined) {
    if (scope.cityId !== undefined) {
      listingsCount = Number(
        (
          db
            .prepare(`
              SELECT COUNT(*) AS c
              FROM sagha_used_listings
              WHERE governorate_id = ?
                AND city_id = ?
                AND status = 'published'
                AND moderation_status = 'approved'
                AND deleted_at IS NULL
                AND (expires_at IS NULL OR expires_at > ?)
            `)
            .get(scope.governorateId, scope.cityId, nowIso) as any
        )?.c || 0
      );
      shopsCount = Number(
        (
          db
            .prepare(`
              SELECT COUNT(*) AS c
              FROM sagha_shops
              WHERE governorate_id = ?
                AND city_id = ?
                AND shop_status = 'active'
                AND deleted_at IS NULL
            `)
            .get(scope.governorateId, scope.cityId) as any
        )?.c || 0
      );
    } else {
      listingsCount = Number(
        (
          db
            .prepare(`
              SELECT COUNT(*) AS c
              FROM sagha_used_listings
              WHERE governorate_id = ?
                AND status = 'published'
                AND moderation_status = 'approved'
                AND deleted_at IS NULL
                AND (expires_at IS NULL OR expires_at > ?)
            `)
            .get(scope.governorateId, nowIso) as any
        )?.c || 0
      );
      shopsCount = Number(
        (
          db
            .prepare(`
              SELECT COUNT(*) AS c
              FROM sagha_shops
              WHERE governorate_id = ?
                AND shop_status = 'active'
                AND deleted_at IS NULL
            `)
            .get(scope.governorateId) as any
        )?.c || 0
      );
    }
  }

  return {
    listingsCount,
    shopsCount,
    productsCount,
    totalCount: listingsCount + shopsCount + productsCount,
  };
}

export function serializeCategoryRow(r: any) {
  return {
    id: r.id,
    scope: r.scope,
    slug: r.slug,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    icon: r.icon || 'Gem',
    sortOrder: Number(r.sort_order || 0),
    isActive: Boolean(r.is_active),
  };
}

export function serializeStorePlanRow(r: any) {
  let features: string[] = [];
  try {
    if (r.features_json) {
      const parsed = JSON.parse(r.features_json);
      if (Array.isArray(parsed)) features = parsed.map(String);
    }
  } catch {
    features = [];
  }

  const monthlyBase = Number(r.monthly_price_egp ?? 99);
  const annualBase = Number(r.annual_price_egp ?? 990);
  const discountPct = Math.max(0, Math.min(100, Number(r.launch_discount_pct || 0)));
  const effectiveMonthlyPriceEgp = Number((monthlyBase * (1 - discountPct / 100)).toFixed(2));
  const effectiveAnnualPriceEgp = Number((annualBase * (1 - discountPct / 100)).toFixed(2));

  return {
    id: r.id,
    code: r.code,
    nameAr: r.name_ar,
    nameEn: r.name_en,
    monthlyPriceEgp: monthlyBase,
    annualPriceEgp: annualBase,
    effectiveMonthlyPriceEgp,
    effectiveAnnualPriceEgp,
    launchDiscountPct: discountPct,
    trialDays: Number(r.trial_days || 0),
    currency: r.currency || 'EGP',
    maxProducts: Number(r.max_products || 200),
    maxImagesPerProduct: Number(r.max_images_per_product || 8),
    features,
    isActive: Boolean(r.is_active),
    updatedAt: r.updated_at,
    // snake_case compatibility aliases
    monthly_price_egp: monthlyBase,
    annual_price_egp: annualBase,
    launch_discount_pct: discountPct,
    trial_days: Number(r.trial_days || 0),
    max_products: Number(r.max_products || 200),
    max_images_per_product: Number(r.max_images_per_product || 8),
    is_active: Boolean(r.is_active),
  };
}

export function getActiveShopSubscription(
  db: DatabaseSync,
  shopId: string,
  nowIso: string = new Date().toISOString()
): any | null {
  const row = db
    .prepare(`
      SELECT
        s.*,
        p.code AS plan_code,
        p.name_ar AS plan_name_ar,
        p.name_en AS plan_name_en,
        p.max_products,
        p.max_images_per_product
      FROM sagha_shop_subscriptions s
      JOIN sagha_store_plans p ON p.id = s.plan_id
      WHERE s.shop_id = ?
        AND s.status IN ('active', 'trial')
        AND s.expires_at IS NOT NULL
        AND s.expires_at > ?
      ORDER BY s.expires_at DESC
      LIMIT 1
    `)
    .get(shopId, nowIso) as any;
  return row || null;
}

export function computeShopStoreStatus(row: any, nowMs: number = Date.now()): SaghaStoreStatus {
  if (Number(row.store_admin_suspended || 0) === 1 || row.shop_status === 'suspended') {
    return 'suspended';
  }
  if (Boolean(row.has_active_store)) {
    return 'active';
  }
  if (Boolean(row.has_pending_sub) || row.latest_sub_status === 'pending_payment') {
    return 'pending';
  }
  const latestExpMs = row.latest_sub_expires_at ? Date.parse(row.latest_sub_expires_at) : 0;
  if (
    row.latest_sub_status === 'expired' ||
    (latestExpMs > 0 && latestExpMs <= nowMs)
  ) {
    return 'expired';
  }
  return 'unsubscribed';
}

export function serializeSubscriptionRow(row: any) {
  if (!row) return null;
  const nowMs = Date.now();
  const expMs = row.expires_at ? Date.parse(row.expires_at) : 0;
  const isExpiredByTime = Boolean(expMs && expMs <= nowMs);
  const effectiveStatus =
    (row.status === 'active' || row.status === 'trial') && isExpiredByTime
      ? 'expired'
      : row.status;
  const daysRemaining =
    expMs > nowMs ? Math.max(0, Math.ceil((expMs - nowMs) / 86_400_000)) : 0;

  return {
    id: row.id,
    shopId: row.shop_id,
    shopNameAr: row.shop_name_ar || undefined,
    shopSlug: row.shop_slug || undefined,
    ownerUserId: row.owner_user_id,
    planId: row.plan_id,
    planNameAr: row.plan_name_ar || undefined,
    planNameEn: row.plan_name_en || undefined,
    billingPeriod: row.billing_period,
    amountEgp: Number(row.amount_egp || 0),
    currency: row.currency || 'EGP',
    status: effectiveStatus,
    startsAt: row.starts_at || null,
    expiresAt: row.expires_at || null,
    expiryWarnedAt: row.expiry_warned_at || null,
    daysRemaining,
    maxProducts: row.max_products !== undefined ? Number(row.max_products) : 200,
    maxImagesPerProduct: row.max_images_per_product !== undefined ? Number(row.max_images_per_product) : 8,
    paymentReference: row.payment_reference || null,
    gateway: row.gateway || null,
    activatedBy: row.activated_by || null,
    adminReason: row.admin_reason || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeListingRow(
  row: any,
  images: any[],
  liveGold: LiveEgyptGoldSnapshot,
  opts?: {
    isOwnerOrAdmin?: boolean;
    viewerAuthenticated?: boolean;
    settings?: SaghaSettingsConfig;
  }
) {
  const isPrivileged = Boolean(opts?.isOwnerOrAdmin);
  const settings = opts?.settings;
  const allowPhoneGlobally = settings ? settings.allowPhoneContact !== false : true;
  const allowWhatsappGlobally = settings ? settings.allowWhatsappContact !== false : true;
  const requireAuthPhone = Boolean(settings?.requireAuthToViewPhone);
  const hideMapPin = Boolean(settings?.hideExactMapPinByDefault);
  const viewerAuthenticated = Boolean(opts?.viewerAuthenticated);

  const showPhone = Boolean(row.show_phone);
  const showWhatsapp = Boolean(row.show_whatsapp);

  const contactRequiresAuth =
    !isPrivileged &&
    requireAuthPhone &&
    !viewerAuthenticated &&
    Boolean((showPhone && allowPhoneGlobally && row.contact_phone) || (showWhatsapp && allowWhatsappGlobally && row.contact_whatsapp));

  let exposedPhone: string | null = null;
  let exposedWhatsapp: string | null = null;
  if (isPrivileged) {
    exposedPhone = row.contact_phone || null;
    exposedWhatsapp = row.contact_whatsapp || null;
  } else if (!contactRequiresAuth) {
    if (showPhone && allowPhoneGlobally) {
      exposedPhone = row.contact_phone || null;
    }
    if (showWhatsapp && allowWhatsappGlobally) {
      exposedWhatsapp = row.contact_whatsapp || null;
    }
  }

  const sortedImages = [...images].sort(
    (a, b) => Number(b.is_primary || 0) - Number(a.is_primary || 0) || Number(a.sort_order || 0) - Number(b.sort_order || 0)
  );
  const formattedImages = sortedImages.map((img) => ({
    id: img.id,
    imageUrl: img.image_url,
    width: img.width ?? null,
    height: img.height ?? null,
    sizeBytes: img.size_bytes ?? null,
    isPrimary: Boolean(img.is_primary),
    sortOrder: Number(img.sort_order || 0),
  }));

  const referenceGoldBreakdown = computeReferenceGoldBreakdown(
    {
      karat: Number(row.karat),
      weightGrams: Number(row.weight_grams),
      pricingMode: 'merchant_fixed',
      makingFeeEgp: Number(row.making_fee_egp || 0),
      additionalFeesEgp: 0,
      finalPriceEgp: Number(row.asking_price_egp),
    },
    liveGold
  );

  return {
    id: row.id,
    slug: row.slug,
    userId: isPrivileged ? row.user_id : undefined,
    sellerName: row.seller_name || 'عضو موثق في الصاغة',
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    categorySlug: row.category_slug || row.category_id,
    categoryNameAr: row.category_name_ar || '',
    categoryNameEn: row.category_name_en || '',
    pieceType: row.piece_type || null,
    karat: Number(row.karat) as SaghaKarat,
    weightGrams: Number(row.weight_grams),
    askingPriceEgp: Number(row.asking_price_egp),
    makingFeeEgp: Number(row.making_fee_egp || 0),
    itemCondition: row.item_condition || 'excellent',
    governorateId: Number(row.governorate_id),
    governorateSlug: row.gov_slug || '',
    governorateNameAr: row.gov_name_ar || '',
    governorateNameEn: row.gov_name_en || '',
    cityId: Number(row.city_id),
    citySlug: row.city_slug || '',
    cityNameAr: row.city_name_ar || '',
    cityNameEn: row.city_name_en || '',
    districtId: Number(row.district_id),
    districtSlug: row.dist_slug || '',
    districtNameAr: row.dist_name_ar || '',
    districtNameEn: row.dist_name_en || '',
    addressDetail: row.address_detail || null,
    latitude: !isPrivileged && hideMapPin ? null : row.latitude ?? null,
    longitude: !isPrivileged && hideMapPin ? null : row.longitude ?? null,
    showPhone,
    showWhatsapp,
    contactRequiresAuth,
    contactPhone: exposedPhone,
    contactWhatsapp: exposedWhatsapp,
    status: row.status,
    moderationStatus: row.moderation_status,
    rejectionReason: isPrivileged ? row.rejection_reason || null : undefined,
    reviewedAt: isPrivileged ? row.reviewed_at || null : undefined,
    renewalsCount: Number(row.renewals_count || 0),
    expiryWarnedAt: isPrivileged ? row.expiry_warned_at || null : undefined,
    viewsCount: Number(row.views_count || 0),
    phoneClicksCount: isPrivileged ? Number(row.phone_clicks_count || 0) : undefined,
    whatsappClicksCount: isPrivileged ? Number(row.whatsapp_clicks_count || 0) : undefined,
    primaryImageUrl: formattedImages[0]?.imageUrl || null,
    images: formattedImages,
    referenceGoldBreakdown,
    publishedAt: row.published_at || null,
    expiresAt: row.expires_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeShopRow(
  row: any,
  opts?: {
    includePrivate?: boolean;
    viewerAuthenticated?: boolean;
    settings?: SaghaSettingsConfig;
  }
) {
  let businessHours: any = null;
  let socialLinks: any = null;
  try {
    if (row.business_hours_json) businessHours = JSON.parse(row.business_hours_json);
  } catch {}
  try {
    if (row.social_links_json) socialLinks = JSON.parse(row.social_links_json);
  } catch {}

  const includePrivate = Boolean(opts?.includePrivate);
  const settings = opts?.settings;
  const allowPhoneGlobally = settings ? settings.allowPhoneContact !== false : true;
  const allowWhatsappGlobally = settings ? settings.allowWhatsappContact !== false : true;

  const storeStatus = computeShopStoreStatus(row);
  const storeAdminSuspended = Boolean(Number(row.store_admin_suspended || 0));
  const hasActiveStore =
    storeStatus === 'active' &&
    row.shop_status === 'active' &&
    !storeAdminSuspended;
  const isVerified = row.verification_status === 'verified';

  return {
    id: row.id,
    ownerUserId: includePrivate ? row.owner_user_id : undefined,
    nameAr: row.name_ar,
    nameEn: row.name_en || null,
    slug: row.slug,
    descriptionAr: row.description_ar || null,
    descriptionEn: row.description_en || null,
    storeSlug: row.store_slug || row.slug,
    storeNameAr: row.store_name_ar || row.name_ar,
    storeNameEn: row.store_name_en || row.name_en || null,
    storeDescriptionAr: row.store_description_ar || row.description_ar || null,
    storeDescriptionEn: row.store_description_en || row.description_en || null,
    storeBannerUrl: row.store_banner_url || row.cover_url || null,
    storeAnnouncement: row.store_announcement || null,
    storeAdminSuspended,
    storeStatus,
    storeViewsCount: Number(row.store_views_count || 0),
    activityType: row.activity_type || 'retail_jewelry',
    managerName: row.manager_name || null,
    logoUrl: row.logo_url || null,
    coverUrl: row.cover_url || null,
    governorateId: Number(row.governorate_id),
    governorateSlug: row.gov_slug || '',
    governorateNameAr: row.gov_name_ar || '',
    governorateNameEn: row.gov_name_en || '',
    cityId: Number(row.city_id),
    citySlug: row.city_slug || '',
    cityNameAr: row.city_name_ar || '',
    cityNameEn: row.city_name_en || '',
    districtId: Number(row.district_id),
    districtSlug: row.dist_slug || '',
    districtNameAr: row.dist_name_ar || '',
    districtNameEn: row.dist_name_en || '',
    addressDetail: row.address_detail || null,
    latitude: row.latitude ?? null,
    longitude: row.longitude ?? null,
    phone: includePrivate || allowPhoneGlobally ? row.phone : null,
    whatsapp: includePrivate || allowWhatsappGlobally ? row.whatsapp || null : null,
    businessHours,
    socialLinks,
    verificationStatus: row.verification_status,
    isVerified,
    verificationRejectionReason: includePrivate
      ? row.verification_rejection_reason || null
      : undefined,
    verifiedAt: row.verified_at || null,
    shopStatus: row.shop_status,
    isFeatured: Boolean(row.is_featured),
    hasActiveStore,
    activeProductsCount:
      row.active_products_count !== undefined ? Number(row.active_products_count) : undefined,
    viewsCount: Number(row.views_count || 0),
    phoneClicksCount: includePrivate ? Number(row.phone_clicks_count || 0) : undefined,
    whatsappClicksCount: includePrivate ? Number(row.whatsapp_clicks_count || 0) : undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeProductRow(
  row: any,
  images: any[],
  liveGold: LiveEgyptGoldSnapshot,
  opts?: {
    includePrivate?: boolean;
    viewerAuthenticated?: boolean;
    settings?: SaghaSettingsConfig;
  }
) {
  const includePrivate = Boolean(opts?.includePrivate);
  const settings = opts?.settings;
  const allowPhoneGlobally = settings ? settings.allowPhoneContact !== false : true;
  const allowWhatsappGlobally = settings ? settings.allowWhatsappContact !== false : true;

  const sortedImages = [...images].sort(
    (a, b) => Number(b.is_primary || 0) - Number(a.is_primary || 0) || Number(a.sort_order || 0) - Number(b.sort_order || 0)
  );
  const formattedImages = sortedImages.map((img) => ({
    id: img.id,
    imageUrl: img.image_url,
    isPrimary: Boolean(img.is_primary),
    sortOrder: Number(img.sort_order || 0),
  }));

  const breakdown = computeReferenceGoldBreakdown(
    {
      karat: Number(row.karat),
      weightGrams: Number(row.weight_grams),
      pricingMode: row.pricing_mode,
      referenceGoldPriceEgp: row.reference_gold_price_egp,
      makingFeeEgp: row.making_fee_egp,
      additionalFeesEgp: row.additional_fees_egp,
      finalPriceEgp: Number(row.final_price_egp),
    },
    liveGold
  );

  return {
    id: row.id,
    shopId: row.shop_id,
    shopSlug: row.shop_slug || '',
    storeSlug: row.shop_store_slug || row.shop_slug || '',
    shopNameAr: row.shop_name_ar || '',
    shopNameEn: row.shop_name_en || null,
    storeNameAr: row.shop_store_name_ar || row.shop_name_ar || '',
    storeNameEn: row.shop_store_name_en || row.shop_name_en || null,
    shopLogoUrl: row.shop_logo_url || null,
    shopPhone: includePrivate || allowPhoneGlobally ? row.shop_phone || null : null,
    shopWhatsapp: includePrivate || allowWhatsappGlobally ? row.shop_whatsapp || null : null,
    shopIsVerified: row.shop_verification_status === 'verified',
    governorateId: row.gov_id ? Number(row.gov_id) : undefined,
    governorateNameAr: row.gov_name_ar || '',
    governorateNameEn: row.gov_name_en || '',
    cityNameAr: row.city_name_ar || '',
    districtNameAr: row.dist_name_ar || '',
    slug: row.slug,
    nameAr: row.name_ar,
    nameEn: row.name_en || null,
    descriptionAr: row.description_ar || null,
    descriptionEn: row.description_en || null,
    categoryId: row.category_id,
    categorySlug: row.category_slug || row.category_id,
    categoryNameAr: row.category_name_ar || '',
    categoryNameEn: row.category_name_en || '',
    pieceType: row.piece_type || null,
    goldType: (row.gold_type || 'yellow_gold') as SaghaGoldType,
    brandOrMint: row.brand_or_mint || null,
    karat: Number(row.karat) as SaghaKarat,
    weightGrams: Number(row.weight_grams),
    pricingMode: row.pricing_mode as SaghaPricingMode,
    referenceGoldPriceEgp: row.reference_gold_price_egp ?? breakdown.referenceGramPriceEgp,
    makingFeeEgp: Number(row.making_fee_egp || 0),
    additionalFeesEgp: Number(row.additional_fees_egp || 0),
    finalPriceEgp: breakdown.merchantFinalPriceEgp,
    storedFinalPriceEgp: Number(row.final_price_egp),
    priceBreakdown: breakdown,
    stockStatus: row.stock_status as SaghaStockStatus,
    moderationStatus: row.moderation_status,
    isFeatured: Boolean(Number(row.is_featured || 0)),
    sortOrder: Number(row.sort_order || 0),
    viewsCount: Number(row.views_count || 0),
    phoneClicksCount: includePrivate ? Number(row.phone_clicks_count || 0) : undefined,
    whatsappClicksCount: includePrivate ? Number(row.whatsapp_clicks_count || 0) : undefined,
    primaryImageUrl: formattedImages[0]?.imageUrl || null,
    images: formattedImages,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function serializeVerificationRow(row: any, opts?: { isAdmin?: boolean }) {
  let docs: StoredKycDocumentMeta[] = [];
  try {
    if (row.documents_json) {
      const parsed = JSON.parse(row.documents_json);
      if (Array.isArray(parsed)) docs = parsed;
    }
  } catch {
    docs = [];
  }

  return {
    id: row.id,
    shopId: row.shop_id,
    submittedByUserId: row.submitted_by_user_id,
    notes: row.notes || null,
    status: row.status,
    reviewedBy: row.reviewed_by || null,
    reviewedAt: row.reviewed_at || null,
    rejectionReason: row.rejection_reason || null,
    createdAt: row.created_at,
    documents: docs.map((d, idx) => ({
      index: idx,
      fileName: d.fileName,
      docType: d.docType,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      uploadedAt: d.uploadedAt,
      downloadUrl: opts?.isAdmin
        ? `/api/admin/sagha/verifications/${row.id}/documents/${idx}`
        : `/api/sagha/shops/${row.shop_id}/verifications/${row.id}/documents/${idx}`,
    })),
  };
}

// ============================================================================
// LIFECYCLE SWEEPER (EXPIRED & EXPIRING SOON LISTINGS / STORE SUBSCRIPTIONS)
// ============================================================================

export function runSaghaLifecycleSweep(nowOverrideIso?: string): SaghaLifecycleSweepResult {
  const db = getSaghaDb();
  const settings = getSaghaSettings(db);
  const nowMs =
    nowOverrideIso && Number.isFinite(Date.parse(nowOverrideIso))
      ? Date.parse(nowOverrideIso)
      : Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const listingWarnCutoffIso = new Date(
    nowMs + Math.max(0, settings.listingExpiryWarningDays) * 86_400_000
  ).toISOString();
  const storeWarnCutoffIso = new Date(
    nowMs + Math.max(0, settings.storeExpiryWarningDays) * 86_400_000
  ).toISOString();

  const notificationsToSend: Array<{ userId: string; title: string; body: string; link: string }> = [];
  let expiredListingsCount = 0;
  let warnedListingsCount = 0;
  let expiredSubscriptionsCount = 0;
  let warnedSubscriptionsCount = 0;

  runInSaghaTransaction((txDb) => {
    // 1. Expire published listings whose expires_at <= now
    const dueListings = txDb
      .prepare(`
        SELECT id, user_id, title, slug
        FROM sagha_used_listings
        WHERE deleted_at IS NULL
          AND status = 'published'
          AND expires_at IS NOT NULL
          AND expires_at <= ?
      `)
      .all(nowIso) as Array<{ id: string; user_id: string; title: string; slug: string }>;

    if (dueListings.length > 0) {
      const updExpiredListing = txDb.prepare(`
        UPDATE sagha_used_listings
        SET status = 'expired', updated_at = ?
        WHERE id = ?
      `);
      for (const l of dueListings) {
        updExpiredListing.run(nowIso, l.id);
        expiredListingsCount += 1;
        notificationsToSend.push({
          userId: l.user_id,
          title: 'انتهت مدة عرض إعلانك في الصاغة',
          body: `انتهت مدة عرض إعلانك في الصاغة — يمكنك تجديده من حسابك ("${l.title}").`,
          link: '/al-sagha/my-account',
        });
      }
    }

    // 2. Warn published listings approaching expiry
    if (settings.listingExpiryWarningDays > 0) {
      const soonListings = txDb
        .prepare(`
          SELECT id, user_id, title, slug, expires_at
          FROM sagha_used_listings
          WHERE deleted_at IS NULL
            AND status = 'published'
            AND expires_at IS NOT NULL
            AND expires_at > ?
            AND expires_at <= ?
            AND expiry_warned_at IS NULL
        `)
        .all(nowIso, listingWarnCutoffIso) as Array<{
        id: string;
        user_id: string;
        title: string;
        slug: string;
        expires_at: string;
      }>;

      if (soonListings.length > 0) {
        const updWarnListing = txDb.prepare(`
          UPDATE sagha_used_listings
          SET expiry_warned_at = ?, updated_at = ?
          WHERE id = ?
        `);
        for (const l of soonListings) {
          updWarnListing.run(nowIso, nowIso, l.id);
          warnedListingsCount += 1;
          notificationsToSend.push({
            userId: l.user_id,
            title: 'قرب انتهاء إعلانك في الصاغة',
            body: `قرب انتهاء إعلانك في الصاغة خلال أيام قليلة ("${l.title}" ينتهي في ${String(l.expires_at).slice(0, 10)}).`,
            link: '/al-sagha/my-account',
          });
        }
      }
    }

    // 3. Expire active/trial store subscriptions whose expires_at <= now
    const dueSubs = txDb
      .prepare(`
        SELECT
          s.id,
          s.shop_id,
          s.owner_user_id,
          COALESCE(sh.store_name_ar, sh.name_ar) AS display_name_ar
        FROM sagha_shop_subscriptions s
        JOIN sagha_shops sh ON sh.id = s.shop_id
        WHERE s.status IN ('active', 'trial')
          AND s.expires_at IS NOT NULL
          AND s.expires_at <= ?
      `)
      .all(nowIso) as Array<{
      id: string;
      shop_id: string;
      owner_user_id: string;
      display_name_ar: string;
    }>;

    if (dueSubs.length > 0) {
      const updExpiredSub = txDb.prepare(`
        UPDATE sagha_shop_subscriptions
        SET status = 'expired', updated_at = ?
        WHERE id = ?
      `);
      for (const s of dueSubs) {
        updExpiredSub.run(nowIso, s.id);
        expiredSubscriptionsCount += 1;
        // Only notify if shop has no other active subscription
        const stillActive = getActiveShopSubscription(txDb, s.shop_id, nowIso);
        if (!stillActive) {
          notificationsToSend.push({
            userId: s.owner_user_id,
            title: 'انتهى اشتراك متجرك في الصاغة',
            body: `انتهى اشتراك متجرك في الصاغة — جدّد اشتراكك لإعادة إظهار المتجر والمنتجات (${s.display_name_ar}).`,
            link: '/al-sagha/my-account',
          });
        }
      }
    }

    // 4. Warn active/trial store subscriptions approaching expiry
    if (settings.storeExpiryWarningDays > 0) {
      const soonSubs = txDb
        .prepare(`
          SELECT
            s.id,
            s.shop_id,
            s.owner_user_id,
            s.expires_at,
            COALESCE(sh.store_name_ar, sh.name_ar) AS display_name_ar
          FROM sagha_shop_subscriptions s
          JOIN sagha_shops sh ON sh.id = s.shop_id
          WHERE s.status IN ('active', 'trial')
            AND s.expires_at IS NOT NULL
            AND s.expires_at > ?
            AND s.expires_at <= ?
            AND s.expiry_warned_at IS NULL
        `)
        .all(nowIso, storeWarnCutoffIso) as Array<{
        id: string;
        shop_id: string;
        owner_user_id: string;
        expires_at: string;
        display_name_ar: string;
      }>;

      if (soonSubs.length > 0) {
        const updWarnSub = txDb.prepare(`
          UPDATE sagha_shop_subscriptions
          SET expiry_warned_at = ?, updated_at = ?
          WHERE id = ?
        `);
        for (const s of soonSubs) {
          updWarnSub.run(nowIso, nowIso, s.id);
          warnedSubscriptionsCount += 1;
          notificationsToSend.push({
            userId: s.owner_user_id,
            title: 'تنبيه: يقترب موعد انتهاء اشتراك متجرك في الصاغة',
            body: `تنبيه: يقترب موعد انتهاء اشتراك متجرك في الصاغة (${s.display_name_ar} — ينتهي في ${String(s.expires_at).slice(0, 10)}).`,
            link: '/al-sagha/my-account',
          });
        }
      }
    }
  });

  for (const n of notificationsToSend) {
    notifySaghaUser(n);
  }

  return {
    sweptAt: nowIso,
    expiredListingsCount,
    warnedListingsCount,
    expiredSubscriptionsCount,
    warnedSubscriptionsCount,
  };
}

// ============================================================================
// PAYMENT ISOLATION HELPERS (CALLED BY server.ts)
// ============================================================================

export function validateAndPriceSaghaStoreOrder(params: {
  shopId: string;
  planId?: string;
  billingPeriod?: string;
  actorUserId: string;
  isAdmin?: boolean;
}): {
  ok: boolean;
  statusCode?: number;
  error?: string;
  shop?: any;
  plan?: any;
  billingPeriod?: 'monthly' | 'annual';
  durationDays?: number;
  expectedPriceEgp?: number;
} {
  const db = getSaghaDb();
  const settings = getSaghaSettings(db);
  if (!params.isAdmin && !settings.enableMerchantStores) {
    return {
      ok: false,
      statusCode: 403,
      error: 'خدمة المتاجر التجارية متوقفة مؤقتاً من إعدادات المنصة.',
    };
  }

  const cleanShopId = String(params.shopId || '').trim();
  if (!cleanShopId) {
    return { ok: false, statusCode: 400, error: 'معرف المحل (shopId) مطلوب لاشتراك المتجر.' };
  }

  const shop = db
    .prepare('SELECT * FROM sagha_shops WHERE id = ? AND deleted_at IS NULL LIMIT 1')
    .get(cleanShopId) as any;
  if (!shop || shop.shop_status === 'deleted') {
    return { ok: false, statusCode: 404, error: 'المحل المحدد غير موجود.' };
  }
  if (!params.isAdmin && (shop.shop_status === 'suspended' || Number(shop.store_admin_suspended || 0) === 1)) {
    return { ok: false, statusCode: 403, error: 'هذا المتجر أو المحل معلّق إدارياً حالياً.' };
  }

  if (!params.isAdmin && shop.owner_user_id !== params.actorUserId) {
    return { ok: false, statusCode: 403, error: 'غير مصرح لك بشراء اشتراك لمتجر لا تملكه.' };
  }

  const rawPlanKey = String(params.planId || 'plan_sagha_standard').trim();
  const plan = db
    .prepare(
      'SELECT * FROM sagha_store_plans WHERE (id = ? OR code = ?) AND is_active = 1 LIMIT 1'
    )
    .get(rawPlanKey, rawPlanKey) as any;

  if (!plan) {
    return { ok: false, statusCode: 400, error: 'باقة متجر الصاغة غير موجودة أو غير متاحة حالياً.' };
  }

  const rawPeriod = String(params.billingPeriod || 'monthly').trim().toLowerCase();
  const isAnnual = rawPeriod === 'annual' || rawPeriod === 'yearly';
  const billingPeriod: 'monthly' | 'annual' = isAnnual ? 'annual' : 'monthly';
  const durationDays = isAnnual ? 365 : 30;

  const baseEgp = isAnnual ? Number(plan.annual_price_egp) : Number(plan.monthly_price_egp);
  const discountPct = Math.max(0, Math.min(100, Number(plan.launch_discount_pct || 0)));
  const expectedPriceEgp = Number((baseEgp * (1 - discountPct / 100)).toFixed(2));

  if (!Number.isFinite(expectedPriceEgp) || expectedPriceEgp <= 0) {
    return { ok: false, statusCode: 400, error: 'سعر باقة المتجر غير صالح في إعدادات النظام.' };
  }

  return {
    ok: true,
    shop,
    plan,
    billingPeriod,
    durationDays,
    expectedPriceEgp,
  };
}

export function recordPendingSaghaSubscriptionOrder(params: {
  orderId: string;
  shopId: string;
  ownerUserId: string;
  planId: string;
  billingPeriod: 'monthly' | 'annual';
  amountEgp: number;
  currency: string;
  gateway: string;
  preparedSubscriptionId?: string;
}): string {
  return runInSaghaTransaction((db) => {
    const nowIso = new Date().toISOString();
    const existingByOrder = db
      .prepare('SELECT id FROM sagha_shop_subscriptions WHERE payment_reference = ? LIMIT 1')
      .get(params.orderId) as { id: string } | undefined;

    if (existingByOrder) {
      db.prepare(`
        UPDATE sagha_shop_subscriptions
        SET gateway = ?, amount_egp = ?, currency = ?, updated_at = ?
        WHERE id = ? AND status = 'pending_payment'
      `).run(params.gateway, params.amountEgp, params.currency || 'EGP', nowIso, existingByOrder.id);
      return existingByOrder.id;
    }

    if (params.preparedSubscriptionId) {
      const prep = db
        .prepare(
          "SELECT id FROM sagha_shop_subscriptions WHERE id = ? AND shop_id = ? AND status = 'pending_payment' AND payment_reference IS NULL LIMIT 1"
        )
        .get(params.preparedSubscriptionId, params.shopId) as { id: string } | undefined;
      if (prep) {
        db.prepare(`
          UPDATE sagha_shop_subscriptions
          SET payment_reference = ?, gateway = ?, amount_egp = ?, currency = ?, billing_period = ?, updated_at = ?
          WHERE id = ?
        `).run(
          params.orderId,
          params.gateway,
          params.amountEgp,
          params.currency || 'EGP',
          params.billingPeriod,
          nowIso,
          prep.id
        );
        return prep.id;
      }
    }

    const subId = `ssub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    db.prepare(`
      INSERT INTO sagha_shop_subscriptions (
        id, shop_id, owner_user_id, plan_id, billing_period,
        amount_egp, currency, status, starts_at, expires_at,
        payment_reference, gateway, activated_by, admin_reason, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_payment', NULL, NULL, ?, ?, NULL, NULL, ?, ?)
    `).run(
      subId,
      params.shopId,
      params.ownerUserId,
      params.planId,
      params.billingPeriod,
      params.amountEgp,
      params.currency || 'EGP',
      params.orderId,
      params.gateway,
      nowIso,
      nowIso
    );
    return subId;
  });
}

export function fulfillSaghaStoreSubscriptionOrder(params: {
  orderId: string;
  shopId: string;
  planId?: string;
  billingPeriod?: string;
  userId?: string;
  amountEgp: number;
  currency?: string;
  gateway: string;
}): {
  fulfilled: boolean;
  alreadyFulfilled?: boolean;
  subscriptionId?: string;
  planNameAr?: string;
} {
  const cleanOrderId = String(params.orderId || '').trim();
  if (!cleanOrderId) return { fulfilled: false };

  return runInSaghaTransaction((db) => {
    const nowIso = new Date().toISOString();
    const existingByRef = db
      .prepare('SELECT * FROM sagha_shop_subscriptions WHERE payment_reference = ? LIMIT 1')
      .get(cleanOrderId) as any;

    if (existingByRef && existingByRef.status === 'active') {
      const planRow = db
        .prepare('SELECT name_ar FROM sagha_store_plans WHERE id = ? LIMIT 1')
        .get(existingByRef.plan_id) as { name_ar?: string } | undefined;
      return {
        fulfilled: true,
        alreadyFulfilled: true,
        subscriptionId: existingByRef.id,
        planNameAr: planRow?.name_ar || 'متجر الصاغة التجاري',
      };
    }

    const resolvedShopId = String(params.shopId || existingByRef?.shop_id || '').trim();
    const shop = resolvedShopId
      ? (db.prepare('SELECT * FROM sagha_shops WHERE id = ? LIMIT 1').get(resolvedShopId) as any)
      : null;
    if (!shop) {
      return { fulfilled: false };
    }

    const rawPlanId = String(params.planId || existingByRef?.plan_id || 'plan_sagha_standard').trim();
    const plan =
      (db
        .prepare('SELECT * FROM sagha_store_plans WHERE id = ? OR code = ? LIMIT 1')
        .get(rawPlanId, rawPlanId) as any) ||
      (db.prepare('SELECT * FROM sagha_store_plans ORDER BY updated_at DESC LIMIT 1').get() as any);

    if (!plan) {
      return { fulfilled: false };
    }

    const rawPeriod = String(params.billingPeriod || existingByRef?.billing_period || 'monthly')
      .trim()
      .toLowerCase();
    const billingPeriod: SaghaBillingPeriod =
      rawPeriod === 'annual' || rawPeriod === 'yearly' ? 'annual' : 'monthly';
    const durationDays = billingPeriod === 'annual' ? 365 : 30;

    // Extend from current active expiry if shop already has an active subscription
    const currentActive = getActiveShopSubscription(db, shop.id, nowIso);
    const baseStartMs =
      currentActive?.expires_at && Date.parse(currentActive.expires_at) > Date.now()
        ? Date.parse(currentActive.expires_at)
        : Date.now();
    const startsAt = nowIso;
    const expiresAt = new Date(baseStartMs + durationDays * 86_400_000).toISOString();

    let subscriptionId: string;
    if (existingByRef) {
      subscriptionId = existingByRef.id;
      db.prepare(`
        UPDATE sagha_shop_subscriptions
        SET status = 'active',
            billing_period = ?,
            amount_egp = ?,
            currency = ?,
            starts_at = ?,
            expires_at = ?,
            expiry_warned_at = NULL,
            gateway = ?,
            activated_by = ?,
            updated_at = ?
        WHERE id = ?
      `).run(
        billingPeriod,
        Number(params.amountEgp || existingByRef.amount_egp || plan.monthly_price_egp),
        params.currency || existingByRef.currency || 'EGP',
        startsAt,
        expiresAt,
        params.gateway,
        `gateway:${params.gateway}`,
        nowIso,
        subscriptionId
      );
    } else {
      subscriptionId = `ssub_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
      db.prepare(`
        INSERT INTO sagha_shop_subscriptions (
          id, shop_id, owner_user_id, plan_id, billing_period,
          amount_egp, currency, status, starts_at, expires_at,
          payment_reference, gateway, activated_by, admin_reason, created_at, updated_at, expiry_warned_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, NULL, ?, ?, NULL)
      `).run(
        subscriptionId,
        shop.id,
        shop.owner_user_id || params.userId || '',
        plan.id,
        billingPeriod,
        Number(params.amountEgp || plan.monthly_price_egp),
        params.currency || 'EGP',
        startsAt,
        expiresAt,
        cleanOrderId,
        params.gateway,
        `gateway:${params.gateway}`,
        nowIso,
        nowIso
      );
    }

    const effectiveStoreSlug = shop.store_slug || shop.slug;
    notifySaghaUser({
      userId: shop.owner_user_id,
      title: 'تم تفعيل متجرك التجاري في الصاغة',
      body: `تم تأكيد الدفع وتفعيل اشتراك متجر (${shop.store_name_ar || shop.name_ar}) حتى ${expiresAt.slice(0, 10)}. يمكنك الآن إضافة وعرض منتجاتك.`,
      link: `/al-sagha/stores/${effectiveStoreSlug}`,
    });

    return {
      fulfilled: true,
      alreadyFulfilled: false,
      subscriptionId,
      planNameAr: plan.name_ar,
    };
  });
}

export function recordFailedSaghaSubscriptionOrder(params: {
  orderId: string;
  userId?: string;
  shopId?: string;
  reason?: string;
  gateway: string;
}): { updated: boolean; subscriptionId?: string } {
  const cleanOrderId = String(params.orderId || '').trim();
  if (!cleanOrderId) return { updated: false };

  let ownerToNotify: string | null = null;
  let resultSubId: string | undefined;
  let didUpdate = false;

  runInSaghaTransaction((db) => {
    const nowIso = new Date().toISOString();
    const existing = db
      .prepare('SELECT * FROM sagha_shop_subscriptions WHERE payment_reference = ? LIMIT 1')
      .get(cleanOrderId) as any;

    if (existing) {
      resultSubId = existing.id;
      if (existing.status === 'pending_payment') {
        db.prepare(`
          UPDATE sagha_shop_subscriptions
          SET status = 'cancelled',
              admin_reason = ?,
              updated_at = ?
          WHERE id = ?
        `).run(
          `${params.gateway}_failed: ${params.reason || 'payment_failed'}`.slice(0, 300),
          nowIso,
          existing.id
        );
        didUpdate = true;
        ownerToNotify = existing.owner_user_id || params.userId || null;
      }
      return;
    }

    if (params.shopId) {
      const shop = db
        .prepare('SELECT id, owner_user_id FROM sagha_shops WHERE id = ? LIMIT 1')
        .get(String(params.shopId).trim()) as { id: string; owner_user_id: string } | undefined;
      if (shop) {
        ownerToNotify = shop.owner_user_id || params.userId || null;
      }
    } else if (params.userId) {
      ownerToNotify = params.userId;
    }
  });

  if (ownerToNotify) {
    notifySaghaUser({
      userId: ownerToNotify,
      title: 'تعذر إتمام عملية دفع اشتراك متجر الصاغة',
      body: params.reason
        ? `تعذر إتمام عملية دفع اشتراك متجر الصاغة (#${cleanOrderId}): ${params.reason}`
        : `تعذر إتمام عملية دفع اشتراك متجر الصاغة (#${cleanOrderId}). يمكنك المحاولة مجدداً من حسابك.`,
      link: '/al-sagha/my-account',
    });
  }

  return { updated: didUpdate, subscriptionId: resultSubId };
}

export function reconcileSaghaStoreSubscriptionReversal(params: {
  orderId: string;
  outcome: 'refunded' | 'disputed';
  reason: string;
  gateway: string;
}): { updated: boolean; subscriptionId?: string } {
  const cleanOrderId = String(params.orderId || '').trim();
  if (!cleanOrderId) return { updated: false };

  return runInSaghaTransaction((db) => {
    const nowIso = new Date().toISOString();
    const sub = db
      .prepare('SELECT * FROM sagha_shop_subscriptions WHERE payment_reference = ? LIMIT 1')
      .get(cleanOrderId) as any;

    if (!sub) {
      return { updated: false };
    }

    const nextStatus = params.outcome === 'disputed' ? 'suspended' : 'cancelled';
    db.prepare(`
      UPDATE sagha_shop_subscriptions
      SET status = ?,
          admin_reason = ?,
          updated_at = ?
      WHERE id = ?
    `).run(nextStatus, `${params.gateway}_${params.outcome}: ${params.reason}`.slice(0, 300), nowIso, sub.id);

    logSaghaModeration(db, {
      entityType: 'subscription',
      entityId: sub.id,
      action: `payment_${params.outcome}`,
      moderatorId: 'system_payment_webhook',
      moderatorRole: 'System',
      reason: params.reason,
      before: { status: sub.status },
      after: { status: nextStatus },
    });

    if (sub.owner_user_id) {
      notifySaghaUser({
        userId: sub.owner_user_id,
        title: 'تحديث حالة اشتراك متجر الصاغة',
        body:
          params.outcome === 'disputed'
            ? `تم تعليق اشتراك متجرك مؤقتاً بسبب نزاع مالي على الطلب #${cleanOrderId}.`
            : `تم إلغاء اشتراك متجرك إثر استرداد الطلب #${cleanOrderId}.`,
        link: '/al-sagha',
      });
    }

    return { updated: true, subscriptionId: sub.id };
  });
}

// ============================================================================
// ACCOUNT DELETION PURGE & LEGAL FINANCIAL ANONYMIZATION
// ============================================================================

export function purgeOrAnonymizeUserSaghaData(params: {
  userId: string;
  anonymizedRef: string;
}): {
  hadSaghaData: boolean;
  anonymizedFinancialRecords: number;
  removedFilesCount: number;
} {
  const cleanUserId = String(params.userId || '').trim();
  if (!cleanUserId) {
    return { hadSaghaData: false, anonymizedFinancialRecords: 0, removedFilesCount: 0 };
  }

  const publicUrlsToRemove: string[] = [];
  const shopIdsForKycPurge: string[] = [];
  let anonymizedFinancialRecords = 0;
  let hadSaghaData = false;

  runInSaghaTransaction((db) => {
    const nowIso = new Date().toISOString();

    // 1. Delete user's favorites
    const favDel = db.prepare('DELETE FROM sagha_favorites WHERE user_id = ?').run(cleanUserId);
    if (Number(favDel.changes) > 0) hadSaghaData = true;

    // 2. Anonymize reporter_user_id on reports & analytics events
    const repUpd = db
      .prepare('UPDATE sagha_reports SET reporter_user_id = NULL WHERE reporter_user_id = ?')
      .run(cleanUserId);
    if (Number(repUpd.changes) > 0) hadSaghaData = true;

    db.prepare('UPDATE sagha_analytics_events SET user_id = NULL WHERE user_id = ?').run(cleanUserId);

    // 3. Collect & purge personal used-gold listings + listing images
    const userListings = db
      .prepare('SELECT id FROM sagha_used_listings WHERE user_id = ?')
      .all(cleanUserId) as unknown as Array<{ id: string }>;

    if (userListings.length > 0) {
      hadSaghaData = true;
      const getImgs = db.prepare('SELECT image_url FROM sagha_listing_images WHERE listing_id = ?');
      for (const l of userListings) {
        const imgs = getImgs.all(l.id) as unknown as Array<{ image_url: string }>;
        for (const im of imgs) {
          if (im.image_url) publicUrlsToRemove.push(im.image_url);
        }
      }
      db.prepare('DELETE FROM sagha_used_listings WHERE user_id = ?').run(cleanUserId);
    }

    // 4. Owned shops: delete private KYC verifications, unlink gallery/product images, soft-delete/suspend shops & products
    const ownedShops = db
      .prepare('SELECT id, logo_url, cover_url, store_banner_url FROM sagha_shops WHERE owner_user_id = ?')
      .all(cleanUserId) as unknown as Array<{
        id: string;
        logo_url: string | null;
        cover_url: string | null;
        store_banner_url: string | null;
      }>;

    if (ownedShops.length > 0) {
      hadSaghaData = true;
      for (const sh of ownedShops) {
        shopIdsForKycPurge.push(sh.id);
        if (sh.logo_url) publicUrlsToRemove.push(sh.logo_url);
        if (sh.cover_url) publicUrlsToRemove.push(sh.cover_url);
        if (sh.store_banner_url && sh.store_banner_url !== sh.cover_url) {
          publicUrlsToRemove.push(sh.store_banner_url);
        }

        const galRows = db
          .prepare('SELECT image_url FROM sagha_shop_gallery WHERE shop_id = ?')
          .all(sh.id) as unknown as Array<{ image_url: string }>;
        for (const g of galRows) {
          if (g.image_url) publicUrlsToRemove.push(g.image_url);
        }
        db.prepare('DELETE FROM sagha_shop_gallery WHERE shop_id = ?').run(sh.id);

        const prodImgs = db
          .prepare(`
            SELECT pi.image_url
            FROM sagha_product_images pi
            JOIN sagha_shop_products p ON p.id = pi.product_id
            WHERE p.shop_id = ?
          `)
          .all(sh.id) as unknown as Array<{ image_url: string }>;
        for (const pi of prodImgs) {
          if (pi.image_url) publicUrlsToRemove.push(pi.image_url);
        }

        const shopProds = db
          .prepare('SELECT id FROM sagha_shop_products WHERE shop_id = ?')
          .all(sh.id) as unknown as Array<{ id: string }>;
        for (const pr of shopProds) {
          db.prepare('DELETE FROM sagha_product_images WHERE product_id = ?').run(pr.id);
        }
        db.prepare(`
          UPDATE sagha_shop_products
          SET stock_status = 'hidden',
              moderation_status = 'suspended',
              deleted_at = ?,
              updated_at = ?
          WHERE shop_id = ?
        `).run(nowIso, nowIso, sh.id);

        db.prepare('DELETE FROM sagha_shop_verifications WHERE shop_id = ?').run(sh.id);

        db.prepare(`
          UPDATE sagha_shops
          SET owner_user_id = ?,
              manager_name = NULL,
              logo_url = NULL,
              cover_url = NULL,
              store_banner_url = NULL,
              store_announcement = NULL,
              store_admin_suspended = 1,
              address_detail = NULL,
              phone = 'redacted',
              whatsapp = NULL,
              business_hours_json = NULL,
              social_links_json = NULL,
              verification_status = 'suspended',
              shop_status = 'deleted',
              is_featured = 0,
              deleted_at = ?,
              updated_at = ?
          WHERE id = ?
        `).run(params.anonymizedRef, nowIso, nowIso, sh.id);
      }
    }

    // 5. Anonymize financial sagha_shop_subscriptions (NEVER delete paid accounting rows)
    const userSubs = db
      .prepare('SELECT id, status, payment_reference FROM sagha_shop_subscriptions WHERE owner_user_id = ?')
      .all(cleanUserId) as unknown as Array<{
        id: string;
        status: string;
        payment_reference: string | null;
      }>;

    if (userSubs.length > 0) {
      hadSaghaData = true;
      for (const s of userSubs) {
        const nextStatus =
          s.status === 'active' || s.status === 'trial' || s.status === 'pending_payment'
            ? 'cancelled'
            : s.status;
        db.prepare(`
          UPDATE sagha_shop_subscriptions
          SET owner_user_id = ?,
              status = ?,
              admin_reason = COALESCE(admin_reason, 'account_deleted_anonymized'),
              updated_at = ?
          WHERE id = ?
        `).run(params.anonymizedRef, nextStatus, nowIso, s.id);

        if (s.payment_reference || s.status !== 'pending_payment') {
          anonymizedFinancialRecords += 1;
        }
      }
    }
  });

  let removedFilesCount = 0;
  for (const url of publicUrlsToRemove) {
    if (removePublicSaghaUploadByUrl(url)) {
      removedFilesCount += 1;
    }
  }
  for (const shId of shopIdsForKycPurge) {
    removedFilesCount += removePrivateShopKycFiles(shId);
  }

  return {
    hadSaghaData,
    anonymizedFinancialRecords,
    removedFilesCount,
  };
}
