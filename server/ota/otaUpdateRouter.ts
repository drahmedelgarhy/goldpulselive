import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { Request, Response, NextFunction } from 'express';
import {
  createSignedWebBundleFromDir,
  ensureOrLoadOtaSigningKeys,
} from './otaCryptoAndZip';
import {
  DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE,
  effectiveRangesOverlap,
  effectiveServingRange,
  isOtaVersionOlderThanNative,
  isServableToNative,
  normalizeBaseline,
  pickPreferredRelease,
} from './otaCompatibility';

export type OtaReleaseStatus = 'active' | 'standby' | 'disabled';

export interface OtaReleaseRecord {
  id: string;
  version: string;
  channel: string;
  status: OtaReleaseStatus;
  fileName: string;
  sizeBytes: number;
  fileCount: number;
  sha256: string;
  signature: string;
  keyId: string;
  minAndroidVersionCode: number;
  maxAndroidVersionCode: number;
  requiredNativePlugins: string[];
  mandatory: boolean;
  gatekeeper?: boolean;
  releaseNotesAr: string;
  releaseNotesEn: string;
  publishedAt: string;
  publishedBy: string;
  disabledAt?: string;
  disabledReason?: string;
}

export interface OtaConfig {
  emergencyDisableOta: boolean;
  minSupportedAndroidVersionCode: number;
  recommendedAndroidVersionCode: number;
  latestAndroidVersionCode?: number;
  latestAndroidVersionName?: string;
  pendingMandatoryVersionCode?: number;
  mandatoryUpdateMessageAr?: string;
  mandatoryUpdateMessageEn?: string;
  nativeBundleBaselineVersionCode: number;
  playStoreUrl: string;
  autoApplyOnIdle: boolean;
  updatedAt: string;
}

interface OtaTelemetryEntry {
  deviceHash: string;
  platform: string;
  nativeVersionCode: number;
  bundleVersion: string;
  lastEvent:
    | 'downloaded'
    | 'applied'
    | 'healthy'
    | 'download_failed'
    | 'verification_failed'
    | 'rolled_back'
    | 'incompatible_skipped';
  reason?: string;
  updatedAt: string;
  appliedVersions: Record<string, string>;
  healthyVersions: Record<string, string>;
  failedVersions: Record<string, string>;
  rolledBackFromVersions: Record<string, string>;
}

interface OtaStoreData {
  config: OtaConfig;
  releases: OtaReleaseRecord[];
}

export interface OtaRouterDeps {
  requireAdmin: (req: Request, res: Response, next: NextFunction) => void;
  dataDir?: string;
  distDir?: string;
  onAuditLog?: (req: Request, action: string, targetId: string, details?: Record<string, any>) => void;
}

const DEFAULT_CONFIG: OtaConfig = {
  emergencyDisableOta: false,
  minSupportedAndroidVersionCode: 1,
  recommendedAndroidVersionCode: 17,
  latestAndroidVersionCode: 17,
  latestAndroidVersionName: '1.8.5',
  pendingMandatoryVersionCode: 0,
  mandatoryUpdateMessageAr:
    'أصدرنا تحديثاً أساسياً إلزامياً لتطبيق نبض الذهب مباشر لتحسين الأمان والأداء واستقرار الأسعار اللحظية. يرجى التحديث الآن من Google Play للمتابعة (بيانات حسابك واشتراكاتك محفوظة بالكامل).',
  mandatoryUpdateMessageEn:
    'A mandatory core update for GoldPulse Live is available with critical performance and stability improvements. Please update now on Google Play to continue (your account and subscriptions remain intact).',
  nativeBundleBaselineVersionCode: DEFAULT_NATIVE_BUNDLE_BASELINE_VERSION_CODE,
  playStoreUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
  autoApplyOnIdle: true,
  updatedAt: new Date().toISOString(),
};

const SAFE_VERSION_REGEX = /^[a-zA-Z0-9._-]{1,48}$/;
const SAFE_BUNDLE_FILE_REGEX = /^[a-zA-Z0-9._-]+\.zip$/;

function atomicWriteJson(filePath: string, data: any): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp_${process.pid}_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function readJsonOr<T>(filePath: string, fallback: T): T {
  try {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
    }
  } catch {
    // ignore corrupt/empty json and return fallback
  }
  return fallback;
}

