import fs from 'fs';
import path from 'path';
import type {
  CmsArticleRecord,
  EditorialJobRecord,
  EditorialJobRun,
  TenStageGateKey,
} from './types';
import { appendAuditLog } from './auditAndVersioning';
import { listCmsArticles, updateCmsArticle } from './cmsAndConfigStore';
import { generateDailyGoldReports } from './goldPricePublisher';
import { evaluateArticleQualityGate, runNewsDiscoveryScan } from './automatedNewsroom';
import {
  evaluateTenStageQualityGate,
  getCairoDateTimeInfo,
  recordFailedGateItem,
  recordPublishAuditLog,
  resolvePublishingEnvironmentLock,
  runDailyPublishingCycle,
} from './dailyPublishingEngine';

const SCHEDULER_JOBS_PATH = path.join(process.cwd(), 'src', 'data', 'scheduler_jobs_store.json');
const SCHEDULER_HISTORY_PATH = path.join(process.cwd(), 'src', 'data', 'scheduler_history_store.json');

export interface CairoDateParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  weekday: number; // 0 = Sun, 1 = Mon, ... 5 = Fri, 6 = Sat
  dateKey: string; // YYYY-MM-DD
  hhmm: string; // HH:mm
}

const WEEKDAY_MAP: Record<string, number> = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
};

const CAIRO_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hour12: false,
});

export function getCairoDateParts(date: Date = new Date()): CairoDateParts {
  const parts = CAIRO_FORMATTER.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) {
    map[p.type] = p.value;
  }
  const year = Number(map.year || 2026);
  const month = Number(map.month || 1);
  const day = Number(map.day || 1);
  let hour = Number(map.hour || 0);
  if (hour === 24) hour = 0;
  const minute = Number(map.minute || 0);
  const second = Number(map.second || 0);
  const weekday = WEEKDAY_MAP[map.weekday || 'Sun'] ?? 0;
  const pad2 = (n: number) => String(n).padStart(2, '0');

  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    weekday,
    dateKey: `${year}-${pad2(month)}-${pad2(day)}`,
    hhmm: `${pad2(hour)}:${pad2(minute)}`,
  };
}

/**
 * Convert an Africa/Cairo wall-clock timestamp to an exact UTC Date, safely handling DST transitions.
 */
export function cairoLocalToUtcDate(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): Date {
  const targetPseudoUtc = Date.UTC(year, month - 1, day, hour, minute, 0, 0);
  // Start with standard Egypt offset UTC+2
  let guessMs = targetPseudoUtc - 2 * 3600_000;

  for (let i = 0; i < 4; i++) {
    const actual = getCairoDateParts(new Date(guessMs));
    const actualPseudoUtc = Date.UTC(
      actual.year,
      actual.month - 1,
      actual.day,
      actual.hour,
      actual.minute,
      0,
      0
    );
    const delta = targetPseudoUtc - actualPseudoUtc;
    if (delta === 0) break;
    guessMs += delta;
  }
  return new Date(guessMs);
}

