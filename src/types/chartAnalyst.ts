export type AnalysisMode = 'image_and_market' | 'live_market';

export interface DataFreshnessMeta {
  isStale: boolean;
  ageMinutes: number | null;
  isWeekendClosure: boolean;
  sourceName: string;
  lastCandleAt?: string | null;
  noticeAr: string | null;
}

export interface CandleDataPoint {
  timestamp: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export type AssetCategory = 'gold_metal' | 'forex' | 'crypto' | 'stocks' | 'indices';
export type TrendDirection = 'bullish' | 'bearish' | 'sideways';
export type TradeType = 'BUY' | 'SELL' | 'WAIT';
export type SetupGrade = 'A+' | 'A' | 'B+' | 'B' | 'C';

export type DetectedSourcePlatform = 
  | 'TradingView' 
  | 'MT5' 
  | 'MT4' 
  | 'Exness' 
  | 'cTrader' 
  | 'Binance' 
  | 'Bybit' 
  | 'OKX' 
  | 'Unknown';

export type GoldPulseRatingCategory = 'Excellent' | 'Very Good' | 'Good' | 'Weak';
export type RiskLevelCategory = 'Low Risk' | 'Medium Risk' | 'High Risk';

export type VerificationStatusType = 
  | 'PENDING' 
  | 'TP1_HIT' 
  | 'TP2_HIT' 
  | 'TP3_HIT' 
  | 'SL_HIT' 
  | 'WIN' 
  | 'LOSS' 
  | 'PARTIAL'
  | 'EXPIRED'
  | 'INVALIDATED';

export type PipelineStageId =
  | 'image_validation'
  | 'chart_recognition'
  | 'instrument_timeframe'
  | 'technical_structure'
  | 'smart_money'
  | 'trade_setup'
  | 'rr_validation'
  | 'confidence_calibration'
  | 'final_report';

export interface PipelineStageResult {
  id: PipelineStageId;
  stepNumber: number;
  titleAr: string;
  titleEn: string;
  status: 'completed' | 'warning' | 'failed' | 'skipped';
  summaryAr: string;
  durationMs: number;
  data?: Record<string, any>;
}

export type RecognitionFieldState =
  | 'detected'
  | 'low_confidence'
  | 'not_visible'
  | 'requires_confirmation'
  | 'user_confirmed';

export type PlatformProfileType =
  | 'TradingView Desktop'
  | 'TradingView Mobile'
  | 'MetaTrader 4'
  | 'MetaTrader 5'
  | 'Binance'
  | 'Other Exchange / Broker'
  | 'Cropped Chart'
  | 'Unknown';

export interface RecognizedFieldDetail<T = any> {
  value: T;
  confidence: number;
  status: RecognitionFieldState;
  sourceRegion?: string;
  rawText?: string;
}

export interface ExtractedChartIntelligence {
  ocrEngine: string;
  platformProfile: PlatformProfileType;
  platform: DetectedSourcePlatform;
  platformConfidence: number;
  brokerName: string | null;
  instrument: RecognizedFieldDetail<string | null> & { assetName?: string | null };
  assetCategory: RecognizedFieldDetail<AssetCategory>;
  timeframe: RecognizedFieldDetail<string | null> & { rawLabel?: string | null };
  currentVisiblePrice: RecognizedFieldDetail<number | null>;
  priceScale: RecognizedFieldDetail<number[]>;
  chartDirection: RecognizedFieldDetail<TrendDirection | null>;
  candlestickStructure: {
    detectedCandleColumns: number;
    activeColumnsRatio: number;
    bullishPixelRatio: number;
    bearishPixelRatio: number;
    plotBounds: { left: number; top: number; right: number; bottom: number };
    visibleHighPx: number | null;
    visibleLowPx: number | null;
    visibleHighPrice: number | null;
    visibleLowPrice: number | null;
    clarity: 'high' | 'medium' | 'low' | 'unreadable';
    confidence: number;
    status: RecognitionFieldState;
  };
  visibleIndicators: RecognizedFieldDetail<Array<{ name: string; rawText: string; confidence: number }>>;
  supportResistanceCandidates: RecognizedFieldDetail<{ supports: number[]; resistances: number[] }>;
  visibleTimestamps: RecognizedFieldDetail<string[]>;
  fieldsRequiringConfirmation: Array<'symbol' | 'timeframe'>;
  regionTexts: Record<string, string>;
}

export interface ChartRecognitionDetails {
  assetName: string;
  tradingSymbol: string | null;
  pairLabel: string | null;
  assetCategory: AssetCategory;
  platform: DetectedSourcePlatform;
  platformProfile?: PlatformProfileType;
  platformConfidence?: number;
  brokerName?: string | null;
  chartType: 'Candlestick' | 'Heikin Ashi' | 'Line' | 'Bar' | 'Unknown';
  timeframe: string | null;
  marketDirection: TrendDirection;
  chartVisualDirection?: TrendDirection | null;
  visibleCurrentPrice: number | null;
  extractedVisiblePrice?: number | null;
  currentPriceConfidence?: number;
  visibleHigh: number | null;
  visibleLow: number | null;
  priceScale: number[];
  priceScaleConfidence?: number;
  visibleTimestamps?: string[];
  timestampsConfidence?: number;
  visibleIndicators?: Array<{ name: string; rawText: string; confidence: number }>;
  indicatorsConfidence?: number;
  visualSupportCandidates?: number[];
  visualResistanceCandidates?: number[];
  supportResistanceConfidence?: number;
  imageClarityScore: number;
  candleClarity: 'high' | 'medium' | 'low' | 'unreadable';
  isValidChart: boolean;
  symbolConfidence: number;
  timeframeConfidence: number;
  symbolStatus?: RecognitionFieldState;
  timeframeStatus?: RecognitionFieldState;
  extractedIntelligence?: ExtractedChartIntelligence;
}

export interface PriceActionStructurePoint {
  direction: 'bullish' | 'bearish';
  price: number;
  noteAr: string;
  detectedAt?: string;
}

export interface PriceActionZoneItem {
  minPrice: number;
  maxPrice: number;
  strength?: string;
  type?: string;
  reasonAr: string;
}

export interface PriceActionAnalysis {
  marketStructure: string;
  higherHighsHigherLows: boolean;
  lowerHighsLowerLows: boolean;
  bos: PriceActionStructurePoint[];
  choch: PriceActionStructurePoint[];
  trendDirection: TrendDirection;
  supportLevels: number[];
  resistanceLevels: number[];
  supplyZones: PriceActionZoneItem[];
  demandZones: PriceActionZoneItem[];
  liquidityZones: PriceActionZoneItem[];
  liquiditySweep: string | null;
  stopHunt: string | null;
  breakoutFakeout: string | null;
  consolidationRange: { minPrice: number; maxPrice: number } | null;
  momentumAr: string;
  volatilityAr: string;
}

export type SmcElementCategory =
  | 'FVG'
  | 'IFVG'
  | 'BULLISH_OB'
  | 'BEARISH_OB'
  | 'BREAKER_BLOCK'
  | 'MITIGATION_BLOCK'
  | 'LIQUIDITY_POOL'
  | 'LIQUIDITY_SWEEP'
  | 'EQUAL_HIGHS'
  | 'EQUAL_LOWS'
  | 'SUPPLY_ZONE'
  | 'DEMAND_ZONE'
  | 'BSL'
  | 'SSL'
  | 'INDUCEMENT'
  | 'DISPLACEMENT'
  | 'IMBALANCE';

export interface SmcElementLocation {
  category: SmcElementCategory;
  minPrice: number;
  maxPrice: number;
  midPrice: number;
  direction?: 'bullish' | 'bearish' | 'neutral';
  status?: 'unmitigated' | 'partially_mitigated' | 'mitigated' | 'active' | 'swept';
  timeframe?: string;
  detectedAt?: string;
  validationStatus?: string;
  locationAr: string;
}

export interface SmartMoneyAnalysis {
  elements: SmcElementLocation[];
  premiumZone?: { minPrice: number; maxPrice: number } | null;
  discountZone?: { minPrice: number; maxPrice: number } | null;
  equilibriumZone?: { minPrice: number; maxPrice: number; zone?: string } | null;
  equilibriumPrice?: number | null;
  currentZonePosition: 'premium' | 'discount' | 'equilibrium' | 'unknown';
  summaryAr: string;
}

export interface IndicatorReading {
  name: string;
  valueText: string | null;
  signalAr: string | null;
  source: 'chart_visual' | 'market_feed' | 'not_available';
}

export type MtfTimeframeKey =
  | 'Monthly'
  | 'Weekly'
  | 'Daily'
  | 'H4'
  | 'H1'
  | 'M30'
  | 'M15'
  | 'M5'
  | 'M1';

export interface MultiTimeframeFrameSummary {
  timeframe: MtfTimeframeKey;
  available: boolean;
  trend: TrendDirection | 'unavailable';
  lastClose?: number | null;
  ema9?: number | null;
  ema20?: number | null;
  ema50?: number | null;
  ema100?: number | null;
  ema200?: number | null;
  rsi14?: number | null;
  isStale?: boolean;
  candleCount?: number;
  structureNoteAr: string;
}

export interface MultiTimeframeAnalysis {
  available: boolean;
  sourceLabel: string;
  noticeAr: string;
  longTermBias: TrendDirection | 'unavailable';
  mediumTermBias: TrendDirection | 'unavailable';
  shortTermBias: TrendDirection | 'unavailable';
  frames: MultiTimeframeFrameSummary[];
  confluencesAr: string[];
  strongConfluencesAr?: string[];
  weakConfluencesAr?: string[];
  conflictsAr: string[];
}

export interface InstitutionalTradeSetup {
  tradeType: TradeType;
  assetName: string;
  symbol: string;
  timeframe: string;
  marketDirection: TrendDirection;
  entryPrice: number;
  optimalEntryZone: { min: number; max: number; labelAr: string };
  alternativeEntryZone: { min: number; max: number; labelAr: string } | null;
  entrySelectionReasonsAr: string;
  executionMode: 'IMMEDIATE' | 'WAIT_CONFIRMATION';
  activationConditionsAr: string[];
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  rr1: number;
  rr2: number;
  rr3: number;
  riskRewardRatio: string;
  riskRewardRatioNumber?: number;
  stopDistanceAbs: number;
  stopDistancePct: number;
  invalidationPoint: number;
  invalidationConditionAr: string;
  validityDurationAr: string;
}

export interface SeparatedEvaluationMetrics {
  analysisConfidence: {
    score: number;
    labelAr: string;
    factorsAr: string[];
  };
  setupQuality: {
    score: number;
    grade: SetupGrade;
    labelAr: string;
    confluenceCount: number;
  };
  estimatedWinProbability: {
    isCalibrated: boolean;
    probabilityPercent: number | null;
    sampleSize: number;
    requiredSamples: number;
    displayLabelAr: string;
    methodologyNoteAr: string;
  };
}

export interface AlternativeScenarioItem {
  summaryAr: string;
  confirmationAr: string;
  invalidationAr: string;
  targetPrice?: number | null;
}

export interface AlternativeScenariosMatrix {
  bullish: AlternativeScenarioItem;
  bearish: AlternativeScenarioItem;
  neutral: AlternativeScenarioItem & { rangeBounds?: string | null };
}

export interface TenSectionReport {
  marketSummaryAr: string;
  overallTrendAr: string;
  marketStructureAr: string;
  smartMoneyAnalysisAr: string;
  technicalIndicatorsAr: string;
  entryStrategyAr: string;
  stopLossAndTargetsAr: string;
  riskManagementAr: string;
  alternativeScenariosAr: string;
  finalVerdictAr: string;
}

export interface PerformanceTrackerSummary {
  totalAnalyses: number;
  trackedSetups: number;
  verifiedClosed: number;
  pendingSetups: number;
  winsCount: number;
  lossesCount: number;
  tp1Hits: number;
  tp2Hits: number;
  tp3Hits: number;
  slHits: number;
  expiredOrInvalidated: number;
  winRatePct: number | null;
  lossRatePct: number | null;
  avgPlannedRR: number | null;
  calibrationSampleSize: number;
  calibrationRequiredSamples: number;
  isWinProbabilityCalibrated: boolean;
  byModel: Array<{
    model: string;
    total: number;
    closed: number;
    wins: number;
    losses: number;
    winRatePct: number | null;
  }>;
  byAsset: Array<{
    symbol: string;
    total: number;
    closed: number;
    wins: number;
    winRatePct: number | null;
  }>;
  byTimeframe: Array<{
    timeframe: string;
    total: number;
    closed: number;
    wins: number;
    winRatePct: number | null;
  }>;
  byGrade: Array<{
    grade: string;
    total: number;
    closed: number;
    wins: number;
    winRatePct: number | null;
  }>;
}

export interface AdminAnalystTelemetryMetrics {
  technicalExecution: {
    totalRequests: number;
    successfulAnalyses: number;
    failedAnalyses: number;
    needsConfirmationCount: number;
    technicalSuccessRatePct: number;
    totalTokensConsumed: number;
    activeUsersCount: number;
    totalProviderCostUsd: number;
    avgCostPerAnalysisUsd: number;
    avgLatencyMs: number;
    modelBreakdown: Array<{
      model: string;
      provider: string;
      requests: number;
      successes: number;
      failures: number;
      technicalSuccessRatePct: number;
      avgLatencyMs: number;
      totalAiTokens: number;
      estimatedCostUsd: number;
    }>;
    recentFailures: Array<{
      id: string;
      timestamp: string;
      userEmail: string;
      model: string;
      errorType: string;
      failedStage: string;
      reason: string;
      tokenCharged: number;
    }>;
  };
  tradeOutcomes: PerformanceTrackerSummary;
}

export interface PriceZone {
  label: string;
  minPrice: number;
  maxPrice: number;
  type: 'bullish_ob' | 'bearish_ob' | 'fvg' | 'liquidity_pool';
  notes?: string;
}

export interface ChartMarker {
  type: 'BOS' | 'CHoCH' | 'SUPPORT' | 'RESISTANCE';
  price: number;
  label: string;
  timeframe?: string;
}

export interface GranularConfidenceScores {
  ocr: number;               // 0-100%
  pairDetection: number;     // 0-100%
  timeframe: number;         // 0-100%
  priceScale: number;        // 0-100%
  trend: number;             // 0-100%
  liquidity: number;         // 0-100%
  entry: number;             // 0-100%
  stopLoss: number;          // 0-100%
  targets: number;           // 0-100%
}

export interface PipelineStageLog {
  stageName: string;
  input: string;
  output: string;
  success: boolean;
  reason?: string;
}

export interface DebugPipelineConsoleData {
  platformDetected: DetectedSourcePlatform;
  brokerName?: string;
  symbolExtracted: string;
  timeframeExtracted: string;
  currentPriceExtracted: number | null;
  priceScaleDetected: boolean;
  ocrConfidence: number;
  visionConfidence: number;
  imageQuality: string;
  validationResult: 'PASSED' | 'FAILED';
  analysisAllowed: boolean;
  missingFields: string[];
  abortReasonAr?: string;
  logs: PipelineStageLog[];

