import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { getUserDataDb } from './storage/userDataDb';

export type PortfolioCategory =
  | 'gold_24k_bar'
  | 'gold_21k_coin'
  | 'gold_ring'
  | 'gold_bracelet'
  | 'gold_necklace'
  | 'gold_earring'
  | 'gold_21k_jewelry'
  | 'gold_18k_jewelry'
  | 'silver_bar'
  | 'silver_925_jewelry'
  | 'platinum'
  | 'palladium'
  | 'custom';

export type PortfolioMetal = 'gold' | 'silver' | 'platinum' | 'palladium';
export type PortfolioHoldingType =
  | 'bar'
  | 'coin'
  | 'ring'
  | 'bracelet'
  | 'necklace'
  | 'earring'
  | 'jewelry'
  | 'spot_oz';

export interface ServerPortfolioHolding {
  id: string;
  title: string;
  category: PortfolioCategory;
  type: PortfolioHoldingType;
  metal: PortfolioMetal;
  karat: string;
  purity: number;
  weightGrams: number;
  qtyCount: number;
  buyPrice: number;
  workmanshipPaid: number;
  currency: string;
  countrySlug?: string;
  acquiredAt: string;
  notes?: string;
  thumbnailDataUrl?: string;
  updatedAt: string;
}

export interface PortfolioSnapshotPoint {
  date: string;
  totalValueUsd: number;
  totalCostUsd: number;
  updatedAt: string;
}

export interface PortfolioZakatConfig {
  nisabStandard: 'gold_85g' | 'silver_595g';
  hawlCompleted: boolean;
  hawlStartDate?: string;
  includePersonalJewelry: boolean;
  updatedAt: string;
}

export interface UserPortfolioBucket {
  userId: string;
  holdings: ServerPortfolioHolding[];
  snapshots: PortfolioSnapshotPoint[];
  zakatConfig: PortfolioZakatConfig;
  updatedAt: string;
}

const ALLOWED_CATEGORIES = new Set<PortfolioCategory>([
  'gold_24k_bar',
  'gold_21k_coin',
  'gold_ring',
  'gold_bracelet',
  'gold_necklace',
  'gold_earring',
  'gold_21k_jewelry',
  'gold_18k_jewelry',
  'silver_bar',
  'silver_925_jewelry',
  'platinum',
  'palladium',
  'custom',
]);

const ALLOWED_TYPES = new Set<PortfolioHoldingType>([
  'bar',
  'coin',
  'ring',
  'bracelet',
  'necklace',
  'earring',
  'jewelry',
  'spot_oz',
]);

const ALLOWED_CURRENCIES = new Set([
  'USD',
  'EGP',
  'SAR',
  'AED',
  'KWD',
  'QAR',
  'BHD',
  'OMR',
  'JOD',
  'IQD',
  'MAD',
  'TND',
  'DZD',
  'LYD',
  'LBP',
  'TRY',
  'EUR',
  'GBP',
  'CAD',
  'AUD',
  'CHF',
  'INR',
  'PKR',
  'MYR',
  'IDR',
]);

function defaultZakatConfig(): PortfolioZakatConfig {
  return {
    nisabStandard: 'gold_85g',
    hawlCompleted: false,
    includePersonalJewelry: false,
    updatedAt: new Date().toISOString(),
  };
}

