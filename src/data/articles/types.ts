export type KnowledgeCategory = 'gold' | 'forex' | 'crypto';

export interface KnowledgeArticleSection {
  h2: string;
  h3?: string;
  paragraphs: string[];
  bullets?: string[];
}

export interface KnowledgeArticleTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface KnowledgeArticleFaq {
  q: string;
  a: string;
}

export interface KnowledgeArticleLink {
  labelAr: string;
  labelEn: string;
  path: string;
}

export interface KnowledgeArticleSource {
  name: string;
  url: string;
}

export interface KnowledgeArticle {
  slug: string;
  category: KnowledgeCategory;
  publishedAt: string;
  updatedAt: string;
  readingTimeMin: number;
  authorName: string;
  authorRoleAr: string;
  authorRoleEn: string;
  imageUrl: string;
  imageAltAr: string;
  imageAltEn: string;
  titleAr: string;
  titleEn: string;
  metaTitleAr: string;
  metaTitleEn: string;
  metaDescriptionAr: string;
  metaDescriptionEn: string;
  introAr: string;
  introEn: string;
  sectionsAr: KnowledgeArticleSection[];
  sectionsEn: KnowledgeArticleSection[];
  tableAr: KnowledgeArticleTable;
  tableEn: KnowledgeArticleTable;
  faqsAr: KnowledgeArticleFaq[];
  faqsEn: KnowledgeArticleFaq[];
  relatedLinks: KnowledgeArticleLink[];
  sources: KnowledgeArticleSource[];
}
