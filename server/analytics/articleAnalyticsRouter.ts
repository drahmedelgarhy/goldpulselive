import { Router, type Request, type Response } from 'express';
import {
  buildArticleAnalyticsCsv,
  getArticleAnalyticsDetail,
  getArticleAnalyticsOverview,
  listArticleAnalyticsPerformance,
  recordArticleEngagementUpdate,
  recordArticleViewEvent,
} from './articleAnalyticsService';

export function createPublicArticleAnalyticsRouter(): Router {
  const router = Router();

  router.post('/api/analytics/articles/view', (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const out = recordArticleViewEvent(req, body);
      return res.status(out.accepted || out.filtered ? 200 : 400).json({
        success: out.accepted,
        ...out,
      });
    } catch {
      return res.status(200).json({ success: false, accepted: false });
    }
  });

  router.post('/api/analytics/articles/engagement', (req: Request, res: Response) => {
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const out = recordArticleEngagementUpdate(req, body);
      return res.status(200).json({
        success: out.accepted,
        ...out,
      });
    } catch {
      return res.status(200).json({ success: false, accepted: false });
    }
  });

  return router;
}

export function createAdminArticleAnalyticsRouter(): Router {
  const router = Router();

  router.get('/overview', (req: Request, res: Response) => {
    try {
      const overview = getArticleAnalyticsOverview({
        range: typeof req.query.range === 'string' ? req.query.range : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      });
      return res.json({ success: true, ...overview });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'article_analytics_overview_failed' });
    }
  });

  router.get('/list', (req: Request, res: Response) => {
    try {
      const result = listArticleAnalyticsPerformance({
        range: typeof req.query.range === 'string' ? req.query.range : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        author: typeof req.query.author === 'string' ? req.query.author : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        articleType: typeof req.query.articleType === 'string' ? req.query.articleType : undefined,
        onlyWithViews: String(req.query.onlyWithViews || '').toLowerCase() === 'true',
        sortBy: typeof req.query.sortBy === 'string' ? req.query.sortBy : undefined,
        sortDir: typeof req.query.sortDir === 'string' ? req.query.sortDir : undefined,
        page: req.query.page ? Number(req.query.page) : 1,
        pageSize: req.query.pageSize ? Number(req.query.pageSize) : 25,
      });
      return res.json({ success: true, ...result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'article_analytics_list_failed' });
    }
  });

  router.get('/export.csv', (req: Request, res: Response) => {
    try {
      const rawScope = String(req.query.scope || 'articles').trim().toLowerCase();
      const scope: 'articles' | 'article' | 'sources' =
        rawScope === 'article' || rawScope === 'sources' ? rawScope : 'articles';
      const { filename, csv } = buildArticleAnalyticsCsv({
        scope,
        articleId: typeof req.query.articleId === 'string' ? req.query.articleId : undefined,
        range: typeof req.query.range === 'string' ? req.query.range : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        author: typeof req.query.author === 'string' ? req.query.author : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        articleType: typeof req.query.articleType === 'string' ? req.query.articleType : undefined,
        onlyWithViews: String(req.query.onlyWithViews || '').toLowerCase() === 'true',
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).send(csv);
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'article_analytics_export_failed' });
    }
  });

  router.get('/:articleId', (req: Request, res: Response) => {
    try {
      const articleId = decodeURIComponent(String(req.params.articleId || '')).trim();
      if (!articleId) {
        return res.status(400).json({ success: false, error: 'missing_article_id' });
      }
      const detail = getArticleAnalyticsDetail(articleId, {
        range: typeof req.query.range === 'string' ? req.query.range : undefined,
        startDate: typeof req.query.startDate === 'string' ? req.query.startDate : undefined,
        endDate: typeof req.query.endDate === 'string' ? req.query.endDate : undefined,
      });
      return res.json({ success: true, ...detail });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || 'article_analytics_detail_failed' });
    }
  });

  return router;
}
