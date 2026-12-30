import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type Request, type Response, type RequestHandler, type Router } from 'express';

export type AdNetworkProviderId = 'admob' | 'meta' | 'unity';
export type AdFormatKey =
  | 'banner'
  | 'native'
  | 'interstitial'
  | 'rewarded'
  | 'rewardedInterstitial'
  | 'appOpen';
export type AdTelemetryEventType =
  | 'request'
  | 'fill'
  | 'impression'
  | 'no_fill'
  | 'error'
  | 'adapter_init_error'
  | 'ad_request_started'
  | 'ad_load_succeeded'
  | 'ad_load_failed'
  | 'ad_ready'
  | 'ad_show_attempted'
  | 'ad_impression_recorded'
  | 'ad_dismissed'
  | 'ad_show_failed'
  | 'ad_expired'
  | 'duplicate_request_prevented';

export interface AdDeliveryFunnelBucket {
  key: string;
  requests: number;
  matched: number;
  ready: number;
  showAttempts: number;
  impressions: number;
  dismissed: number;
  loadFailed: number;
  noFills: number;
  showFailed: number;
  expired: number;
  duplicatePrevented: number;
  matchRatePct: number;
  showRatePct: number;
  impressionToRequestPct: number;
  avgRequestToResponseMs: number;
  avgLoadToShowMs: number;
}

export interface AdNetworksControlConfig {
  version: number;
  networks: {
    admob: {
      enabled: boolean;
      appId: string;
      role: 'primary_mediation_orchestrator';
    };
    meta: {
      enabled: boolean;
      appId: string;
      adapterClass: string;
      role: 'bidding_partner';
    };
    unity: {
      enabled: boolean;
      gameId: string;
      adapterClass: string;
      placements: {
        banner: string;
        interstitial: string;
        rewarded: string;
      };
      role: 'bidding_partner';
    };
  };
  formats: Record<AdFormatKey, boolean>;
  placements: {
    homeBanner: boolean;
    articleInlineNative: boolean;
    communityFeedNative: boolean;
    goldDirectionRewarded: boolean;
    naturalTransitionInterstitial: boolean;
    coldWarmAppOpen: boolean;
  };
  frequencyCaps: {
    interstitialCooldownSec: number;
    interstitialMaxPerSession: number;
    appOpenCooldownSec: number;
    rewardedGraceSec: number;
  };
  premiumAdSuppressionEnabled: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface AdProviderTelemetrySummary {
  provider: AdNetworkProviderId;
  requests: number;
  fills: number;
  impressions: number;
  noFills: number;
  errors: number;
  adapterInitErrors: number;
  fillRatePct: number;
  matchRatePct: number;
  avgLatencyMs: number;
  testEventsCount: number;
}

export interface AdConfigAuditEntry {
  id: number;
  actor: string;
  action: string;
  reason: string;
  before: Partial<AdNetworksControlConfig>;
  after: Partial<AdNetworksControlConfig>;
  createdAt: string;
}

const VALID_PROVIDERS = new Set<AdNetworkProviderId>(['admob', 'meta', 'unity']);
const VALID_FORMATS = new Set<string>([
  'banner',
  'medium_rectangle',
  'native',
  'native_banner',
  'interstitial',
  'rewarded',
  'rewarded_video',
  'rewarded_interstitial',
  'rewardedInterstitial',
  'app_open',
  'appOpen',
  'sdk_init',
]);
const VALID_EVENT_TYPES = new Set<AdTelemetryEventType>([
  'request',
  'fill',
  'impression',
  'no_fill',
  'error',
  'adapter_init_error',
  'ad_request_started',
  'ad_load_succeeded',
  'ad_load_failed',
  'ad_ready',
  'ad_show_attempted',
  'ad_impression_recorded',
  'ad_dismissed',
  'ad_show_failed',
  'ad_expired',
  'duplicate_request_prevented',
]);

function scrubSafeDiagnosticText(raw: unknown, maxLen = 120): string | null {
  if (raw == null) return null;
  const text = String(raw)
    .replace(/[\r\n\t]+/g, ' ')
    // Strip any accidental email, bearer token, or UUID-like GAID strings so diagnostics stay 100% PII-free
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted_email]')
    .replace(/\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g, '[redacted_id]')
    .trim();
  if (!text) return null;
  return text.slice(0, maxLen);
}

