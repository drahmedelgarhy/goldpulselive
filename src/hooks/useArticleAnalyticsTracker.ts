import { useEffect } from 'react';
import {
  startArticleTrackingSession,
  type ClientArticleContentType,
} from '../services/articleAnalyticsTracker';

export interface UseArticleAnalyticsTrackerParams {
  articleId?: string | null;
  articleSlug?: string | null;
  articleTitle?: string | null;
  articleType?: ClientArticleContentType;
  disabled?: boolean;
}

/**
 * Non-blocking React hook that starts an active-reading article analytics session
 * once the article is resolved, and cleanly flushes active duration + max scroll depth on unmount.
 */
export function useArticleAnalyticsTracker({
  articleId,
  articleSlug,
  articleTitle,
  articleType = 'cms_news',
  disabled = false,
}: UseArticleAnalyticsTrackerParams): void {
  useEffect(() => {
    if (disabled) return;
    const id = String(articleId || '').trim();
    const slug = String(articleSlug || '').trim();
    if (!id && !slug) return;

    const session = startArticleTrackingSession({
      articleId: id || slug,
      articleSlug: slug || id,
      articleTitle: articleTitle ? String(articleTitle) : undefined,
      articleType,
    });

    return () => {
      session?.flushAndStop();
    };
  }, [articleId, articleSlug, articleTitle, articleType, disabled]);
}