function addDaysCairo(year: number, month: number, day: number, addDays: number): { year: number; month: number; day: number } {
  const d = new Date(Date.UTC(year, month - 1, day + addDays, 12, 0, 0));
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

export function computeNextRunAtCairo(
  job: Pick<EditorialJobRecord, 'cadence' | 'timeCairo' | 'intervalMinutes'>,
  fromDate: Date = new Date()
): string {
  if (job.cadence === 'interval') {
    const mins = Math.max(1, Number(job.intervalMinutes) || 60);
    return new Date(fromDate.getTime() + mins * 60_000).toISOString();
  }

  const timeStr = job.timeCairo && /^([01]\d|2[0-3]):([0-5]\d)$/.test(job.timeCairo) ? job.timeCairo : '00:05';
  const [targetHour, targetMinute] = timeStr.split(':').map(Number);
  const cairoNow = getCairoDateParts(fromDate);

  if (job.cadence === 'monthly') {
    let candidate = cairoLocalToUtcDate(cairoNow.year, cairoNow.month, 1, targetHour, targetMinute);
    if (candidate.getTime() <= fromDate.getTime()) {
      const nextMonth = cairoNow.month === 12 ? 1 : cairoNow.month + 1;
      const nextYear = cairoNow.month === 12 ? cairoNow.year + 1 : cairoNow.year;
      candidate = cairoLocalToUtcDate(nextYear, nextMonth, 1, targetHour, targetMinute);
    }
    return candidate.toISOString();
  }

  if (job.cadence === 'weekly') {
    let candidate = cairoLocalToUtcDate(cairoNow.year, cairoNow.month, cairoNow.day, targetHour, targetMinute);
    if (candidate.getTime() <= fromDate.getTime()) {
      const shifted = addDaysCairo(cairoNow.year, cairoNow.month, cairoNow.day, 7);
      candidate = cairoLocalToUtcDate(shifted.year, shifted.month, shifted.day, targetHour, targetMinute);
    }
    return candidate.toISOString();
  }

  // Daily / once default
  let candidate = cairoLocalToUtcDate(cairoNow.year, cairoNow.month, cairoNow.day, targetHour, targetMinute);
  if (candidate.getTime() <= fromDate.getTime()) {
    const tomorrow = addDaysCairo(cairoNow.year, cairoNow.month, cairoNow.day, 1);
    candidate = cairoLocalToUtcDate(tomorrow.year, tomorrow.month, tomorrow.day, targetHour, targetMinute);
  }
  return candidate.toISOString();
}

function createDefaultJobs(now = new Date()): EditorialJobRecord[] {
  return [
    {
      id: 'daily_gold_0005',
      nameAr: 'النشر اليومي لتقارير أسعار الذهب (00:05 بتوقيت القاهرة)',
      nameEn: 'Daily Gold Price Reports Publisher (00:05 Cairo)',
      jobType: 'gold_daily',
      cadence: 'daily',
      timeCairo: '00:05',
      timezone: 'Africa/Cairo',
      maxRetries: 3,
      paused: false,
      lastRunAt: null,
      lastSuccessAt: null,
      nextRunAt: computeNextRunAtCairo({ cadence: 'daily', timeCairo: '00:05' }, now),
      lastError: null,
      retryCount: 0,
      lastResultSummary: null,
    },
    {
      id: 'hourly_newsroom_discovery',
      nameAr: 'رصد أخبار الذهب والبنوك المركزية التلقائي (كل ساعة)',
      nameEn: 'Hourly Automated Newsroom Discovery Scan',
      jobType: 'news_discovery',
      cadence: 'interval',
      intervalMinutes: 60,
      timezone: 'Africa/Cairo',
      maxRetries: 2,
      paused: true, // Quiet by default until enabled by admin
      lastRunAt: null,
      lastSuccessAt: null,
      nextRunAt: computeNextRunAtCairo({ cadence: 'interval', intervalMinutes: 60 }, now),
      lastError: null,
      retryCount: 0,
      lastResultSummary: null,
    },
    {
      id: 'daily_publishing_cycle_staggered',
      nameAr: 'دورة النشر الآلي المتكاملة (هدف 20 مقالاً يومياً عبر 5 مسارات بتوقيت القاهرة)',
      nameEn: 'Automated 20/Day Staggered Publishing Cycle (Africa/Cairo)',
      jobType: 'daily_publishing_cycle',
      cadence: 'interval',
      intervalMinutes: 120,
      timezone: 'Africa/Cairo',
      maxRetries: 3,
      paused: false,
      lastRunAt: null,
      lastSuccessAt: null,
      nextRunAt: computeNextRunAtCairo({ cadence: 'interval', intervalMinutes: 120 }, now),
      lastError: null,
      retryCount: 0,
      lastResultSummary: null,
    },
  ];
}

function safeWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmp = `${filePath}.tmp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf-8');
  try {
    fs.renameSync(tmp, filePath);
  } catch {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
    try {
      if (fs.existsSync(tmp)) fs.unlinkSync(tmp);
    } catch {
      // Ignore cleanup
    }
  }
}

function loadJobsFromDisk(): EditorialJobRecord[] {
  const defaults = createDefaultJobs();
  try {
    if (fs.existsSync(SCHEDULER_JOBS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SCHEDULER_JOBS_PATH, 'utf-8'));
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Ensure required system jobs exist if missing
        const merged = [...parsed];
        for (const def of defaults) {
          if (!merged.some((j) => j.id === def.id)) {
            merged.push(def);
          }
        }
        return merged;
      }
    }
  } catch {
    // Fallback to default jobs
  }
  return defaults;
}

function saveJobsToDisk(jobs: EditorialJobRecord[]): void {
  safeWriteJson(SCHEDULER_JOBS_PATH, jobs);
}

function loadHistoryFromDisk(): EditorialJobRun[] {
  try {
    if (fs.existsSync(SCHEDULER_HISTORY_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SCHEDULER_HISTORY_PATH, 'utf-8'));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Empty history
  }
  return [];
}

function saveHistoryToDisk(history: EditorialJobRun[]): void {
  safeWriteJson(SCHEDULER_HISTORY_PATH, history.slice(0, 500));
}

export function getSchedulerJobs(): EditorialJobRecord[] {
  return loadJobsFromDisk();
}

export function getSchedulerHistory(limit = 100): EditorialJobRun[] {
  const list = loadHistoryFromDisk();
  return limit > 0 ? list.slice(0, limit) : list;
}

export function upsertSchedulerJob(
  jobInput: Partial<EditorialJobRecord> & { id?: string },
  actorEmail = 'admin@goldpulselive.com'
): EditorialJobRecord {
  const jobs = loadJobsFromDisk();
  const id =
    jobInput.id && jobInput.id.trim()
      ? jobInput.id.trim()
      : `job_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const idx = jobs.findIndex((j) => j.id === id);
  const existing = idx >= 0 ? jobs[idx] : null;

  const cadence = jobInput.cadence || existing?.cadence || 'daily';
  const timeCairo =
    jobInput.timeCairo !== undefined ? jobInput.timeCairo : existing?.timeCairo || '00:05';
  const intervalMinutes =
    jobInput.intervalMinutes !== undefined
      ? Math.max(1, Number(jobInput.intervalMinutes) || 60)
      : existing?.intervalMinutes;

  const nextRunAt =
    jobInput.nextRunAt && !Number.isNaN(Date.parse(jobInput.nextRunAt))
      ? new Date(jobInput.nextRunAt).toISOString()
      : computeNextRunAtCairo({ cadence, timeCairo, intervalMinutes });

  const record: EditorialJobRecord = {
    id,
    nameAr: String(jobInput.nameAr || existing?.nameAr || 'مهمة جدولة تحريرية').trim(),
    nameEn: String(jobInput.nameEn || existing?.nameEn || 'Editorial Scheduled Job').trim(),
    jobType: jobInput.jobType || existing?.jobType || 'custom_campaign',
    cadence,
    timeCairo,
    intervalMinutes,
    timezone: 'Africa/Cairo',
    windowStartHour: jobInput.windowStartHour ?? existing?.windowStartHour,
    windowEndHour: jobInput.windowEndHour ?? existing?.windowEndHour,
    skipWeekends: jobInput.skipWeekends ?? existing?.skipWeekends ?? false,
    holidaysIso: Array.isArray(jobInput.holidaysIso) ? jobInput.holidaysIso : existing?.holidaysIso || [],
    maxRetries: Math.min(10, Math.max(0, Number(jobInput.maxRetries ?? existing?.maxRetries ?? 3))),
    paused: jobInput.paused !== undefined ? Boolean(jobInput.paused) : existing?.paused ?? false,
    lastRunAt: existing?.lastRunAt ?? null,
    lastSuccessAt: existing?.lastSuccessAt ?? null,
    nextRunAt,
    lastError: existing?.lastError ?? null,
    retryCount: existing?.retryCount ?? 0,
    lastResultSummary: existing?.lastResultSummary ?? null,
  };

  if (idx >= 0) {
    jobs[idx] = record;
  } else {
    jobs.push(record);
  }
  saveJobsToDisk(jobs);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'gold_publishing',
      action: idx >= 0 ? 'update_scheduler_job' : 'create_scheduler_job',
      targetId: id,
      previousValue: existing,
      newValue: record,
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return record;
}

