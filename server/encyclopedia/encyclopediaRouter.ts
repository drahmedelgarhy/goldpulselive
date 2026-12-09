import { Router, type Request, type Response } from 'express';
import { requirePermission } from '../masterAdmin/rbacMiddleware';
import { appendAuditLog } from '../masterAdmin/auditAndVersioning';
import {
  ENCYCLOPEDIA_CATEGORIES_14,
  detectTopicCannibalization,
  getAllTopics,
  getCategoryByIdOrSlug,
} from './taxonomyAndTopics';
import {
  computeImageMatchingScore,
  loadImagesStore,
} from './smartImageLibrary';
import {
  ensureSeoKeywordDatabase,
  getSeoKeywordsStats,
} from './seoKeywordsEngine';
import {
  createEncyclopediaBatchJob,
  getEncyclopediaOverviewStats,
  loadArticlesStore,
  loadBatchesStore,
  pauseBatchJob,
  refreshNeedsUpdateTracker,
  regenerateArticlePartAndSave,
  scanEncyclopediaSimilarityPairs,
  transitionEncyclopediaArticleStatus,
  triggerBatchBackground,
  updateEncyclopediaArticleFields,
} from './batchAndStoreEngine';
import type { EncyclopediaArticleStatus } from './types';

function getActorEmail(req: Request): string {
  return req.adminActor?.email || req.user?.email || 'admin@goldpulselive.com';
}

export const publicEncyclopediaRouter = Router();
export const adminEncyclopediaRouter = Router();

// ============================================================================
// 1. PUBLIC ENCYCLOPEDIA ENDPOINTS (Strictly Published & Gate-Verified ONLY)
// ============================================================================

publicEncyclopediaRouter.get('/categories', (_req: Request, res: Response) => {
  const articles = loadArticlesStore().filter(
    (a) => a.status === 'Published' && a.qualityReport?.canApproveOrPublish === true
  );
  const categories = ENCYCLOPEDIA_CATEGORIES_14.map((cat) => {
    const catPub = articles.filter((a) => a.categoryId === cat.id);
    return {
      ...cat,
      publishedCount: catPub.length,
      indexable: catPub.length > 0,
      subCategories: cat.subCategories.map((sub) => ({
        ...sub,
        publishedCount: catPub.filter((a) => a.subCategoryId === sub.id).length,
      })),
    };
  });

  return res.json({
    success: true,
    totalPublishedArticles: articles.length,
    categories,
  });
});

publicEncyclopediaRouter.get('/articles', (req: Request, res: Response) => {
  const categoryIdOrSlug = String(req.query.category || '').trim().toLowerCase();
  const subCategoryIdOrSlug = String(req.query.subCategory || '').trim().toLowerCase();
  const difficulty = String(req.query.difficulty || '').trim().toLowerCase();
  const q = String(req.query.q || '').trim().toLowerCase();
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(60, Math.max(1, Number(req.query.limit) || 18));

  const resolvedCat = categoryIdOrSlug ? getCategoryByIdOrSlug(categoryIdOrSlug) : undefined;
  let list = loadArticlesStore().filter(
    (a) => a.status === 'Published' && a.qualityReport?.canApproveOrPublish === true
  );

  if (categoryIdOrSlug) {
    list = list.filter(
      (a) => a.categoryId.toLowerCase() === (resolvedCat?.id || categoryIdOrSlug)
    );
  }
  if (subCategoryIdOrSlug) {
    list = list.filter((a) => a.subCategoryId.toLowerCase().includes(subCategoryIdOrSlug));
  }
  if (difficulty && difficulty !== 'all') {
    list = list.filter((a) => a.difficultyLevel === difficulty);
  }
  if (q) {
    list = list.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        a.introduction.toLowerCase().includes(q) ||
        a.focusKeyword.toLowerCase().includes(q)
    );
  }

  list = [...list].sort(
    (a, b) => Date.parse(b.publishedAt || b.createdAt) - Date.parse(a.publishedAt || a.createdAt)
  );
  const total = list.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const paged = list.slice((page - 1) * limit, page * limit).map((a) => ({
    id: a.id,
    slug: a.slug,
    categoryId: a.categoryId,
    subCategoryId: a.subCategoryId,
    title: a.title,
    introduction: a.introduction.slice(0, 220),
    difficultyLevel: a.difficultyLevel,
    wordCount: a.wordCount,
    readingTimeMinutes: a.readingTimeMinutes,
    thumbWebpUrl: a.thumbWebpUrl,
    thumbAvifUrl: a.thumbAvifUrl,
    imageAltText: a.imageAltText,
    lastReviewedAt: a.lastReviewedAt,
    publishedAt: a.publishedAt,
  }));

  return res.json({
    success: true,
    total,
    page,
    totalPages,
    items: paged,
  });
});