  // Image Debug Investigation Fields
  originalDimensions?: string;
  processedDimensions?: string;
  mimeType?: string;
  fileSizeFormatted?: string;
  originalFileSizeBytes?: number;
  processedFileSizeBytes?: number;
  imageHash?: string;
  isIdentical?: 'YES' | 'NO';
  differenceReason?: string;
  sentImageDebugUrl?: string;

  // API Error Debugging Fields
  errorType?:
    | 'API_ERROR'
    | 'AUTHENTICATION_ERROR'
    | 'MODEL_NOT_FOUND'
    | 'IMAGE_PARSING_FAILED'
    | 'OCR_FAILED'
    | 'RATE_LIMIT_EXCEEDED'
    | 'TIMEOUT_ERROR'
    | 'UNREADABLE_CHART'
    | 'UNREADABLE_PRICE_SCALE'
    | 'INVALID_TRADE_GEOMETRY'
    | 'INSUFFICIENT_MARKET_DATA'
    | 'INSUFFICIENT_TOKENS'
    | 'CONCURRENT_REQUEST'
    | 'LOW_CLARITY_NEEDS_CONFIRMATION'
    | null;
  modelUsed?: string;
  endpointCalled?: string;
  httpStatus?: number;
  rawResponseBodyText?: string;
  realRootCause?: string;
}

export interface ExtractedChartData {
  platform: DetectedSourcePlatform;
  broker?: string;
  pairSymbol: string;
  timeframe: string;
  currentPrice: number | null;
  lastVisiblePrice?: number | null;
  priceScaleDetected: boolean;
  isDataExtractable: boolean;
  unreadableReasonAr?: string;
  missingFields?: string[];
  marketStructureAr?: string;
  premiumDiscountZoneAr?: string;
}

export interface AIAnalysisResult {
  id: string;
  timestamp: string;
  assetType: AssetCategory;
  assetLabelAr: string;
  pairSymbol: string;
  timeframe: string;
  trend: TrendDirection;
  trendStrengthAr: string;
  confidenceScore: number; // 0-100% overall
  confidenceBreakdown?: GranularConfidenceScores;
  extractedData?: ExtractedChartData;
  isDataExtractable?: boolean;
  isAbortedResult?: boolean;
  unreadableReasonAr?: string;
  missingDataFields?: string[];
  debugPipeline?: DebugPipelineConsoleData;

