import { GOLD_KNOWLEDGE_ARTICLES } from './goldArticles';
import { FOREX_KNOWLEDGE_ARTICLES } from './forexArticles';
import { CRYPTO_KNOWLEDGE_ARTICLES } from './cryptoArticles';
import { enrichKnowledgeArticle } from './enrich';
import type { KnowledgeArticle, KnowledgeCategory } from './types';

export * from './types';
export { GOLD_KNOWLEDGE_ARTICLES, FOREX_KNOWLEDGE_ARTICLES, CRYPTO_KNOWLEDGE_ARTICLES };

export const ALL_KNOWLEDGE_ARTICLES: KnowledgeArticle[] = [
  ...GOLD_KNOWLEDGE_ARTICLES,
  ...FOREX_KNOWLEDGE_ARTICLES,
  ...CRYPTO_KNOWLEDGE_ARTICLES,
].map(enrichKnowledgeArticle);

export function findKnowledgeArticleBySlug(slug?: string | null): KnowledgeArticle | undefined {
  const clean = String(slug || '').trim().toLowerCase().replace(/^\/+|\/+$/g, '');
  if (!clean) return undefined;
  return ALL_KNOWLEDGE_ARTICLES.find((a) => a.slug.toLowerCase() === clean);
}

export function getKnowledgeArticlesByCategory(cat?: KnowledgeCategory | 'all'): KnowledgeArticle[] {
  if (!cat || cat === 'all') return ALL_KNOWLEDGE_ARTICLES;
  return ALL_KNOWLEDGE_ARTICLES.filter((a) => a.category === cat);
}
