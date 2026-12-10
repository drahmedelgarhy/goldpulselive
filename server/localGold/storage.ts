/**
 * GoldPulse Live Egyptian Local Gold Pricing Engine — SQLite WAL Persistence
 * ---------------------------------------------------------------------------
 * Durable native `node:sqlite` (WAL mode) storage for:
 *  - Engine & source configuration
 *  - Approved manual admin overrides with mandatory TTL expiry & revocation
 *  - Price change & anomaly history log
 *  - Admin configuration/override audit trail
 *  - B2B Partner push webhook snapshots
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  LocalGoldAuditRow,
  LocalGoldEngineConfig,
  LocalGoldHistoryRow,
  LocalGoldSourceId,
  ManualOverrideRecord,
  RawAdapterQuote,
} from './types';

export const DEFAULT_LOCAL_GOLD_CONFIG: LocalGoldEngineConfig = {
  enabled: true,
  primarySourceId: 'manual_admin',
  fallbackSourceId: 'manual_admin',
  aggregationMode: 'primary_with_fallback',
  refreshIntervalSec: 120,
  maxStaleMinutes: 45,
  maxJumpPercent: 5,
  maxGapPercent: 20,
  maxSpreadPercent: 8,
  saghaDollarRateEgp: null,
  saghaDollarDeltaEgp: 0,
  saghaBuySpread21Egp: 20,
  sources: {
    manual_admin: { enabled: true, priority: 1 },
    b2b_dahab_masr: { enabled: false, priority: 2 },
    b2b_isagha: { enabled: false, priority: 3 },
    b2b_gold_bullion: { enabled: false, priority: 4 },
    rapidapi_egypt_gold: {
      enabled: false, // REJECTED / DISABLED per owner decision (no $0 tier, unverified commercial redistribution)
      priority: 99,
      subSources: ['isagha', 'gold_bullion', 'gold_era', 'edahab'],
    },
  },
  updatedAt: new Date().toISOString(),
  updatedBy: 'system_default',
};

export class LocalGoldStorage {
  private db: DatabaseSync;
  public readonly dbPath: string;

  constructor(customDbPath?: string) {
    this.dbPath =
      customDbPath ||
      process.env.GOLDPRICE_LOCAL_GOLD_DB ||
      path.join(process.cwd(), 'src', 'data', 'egypt_local_gold.sqlite');

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS local_gold_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS local_gold_manual_overrides (
        id TEXT PRIMARY KEY,
        k24_sell REAL NOT NULL,
        k24_buy REAL NOT NULL,
        k21_sell REAL NOT NULL,
        k21_buy REAL NOT NULL,
        k18_sell REAL NOT NULL,
        k18_buy REAL NOT NULL,
        k14_sell REAL NOT NULL,
        k14_buy REAL NOT NULL,
        source_label_ar TEXT NOT NULL,
        source_label_en TEXT NOT NULL,
        reason TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_lg_manual_created
        ON local_gold_manual_overrides (created_at DESC);

      CREATE TABLE IF NOT EXISTS local_gold_price_history (
        id TEXT PRIMARY KEY,
        recorded_at TEXT NOT NULL,
        mode TEXT NOT NULL,
        source_id TEXT NOT NULL,
        source_label_ar TEXT NOT NULL,
        k24_sell REAL NOT NULL,
        k24_buy REAL NOT NULL,
        k21_sell REAL NOT NULL,
        k21_buy REAL NOT NULL,
        k18_sell REAL NOT NULL,
        k18_buy REAL NOT NULL,
        k14_sell REAL NOT NULL,
        k14_buy REAL NOT NULL,
        gold_pound_sell REAL NOT NULL,
        global_xau_usd REAL NOT NULL,
        bank_usd_egp REAL NOT NULL,
        global_k24_egp REAL NOT NULL,
        gap24_egp REAL,
        gap21_egp REAL,
        gap_percent REAL,
        sagha_usd_egp REAL,
        anomaly_rejected INTEGER NOT NULL DEFAULT 0,
        note TEXT
      );

      CREATE INDEX IF NOT EXISTS idx_lg_history_time
        ON local_gold_price_history (recorded_at DESC);

      CREATE TABLE IF NOT EXISTS local_gold_admin_audit (
        id TEXT PRIMARY KEY,
        created_at TEXT NOT NULL,
        actor_email TEXT NOT NULL,
        action TEXT NOT NULL,
        details_json TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_lg_audit_time
        ON local_gold_admin_audit (created_at DESC);

      CREATE TABLE IF NOT EXISTS local_gold_b2b_webhooks (
        partner_id TEXT PRIMARY KEY,
        quote_json TEXT NOT NULL,
        received_at TEXT NOT NULL
      );
    `);
  }

  public getConfig(): LocalGoldEngineConfig {
    const row = this.db
      .prepare('SELECT config_json FROM local_gold_config WHERE id = 1')
      .get() as { config_json?: string } | undefined;
    if (!row?.config_json) {
      return structuredClone(DEFAULT_LOCAL_GOLD_CONFIG);
    }
    try {
      const parsed = JSON.parse(row.config_json) as Partial<LocalGoldEngineConfig>;
      return {
        ...structuredClone(DEFAULT_LOCAL_GOLD_CONFIG),
        ...parsed,
        sources: {
          ...structuredClone(DEFAULT_LOCAL_GOLD_CONFIG.sources),
          ...(parsed.sources || {}),
        },
      };
    } catch {
      return structuredClone(DEFAULT_LOCAL_GOLD_CONFIG);
    }
  }

  public saveConfig(config: LocalGoldEngineConfig): LocalGoldEngineConfig {
    const now = new Date().toISOString();
    const toSave: LocalGoldEngineConfig = { ...config, updatedAt: now };
    this.db
      .prepare(
        `INSERT INTO local_gold_config (id, config_json, updated_at)
         VALUES (1, ?, ?)
         ON CONFLICT(id) DO UPDATE SET config_json = excluded.config_json, updated_at = excluded.updated_at`
      )
      .run(JSON.stringify(toSave), now);
    return toSave;
  }

  public createManualOverride(input: {
    k24Sell: number;
    k24Buy: number;
    k21Sell: number;
    k21Buy: number;
    k18Sell: number;
    k18Buy: number;
    k14Sell: number;
    k14Buy: number;
    sourceLabelAr: string;
    sourceLabelEn: string;
    reason: string;
    actorEmail: string;
    ttlMinutes: number;
    nowMs?: number;
  }): ManualOverrideRecord {
    const nowMs = input.nowMs ?? Date.now();
    const createdAt = new Date(nowMs).toISOString();
    const clampedTtl = Math.max(15, Math.min(1440, Math.round(input.ttlMinutes)));
    const expiresAt = new Date(nowMs + clampedTtl * 60_000).toISOString();
    const id = `mgo_${nowMs}_${crypto.randomBytes(3).toString('hex')}`;

    // Revoke any previous active override cleanly
    this.db
      .prepare('UPDATE local_gold_manual_overrides SET revoked_at = ? WHERE revoked_at IS NULL')
      .run(createdAt);

    this.db
      .prepare(
        `INSERT INTO local_gold_manual_overrides
          (id, k24_sell, k24_buy, k21_sell, k21_buy, k18_sell, k18_buy, k14_sell, k14_buy,
           source_label_ar, source_label_en, reason, actor_email, created_at, expires_at, revoked_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`
      )
      .run(
        id,
        input.k24Sell,
        input.k24Buy,
        input.k21Sell,
        input.k21Buy,
        input.k18Sell,
        input.k18Buy,
        input.k14Sell,
        input.k14Buy,
        input.sourceLabelAr,
        input.sourceLabelEn,
        input.reason,
        input.actorEmail,
        createdAt,
        expiresAt
      );

    return {
      id,
      k24Sell: input.k24Sell,
      k24Buy: input.k24Buy,
      k21Sell: input.k21Sell,
      k21Buy: input.k21Buy,
      k18Sell: input.k18Sell,
      k18Buy: input.k18Buy,
      k14Sell: input.k14Sell,
      k14Buy: input.k14Buy,
      sourceLabelAr: input.sourceLabelAr,
      sourceLabelEn: input.sourceLabelEn,
      reason: input.reason,
      actorEmail: input.actorEmail,
      createdAt,
      expiresAt,
      revokedAt: null,
    };
  }

  public getActiveManualOverride(nowMs: number = Date.now()): {
    active: ManualOverrideRecord | null;
    latestExpired: ManualOverrideRecord | null;
  } {
    const row = this.db
      .prepare(
        `SELECT * FROM local_gold_manual_overrides
         WHERE revoked_at IS NULL
         ORDER BY created_at DESC
         LIMIT 1`
      )
      .get() as any;

    if (!row) return { active: null, latestExpired: null };
    const mapped: ManualOverrideRecord = {
      id: row.id,
      k24Sell: row.k24_sell,
      k24Buy: row.k24_buy,
      k21Sell: row.k21_sell,
      k21Buy: row.k21_buy,
      k18Sell: row.k18_sell,
      k18Buy: row.k18_buy,
      k14Sell: row.k14_sell,
      k14Buy: row.k14_buy,
      sourceLabelAr: row.source_label_ar,
      sourceLabelEn: row.source_label_en,
      reason: row.reason,
      actorEmail: row.actor_email,
      createdAt: row.created_at,
      expiresAt: row.expires_at,
      revokedAt: row.revoked_at || null,
    };

    const expMs = Date.parse(mapped.expiresAt);
    if (Number.isFinite(expMs) && expMs > nowMs) {
      return { active: mapped, latestExpired: null };
    }
    return { active: null, latestExpired: mapped };
  }

  public revokeActiveManualOverride(): number {
    const now = new Date().toISOString();
    const res = this.db
      .prepare('UPDATE local_gold_manual_overrides SET revoked_at = ? WHERE revoked_at IS NULL')
      .run(now);
    return Number(res.changes || 0);
  }

  public saveB2bWebhookQuote(partnerId: LocalGoldSourceId, quote: RawAdapterQuote): void {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO local_gold_b2b_webhooks (partner_id, quote_json, received_at)
         VALUES (?, ?, ?)
         ON CONFLICT(partner_id) DO UPDATE SET quote_json = excluded.quote_json, received_at = excluded.received_at`
      )
      .run(partnerId, JSON.stringify(quote), now);
  }

  public getB2bWebhookQuote(partnerId: LocalGoldSourceId): RawAdapterQuote | null {
    const row = this.db
      .prepare('SELECT quote_json FROM local_gold_b2b_webhooks WHERE partner_id = ?')
      .get(partnerId) as { quote_json?: string } | undefined;
    if (!row?.quote_json) return null;
    try {
      return JSON.parse(row.quote_json) as RawAdapterQuote;
    } catch {
      return null;
    }
  }

  public insertHistory(row: Omit<LocalGoldHistoryRow, 'id'>): LocalGoldHistoryRow {
    const id = `lgh_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    this.db
      .prepare(
        `INSERT INTO local_gold_price_history
          (id, recorded_at, mode, source_id, source_label_ar, k24_sell, k24_buy, k21_sell, k21_buy,
           k18_sell, k18_buy, k14_sell, k14_buy, gold_pound_sell, global_xau_usd, bank_usd_egp,
           global_k24_egp, gap24_egp, gap21_egp, gap_percent, sagha_usd_egp, anomaly_rejected, note)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        id,
        row.recordedAt,
        row.mode,
        row.sourceId,
        row.sourceLabelAr,
        row.k24Sell,
        row.k24Buy,
        row.k21Sell,
        row.k21Buy,
        row.k18Sell,
        row.k18Buy,
        row.k14Sell,
        row.k14Buy,
        row.goldPoundSell,
        row.globalXauUsd,
        row.bankUsdEgp,
        row.globalK24Egp,
        row.gap24Egp,
        row.gap21Egp,
        row.gapPercent,
        row.saghaUsdEgp,
        row.anomalyRejected ? 1 : 0,
        row.note || null
      );
    return { id, ...row };
  }

  public listHistory(limit = 50): LocalGoldHistoryRow[] {
    const safeLimit = Math.max(1, Math.min(200, Math.round(limit)));
    const rows = this.db
      .prepare('SELECT * FROM local_gold_price_history ORDER BY recorded_at DESC LIMIT ?')
      .all(safeLimit) as any[];
    return rows.map((r) => ({
      id: r.id,
      recordedAt: r.recorded_at,
      mode: r.mode,
      sourceId: r.source_id,
      sourceLabelAr: r.source_label_ar,
      k24Sell: r.k24_sell,
      k24Buy: r.k24_buy,
      k21Sell: r.k21_sell,
      k21Buy: r.k21_buy,
      k18Sell: r.k18_sell,
      k18Buy: r.k18_buy,
      k14Sell: r.k14_sell,
      k14Buy: r.k14_buy,
      goldPoundSell: r.gold_pound_sell,
      globalXauUsd: r.global_xau_usd,
      bankUsdEgp: r.bank_usd_egp,
      globalK24Egp: r.global_k24_egp,
      gap24Egp: r.gap24_egp,
      gap21Egp: r.gap21_egp,
      gapPercent: r.gap_percent,
      saghaUsdEgp: r.sagha_usd_egp,
      anomalyRejected: Boolean(r.anomaly_rejected),
      note: r.note || null,
    }));
  }

  public appendAudit(actorEmail: string, action: string, details: Record<string, any>): LocalGoldAuditRow {
    const id = `lga_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const createdAt = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO local_gold_admin_audit (id, created_at, actor_email, action, details_json)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(id, createdAt, actorEmail, action, JSON.stringify(details || {}));
    return { id, createdAt, actorEmail, action, details };
  }

  public listAudit(limit = 50): LocalGoldAuditRow[] {
    const safeLimit = Math.max(1, Math.min(200, Math.round(limit)));
    const rows = this.db
      .prepare('SELECT * FROM local_gold_admin_audit ORDER BY created_at DESC LIMIT ?')
      .all(safeLimit) as any[];
    return rows.map((r) => ({
      id: r.id,
      createdAt: r.created_at,
      actorEmail: r.actor_email,
      action: r.action,
      details: (() => {
        try {
          return JSON.parse(r.details_json || '{}');
        } catch {
          return {};
        }
      })(),
    }));
  }

  public close(): void {
    try {
      this.db.close();
    } catch {
      // ignore
    }
  }
}