  setupGrade: SetupGrade;
  tradeType: TradeType;
  
  // Platform Source
  detectedSource: DetectedSourcePlatform;
  brokerName?: string;
  
  // GoldPulse Rating Engine
  goldPulseScore: number; // e.g. 93 / 100
  goldPulseRating: GoldPulseRatingCategory;
  goldPulseScoreRationaleAr: string;
  
  // Risk Meter
  riskLevel: RiskLevelCategory;
  riskColor: string; // e.g. '#10B981', '#F59E0B', '#EF4444'
  
  // Trade levels (ONLY present when isDataExtractable === true)
  optimalEntry?: number | null;
  stopLoss?: number | null;
  takeProfit1?: number | null;
  takeProfit2?: number | null;
  takeProfit3?: number | null;
  riskRewardRatio?: string; // e.g. "1:3.5"
  
  // Key levels
  supportLevels: number[];
  resistanceLevels: number[];
  
  // SMC/ICT Advanced Elements
  orderBlocks: PriceZone[];
  fairValueGaps: PriceZone[];
  liquidityZones: PriceZone[];
  markers: ChartMarker[];
  premiumDiscountZoneAr?: string;
  
  // Scenarios and Rationale
  rationaleAr: string;
  entryConditionsAr: string;
  alternativeScenarioAr: string;
  invalidationDetailsAr: string;
  
