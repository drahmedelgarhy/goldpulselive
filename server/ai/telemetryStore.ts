import fs from 'fs';
import path from 'path';
import type { AdminAnalystTelemetryMetrics, PerformanceTrackerSummary } from '../../src/types/chartAnalyst';

export interface AiAnalystTelemetryEntry {
  id: string;
  timestamp: string;
  userId: string;
  userEmail: string;
  provider: string;
  model: string;
  status: 'success' | 'needs_confirmation' | 'failed';
  errorType: string | null;
  failedStage: string | null;
  failureReason: string | null;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
  latencyMs: number;
  tokenCharged: number;
  symbol: string | null;
  timeframe: string | null;
}

const TELEMETRY_PATH = path.join(process.cwd(), 'src', 'data', 'ai_analyst_telemetry.json');

function safeWriteJson(filePath: string, data: any): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmp, filePath);
}

export function loadAiTelemetryFromDisk(): AiAnalystTelemetryEntry[] {
  try {
    if (fs.existsSync(TELEMETRY_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TELEMETRY_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.error('Error loading ai_analyst_telemetry.json:', e);
  }
  return [];
}

export function saveAiTelemetryToDisk(entries: AiAnalystTelemetryEntry[]): void {
  try {
    safeWriteJson(TELEMETRY_PATH, entries.slice(0, 1500));
  } catch (e) {
    console.error('Error saving ai_analyst_telemetry.json:', e);
  }
}

export function parseRiskRewardNumber(ratioStr?: string | null): number | null {
  if (!ratioStr) return null;
  const parts = String(ratioStr).split(':');
  if (parts.length === 2) {
    const reward = Number(parts[1]);
    const risk = Number(parts[0]) || 1;
    if (Number.isFinite(reward) && reward > 0 && risk > 0) {
      return Number((reward / risk).toFixed(2));
    }
  }
  return null;
}

export function computePerformanceTrackerSummary(historyList: any[]): PerformanceTrackerSummary {
  const list = Array.isArray(historyList) ? historyList : [];
  const winStatuses = new Set(['WIN', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT']);
  const lossStatuses = new Set(['LOSS', 'SL_HIT']);
  const expiredStatuses = new Set(['EXPIRED', 'INVALIDATED']);

  let tp1Hits = 0;
  let tp2Hits = 0;
  let tp3Hits = 0;
  let slHits = 0;
  let winsCount = 0;
  let lossesCount = 0;
  let expiredOrInvalidated = 0;
  let trackedSetups = 0;
  let pendingSetups = 0;
  let rrSum = 0;
  let rrCount = 0;

  const modelMap = new Map<string, { total: number; closed: number; wins: number; losses: number }>();
  const assetMap = new Map<string, { total: number; closed: number; wins: number }>();
  const tfMap = new Map<string, { total: number; closed: number; wins: number }>();
  const gradeMap = new Map<string, { total: number; closed: number; wins: number }>();

  for (const item of list) {
    if (!item || item.isAbortedResult) continue;
    const st = String(item.verificationStatus || 'PENDING').toUpperCase();
    if (item.isTrackingActive !== false) trackedSetups++;

    const isWin = winStatuses.has(st);
    const isLoss = lossStatuses.has(st);
    const isExpired = expiredStatuses.has(st);
    const isClosed = isWin || isLoss;

    if (st === 'TP1_HIT') tp1Hits++;
    if (st === 'TP2_HIT') tp2Hits++;
    if (st === 'TP3_HIT') tp3Hits++;
    if (st === 'SL_HIT') slHits++;
    if (isWin) winsCount++;
    else if (isLoss) lossesCount++;
    else if (isExpired) expiredOrInvalidated++;
    else pendingSetups++;

    const rrVal = item.tradeSetupDetails?.rr2 ?? parseRiskRewardNumber(item.riskRewardRatio);
    if (typeof rrVal === 'number' && Number.isFinite(rrVal) && rrVal > 0) {
      rrSum += rrVal;
      rrCount++;
    }

    const modelKey = String(item.modelUsed || 'gemini-2.5-flash');
    const assetKey = String(item.pairSymbol || item.symbol || 'UNKNOWN').toUpperCase();
    const tfKey = String(item.timeframe || 'H1');
    const gradeKey = String(item.setupGrade || 'B');

    const mRec = modelMap.get(modelKey) || { total: 0, closed: 0, wins: 0, losses: 0 };
    mRec.total++;
    if (isClosed) {
      mRec.closed++;
      if (isWin) mRec.wins++;
      else mRec.losses++;
    }
    modelMap.set(modelKey, mRec);

    const aRec = assetMap.get(assetKey) || { total: 0, closed: 0, wins: 0 };
    aRec.total++;
    if (isClosed) {
      aRec.closed++;
      if (isWin) aRec.wins++;
    }
    assetMap.set(assetKey, aRec);

    const tRec = tfMap.get(tfKey) || { total: 0, closed: 0, wins: 0 };
    tRec.total++;
    if (isClosed) {
      tRec.closed++;
      if (isWin) tRec.wins++;
    }
    tfMap.set(tfKey, tRec);

    const gRec = gradeMap.get(gradeKey) || { total: 0, closed: 0, wins: 0 };
    gRec.total++;
    if (isClosed) {
      gRec.closed++;
      if (isWin) gRec.wins++;
    }
    gradeMap.set(gradeKey, gRec);
  }

  const verifiedClosed = winsCount + lossesCount;
  const winRatePct = verifiedClosed > 0 ? Number(((winsCount / verifiedClosed) * 100).toFixed(1)) : null;
  const lossRatePct = verifiedClosed > 0 ? Number(((lossesCount / verifiedClosed) * 100).toFixed(1)) : null;
  const avgPlannedRR = rrCount > 0 ? Number((rrSum / rrCount).toFixed(2)) : null;
  const REQUIRED_CALIBRATION_SAMPLES = 30;

  return {
    totalAnalyses: list.filter((i) => !i?.isAbortedResult).length,
    trackedSetups,
    verifiedClosed,
    pendingSetups,
    winsCount,
    lossesCount,
    tp1Hits,
    tp2Hits,
    tp3Hits,
    slHits,
    expiredOrInvalidated,
    winRatePct,
    lossRatePct,
    avgPlannedRR,
    calibrationSampleSize: verifiedClosed,
    calibrationRequiredSamples: REQUIRED_CALIBRATION_SAMPLES,
    isWinProbabilityCalibrated: verifiedClosed >= REQUIRED_CALIBRATION_SAMPLES,
    byModel: Array.from(modelMap.entries()).map(([model, v]) => ({
      model,
      total: v.total,
      closed: v.closed,
      wins: v.wins,
      losses: v.losses,
      winRatePct: v.closed > 0 ? Number(((v.wins / v.closed) * 100).toFixed(1)) : null,
    })),
    byAsset: Array.from(assetMap.entries())
      .map(([symbol, v]) => ({
        symbol,
        total: v.total,
        closed: v.closed,
        wins: v.wins,
        winRatePct: v.closed > 0 ? Number(((v.wins / v.closed) * 100).toFixed(1)) : null,
      }))
      .sort((a, b) => b.total - a.total),
    byTimeframe: Array.from(tfMap.entries())
      .map(([timeframe, v]) => ({
        timeframe,
        total: v.total,
        closed: v.closed,
        wins: v.wins,
        winRatePct: v.closed > 0 ? Number(((v.wins / v.closed) * 100).toFixed(1)) : null,
      }))
      .sort((a, b) => b.total - a.total),
    byGrade: Array.from(gradeMap.entries()).map(([grade, v]) => ({
      grade,
      total: v.total,
      closed: v.closed,
      wins: v.wins,
      winRatePct: v.closed > 0 ? Number(((v.wins / v.closed) * 100).toFixed(1)) : null,
    })),
  };
}

export function computeAdminAnalystMetrics(
  telemetry: AiAnalystTelemetryEntry[],
  historyList: any[],
  tokenLogs: any[]
): AdminAnalystTelemetryMetrics {
  const entries = Array.isArray(telemetry) ? telemetry : [];
  const spendLogs = (Array.isArray(tokenLogs) ? tokenLogs : []).filter((l) => l?.type === 'spend');

  const totalRequests = entries.length;
  const successfulAnalyses = entries.filter((e) => e.status === 'success').length;
  const failedAnalyses = entries.filter((e) => e.status === 'failed').length;
  const needsConfirmationCount = entries.filter((e) => e.status === 'needs_confirmation').length;
  const technicalCompleted = successfulAnalyses + failedAnalyses;
  const technicalSuccessRatePct =
    technicalCompleted > 0 ? Number(((successfulAnalyses / technicalCompleted) * 100).toFixed(1)) : totalRequests > 0 ? 100 : 0;

  const totalTokensConsumedFromTelemetry = entries.reduce((acc, e) => acc + (Number(e.tokenCharged) || 0), 0);
  const totalTokensConsumedFromLogs = spendLogs.reduce((acc, l) => acc + Math.abs(Number(l.amount) || 0), 0);
  const totalTokensConsumed = Math.max(totalTokensConsumedFromTelemetry, totalTokensConsumedFromLogs);

  const uniqueUsers = new Set<string>();
  entries.forEach((e) => {
    if (e.userEmail) uniqueUsers.add(e.userEmail.toLowerCase());
    else if (e.userId) uniqueUsers.add(e.userId);
  });
  historyList.forEach((h) => {
    if (h?.userEmail) uniqueUsers.add(String(h.userEmail).toLowerCase());
  });

  const totalProviderCostUsd = Number(entries.reduce((acc, e) => acc + (Number(e.estimatedCostUsd) || 0), 0).toFixed(5));
  const avgCostPerAnalysisUsd =
    successfulAnalyses > 0 ? Number((totalProviderCostUsd / successfulAnalyses).toFixed(6)) : 0;
  const latencyEntries = entries.filter((e) => e.latencyMs > 0);
  const avgLatencyMs =
    latencyEntries.length > 0
      ? Math.round(latencyEntries.reduce((acc, e) => acc + e.latencyMs, 0) / latencyEntries.length)
      : 0;

  const modelStatsMap = new Map<
    string,
    {
      model: string;
      provider: string;
      requests: number;
      successes: number;
      failures: number;
      latencySum: number;
      totalAiTokens: number;
      estimatedCostUsd: number;
    }
  >();

  for (const e of entries) {
    const key = `${e.provider || 'google_gemini'}::${e.model || 'gemini-2.5-flash'}`;
    const rec = modelStatsMap.get(key) || {
      model: e.model || 'gemini-2.5-flash',
      provider: e.provider || 'google_gemini',
      requests: 0,
      successes: 0,
      failures: 0,
      latencySum: 0,
      totalAiTokens: 0,
      estimatedCostUsd: 0,
    };
    rec.requests++;
    if (e.status === 'success') rec.successes++;
    if (e.status === 'failed') rec.failures++;
    rec.latencySum += Number(e.latencyMs) || 0;
    rec.totalAiTokens += Number(e.totalTokens) || 0;
    rec.estimatedCostUsd += Number(e.estimatedCostUsd) || 0;
    modelStatsMap.set(key, rec);
  }

  const modelBreakdown = Array.from(modelStatsMap.values()).map((m) => ({
    model: m.model,
    provider: m.provider,
    requests: m.requests,
    successes: m.successes,
    failures: m.failures,
    technicalSuccessRatePct:
      m.successes + m.failures > 0 ? Number(((m.successes / (m.successes + m.failures)) * 100).toFixed(1)) : 100,
    avgLatencyMs: m.requests > 0 ? Math.round(m.latencySum / m.requests) : 0,
    totalAiTokens: m.totalAiTokens,
    estimatedCostUsd: Number(m.estimatedCostUsd.toFixed(5)),
  }));

  const recentFailures = entries
    .filter((e) => e.status === 'failed')
    .slice(0, 25)
    .map((e) => ({
      id: e.id,
      timestamp: e.timestamp,
      userEmail: e.userEmail || e.userId,
      model: e.model,
      errorType: e.errorType || 'API_ERROR',
      failedStage: e.failedStage || 'unknown',
      reason: e.failureReason || 'فشل غير محدد',
      tokenCharged: e.tokenCharged || 0,
    }));

  return {
    technicalExecution: {
      totalRequests,
      successfulAnalyses,
      failedAnalyses,
      needsConfirmationCount,
      technicalSuccessRatePct,
      totalTokensConsumed,
      activeUsersCount: uniqueUsers.size,
      totalProviderCostUsd,
      avgCostPerAnalysisUsd,
      avgLatencyMs,
      modelBreakdown,
      recentFailures,
    },
    tradeOutcomes: computePerformanceTrackerSummary(historyList),
  };
}
