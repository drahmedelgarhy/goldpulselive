import type {
  AnalysisMode,
  AssetCategory,
  CandleDataPoint,
  DataFreshnessMeta,
  DetectedSourcePlatform,
  TrendDirection,
  TradeType,
  SetupGrade,
  ChartRecognitionDetails,
  ExtractedChartIntelligence,
  PlatformProfileType,
  RecognitionFieldState,
  PriceActionAnalysis,
  SmartMoneyAnalysis,
  IndicatorReading,
  MultiTimeframeAnalysis,
  InstitutionalTradeSetup,
  SeparatedEvaluationMetrics,
  AlternativeScenariosMatrix,
  TenSectionReport,
  PipelineStageResult,
} from '../../src/types/chartAnalyst';

export interface VisionZoneBound {
  minPrice: number;
  maxPrice: number;
  label?: string;
  timeframe?: string;
  detectedAt?: string;
  validationStatus?: 'active' | 'unmitigated' | 'partially_mitigated' | 'mitigated' | 'swept';
  status?: 'unmitigated' | 'mitigated' | 'active';
  locationAr?: string;
  direction?: 'bullish' | 'bearish' | 'neutral';
}

export interface VisionStructureEvent {
  price: number;
  direction: 'bullish' | 'bearish';
  noteAr?: string;
}

export interface VisionEngineOutput {
  isValidTradingChart: boolean;
  validationIssueAr?: string | null;
  candleClarity: 'high' | 'medium' | 'low' | 'unreadable';
  assetName: string | null;
  assetCategory: AssetCategory;
  symbol: string | null;
  symbolConfidence: number;
  timeframe: string | null;
  timeframeConfidence: number;
  chartType: 'Candlestick' | 'Heikin Ashi' | 'Line' | 'Bar' | 'Unknown';
  current_price: number | null;
  visible_high: number | null;
  visible_low: number | null;
  trend: 'bullish' | 'bearish' | 'sideways' | null;
  market_structure: string | null;
  higher_highs_higher_lows: boolean;
  lower_highs_lower_lows: boolean;
  swing_highs: number[];
  swing_lows: number[];
  support_levels: number[];
  resistance_levels: number[];
  supply_zones: (string | VisionZoneBound)[];
  demand_zones: (string | VisionZoneBound)[];
  bullish_order_blocks: (string | VisionZoneBound)[];
  bearish_order_blocks: (string | VisionZoneBound)[];
  breaker_blocks: (string | VisionZoneBound)[];
  mitigation_blocks: (string | VisionZoneBound)[];
  bullish_fvg: (string | VisionZoneBound)[];
  bearish_fvg: (string | VisionZoneBound)[];
  ifvg_zones: (string | VisionZoneBound)[];
  liquidity_zones: (string | VisionZoneBound)[];
  bsl_levels: number[];
  ssl_levels: number[];
  inducement_levels: (string | VisionZoneBound)[];
  displacement_notes: string | null;
  liquidity_sweep_notes: string | null;
  stop_hunt_notes: string | null;
  breakout_fakeout_notes: string | null;
  consolidation_range: { minPrice: number; maxPrice: number } | null;
  break_of_structure: (string | VisionStructureEvent)[];
  change_of_character: (string | VisionStructureEvent)[];
  equal_highs: number[];
  equal_lows: number[];
  premium_discount_zone: 'premium' | 'discount' | 'equilibrium' | null;
  volume_analysis: string | null;
  momentum: string | null;
  volatility: string | null;
  candle_patterns: string[];
  session: string | null;

  // Strictly null when NOT visible on uploaded chart
  atr: number | null;
  rsi: number | null;
  macd: string | null;
  ema20: number | null;
  ema50: number | null;
  ema200: number | null;
  bollinger_bands: string | null;
  vwap: number | null;
  fibonacci_levels: string | null;