  // Visual Document OCR Extraction Fields
  symbol?: string | null;
  currentPrice?: number | null;
  priceScale?: number[];
  entry?: number | null;
  tp1?: number | null;
  tp2?: number | null;
  tp3?: number | null;
  labels?: string[];
  zones?: string[];
  ocrConfidence?: number;
  visionData?: any;

  // Metadata
  rawImageUrl: string;
  annotatedImageUrl?: string;
  userId?: string;
  userEmail?: string;
  coinsSpent: number;
  isFreeAnalysis: boolean;
  modelUsed?: string;
  providerUsed?: string;
  executionTimeMs?: number;
  aiInputTokens?: number;
  aiOutputTokens?: number;
  estimatedApiCostUsd?: number;

  // Upgraded 9-Stage Multi-Timeframe & Institutional Output
  pipelineStages?: PipelineStageResult[];
  recognition?: ChartRecognitionDetails;
  priceAction?: PriceActionAnalysis;
  smcAnalysis?: SmartMoneyAnalysis;
  smartMoney?: SmartMoneyAnalysis;
  indicatorsList?: IndicatorReading[];
  mtfAnalysis?: MultiTimeframeAnalysis;
  multiTimeframe?: MultiTimeframeAnalysis;
  tradeSetupDetails?: InstitutionalTradeSetup;
  tradeSetup?: InstitutionalTradeSetup;
  evaluationMetrics?: SeparatedEvaluationMetrics;
  scenariosMatrix?: AlternativeScenariosMatrix;
  reportSections?: TenSectionReport;
  analysisMode?: AnalysisMode;
  dataFreshness?: DataFreshnessMeta;
  ohlcvCandles?: CandleDataPoint[];
  estimatedCostUsd?: number;
  latencyMs?: number;
  