publicEncyclopediaRouter.get('/articles/:slug', (req: Request, res: Response) => {
  const slug = decodeURIComponent(String(req.params.slug || '')).trim().toLowerCase();
  const article = loadArticlesStore().find(
    (a) =>
      a.slug.toLowerCase() === slug &&
      a.status === 'Published' &&
      a.qualityReport?.canApproveOrPublish === true
  );
  if (!article) {
    return res.status(404).json({ success: false, error: 'المقال غير موجود أو غير منشور بعد.' });
  }
  const category = getCategoryByIdOrSlug(article.categoryId);
  const related = loadArticlesStore()
    .filter(
      (a) =>
        a.status === 'Published' &&
        a.qualityReport?.canApproveOrPublish === true &&
        a.id !== article.id &&
        a.categoryId === article.categoryId
    )
    .slice(0, 4)
    .map((a) => ({
      id: a.id,
      slug: a.slug,
      title: a.title,
      thumbWebpUrl: a.thumbWebpUrl,
      thumbAvifUrl: a.thumbAvifUrl,
      readingTimeMinutes: a.readingTimeMinutes,
    }));

  return res.json({
    success: true,
    article,
    category,
    related,
  });
});

// Admin preview for Draft / Quality Review / Approved articles
publicEncyclopediaRouter.get(
  '/preview/:slug',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const slug = decodeURIComponent(String(req.params.slug || '')).trim().toLowerCase();
    const article = loadArticlesStore().find((a) => a.slug.toLowerCase() === slug);
    if (!article) {
      return res.status(404).json({ success: false, error: 'مسودة المقال غير موجودة.' });
    }
    const category = getCategoryByIdOrSlug(article.categoryId);
    return res.json({
      success: true,
      preview: true,
      article,
      category,
      related: [],
    });
  }
);

// ============================================================================
// 2. ADMIN ENCYCLOPEDIA CONTROL CENTER ENDPOINTS (RBAC Protected)
// ============================================================================

adminEncyclopediaRouter.get(
  '/overview',
  requirePermission('cms_articles', 'view'),
  (_req: Request, res: Response) => {
    return res.json({
      success: true,
      ...getEncyclopediaOverviewStats(),
    });
  }
);

adminEncyclopediaRouter.get(
  '/topics',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const categoryId = String(req.query.categoryId || '').trim();
    const subCategoryId = String(req.query.subCategoryId || '').trim();
    const wave = Number(req.query.wave || 0);
    const status = String(req.query.status || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 40));

    let items = getAllTopics();
    if (categoryId && categoryId !== 'all') {
      items = items.filter((t) => t.categoryId === categoryId);
    }
    if (subCategoryId && subCategoryId !== 'all') {
      items = items.filter((t) => t.subCategoryId === subCategoryId);
    }
    if (wave >= 1 && wave <= 5) {
      items = items.filter((t) => t.priorityWave === wave);
    }
    if (status && status !== 'all') {
      items = items.filter((t) => t.status === status);
    }
    if (q) {
      items = items.filter(
        (t) =>
          t.titleAr.toLowerCase().includes(q) ||
          t.focusKeywordAr.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q)
      );
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return res.json({
      success: true,
      total,
      page,
      totalPages,
      items: items.slice((page - 1) * limit, page * limit),
    });
  }
);

adminEncyclopediaRouter.post(
  '/topics/check-cannibalization',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const titleAr = String(req.body?.titleAr || '').trim();
    const slug = String(req.body?.slug || '').trim();
    const focusKeywordAr = String(req.body?.focusKeywordAr || titleAr).trim();
    if (!titleAr || !slug) {
      return res.status(400).json({ success: false, error: 'titleAr و slug مطلوبان للفحص.' });
    }
    const articles = loadArticlesStore();
    const topics = getAllTopics();
    const result = detectTopicCannibalization({ slug, titleAr, focusKeywordAr }, articles, topics);
    return res.json({ success: true, result });
  }
);

adminEncyclopediaRouter.get(
  '/batches',
  requirePermission('cms_articles', 'view'),
  (_req: Request, res: Response) => {
    const batches = [...loadBatchesStore()].reverse();
    return res.json({ success: true, batches });
  }
);

