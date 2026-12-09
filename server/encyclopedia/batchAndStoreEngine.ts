import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  EncyclopediaArticle,
  EncyclopediaArticleStatus,
  EncyclopediaBatchJob,
  EncyclopediaTopicIdea,
} from './types';
import {
  ENCYCLOPEDIA_CATEGORIES_14,
  detectTopicCannibalization,
  ensureTopicsAndPlanInitialized,
  getAllTopics,
  normalizeArabicSeoTerm,
  safeWriteEncyclopediaJson,
  saveTopicsStore,
} from './taxonomyAndTopics';
import {
  ensureCategoryFallbackImages,
  loadImagesStore,
  saveImagesStore,
} from './smartImageLibrary';
import {
  generateEncyclopediaArticleFromTopic,
  regenerateEncyclopediaArticlePart,
} from './articleGenerator';
import {
  computeWord3GramJaccard,
  countArticleWords,
  evaluateEncyclopediaArticleGate,
  extractArticlePlainText,
} from './qualityAndFactGate';
import { computeJaccard3Gram } from '../masterAdmin/automatedNewsroom';

const DATA_DIR = path.join(process.cwd(), 'src', 'data');
export const ARTICLES_STORE_PATH = path.join(DATA_DIR, 'encyclopedia_articles_store.json');
export const BATCHES_STORE_PATH = path.join(DATA_DIR, 'encyclopedia_batches_store.json');

let cachedArticles: EncyclopediaArticle[] | null = null;
let cachedBatches: EncyclopediaBatchJob[] | null = null;
let activeWorkerPromise: Promise<void> | null = null;
let schedulerHandle: ReturnType<typeof setInterval> | null = null;
const pausedBatchIds = new Set<string>();

type EncyclopediaPublishedListener = (article: EncyclopediaArticle, meta?: { actorEmail?: string; source?: string }) => void;
const encyclopediaPublishedListeners: EncyclopediaPublishedListener[] = [];

export function registerEncyclopediaPublishedListener(listener: EncyclopediaPublishedListener): () => void {
  encyclopediaPublishedListeners.push(listener);
  return () => {
    const idx = encyclopediaPublishedListeners.indexOf(listener);
    if (idx !== -1) encyclopediaPublishedListeners.splice(idx, 1);
  };
}

function notifyEncyclopediaPublished(article: EncyclopediaArticle, meta?: { actorEmail?: string; source?: string }) {
  for (const listener of encyclopediaPublishedListeners) {
    try {
      listener(article, meta);
    } catch (e) {
      console.error('[encyclopedia] publish listener failed', e);
    }
  }
}

