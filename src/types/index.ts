export type Language = 
  | 'ar' 
  | 'en' 
  | 'fr' 
  | 'de' 
  | 'es' 
  | 'pt' 
  | 'it' 
  | 'tr' 
  | 'ru' 
  | 'zh' 
  | 'ja' 
  | 'ko' 
  | 'hi' 
  | 'id';
export type ThemeMode = 'light' | 'dark';
export type ThemePreference = 'light' | 'dark' | 'auto';

export type AcademyCategory =
  | 'earn-from-trading'
  | 'learn-trading'
  | 'gold-analysis'
  | 'forex'
  | 'crypto'
  | 'risk-management'
  | 'trading-strategies'
  | 'technical-indicators'
  | 'support-resistance'
  | 'candlesticks'
  | 'trading-psychology'
  | 'brokers'
  | 'physical-gold-bullion'
  | 'faq'
  | string;

export interface AcademyCategoryItem {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn?: string;
  iconName: string;
  imageUrl?: string;
  badgeAr?: string;
  color?: string;
  order: number;
  isHidden?: boolean;
}

export type ArticleStatus = 'published' | 'draft' | 'scheduled';

export type PageType =
  | 'Educational Page'
  | 'Landing Page'
  | 'Guide'
  | 'Article'
  | 'Pillar Guide'
  | 'Comparison Guide'
  | 'Deep Dive';

export interface ArticleSection {
  id?: string;
  heading: string;
  content: string;
  tips?: string[];
  imageUrl?: string;
  videoUrl?: string;
}

export interface EducationalPage {
  id: string;
  slug: string;
  titleAr: string;
  titleEn?: string;
  metaTitleAr: string;
  metaDescriptionAr: string;
  keywordsAr?: string;
  category: AcademyCategory;
  categoryLabelAr: string;
  categoryLabelEn?: string;
  pageType: PageType;
  readTimeMinutes: number;
  author: string;
  authorRole?: string;
  authorAvatar?: string;
  status?: ArticleStatus;
  publishedAt?: string;
  scheduledAt?: string;
  createdAt?: string;
  updatedAt?: string;
  isFeatured?: boolean;
  order?: number;
  viewsCount?: number;
  imageUrl: string;
  ogImageUrl?: string;
  summaryAr: string;
  summaryEn?: string;
  keyTakeawaysAr?: string[];
  contentHtml?: string;
  sections: ArticleSection[];
  faqs?: {
    question: string;
    answer: string;
  }[];
  relatedSlugs?: string[];
}

export interface MarketAsset {
  id: string;
  symbol: string;
  nameAr: string;
  nameEn: string;
  category: 'metals' | 'forex' | 'crypto' | 'indices';
  price: number;
  bid?: number;
  ask?: number;
  open?: number;
  high?: number;
  low?: number;
  prevClose?: number;
  change: number;
  changePercent: number;
  volume?: string;
  unit?: string;
  currency?: string;
  sparkline?: number[];
  updatedAt?: string;
  lastUpdated?: string;
  lastTickEpochMs?: number;
  dataStatus?: 'live' | 'delayed' | 'stale' | 'cached' | 'reference';
  isLive?: boolean;
  providerName?: string;
}

export interface EgyptGoldKarat {
  karat: string;
  nameAr: string;
  nameEn?: string;
  buyPrice: number; // EGP
  sellPrice: number; // EGP
  change: number;
  makingFeeAvg?: number; // EGP / gram
  vatPercent?: number;
  unit?: string;
  lastUpdated?: string;
}

export type EgyptGoldPrice = EgyptGoldKarat;

export interface EgyptianGoldPackage {
  id: string;
  nameAr: string;
  nameEn?: string;
  weightGrams: number;
  buyPrice: number;
  sellPrice: number;
  type: 'pound' | 'bar' | 'coin';
  image?: string;
}

export type NewsStatus = 'draft' | 'scheduled' | 'ai_generated' | 'under_review' | 'approved' | 'published' | 'archived';
export type NewsSourceType =
  | 'ai_generated'
  | 'manual'
  | 'imported'
  | 'rss_wire'
  | 'external_rss_wire'
  | 'editorial_cms';

export interface NewsVersion {
  versionNumber: number;
  timestamp: string;
  editedBy: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  contentAr: string;
  contentEn: string;
  changeSummaryAr?: string;
}

export interface NewsActivityLog {
  id: string;
  action: 'Created' | 'Edited' | 'Published' | 'Unpublished' | 'Archived' | 'Deleted' | 'Restored' | 'AI Generated' | 'Scheduled';
  performedBy: string;
  timestamp: string;
  notesAr?: string;
}

export interface NewsSeoData {
  metaTitleAr: string;
  metaTitleEn: string;
  metaDescriptionAr: string;
  metaDescriptionEn: string;
  keywordsAr: string[];
  keywordsEn: string[];
  canonicalUrl: string;
  ogTitleAr: string;
  ogTitleEn: string;
  ogDescriptionAr: string;
  ogDescriptionEn: string;
  ogImage: string;
  twitterCard: string;
  schemaJsonLd: any;
  sitemapIndexed: boolean;
  rssIncluded: boolean;
}