function inferCategoryDefaults(category: PortfolioCategory): {
  type: PortfolioHoldingType;
  metal: PortfolioMetal;
  karat: string;
  purity: number;
} {
  switch (category) {
    case 'gold_24k_bar':
      return { type: 'bar', metal: 'gold', karat: '24K', purity: 1.0 };
    case 'gold_21k_coin':
      return { type: 'coin', metal: 'gold', karat: '21K', purity: 21 / 24 };
    case 'gold_ring':
      return { type: 'ring', metal: 'gold', karat: '21K', purity: 21 / 24 };
    case 'gold_bracelet':
      return { type: 'bracelet', metal: 'gold', karat: '21K', purity: 21 / 24 };
    case 'gold_necklace':
      return { type: 'necklace', metal: 'gold', karat: '21K', purity: 21 / 24 };
    case 'gold_earring':
      return { type: 'earring', metal: 'gold', karat: '18K', purity: 18 / 24 };
    case 'gold_21k_jewelry':
      return { type: 'jewelry', metal: 'gold', karat: '21K', purity: 21 / 24 };
    case 'gold_18k_jewelry':
      return { type: 'jewelry', metal: 'gold', karat: '18K', purity: 18 / 24 };
    case 'silver_bar':
      return { type: 'bar', metal: 'silver', karat: '999', purity: 0.999 };
    case 'silver_925_jewelry':
      return { type: 'jewelry', metal: 'silver', karat: '925', purity: 0.925 };
    case 'platinum':
      return { type: 'bar', metal: 'platinum', karat: '999', purity: 0.9995 };
    case 'palladium':
      return { type: 'bar', metal: 'palladium', karat: '999', purity: 0.9995 };
    case 'custom':
    default:
      return { type: 'bar', metal: 'gold', karat: '24K', purity: 1.0 };
  }
}

function inferPurityFromKarat(karatRaw: string, fallback: number): number {
  const k = karatRaw.trim().toUpperCase();
  if (k === '24K' || k === '24') return 1.0;
  if (k === '22K' || k === '22') return 22 / 24;
  if (k === '21K' || k === '21') return 21 / 24;
  if (k === '18K' || k === '18') return 18 / 24;
  if (k === '14K' || k === '14') return 14 / 24;
  if (k === '12K' || k === '12') return 12 / 24;
  if (k === '9K' || k === '9') return 9 / 24;
  if (k === '999' || k === '999.9') return 0.999;
  if (k === '925') return 0.925;
  if (k === '900') return 0.9;
  if (k === '800') return 0.8;
  return fallback;
}

function sanitizeThumbnailDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > 240_000) return undefined;
  if (!/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return undefined;
  }
  return trimmed;
}

function sanitizeHoldingInput(
  raw: any,
  existingId?: string
): { item: ServerPortfolioHolding | null; error?: string; field?: string } {
  if (!raw || typeof raw !== 'object') {
    return { item: null, error: 'Invalid portfolio asset payload', field: 'body' };
  }

  const rawCat = String(raw.category || '').trim() as PortfolioCategory;
  const category: PortfolioCategory = ALLOWED_CATEGORIES.has(rawCat) ? rawCat : 'gold_24k_bar';
  const defaults = inferCategoryDefaults(category);

  const rawMetal = String(raw.metal || defaults.metal).toLowerCase();
  const metal: PortfolioMetal =
    rawMetal === 'silver' || rawMetal === 'platinum' || rawMetal === 'palladium' || rawMetal === 'gold'
      ? rawMetal
      : defaults.metal;

  const rawType = String(raw.type || defaults.type).toLowerCase() as PortfolioHoldingType;
  const type: PortfolioHoldingType = ALLOWED_TYPES.has(rawType) ? rawType : defaults.type;

  const title = String(raw.title || '').trim().slice(0, 120);
  if (!title) {
    return { item: null, error: 'Item name is required', field: 'title' };
  }

  const weightGrams = Number(raw.weightGrams);
  if (!Number.isFinite(weightGrams) || weightGrams <= 0 || weightGrams > 1_000_000) {
    return { item: null, error: 'Weight in grams must be greater than 0', field: 'weightGrams' };
  }

  const qtyCount = Math.max(1, Math.min(100_000, Math.floor(Number(raw.qtyCount) || 1)));
  const buyPrice = Math.max(0, Number(raw.buyPrice) || 0);
  const workmanshipPaid = Math.max(0, Number(raw.workmanshipPaid) || 0);

  const karat = String(raw.karat || defaults.karat).trim().slice(0, 16) || defaults.karat;
  const rawPurity = Number(raw.purity);
  const purity =
    Number.isFinite(rawPurity) && rawPurity > 0 && rawPurity <= 1
      ? rawPurity
      : inferPurityFromKarat(karat, defaults.purity);

  const rawCurr = String(raw.currency || 'USD').toUpperCase().trim();
  const currency = ALLOWED_CURRENCIES.has(rawCurr) ? rawCurr : 'USD';

  const id =
    existingId ||
    (typeof raw.id === 'string' && /^[a-zA-Z0-9_-]{4,64}$/.test(raw.id.trim())
      ? raw.id.trim()
      : `gp_hold_${crypto.randomBytes(6).toString('hex')}`);

  return {
    item: {
      id,
      title,
      category,
      type,
      metal,
      karat,
      purity: Number(purity.toFixed(6)),
      weightGrams: Number(weightGrams.toFixed(4)),
      qtyCount,
      buyPrice: Number(buyPrice.toFixed(2)),
      workmanshipPaid: Number(workmanshipPaid.toFixed(2)),
      currency,
      countrySlug: typeof raw.countrySlug === 'string' ? raw.countrySlug.trim().slice(0, 40) : undefined,
      acquiredAt:
        typeof raw.acquiredAt === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw.acquiredAt.trim())
          ? raw.acquiredAt.trim().slice(0, 10)
          : new Date().toISOString().slice(0, 10),
      notes: typeof raw.notes === 'string' ? raw.notes.trim().slice(0, 500) : '',
      thumbnailDataUrl: sanitizeThumbnailDataUrl(raw.thumbnailDataUrl),
      updatedAt: new Date().toISOString(),
    },
  };
}