export function loadArticlesStore(): EncyclopediaArticle[] {
  if (cachedArticles) return cachedArticles;
  try {
    if (fs.existsSync(ARTICLES_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(ARTICLES_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        cachedArticles = parsed;
        return cachedArticles;
      }
    }
  } catch {
    // Fallback to empty array
  }
  cachedArticles = [];
  return cachedArticles;
}

export function saveArticlesStore(articles: EncyclopediaArticle[]): void {
  cachedArticles = articles;
  safeWriteEncyclopediaJson(ARTICLES_STORE_PATH, articles);
}

export function loadBatchesStore(): EncyclopediaBatchJob[] {
  if (cachedBatches) return cachedBatches;
  try {
    if (fs.existsSync(BATCHES_STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(BATCHES_STORE_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        cachedBatches = parsed;
        return cachedBatches;
      }
    }
  } catch {
    // Fallback to empty array
  }
  cachedBatches = [];
  return cachedBatches;
}

export function saveBatchesStore(batches: EncyclopediaBatchJob[]): void {
  cachedBatches = batches;
  safeWriteEncyclopediaJson(BATCHES_STORE_PATH, batches);
}

export function reloadEncyclopediaStoresFromDisk(): void {
  cachedArticles = null;
  cachedBatches = null;
  loadArticlesStore();
  loadBatchesStore();
}

export function getEncyclopediaOverviewStats() {
  const { topics, plan } = ensureTopicsAndPlanInitialized();
  const articles = loadArticlesStore();
  const images = loadImagesStore();
  const batches = loadBatchesStore();

  const statusCounts: Record<EncyclopediaArticleStatus, number> = {
    Idea: topics.filter((t) => t.status === 'Idea').length,
    Draft: 0,
    'Quality Review': 0,
    Approved: 0,
    Scheduled: 0,
    Published: 0,
  };
  for (const a of articles) {
    if (statusCounts[a.status] !== undefined) {
      statusCounts[a.status]++;
    }
  }

  const categoryBreakdown = ENCYCLOPEDIA_CATEGORIES_14.map((cat) => {
    const catArticles = articles.filter((a) => a.categoryId === cat.id);
    const publishedCount = catArticles.filter((a) => a.status === 'Published').length;
    const draftCount = catArticles.filter((a) => a.status === 'Draft').length;
    const topicsRemaining = topics.filter((t) => t.categoryId === cat.id && t.status === 'Idea').length;
    return {
      categoryId: cat.id,
      slug: cat.slug,
      nameAr: cat.nameAr,
      nameEn: cat.nameEn,
      totalArticles: catArticles.length,
      publishedCount,
      draftCount,
      topicsRemaining,
      plannedTarget1000:
        plan.categoryTotals.find((c) => c.categoryId === cat.id)?.plannedTotal1000 || 71,
      pilotWave1Target:
        plan.categoryTotals.find((c) => c.categoryId === cat.id)?.pilotWave1Count || 14,
    };
  });

  const needsUpdateCount = articles.filter((a) => a.needsUpdateReview).length;

  return {
    totalCategories: ENCYCLOPEDIA_CATEGORIES_14.length,
    totalSubCategories: ENCYCLOPEDIA_CATEGORIES_14.reduce((s, c) => s + c.subCategories.length, 0),
    totalTopicsCount: topics.length,
    totalArticlesCount: articles.length,
    totalImagesCount: images.length,
    needsUpdateCount,
    statusCounts,
    categoryBreakdown,
    activeBatches: batches.filter((b) => b.status === 'running' || b.status === 'queued'),
    recentBatches: batches.slice(-15).reverse(),
    plan,
    autoPublishLocked: true, // Strictly enforced: new articles always Draft
  };
}

export function createEncyclopediaBatchJob(opts: {
  categoryId: string; // 'all' or valid categoryId
  subCategoryId?: string | null;
  count: number;
  waveNumber?: number | null;
  actorEmail: string;
}): { batch: EncyclopediaBatchJob; selectedCount: number; skippedDuplicates: number } {
  const topics = getAllTopics();
  const articles = loadArticlesStore();
  const batches = loadBatchesStore();
  const count = Math.max(1, Math.min(250, Math.round(Number(opts.count) || 10)));

  const candidateTopics = topics.filter((t) => {
    if (t.status !== 'Idea' || t.articleId) return false;
    if (opts.categoryId !== 'all' && t.categoryId !== opts.categoryId) return false;
    if (opts.subCategoryId && t.subCategoryId !== opts.subCategoryId) return false;
    if (opts.waveNumber && t.priorityWave !== opts.waveNumber) return false;
    return true;
  });

  const selectedIds: string[] = [];
  const skippedDuplicates: Array<{ topicId: string; reason: string }> = [];

  if (opts.categoryId === 'all') {
    // Round-robin balanced distribution across all 14 categories
    const byCat = new Map<string, EncyclopediaTopicIdea[]>();
    for (const c of ENCYCLOPEDIA_CATEGORIES_14) {
      byCat.set(
        c.id,
        candidateTopics.filter((t) => t.categoryId === c.id)
      );
    }
    let addedInRound = true;
    while (selectedIds.length < count && addedInRound) {
      addedInRound = false;
      for (const c of ENCYCLOPEDIA_CATEGORIES_14) {
        if (selectedIds.length >= count) break;
        const pool = byCat.get(c.id) || [];
        while (pool.length > 0) {
          const next = pool.shift()!;
          const check = detectTopicCannibalization(next, articles, []);
          next.cannibalizationCheck = check;
          if (!check.passed) {
            skippedDuplicates.push({
              topicId: next.id,
              reason: check.reasonAr || 'تداخل كلمات مفتاحية',
            });
            continue;
          }
          selectedIds.push(next.id);
          next.status = 'Assigned';
          addedInRound = true;
          break;
        }
      }
    }
  } else {
    for (const next of candidateTopics) {
      if (selectedIds.length >= count) break;
      const check = detectTopicCannibalization(next, articles, []);
      next.cannibalizationCheck = check;
      if (!check.passed) {
        skippedDuplicates.push({
          topicId: next.id,
          reason: check.reasonAr || 'تداخل كلمات مفتاحية',
        });
        continue;
      }
      selectedIds.push(next.id);
      next.status = 'Assigned';
    }
  }

  saveTopicsStore(topics);

  const nowIso = new Date().toISOString();
  const batch: EncyclopediaBatchJob = {
    id: `enc_batch_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
    categoryId: opts.categoryId,
    subCategoryId: opts.subCategoryId || null,
    waveNumber: opts.waveNumber || null,
    requestedCount: count,
    status: 'queued',
    createdBy: opts.actorEmail,
    targetTopicIds: selectedIds,
    processedTopicIds: [],
    createdArticleIds: [],
    skippedDuplicates,
    failedTopics: [],
    resourceTelemetry: {
      totalLatencyMs: 0,
      avgLatencyMs: 0,
      peakRssMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
      ollamaCount: 0,
      fallbackCount: 0,
    },
    startedAt: nowIso,
    updatedAt: nowIso,
    completedAt: null,
  };

  batches.push(batch);
  saveBatchesStore(batches);
  return { batch, selectedCount: selectedIds.length, skippedDuplicates: skippedDuplicates.length };
}

export async function executeBatchCheckpointWorker(
  batchId: string,
  opts?: { stopAfterNewItems?: number }
): Promise<EncyclopediaBatchJob> {
  const run = async (): Promise<EncyclopediaBatchJob> => {
    const batches = loadBatchesStore();
    const batch = batches.find((b) => b.id === batchId);
    if (!batch) throw new Error(`Batch not found: ${batchId}`);

    pausedBatchIds.delete(batchId);
    batch.status = 'running';
    batch.updatedAt = new Date().toISOString();
    saveBatchesStore(batches);

    const topics = getAllTopics();
    const articles = loadArticlesStore();
    let processedThisRun = 0;

    for (const topicId of batch.targetTopicIds) {
      if (pausedBatchIds.has(batchId)) {
        batch.status = 'paused';
        batch.updatedAt = new Date().toISOString();
        saveBatchesStore(batches);
        return batch;
      }
      if (
        typeof opts?.stopAfterNewItems === 'number' &&
        processedThisRun >= opts.stopAfterNewItems
      ) {
        // Explicit simulated interruption checkpoint pause (keeps status: 'running' when testing crash recovery if requested)
        batch.updatedAt = new Date().toISOString();
        saveBatchesStore(batches);
        return batch;
      }

      if (batch.processedTopicIds.includes(topicId)) continue;

      const topic = topics.find((t) => t.id === topicId);
      if (!topic) {
        batch.failedTopics.push({ topicId, error: 'Topic not found in topic store' });
        batch.processedTopicIds.push(topicId);
        saveBatchesStore(batches);
        continue;
      }

      // Guard against duplicate generation even across restarts/resumes
      const alreadyExists = articles.find((a) => a.topicId === topic.id || a.slug === topic.slug);
      if (alreadyExists) {
        topic.status = 'Generated';
        topic.articleId = alreadyExists.id;
        batch.processedTopicIds.push(topicId);
        batch.skippedDuplicates.push({
          topicId,
          reason: `المقال موجود مسبقاً (${alreadyExists.id}) — منع التكرار عند الاستئناف.`,
        });
        saveTopicsStore(topics);
        saveBatchesStore(batches);
        continue;
      }

      try {
        const article = await generateEncyclopediaArticleFromTopic(topic, articles, batch.id);
        // Double enforcement: status ALWAYS Draft
        article.status = 'Draft';
        article.publishedAt = null;

        articles.push(article);
        topic.status = 'Generated';
        topic.articleId = article.id;

        batch.processedTopicIds.push(topicId);
        batch.createdArticleIds.push(article.id);
        batch.resourceTelemetry.totalLatencyMs += article.generationMeta.generationLatencyMs;
        const createdCount = batch.createdArticleIds.length;
        batch.resourceTelemetry.avgLatencyMs = Math.round(
          batch.resourceTelemetry.totalLatencyMs / Math.max(1, createdCount)
        );
        const rssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
        if (rssMb > batch.resourceTelemetry.peakRssMb) {
          batch.resourceTelemetry.peakRssMb = rssMb;
        }
        if (article.generationMeta.providerUsed === 'ollama') {
          batch.resourceTelemetry.ollamaCount++;
        } else {
          batch.resourceTelemetry.fallbackCount++;
        }
        batch.updatedAt = new Date().toISOString();

        // Atomic per-article checkpoint write for crash-safe resumption
        saveArticlesStore(articles);
        saveTopicsStore(topics);
        saveBatchesStore(batches);
        processedThisRun++;
      } catch (err: any) {
        batch.failedTopics.push({ topicId, error: err?.message || 'Generation error' });
        batch.processedTopicIds.push(topicId);
        batch.updatedAt = new Date().toISOString();
        saveBatchesStore(batches);
      }
    }

    batch.status = 'completed';
    batch.completedAt = new Date().toISOString();
    batch.updatedAt = batch.completedAt;
    saveBatchesStore(batches);
    return batch;
  };

  const chained = (activeWorkerPromise || Promise.resolve()).then(() => run());
  let finalResult!: EncyclopediaBatchJob;
  activeWorkerPromise = chained
    .then((b) => {
      finalResult = b;
    })
    .catch(() => {
      // Errors captured inside batch job
    });
  await chained;
  return finalResult;
}

export function triggerBatchBackground(batchId: string): void {
  setImmediate(() => {
    void executeBatchCheckpointWorker(batchId).catch((err) => {
      console.error('[EncyclopediaBatchWorker] Error:', err?.message || err);
    });
  });
}

export function pauseBatchJob(batchId: string): EncyclopediaBatchJob | null {
  const batches = loadBatchesStore();
  const batch = batches.find((b) => b.id === batchId);
  if (!batch) return null;
  pausedBatchIds.add(batchId);
  batch.status = 'paused';
  batch.updatedAt = new Date().toISOString();
  saveBatchesStore(batches);
  return batch;
}

export async function resumeInterruptedBatches(): Promise<string[]> {
  const batches = loadBatchesStore();
  const interrupted = batches.filter((b) => b.status === 'running' || b.status === 'queued');
  const resumedIds: string[] = [];
  for (const b of interrupted) {
    resumedIds.push(b.id);
    await executeBatchCheckpointWorker(b.id);
  }
  return resumedIds;
}

export function updateEncyclopediaArticleFields(
  articleId: string,
  patch: Partial<
    Pick<
      EncyclopediaArticle,
      | 'title'
      | 'introduction'
      | 'sections'
      | 'examples'
      | 'faqs'
      | 'conclusion'
      | 'metaTitle'
      | 'metaDescription'
      | 'focusKeyword'
      | 'heroImageId'
      | 'imageAltText'
      | 'reviewerNotes'
      | 'needsUpdateReview'
      | 'updateReviewReason'
    >
  >
): EncyclopediaArticle {
  const articles = loadArticlesStore();
  const idx = articles.findIndex((a) => a.id === articleId);
  if (idx < 0) throw new Error('المقال غير موجود في الموسوعة.');

  const current = articles[idx];
  const updated: EncyclopediaArticle = {
    ...current,
    ...patch,
    updatedAt: new Date().toISOString(),
  };

  const images = loadImagesStore();
  if (patch.heroImageId && patch.heroImageId !== current.heroImageId) {
    const newImg = images.find((i) => i.id === patch.heroImageId);
    if (!newImg) throw new Error('الصورة المختارة غير مسجلة في مكتبة الصور.');
    updated.heroWebpUrl = newImg.heroWebpUrl;
    updated.heroAvifUrl = newImg.heroAvifUrl;
    updated.thumbWebpUrl = newImg.thumbWebpUrl;
    updated.thumbAvifUrl = newImg.thumbAvifUrl;
    updated.imageAltText = patch.imageAltText || newImg.altTextAr;
    updated.imageAttribution = newImg.attribution;
    updated.imageLicense = newImg.license;
    newImg.usageHistory.push({
      articleId: updated.id,
      categoryId: updated.categoryId,
      usedAt: new Date().toISOString(),
    });
    saveImagesStore(images);
  }

  updated.wordCount = countArticleWords(updated);
  updated.readingTimeMinutes = Math.max(4, Math.ceil(updated.wordCount / 180));
  updated.lastReviewedAt = updated.updatedAt.split('T')[0];

  const heroAsset = images.find((i) => i.id === updated.heroImageId) || null;
  updated.qualityReport = evaluateEncyclopediaArticleGate(updated, articles, heroAsset);

  articles[idx] = updated;
  saveArticlesStore(articles);
  return updated;
}

export async function regenerateArticlePartAndSave(
  articleId: string,
  part: 'intro' | 'section' | 'examples' | 'faq' | 'conclusion' | 'seo_metadata',
  sectionIndex = 0
): Promise<EncyclopediaArticle> {
  const articles = loadArticlesStore();
  const idx = articles.findIndex((a) => a.id === articleId);
  if (idx < 0) throw new Error('المقال غير موجود في الموسوعة.');

  const regenerated = await regenerateEncyclopediaArticlePart(
    articles[idx],
    part,
    articles,
    sectionIndex
  );
  articles[idx] = regenerated;
  saveArticlesStore(articles);
  return regenerated;
}

export function transitionEncyclopediaArticleStatus(
  articleId: string,
  nextStatus: EncyclopediaArticleStatus,
  opts: { actorEmail: string; scheduledPublishAt?: string | null; reviewerNotes?: string }
): EncyclopediaArticle {
  const articles = loadArticlesStore();
  const idx = articles.findIndex((a) => a.id === articleId);
  if (idx < 0) throw new Error('المقال غير موجود في الموسوعة.');

  const art = articles[idx];
  const images = loadImagesStore();
  const heroAsset = images.find((i) => i.id === art.heroImageId) || null;

  // Re-run Quality & Factual Gate before any approval/scheduling/publishing
  art.qualityReport = evaluateEncyclopediaArticleGate(art, articles, heroAsset);

  if (nextStatus === 'Approved' || nextStatus === 'Scheduled' || nextStatus === 'Published') {
    if (!art.qualityReport.canApproveOrPublish) {
      throw new Error(
        `لا يمكن اعتماد أو نشر المقال لعدم اجتياز بوابة الحقائق والجودة: ${art.qualityReport.blockingReasonsAr.join(' | ')}`
      );
    }
  }

  const nowIso = new Date().toISOString();
  if (nextStatus === 'Scheduled') {
    const schedMs = opts.scheduledPublishAt ? Date.parse(opts.scheduledPublishAt) : NaN;
    if (!Number.isFinite(schedMs)) {
      throw new Error('يلزم تحديد تاريخ جدولة صالح بصيغة ISO للنشر المجدول.');
    }
    art.scheduledPublishAt = new Date(schedMs).toISOString();
  }

  if (nextStatus === 'Approved') {
    art.approvedBy = opts.actorEmail;
    art.approvedAt = nowIso;
  }

  if (nextStatus === 'Published') {
    if (!art.approvedBy) {
      art.approvedBy = opts.actorEmail;
      art.approvedAt = nowIso;
    }
    art.publishedAt = art.publishedAt || nowIso;
  } else if (nextStatus === 'Draft' || nextStatus === 'Quality Review') {
    art.publishedAt = null;
    art.scheduledPublishAt = null;
  }

  const prevStatus = art.status;
  art.status = nextStatus;
  if (typeof opts.reviewerNotes === 'string') {
    art.reviewerNotes = opts.reviewerNotes;
  }
  art.updatedAt = nowIso;
  articles[idx] = art;
  saveArticlesStore(articles);
  if (prevStatus !== 'Published' && nextStatus === 'Published') {
    notifyEncyclopediaPublished(art, { actorEmail: opts.actorEmail, source: 'encyclopedia_status_update' });
  }
  return art;
}

export function processScheduledEncyclopediaArticles(): number {
  const articles = loadArticlesStore();
  const nowMs = Date.now();
  let publishedCount = 0;
  const newlyPublished: EncyclopediaArticle[] = [];

  for (let i = 0; i < articles.length; i++) {
    const art = articles[i];
    // Strict safety: ONLY transition explicitly admin-Scheduled articles that pass Quality & Factual Gate
    if (
      art.status === 'Scheduled' &&
      art.scheduledPublishAt &&
      Date.parse(art.scheduledPublishAt) <= nowMs &&
      art.qualityReport?.canApproveOrPublish === true
    ) {
      art.status = 'Published';
      art.publishedAt = new Date().toISOString();
      art.updatedAt = art.publishedAt;
      publishedCount++;
      newlyPublished.push(art);
    }
  }

  if (publishedCount > 0) {
    saveArticlesStore(articles);
    for (const art of newlyPublished) {
      notifyEncyclopediaPublished(art, { source: 'encyclopedia_scheduled_publish' });
    }
  }
  return publishedCount;
}

export function scanEncyclopediaSimilarityPairs(threshold = 0.25) {
  const articles = loadArticlesStore();
  const normTexts = articles.map((a) => ({
    id: a.id,
    slug: a.slug,
    title: a.title,
    categoryId: a.categoryId,
    text: extractArticlePlainText(a),
  }));

  const flaggedPairs: Array<{
    articleAId: string;
    articleASlug: string;
    articleATitle: string;
    articleBId: string;
    articleBSlug: string;
    articleBTitle: string;
    similarity: number;
  }> = [];

  let sumMax = 0;
  let globalMax = 0;

  for (let i = 0; i < normTexts.length; i++) {
    let rowMax = 0;
    for (let j = i + 1; j < normTexts.length; j++) {
      const sim = computeWord3GramJaccard(normTexts[i].text, normTexts[j].text);
      if (sim > rowMax) rowMax = sim;
      if (sim > globalMax) globalMax = sim;
      if (sim >= threshold) {
        flaggedPairs.push({
          articleAId: normTexts[i].id,
          articleASlug: normTexts[i].slug,
          articleATitle: normTexts[i].title,
          articleBId: normTexts[j].id,
          articleBSlug: normTexts[j].slug,
          articleBTitle: normTexts[j].title,
          similarity: Number(sim.toFixed(3)),
        });
      }
    }
    sumMax += rowMax;
  }

  return {
    totalArticlesScanned: articles.length,
    threshold,
    globalMaxSimilarity: Number(globalMax.toFixed(3)),
    avgPairwiseMax: articles.length > 0 ? Number((sumMax / articles.length).toFixed(3)) : 0,
    flaggedPairsCount: flaggedPairs.length,
    flaggedPairs: flaggedPairs.sort((a, b) => b.similarity - a.similarity).slice(0, 50),
  };
}

export function refreshNeedsUpdateTracker(maxAgeDays = 90): {
  flaggedCount: number;
  items: Array<{ id: string; slug: string; title: string; lastReviewedAt: string; reason: string }>;
} {
  const articles = loadArticlesStore();
  const cutoffMs = Date.now() - maxAgeDays * 86_400_000;
  let changed = false;
  const items: Array<{ id: string; slug: string; title: string; lastReviewedAt: string; reason: string }> = [];

  for (const art of articles) {
    const revMs = Date.parse(art.lastReviewedAt || art.createdAt);
    const staleMutable = art.requiresMutableFactsReview && Number.isFinite(revMs) && revMs < cutoffMs;
    if (staleMutable && !art.needsUpdateReview) {
      art.needsUpdateReview = true;
      art.updateReviewReason = `تجاوزت المراجعة أكثر من ${maxAgeDays} يوماً لموضوع يحتوي على معطيات متغيرة.`;
      changed = true;
    }
    if (art.needsUpdateReview || staleMutable) {
      items.push({
        id: art.id,
        slug: art.slug,
        title: art.title,
        lastReviewedAt: art.lastReviewedAt,
        reason: art.updateReviewReason || 'تحديث دوري مجدول للمحتوى الدائم.',
      });
    }
  }

  if (changed) saveArticlesStore(articles);
  return { flaggedCount: items.length, items };
}

export async function initEncyclopediaSubsystem(): Promise<void> {
  ensureTopicsAndPlanInitialized();
  await ensureCategoryFallbackImages();
  loadArticlesStore();
  loadBatchesStore();

  // Periodically check ONLY admin-scheduled articles (never auto-publish Drafts)
  if (!schedulerHandle) {
    schedulerHandle = setInterval(() => {
      try {
        processScheduledEncyclopediaArticles();
      } catch {
        // Non-blocking
      }
    }, 5 * 60_000);
    if (typeof schedulerHandle.unref === 'function') {
      schedulerHandle.unref();
    }
  }

  // Resume any unfinished batch left running before app restart
  setImmediate(() => {
    void resumeInterruptedBatches().catch((err) => {
      console.error('[EncyclopediaInit] Resume error:', err?.message || err);
    });
  });
}