export interface NewsItem {
  id: string;
  slug?: string;
  slugAr: string;
  slugEn: string;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  contentAr: string;
  contentEn: string;
  category: string;
  categoryLabelAr?: string;
  categoryLabelEn?: string;
  subcategory?: string;
  subcategoryLabelAr?: string;
  subcategoryLabelEn?: string;
  source: string;
  sourceType: NewsSourceType;
  status: NewsStatus;
  timeAgo?: string;
  time?: string;
  date?: string;
  createdAt: string;
  updatedAt: string;
  publishedAt?: string;
  scheduledAt?: string;
  imageUrl: string;
  thumbnailUrl?: string;
  isUrgent?: boolean;
  isFeatured?: boolean;
  views?: number;
  readTime?: string;
  readTimeMinutes?: number;
  author: string;
  authorRole?: string;
  authorAvatar?: string;
  languageSupport?: ('ar' | 'en')[];
  seo?: NewsSeoData;
  versions?: NewsVersion[];
  activityLogs?: NewsActivityLog[];
  isDeleted?: boolean;
}

export interface TechnicalAnalysis {
  id: string;
  symbol?: string;
  asset?: string;
  titleAr: string;
  analystName?: string;
  author?: string;
  authorRole?: string;
  authorAvatar?: string;
  analystTitle?: string;
  analystAvatar?: string;
  timeframe: string;
  direction: 'bullish' | 'bearish' | 'neutral' | 'BULLISH' | 'BEARISH' | 'NEUTRAL';
  confidenceScore?: number;
  targetPrice?: number;
  target1?: number;
  target2?: number;
  currentPrice?: number;
  stopLoss?: number;
  supportLevel?: number;
  supportLevels?: number[];
  resistanceLevel?: number;
  resistanceLevels?: number[];
  summaryAr?: string;
  contentAr?: string;
  date?: string;
  createdAt?: string;
  notesAr?: string;
  chartUrl?: string;
  chartImageUrl?: string;
}

export interface EconomicEvent {
  id: string;
  time: string;
  date: string;
  country: string;
  countryCode?: string;
  flag?: string;
  currency: string;
  eventAr: string;
  eventEn?: string;
  impact: 'high' | 'medium' | 'low' | 'HIGH' | 'MED' | 'LOW';
  actual?: string;
  forecast?: string;
  previous?: string;
  isDone?: boolean;
}

export interface SignalTarget {
  id: string;
  label: string; // e.g. "TP1", "TP2", "TP3", "TP4"
  price: number;
  hit?: boolean;
}

export type SignalStatus =
  | 'draft'
  | 'published'
  | 'active'
  | 'closed'
  | 'closed_won'
  | 'closed_lost'
  | 'cancelled'
  | 'stopped'
  | 'expired'
  | 'tp1_hit'
  | 'tp2_hit'
  | 'tp3_hit'
  | 'tp4_hit'
  | 'tp5_hit'
  | 'tp6_hit'
  | 'sl_hit'
  | 'pending';

export interface SocialMediaPlatform {
  id: string;
  platformName: string;
  username: string;
  fullUrl: string;
  iconKey: string;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type MembershipTier = 'all' | 'free' | 'gold' | 'vip' | 'royal';

export interface SignalAssetOption {
  id: string;
  nameAr: string;
  symbol: string;
  category?: string;
}

export interface TradingSignal {
  id: string;
  asset: string;
  symbol?: string;
  timeframe: string;
  tradingStyle?: 'SCALPING' | 'SWING';
  tradingStyleLabelAr?: string;
  type: 'BUY' | 'SELL';
  entryPrice: number | null;
  entryZoneMin?: number | null;
  entryZoneMax?: number | null;
  stopLoss: number | null;
  takeProfit1?: number | null;
  takeProfit2?: number | null;
  takeProfit3?: number | null;
  targets?: SignalTarget[];
  status: SignalStatus;
  lifecycleState?: string;
  lifecycleStatus?: string;
  lifecycleHistory?: any[];
  modificationHistory?: any[];
  isClosed?: boolean;
  isLockedPreview?: boolean;
  accessPolicy?: string;
  referenceMarketPrice?: number;
  priceSource?: string;
  priceUpdatedAt?: string;
  rationaleAr?: string;
  invalidationAr?: string;
  invalidationTextAr?: string;
  qualityScore?: number;
  winRate?: number;
  confidenceScore?: number;
  riskReward?: string;
  duration?: string;
  viewsCount?: number;
  createdAt: string;
  notesAr: string;
  reasonAr?: string;
  marketCategory?: string;
  allowedMemberships?: MembershipTier[];
  isPinned?: boolean;
  sendNotification?: boolean;
  author?: string;
  authorRole?: string;
  updatedAt?: string;
  closedAt?: string;
  pipsProfit?: number;
  exitPrice?: number;
}

export interface MarketPulseData {
  symbol: string;
  bullishPercent: number;
  neutralPercent: number;
  bearishPercent: number;
  overallRatingAr: string;
  overallRatingEn?: string;
  rsiValue: number;
  macdStatusAr: string;
  macdStatusEn?: string;
  movingAverageSignalAr: string;
  movingAverageSignalEn?: string;
  summaryAr: string;
  summaryEn?: string;
}