export function togglePauseJob(
  jobId: string,
  paused: boolean,
  actorEmail = 'admin@goldpulselive.com'
): EditorialJobRecord | null {
  const jobs = loadJobsFromDisk();
  const idx = jobs.findIndex((j) => j.id === jobId);
  if (idx < 0) return null;
  const prev = jobs[idx].paused;
  jobs[idx] = { ...jobs[idx], paused: Boolean(paused) };
  saveJobsToDisk(jobs);

  try {
    appendAuditLog({
      actorId: actorEmail,
      actorEmail,
      actorRole: 'Admin',
      module: 'gold_publishing',
      action: paused ? 'pause_scheduler_job' : 'resume_scheduler_job',
      targetId: jobId,
      previousValue: prev,
      newValue: Boolean(paused),
      status: 'success',
    });
  } catch {
    // Non-fatal
  }

  return jobs[idx];
}

function shouldSkipForCalendarWindow(job: EditorialJobRecord, now = new Date()): string | null {
  const cairo = getCairoDateParts(now);
  if (Array.isArray(job.holidaysIso) && job.holidaysIso.includes(cairo.dateKey)) {
    return `holiday_skip:${cairo.dateKey}`;
  }
  if (job.skipWeekends && (cairo.weekday === 5 || cairo.weekday === 6)) {
    return `weekend_skip:${cairo.dateKey}`;
  }
  if (
    typeof job.windowStartHour === 'number' &&
    typeof job.windowEndHour === 'number' &&
    job.windowStartHour >= 0 &&
    job.windowEndHour <= 23
  ) {
    const start = job.windowStartHour;
    const end = job.windowEndHour;
    const inAllowedWindow = start <= end ? cairo.hour >= start && cairo.hour <= end : cairo.hour >= start || cairo.hour <= end;
    if (!inAllowedWindow) {
      return `quiet_window_skip:hour_${cairo.hour}`;
    }
  }
  return null;
}

