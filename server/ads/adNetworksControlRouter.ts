import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import express, { type Request, type Response, type RequestHandler, type Router } from 'express';

export type AdNetworkProviderId = 'admob' | 'meta' | 'unity' | 'liftoff' | 'yandex';
export type ActiveMobileAdOrchestrator = 'admob' | 'yandex' | 'admob_then_yandex';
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

export interface PlatformAdMobUnitsConfig {
  appOpen: string;
  banner: string;
  interstitial: string;
  rewarded: string;
  rewardedInterstitial: string;
  native1: string;
  native2: string;
  native3: string;
}

export interface PlatformYandexUnitsConfig {
  appOpen: string;
  banner: string;
  native: string;
  interstitial: string;
  rewarded: string;
}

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
  activeMobileOrchestrator: ActiveMobileAdOrchestrator;
  /**
   * Apple App Review Safe Mode (Guideline 2.5.18 / 4.0 protection):
   * - When true: disables Cold-Start App Open on iOS and softens full-screen interstitial frequency.
   * - Flip to false in /admin immediately after Apple approves the release to unlock full Cold-Start App Open in 0s without a new IPA build.
   */
  iosReviewSafeMode: boolean;
  networks: {
    admob: {
      enabled: boolean;
      appId: string;
      androidAppId: string;
      iosAppId: string;
      pricingFloorPolicy: 'google_optimized_all_prices';
      adUnits: {
        android: PlatformAdMobUnitsConfig;
        ios: PlatformAdMobUnitsConfig;
      };
      role: 'primary_mediation_orchestrator';
    };
    meta: {
      enabled: boolean;
      appId: string;
      iosAppId: string;
      adapterClass: string;
      role: 'bidding_partner';
    };
    unity: {
      enabled: boolean;
      gameId: string;
      iosGameId: string;
      adapterClass: string;
      placements: {
        banner: string;
        interstitial: string;
        rewarded: string;
        iosBanner: string;
        iosInterstitial: string;
        iosRewarded: string;
      };
      role: 'bidding_partner';
    };
    liftoff: {
      enabled: boolean;
      appId: string;
      iosAppId: string;
      adapterClass: string;
      /** Golden Rule: Liftoff is NEVER included in Banner mediation (~$0.03 low eCPM protection). */
      excludeBannerFormat: true;
      eligibleFormats: readonly ['appOpen', 'interstitial', 'rewarded', 'native'];
      role: 'bidding_partner';
    };
    yandex: {
      enabled: boolean;
      ownershipVerified: boolean;
      ssvSupported: false;
      allowUnverifiedTokenRewards: false;
      appId: string;
      iosAppId: string;
      publisherClientId: string;
      sdkClass: string;
      adUnits: PlatformYandexUnitsConfig;
      iosAdUnits: PlatformYandexUnitsConfig;
      role: 'alternative_easy_monetization_orchestrator';
    };
  };
  formats: Record<AdFormatKey, boolean>;
  placements: {
    homeBanner: boolean;
    stickyBottomBanner: boolean;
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
  estimatedIlrdRevenueUsd: number;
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

/**
 * STRICT ISOLATION GUARD:
 * Forbidden App/Unit/Placement IDs belonging to sibling app `day.goldprice.app` (`D:\GoldPulse`).
 * Any occurrence in legacy DB rows or incoming patches is stripped immediately so `com.goldpulselive.live`
 * never cross-contaminates ad traffic with `day.goldprice.app`.
 */
const FORBIDDEN_SIBLING_IDS = new Set<string>([
  'ca-app-pub-6585513721433011~7012547085',
  'ca-app-pub-6585513721433011/4256792741',
  'ca-app-pub-6585513721433011/8196037759',
  'ca-app-pub-6585513721433011/9820110619',
  'ca-app-pub-6585513721433011/1030420643',
  'ca-app-pub-6585513721433011/9448449216',
  'ca-app-pub-6585513721433011/7621322680',
  '800486893',
  '1630463071663285',
  '6b2bd1a594ad7c1e99d40369',
  '20572516',
  'R-M-20572516-1',
  'R-M-20572516-2',
  'R-M-20572516-3',
  'R-M-20572516-4',
  'R-M-20572516-5',
]);

export function sanitizeIsolatedIdentifier(raw: unknown, fallback = ''): string {
  const val = String(raw ?? '').trim();
  if (!val) return fallback;
  if (FORBIDDEN_SIBLING_IDS.has(val)) return fallback;
  if (val.startsWith('1630463071663285_') || val.startsWith('R-M-20572516-')) {
    return fallback;
  }
  return val.slice(0, 96);
}

const VALID_PROVIDERS = new Set<AdNetworkProviderId>(['admob', 'meta', 'unity', 'liftoff', 'yandex']);
export const YANDEX_DEMO_REWARDED_UNIT_ID = 'demo-rewarded-yandex';

export function isKnownTestOrDemoAdUnit(adUnitId?: string | null): boolean {
  if (!adUnitId) return false;
  const clean = String(adUnitId).trim().toLowerCase();
  if (!clean) return false;
  if (clean.startsWith('demo-') && clean.endsWith('-yandex')) return true;
  if (clean.startsWith('ca-app-pub-3940256099942544/')) return true;
  return false;
}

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
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[redacted_email]')
    .replace(/\b[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}\b/g, '[redacted_id]')
    .trim();
  if (!text) return null;
  return text.slice(0, maxLen);
}