  // Verification / Verify Later
  isTrackingActive?: boolean;
  verificationStatus?: VerificationStatusType;
  verificationNotesAr?: string;
  verifiedAt?: string;
  realizedProfitPips?: number;
  marketLastCheckedAt?: string;
  marketObservedPrice?: number | null;
  marketCheckNoteAr?: string;
  
  // Feedback
  userRating?: number; // 1-5 stars
  userFeedbackComment?: string;
  feedbackAt?: string;
  
  // Bookmark & Share
  isBookmarked?: boolean;
  shareToken?: string;
}

export interface AICreditPackage {
  id: string;
  nameEn?: string;
  nameAr: string;
  credits: number;
  bonusCredits?: number;
  priceUsd: number;
  priceEgp?: number;
  badgeEn?: string;
  badgeAr?: string;
  color?: string;
  descriptionEn?: string;
  descriptionAr?: string;
  isEnabled: boolean;
  isPopular?: boolean;
  isBestValue?: boolean;
  order?: number;
  icon?: string;
}

export interface CoinPackage extends AICreditPackage {
  coins?: number;
  bonusCoins?: number;
  isPopular?: boolean;
  isBestValue?: boolean;
}

export interface CouponCode {
  id: string;
  code: string;
  discountType: 'PERCENTAGE' | 'FIXED' | 'FIXED_USD';
  discountValue: number;
  expiresAt?: string;
  maxUses: number;
  currentUses: number;
  perUserLimit?: number;
  isEnabled: boolean;
  createdAt: string;
  descriptionAr?: string;
}

export interface CreditTransactionRecord {
  id: string;
  userId: string;
  userEmail: string;
  membershipTier: string;
  creditsBefore: number;
  creditsAdded: number;
  creditsUsed: number;
  creditsRemaining: number;
  reason: 'PURCHASE' | 'ANALYSIS' | 'REFUND' | 'MANUAL_ADJUSTMENT' | 'ADMIN_ACTION' | 'WELCOME_GIFT';
  packageId?: string;
  packageName?: string;
  couponCode?: string;
  amountPaidUsd?: number;
  paymentMethod?: string;
  timestamp: string;
  descriptionAr?: string;
  invoiceUrl?: string;
  type?: 'BUY' | 'CONSUMPTION' | 'BONUS' | 'REFUND';
  coins?: number;
}

export type CoinTransaction = CreditTransactionRecord;

export interface UserAchievement {
  id: string;
  code: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  iconName: string;
  isUnlocked: boolean;
  unlockedAt?: string;
  currentProgress: number;
  maxProgress: number;
  badgeColor: string;
}

export interface UserNotification {
  id: string;
  timestamp: string;
  titleAr: string;
  bodyAr: string;
  type: 'ANALYSIS_COMPLETE' | 'COINS_DEDUCTED' | 'FREE_RESET' | 'TARGET_HIT' | 'STOP_LOSS_HIT' | 'REPORT_UPDATED';
  isRead: boolean;
  linkUrl?: string;
}

export interface UserAnalyticsStats {
  totalAnalyses: number;
  successfulAnalyses: number;
  failedAnalyses: number;
  pendingAnalyses: number;
  winRatePercentage: number;
  accuracyPercentage: number;
  avgRiskRewardRatio: string;
  bestPair: string;
  mostUsedPair: string;
  mostUsedTimeframe: string;
  totalCoinsConsumed: number;
  totalCoinsPurchased: number;
  totalFreeCoinsGiven: number;
  analysesThisMonth: number;
  analysesThisWeek: number;
  lastActivityTimestamp?: string;
  monthlyHistory: { month: string; count: number; wins: number }[];
  weeklyHistory: { day: string; count: number }[];
}

export interface SystemLogEntry {
  id: string;
  timestamp: string;
  category: 'ANALYSIS' | 'PAYMENT' | 'COINS' | 'API' | 'ERROR' | 'SHARE' | 'FEEDBACK';
  action: string;
  userEmail: string;
  details: string;
  ip?: string;
  status: 'SUCCESS' | 'WARNING' | 'ERROR';
}

export interface UserAnalystUsage {
  userId: string;
  creditsBalance: number;
  welcomeCreditsGiven: number;
  hasReceivedWelcomeGift: boolean;
  totalCreditsPurchased: number;
  totalCreditsUsed: number;
  totalAnalysesCompleted: number;
  savedAnalyses: AIAnalysisResult[];
  hasUnlimitedCoins?: boolean;
  isAdminExempt?: boolean;
  lastAnalysisTimestamp?: string;
  // Legacy compatibility fallbacks
  freeAnalysesUsed?: number;
  lastFreeAnalysisTimestamp?: string;
  coinsBalance?: number;
  freeCoinsBalance?: number;
  paidCoinsBalance?: number;
}

export interface AIAnalystSettings {
  isServiceEnabled: boolean;
  provider: 'native' | 'gemini' | 'openai' | 'custom_proxy';
  apiKey: string;
  hasApiKey?: boolean;
  modelName: string;
  welcomeGiftCredits: number; // 5 lifetime credits
  creditsPerAnalysis: number; // 1 credit per chart
  maxImageSizeMb: number;
  allowedFormats: string[];
  bannerNoticeAr: string;
  