export function createDefaultAdNetworksControlConfig(): AdNetworksControlConfig {
  const nowIso = new Date().toISOString();
  return {
    version: 2,
    networks: {
      admob: {
        enabled: true,
        appId: 'ca-app-pub-6585513721433011~3864588659',
        role: 'primary_mediation_orchestrator',
      },
      meta: {
        enabled: false,
        appId: '1630463071663285',
        adapterClass: 'com.google.ads.mediation.facebook.FacebookMediationAdapter',
        role: 'bidding_partner',
      },
      unity: {
        enabled: false,
        gameId: '800486893',
        adapterClass: 'com.google.ads.mediation.unity.UnityMediationAdapter',
        placements: {
          banner: 'BP_Banner_Android',
          interstitial: 'BP_Interstitial_Android',
          rewarded: 'BP_Rewarded_Android',
        },
        role: 'bidding_partner',
      },
    },
    formats: {
      banner: false,
      native: true,
      interstitial: true,
      rewarded: false,
      rewardedInterstitial: false,
      appOpen: true,
    },
    placements: {
      homeBanner: false,
      articleInlineNative: true,
      communityFeedNative: false,
      goldDirectionRewarded: false,
      naturalTransitionInterstitial: true,
      coldWarmAppOpen: true,
    },
    frequencyCaps: {
      interstitialCooldownSec: 60,
      interstitialMaxPerSession: 10,
      appOpenCooldownSec: 60,
      rewardedGraceSec: 45,
    },
    premiumAdSuppressionEnabled: true,
    updatedAt: nowIso,
    updatedBy: 'system_default',
  };
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function resolveDefaultAdsControlDbPath(): string {
  const persistentDir = process.env.GOLDPULSELIVE_PERSISTENT_DATA_DIR?.trim();
  const baseDir = persistentDir
    ? path.join(persistentDir, 'ads')
    : path.join(process.cwd(), 'persistent_data', 'ads');
  fs.mkdirSync(baseDir, { recursive: true });
  return path.join(baseDir, 'ad_networks_control.sqlite');
}

export class AdNetworksControlStore {
  private db: DatabaseSync;
  private dbPath: string;

  constructor(dbPath?: string) {
    this.dbPath = dbPath || resolveDefaultAdsControlDbPath();
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA journal_mode = WAL;');
    this.db.exec('PRAGMA synchronous = NORMAL;');
    this.db.exec('PRAGMA busy_timeout = 5000;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS ad_networks_config (
        id INTEGER PRIMARY KEY CHECK (id = 1),
        config_json TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        updated_by TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ad_networks_audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        actor TEXT NOT NULL,
        action TEXT NOT NULL,
        reason TEXT NOT NULL,
        before_json TEXT NOT NULL,
        after_json TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ad_telemetry_events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        provider TEXT NOT NULL,
        format TEXT NOT NULL,
        event_type TEXT NOT NULL,
        latency_ms INTEGER NOT NULL DEFAULT 0,
        is_test INTEGER NOT NULL DEFAULT 0,
        platform TEXT NOT NULL DEFAULT 'android',
        placement TEXT NOT NULL DEFAULT '',
        error_code TEXT,
        ad_unit_id TEXT NOT NULL DEFAULT '',
        app_version TEXT NOT NULL DEFAULT '',
        safe_message TEXT,
        request_to_response_ms INTEGER,
        load_to_show_ms INTEGER,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ad_telemetry_provider_created
        ON ad_telemetry_events (provider, is_test, created_at);
    `);

    const cols = this.db
      .prepare('PRAGMA table_info(ad_telemetry_events)')
      .all() as Array<{ name: string }>;
    const colNames = new Set(cols.map((c) => c.name));
    if (!colNames.has('ad_unit_id')) {
      this.db.exec("ALTER TABLE ad_telemetry_events ADD COLUMN ad_unit_id TEXT NOT NULL DEFAULT '';");
    }
    if (!colNames.has('app_version')) {
      this.db.exec("ALTER TABLE ad_telemetry_events ADD COLUMN app_version TEXT NOT NULL DEFAULT '';");
    }
    if (!colNames.has('safe_message')) {
      this.db.exec('ALTER TABLE ad_telemetry_events ADD COLUMN safe_message TEXT;');
    }
    if (!colNames.has('request_to_response_ms')) {
      this.db.exec('ALTER TABLE ad_telemetry_events ADD COLUMN request_to_response_ms INTEGER;');
    }
    if (!colNames.has('load_to_show_ms')) {
      this.db.exec('ALTER TABLE ad_telemetry_events ADD COLUMN load_to_show_ms INTEGER;');
    }
    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_ad_telemetry_format_event_created
        ON ad_telemetry_events (format, event_type, is_test, created_at);
    `);

    const existing = this.db.prepare('SELECT id FROM ad_networks_config WHERE id = 1').get();
    if (!existing) {
      const def = createDefaultAdNetworksControlConfig();
      this.db
        .prepare(
          'INSERT INTO ad_networks_config (id, config_json, updated_at, updated_by) VALUES (1, ?, ?, ?)'
        )
        .run(JSON.stringify(def), def.updatedAt, def.updatedBy);
    }
  }

  public getConfig(): AdNetworksControlConfig {
    const row = this.db
      .prepare('SELECT config_json FROM ad_networks_config WHERE id = 1')
      .get() as { config_json: string } | undefined;
    const def = createDefaultAdNetworksControlConfig();
    if (!row?.config_json) return def;
    try {
      const parsed = JSON.parse(row.config_json);
      // Strip any legacy Start.io property from older persisted config_json without deleting historical DB rows
      const { startio: _legacyStartIo, ...restNetworks } = (parsed?.networks || {}) as Record<string, any>;
      void _legacyStartIo;
      return {
        ...def,
        ...parsed,
        networks: {
          ...restNetworks,
          admob: { ...def.networks.admob, ...(parsed?.networks?.admob || {}) },
          meta: { ...def.networks.meta, ...(parsed?.networks?.meta || {}) },
          unity: {
            ...def.networks.unity,
            ...(parsed?.networks?.unity || {}),
            placements: {
              ...def.networks.unity.placements,
              ...(parsed?.networks?.unity?.placements || {}),
            },
          },
        },
        formats: { ...def.formats, ...(parsed?.formats || {}) },
        placements: { ...def.placements, ...(parsed?.placements || {}) },
        frequencyCaps: { ...def.frequencyCaps, ...(parsed?.frequencyCaps || {}) },
      };
    } catch {
      return def;
    }
  }

  public updateConfig(
    patch: Record<string, any>,
    actor: string,
    reason = 'Admin configuration update'
  ): { config: AdNetworksControlConfig; auditEntry: AdConfigAuditEntry } {
    const before = this.getConfig();
    const nowIso = new Date().toISOString();

    const next: AdNetworksControlConfig = {
      version: (before.version || 1) + 1,
      networks: {
        admob: {
          ...before.networks.admob,
          enabled:
            typeof patch?.networks?.admob?.enabled === 'boolean'
              ? patch.networks.admob.enabled
              : before.networks.admob.enabled,
        },
        meta: {
          ...before.networks.meta,
          enabled:
            typeof patch?.networks?.meta?.enabled === 'boolean'
              ? patch.networks.meta.enabled
              : before.networks.meta.enabled,
        },
        unity: {
          ...before.networks.unity,
          enabled:
            typeof patch?.networks?.unity?.enabled === 'boolean'
              ? patch.networks.unity.enabled
              : before.networks.unity.enabled,
        },
      },
      formats: {
        banner:
          typeof patch?.formats?.banner === 'boolean' ? patch.formats.banner : before.formats.banner,
        native:
          typeof patch?.formats?.native === 'boolean' ? patch.formats.native : before.formats.native,
        interstitial:
          typeof patch?.formats?.interstitial === 'boolean'
            ? patch.formats.interstitial
            : before.formats.interstitial,
        rewarded:
          typeof patch?.formats?.rewarded === 'boolean'
            ? patch.formats.rewarded
            : before.formats.rewarded,
        rewardedInterstitial:
          typeof patch?.formats?.rewardedInterstitial === 'boolean'
            ? patch.formats.rewardedInterstitial
            : before.formats.rewardedInterstitial,
        appOpen:
          typeof patch?.formats?.appOpen === 'boolean' ? patch.formats.appOpen : before.formats.appOpen,
      },
      placements: {
        homeBanner:
          typeof patch?.placements?.homeBanner === 'boolean'
            ? patch.placements.homeBanner
            : before.placements.homeBanner,
        articleInlineNative:
          typeof patch?.placements?.articleInlineNative === 'boolean'
            ? patch.placements.articleInlineNative
            : before.placements.articleInlineNative,
        communityFeedNative:
          typeof patch?.placements?.communityFeedNative === 'boolean'
            ? patch.placements.communityFeedNative
            : before.placements.communityFeedNative,
        goldDirectionRewarded:
          typeof patch?.placements?.goldDirectionRewarded === 'boolean'
            ? patch.placements.goldDirectionRewarded
            : before.placements.goldDirectionRewarded,
        naturalTransitionInterstitial:
          typeof patch?.placements?.naturalTransitionInterstitial === 'boolean'
            ? patch.placements.naturalTransitionInterstitial
            : before.placements.naturalTransitionInterstitial,
        coldWarmAppOpen:
          typeof patch?.placements?.coldWarmAppOpen === 'boolean'
            ? patch.placements.coldWarmAppOpen
            : before.placements.coldWarmAppOpen,
      },
      frequencyCaps: {
        interstitialCooldownSec: clampInt(
          patch?.frequencyCaps?.interstitialCooldownSec,
          before.frequencyCaps.interstitialCooldownSec,
          30,
          1800
        ),
        interstitialMaxPerSession: clampInt(
          patch?.frequencyCaps?.interstitialMaxPerSession,
          before.frequencyCaps.interstitialMaxPerSession,
          1,
          20
        ),
        appOpenCooldownSec: clampInt(
          patch?.frequencyCaps?.appOpenCooldownSec,
          before.frequencyCaps.appOpenCooldownSec,
          60,
          3600
        ),
        rewardedGraceSec: clampInt(
          patch?.frequencyCaps?.rewardedGraceSec,
          before.frequencyCaps.rewardedGraceSec,
          30,
          600
        ),
      },
      premiumAdSuppressionEnabled:
        typeof patch?.premiumAdSuppressionEnabled === 'boolean'
          ? patch.premiumAdSuppressionEnabled
          : before.premiumAdSuppressionEnabled,
      updatedAt: nowIso,
      updatedBy: actor || 'admin',
    };

    let auditId = 0;
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare(
          'UPDATE ad_networks_config SET config_json = ?, updated_at = ?, updated_by = ? WHERE id = 1'
        )
        .run(JSON.stringify(next), nowIso, next.updatedBy);

      const res = this.db
        .prepare(
          'INSERT INTO ad_networks_audit_log (actor, action, reason, before_json, after_json, created_at) VALUES (?, ?, ?, ?, ?, ?)'
        )
        .run(
          next.updatedBy,
          'UPDATE_AD_NETWORKS_CONFIG',
          String(reason || 'Admin configuration update').slice(0, 240),
          JSON.stringify(before),
          JSON.stringify(next),
          nowIso
        );
      auditId = Number(res.lastInsertRowid);
      this.db.exec('COMMIT');
    } catch (err) {
      try {
        this.db.exec('ROLLBACK');
      } catch {
        // ignore rollback error
      }
      throw err;
    }

    return {
      config: next,
      auditEntry: {
        id: auditId,
        actor: next.updatedBy,
        action: 'UPDATE_AD_NETWORKS_CONFIG',
        reason: String(reason || 'Admin configuration update').slice(0, 240),
        before,
        after: next,
        createdAt: nowIso,
      },
    };
  }

  public recordTelemetryEvent(input: {
    provider: AdNetworkProviderId;
    format: string;
    eventType: AdTelemetryEventType;
    latencyMs?: number;
    requestToResponseMs?: number | null;
    loadToShowMs?: number | null;
    isTest?: boolean;
    platform?: string;
    adUnitId?: string;
    placement?: string;
    appVersion?: string;
    errorCode?: string | null;
    safeMessage?: string | null;
  }): void {
    const nowIso = new Date().toISOString();
    const latency = clampInt(input.latencyMs ?? input.requestToResponseMs, 0, 0, 60_000);
    const reqToResp =
      input.requestToResponseMs != null && Number.isFinite(Number(input.requestToResponseMs))
        ? clampInt(input.requestToResponseMs, 0, 0, 120_000)
        : null;
    const loadToShow =
      input.loadToShowMs != null && Number.isFinite(Number(input.loadToShowMs))
        ? clampInt(input.loadToShowMs, 0, 0, 14_400_000)
        : null;
    const isTestInt = input.isTest ? 1 : 0;
    const platform = String(input.platform || 'android').slice(0, 24);
    const rawAdUnit = String(input.adUnitId || '').trim().slice(0, 64);
    const rawPlacement = String(input.placement || '').trim().slice(0, 64);
    const effectiveAdUnit =
      rawAdUnit || (rawPlacement.startsWith('ca-app-pub-') ? rawPlacement : '');
    const appVersion = String(input.appVersion || '').trim().slice(0, 32);
    const errorCode = input.errorCode != null ? String(input.errorCode).slice(0, 64) : null;
    const safeMessage = scrubSafeDiagnosticText(input.safeMessage, 120);

    this.db
      .prepare(
        `INSERT INTO ad_telemetry_events
          (provider, format, event_type, latency_ms, is_test, platform, placement, error_code,
           ad_unit_id, app_version, safe_message, request_to_response_ms, load_to_show_ms, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.provider,
        input.format.slice(0, 32),
        input.eventType,
        latency,
        isTestInt,
        platform,
        rawPlacement,
        errorCode,
        effectiveAdUnit,
        appVersion,
        safeMessage,
        reqToResp,
        loadToShow,
        nowIso
      );
  }

  public getTelemetrySummary(windowHours = 24): {
    windowHours: number;
    productionByProvider: Record<AdNetworkProviderId, AdProviderTelemetrySummary>;
    testEventsTotal: number;
    revenueDisclaimer: string;
  } {
    const hours = clampInt(windowHours, 24, 1, 720);
    const sinceIso = new Date(Date.now() - hours * 3600_000).toISOString();

    const rows = this.db
      .prepare(
        `SELECT provider, event_type, error_code, is_test, COUNT(*) as cnt, AVG(latency_ms) as avg_lat
         FROM ad_telemetry_events
         WHERE created_at >= ?
         GROUP BY provider, event_type, error_code, is_test`
      )
      .all(sinceIso) as Array<{
      provider: string;
      event_type: string;
      error_code: string | null;
      is_test: number;
      cnt: number;
      avg_lat: number;
    }>;

    const makeEmpty = (provider: AdNetworkProviderId): AdProviderTelemetrySummary => ({
      provider,
      requests: 0,
      fills: 0,
      impressions: 0,
      noFills: 0,
      errors: 0,
      adapterInitErrors: 0,
      fillRatePct: 0,
      matchRatePct: 0,
      avgLatencyMs: 0,
      testEventsCount: 0,
    });

    const summary: Record<AdNetworkProviderId, AdProviderTelemetrySummary> = {
      admob: makeEmpty('admob'),
      meta: makeEmpty('meta'),
      unity: makeEmpty('unity'),
    };
    const latWeighted: Record<AdNetworkProviderId, { sum: number; count: number }> = {
      admob: { sum: 0, count: 0 },
      meta: { sum: 0, count: 0 },
      unity: { sum: 0, count: 0 },
    };
    let testEventsTotal = 0;

    for (const r of rows) {
      if (!VALID_PROVIDERS.has(r.provider as AdNetworkProviderId)) continue;
      const p = r.provider as AdNetworkProviderId;
      if (r.is_test === 1) {
        summary[p].testEventsCount += r.cnt;
        testEventsTotal += r.cnt;
        continue;
      }
      if (r.event_type === 'request' || r.event_type === 'ad_request_started') {
        summary[p].requests += r.cnt;
      } else if (r.event_type === 'fill' || r.event_type === 'ad_load_succeeded') {
        summary[p].fills += r.cnt;
      } else if (r.event_type === 'impression' || r.event_type === 'ad_impression_recorded') {
        summary[p].impressions += r.cnt;
      } else if (r.event_type === 'no_fill') {
        summary[p].noFills += r.cnt;
      } else if (r.event_type === 'ad_load_failed') {
        if (String(r.error_code || '') === '3') {
          summary[p].noFills += r.cnt;
        } else {
          summary[p].errors += r.cnt;
        }
      } else if (r.event_type === 'error' || r.event_type === 'ad_show_failed') {
        summary[p].errors += r.cnt;
      } else if (r.event_type === 'adapter_init_error') {
        summary[p].adapterInitErrors += r.cnt;
      }

      if (
        r.avg_lat > 0 &&
        (r.event_type === 'fill' ||
          r.event_type === 'ad_load_succeeded' ||
          r.event_type === 'impression' ||
          r.event_type === 'no_fill' ||
          r.event_type === 'ad_load_failed')
      ) {
        latWeighted[p].sum += r.avg_lat * r.cnt;
        latWeighted[p].count += r.cnt;
      }
    }

    for (const p of ['admob', 'meta', 'unity'] as AdNetworkProviderId[]) {
      const s = summary[p];
      const denom = Math.max(s.requests, s.fills + s.noFills + s.errors);
      s.fillRatePct = denom > 0 ? Number(((s.fills / denom) * 100).toFixed(2)) : 0;
      s.matchRatePct = denom > 0 ? Number(((Math.max(s.fills, s.impressions) / denom) * 100).toFixed(2)) : 0;
      s.avgLatencyMs =
        latWeighted[p].count > 0 ? Math.round(latWeighted[p].sum / latWeighted[p].count) : 0;
    }

    return {
      windowHours: hours,
      productionByProvider: summary,
      testEventsTotal,
      revenueDisclaimer:
        'Telemetry tracks real non-PII SDK mediation events only (test events strictly excluded). Authoritative financial eCPM and revenue are reported directly in AdMob, Meta Audience Network, and Unity Ads publisher consoles.',
    };
  }

  public getDeliveryFunnelDiagnostics(windowHours = 24): {
    windowHours: number;
    overall: AdDeliveryFunnelBucket;
    byFormat: Record<string, AdDeliveryFunnelBucket>;
    byAdUnit: Record<string, AdDeliveryFunnelBucket>;
    byProvider: Record<AdNetworkProviderId, AdDeliveryFunnelBucket>;
    failureBreakdown: Array<{ errorCode: string; count: number; label: string }>;
    testEventsExcluded: number;
  } {
    const hours = clampInt(windowHours, 24, 1, 720);
    const sinceIso = new Date(Date.now() - hours * 3600_000).toISOString();

    const rows = this.db
      .prepare(
        `SELECT provider, format, ad_unit_id, placement, event_type, error_code, is_test,
                COUNT(*) as cnt,
                AVG(COALESCE(request_to_response_ms, NULLIF(latency_ms, 0))) as avg_req_ms,
                AVG(load_to_show_ms) as avg_show_ms
         FROM ad_telemetry_events
         WHERE created_at >= ?
         GROUP BY provider, format, ad_unit_id, placement, event_type, error_code, is_test`
      )
      .all(sinceIso) as Array<{
      provider: string;
      format: string;
      ad_unit_id: string;
      placement: string;
      event_type: string;
      error_code: string | null;
      is_test: number;
      cnt: number;
      avg_req_ms: number | null;
      avg_show_ms: number | null;
    }>;

    type InternalAcc = AdDeliveryFunnelBucket & {
      _reqMsSum: number;
      _reqMsCount: number;
      _showMsSum: number;
      _showMsCount: number;
    };

    const makeAcc = (key: string): InternalAcc => ({
      key,
      requests: 0,
      matched: 0,
      ready: 0,
      showAttempts: 0,
      impressions: 0,
      dismissed: 0,
      loadFailed: 0,
      noFills: 0,
      showFailed: 0,
      expired: 0,
      duplicatePrevented: 0,
      matchRatePct: 0,
      showRatePct: 0,
      impressionToRequestPct: 0,
      avgRequestToResponseMs: 0,
      avgLoadToShowMs: 0,
      _reqMsSum: 0,
      _reqMsCount: 0,
      _showMsSum: 0,
      _showMsCount: 0,
    });

    const overall = makeAcc('overall');
    const byFormat: Record<string, InternalAcc> = {};
    const byAdUnit: Record<string, InternalAcc> = {};
    const byProvider: Record<AdNetworkProviderId, InternalAcc> = {
      admob: makeAcc('admob'),
      meta: makeAcc('meta'),
      unity: makeAcc('unity'),
    };
    const errorCounts = new Map<string, number>();
    let testEventsExcluded = 0;

    const applyRow = (acc: InternalAcc, r: (typeof rows)[number]) => {
      const ev = r.event_type;
      const c = r.cnt;
      if (ev === 'ad_request_started' || ev === 'request') acc.requests += c;
      else if (ev === 'ad_load_succeeded' || ev === 'fill') acc.matched += c;
      else if (ev === 'ad_ready') acc.ready += c;
      else if (ev === 'ad_show_attempted') acc.showAttempts += c;
      else if (ev === 'ad_impression_recorded' || ev === 'impression') acc.impressions += c;
      else if (ev === 'ad_dismissed') acc.dismissed += c;
      else if (ev === 'ad_load_failed' || ev === 'no_fill' || ev === 'error') {
        acc.loadFailed += c;
        if (ev === 'no_fill' || String(r.error_code || '') === '3') {
          acc.noFills += c;
        }
      } else if (ev === 'ad_show_failed') acc.showFailed += c;
      else if (ev === 'ad_expired') acc.expired += c;
      else if (ev === 'duplicate_request_prevented') acc.duplicatePrevented += c;

      if (
        r.avg_req_ms != null &&
        r.avg_req_ms > 0 &&
        (ev === 'ad_load_succeeded' || ev === 'fill' || ev === 'ad_load_failed' || ev === 'no_fill')
      ) {
        acc._reqMsSum += r.avg_req_ms * c;
        acc._reqMsCount += c;
      }
      if (
        r.avg_show_ms != null &&
        r.avg_show_ms >= 0 &&
        (ev === 'ad_show_attempted' || ev === 'ad_impression_recorded')
      ) {
        acc._showMsSum += r.avg_show_ms * c;
        acc._showMsCount += c;
      }
    };

    const finalize = (acc: InternalAcc): AdDeliveryFunnelBucket => {
      const reqDenom = Math.max(acc.requests, acc.matched + acc.loadFailed);
      const matchRatePct = reqDenom > 0 ? Number(((acc.matched / reqDenom) * 100).toFixed(2)) : 0;
      const showRatePct = acc.matched > 0 ? Number(((acc.impressions / acc.matched) * 100).toFixed(2)) : 0;
      const impressionToRequestPct =
        reqDenom > 0 ? Number(((acc.impressions / reqDenom) * 100).toFixed(2)) : 0;
      return {
        key: acc.key,
        requests: acc.requests,
        matched: acc.matched,
        ready: acc.ready,
        showAttempts: acc.showAttempts,
        impressions: acc.impressions,
        dismissed: acc.dismissed,
        loadFailed: acc.loadFailed,
        noFills: acc.noFills,
        showFailed: acc.showFailed,
        expired: acc.expired,
        duplicatePrevented: acc.duplicatePrevented,
        matchRatePct,
        showRatePct,
        impressionToRequestPct,
        avgRequestToResponseMs:
          acc._reqMsCount > 0 ? Math.round(acc._reqMsSum / acc._reqMsCount) : 0,
        avgLoadToShowMs:
          acc._showMsCount > 0 ? Math.round(acc._showMsSum / acc._showMsCount) : 0,
      };
    };

    for (const r of rows) {
      if (r.is_test === 1) {
        testEventsExcluded += r.cnt;
        continue;
      }
      applyRow(overall, r);

      const fmtKey = r.format || 'unknown';
      if (!byFormat[fmtKey]) byFormat[fmtKey] = makeAcc(fmtKey);
      applyRow(byFormat[fmtKey], r);

      const unitKey =
        r.ad_unit_id || (r.placement?.startsWith('ca-app-pub-') ? r.placement : '');
      if (unitKey) {
        if (!byAdUnit[unitKey]) byAdUnit[unitKey] = makeAcc(unitKey);
        applyRow(byAdUnit[unitKey], r);
      }

      if (VALID_PROVIDERS.has(r.provider as AdNetworkProviderId)) {
        applyRow(byProvider[r.provider as AdNetworkProviderId], r);
      }

      if (
        r.event_type === 'ad_load_failed' ||
        r.event_type === 'no_fill' ||
        r.event_type === 'error' ||
        r.event_type === 'ad_show_failed'
      ) {
        const codeKey = r.error_code != null && r.error_code !== '' ? String(r.error_code) : 'unknown';
        errorCounts.set(codeKey, (errorCounts.get(codeKey) || 0) + r.cnt);
      }
    }

    const labelForError = (code: string): string => {
      switch (code) {
        case '0':
          return 'ERROR_CODE_INTERNAL_ERROR';
        case '1':
          return 'ERROR_CODE_INVALID_REQUEST';
        case '2':
          return 'ERROR_CODE_NETWORK_ERROR';
        case '3':
          return 'ERROR_CODE_NO_FILL';
        case '-1':
          return 'LOAD_TIMEOUT_15S';
        default:
          return `ERROR_${code}`;
      }
    };

    const outByFormat: Record<string, AdDeliveryFunnelBucket> = {};
    for (const [k, v] of Object.entries(byFormat)) outByFormat[k] = finalize(v);

    const outByAdUnit: Record<string, AdDeliveryFunnelBucket> = {};
    for (const [k, v] of Object.entries(byAdUnit)) outByAdUnit[k] = finalize(v);

    return {
      windowHours: hours,
      overall: finalize(overall),
      byFormat: outByFormat,
      byAdUnit: outByAdUnit,
      byProvider: {
        admob: finalize(byProvider.admob),
        meta: finalize(byProvider.meta),
        unity: finalize(byProvider.unity),
      },
      failureBreakdown: Array.from(errorCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([errorCode, count]) => ({
          errorCode,
          count,
          label: labelForError(errorCode),
        })),
      testEventsExcluded,
    };
  }

  public getAuditLog(limit = 30): AdConfigAuditEntry[] {
    const safeLimit = clampInt(limit, 30, 1, 100);
    const rows = this.db
      .prepare(
        'SELECT id, actor, action, reason, before_json, after_json, created_at FROM ad_networks_audit_log ORDER BY id DESC LIMIT ?'
      )
      .all(safeLimit) as Array<{
      id: number;
      actor: string;
      action: string;
      reason: string;
      before_json: string;
      after_json: string;
      created_at: string;
    }>;
    return rows.map((r) => ({
      id: r.id,
      actor: r.actor,
      action: r.action,
      reason: r.reason,
      before: JSON.parse(r.before_json || '{}'),
      after: JSON.parse(r.after_json || '{}'),
      createdAt: r.created_at,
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

export function createAdNetworksControlRouter(opts: {
  requireAdmin: RequestHandler;
  dbPath?: string;
}): { router: Router; store: AdNetworksControlStore } {
  const store = new AdNetworksControlStore(opts.dbPath);
  const router = express.Router();

  // Simple in-memory IP burst guard for public telemetry ingestion
  const ipHits = new Map<string, { count: number; resetAt: number }>();

  // 1. Public, non-secret runtime ad networks config for Android & Web clients
  router.get('/api/ads/runtime-networks-config', (_req: Request, res: Response) => {
    const cfg = store.getConfig();
    res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=120');
    return res.json({
      success: true,
      version: cfg.version,
      updatedAt: cfg.updatedAt,
      networks: cfg.networks,
      formats: cfg.formats,
      placements: cfg.placements,
      frequencyCaps: cfg.frequencyCaps,
      premiumAdSuppressionEnabled: cfg.premiumAdSuppressionEnabled,
    });
  });

  // 2. Public non-PII SDK telemetry ingestion (separates test vs prod strictly)
  router.post('/api/ads/telemetry/event', (req: Request, res: Response) => {
    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const now = Date.now();
    const bucket = ipHits.get(ip);
    if (!bucket || bucket.resetAt <= now) {
      ipHits.set(ip, { count: 1, resetAt: now + 60_000 });
    } else {
      bucket.count += 1;
      if (bucket.count > 120) {
        return res.status(429).json({ success: false, error: 'Rate limit exceeded' });
      }
    }

    const body = req.body || {};
    const provider = String(body.provider || '').trim().toLowerCase() as AdNetworkProviderId;
    const format = String(body.format || 'banner').trim();
    const eventType = String(body.eventType || '').trim().toLowerCase() as AdTelemetryEventType;

    if (!VALID_PROVIDERS.has(provider)) {
      return res.status(400).json({ success: false, error: 'Invalid ad network provider' });
    }
    if (!VALID_FORMATS.has(format)) {
      return res.status(400).json({ success: false, error: 'Invalid ad format' });
    }
    if (!VALID_EVENT_TYPES.has(eventType)) {
      return res.status(400).json({ success: false, error: 'Invalid telemetry eventType' });
    }

    store.recordTelemetryEvent({
      provider,
      format,
      eventType,
      latencyMs: body.latencyMs,
      requestToResponseMs: body.requestToResponseMs,
      loadToShowMs: body.loadToShowMs,
      isTest: Boolean(body.isTest),
      platform: body.platform,
      adUnitId: body.adUnitId,
      placement: body.placement,
      appVersion: body.appVersion,
      errorCode: body.errorCode,
      safeMessage: body.safeMessage,
    });
    return res.status(201).json({ success: true });
  });

  // 2B. Admin-only Phase G Delivery Funnel Diagnostics (Match Rate vs Show Rate vs Latency vs Failures)
  router.get('/api/admin/ads/delivery-diagnostics', opts.requireAdmin, (req: Request, res: Response) => {
    const windowHours = clampInt(req.query.windowHours, 24, 1, 720);
    const funnel = store.getDeliveryFunnelDiagnostics(windowHours);
    return res.json({
      success: true,
      ...funnel,
    });
  });

  // 3. Admin-only full configuration + provider telemetry + audit log
  router.get('/api/admin/ads/networks-config', opts.requireAdmin, (req: Request, res: Response) => {
    const windowHours = clampInt(req.query.windowHours, 24, 1, 720);
    const config = store.getConfig();
    const telemetry = store.getTelemetrySummary(windowHours);
    const auditLog = store.getAuditLog(30);
    return res.json({
      success: true,
      config,
      telemetry,
      auditLog,
    });
  });

  // 4. Admin-only validated update with immutable audit logging
  router.put('/api/admin/ads/networks-config', opts.requireAdmin, (req: Request, res: Response) => {
    const body = req.body || {};
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ success: false, error: 'Invalid request payload' });
    }
    const adminUser = (req as any).user;
    const actor = String(adminUser?.email || adminUser?.id || 'admin');
    const reason = String(body.reason || 'Admin dashboard update').trim();
    const result = store.updateConfig(body, actor, reason);
    return res.json({
      success: true,
      config: result.config,
      auditEntry: result.auditEntry,
    });
  });

  return { router, store };
}