  // Extra OCR & visual document fields
  priceScale?: number[];
  priceScaleConfidence?: number;
  currentPriceConfidence?: number;
  visibleTimestamps?: string[];
  timestampsConfidence?: number;
  visibleIndicators?: Array<{ name: string; rawText: string; confidence: number }>;
  indicatorsConfidence?: number;
  directionConfidence?: number;
  supportResistanceConfidence?: number;
  platformProfile?: PlatformProfileType;
  platformConfidence?: number;
  brokerName?: string | null;
  symbolStatus?: RecognitionFieldState;
  timeframeStatus?: RecognitionFieldState;
  fieldsRequiringConfirmation?: Array<'symbol' | 'timeframe'>;
  extractedIntelligence?: ExtractedChartIntelligence;
  labels?: string[];
  zones?: string[];
  ocrConfidence?: number;
  platformDetected?: DetectedSourcePlatform | string;
  rawTextExtracted?: string;
}

export interface DecisionEngineOutput {
  pairSymbol: string;
  assetName: string;
  timeframe: string;
  currentPrice: number;
  tradeType: TradeType;
  executionMode: 'IMMEDIATE' | 'WAIT_CONFIRMATION';
  activationConditionsAr: string[];
  optimalEntry: number;
  optimalEntryZone: { min: number; max: number; labelAr: string };
  alternativeEntryZone: { min: number; max: number; labelAr: string } | null;
  entrySelectionReasonsAr: string;
  stopLoss: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  invalidationPoint: number;
  validityDurationAr: string;
  riskRewardRatio: string;
  setupGrade: SetupGrade;
  riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk';
  riskColor: string;
  trend: TrendDirection;
  trendStrengthAr: string;
  rationaleAr: string;
  entryConditionsAr: string;
  alternativeScenarioAr: string;
  invalidationDetailsAr: string;
  supportLevels: number[];
  resistanceLevels: number[];
  orderBlocks: any[];
  fairValueGaps: any[];
  liquidityZones: any[];
  markers: any[];
  premiumDiscountZoneAr?: string;
  scenariosMatrix: AlternativeScenariosMatrix;
  reportSections: TenSectionReport;
  waitingDetails?: {
    waitingEntryZone: string;
    waitingTrigger: string;
    waitingStopLoss: number;
    waitingTargets: string;
    waitingReason: string;
    alternativeBullishScenario: string;
    alternativeBearishScenario: string;
  };
}

export interface NineStagePipelineResponse {
  success: boolean;
  analysisMode?: AnalysisMode;
  duplicatePrevented?: boolean;
  dataFreshness?: DataFreshnessMeta;
  needsConfirmation?: boolean;
  detectedPartial?: {
    symbol: string | null;
    symbolConfidence?: number;
    symbolStatus?: RecognitionFieldState;
    timeframe: string | null;
    timeframeConfidence?: number;
    timeframeStatus?: RecognitionFieldState;
    assetName?: string | null;
    assetCategory?: AssetCategory;
    currentPrice?: number | null;
    currentPriceConfidence?: number;
    priceScale?: number[];
    priceScaleConfidence?: number;
    chartDirection?: TrendDirection | null;
    directionConfidence?: number;
    visibleIndicators?: Array<{ name: string; rawText: string; confidence: number }>;
    visibleTimestamps?: string[];
    supportCandidates?: number[];
    resistanceCandidates?: number[];
    platform?: string | null;
    platformProfile?: PlatformProfileType;
    platformConfidence?: number;
    brokerName?: string | null;
    fieldsRequiringConfirmation?: Array<'symbol' | 'timeframe'>;
    extractedIntelligence?: ExtractedChartIntelligence;
  };
  error?: string;
  errorType?: string;
  failedStage?: string;
  httpStatus?: number;
  realRootCause?: string;
  rawResponseBody?: string;
  modelUsed?: string;
  providerUsed?: string;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  estimatedCostUsd?: number;
  latencyMs?: number;
  pipelineStages: PipelineStageResult[];
  analysis?: Record<string, any> & {
    recognition?: ChartRecognitionDetails;
    priceAction?: PriceActionAnalysis;
    smcAnalysis?: SmartMoneyAnalysis;
    indicatorsList?: IndicatorReading[];
    mtfAnalysis?: MultiTimeframeAnalysis;
    tradeSetupDetails?: InstitutionalTradeSetup;
    evaluationMetrics?: SeparatedEvaluationMetrics;
    scenariosMatrix?: AlternativeScenariosMatrix;
    reportSections?: TenSectionReport;
    ohlcvCandles?: CandleDataPoint[];
    dataFreshness?: DataFreshnessMeta;
  };
}