adminEncyclopediaRouter.post(
  '/batches/start',
  requirePermission('cms_articles', 'create'),
  (req: Request, res: Response) => {
    const categoryId = String(req.body?.categoryId || 'all').trim();
    const subCategoryId = req.body?.subCategoryId ? String(req.body.subCategoryId).trim() : null;
    const count = Math.max(1, Math.min(200, Number(req.body?.count) || 10));
    const waveNumber = req.body?.waveNumber ? Number(req.body.waveNumber) : null;
    const actorEmail = getActorEmail(req);

    if (categoryId !== 'all' && !getCategoryByIdOrSlug(categoryId)) {
      return res.status(400).json({ success: false, error: 'القسم المختار غير موجود.' });
    }

    const { batch, selectedCount, skippedDuplicates } = createEncyclopediaBatchJob({
      categoryId,
      subCategoryId,
      count,
      waveNumber,
      actorEmail,
    });

    if (selectedCount === 0) {
      return res.status(400).json({
        success: false,
        error: 'لا توجد أفكار جديدة متاحة في هذا النطاق للتوليد دون تكرار.',
      });
    }

    appendAuditLog({
      actorId: req.adminActor?.userId || actorEmail,
      actorEmail,
      actorRole: req.adminActor?.role || 'Admin',
      module: 'cms_articles',
      action: 'encyclopedia_batch_start',
      targetId: batch.id,
      newValue: { categoryId, count, selectedCount, skippedDuplicates },
      status: 'success',
    });

    triggerBatchBackground(batch.id);

    return res.status(202).json({
      success: true,
      batch,
      selectedCount,
      skippedDuplicates,
      messageAr: `تم بدء دفعة توليد ${selectedCount} مقال (الحالة الافتراضية Draft دون نشر تلقائي).`,
    });
  }
);

adminEncyclopediaRouter.post(
  '/batches/:id/pause',
  requirePermission('cms_articles', 'edit'),
  (req: Request, res: Response) => {
    const batch = pauseBatchJob(String(req.params.id));
    if (!batch) {
      return res.status(404).json({ success: false, error: 'الدفعة غير موجودة.' });
    }
    return res.json({ success: true, batch });
  }
);

adminEncyclopediaRouter.post(
  '/batches/:id/resume',
  requirePermission('cms_articles', 'create'),
  (req: Request, res: Response) => {
    const batch = loadBatchesStore().find((b) => b.id === req.params.id);
    if (!batch) {
      return res.status(404).json({ success: false, error: 'الدفعة غير موجودة.' });
    }
    if (batch.status === 'completed') {
      return res.json({ success: true, batch, messageAr: 'الدفعة مكتملة بالفعل.' });
    }
    triggerBatchBackground(batch.id);
    return res.status(202).json({
      success: true,
      batch,
      messageAr: 'تم استئناف الدفعة من آخر Checkpoint بنجاح.',
    });
  }
);

adminEncyclopediaRouter.get(
  '/articles',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const categoryId = String(req.query.categoryId || '').trim();
    const status = String(req.query.status || '').trim();
    const needsUpdate = req.query.needsUpdate === 'true';
    const q = String(req.query.q || '').trim().toLowerCase();
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));

    let items = [...loadArticlesStore()];
    if (categoryId && categoryId !== 'all') {
      items = items.filter((a) => a.categoryId === categoryId);
    }
    if (status && status !== 'all') {
      items = items.filter((a) => a.status === status);
    }
    if (needsUpdate) {
      items = items.filter((a) => a.needsUpdateReview);
    }
    if (q) {
      items = items.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.focusKeyword.toLowerCase().includes(q) ||
          a.slug.toLowerCase().includes(q)
      );
    }

    items.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return res.json({
      success: true,
      total,
      page,
      totalPages,
      items: items.slice((page - 1) * limit, page * limit),
    });
  }
);

adminEncyclopediaRouter.get(
  '/articles/:id',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const article = loadArticlesStore().find((a) => a.id === req.params.id);
    if (!article) {
      return res.status(404).json({ success: false, error: 'المقال غير موجود.' });
    }
    return res.json({ success: true, article });
  }
);

adminEncyclopediaRouter.patch(
  '/articles/:id',
  requirePermission('cms_articles', 'edit'),
  (req: Request, res: Response) => {
    try {
      const updated = updateEncyclopediaArticleFields(String(req.params.id), req.body || {});
      appendAuditLog({
        actorId: req.adminActor?.userId || getActorEmail(req),
        actorEmail: getActorEmail(req),
        actorRole: req.adminActor?.role || 'Admin',
        module: 'cms_articles',
        action: 'encyclopedia_article_edit',
        targetId: updated.id,
        status: 'success',
      });
      return res.json({ success: true, article: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'تعذر تعديل المقال.' });
    }
  }
);

adminEncyclopediaRouter.post(
  '/articles/:id/regenerate-part',
  requirePermission('cms_articles', 'edit'),
  async (req: Request, res: Response) => {
    try {
      const part = String(req.body?.part || '') as any;
      const allowedParts = ['intro', 'section', 'examples', 'faq', 'conclusion', 'seo_metadata'];
      if (!allowedParts.includes(part)) {
        return res.status(400).json({ success: false, error: 'الجزء المطلوب إعادة توليده غير معروف.' });
      }
      const sectionIndex = Number(req.body?.sectionIndex || 0);
      const updated = await regenerateArticlePartAndSave(
        String(req.params.id),
        part,
        sectionIndex
      );
      return res.json({ success: true, article: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'تعذر إعادة توليد الجزء.' });
    }
  }
);