function rowToHolding(row: any): ServerPortfolioHolding {
  return {
    id: String(row.id),
    title: String(row.title),
    category: (ALLOWED_CATEGORIES.has(row.category) ? row.category : 'gold_24k_bar') as PortfolioCategory,
    type: (ALLOWED_TYPES.has(row.type) ? row.type : 'bar') as PortfolioHoldingType,
    metal: (row.metal === 'silver' || row.metal === 'platinum' || row.metal === 'palladium'
      ? row.metal
      : 'gold') as PortfolioMetal,
    karat: String(row.karat || '24K'),
    purity: Number(row.purity) || 1.0,
    weightGrams: Number(row.weight_grams) || 0,
    qtyCount: Math.max(1, Number(row.qty_count) || 1),
    buyPrice: Number(row.buy_price) || 0,
    workmanshipPaid: Number(row.workmanship_paid) || 0,
    currency: String(row.currency || 'USD'),
    countrySlug: row.country_slug || undefined,
    acquiredAt: String(row.acquired_at || new Date().toISOString().slice(0, 10)),
    notes: String(row.notes || ''),
    thumbnailDataUrl: row.thumbnail_data_url || undefined,
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function loadUserHoldings(userId: string): ServerPortfolioHolding[] {
  const db = getUserDataDb();
  const rows = db
    .prepare(`SELECT * FROM user_portfolio_holdings WHERE user_id = ? ORDER BY updated_at DESC, created_at DESC`)
    .all(userId) as any[];
  return rows.map(rowToHolding);
}

function loadUserSnapshots(userId: string): PortfolioSnapshotPoint[] {
  const db = getUserDataDb();
  const rows = db
    .prepare(
      `SELECT date, total_value_usd, total_cost_usd, updated_at FROM user_portfolio_snapshots WHERE user_id = ? ORDER BY date ASC`
    )
    .all(userId) as any[];
  return rows.map((r) => ({
    date: String(r.date),
    totalValueUsd: Number(r.total_value_usd) || 0,
    totalCostUsd: Number(r.total_cost_usd) || 0,
    updatedAt: String(r.updated_at),
  }));
}

function loadUserZakatConfig(userId: string): PortfolioZakatConfig {
  const db = getUserDataDb();
  const row = db
    .prepare(
      `SELECT nisab_standard, hawl_completed, hawl_start_date, include_personal_jewelry, updated_at
       FROM user_portfolio_zakat WHERE user_id = ?`
    )
    .get(userId) as any;
  if (!row) return defaultZakatConfig();
  return {
    nisabStandard: row.nisab_standard === 'silver_595g' ? 'silver_595g' : 'gold_85g',
    hawlCompleted: Boolean(row.hawl_completed),
    hawlStartDate: row.hawl_start_date || undefined,
    includePersonalJewelry: Boolean(row.include_personal_jewelry),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function upsertHoldingRow(userId: string, item: ServerPortfolioHolding): void {
  const db = getUserDataDb();
  const existing = db
    .prepare(`SELECT created_at FROM user_portfolio_holdings WHERE user_id = ? AND id = ?`)
    .get(userId, item.id) as { created_at?: string } | undefined;
  const createdAt = existing?.created_at || item.updatedAt;
  db.prepare(`
    INSERT OR REPLACE INTO user_portfolio_holdings (
      id, user_id, title, category, type, metal, karat, purity, weight_grams, qty_count,
      buy_price, workmanship_paid, currency, country_slug, acquired_at, notes,
      thumbnail_data_url, updated_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.id,
    userId,
    item.title,
    item.category,
    item.type,
    item.metal,
    item.karat,
    item.purity,
    item.weightGrams,
    item.qtyCount,
    item.buyPrice,
    item.workmanshipPaid,
    item.currency,
    item.countrySlug ?? null,
    item.acquiredAt,
    item.notes || '',
    item.thumbnailDataUrl ?? null,
    item.updatedAt,
    createdAt
  );
}

function upsertZakatRow(userId: string, raw: Record<string, any>): PortfolioZakatConfig {
  const existing = loadUserZakatConfig(userId);
  const next: PortfolioZakatConfig = {
    nisabStandard:
      raw.nisabStandard === 'silver_595g'
        ? 'silver_595g'
        : raw.nisabStandard === 'gold_85g'
          ? 'gold_85g'
          : existing.nisabStandard,
    hawlCompleted:
      raw.hawlCompleted !== undefined ? Boolean(raw.hawlCompleted) : existing.hawlCompleted,
    hawlStartDate:
      typeof raw.hawlStartDate === 'string' && raw.hawlStartDate.trim()
        ? raw.hawlStartDate.trim().slice(0, 10)
        : raw.hawlStartDate === '' || raw.hawlStartDate === null
          ? undefined
          : existing.hawlStartDate,
    includePersonalJewelry:
      raw.includePersonalJewelry !== undefined
        ? Boolean(raw.includePersonalJewelry)
        : existing.includePersonalJewelry,
    updatedAt: new Date().toISOString(),
  };
  const db = getUserDataDb();
  db.prepare(`
    INSERT OR REPLACE INTO user_portfolio_zakat (
      user_id, nisab_standard, hawl_completed, hawl_start_date, include_personal_jewelry, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?)
  `).run(
    userId,
    next.nisabStandard,
    next.hawlCompleted ? 1 : 0,
    next.hawlStartDate ?? null,
    next.includePersonalJewelry ? 1 : 0,
    next.updatedAt
  );
  return next;
}

export async function purgeUserPortfolio(userId: string): Promise<boolean> {
  const cleanId = String(userId || '').trim();
  if (!cleanId) return false;
  const db = getUserDataDb();
  db.exec('BEGIN IMMEDIATE');
  try {
    const c1 = Number(db.prepare('DELETE FROM user_portfolio_holdings WHERE user_id = ?').run(cleanId).changes || 0);
    const c2 = Number(db.prepare('DELETE FROM user_portfolio_snapshots WHERE user_id = ?').run(cleanId).changes || 0);
    const c3 = Number(db.prepare('DELETE FROM user_portfolio_zakat WHERE user_id = ?').run(cleanId).changes || 0);
    db.exec('COMMIT');
    return c1 + c2 + c3 > 0;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore
    }
    throw err;
  }
}

export function getAggregatePortfolioStats() {
  const db = getUserDataDb();
  const activeRow = db
    .prepare('SELECT COUNT(DISTINCT user_id) AS cnt FROM user_portfolio_holdings')
    .get() as { cnt: number };
  const rows = db
    .prepare('SELECT category, metal, weight_grams, qty_count, purity FROM user_portfolio_holdings')
    .all() as any[];

  let totalHoldings = 0;
  const categoryCounts: Record<string, number> = {};
  const metalGrams: Record<PortfolioMetal, number> = {
    gold: 0,
    silver: 0,
    platinum: 0,
    palladium: 0,
  };

  for (const h of rows) {
    const qty = Math.max(1, Number(h.qty_count) || 1);
    totalHoldings += qty;
    const cat = String(h.category || 'custom');
    categoryCounts[cat] = (categoryCounts[cat] || 0) + qty;
    const m = h.metal as PortfolioMetal;
    if (metalGrams[m] !== undefined) {
      metalGrams[m] = Number((metalGrams[m] + Number(h.weight_grams) * qty * Number(h.purity)).toFixed(2));
    }
  }

  return {
    privacyScope: 'aggregate_only' as const,
    activePortfolios: Number(activeRow?.cnt || 0),
    totalHoldings,
    categoryCounts,
    metalGrams,
    updatedAt: new Date().toISOString(),
  };
}

export function createPortfolioRouter(deps: {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => any;
}) {
  const router = express.Router();

  const resolveUserId = (req: Request): string | null => {
    const u = (req as any).user;
    const id = String(u?.id || u?.userId || '').trim();
    if (!id || id === 'usr_guest') return null;
    return id;
  };

  router.get('/api/portfolio', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const holdings = loadUserHoldings(userId);
    const snapshots = loadUserSnapshots(userId);
    const zakatConfig = loadUserZakatConfig(userId);
    const updatedAt = holdings[0]?.updatedAt || zakatConfig.updatedAt;

    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      userId,
      holdings,
      snapshots,
      zakatConfig,
      updatedAt,
    });
  });

  router.post('/api/portfolio/items', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const parsed = sanitizeHoldingInput(req.body);
    if (!parsed.item) {
      return res.status(400).json({ ok: false, error: parsed.error || 'Invalid portfolio asset payload', field: parsed.field });
    }

    const db = getUserDataDb();
    const existingCountRow = db
      .prepare('SELECT COUNT(*) AS cnt FROM user_portfolio_holdings WHERE user_id = ?')
      .get(userId) as { cnt: number };
    const existsAlready = db
      .prepare('SELECT 1 FROM user_portfolio_holdings WHERE user_id = ? AND id = ?')
      .get(userId, parsed.item.id);

    if (!existsAlready && Number(existingCountRow?.cnt || 0) >= 500) {
      return res.status(400).json({ ok: false, error: 'Maximum portfolio holdings limit (500) reached.' });
    }

    upsertHoldingRow(userId, parsed.item);
    const holdings = loadUserHoldings(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(201).json({ ok: true, item: parsed.item, holdings });
  });

  router.put('/api/portfolio/items/:id', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const targetId = String(req.params.id || '').trim();
    const parsed = sanitizeHoldingInput({ ...req.body, id: targetId }, targetId);
    if (!parsed.item) {
      return res.status(400).json({ ok: false, error: parsed.error || 'Invalid portfolio asset update payload', field: parsed.field });
    }

    const db = getUserDataDb();
    const exists = db
      .prepare('SELECT 1 FROM user_portfolio_holdings WHERE user_id = ? AND id = ?')
      .get(userId, targetId);
    if (!exists) {
      return res.status(404).json({ ok: false, error: 'Portfolio asset not found for current user' });
    }

    upsertHoldingRow(userId, parsed.item);
    const holdings = loadUserHoldings(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, item: parsed.item, holdings });
  });

  router.delete('/api/portfolio/items/:id', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const targetId = String(req.params.id || '').trim();
    const db = getUserDataDb();
    const result = db
      .prepare('DELETE FROM user_portfolio_holdings WHERE user_id = ? AND id = ?')
      .run(userId, targetId);

    if (Number(result.changes || 0) === 0) {
      return res.status(404).json({ ok: false, error: 'Portfolio asset not found' });
    }

    const holdings = loadUserHoldings(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, holdings });
  });

  // Safe dedicated Zakat update endpoint — NEVER touches or wipes holdings!
  router.patch('/api/portfolio/zakat', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });
    const raw = req.body?.zakatConfig && typeof req.body.zakatConfig === 'object' ? req.body.zakatConfig : req.body || {};
    const zakatConfig = upsertZakatRow(userId, raw);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, zakatConfig });
  });

  // Safe additive merge for guest-to-login migration — never wipes existing server holdings!
  router.post('/api/portfolio/merge-guest', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const rawHoldings = Array.isArray(req.body?.holdings) ? req.body.holdings : [];
    const db = getUserDataDb();
    const existing = loadUserHoldings(userId);
    const existingIds = new Set(existing.map((h) => h.id));
    let mergedCount = 0;

    db.exec('BEGIN IMMEDIATE');
    try {
      for (const entry of rawHoldings.slice(0, 200)) {
        const parsed = sanitizeHoldingInput(entry);
        if (!parsed.item) continue;
        if (existingIds.has(parsed.item.id)) continue;
        if (existing.length + mergedCount >= 500) break;
        upsertHoldingRow(userId, parsed.item);
        existingIds.add(parsed.item.id);
        mergedCount += 1;
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }

    const holdings = loadUserHoldings(userId);
    const zakatConfig = loadUserZakatConfig(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, mergedCount, holdings, zakatConfig });
  });

  router.put('/api/portfolio/sync', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const hasHoldingsArray = Array.isArray(req.body?.holdings);
    const sanitizedHoldings: ServerPortfolioHolding[] = [];
    if (hasHoldingsArray) {
      for (const entry of req.body.holdings.slice(0, 500)) {
        const parsed = sanitizeHoldingInput(entry);
        if (parsed.item) sanitizedHoldings.push(parsed.item);
      }
    }

    const db = getUserDataDb();
    db.exec('BEGIN IMMEDIATE');
    try {
      if (hasHoldingsArray) {
        db.prepare('DELETE FROM user_portfolio_holdings WHERE user_id = ?').run(userId);
        for (const item of sanitizedHoldings) {
          upsertHoldingRow(userId, item);
        }
      }
      if (req.body?.zakatConfig && typeof req.body.zakatConfig === 'object') {
        upsertZakatRow(userId, req.body.zakatConfig);
      }
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // ignore
      }
      throw err;
    }

    const holdings = loadUserHoldings(userId);
    const zakatConfig = loadUserZakatConfig(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, holdings, zakatConfig });
  });

  router.post('/api/portfolio/snapshot', deps.requireAuth, async (req: Request, res: Response) => {
    const userId = resolveUserId(req);
    if (!userId) return res.status(401).json({ ok: false, error: 'Authentication required' });

    const totalValueUsd = Number(req.body?.totalValueUsd);
    const totalCostUsd = Number(req.body?.totalCostUsd);
    if (!Number.isFinite(totalValueUsd) || totalValueUsd < 0 || !Number.isFinite(totalCostUsd) || totalCostUsd < 0) {
      return res.status(400).json({ ok: false, error: 'Invalid snapshot totals' });
    }
    const dateKey =
      typeof req.body?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.date)
        ? req.body.date
        : new Date().toISOString().slice(0, 10);

    const db = getUserDataDb();
    db.prepare(`
      INSERT OR REPLACE INTO user_portfolio_snapshots (
        user_id, date, total_value_usd, total_cost_usd, updated_at
      ) VALUES (?, ?, ?, ?, ?)
    `).run(
      userId,
      dateKey,
      Number(totalValueUsd.toFixed(2)),
      Number(totalCostUsd.toFixed(2)),
      new Date().toISOString()
    );

    // Keep latest 365 days per user
    db.prepare(`
      DELETE FROM user_portfolio_snapshots
      WHERE user_id = ? AND date NOT IN (
        SELECT date FROM user_portfolio_snapshots WHERE user_id = ? ORDER BY date DESC LIMIT 365
      )
    `).run(userId, userId);

    const snapshots = loadUserSnapshots(userId);
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ ok: true, snapshots });
  });

  // Strict privacy guard: Admin gets aggregated platform counts only — NEVER individual user holdings or emails
  router.get('/api/portfolio/admin/stats', deps.requireAdmin, (_req: Request, res: Response) => {
    const stats = getAggregatePortfolioStats();
    res.setHeader('Cache-Control', 'no-store');
    return res.json({
      ok: true,
      ...stats,
    });
  });

  return router;
}
