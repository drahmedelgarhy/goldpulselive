import { Router, Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export const ADMOB_APP_ID = 'ca-app-pub-6585513721433011~7012547085';
export const ADMOB_PRODUCTION_REWARDED_UNIT_ID = 'ca-app-pub-6585513721433011/9820110619';
export const ADMOB_PRODUCTION_REWARDED_NUMERIC_ID = '9820110619';
export const GOOGLE_TEST_REWARDED_UNIT_ID = 'ca-app-pub-3940256099942544/5224354917';
export const GOOGLE_TEST_REWARDED_NUMERIC_ID = '5224354917';
export const GOOGLE_SSV_VERIFIER_KEYS_URL = 'https://www.gstatic.com/admob/reward/verifier-keys.json';

export function isAllowedRewardedAdUnit(adUnitRaw: string | undefined | null, allowDevSandbox: boolean): boolean {
  const clean = String(adUnitRaw || '').trim();
  if (!clean) return false;
  if (
    clean === ADMOB_PRODUCTION_REWARDED_UNIT_ID ||
    clean === ADMOB_PRODUCTION_REWARDED_NUMERIC_ID
  ) {
    return true;
  }
  if (
    allowDevSandbox &&
    (clean === GOOGLE_TEST_REWARDED_UNIT_ID || clean === GOOGLE_TEST_REWARDED_NUMERIC_ID)
  ) {
    return true;
  }
  return false;
}

export const VIDEOS_PER_TOKEN = 5;
export const REWARD_SESSION_TTL_MS = 15 * 60 * 1000;
export const REWARD_COOLDOWN_MS = 15 * 1000;
export const REWARD_HOURLY_VIDEO_CAP = 15;
export const REWARD_DAILY_VIDEO_CAP = 25;
export const MIN_TEST_SANDBOX_WATCH_MS = 3_000;

export interface AdmobVerifierKeyEntry {
  keyId: number | string;
  pem: string;
  base64?: string;
}

export type AdmobKeyProvider = () => Promise<AdmobVerifierKeyEntry[]>;

export interface UserRewardProgressRecord {
  userId: string;
  completedInCycle: number;
  totalVerifiedVideos: number;
  totalTokensEarned: number;
  videosLastHourMs: number[];
  videosTodayDate: string;
  videosTodayCount: number;
  lastVideoCompletedAtMs: number;
  lastSessionIssuedAtMs: number;
  updatedAt: string;
}

export interface RewardSessionRecord {
  sessionNonce: string;
  userId: string;
  status: 'issued' | 'started' | 'verified' | 'cancelled';
  createdAtMs: number;
  expiresAtMs: number;
  startedAtMs: number | null;
  verifiedAtMs: number | null;
  transactionId: string | null;
  cycleAfter: number;
  tokenAwarded: boolean;
  verificationSource: 'ssv_ecdsa' | 'dev_test_sandbox' | null;
}

export interface AdmobAuditLogRecord {
  id: string;
  at: string;
  event:
    | 'session_issued'
    | 'ssv_verified'
    | 'ssv_rejected'
    | 'ssv_duplicate'
    | 'token_credited'
    | 'dev_sandbox_verified'
    | 'limit_rejected';
  userId?: string;
  sessionNonce?: string;
  transactionId?: string;
  reason?: string;
  completedInCycle?: number;
  tokensAwarded?: number;
}

interface AdmobRewardsStoreData {
  users: Record<string, UserRewardProgressRecord>;
  sessions: Record<string, RewardSessionRecord>;
  processedTransactions: Record<
    string,
    { userId: string; sessionNonce: string; verifiedAt: string; source: string }
  >;
  auditLogs: AdmobAuditLogRecord[];
}

export interface SsvVerificationResult {
  valid: boolean;
  reason?: string;
  keyId?: string;
  transactionId?: string;
  userId?: string;
  customData?: string;
  adUnit?: string;
  rewardAmount?: number;
  rewardItem?: string;
  timestampMs?: number;
}

export interface AdmobRewardRouterOptions {
  requireAuth: (req: Request, res: Response, next: NextFunction) => any;
  requireAdmin: (req: Request, res: Response, next: NextFunction) => any;
  creditVerifiedRewardToken: (params: {
    userId: string;
    tokens: number;
    sessionNonce: string;
    transactionId: string;
    source: 'ssv_ecdsa' | 'dev_test_sandbox';
  }) => Promise<{ newBalance: number }>;
  dataDir?: string;
  ssvHmacSecret?: string;
  keyProvider?: AdmobKeyProvider;
  allowDevTestAdSandbox?: boolean;
  cooldownMs?: number;
  hourlyCap?: number;
  dailyCap?: number;
}

// ============================================================================
// GOOGLE ADMOB SSV KEY CACHE & CRYPTOGRAPHIC ECDSA (P-256 / SHA-256 / DER)
// ============================================================================
let cachedVerifierKeys: AdmobVerifierKeyEntry[] = [];
let cachedVerifierKeysExpiresAt = 0;

export async function fetchGoogleSsvVerifierKeys(forceRefresh = false): Promise<AdmobVerifierKeyEntry[]> {
  const now = Date.now();
  if (!forceRefresh && cachedVerifierKeys.length > 0 && now < cachedVerifierKeysExpiresAt) {
    return cachedVerifierKeys;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(GOOGLE_SSV_VERIFIER_KEYS_URL, {
      method: 'GET',
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const json = (await res.json()) as { keys?: AdmobVerifierKeyEntry[] };
    const keys = Array.isArray(json?.keys)
      ? json.keys.filter((k) => k && k.keyId !== undefined && typeof k.pem === 'string' && k.pem.includes('BEGIN PUBLIC KEY'))
      : [];
    if (keys.length === 0) {
      throw new Error('empty_verifier_keys');
    }
    cachedVerifierKeys = keys;
    cachedVerifierKeysExpiresAt = now + 6 * 60 * 60 * 1000;
    return keys;
  } finally {
    clearTimeout(timer);
  }
}

function decodePercentSequencesOnly(raw: string): string {
  // Mirrors java.net.URI.getQuery(): decodes %XX UTF-8 octets without touching '+' characters
  return raw.replace(/(?:%[0-9A-Fa-f]{2})+/g, (match) => {
    try {
      return decodeURIComponent(match);
    } catch {
      return match;
    }
  });
}

function base64UrlToBuffer(b64u: string): Buffer {
  const clean = b64u.trim().replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (clean.length % 4)) % 4;
  return Buffer.from(clean + '='.repeat(padLen), 'base64');
}

function parseRawQueryParamsMap(queryString: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of queryString.split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const k = eq >= 0 ? part.slice(0, eq) : part;
    const v = eq >= 0 ? part.slice(eq + 1) : '';
    try {
      out[decodeURIComponent(k)] = decodeURIComponent(v.replace(/\+/g, ' '));
    } catch {
      out[k] = v;
    }
  }
  return out;
}

/**
 * Cryptographically verifies an incoming AdMob SSV callback query string / full URL
 * following Google Tink RewardedAdsVerifier.java semantics (ECDSA secp256r1 / SHA-256 DER).
 */
export async function verifyGoogleAdmobSsvCallbackUrl(
  fullUrlOrQuery: string,
  keyProvider?: AdmobKeyProvider
): Promise<SsvVerificationResult> {
  const rawInput = String(fullUrlOrQuery || '').trim();
  const hashClean = rawInput.split('#')[0] || '';
  const qIdx = hashClean.indexOf('?');
  const rawQuery = qIdx >= 0 ? hashClean.slice(qIdx + 1) : hashClean;
  if (!rawQuery) {
    return { valid: false, reason: 'missing_query_string' };
  }

  const sigToken = '&signature=';
  const sigMarkerIdx = rawQuery.indexOf(sigToken);
  if (sigMarkerIdx <= 0) {
    return { valid: false, reason: 'missing_signature_parameter' };
  }

  const rawBeforeSig = rawQuery.slice(0, sigMarkerIdx);
  const sigAndTail = rawQuery.slice(sigMarkerIdx + 1); // starts with "signature="

  const keyIdMarker = '&key_id=';
  const keyIdAfterSigIdx = sigAndTail.indexOf(keyIdMarker);
  let signatureEncoded = '';
  let keyIdRaw = '';

  if (keyIdAfterSigIdx > 0) {
    // Official Google Tink ordering: ...&signature=<sig>&key_id=<long>
    signatureEncoded = sigAndTail.slice('signature='.length, keyIdAfterSigIdx);
    const tail = sigAndTail.slice(keyIdAfterSigIdx + keyIdMarker.length);
    if (tail.includes('&') || !/^[0-9]+$/.test(tail)) {
      return { valid: false, reason: 'invalid_trailing_key_id' };
    }
    keyIdRaw = tail;
  } else {
    // Fallback if proxy/AdMob placed key_id before signature (signature is final param)
    const paramsMap = parseRawQueryParamsMap(rawQuery);
    if (sigAndTail.includes('&') || !paramsMap.key_id || !/^[0-9]+$/.test(paramsMap.key_id)) {
      return { valid: false, reason: 'signature_and_key_id_must_be_final_params' };
    }
    signatureEncoded = sigAndTail.slice('signature='.length);
    keyIdRaw = paramsMap.key_id;
  }

  let signatureRawDecoded = signatureEncoded;
  try {
    signatureRawDecoded = decodePercentSequencesOnly(signatureEncoded);
  } catch {
    // keep raw
  }

  let sigBytes: Buffer;
  try {
    sigBytes = base64UrlToBuffer(signatureRawDecoded);
    if (sigBytes.length < 32) {
      return { valid: false, reason: 'malformed_signature_length' };
    }
  } catch {
    return { valid: false, reason: 'malformed_signature_base64' };
  }

  const loadKeys = async (forceRefresh = false) => {
    if (keyProvider) return await keyProvider();
    return await fetchGoogleSsvVerifierKeys(forceRefresh);
  };

  let keys: AdmobVerifierKeyEntry[] = [];
  try {
    keys = await loadKeys(false);
  } catch (err: any) {
    return { valid: false, reason: `verifier_keys_fetch_failed:${err?.message || 'unknown'}` };
  }

  let keyEntry = keys.find((k) => String(k.keyId) === keyIdRaw);
  if (!keyEntry && !keyProvider) {
    try {
      keys = await loadKeys(true);
      keyEntry = keys.find((k) => String(k.keyId) === keyIdRaw);
    } catch {
      // keep unfound
    }
  }
  if (!keyEntry) {
    return { valid: false, reason: `unknown_key_id:${keyIdRaw}` };
  }

  const decodedBeforeSig = decodePercentSequencesOnly(rawBeforeSig);
  const candidates =
    decodedBeforeSig === rawBeforeSig
      ? [Buffer.from(rawBeforeSig, 'utf8')]
      : [Buffer.from(decodedBeforeSig, 'utf8'), Buffer.from(rawBeforeSig, 'utf8')];

  let verified = false;
  for (const tbsBuf of candidates) {
    try {
      if (crypto.verify('sha256', tbsBuf, { key: keyEntry.pem, dsaEncoding: 'der' }, sigBytes)) {
        verified = true;
        break;
      }
    } catch {
      // try next candidate
    }
  }

  if (!verified) {
    return { valid: false, reason: 'ecdsa_signature_mismatch', keyId: keyIdRaw };
  }

  const parsed = parseRawQueryParamsMap(rawQuery);
  const rewardAmount = Number(parsed.reward_amount || '1');
  const timestampNum = Number(parsed.timestamp || '0');

  return {
    valid: true,
    keyId: keyIdRaw,
    transactionId: parsed.transaction_id || '',
    userId: parsed.user_id || '',
    customData: parsed.custom_data || '',
    adUnit: parsed.ad_unit || '',
    rewardAmount: Number.isFinite(rewardAmount) ? rewardAmount : 1,
    rewardItem: parsed.reward_item || '',
    timestampMs: Number.isFinite(timestampNum) && timestampNum > 0 ? timestampNum : undefined,
  };
}

// ============================================================================
// CUSTOM_DATA HMAC SEALING (binds userId + single-use sessionNonce cleanly)
// ============================================================================
function buildCustomDataHmac(secret: string, userId: string, sessionNonce: string, tsSec: number): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`GP-ADMOB-SSV-V1:${userId}:${sessionNonce}:${tsSec}`)
    .digest('base64url')
    .slice(0, 22);
}

