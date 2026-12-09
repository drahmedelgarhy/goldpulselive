export type EncyclopediaArticleStatus =
  | 'Idea'
  | 'Draft'
  | 'Quality Review'
  | 'Approved'
  | 'Scheduled'
  | 'Published';

export type EncyclopediaDifficulty = 'beginner' | 'intermediate' | 'advanced';

export type EncyclopediaSearchIntent =
  | 'informational_definition'
  | 'how_to_guide'
  | 'comparative_analysis'
  | 'practical_calculation'
  | 'risk_mistakes';

export type EncyclopediaVisualArchetype =
  | 'gold_karat_scale'
  | 'precious_metals_supply_demand'
  | 'central_bank_gold_reserves'
  | 'fx_currency_pair_flow'
  | 'fx_session_liquidity'
  | 'candlestick_price_action'
  | 'technical_oscillator_rsi_macd'
  | 'trend_channel_fibonacci'
  | 'macro_economic_indicators'
  | 'financial_statement_ratios'
  | 'equity_valuation_multiples'
  | 'stock_exchange_orderbook'
  | 'portfolio_asset_allocation'
  | 'diversification_correlation'
  | 'blockchain_hash_ledger'
  | 'crypto_consensus_custody'
  | 'inflation_purchasing_power'
  | 'interest_rate_yield_curve'
  | 'position_sizing_risk_reward'
  | 'drawdown_recovery_math'
  | 'trader_psychology_discipline'
  | 'trading_platform_order_types'
  | 'financial_glossary_card'
  | 'beginner_roadmap_steps'
  | 'advanced_hedging_framework'
  | 'egypt_gold_fx_transmission'
  | 'gulf_regional_markets'
  | 'global_liquidity_hubs';

export interface EncyclopediaSubCategory {
  id: string;
  categoryId: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  visualArchetype: EncyclopediaVisualArchetype;
  focusAngles: string[];
}

export interface EncyclopediaCategory {
  id: string;
  order: number;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  relatedLivePaths: Array<{ labelAr: string; path: string }>;
  defaultVisualArchetype: EncyclopediaVisualArchetype;
  subCategories: EncyclopediaSubCategory[];
}

export interface EncyclopediaSourceRef {
  title: string;
  publisher: string;
  url: string;
  accessedAt: string;
}

export interface EncyclopediaTopicIdea {
  id: string;
  categoryId: string;
  subCategoryId: string;
  slug: string;
  titleAr: string;
  titleEn: string;
  focusKeywordAr: string;
  secondaryKeywords: string[];
  searchIntent: EncyclopediaSearchIntent;
  difficultyLevel: EncyclopediaDifficulty;
  visualArchetype: EncyclopediaVisualArchetype;
  targetWordCountMin: number;
  targetWordCountMax: number;
  requiresMutableFactsReview: boolean;
  priorityWave: 1 | 2 | 3 | 4 | 5;
  suggestedSources: Array<{ title: string; publisher: string; url: string }>;
  status: 'Idea' | 'Assigned' | 'Generated';
  articleId: string | null;
  cannibalizationCheck?: {
    passed: boolean;
    maxSimilarityScore: number;
    conflictingSlug?: string | null;
    conflictingKeyword?: string | null;
    reasonAr?: string | null;
  };
}

export interface EncyclopediaSection {
  id: string;
  h2: string;
  h3s: Array<{
    title: string;
    paragraphs: string[];
  }>;
  paragraphs: string[];
}

export interface EncyclopediaExampleBlock {
  id: string;
  title: string;
  scenario: string;
  steps: string[];
  takeaway: string;
}

export interface EncyclopediaFaqItem {
  question: string;
  answer: string;
}

export interface EncyclopediaInternalLink {
  label: string;
  url: string;
  targetType: 'encyclopedia_article' | 'encyclopedia_category' | 'goldprice_tool' | 'goldprice_market';
  targetId?: string;
}

export type QualityGateDimensionKey =
  | 'originality'
  | 'factualAccuracy'
  | 'topicRelevance'
  | 'readability'
  | 'searchIntent'
  | 'semanticCoverage'
  | 'internalLinking'
  | 'imageRelevance'
  | 'seoMetadata'
  | 'financialSafety';