function parseVersionCode(raw: any): number {
  const n = Number.parseInt(String(raw ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : 1;
}

export function createOtaUpdateRouter(deps: OtaRouterDeps) {
  const router = express.Router();
  const baseDataDir =
    deps.dataDir ||
    process.env.OTA_DATA_DIR?.trim() ||
    path.join(process.cwd(), 'src', 'data');
  const distDir = deps.distDir || path.join(process.cwd(), 'dist');
  const storePath = path.join(baseDataDir, 'ota_releases_store.json');
  const telemetryPath = path.join(baseDataDir, 'ota_device_telemetry.json');
  const bundlesDir = path.join(baseDataDir, 'ota_bundles');
  const signingKeys = ensureOrLoadOtaSigningKeys(deps.dataDir ? baseDataDir : undefined);

  fs.mkdirSync(bundlesDir, { recursive: true });

  const loadStore = (): OtaStoreData => {
    const raw = readJsonOr<Partial<OtaStoreData>>(storePath, {});
    const mergedConfig: OtaConfig = { ...DEFAULT_CONFIG, ...(raw.config || {}) };
    mergedConfig.nativeBundleBaselineVersionCode = normalizeBaseline(
      mergedConfig.nativeBundleBaselineVersionCode
    );
    return {
      config: mergedConfig,
      releases: Array.isArray(raw.releases) ? raw.releases : [],
    };
  };

  let store: OtaStoreData = loadStore();
  let lastStoreStatKey = (() => {
    try {
      if (fs.existsSync(storePath)) {
        const st = fs.statSync(storePath);
        return `${st.mtimeMs}:${st.size}`;
      }
    } catch {}
    return '';
  })();

  const syncStoreFromDiskIfChanged = () => {
    try {
      if (!fs.existsSync(storePath)) return;
      const st = fs.statSync(storePath);
      const nextKey = `${st.mtimeMs}:${st.size}`;
      if (nextKey !== lastStoreStatKey) {
        store = loadStore();
        lastStoreStatKey = nextKey;
      }
    } catch {
      // Keep last known good in-memory store on transient fs read error
    }
  };

  let telemetry: Record<string, OtaTelemetryEntry> = readJsonOr<Record<string, OtaTelemetryEntry>>(
    telemetryPath,
    {}
  );

  const saveStore = () => {
    atomicWriteJson(storePath, store);
    try {
      const st = fs.statSync(storePath);
      lastStoreStatKey = `${st.mtimeMs}:${st.size}`;
    } catch {}
  };
  const saveTelemetry = () => atomicWriteJson(telemetryPath, telemetry);
  const baseline = () => normalizeBaseline(store.config.nativeBundleBaselineVersionCode);

  const serializeRelease = (r: OtaReleaseRecord) => ({
    id: r.id,
    version: r.version,
    channel: r.channel,
    status: r.status,
    fileName: r.fileName,
    downloadUrl: `/api/ota/bundles/${r.fileName}`,
    sizeBytes: r.sizeBytes,
    fileCount: r.fileCount,
    sha256: r.sha256,
    signature: r.signature,
    keyId: r.keyId,
    minAndroidVersionCode: r.minAndroidVersionCode,
    maxAndroidVersionCode: r.maxAndroidVersionCode,
    requiredNativePlugins: r.requiredNativePlugins,
    mandatory: r.mandatory,
    releaseNotesAr: r.releaseNotesAr,
    releaseNotesEn: r.releaseNotesEn,
    publishedAt: r.publishedAt,
  });

  const computeReleaseTelemetryStats = (version: string) => {
    let installedDevicesCount = 0;
    let healthyDevicesCount = 0;
    let failedDevicesCount = 0;
    let rolledBackDevicesCount = 0;
    for (const dev of Object.values(telemetry)) {
      const installed = Boolean(dev.appliedVersions?.[version] || dev.healthyVersions?.[version]);
      if (installed) installedDevicesCount++;
      if (dev.healthyVersions?.[version]) healthyDevicesCount++;
      if (dev.failedVersions?.[version]) failedDevicesCount++;
      if (dev.rolledBackFromVersions?.[version]) rolledBackDevicesCount++;
    }
    return {
      installedDevicesCount,
      healthyDevicesCount,
      failedDevicesCount,
      rolledBackDevicesCount,
    };
  };

  const publishFromDirectory = async (params: {
    sourceDir?: string;
    version: string;
    channel?: string;
    minAndroidVersionCode?: number;
    maxAndroidVersionCode?: number;
    requiredNativePlugins?: string[];
    mandatory?: boolean;
    gatekeeper?: boolean;
    releaseNotesAr?: string;
    releaseNotesEn?: string;
    activateNow?: boolean;
    publishedBy?: string;
  }) => {
    const cleanVersion = String(params.version || '').trim();
    if (!SAFE_VERSION_REGEX.test(cleanVersion) || cleanVersion.toLowerCase() === 'builtin') {
      throw new Error('Invalid OTA version string (use 1-48 chars: a-zA-Z0-9._-)');
    }
    if (store.releases.some((r) => r.version === cleanVersion && r.status !== 'disabled')) {
      throw new Error(`OTA version ${cleanVersion} already exists`);
    }

    const srcDir = params.sourceDir ? path.resolve(params.sourceDir) : distDir;
    const minVc = Math.max(1, Math.floor(Number(params.minAndroidVersionCode ?? 1)));
    const maxVc = Math.max(0, Math.floor(Number(params.maxAndroidVersionCode ?? 0)));
    if (maxVc > 0 && maxVc < minVc) {
      throw new Error('maxAndroidVersionCode cannot be less than minAndroidVersionCode');
    }

    const channel = String(params.channel || 'production').trim().toLowerCase() || 'production';
    const fileName = `goldprice-web-${cleanVersion}-${Date.now()}.zip`;
    const outZipPath = path.join(bundlesDir, fileName);

    const artifact = await createSignedWebBundleFromDir({
      sourceDir: srcDir,
      outZipPath,
      version: cleanVersion,
      minAndroidVersionCode: minVc,
      maxAndroidVersionCode: maxVc,
      keys: signingKeys,
    });

    const activateNow = params.activateNow !== false;
    const activeBaseline = baseline();
    if (activateNow) {
      for (const existing of store.releases) {
        if (
          existing.channel === channel &&
          existing.status === 'active' &&
          effectiveRangesOverlap(
            existing,
            { minAndroidVersionCode: minVc, maxAndroidVersionCode: maxVc },
            activeBaseline
          )
        ) {
          existing.status = 'standby';
        }
      }
    }

    const record: OtaReleaseRecord = {
      id: `ota_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      version: cleanVersion,
      channel,
      status: activateNow ? 'active' : 'standby',
      fileName,
      sizeBytes: artifact.sizeBytes,
      fileCount: artifact.fileCount,
      sha256: artifact.sha256,
      signature: artifact.signature,
      keyId: artifact.keyId,
      minAndroidVersionCode: minVc,
      maxAndroidVersionCode: maxVc,
      requiredNativePlugins: Array.isArray(params.requiredNativePlugins)
        ? params.requiredNativePlugins.map(String)
        : [],
      mandatory: Boolean(params.mandatory),
      ...(params.gatekeeper ? { gatekeeper: true } : {}),
      releaseNotesAr: String(params.releaseNotesAr || 'تحديث تلقائي لتحسينات واجهة وأداء GoldPulse Live.').slice(0, 400),
      releaseNotesEn: String(params.releaseNotesEn || 'Live UI & performance update for GoldPulse Live.').slice(0, 400),
      publishedAt: new Date().toISOString(),
      publishedBy: String(params.publishedBy || 'Admin'),
    };

    store.releases.unshift(record);
    saveStore();
    return record;
  };

  // =========================================================================
  // 0. PUBLIC ENDPOINT: CENTRAL ANDROID VERSION POLICY & MANDATORY GATE
  // =========================================================================
  router.get('/api/version-policy', (req: Request, res: Response) => {
    syncStoreFromDiskIfChanged();
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

    const platform = String(req.query.platform || 'android').trim().toLowerCase();
    const rawVc = req.query.versionCode ?? req.headers['x-gp-android-vc'];
    const hasVc = rawVc !== undefined && rawVc !== null && String(rawVc).trim() !== '';
    const versionCode = hasVc ? parseVersionCode(rawVc) : 0;
    const appVersion = String(req.query.appVersion || req.headers['x-gp-android-ver'] || '').trim();

    const minSupportedVc = Math.max(1, Number(store.config.minSupportedAndroidVersionCode || 1));
    const recommendedVc = Math.max(
      minSupportedVc,
      Number(store.config.recommendedAndroidVersionCode || minSupportedVc)
    );
    const latestVc = Math.max(
      recommendedVc,
      Number(store.config.latestAndroidVersionCode || recommendedVc)
    );
    const latestVersionName = String(store.config.latestAndroidVersionName || '1.8.5').trim();
    const playStoreUrl =
      store.config.playStoreUrl || 'https://play.google.com/store/apps/details?id=com.goldpulselive.app';
    const messageAr =
      store.config.mandatoryUpdateMessageAr || DEFAULT_CONFIG.mandatoryUpdateMessageAr!;
    const messageEn =
      store.config.mandatoryUpdateMessageEn || DEFAULT_CONFIG.mandatoryUpdateMessageEn!;

    const updateRequired = platform === 'android' && hasVc && versionCode < minSupportedVc;
    const updateRecommended = platform === 'android' && hasVc && versionCode < recommendedVc;

    return res.json({
      success: true,
      platform,
      requestedVersionCode: hasVc ? versionCode : null,
      requestedAppVersion: appVersion || null,
      minSupportedAndroidVersionCode: minSupportedVc,
      recommendedAndroidVersionCode: recommendedVc,
      latestAndroidVersionCode: latestVc,
      latestAndroidVersionName: latestVersionName,
      pendingMandatoryVersionCode: Number(store.config.pendingMandatoryVersionCode || 0),
      updateRequired,
      mandatory: updateRequired,
      updateRecommended,
      playStoreUrl,
      playStoreMarketUrl: 'market://details?id=com.goldpulselive.app',
      messageAr,
      messageEn,
      serverTime: new Date().toISOString(),
    });
  });

  // =========================================================================
  // 1. PUBLIC ENDPOINT: CHECK FOR OTA UPDATE OR ROLLBACK / KILL SWITCH
  // =========================================================================
  router.get('/api/ota/check', (req: Request, res: Response) => {
    syncStoreFromDiskIfChanged();
    const versionCode = parseVersionCode(req.query.versionCode);
    const appVersion = String(req.query.appVersion || '').trim();
    const channel = String(req.query.channel || 'production').trim().toLowerCase() || 'production';
    const currentBundle = String(req.query.currentBundle || 'builtin').trim() || 'builtin';
    const platform = String(req.query.platform || 'android').trim().toLowerCase();

    res.setHeader('Cache-Control', 'no-store');

    const activeBaseline = baseline();
    const compatibleActive = !store.config.emergencyDisableOta
      ? pickPreferredRelease(
          store.releases.filter(
            (r) =>
              r.channel === channel &&
              r.status === 'active' &&
              isServableToNative(r, versionCode, activeBaseline) &&
              !isOtaVersionOlderThanNative(r.version, appVersion)
          )
        )
      : undefined;

    if (platform === 'android' && versionCode < Number(store.config.minSupportedAndroidVersionCode || 1)) {
      // Gatekeeper OTA Upgrade First: if an older APK (e.g. v15) has NOT yet applied the latest
      // mandatory gatekeeper OTA bundle for its versionCode, serve that OTA bundle immediately so
      // legacy dismissible banners are upgraded to the non-dismissible full-screen lock screen!
      if (
        compatibleActive &&
        compatibleActive.gatekeeper === true &&
        compatibleActive.version !== currentBundle
      ) {
        return res.json({
          success: true,
          action: 'update',
          forceImmediate: true,
          mandatory: true,
          autoApplyOnIdle: true,
          currentBundle,
          release: serializeRelease(compatibleActive),
          minSupportedAndroidVersionCode: store.config.minSupportedAndroidVersionCode,
          recommendedAndroidVersionCode: store.config.recommendedAndroidVersionCode,
          nativeUpdateRequired: true,
          playStoreUrl: store.config.playStoreUrl,
        });
      }
      return res.json({
        success: true,
        action: 'native_update_required',
        nativeUpdateRequired: true,
        mandatory: true,
        forceImmediate: true,
        playStoreUrl: store.config.playStoreUrl,
        minSupportedAndroidVersionCode: store.config.minSupportedAndroidVersionCode,
        recommendedAndroidVersionCode: store.config.recommendedAndroidVersionCode,
        latestAndroidVersionCode: store.config.latestAndroidVersionCode || store.config.recommendedAndroidVersionCode,
        latestAndroidVersionName: store.config.latestAndroidVersionName || '1.8.5',
        messageAr: store.config.mandatoryUpdateMessageAr || DEFAULT_CONFIG.mandatoryUpdateMessageAr,
        messageEn: store.config.mandatoryUpdateMessageEn || DEFAULT_CONFIG.mandatoryUpdateMessageEn,
        currentBundle,
      });
    }

    if (store.config.emergencyDisableOta) {
      return res.json({
        success: true,
        action: currentBundle !== 'builtin' ? 'reset_to_builtin' : 'none',
        forceImmediate: currentBundle !== 'builtin',
        reason: 'emergency_kill_switch',
        currentBundle,
      });
    }

    const runningRelease =
      currentBundle !== 'builtin'
        ? store.releases.find((r) => r.version === currentBundle)
        : undefined;

    const runningOlderThanNative =
      currentBundle !== 'builtin' && isOtaVersionOlderThanNative(currentBundle, appVersion);

    const runningIncompatible =
      runningOlderThanNative ||
      (runningRelease !== undefined && !isServableToNative(runningRelease, versionCode, activeBaseline));

    if (
      currentBundle !== 'builtin' &&
      (!runningRelease || runningRelease.status === 'disabled' || runningIncompatible)
    ) {
      const reason = runningOlderThanNative
        ? 'stale_ota_older_than_native'
        : runningRelease?.disabledReason ||
          (runningIncompatible ? 'incompatible_with_native' : 'release_disabled');
      if (compatibleActive && compatibleActive.version !== currentBundle) {
        return res.json({
          success: true,
          action: 'rollback',
          forceImmediate: true,
          autoApplyOnIdle: store.config.autoApplyOnIdle,
          reason,
          currentBundle,
          release: serializeRelease(compatibleActive),
        });
      }
      return res.json({
        success: true,
        action: 'reset_to_builtin',
        forceImmediate: true,
        reason,
        currentBundle,
      });
    }

    if (compatibleActive && compatibleActive.version !== currentBundle) {
      return res.json({
        success: true,
        action: 'update',
        forceImmediate: Boolean(compatibleActive.mandatory),
        autoApplyOnIdle: store.config.autoApplyOnIdle,
        currentBundle,
        release: serializeRelease(compatibleActive),
        recommendedAndroidVersionCode: store.config.recommendedAndroidVersionCode,
        nativeUpdateRecommended: versionCode < Number(store.config.recommendedAndroidVersionCode || 2),
        playStoreUrl: store.config.playStoreUrl,
      });
    }

    return res.json({
      success: true,
      action: 'none',
      currentBundle,
      autoApplyOnIdle: store.config.autoApplyOnIdle,
      nativeUpdateRecommended:
        platform === 'android' && versionCode < Number(store.config.recommendedAndroidVersionCode || 2),
      playStoreUrl: store.config.playStoreUrl,
    });
  });

  // =========================================================================
  // 2. PUBLIC ENDPOINT: DOWNLOAD SIGNED BUNDLE ZIP (WITH HTTP RANGE SUPPORT)
  // =========================================================================
  router.get('/api/ota/bundles/:fileName', (req: Request, res: Response) => {
    syncStoreFromDiskIfChanged();
    const fileName = String(req.params.fileName || '').trim();
    if (!SAFE_BUNDLE_FILE_REGEX.test(fileName)) {
      return res.status(400).json({ success: false, error: 'invalid_bundle_filename' });
    }

    const release = store.releases.find((r) => r.fileName === fileName);
    if (!release) {
      return res.status(404).json({ success: false, error: 'bundle_not_found' });
    }
    if (release.status === 'disabled') {
      return res.status(410).json({ success: false, error: 'bundle_disabled' });
    }

    const fullPath = path.resolve(bundlesDir, fileName);
    if (!fullPath.startsWith(path.resolve(bundlesDir) + path.sep) || !fs.existsSync(fullPath)) {
      return res.status(404).json({ success: false, error: 'bundle_file_missing' });
    }

    const stat = fs.statSync(fullPath);
    const total = stat.size;

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('X-Bundle-SHA256', release.sha256);
    res.setHeader('X-Bundle-Version', release.version);

    const rangeHeader = String(req.headers.range || '').trim();
    if (rangeHeader) {
      const m = rangeHeader.match(/^bytes=(\d*)-(\d*)$/);
      if (!m) {
        return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      }
      const start = m[1] ? Number.parseInt(m[1], 10) : 0;
      const end = m[2] ? Math.min(total - 1, Number.parseInt(m[2], 10)) : total - 1;
      if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= total) {
        return res.status(416).setHeader('Content-Range', `bytes */${total}`).end();
      }
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
      res.setHeader('Content-Length', String(end - start + 1));
      fs.createReadStream(fullPath, { start, end }).pipe(res);
      return;
    }

    res.setHeader('Content-Length', String(total));
    fs.createReadStream(fullPath).pipe(res);
  });

  // =========================================================================
  // 3. PUBLIC ENDPOINT: DEVICE INSTALL & HEALTH TELEMETRY
  // =========================================================================
  router.post('/api/ota/report', (req: Request, res: Response) => {
    const body = req.body || {};
    const rawDeviceId = String(body.deviceId || 'anon').trim() || 'anon';
    const deviceHash = crypto.createHash('sha256').update(rawDeviceId).digest('hex').slice(0, 24);
    const bundleVersion = String(body.bundleVersion || 'builtin').trim().slice(0, 48);
    const event = String(body.event || 'healthy').trim() as OtaTelemetryEntry['lastEvent'];
    const nativeVersionCode = parseVersionCode(body.nativeVersionCode);
    const platform = String(body.platform || 'android').trim().slice(0, 24);
    const reason = body.reason ? String(body.reason).slice(0, 180) : undefined;
    const now = new Date().toISOString();

    const validEvents = new Set([
      'downloaded',
      'applied',
      'healthy',
      'download_failed',
      'verification_failed',
      'rolled_back',
      'incompatible_skipped',
    ]);
    if (!validEvents.has(event)) {
      return res.status(400).json({ success: false, error: 'invalid_telemetry_event' });
    }

    const entry: OtaTelemetryEntry = telemetry[deviceHash] || {
      deviceHash,
      platform,
      nativeVersionCode,
      bundleVersion,
      lastEvent: event,
      updatedAt: now,
      appliedVersions: {},
      healthyVersions: {},
      failedVersions: {},
      rolledBackFromVersions: {},
    };

    entry.platform = platform;
    entry.nativeVersionCode = nativeVersionCode;
    entry.bundleVersion = bundleVersion;
    entry.lastEvent = event;
    if (reason) entry.reason = reason;
    entry.updatedAt = now;

    if (event === 'applied' && bundleVersion !== 'builtin') {
      entry.appliedVersions[bundleVersion] = now;
    } else if (event === 'healthy' && bundleVersion !== 'builtin') {
      entry.appliedVersions[bundleVersion] = entry.appliedVersions[bundleVersion] || now;
      entry.healthyVersions[bundleVersion] = now;
    } else if (event === 'download_failed' || event === 'verification_failed') {
      entry.failedVersions[bundleVersion] = now;
    } else if (event === 'rolled_back') {
      entry.rolledBackFromVersions[bundleVersion] = now;
    }

    telemetry[deviceHash] = entry;

    // Keep telemetry map bounded to most recent 25,000 devices
    const keys = Object.keys(telemetry);
    if (keys.length > 25000) {
      keys
        .sort((a, b) => (telemetry[a].updatedAt < telemetry[b].updatedAt ? -1 : 1))
        .slice(0, keys.length - 25000)
        .forEach((k) => {
          delete telemetry[k];
        });
    }

    saveTelemetry();
    return res.json({ success: true });
  });

  // =========================================================================
  // 4. ADMIN ENDPOINTS: OVERVIEW, PUBLISH, ACTIVATE, DISABLE, ROLLBACK, CONFIG
  // =========================================================================
  router.get('/api/ota/admin/overview', deps.requireAdmin, (_req: Request, res: Response) => {
    syncStoreFromDiskIfChanged();
    const activeBaseline = baseline();
    const releasesWithStats = store.releases.map((r) => {
      const eff = effectiveServingRange(r, activeBaseline);
      return {
        ...r,
        effectiveMinAndroidVersionCode: eff ? eff.min : r.minAndroidVersionCode,
        effectiveMaxAndroidVersionCode: eff ? eff.max : r.maxAndroidVersionCode,
        ...computeReleaseTelemetryStats(r.version),
      };
    });

    const activeReleases = releasesWithStats.filter((r) => r.status === 'active');
    const standbyReleases = releasesWithStats.filter((r) => r.status === 'standby');
    const activeRelease = pickPreferredRelease(activeReleases) || null;
    const standbyRelease = pickPreferredRelease(standbyReleases) || null;

    const totalTrackedDevices = Object.keys(telemetry).length;
    const healthyActiveDevices = activeRelease
      ? Object.values(telemetry).filter(
          (t) => t.bundleVersion === activeRelease.version && (t.lastEvent === 'healthy' || t.lastEvent === 'applied')
        ).length
      : 0;

    const recentDeviceReports = Object.values(telemetry)
      .sort((a, b) => (a.updatedAt > b.updatedAt ? -1 : 1))
      .slice(0, 25);

    return res.json({
      success: true,
      config: store.config,
      signingInfo: {
        algorithm: signingKeys.algorithm,
        curve: signingKeys.curve,
        keyId: signingKeys.keyId,
        source: signingKeys.source,
        publicKeySpkiB64: signingKeys.publicKeySpkiB64,
      },
      summary: {
        activeVersion: activeRelease?.version || 'builtin',
        activeVersions: activeReleases.map((r) => r.version),
        standbyVersion: standbyRelease?.version || 'builtin',
        nativeBundleBaselineVersionCode: activeBaseline,
        totalReleases: store.releases.length,
        activeReleasesCount: activeReleases.length,
        totalTrackedDevices,
        healthyActiveDevices,
      },
      releases: releasesWithStats,
      recentDeviceReports,
    });
  });

  router.post('/api/ota/admin/publish-dist', deps.requireAdmin, async (req: Request, res: Response) => {
    try {
      const b = req.body || {};
      const actor = String((req as any).user?.email || 'Admin');
      const suggestedVersion = `1.1.0-ota.${new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 12)}`;
      const record = await publishFromDirectory({
        version: b.version ? String(b.version) : suggestedVersion,
        channel: b.channel,
        minAndroidVersionCode: b.minAndroidVersionCode,
        maxAndroidVersionCode: b.maxAndroidVersionCode,
        requiredNativePlugins: b.requiredNativePlugins,
        mandatory: Boolean(b.mandatory),
        releaseNotesAr: b.releaseNotesAr,
        releaseNotesEn: b.releaseNotesEn,
        activateNow: b.activateNow !== false,
        publishedBy: actor,
      });

      deps.onAuditLog?.(req, 'OTA_RELEASE_PUBLISHED', record.version, {
        releaseId: record.id,
        sha256: record.sha256,
        sizeBytes: record.sizeBytes,
        minAndroidVersionCode: record.minAndroidVersionCode,
      });

      return res.json({
        success: true,
        release: {
          ...record,
          ...computeReleaseTelemetryStats(record.version),
        },
      });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'publish_ota_failed' });
    }
  });

  router.post('/api/ota/admin/releases/:id/activate', deps.requireAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const target = store.releases.find((r) => r.id === id);
    if (!target) {
      return res.status(404).json({ success: false, error: 'release_not_found' });
    }
    if (!fs.existsSync(path.join(bundlesDir, target.fileName))) {
      return res.status(409).json({ success: false, error: 'bundle_zip_missing_on_disk' });
    }

    const activeBaseline = baseline();
    for (const existing of store.releases) {
      if (
        existing.id !== target.id &&
        existing.channel === target.channel &&
        existing.status === 'active' &&
        effectiveRangesOverlap(existing, target, activeBaseline)
      ) {
        existing.status = 'standby';
      }
    }

    target.status = 'active';
    delete target.disabledAt;
    delete target.disabledReason;
    saveStore();

    deps.onAuditLog?.(req, 'OTA_RELEASE_ACTIVATED', target.version, { releaseId: target.id });
    return res.json({ success: true, release: target });
  });

  router.post('/api/ota/admin/releases/:id/disable', deps.requireAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const target = store.releases.find((r) => r.id === id);
    if (!target) {
      return res.status(404).json({ success: false, error: 'release_not_found' });
    }

    const wasActive = target.status === 'active';
    target.status = 'disabled';
    target.disabledAt = new Date().toISOString();
    target.disabledReason = String(req.body?.reason || 'disabled_by_admin').slice(0, 120);

    const activeBaseline = baseline();
    let fallbackActivated: OtaReleaseRecord | null = null;
    if (wasActive && req.body?.autoPromoteStandby !== false) {
      const candidate = pickPreferredRelease(
        store.releases.filter(
          (r) =>
            r.id !== target.id &&
            r.channel === target.channel &&
            r.status === 'standby' &&
            effectiveRangesOverlap(r, target, activeBaseline)
        )
      );
      if (candidate) {
        candidate.status = 'active';
        fallbackActivated = candidate;
      }
    }

    saveStore();
    deps.onAuditLog?.(req, 'OTA_RELEASE_DISABLED', target.version, {
      releaseId: target.id,
      reason: target.disabledReason,
      fallbackActivated: fallbackActivated?.version || 'builtin',
    });

    return res.json({
      success: true,
      disabledRelease: target,
      fallbackActivated,
    });
  });

  router.post('/api/ota/admin/rollback', deps.requireAdmin, (req: Request, res: Response) => {
    const channel = String(req.body?.channel || 'production').trim().toLowerCase() || 'production';
    const activeBaseline = baseline();
    const hasScopedVc = req.body?.versionCode !== undefined && req.body?.versionCode !== null;
    const scopedVc = hasScopedVc ? parseVersionCode(req.body.versionCode) : undefined;

    const currentActive = pickPreferredRelease(
      store.releases.filter(
        (r) =>
          r.channel === channel &&
          r.status === 'active' &&
          (scopedVc === undefined || isServableToNative(r, scopedVc, activeBaseline))
      )
    );
    if (currentActive) {
      currentActive.status = 'disabled';
      currentActive.disabledAt = new Date().toISOString();
      currentActive.disabledReason = String(req.body?.reason || 'admin_rollback').slice(0, 120);
    }

    const resetToBuiltin = req.body?.target === 'builtin';
    let restored: OtaReleaseRecord | null = null;
    if (!resetToBuiltin) {
      restored =
        pickPreferredRelease(
          store.releases.filter(
            (r) =>
              r.channel === channel &&
              r.status === 'standby' &&
              (scopedVc !== undefined
                ? isServableToNative(r, scopedVc, activeBaseline)
                : currentActive
                  ? effectiveRangesOverlap(r, currentActive, activeBaseline)
                  : true)
          )
        ) || null;
      if (restored) {
        restored.status = 'active';
      }
    }

    saveStore();
    deps.onAuditLog?.(req, 'OTA_ROLLBACK_EXECUTED', currentActive?.version || 'none', {
      restoredVersion: restored?.version || 'builtin',
      scopedVersionCode: scopedVc ?? null,
    });

    return res.json({
      success: true,
      disabledVersion: currentActive?.version || null,
      restoredVersion: restored?.version || 'builtin',
      restoredRelease: restored,
    });
  });

  router.put('/api/ota/admin/config', deps.requireAdmin, (req: Request, res: Response) => {
    const b = req.body || {};
    if (typeof b.emergencyDisableOta === 'boolean') {
      store.config.emergencyDisableOta = b.emergencyDisableOta;
    }
    if (b.minSupportedAndroidVersionCode !== undefined) {
      store.config.minSupportedAndroidVersionCode = parseVersionCode(b.minSupportedAndroidVersionCode);
    }
    if (b.recommendedAndroidVersionCode !== undefined) {
      store.config.recommendedAndroidVersionCode = parseVersionCode(b.recommendedAndroidVersionCode);
    }
    if (b.latestAndroidVersionCode !== undefined) {
      store.config.latestAndroidVersionCode = parseVersionCode(b.latestAndroidVersionCode);
    }
    if (typeof b.latestAndroidVersionName === 'string' && b.latestAndroidVersionName.trim()) {
      store.config.latestAndroidVersionName = b.latestAndroidVersionName.trim().slice(0, 32);
    }
    if (b.pendingMandatoryVersionCode !== undefined) {
      const p = Number.parseInt(String(b.pendingMandatoryVersionCode), 10);
      store.config.pendingMandatoryVersionCode = Number.isFinite(p) && p >= 0 ? p : 0;
    }
    if (typeof b.mandatoryUpdateMessageAr === 'string') {
      store.config.mandatoryUpdateMessageAr = b.mandatoryUpdateMessageAr.trim().slice(0, 500);
    }
    if (typeof b.mandatoryUpdateMessageEn === 'string') {
      store.config.mandatoryUpdateMessageEn = b.mandatoryUpdateMessageEn.trim().slice(0, 500);
    }
    if (b.nativeBundleBaselineVersionCode !== undefined) {
      store.config.nativeBundleBaselineVersionCode = normalizeBaseline(
        b.nativeBundleBaselineVersionCode
      );
    }
    if (typeof b.autoApplyOnIdle === 'boolean') {
      store.config.autoApplyOnIdle = b.autoApplyOnIdle;
    }
    if (typeof b.playStoreUrl === 'string' && b.playStoreUrl.startsWith('https://')) {
      store.config.playStoreUrl = b.playStoreUrl.trim().slice(0, 300);
    }
    store.config.updatedAt = new Date().toISOString();
    saveStore();

    deps.onAuditLog?.(req, 'OTA_CONFIG_UPDATED', 'global_ota_config', {
      emergencyDisableOta: store.config.emergencyDisableOta,
      minSupportedAndroidVersionCode: store.config.minSupportedAndroidVersionCode,
      nativeBundleBaselineVersionCode: store.config.nativeBundleBaselineVersionCode,
    });

    return res.json({ success: true, config: store.config });
  });

  router.delete('/api/ota/admin/releases/:id', deps.requireAdmin, (req: Request, res: Response) => {
    const id = String(req.params.id || '').trim();
    const idx = store.releases.findIndex((r) => r.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'release_not_found' });
    }
    const target = store.releases[idx];
    if (target.status === 'active') {
      return res.status(409).json({
        success: false,
        error: 'cannot_delete_active_release_disable_or_rollback_first',
      });
    }

    const zipPath = path.join(bundlesDir, target.fileName);
    if (fs.existsSync(zipPath)) {
      try {
        fs.unlinkSync(zipPath);
      } catch {
        // ignore
      }
    }
    store.releases.splice(idx, 1);
    saveStore();
    deps.onAuditLog?.(req, 'OTA_RELEASE_DELETED', target.version, { releaseId: target.id });
    return res.json({ success: true });
  });

  const enforceMinAndroidVersionMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const rawVc = req.headers['x-gp-android-vc'];
    if (rawVc === undefined || rawVc === null || String(rawVc).trim() === '') {
      return next();
    }
    const vc = Number.parseInt(String(rawVc).trim(), 10);
    if (!Number.isFinite(vc) || vc <= 0) {
      return next();
    }
    syncStoreFromDiskIfChanged();
    const minVc = Math.max(1, Number(store.config.minSupportedAndroidVersionCode || 1));
    if (vc >= minVc) {
      return next();
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(426).json({
      success: false,
      code: 'APP_UPDATE_REQUIRED',
      error:
        store.config.mandatoryUpdateMessageAr ||
        DEFAULT_CONFIG.mandatoryUpdateMessageAr,
      errorEn:
        store.config.mandatoryUpdateMessageEn ||
        DEFAULT_CONFIG.mandatoryUpdateMessageEn,
      currentAndroidVersionCode: vc,
      minSupportedAndroidVersionCode: minVc,
      latestAndroidVersionCode: store.config.latestAndroidVersionCode || minVc,
      latestAndroidVersionName: store.config.latestAndroidVersionName || '1.8.5',
      playStoreUrl:
        store.config.playStoreUrl || 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
    });
  };

  return {
    router,
    publishFromDirectory,
    enforceMinAndroidVersionMiddleware,
    getConfig: () => {
      syncStoreFromDiskIfChanged();
      return { ...store.config };
    },
    getSigningKeys: () => signingKeys,
  };
}