  // Enterprise Feature Toggles
  showConfidenceScore: boolean;
  showGoldPulseScore: boolean;
  showRiskMeter: boolean;
  enableVerifyLater: boolean;
  enableFeedback: boolean;
  enableShareLinks: boolean;
  enableBookmarks: boolean;
  enableAchievements: boolean;
  enableNotifications: boolean;

  // Developer & Admin Test Mode Settings
  isDevModeEnabled?: boolean;

  packages: AICreditPackage[];
  coupons?: CouponCode[];

  // Legacy compatibility fields
  coinsPerAnalysis?: number;
  freeLimitOnRegister?: number;
  freeLimitPer24h?: number;
  cooldownPeriodHours?: number;
  coinPriceUsd?: number;
  minRechargeUsd?: number;
  maxRechargeUsd?: number;
}

export interface AdminAnalystStats {
  totalAnalysesCount: number;
  totalCoinsConsumed: number;
  totalFreeGiven: number;
  estimatedApiCostUsd: number;
  totalRevenueUsd: number;
  successRatePercentage: number;
  topPairs: { pair: string; count: number }[];
  topTimeframes: { timeframe: string; count: number }[];
  topPlatforms: { platform: string; count: number }[];
  dailyAnalysesHistory: { date: string; count: number; coins: number }[];
  errorLogs: { id: string; timestamp: string; errorMsg: string; user: string }[];
}