export interface EncyclopediaQualityReport {
  evaluatedAt: string;
  overallScore: number;
  // Explicitly separated from linguistic/SEO scoring so high fluency never masks fabricated facts or unsafe advice
  factualVerification: {
    passed: boolean;
    violations: string[];
    verifiedSourcesCount: number;
    unverifiedNumbersDetected: string[];
  };
  financialSafety: {
    passed: boolean;
    disclaimerPresent: boolean;
    violations: string[];
  };
  dimensions: Record<
    QualityGateDimensionKey,
    {
      score: number;
      passed: boolean;
      noteAr: string;
    }
  >;
  maxPairwiseSimilarity: number;
  similarArticleId: string | null;
  canApproveOrPublish: boolean;
  indexable: boolean;
  blockingReasonsAr: string[];
}

export interface EncyclopediaImageUsageRecord {
  articleId: string;
  categoryId: string;
  usedAt: string;
}

export interface EncyclopediaImageAsset {
  id: string;
  source: 'pexels_api' | 'unsplash_api' | 'bespoke_financial_diagram';
  originalUrl: string;
  license: string;
  attribution: string;
  licenseVerified: boolean;
  categoryId: string;
  subCategoryId: string;
  visualArchetype: EncyclopediaVisualArchetype;
  tags: string[];
  width: number;
  height: number;
  heroWebpUrl: string;
  heroAvifUrl: string;
  thumbWebpUrl: string;
  thumbAvifUrl: string;
  altTextAr: string;
  altTextEn: string;
  isCategoryFallback: boolean;
  usageHistory: EncyclopediaImageUsageRecord[];
  createdAt: string;
}

export interface EncyclopediaArticle {
  id: string;
  topicId: string;
  slug: string;
  status: EncyclopediaArticleStatus;
  categoryId: string;
  subCategoryId: string;
  language: 'ar';
  difficultyLevel: EncyclopediaDifficulty;
  searchIntent: EncyclopediaSearchIntent;
  title: string; // H1
  titleEn: string;
  introduction: string;
  sections: EncyclopediaSection[];
  examples: EncyclopediaExampleBlock[];
  faqs: EncyclopediaFaqItem[];
  conclusion: string;
  wordCount: number;
  readingTimeMinutes: number;
  metaTitle: string;
  metaDescription: string;
  focusKeyword: string;
  secondaryKeywords: string[];
  internalLinks: EncyclopediaInternalLink[];
  sources: EncyclopediaSourceRef[];
  requiresMutableFactsReview: boolean;
  lastReviewedAt: string;
  needsUpdateReview: boolean;
  updateReviewReason?: string | null;
  educationalDisclaimer: string;
  heroImageId: string;
  heroWebpUrl: string;
  heroAvifUrl: string;
  thumbWebpUrl: string;
  thumbAvifUrl: string;
  imageAltText: string;
  imageAttribution: string;
  imageLicense: string;
  imageMatchingScore: number;
  qualityReport: EncyclopediaQualityReport;
  generationMeta: {
    batchId: string | null;
    providerUsed: 'ollama' | 'llama_cpp' | 'native_rule_engine';
    modelUsed: string;
    fallbackUsed: boolean;
    generatedAt: string;
    generationLatencyMs: number;
    regeneratedParts: Array<{ part: string; regeneratedAt: string }>;
  };
  reviewerNotes?: string;
  approvedBy?: string | null;
  approvedAt?: string | null;
  scheduledPublishAt?: string | null;
  publishedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface EncyclopediaBatchJob {
  id: string;
  categoryId: string; // 'all' or specific categoryId
  subCategoryId?: string | null;
  waveNumber?: number | null;
  requestedCount: number;
  status: 'queued' | 'running' | 'paused' | 'completed' | 'failed';
  createdBy: string;
  targetTopicIds: string[];
  processedTopicIds: string[];
  createdArticleIds: string[];
  skippedDuplicates: Array<{ topicId: string; reason: string }>;
  failedTopics: Array<{ topicId: string; error: string }>;
  resourceTelemetry: {
    totalLatencyMs: number;
    avgLatencyMs: number;
    peakRssMb: number;
    ollamaCount: number;
    fallbackCount: number;
  };
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export interface EncyclopediaContentPlan1000 {
  generatedAt: string;
  totalPlannedArticles: number;
  pilotWaveTarget: number;
  waves: Array<{
    wave: 1 | 2 | 3 | 4 | 5;
    nameAr: string;
    targetCount: number;
    status: 'active_pilot' | 'planned';
    perCategoryCounts: Record<string, number>;
  }>;
  categoryTotals: Array<{
    categoryId: string;
    categoryNameAr: string;
    plannedTotal1000: number;
    pilotWave1Count: number;
    availableTopicIdeasCount: number;
  }>;
}