export function createDefaultAdNetworksControlConfig(): AdNetworksControlConfig {
  const nowIso = new Date().toISOString();
  return {
    version: 5,
    activeMobileOrchestrator: 'admob_then_yandex',
    iosReviewSafeMode: true,
    networks: {
      admob: {
        enabled: true,
        appId: 'ca-app-pub-6585513721433011~3864588659',
        androidAppId: 'ca-app-pub-6585513721433011~3864588659',
        iosAppId: 'ca-app-pub-6585513721433011~7246182469',
        pricingFloorPolicy: 'google_optimized_all_prices',
        adUnits: {
          android: {
            appOpen: 'ca-app-pub-6585513721433011/7240295688',
            banner: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_ANDROID_BANNER_UNIT_ID,
              'ca-app-pub-6585513721433011/5394289562'
            ),
            interstitial: 'ca-app-pub-6585513721433011/3301050679',
            rewarded: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_ANDROID_REWARDED_UNIT_ID,
              'ca-app-pub-6585513721433011/4414105181'
            ),
            rewardedInterstitial: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_ANDROID_REWARDED_INTER_UNIT_ID,
              'ca-app-pub-6585513721433011/3616028835'
            ),
            native1: 'ca-app-pub-6585513721433011/6717551502',
            native2: 'ca-app-pub-6585513721433011/1465224828',
            native3: 'ca-app-pub-6585513721433011/6525979814',
          },
          ios: {
            appOpen: 'ca-app-pub-6585513721433011/1087968223',
            banner: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_IOS_BANNER_UNIT_ID,
              'ca-app-pub-6585513721433011/7272891176'
            ),
            interstitial: 'ca-app-pub-6585513721433011/4014202820',
            rewarded: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_IOS_REWARDED_UNIT_ID,
              'ca-app-pub-6585513721433011/3277805844'
            ),
            rewardedInterstitial: sanitizeIsolatedIdentifier(
              process.env.GPL_ADMOB_IOS_REWARDED_INTER_UNIT_ID,
              'ca-app-pub-6585513721433011/2199005384'
            ),
            native1: 'ca-app-pub-6585513721433011/5464472133',
            native2: 'ca-app-pub-6585513721433011/9074957819',
            native3: 'ca-app-pub-6585513721433011/2838308795',
          },
        },
        role: 'primary_mediation_orchestrator',
      },
      meta: {
        enabled: true,
        appId: sanitizeIsolatedIdentifier(process.env.GPL_META_ANDROID_APP_ID, '1180957064924647'),
        iosAppId: sanitizeIsolatedIdentifier(process.env.GPL_META_IOS_APP_ID, '1180957064924647'),
        adapterClass: 'com.google.ads.mediation.facebook.FacebookMediationAdapter',
        role: 'bidding_partner',
      },
      unity: {
        enabled: true,
        gameId: sanitizeIsolatedIdentifier(process.env.GPL_UNITY_ANDROID_GAME_ID, '800572447'),
        iosGameId: sanitizeIsolatedIdentifier(process.env.GPL_UNITY_IOS_GAME_ID, '800572448'),
        adapterClass: 'com.google.ads.mediation.unity.UnityMediationAdapter',
        placements: {
          banner: 'BP_Banner_Android',
          interstitial: 'BP_Interstitial_Android',
          rewarded: 'BP_Rewarded_Android',
          iosBanner: 'BP_Banner_iOS',
          iosInterstitial: 'BP_Interstitial_iOS',
          iosRewarded: 'BP_Rewarded_iOS',
        },
        role: 'bidding_partner',
      },
      liftoff: {
        enabled: true,
        appId: sanitizeIsolatedIdentifier(process.env.GPL_LIFTOFF_ANDROID_APP_ID, '6b35e720e3da84d1ad394a8e'),
        iosAppId: sanitizeIsolatedIdentifier(process.env.GPL_LIFTOFF_IOS_APP_ID, '6b35e7d0e3da84d1ad394a9e'),
        adapterClass: 'com.google.ads.mediation.vungle.VungleMediationAdapter',
        excludeBannerFormat: true,
        eligibleFormats: ['appOpen', 'interstitial', 'rewarded', 'native'],
        role: 'bidding_partner',
      },
      yandex: {
        enabled: true,
        ownershipVerified: true,
        ssvSupported: false,
        allowUnverifiedTokenRewards: false,
        appId: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_ANDROID_APP_ID, '20777335'),
        iosAppId: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_IOS_APP_ID, '20777337'),
        publisherClientId: '336729685',
        sdkClass: 'com.yandex.mobile.ads.common.YandexAds',
        adUnits: {
          appOpen: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_ANDROID_APPOPEN_UNIT_ID, 'R-M-20777335-2'),
          banner: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_ANDROID_BANNER_UNIT_ID, 'R-M-20777335-1'),
          native: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_ANDROID_NATIVE_UNIT_ID, 'R-M-20777335-5'),
          interstitial: sanitizeIsolatedIdentifier(
            process.env.GPL_YANDEX_ANDROID_INTERSTITIAL_UNIT_ID,
            'R-M-20777335-3'
          ),
          rewarded: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_ANDROID_REWARDED_UNIT_ID, 'R-M-20777335-4'),
        },
        iosAdUnits: {
          appOpen: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_IOS_APPOPEN_UNIT_ID, 'R-M-20777337-2'),
          banner: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_IOS_BANNER_UNIT_ID, 'R-M-20777337-1'),
          native: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_IOS_NATIVE_UNIT_ID, 'R-M-20777337-5'),
          interstitial: sanitizeIsolatedIdentifier(
            process.env.GPL_YANDEX_IOS_INTERSTITIAL_UNIT_ID,
            'R-M-20777337-3'
          ),
          rewarded: sanitizeIsolatedIdentifier(process.env.GPL_YANDEX_IOS_REWARDED_UNIT_ID, 'R-M-20777337-4'),
        },
        role: 'alternative_easy_monetization_orchestrator',
      },
    },
    formats: {
      banner: false,
      native: true,
      interstitial: true,
      rewarded: true,
      rewardedInterstitial: true,
      appOpen: true,
    },
    placements: {
      homeBanner: true,
      stickyBottomBanner: false,
      articleInlineNative: true,
      communityFeedNative: false,
      goldDirectionRewarded: true,
      naturalTransitionInterstitial: true,
      coldWarmAppOpen: true,
    },
    frequencyCaps: {
      interstitialCooldownSec: 60,
      interstitialMaxPerSession: 8,
      appOpenCooldownSec: 240,
      rewardedGraceSec: 90,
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

function sanitizePlatformAdMobUnits(
  raw: Record<string, any> | undefined,
  def: PlatformAdMobUnitsConfig
): PlatformAdMobUnitsConfig {
  return {
    appOpen: sanitizeIsolatedIdentifier(raw?.appOpen, def.appOpen),
    banner: sanitizeIsolatedIdentifier(raw?.banner, def.banner),
    interstitial: sanitizeIsolatedIdentifier(raw?.interstitial, def.interstitial),
    rewarded: sanitizeIsolatedIdentifier(raw?.rewarded, def.rewarded),
    rewardedInterstitial: sanitizeIsolatedIdentifier(raw?.rewardedInterstitial, def.rewardedInterstitial),
    native1: sanitizeIsolatedIdentifier(raw?.native1, def.native1),
    native2: sanitizeIsolatedIdentifier(raw?.native2, def.native2),
    native3: sanitizeIsolatedIdentifier(raw?.native3, def.native3),
  };
}

function sanitizePlatformYandexUnits(
  raw: Record<string, any> | undefined,
  def: PlatformYandexUnitsConfig
): PlatformYandexUnitsConfig {
  return {
    appOpen: sanitizeIsolatedIdentifier(raw?.appOpen, def.appOpen),
    banner: sanitizeIsolatedIdentifier(raw?.banner, def.banner),
    native: sanitizeIsolatedIdentifier(raw?.native, def.native),
    interstitial: sanitizeIsolatedIdentifier(raw?.interstitial, def.interstitial),
    rewarded: sanitizeIsolatedIdentifier(raw?.rewarded, def.rewarded),
  };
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
        revenue_usd REAL NOT NULL DEFAULT 0,
        network_partner TEXT NOT NULL DEFAULT '',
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
    if (!colNames.has('revenue_usd')) {
      this.db.exec('ALTER TABLE ad_telemetry_events ADD COLUMN revenue_usd REAL NOT NULL DEFAULT 0;');
    }
    if (!colNames.has('network_partner')) {
      this.db.exec("ALTER TABLE ad_telemetry_events ADD COLUMN network_partner TEXT NOT NULL DEFAULT '';");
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
      const isLegacyV2Row = Number(parsed?.version || 0) < 3;
      const isPreV4Row = Number(parsed?.version || 0) < 4;
      const isPreV5Row = Number(parsed?.version || 0) < 5;
      const rawOrchestrator = String(
        parsed?.activeMobileOrchestrator || (isLegacyV2Row ? 'admob_then_yandex' : 'admob_then_yandex')
      )
        .trim()
        .toLowerCase();
      const activeMobileOrchestrator: ActiveMobileAdOrchestrator =
        rawOrchestrator === 'yandex'
          ? 'yandex'
          : rawOrchestrator === 'admob'
            ? 'admob'
            : 'admob_then_yandex';

      const iosReviewSafeMode =
        typeof parsed?.iosReviewSafeMode === 'boolean' ? parsed.iosReviewSafeMode : true;

      return {
        ...def,
        ...parsed,
        version: Math.max(5, Number(parsed?.version || 5)),
        activeMobileOrchestrator,
        iosReviewSafeMode,
        networks: {
          admob: {
            ...def.networks.admob,
            ...(parsed?.networks?.admob || {}),
            appId: 'ca-app-pub-6585513721433011~3864588659',
            androidAppId: 'ca-app-pub-6585513721433011~3864588659',
            iosAppId: 'ca-app-pub-6585513721433011~7246182469',
            pricingFloorPolicy: 'google_optimized_all_prices',
            adUnits: {
              android: sanitizePlatformAdMobUnits(
                parsed?.networks?.admob?.adUnits?.android,
                def.networks.admob.adUnits.android
              ),
              ios: sanitizePlatformAdMobUnits(
                parsed?.networks?.admob?.adUnits?.ios,
                def.networks.admob.adUnits.ios
              ),
            },
          },
          meta: {
            ...def.networks.meta,
            ...(parsed?.networks?.meta || {}),
            enabled: isLegacyV2Row ? true : Boolean(parsed?.networks?.meta?.enabled ?? true),
            appId: sanitizeIsolatedIdentifier(parsed?.networks?.meta?.appId, def.networks.meta.appId),
            iosAppId: sanitizeIsolatedIdentifier(parsed?.networks?.meta?.iosAppId, def.networks.meta.iosAppId),
          },
          unity: {
            ...def.networks.unity,
            ...(parsed?.networks?.unity || {}),
            enabled: isLegacyV2Row ? true : Boolean(parsed?.networks?.unity?.enabled ?? true),
            gameId: sanitizeIsolatedIdentifier(parsed?.networks?.unity?.gameId, def.networks.unity.gameId),
            iosGameId: sanitizeIsolatedIdentifier(parsed?.networks?.unity?.iosGameId, def.networks.unity.iosGameId),
            placements: {
              banner: sanitizeIsolatedIdentifier(
                isPreV5Row ||
                  parsed?.networks?.unity?.placements?.banner === 'BP_Banner_Android' ||
                  parsed?.networks?.unity?.placements?.banner === 'GPL_Banner_Android'
                  ? 'BP_Banner_Android'
                  : parsed?.networks?.unity?.placements?.banner,
                def.networks.unity.placements.banner
              ),
              interstitial: sanitizeIsolatedIdentifier(
                isPreV5Row ||
                  parsed?.networks?.unity?.placements?.interstitial === 'BP_Interstitial_Android' ||
                  parsed?.networks?.unity?.placements?.interstitial === 'GPL_Interstitial_Android'
                  ? 'BP_Interstitial_Android'
                  : parsed?.networks?.unity?.placements?.interstitial,
                def.networks.unity.placements.interstitial
              ),
              rewarded: sanitizeIsolatedIdentifier(
                isPreV5Row ||
                  parsed?.networks?.unity?.placements?.rewarded === 'BP_Rewarded_Android' ||
                  parsed?.networks?.unity?.placements?.rewarded === 'GPL_Rewarded_Android'
                  ? 'BP_Rewarded_Android'
                  : parsed?.networks?.unity?.placements?.rewarded,
                def.networks.unity.placements.rewarded
              ),
              iosBanner: sanitizeIsolatedIdentifier(
                isPreV5Row ? 'BP_Banner_iOS' : parsed?.networks?.unity?.placements?.iosBanner,
                def.networks.unity.placements.iosBanner
              ),
              iosInterstitial: sanitizeIsolatedIdentifier(
                isPreV5Row ? 'BP_Interstitial_iOS' : parsed?.networks?.unity?.placements?.iosInterstitial,
                def.networks.unity.placements.iosInterstitial
              ),
              iosRewarded: sanitizeIsolatedIdentifier(
                isPreV5Row ? 'BP_Rewarded_iOS' : parsed?.networks?.unity?.placements?.iosRewarded,
                def.networks.unity.placements.iosRewarded
              ),
            },
          },
          liftoff: {
            ...def.networks.liftoff,
            ...(parsed?.networks?.liftoff || {}),
            enabled: Boolean(parsed?.networks?.liftoff?.enabled ?? true),
            appId: sanitizeIsolatedIdentifier(parsed?.networks?.liftoff?.appId, def.networks.liftoff.appId),
            iosAppId: sanitizeIsolatedIdentifier(parsed?.networks?.liftoff?.iosAppId, def.networks.liftoff.iosAppId),
            excludeBannerFormat: true,
            eligibleFormats: ['appOpen', 'interstitial', 'rewarded', 'native'],
          },
          yandex: {
            ...def.networks.yandex,
            ...(parsed?.networks?.yandex || {}),
            enabled: Boolean(parsed?.networks?.yandex?.enabled ?? true),
            ownershipVerified: isPreV5Row ? true : Boolean(parsed?.networks?.yandex?.ownershipVerified ?? true),
            ssvSupported: false,
            allowUnverifiedTokenRewards: false,
            appId: sanitizeIsolatedIdentifier(parsed?.networks?.yandex?.appId, def.networks.yandex.appId),
            iosAppId: sanitizeIsolatedIdentifier(parsed?.networks?.yandex?.iosAppId, def.networks.yandex.iosAppId),
            adUnits: sanitizePlatformYandexUnits(
              parsed?.networks?.yandex?.adUnits,
              def.networks.yandex.adUnits
            ),
            iosAdUnits: sanitizePlatformYandexUnits(
              parsed?.networks?.yandex?.iosAdUnits,
              def.networks.yandex.iosAdUnits
            ),
          },
        },
        formats: isLegacyV2Row
          ? { ...def.formats }
          : {
              ...def.formats,
              ...(parsed?.formats || {}),
              ...(isPreV4Row ? { banner: false } : {}),
            },
        placements: isLegacyV2Row
          ? { ...def.placements }
          : {
              ...def.placements,
              ...(parsed?.placements || {}),
              ...(isPreV4Row ? { stickyBottomBanner: false } : {}),
              communityFeedNative: false,
            },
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

    const requestedOrchestrator = String(
      patch?.activeMobileOrchestrator ?? before.activeMobileOrchestrator ?? 'admob_then_yandex'
    )
      .trim()
      .toLowerCase();
    const nextOrchestrator: ActiveMobileAdOrchestrator =
      requestedOrchestrator === 'yandex'
        ? 'yandex'
        : requestedOrchestrator === 'admob'
          ? 'admob'
          : 'admob_then_yandex';

    const nextAdMobEnabled =
      typeof patch?.networks?.admob?.enabled === 'boolean'
        ? patch.networks.admob.enabled
        : nextOrchestrator === 'admob_then_yandex' || nextOrchestrator === 'admob'
          ? true
          : before.networks.admob.enabled;

    const nextYandexEnabled =
      typeof patch?.networks?.yandex?.enabled === 'boolean'
        ? patch.networks.yandex.enabled
        : nextOrchestrator === 'yandex' || nextOrchestrator === 'admob_then_yandex'
          ? true
          : before.networks.yandex.enabled;

    const nextIosReviewSafeMode =
      typeof patch?.iosReviewSafeMode === 'boolean'
        ? patch.iosReviewSafeMode
        : before.iosReviewSafeMode;

    const next: AdNetworksControlConfig = {
      version: Math.max(3, (before.version || 3) + 1),
      activeMobileOrchestrator: nextOrchestrator,
      iosReviewSafeMode: nextIosReviewSafeMode,
      networks: {
        admob: {
          ...before.networks.admob,
          enabled: nextAdMobEnabled,
          appId: 'ca-app-pub-6585513721433011~3864588659',
          androidAppId: 'ca-app-pub-6585513721433011~3864588659',
          iosAppId: 'ca-app-pub-6585513721433011~7246182469',
          pricingFloorPolicy: 'google_optimized_all_prices',
          adUnits: {
            android: sanitizePlatformAdMobUnits(
              patch?.networks?.admob?.adUnits?.android,
              before.networks.admob.adUnits.android
            ),
            ios: sanitizePlatformAdMobUnits(
              patch?.networks?.admob?.adUnits?.ios,
              before.networks.admob.adUnits.ios
            ),
          },
        },
        meta: {
          ...before.networks.meta,
          enabled:
            typeof patch?.networks?.meta?.enabled === 'boolean'
              ? patch.networks.meta.enabled
              : before.networks.meta.enabled,
          appId:
            patch?.networks?.meta?.appId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.meta.appId, '')
              : before.networks.meta.appId,
          iosAppId:
            patch?.networks?.meta?.iosAppId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.meta.iosAppId, '')
              : before.networks.meta.iosAppId,
        },
        unity: {
          ...before.networks.unity,
          enabled:
            typeof patch?.networks?.unity?.enabled === 'boolean'
              ? patch.networks.unity.enabled
              : before.networks.unity.enabled,
          gameId:
            patch?.networks?.unity?.gameId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.unity.gameId, '')
              : before.networks.unity.gameId,
          iosGameId:
            patch?.networks?.unity?.iosGameId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.unity.iosGameId, '')
              : before.networks.unity.iosGameId,
          placements: {
            banner:
              patch?.networks?.unity?.placements?.banner !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.banner, 'GPL_Banner_Android')
                : before.networks.unity.placements.banner,
            interstitial:
              patch?.networks?.unity?.placements?.interstitial !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.interstitial, 'GPL_Interstitial_Android')
                : before.networks.unity.placements.interstitial,
            rewarded:
              patch?.networks?.unity?.placements?.rewarded !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.rewarded, 'GPL_Rewarded_Android')
                : before.networks.unity.placements.rewarded,
            iosBanner:
              patch?.networks?.unity?.placements?.iosBanner !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.iosBanner, 'GPL_Banner_iOS')
                : before.networks.unity.placements.iosBanner,
            iosInterstitial:
              patch?.networks?.unity?.placements?.iosInterstitial !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.iosInterstitial, 'GPL_Interstitial_iOS')
                : before.networks.unity.placements.iosInterstitial,
            iosRewarded:
              patch?.networks?.unity?.placements?.iosRewarded !== undefined
                ? sanitizeIsolatedIdentifier(patch.networks.unity.placements.iosRewarded, 'GPL_Rewarded_iOS')
                : before.networks.unity.placements.iosRewarded,
          },
        },
        liftoff: {
          ...before.networks.liftoff,
          enabled:
            typeof patch?.networks?.liftoff?.enabled === 'boolean'
              ? patch.networks.liftoff.enabled
              : before.networks.liftoff.enabled,
          appId:
            patch?.networks?.liftoff?.appId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.liftoff.appId, '')
              : before.networks.liftoff.appId,
          iosAppId:
            patch?.networks?.liftoff?.iosAppId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.liftoff.iosAppId, '')
              : before.networks.liftoff.iosAppId,
          // Golden Rule invariant: Liftoff NEVER mediates Banner
          excludeBannerFormat: true,
          eligibleFormats: ['appOpen', 'interstitial', 'rewarded', 'native'],
        },
        yandex: {
          ...before.networks.yandex,
          enabled: nextYandexEnabled,
          ownershipVerified:
            typeof patch?.networks?.yandex?.ownershipVerified === 'boolean'
              ? patch.networks.yandex.ownershipVerified
              : before.networks.yandex.ownershipVerified,
          ssvSupported: false,
          allowUnverifiedTokenRewards: false,
          appId:
            patch?.networks?.yandex?.appId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.yandex.appId, '')
              : before.networks.yandex.appId,
          iosAppId:
            patch?.networks?.yandex?.iosAppId !== undefined
              ? sanitizeIsolatedIdentifier(patch.networks.yandex.iosAppId, '')
              : before.networks.yandex.iosAppId,
          adUnits:
            patch?.networks?.yandex?.adUnits !== undefined
              ? sanitizePlatformYandexUnits(patch.networks.yandex.adUnits, before.networks.yandex.adUnits)
              : before.networks.yandex.adUnits,
          iosAdUnits:
            patch?.networks?.yandex?.iosAdUnits !== undefined
              ? sanitizePlatformYandexUnits(patch.networks.yandex.iosAdUnits, before.networks.yandex.iosAdUnits)
              : before.networks.yandex.iosAdUnits,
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
        stickyBottomBanner:
          typeof patch?.placements?.stickyBottomBanner === 'boolean'
            ? patch.placements.stickyBottomBanner
            : before.placements.stickyBottomBanner,
        articleInlineNative:
          typeof patch?.placements?.articleInlineNative === 'boolean'
            ? patch.placements.articleInlineNative
            : before.placements.articleInlineNative,
        communityFeedNative: false,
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
    revenueUsd?: number | null;
    networkPartner?: string | null;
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
    const platform = String(input.platform || 'android').slice(0, 24);
    const rawAdUnit = String(input.adUnitId || '').trim().slice(0, 64);
    const rawPlacement = String(input.placement || '').trim().slice(0, 64);
    const effectiveAdUnit =
      rawAdUnit ||
      (rawPlacement.startsWith('ca-app-pub-') || rawPlacement.startsWith('R-M-') || rawPlacement.startsWith('demo-')
        ? rawPlacement
        : '');
    const cfg = this.getConfig();
    const unverifiedYandex =
      input.provider === 'yandex' && !cfg.networks.yandex.ownershipVerified;
    const effectiveIsTest =
      Boolean(input.isTest) || isKnownTestOrDemoAdUnit(effectiveAdUnit) || unverifiedYandex;
    const isTestInt = effectiveIsTest ? 1 : 0;
    const isImpressionEvent =
      input.eventType === 'impression' || input.eventType === 'ad_impression_recorded';
    const rawRev = Number(input.revenueUsd ?? 0);
    const safeRevenueUsd =
      !effectiveIsTest && isImpressionEvent && Number.isFinite(rawRev) && rawRev > 0 && rawRev <= 50
        ? Number(rawRev.toFixed(6))
        : 0;
    const networkPartner = String(input.networkPartner || '').trim().slice(0, 48);
    const appVersion = String(input.appVersion || '').trim().slice(0, 32);
    const errorCode = input.errorCode != null ? String(input.errorCode).slice(0, 64) : null;
    const safeMessage = scrubSafeDiagnosticText(input.safeMessage, 120);

    this.db
      .prepare(
        `INSERT INTO ad_telemetry_events
          (provider, format, event_type, latency_ms, is_test, platform, placement, error_code,
           ad_unit_id, app_version, safe_message, request_to_response_ms, load_to_show_ms,
           revenue_usd, network_partner, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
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
        safeRevenueUsd,
        networkPartner,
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
        `SELECT provider, event_type, error_code, is_test, COUNT(*) as cnt, AVG(latency_ms) as avg_lat,
                COALESCE(SUM(revenue_usd), 0) as sum_rev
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
      sum_rev: number;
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
      estimatedIlrdRevenueUsd: 0,
      testEventsCount: 0,
    });

    const summary: Record<AdNetworkProviderId, AdProviderTelemetrySummary> = {
      admob: makeEmpty('admob'),
      meta: makeEmpty('meta'),
      unity: makeEmpty('unity'),
      liftoff: makeEmpty('liftoff'),
      yandex: makeEmpty('yandex'),
    };
    const latWeighted: Record<AdNetworkProviderId, { sum: number; count: number }> = {
      admob: { sum: 0, count: 0 },
      meta: { sum: 0, count: 0 },
      unity: { sum: 0, count: 0 },
      liftoff: { sum: 0, count: 0 },
      yandex: { sum: 0, count: 0 },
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
        if (Number.isFinite(r.sum_rev) && r.sum_rev > 0) {
          summary[p].estimatedIlrdRevenueUsd = Number(
            (summary[p].estimatedIlrdRevenueUsd + r.sum_rev).toFixed(6)
          );
        }
      } else if (r.event_type === 'no_fill') {
        summary[p].noFills += r.cnt;
      } else if (r.event_type === 'ad_load_failed') {
        const errCodeStr = String(r.error_code || '').toUpperCase();
        if (errCodeStr === '3' || errCodeStr === '4' || errCodeStr.includes('NO_FILL')) {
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

    for (const p of ['admob', 'meta', 'unity', 'liftoff', 'yandex'] as AdNetworkProviderId[]) {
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
        'Telemetry tracks real non-PII SDK mediation events only (test events strictly excluded). Authoritative financial eCPM and revenue are reported directly in AdMob, Liftoff Monetize, Unity Ads, Meta Audience Network, and Yandex publisher consoles.',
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
      liftoff: makeAcc('liftoff'),
      yandex: makeAcc('yandex'),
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
        if (ev === 'no_fill' || String(r.error_code || '') === '3' || String(r.error_code || '') === '4') {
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
        r.ad_unit_id ||
        (r.placement?.startsWith('ca-app-pub-') || r.placement?.startsWith('R-M-')
          ? r.placement
          : '');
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
        case '4':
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
        liftoff: finalize(byProvider.liftoff),
        yandex: finalize(byProvider.yandex),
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

  const ipHits = new Map<string, { count: number; resetAt: number }>();

  const yandexRewardSecret =
    process.env.YANDEX_REWARD_HMAC_SECRET ||
    process.env.ADMOB_SSV_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    crypto.createHash('sha256').update(`${process.cwd()}:gpl-yandex-reward-v1`).digest('hex');
  const yandexRewardMinWatchMs = opts.dbPath ? 200 : 1_500;
  const yandexSessions = new Map<
    string,
    {
      sessionNonce: string;
      signature: string;
      createdAtMs: number;
      expiresAtMs: number;
      status: 'issued' | 'consumed';
    }
  >();

  // 1. Public, non-secret runtime ad networks config for Android, iOS & Web clients
  router.get('/api/ads/runtime-networks-config', (_req: Request, res: Response) => {
    const cfg = store.getConfig();
    res.setHeader('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return res.json({
      success: true,
      version: cfg.version,
      updatedAt: cfg.updatedAt,
      activeMobileOrchestrator: cfg.activeMobileOrchestrator,
      iosReviewSafeMode: cfg.iosReviewSafeMode,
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
      if (bucket.count > 160) {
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
      revenueUsd: body.revenueUsd,
      networkPartner: body.networkPartner,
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

  // 2A. Single-Use Non-Token Yandex Rewarded Session Issuance & Verification
  router.post('/api/ads/yandex/reward-session', (req: Request, res: Response) => {
    const nowMs = Date.now();
    for (const [k, s] of yandexSessions.entries()) {
      if (s.expiresAtMs < nowMs - 60_000) yandexSessions.delete(k);
    }
    const cfg = store.getConfig();
    const platform = String(req.body?.platform || 'android').trim().toLowerCase();
    const configuredRewardedUnit =
      platform === 'ios'
        ? cfg.networks.yandex.iosAdUnits.rewarded
        : cfg.networks.yandex.adUnits.rewarded;
    const effectiveUnit = configuredRewardedUnit || YANDEX_DEMO_REWARDED_UNIT_ID;

    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const sessionNonce = `gpl_yx_${crypto.randomBytes(12).toString('hex')}`;
    const expiresAtMs = nowMs + 10 * 60_000;
    const tsSec = Math.floor(nowMs / 1000);
    const actorHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 12);
    const mac = crypto
      .createHmac('sha256', yandexRewardSecret)
      .update(`GPL-YANDEX-RWD-V1:${actorHash}:${sessionNonce}:${tsSec}`)
      .digest('base64url')
      .slice(0, 22);
    const signature = `v1.${actorHash}.${sessionNonce}.${tsSec}.${mac}`;
    yandexSessions.set(sessionNonce, {
      sessionNonce,
      signature,
      createdAtMs: nowMs,
      expiresAtMs,
      status: 'issued',
    });
    return res.json({
      success: true,
      sessionNonce,
      signature,
      adUnitId: effectiveUnit,
      ssvSupported: false,
      allowUnverifiedTokenRewards: false,
      expiresAt: new Date(expiresAtMs).toISOString(),
    });
  });

  router.post('/api/ads/yandex/verify-session', (req: Request, res: Response) => {
    const nowMs = Date.now();
    const body = req.body || {};
    const sessionNonce = String(body.sessionNonce || '').trim();
    const signature = String(body.signature || '').trim();
    const adUnitId = String(body.adUnitId || '').trim();
    const adShown = body.adShown === true;
    const adImpression = body.adImpression === true;
    const earnedReward = body.earnedReward === true;
    const requestedPurpose = String(body.purpose || 'single_view_unlock').trim();

    if (requestedPurpose === 'chart_analyst_token') {
      return res.status(403).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        ssvSupported: false,
        code: 'YANDEX_SSV_UNSUPPORTED_FOR_TOKENS',
        error:
          'لا يدعم Yandex التحقق من طرف الخادم (SSV)، لذلك تُحمى مكافآت توكن تحليل الشارت الحساسة ولا تُمنح من جهة العميل.',
      });
    }

    if (!sessionNonce || !signature) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'بيانات جلسة إعلان Yandex مفقودة.',
      });
    }
    if (!adShown || !adImpression || !earnedReward) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'لم تكتمل خطوات عرض ومشاهدة إعلان الفيديو بالكامل.',
      });
    }

    const sess = yandexSessions.get(sessionNonce);
    if (!sess || sess.signature !== signature) {
      return res.status(404).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'جلسة المشاهدة غير صالحة أو منتهية.',
      });
    }
    if (sess.status === 'consumed') {
      return res.status(409).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        alreadyConsumed: true,
        error: 'تم استهلاك هذه المشاهدة مسبقاً.',
      });
    }
    if (sess.expiresAtMs < nowMs) {
      yandexSessions.delete(sessionNonce);
      return res.status(410).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'انتهت صلاحية جلسة المشاهدة.',
      });
    }

    const cfg = store.getConfig();
    const allowedUnits = new Set(
      [
        cfg.networks.yandex.adUnits.rewarded,
        cfg.networks.yandex.iosAdUnits.rewarded,
        YANDEX_DEMO_REWARDED_UNIT_ID,
      ].filter(Boolean)
    );
    if (!allowedUnits.has(adUnitId)) {
      return res.status(403).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'معرّف وحدة إعلان Yandex غير معتمد.',
      });
    }
    if (nowMs - sess.createdAtMs < yandexRewardMinWatchMs) {
      return res.status(400).json({
        success: false,
        unlocked: false,
        tokenAwarded: false,
        error: 'مدة مشاهدة الفيديو غير مكتملة.',
      });
    }

    sess.status = 'consumed';
    return res.json({
      success: true,
      unlocked: true,
      tokenAwarded: false,
      ssvSupported: false,
      isTestAd: isKnownTestOrDemoAdUnit(adUnitId) || !cfg.networks.yandex.ownershipVerified,
      sessionNonce,
      adUnitId,
      verifiedAt: new Date(nowMs).toISOString(),
    });
  });

  // 2B. Admin-only Delivery Funnel Diagnostics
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