const runningJobIds = new Set<string>();

export async function triggerSchedulerJobNow(
  jobId: string,
  opts?: {
    fixturePrices?: {
      spotUsd: number;
      updatedAt: string;
      fxRates: Record<string, number>;
      unavailableSlugs?: string[];
    };
    fixtureItems?: any[];
    sourceIds?: string[];
    dateKeyCairo?: string;
    publishStatus?: 'draft' | 'published';
    maxItems?: number;
    dryRun?: boolean;
    force?: boolean;
  },
  actorEmail = 'scheduler@goldpulselive.com'
): Promise<EditorialJobRun> {
  if (runningJobIds.has(jobId)) {
    return {
      id: `run_${Date.now().toString(36)}_skip`,
      jobId,
      startedAt: new Date().toISOString(),
      finishedAt: new Date().toISOString(),
      status: 'skipped',
      createdArticleIds: [],
      skippedKeys: ['already_running'],
      error: null,
    };
  }

  const jobs = loadJobsFromDisk();
  const idx = jobs.findIndex((j) => j.id === jobId);
  if (idx < 0) {
    throw new Error(`Scheduler job not found: ${jobId}`);
  }
  const job = jobs[idx];
  const startedAt = new Date().toISOString();
  runningJobIds.add(jobId);

  try {
    if (!opts?.force) {
      const skipReason = shouldSkipForCalendarWindow(job, new Date());
      if (skipReason) {
        const finishedAt = new Date().toISOString();
        const runRecord: EditorialJobRun = {
          id: `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          jobId,
          startedAt,
          finishedAt,
          status: 'skipped',
          createdArticleIds: [],
          skippedKeys: [skipReason],
          error: null,
        };
        jobs[idx] = {
          ...job,
          lastRunAt: finishedAt,
          nextRunAt: computeNextRunAtCairo(job, new Date()),
          lastResultSummary: `Skipped (${skipReason})`,
        };
        saveJobsToDisk(jobs);
        const history = loadHistoryFromDisk();
        saveHistoryToDisk([runRecord, ...history]);
        return runRecord;
      }
    }

    const createdArticleIds: string[] = [];
    const skippedKeys: string[] = [];
    let summary = '';

    if (job.jobType === 'gold_daily') {
      const res = await generateDailyGoldReports({
        actorEmail,
        publishStatus: opts?.publishStatus || 'draft',
        fixturePrices: opts?.fixturePrices,
        dateKeyCairo: opts?.dateKeyCairo,
      });
      for (const art of res.createdArticles) createdArticleIds.push(art.id);
      for (const s of res.skipped) skippedKeys.push(s.publicationKey || s.reason);
      summary = `Gold daily (${res.dateKeyCairo}): created ${res.createdArticles.length}, skipped ${res.skipped.length}, errors ${res.errors.length}`;
      if (res.errors.length > 0 && res.createdArticles.length === 0 && res.skipped.length === 0) {
        throw new Error(res.errors.join('; '));
      }
    } else if (job.jobType === 'news_discovery') {
      const scan = await runNewsDiscoveryScan({
        sourceIds: Array.isArray(opts?.sourceIds) ? opts.sourceIds : undefined,
        dryRun: opts?.dryRun,
        fixtureItems: opts?.fixtureItems,
        actorEmail,
      });
      if (
        !opts?.fixtureItems &&
        scan.sourcesChecked > 0 &&
        Array.isArray(scan.sourceResults) &&
        scan.sourceResults.length > 0 &&
        scan.sourceResults.every((s) => !s.ok)
      ) {
        throw new Error(
          `All ${scan.sourcesChecked} checked newsroom source(s) failed upstream fetch (${scan.sourceResults
            .map((s) => `${s.sourceId}:${s.error || s.httpStatus}`)
            .join(', ')})`
        );
      }
      summary = `News discovery: ${scan.discoveredCount} items (${scan.verifiedCount} verified, ${scan.awaitingReviewCount} awaiting_review, ${scan.duplicateCount} duplicates)`;
    } else if (job.jobType === 'daily_publishing_cycle') {
      const cycle = await runDailyPublishingCycle({
        actorEmail,
        dateKeyCairo: opts?.dateKeyCairo,
        maxItems: opts?.maxItems ?? 7,
        dryRun: opts?.dryRun,
        fixtureMarket: opts?.fixturePrices,
        fixtureCandidates: opts?.fixtureItems,
      });
      for (const art of cycle.createdInThisCycle) {
        createdArticleIds.push(art.id);
      }
      for (const fail of cycle.failedInThisCycle) {
        skippedKeys.push(`failed_gate:${fail.slug}`);
      }
      if (cycle.deficitReport) {
        for (const r of cycle.deficitReport.deficitReasons) {
          skippedKeys.push(r.slice(0, 120));
        }
      }
      summary = `Daily publishing cycle (${cycle.dateKeyCairo}): created ${cycle.createdInThisCycle.length}, published today ${cycle.publishedTodayTotal}/${cycle.targetDailyQuota}, awaiting_review ${cycle.queuedForReviewTodayTotal}, failed_gate ${cycle.failedInThisCycle.length}`;
    } else {
      summary = `Executed editorial campaign job (${job.jobType})`;
    }

    const finishedAt = new Date().toISOString();
    const runRecord: EditorialJobRun = {
      id: `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      jobId,
      startedAt,
      finishedAt,
      status: 'success',
      createdArticleIds,
      skippedKeys,
      error: null,
    };

    jobs[idx] = {
      ...job,
      lastRunAt: finishedAt,
      lastSuccessAt: finishedAt,
      nextRunAt: computeNextRunAtCairo(job, new Date()),
      lastError: null,
      retryCount: 0,
      lastResultSummary: summary,
    };
    saveJobsToDisk(jobs);

    const history = loadHistoryFromDisk();
    saveHistoryToDisk([runRecord, ...history]);

    try {
      appendAuditLog({
        actorId: actorEmail,
        actorEmail,
        actorRole: 'Admin',
        module: job.jobType === 'news_discovery' ? 'automated_newsroom' : 'gold_publishing',
        action: 'execute_scheduler_job',
        targetId: jobId,
        newValue: {
          status: runRecord.status,
          createdArticleIds,
          skippedKeys,
        },
        status: 'success',
      });
    } catch {
      // Non-fatal
    }

    return runRecord;
  } catch (err: any) {
    const finishedAt = new Date().toISOString();
    const nextRetryCount = (job.retryCount || 0) + 1;
    const withinRetryBudget = nextRetryCount <= (job.maxRetries || 0);
    const backoffMs = Math.min(60, Math.pow(2, nextRetryCount)) * 60_000;
    const nextRunAt = withinRetryBudget
      ? new Date(Date.now() + backoffMs).toISOString()
      : computeNextRunAtCairo(job, new Date());

    const errMsg = String(err?.message || 'job_execution_failed');
    const runRecord: EditorialJobRun = {
      id: `run_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      jobId,
      startedAt,
      finishedAt,
      status: 'failed',
      createdArticleIds: [],
      skippedKeys: [],
      error: errMsg,
    };

    jobs[idx] = {
      ...job,
      lastRunAt: finishedAt,
      nextRunAt,
      lastError: errMsg,
      retryCount: withinRetryBudget ? nextRetryCount : 0,
      lastResultSummary: `Failed: ${errMsg}`,
    };
    saveJobsToDisk(jobs);

    const history = loadHistoryFromDisk();
    saveHistoryToDisk([runRecord, ...history]);
    return runRecord;
  } finally {
    runningJobIds.delete(jobId);
  }
}

function loadAllCmsArticlesForScheduler(): CmsArticleRecord[] {
  const first = listCmsArticles({ page: 1, limit: 200 });
  const all = [...first.items];
  for (let p = 2; p <= first.totalPages; p++) {
    all.push(...listCmsArticles({ page: p, limit: 200 }).items);
  }
  return all;
}

/**
 * Transition due status === 'scheduled' CMS articles (scheduledAt <= now) ONLY if they pass
 * all 10 stages of the Quality Gate AND respect the Production Auto-Publish lock.
 */
export function processDueScheduledCmsArticles(
  actorEmail = 'scheduler@goldpulselive.com',
  opts?: { overrideNodeEnv?: string; overrideAllowProdEnv?: string }
): {
  publishedIds: string[];
  heldForReviewIds: string[];
  failedGateIds: string[];
} {
  const allArticles = loadAllCmsArticlesForScheduler();
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const cairoInfo = getCairoDateTimeInfo(new Date(nowMs));
  const envLock = resolvePublishingEnvironmentLock({
    overrideNodeEnv: opts?.overrideNodeEnv,
    overrideAllowProdEnv: opts?.overrideAllowProdEnv,
  });

  const publishedIds: string[] = [];
  const heldForReviewIds: string[] = [];
  const failedGateIds: string[] = [];

  for (const art of allArticles) {
    if (art.status !== 'scheduled' || !art.scheduledAt) continue;
    const schedMs = Date.parse(art.scheduledAt);
    if (Number.isNaN(schedMs) || schedMs > nowMs) continue;

    const tenGate = evaluateTenStageQualityGate(art, { existingArticles: allArticles });
    const legacyGate = evaluateArticleQualityGate(art, allArticles);

    if (!tenGate.passed || !legacyGate.passed) {
      const combinedReasons = Array.from(new Set([...tenGate.reasons, ...legacyGate.issues]));
      const failedGates: TenStageGateKey[] =
        tenGate.failedGates.length > 0 ? tenGate.failedGates : ['language_quality'];
      updateCmsArticle(
        art.id,
        {
          status: 'awaiting_review',
          tenStageGate: tenGate,
          qualityChecks: {
            passed: false,
            score: tenGate.overallScore,
            duplicateScore: legacyGate.duplicateScore,
            issues: combinedReasons,
          },
          reviewerNote: `Scheduled auto-publish blocked by 10-stage Quality Gate (${failedGates.join(', ')}): ${combinedReasons.join('; ')}`,
        },
        actorEmail
      );
      recordFailedGateItem({
        bucket: art.publishingBucket || 'gold_silver_news',
        dateKeyCairo: cairoInfo.dateKeyCairo,
        publicationKey: art.publicationKey || `scheduled:${art.id}`,
        title: art.title,
        slug: art.slug,
        stage: failedGates[0] || 'scheduled_gate_check',
        failedGates,
        reasons: combinedReasons,
        payloadSnapshot: { ...art, tenStageGate: tenGate },
      });
      failedGateIds.push(art.id);
      continue;
    }

    if (!envLock.effectiveAutoPublishAllowed) {
      updateCmsArticle(
        art.id,
        {
          status: 'awaiting_review',
          tenStageGate: tenGate,
          qualityChecks: {
            passed: true,
            score: tenGate.overallScore,
            duplicateScore: legacyGate.duplicateScore,
            issues: [],
          },
          reviewerNote: envLock.lockReason,
        },
        actorEmail
      );
      heldForReviewIds.push(art.id);
      continue;
    }

    const published = updateCmsArticle(
      art.id,
      {
        status: 'published',
        publishedAt: art.publishedAt || nowIso,
        tenStageGate: tenGate,
        qualityChecks: {
          passed: true,
          score: tenGate.overallScore,
          duplicateScore: legacyGate.duplicateScore,
          issues: [],
        },
        reviewerNote: `Scheduled article auto-published after passing 10/10 Quality Gates (${tenGate.overallScore}/100).`,
      },
      actorEmail
    );
    if (published) {
      publishedIds.push(published.id);
      const gateMap = {} as Record<TenStageGateKey, boolean>;
      for (const ch of tenGate.checks) gateMap[ch.key] = ch.passed;
      recordPublishAuditLog({
        articleId: published.id,
        publicationKey: published.publicationKey || `scheduled:${published.id}`,
        slug: published.slug,
        title: published.title,
        bucket: published.publishingBucket || 'gold_silver_news',
        status: 'published',
        schemaType: published.schemaType || 'NewsArticle',
        dateKeyCairo: cairoInfo.dateKeyCairo,
        cairoTimestamp: cairoInfo.cairoTimestamp,
        publishedAt: published.publishedAt || nowIso,
        sourceUrls: (published.sourceReferences || []).map((r) => r.url),
        sourceNames: (published.sourceReferences || []).map((r) => r.name),
        aiModelUsed: 'scheduled-cms-release',
        aiProviderUsed: 'cms_scheduler',
        tenGateScorecard: {
          passed: true,
          passedCount: 10,
          overallScore: tenGate.overallScore,
          gateResults: gateMap,
        },
        environmentMode: envLock.isProduction ? 'production' : 'local',
      });
    }
  }

  return { publishedIds, heldForReviewIds, failedGateIds };
}

/**
 * Recover any unpaused jobs that fell due while the server was offline,
 * and process any due scheduled CMS articles through the 10-stage Quality Gate.
 * Delegates to idempotent job handlers so repeated recovery never produces duplicate articles.
 */
export async function recoverDueJobsOnBoot(opts?: {
  actorEmail?: string;
  fixturePrices?: {
    spotUsd: number;
    updatedAt: string;
    fxRates: Record<string, number>;
    unavailableSlugs?: string[];
  };
  fixtureItems?: any[];
}): Promise<EditorialJobRun[]> {
  try {
    processDueScheduledCmsArticles(opts?.actorEmail || 'scheduler@goldpulselive.com');
  } catch {
    // Non-fatal
  }

  const jobs = loadJobsFromDisk();
  const nowMs = Date.now();
  const results: EditorialJobRun[] = [];

  for (const job of jobs) {
    if (job.paused) continue;
    const nextRunMs = Date.parse(job.nextRunAt || '');
    const isDue = !Number.isNaN(nextRunMs) && nextRunMs <= nowMs;
    if (isDue) {
      const run = await triggerSchedulerJobNow(
        job.id,
        {
          fixturePrices: opts?.fixturePrices,
          fixtureItems: opts?.fixtureItems,
          force: true,
        },
        opts?.actorEmail || 'scheduler-recovery@goldpulselive.com'
      );
      results.push(run);
    }
  }
  return results;
}

let schedulerIntervalHandle: ReturnType<typeof setInterval> | null = null;
let schedulerBootTimer: ReturnType<typeof setTimeout> | null = null;

export function startEditorialScheduler(tickMs = 60_000): void {
  if (schedulerIntervalHandle) return;
  const interval = Math.max(5_000, tickMs);
  schedulerBootTimer = setTimeout(() => {
    void recoverDueJobsOnBoot().catch(() => {});
  }, 1500);
  if (typeof schedulerBootTimer.unref === 'function') {
    schedulerBootTimer.unref();
  }
  schedulerIntervalHandle = setInterval(() => {
    void recoverDueJobsOnBoot().catch(() => {});
  }, interval);
  if (typeof schedulerIntervalHandle.unref === 'function') {
    schedulerIntervalHandle.unref();
  }
}

export function stopEditorialScheduler(): void {
  if (schedulerBootTimer) {
    clearTimeout(schedulerBootTimer);
    schedulerBootTimer = null;
  }
  if (schedulerIntervalHandle) {
    clearInterval(schedulerIntervalHandle);
    schedulerIntervalHandle = null;
  }
}