export function createSignedRewardCustomData(secret: string, userId: string, sessionNonce: string): string {
  const tsSec = Math.floor(Date.now() / 1000);
  const mac = buildCustomDataHmac(secret, userId, sessionNonce, tsSec);
  // Strictly URL-safe characters [A-Za-z0-9._-]
  return `v1.${userId}.${sessionNonce}.${tsSec}.${mac}`;
}

function verifySignedRewardCustomData(
  secret: string,
  customData: string
): { valid: boolean; userId?: string; sessionNonce?: string; tsSec?: number } {
  const parts = String(customData || '').trim().split('.');
  if (parts.length !== 5 || parts[0] !== 'v1') {
    return { valid: false };
  }
  const [, userId, sessionNonce, tsRaw, mac] = parts;
  const tsSec = Number(tsRaw);
  if (!userId || !sessionNonce || !Number.isSafeInteger(tsSec) || !mac) {
    return { valid: false };
  }
  const expectedMac = buildCustomDataHmac(secret, userId, sessionNonce, tsSec);
  const a = Buffer.from(mac, 'utf8');
  const b = Buffer.from(expectedMac, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false };
  }
  return { valid: true, userId, sessionNonce, tsSec };
}

function utcDayKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

function atomicWriteJsonSync(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = `${filePath}.tmp_${process.pid}_${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, filePath);
}

function resolvePersistentServerSecretFallback(dataDir: string): string {
  try {
    const secretFile = path.join(dataDir, '.server_secret');
    if (fs.existsSync(secretFile)) {
      const raw = fs.readFileSync(secretFile, 'utf8').trim();
      if (raw.length >= 16) {
        return crypto
          .createHmac('sha256', raw)
          .update(`${ADMOB_APP_ID}:goldprice-admob-ssv-v1`)
          .digest('hex');
      }
    }
  } catch {
    // fallback below
  }
  return crypto
    .createHash('sha256')
    .update(`${process.cwd()}:${ADMOB_APP_ID}:goldprice-admob-ssv`)
    .digest('hex');
}

export function createAdmobRewardRouter(options: AdmobRewardRouterOptions) {
  const dataDir = options.dataDir || path.join(process.cwd(), 'src', 'data');
  const storePath = path.join(dataDir, 'admob_rewards_store.json');

  const ssvSecret =
    options.ssvHmacSecret ||
    process.env.ADMOB_SSV_HMAC_SECRET ||
    process.env.JWT_SECRET ||
    resolvePersistentServerSecretFallback(dataDir);

  const allowDevSandbox =
    options.allowDevTestAdSandbox ??
    (process.env.NODE_ENV !== 'production' && process.env.ADMOB_DISABLE_DEV_SANDBOX !== 'true');
  const cooldownMs = options.cooldownMs ?? REWARD_COOLDOWN_MS;
  const hourlyCap = options.hourlyCap ?? REWARD_HOURLY_VIDEO_CAP;
  const dailyCap = options.dailyCap ?? REWARD_DAILY_VIDEO_CAP;

  const loadStore = (): AdmobRewardsStoreData => {
    try {
      if (fs.existsSync(storePath)) {
        const parsed = JSON.parse(fs.readFileSync(storePath, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          return {
            users: parsed.users || {},
            sessions: parsed.sessions || {},
            processedTransactions: parsed.processedTransactions || {},
            auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
          };
        }
      }
    } catch {
      // ignore corrupt store fallback
    }
    return { users: {}, sessions: {}, processedTransactions: {}, auditLogs: [] };
  };

  let store = loadStore();

  const persistStore = () => {
    // Prune expired unverified sessions older than 24h
    const cutoff = Date.now() - 24 * 60 * 60 * 1000;
    for (const [nonce, sess] of Object.entries(store.sessions)) {
      if (sess.status !== 'verified' && sess.createdAtMs < cutoff) {
        delete store.sessions[nonce];
      }
    }
    if (store.auditLogs.length > 500) {
      store.auditLogs = store.auditLogs.slice(0, 500);
    }
    atomicWriteJsonSync(storePath, store);
  };

  const userLocks = new Map<string, Promise<any>>();
  const withRewardLock = async <T>(lockKey: string, task: () => Promise<T>): Promise<T> => {
    const key = String(lockKey || 'global').trim();
    const prev = userLocks.get(key) || Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((res) => {
      release = res;
    });
    const queued = prev.then(() => gate);
    userLocks.set(key, queued);
    await prev.catch(() => undefined);
    try {
      return await task();
    } finally {
      release();
      if (userLocks.get(key) === queued) userLocks.delete(key);
    }
  };

  const getOrCreateUserProgress = (userId: string): UserRewardProgressRecord => {
    const today = utcDayKey();
    const existing = store.users[userId];
    if (existing) {
      const hourCutoff = Date.now() - 60 * 60 * 1000;
      existing.videosLastHourMs = (existing.videosLastHourMs || []).filter((ts) => ts >= hourCutoff);
      if (existing.videosTodayDate !== today) {
        existing.videosTodayDate = today;
        existing.videosTodayCount = 0;
      }
      return existing;
    }
    const created: UserRewardProgressRecord = {
      userId,
      completedInCycle: 0,
      totalVerifiedVideos: 0,
      totalTokensEarned: 0,
      videosLastHourMs: [],
      videosTodayDate: today,
      videosTodayCount: 0,
      lastVideoCompletedAtMs: 0,
      lastSessionIssuedAtMs: 0,
      updatedAt: new Date().toISOString(),
    };
    store.users[userId] = created;
    return created;
  };

  const formatPublicProgress = (rec: UserRewardProgressRecord) => {
    const now = Date.now();
    const remainingCooldownMs = Math.max(0, cooldownMs - (now - (rec.lastVideoCompletedAtMs || 0)));
    return {
      completedInCycle: rec.completedInCycle,
      requiredVideosPerToken: VIDEOS_PER_TOKEN,
      remainingVideosForNextToken: VIDEOS_PER_TOKEN - rec.completedInCycle,
      totalVerifiedVideos: rec.totalVerifiedVideos,
      totalTokensEarned: rec.totalTokensEarned,
      videosInLastHour: rec.videosLastHourMs.length,
      hourlyCap,
      videosToday: rec.videosTodayCount,
      dailyCap,
      cooldownRemainingSec: Math.ceil(remainingCooldownMs / 1000),
      canWatchNow:
        remainingCooldownMs === 0 &&
        rec.videosLastHourMs.length < hourlyCap &&
        rec.videosTodayCount < dailyCap,
    };
  };

  const pushAudit = (entry: Omit<AdmobAuditLogRecord, 'id' | 'at'>) => {
    store.auditLogs.unshift({
      id: `rlog_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      at: new Date().toISOString(),
      ...entry,
    });
  };

  const applyVerifiedRewardCompletion = async (params: {
    userId: string;
    sessionNonce: string;
    transactionId: string;
    source: 'ssv_ecdsa' | 'dev_test_sandbox';
  }) => {
    const { userId, sessionNonce, transactionId, source } = params;
    const progress = getOrCreateUserProgress(userId);
    const session = store.sessions[sessionNonce];

    const nowMs = Date.now();
    progress.completedInCycle += 1;
    progress.totalVerifiedVideos += 1;
    progress.videosLastHourMs.push(nowMs);
    progress.videosTodayDate = utcDayKey(nowMs);
    progress.videosTodayCount += 1;
    progress.lastVideoCompletedAtMs = nowMs;
    progress.updatedAt = new Date().toISOString();

    let tokenAwarded = false;
    let newBalance: number | undefined;

    if (progress.completedInCycle >= VIDEOS_PER_TOKEN) {
      progress.completedInCycle = 0;
      progress.totalTokensEarned += 1;
      tokenAwarded = true;
      const credited = await options.creditVerifiedRewardToken({
        userId,
        tokens: 1,
        sessionNonce,
        transactionId,
        source,
      });
      newBalance = credited.newBalance;
      pushAudit({
        event: 'token_credited',
        userId,
        sessionNonce,
        transactionId,
        completedInCycle: 0,
        tokensAwarded: 1,
      });
    }

    if (session) {
      session.status = 'verified';
      session.verifiedAtMs = nowMs;
      session.transactionId = transactionId;
      session.cycleAfter = progress.completedInCycle;
      session.tokenAwarded = tokenAwarded;
      session.verificationSource = source;
    }

    store.processedTransactions[transactionId] = {
      userId,
      sessionNonce,
      verifiedAt: new Date(nowMs).toISOString(),
      source,
    };

    pushAudit({
      event: source === 'ssv_ecdsa' ? 'ssv_verified' : 'dev_sandbox_verified',
      userId,
      sessionNonce,
      transactionId,
      completedInCycle: progress.completedInCycle,
      tokensAwarded: tokenAwarded ? 1 : 0,
    });
    persistStore();

    return {
      progress: formatPublicProgress(progress),
      tokenAwarded,
      newBalance,
      completedInCycle: progress.completedInCycle,
    };
  };

  const router = Router();

  // 1. Authenticated user progress & limits
  router.get('/api/admob/reward/status', options.requireAuth, async (req: Request, res: Response) => {
    const userId = String(req.user?.userId || '').trim();
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });
    return await withRewardLock(userId, async () => {
      const rec = getOrCreateUserProgress(userId);
      return res.json({
        success: true,
        progress: formatPublicProgress(rec),
        allowDevSandbox: allowDevSandbox,
      });
    });
  });

  // 2. Issue single-use signed SSV session nonce prior to loading/showing Rewarded ad
  router.post('/api/admob/reward/session', options.requireAuth, async (req: Request, res: Response) => {
    const userId = String(req.user?.userId || '').trim();
    if (!userId) return res.status(401).json({ success: false, error: 'Unauthorized' });

    return await withRewardLock(userId, async () => {
      const rec = getOrCreateUserProgress(userId);
      const nowMs = Date.now();
      const cooldownLeft = Math.max(0, cooldownMs - (nowMs - (rec.lastVideoCompletedAtMs || 0)));
      if (cooldownLeft > 0) {
        return res.status(429).json({
          success: false,
          error: `يرجى الانتظار ${Math.ceil(cooldownLeft / 1000)} ثانية قبل تشغيل فيديو مكافأة جديد.`,
          cooldownRemainingSec: Math.ceil(cooldownLeft / 1000),
          progress: formatPublicProgress(rec),
        });
      }

      if (rec.videosLastHourMs.length >= hourlyCap) {
        pushAudit({ event: 'limit_rejected', userId, reason: 'hourly_cap_reached' });
        persistStore();
        return res.status(429).json({
          success: false,
          error: `تم الوصول إلى الحد الساعي (${hourlyCap} فيديو/ساعة). حاول مجدداً بعد قليل.`,
          progress: formatPublicProgress(rec),
        });
      }

      if (rec.videosTodayCount >= dailyCap) {
        pushAudit({ event: 'limit_rejected', userId, reason: 'daily_cap_reached' });
        persistStore();
        return res.status(429).json({
          success: false,
          error: `تم الوصول إلى الحد اليومي المسموح (${dailyCap} فيديو/يوم). نراك غداً.`,
          progress: formatPublicProgress(rec),
        });
      }

      const sessionNonce = `rwd_${crypto.randomBytes(12).toString('hex')}`;
      const customData = createSignedRewardCustomData(ssvSecret, userId, sessionNonce);

      store.sessions[sessionNonce] = {
        sessionNonce,
        userId,
        status: 'issued',
        createdAtMs: nowMs,
        expiresAtMs: nowMs + REWARD_SESSION_TTL_MS,
        startedAtMs: null,
        verifiedAtMs: null,
        transactionId: null,
        cycleAfter: rec.completedInCycle,
        tokenAwarded: false,
        verificationSource: null,
      };
      rec.lastSessionIssuedAtMs = nowMs;
      pushAudit({ event: 'session_issued', userId, sessionNonce });
      persistStore();

      return res.json({
        success: true,
        sessionNonce,
        userId,
        customData,
        expiresAt: new Date(nowMs + REWARD_SESSION_TTL_MS).toISOString(),
        progress: formatPublicProgress(rec),
      });
    });
  });

  // 3. Mark session as actually shown on device (does NOT grant any reward or progress!)
  router.post('/api/admob/reward/mark-started', options.requireAuth, async (req: Request, res: Response) => {
    const userId = String(req.user?.userId || '').trim();
    const sessionNonce = String(req.body?.sessionNonce || '').trim();
    if (!userId || !sessionNonce) {
      return res.status(400).json({ success: false, error: 'Missing sessionNonce' });
    }
    return await withRewardLock(userId, async () => {
      const sess = store.sessions[sessionNonce];
      if (!sess || sess.userId !== userId) {
        return res.status(404).json({ success: false, error: 'Invalid sessionNonce' });
      }
      if (sess.status === 'issued') {
        sess.status = 'started';
        sess.startedAtMs = Date.now();
        persistStore();
      }
      return res.json({ success: true, status: sess.status });
    });
  });

  // 4. Official Google AdMob SSV Webhook (ECDSA P-256 verified against Google verifier-keys.json)
  router.get('/api/admob/ssv-callback', async (req: Request, res: Response) => {
    const verification = await verifyGoogleAdmobSsvCallbackUrl(req.originalUrl, options.keyProvider);
    if (!verification.valid) {
      pushAudit({
        event: 'ssv_rejected',
        userId: verification.userId || undefined,
        transactionId: verification.transactionId || undefined,
        reason: verification.reason,
      });
      persistStore();
      return res.status(403).json({ success: false, verified: false, error: verification.reason });
    }

    const customData = String(verification.customData || '').trim();
    const txId = String(verification.transactionId || '').trim();
    const callbackUserId = String(verification.userId || '').trim();

    // Google AdMob Console "Verify URL" button sends an ECDSA-signed test probe with numeric transaction_id
    // and empty/sample custom_data (never starting with 'v1.'). Acknowledge 200 OK without crediting any user.
    const isConsoleVerifyProbe =
      !customData ||
      (!customData.startsWith('v1.') &&
        (callbackUserId === '' ||
          callbackUserId === 'test_user' ||
          callbackUserId === 'google_verify' ||
          customData === 'custom_data' ||
          txId.startsWith('test_')));
    if (isConsoleVerifyProbe) {
      return res.status(200).json({ success: true, verified: true, mode: 'console_verify_probe' });
    }

    // 1-Video Homepage Gold Direction Analysis shares Ad Unit 9820110619 and uses ga_* nonces / userIds
    // verified by goldAnalysisRewardRouter. Acknowledge ECDSA-verified webhook 200 OK so AdMob SSV never retries 403/404.
    const customParts = customData.split('.');
    if (
      callbackUserId.startsWith('ga_') ||
      customData === 'GP-GOLD-ANALYSIS-V1' ||
      (customParts.length === 5 && customParts[0] === 'v1' && customParts[2]?.startsWith('ga_'))
    ) {
      return res.status(200).json({ success: true, verified: true, mode: 'gold_analysis_1video_ssv_ack' });
    }

    const signedMeta = verifySignedRewardCustomData(ssvSecret, customData);
    if (!signedMeta.valid || !signedMeta.userId || !signedMeta.sessionNonce) {
      pushAudit({
        event: 'ssv_rejected',
        userId: callbackUserId,
        transactionId: txId,
        reason: 'invalid_custom_data_hmac',
      });
      persistStore();
      return res.status(403).json({ success: false, error: 'Invalid custom_data HMAC' });
    }

    if (callbackUserId && callbackUserId !== signedMeta.userId) {
      pushAudit({
        event: 'ssv_rejected',
        userId: signedMeta.userId,
        sessionNonce: signedMeta.sessionNonce,
        transactionId: txId,
        reason: 'user_id_mismatch',
      });
      persistStore();
      return res.status(403).json({ success: false, error: 'user_id mismatch' });
    }

    const expectedUnitAllowed = isAllowedRewardedAdUnit(verification.adUnit, allowDevSandbox);
    if (!expectedUnitAllowed) {
      pushAudit({
        event: 'ssv_rejected',
        userId: signedMeta.userId,
        sessionNonce: signedMeta.sessionNonce,
        transactionId: txId,
        reason: `unexpected_ad_unit:${verification.adUnit || 'empty'}`,
      });
      persistStore();
      return res.status(403).json({ success: false, error: 'Unexpected ad_unit' });
    }

    if (!txId) {
      return res.status(400).json({ success: false, error: 'Missing transaction_id' });
    }
    if (!verification.rewardAmount || verification.rewardAmount <= 0) {
      pushAudit({
        event: 'ssv_rejected',
        userId: signedMeta.userId,
        sessionNonce: signedMeta.sessionNonce,
        transactionId: txId,
        reason: 'non_positive_reward_amount',
      });
      persistStore();
      return res.status(400).json({ success: false, error: 'Invalid reward_amount' });
    }

    return await withRewardLock(signedMeta.userId, async () => {
      if (store.processedTransactions[txId]) {
        pushAudit({
          event: 'ssv_duplicate',
          userId: signedMeta.userId,
          sessionNonce: signedMeta.sessionNonce,
          transactionId: txId,
        });
        persistStore();
        return res.status(200).json({ success: true, duplicate: true, verified: true });
      }

      const sess = store.sessions[signedMeta.sessionNonce!];
      if (!sess || sess.userId !== signedMeta.userId) {
        pushAudit({
          event: 'ssv_rejected',
          userId: signedMeta.userId,
          sessionNonce: signedMeta.sessionNonce,
          transactionId: txId,
          reason: 'unknown_or_mismatched_session_nonce',
        });
        persistStore();
        return res.status(404).json({ success: false, error: 'Session not found' });
      }

      if (sess.status === 'verified') {
        return res.status(200).json({ success: true, duplicate: true, verified: true });
      }
      if (sess.expiresAtMs < Date.now()) {
        pushAudit({
          event: 'ssv_rejected',
          userId: signedMeta.userId,
          sessionNonce: signedMeta.sessionNonce,
          transactionId: txId,
          reason: 'session_expired',
        });
        persistStore();
        return res.status(410).json({ success: false, error: 'Session expired' });
      }

      const rec = getOrCreateUserProgress(signedMeta.userId!);
      if (rec.videosLastHourMs.length >= hourlyCap || rec.videosTodayCount >= dailyCap) {
        pushAudit({
          event: 'limit_rejected',
          userId: signedMeta.userId,
          sessionNonce: signedMeta.sessionNonce,
          transactionId: txId,
          reason: 'ssv_cap_exceeded',
        });
        persistStore();
        return res.status(429).json({ success: false, error: 'Reward rate cap exceeded' });
      }

      const outcome = await applyVerifiedRewardCompletion({
        userId: signedMeta.userId!,
        sessionNonce: signedMeta.sessionNonce!,
        transactionId: txId,
        source: 'ssv_ecdsa',
      });

      return res.status(200).json({
        success: true,
        verified: true,
        ...outcome,
      });
    });
  });

  // 5. Client poll / claim check (Production: read-only SSV confirmation! Dev Test-Ads Sandbox: gated strictly)
  router.post('/api/admob/reward/claim', options.requireAuth, async (req: Request, res: Response) => {
    const userId = String(req.user?.userId || '').trim();
    const sessionNonce = String(req.body?.sessionNonce || '').trim();
    const adUnitId = String(req.body?.adUnitId || '').trim();
    const earnedRewardConfirmedBySdk = req.body?.earnedRewardConfirmedBySdk === true;

    if (!userId || !sessionNonce) {
      return res.status(400).json({ success: false, error: 'Missing sessionNonce' });
    }

    return await withRewardLock(userId, async () => {
      const rec = getOrCreateUserProgress(userId);
      const sess = store.sessions[sessionNonce];
      if (!sess || sess.userId !== userId) {
        return res.status(404).json({
          success: false,
          verified: false,
          error: 'جلسة المكافأة غير صالحة أو منتهية.',
          progress: formatPublicProgress(rec),
        });
      }

      if (sess.status === 'verified') {
        return res.json({
          success: true,
          verified: true,
          tokenAwarded: sess.tokenAwarded,
          completedInCycle: sess.cycleAfter,
          verificationSource: sess.verificationSource,
          progress: formatPublicProgress(rec),
        });
      }

      // Production MUST wait for /api/admob/ssv-callback ECDSA webhook; NEVER credit from client alone
      if (!allowDevSandbox) {
        return res.json({
          success: false,
          pendingSsv: true,
          verified: false,
          tokenAwarded: false,
          completedInCycle: rec.completedInCycle,
          progress: formatPublicProgress(rec),
        });
      }

      // Development-only sandbox fallback strictly for Google official Test Ad Unit on direct local loopback (never via reverse proxy)
      if (options.allowDevTestAdSandbox === undefined) {
        const remoteAddr = String(req.socket?.remoteAddress || '');
        const hasProxyForwardHeader = Boolean(
          req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || req.headers['cf-connecting-ip']
        );
        const isDirectLoopback =
          !hasProxyForwardHeader &&
          (remoteAddr === '127.0.0.1' || remoteAddr === '::1' || remoteAddr === '::ffff:127.0.0.1');
        if (!isDirectLoopback) {
          return res.json({
            success: false,
            pendingSsv: true,
            verified: false,
            tokenAwarded: false,
            error: 'Sandbox fallback only permitted on direct local loopback.',
            progress: formatPublicProgress(rec),
          });
        }
      }

      if (adUnitId !== GOOGLE_TEST_REWARDED_UNIT_ID) {
        return res.json({
          success: false,
          pendingSsv: true,
          verified: false,
          tokenAwarded: false,
          error: 'Production ad unit requires genuine Google SSV callback.',
          progress: formatPublicProgress(rec),
        });
      }

      if (!earnedRewardConfirmedBySdk) {
        return res.status(400).json({
          success: false,
          verified: false,
          tokenAwarded: false,
          error: 'لم يكتمل الفيديو حتى النهاية؛ لن يتم احتساب تقدم أو توكنز.',
          progress: formatPublicProgress(rec),
        });
      }

      if (sess.status !== 'started' || !sess.startedAtMs) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'لم يتم بدء تشغيل الفيديو بشكل موثق من المشغّل الأصلي.',
          progress: formatPublicProgress(rec),
        });
      }

      if (Date.now() - sess.startedAtMs < MIN_TEST_SANDBOX_WATCH_MS) {
        return res.status(400).json({
          success: false,
          verified: false,
          error: 'مدة مشاهدة الفيديو غير مكتملة.',
          progress: formatPublicProgress(rec),
        });
      }

      if (sess.expiresAtMs < Date.now()) {
        return res.status(410).json({ success: false, verified: false, error: 'Session expired' });
      }

      const syntheticTxId = `dev_test_${sessionNonce}`;
      if (store.processedTransactions[syntheticTxId]) {
        return res.json({
          success: true,
          verified: true,
          duplicate: true,
          tokenAwarded: sess.tokenAwarded,
          progress: formatPublicProgress(rec),
        });
      }

      const outcome = await applyVerifiedRewardCompletion({
        userId,
        sessionNonce,
        transactionId: syntheticTxId,
        source: 'dev_test_sandbox',
      });

      return res.json({
        success: true,
        verified: true,
        verificationSource: 'dev_test_sandbox',
        ...outcome,
      });
    });
  });

  // 6. Admin SSV & Rewarded Telemetry Overview
  router.get('/api/admob/admin/metrics', options.requireAdmin, (_req: Request, res: Response) => {
    const allUsers = Object.values(store.users);
    return res.json({
      success: true,
      appId: ADMOB_APP_ID,
      rewardedAdUnitId: ADMOB_PRODUCTION_REWARDED_UNIT_ID,
      videosPerToken: VIDEOS_PER_TOKEN,
      totals: {
        activeRewardUsers: allUsers.length,
        totalVerifiedVideos: allUsers.reduce((acc, u) => acc + (u.totalVerifiedVideos || 0), 0),
        totalTokensAwarded: allUsers.reduce((acc, u) => acc + (u.totalTokensEarned || 0), 0),
        verifiedTransactionsCount: Object.keys(store.processedTransactions).length,
      },
      recentAuditLogs: store.auditLogs.slice(0, 50),
    });
  });

  const purgeUser = (userId: string) => {
    const cleanId = String(userId || '').trim();
    if (!cleanId) return;
    delete store.users[cleanId];
    for (const [nonce, s] of Object.entries(store.sessions)) {
      if (s.userId === cleanId) delete store.sessions[nonce];
    }
    persistStore();
  };

  return { router, purgeUser };
}