adminEncyclopediaRouter.patch(
  '/articles/:id/status',
  requirePermission('cms_articles', 'publish'),
  (req: Request, res: Response) => {
    try {
      const nextStatus = String(req.body?.status || '') as EncyclopediaArticleStatus;
      const valid: EncyclopediaArticleStatus[] = [
        'Idea',
        'Draft',
        'Quality Review',
        'Approved',
        'Scheduled',
        'Published',
      ];
      if (!valid.includes(nextStatus)) {
        return res.status(400).json({ success: false, error: 'حالة سير العمل غير صالحة.' });
      }
      const actorEmail = getActorEmail(req);
      const updated = transitionEncyclopediaArticleStatus(String(req.params.id), nextStatus, {
        actorEmail,
        scheduledPublishAt: req.body?.scheduledPublishAt || null,
        reviewerNotes: typeof req.body?.reviewerNotes === 'string' ? req.body.reviewerNotes : undefined,
      });

      appendAuditLog({
        actorId: req.adminActor?.userId || actorEmail,
        actorEmail,
        actorRole: req.adminActor?.role || 'Admin',
        module: 'cms_articles',
        action: `encyclopedia_status_${nextStatus.toLowerCase().replace(/\s+/g, '_')}`,
        targetId: updated.id,
        newValue: { status: updated.status, scheduledPublishAt: updated.scheduledPublishAt },
        status: 'success',
      });

      return res.json({ success: true, article: updated });
    } catch (err: any) {
      return res.status(400).json({ success: false, error: err?.message || 'رفض انتقال الحالة.' });
    }
  }
);

adminEncyclopediaRouter.get(
  '/similarity-scan',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const threshold = Math.min(0.95, Math.max(0.15, Number(req.query.threshold) || 0.25));
    return res.json({
      success: true,
      ...scanEncyclopediaSimilarityPairs(threshold),
    });
  }
);

adminEncyclopediaRouter.get(
  '/needs-update',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const maxAgeDays = Math.max(7, Number(req.query.maxAgeDays) || 90);
    return res.json({
      success: true,
      ...refreshNeedsUpdateTracker(maxAgeDays),
    });
  }
);

adminEncyclopediaRouter.get(
  '/images',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const categoryId = String(req.query.categoryId || '').trim();
    const articleId = String(req.query.articleId || '').trim();
    let images = loadImagesStore();
    if (categoryId && categoryId !== 'all') {
      images = images.filter((i) => i.categoryId === categoryId);
    }

    const article = articleId ? loadArticlesStore().find((a) => a.id === articleId) : undefined;
    const recentSameCat = article
      ? loadArticlesStore()
          .filter((a) => a.categoryId === article.categoryId && a.id !== article.id)
          .slice(-8)
          .map((a) => a.heroImageId)
      : [];

    const mapped = images.map((img) => ({
      ...img,
      matchScoreForArticle: article
        ? computeImageMatchingScore(
            img,
            {
              categoryId: article.categoryId,
              subCategoryId: article.subCategoryId,
              visualArchetype: 'financial_glossary_card',
              titleAr: article.title,
              titleEn: article.titleEn,
              keywords: [article.focusKeyword, ...article.secondaryKeywords],
            },
            recentSameCat,
            []
          )
        : undefined,
    }));

    return res.json({
      success: true,
      total: mapped.length,
      images: mapped.slice(-120).reverse(),
    });
  }
);

publicEncyclopediaRouter.get('/seo-keywords/stats', (_req: Request, res: Response) => {
  return res.json({
    success: true,
    ...getSeoKeywordsStats(),
  });
});

adminEncyclopediaRouter.get(
  '/seo-keywords',
  requirePermission('cms_articles', 'view'),
  (req: Request, res: Response) => {
    const db = ensureSeoKeywordDatabase(false);
    const category = String(req.query.category || '').trim().toLowerCase();
    const intent = String(req.query.intent || '').trim().toLowerCase();
    const limit = Math.min(500, Math.max(10, Number(req.query.limit) || 100));
    let filtered = db.keywords;
    if (category && category !== 'all') {
      filtered = filtered.filter((k) => k.categoryId.toLowerCase() === category);
    }
    if (intent && intent !== 'all') {
      filtered = filtered.filter((k) => k.intent === intent);
    }
    return res.json({
      success: true,
      totalCount: db.totalCount,
      byLanguage: db.byLanguage,
      byIntent: db.byIntent,
      byCategory: db.byCategory,
      sample: filtered.slice(0, limit),
    });
  }
);
