/**
 * GoldPulse Live Egyptian Local Gold Pricing Engine — Domain Types
 * ---------------------------------------------------------------------------
 * Strictly separates:
 *  - Global Reference (XAU/USD * Bank USD/EGP / 31.1034768)
 *  - Verified Local Sagha Price (Commercial API, B2B Partner, or Approved Manual Override)
 *  - Price Gap (EGP & %), Local Premium, Dealer Bid/Ask Spread, Making Fee, Stamp & VAT
 *  - Implied Sagha Dollar (computed ONLY when verified local quote + fresh global XAU/USD exist)
 */

export type LocalGoldSourceId =
  | 'rapidapi_egypt_gold'
  | 'b2b_dahab_masr'
  | 'b2b_isagha'
  | 'b2b_gold_bullion'
  | 'manual_admin';

export type LocalGoldPricingMode =
  | 'live_local'
  | 'market_average'
  | 'manual_admin'
  | 'global_calculated';

export type LocalGoldAggregationMode = 'primary_with_fallback' | 'median_active';

export interface KaratQuote {
  sell: number;
  buy: number;
  spread: number;
}

export interface LocalEgyptKarats {
  k24: KaratQuote;
  k22: KaratQuote;
  k21: KaratQuote;
  k18: KaratQuote;
  k14: KaratQuote;
  goldPound: KaratQuote; // 8g of 21K
}

export interface GlobalReferenceKarats {
  xauUsd: number;
  bankUsdEgp: number;
  k24: number;
  k22: number;
  k21: number;
  k18: number;
  k14: number;
  goldPound: number;
  providerName: string;
  updatedAt: string | null;
  isFresh: boolean;
  isFallback: boolean;
}

export interface PriceGapBreakdown {
  /** Whether a verified local source was available (never true on global_calculated fallback) */
  isVerifiedLocal: boolean;
  /** Local 24K sell minus Global 24K theoretical (EGP/g) */
  gap24Egp: number | null;
  /** Local 21K sell minus Global 21K theoretical (EGP/g) */
  gap21Egp: number | null;
  /** Percentage gap relative to global theoretical price */
  gapPercent: number | null;
  /** Implied Sagha Dollar = (local24Sell * 31.1034768) / xauUsd — NULL unless verified local + fresh global! */
  saghaUsdEgp: number | null;
  /** Difference between Implied Sagha Dollar and Bank USD/EGP (NULL when saghaUsdEgp is NULL) */
  saghaDollarDeltaEgp: number | null;
  /** Pure dealer bid/ask spread (sell - buy) on 21K & 24K — strictly separate from Local Premium */
  dealerSpread21kEgp: number;
  dealerSpread24kEgp: number;
  /** Explicit conceptual separation guarantees (never mixed into raw gram price) */
  conceptualSeparation: {
    localPremiumNoteAr: string;
    localPremiumNoteEn: string;
    dealerSpreadNoteAr: string;
    dealerSpreadNoteEn: string;
    makingFeeExcluded: true;
    stampAndVatExcluded: true;
    makingFeeAndTaxNoteAr: string;
    makingFeeAndTaxNoteEn: string;
  };
}

export interface RawAdapterQuote {
  sourceId: LocalGoldSourceId;
  sourceLabelAr: string;
  sourceLabelEn: string;
  /** Whether this adapter already aggregated multiple sub-sources (e.g. RapidAPI source=all) */
  isMultiSourceAverage?: boolean;
  subSourcesUsed?: string[];
  karats: LocalEgyptKarats;
  providerUpdatedAt: string;
  fetchedAt: string;
  latencyMs: number;
  metadata?: Record<string, any>;
}

export interface LocalGoldAdapterResult {
  ok: boolean;
  configured: boolean;
  quote?: RawAdapterQuote;
  reason?: string;
  httpStatus?: number;
  latencyMs?: number;
}

export interface LocalGoldAdapter {
  readonly id: LocalGoldSourceId;
  readonly nameAr: string;
  readonly nameEn: string;
  readonly kind: 'commercial_api' | 'b2b_partner' | 'manual';
  readonly commercialNotesAr: string;
  readonly envVarsRequired: string[];
  isConfigured(nowMs?: number): boolean;
  fetchQuote(ctx: {
    timeoutMs: number;
    subSources?: string[];
    customFetcher?: typeof fetch;
    nowMs?: number;
  }): Promise<LocalGoldAdapterResult>;
}

export interface LocalGoldSourceSettings {
  enabled: boolean;
  priority: number;
  subSources?: string[];
}

export interface LocalGoldEngineConfig {
  enabled: boolean;
  primarySourceId: LocalGoldSourceId;
  fallbackSourceId: LocalGoldSourceId;
  aggregationMode: LocalGoldAggregationMode;
  refreshIntervalSec: number;
  maxStaleMinutes: number;
  maxJumpPercent: number;
  maxGapPercent: number;
  maxSpreadPercent: number;
  /** Admin-controlled explicit Sagha USD/EGP exchange rate (null = follow official global rate) */
  saghaDollarRateEgp?: number | null;
  /** Admin-controlled live offset between Egypt Sagha USD and official Bank USD/EGP (EGP) */
  saghaDollarDeltaEgp?: number;
  /** Dealer sell-minus-buy spread on 21K used when dynamic Sagha Dollar Offset is active (EGP) */
  saghaBuySpread21Egp?: number;
  sources: Record<LocalGoldSourceId, LocalGoldSourceSettings>;
  updatedAt: string;
  updatedBy: string;
}

export interface ManualOverrideRecord {
  id: string;
  k24Sell: number;
  k24Buy: number;
  k21Sell: number;
  k21Buy: number;
  k18Sell: number;
  k18Buy: number;
  k14Sell: number;
  k14Buy: number;
  sourceLabelAr: string;
  sourceLabelEn: string;
  reason: string;
  actorEmail: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
}

export interface AdapterHealthSnapshot {
  id: LocalGoldSourceId;
  nameAr: string;
  nameEn: string;
  kind: 'commercial_api' | 'b2b_partner' | 'manual';
  enabled: boolean;
  configured: boolean;
  status: 'healthy' | 'degraded' | 'stale' | 'unconfigured' | 'disabled' | 'error';
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  lastLatencyMs: number | null;
  lastK21Sell: number | null;
  lastError: string | null;
  commercialNotesAr: string;
  envVarsRequired: string[];
}

export interface LocalGoldSnapshot {
  success: boolean;
  mode: LocalGoldPricingMode;
  modeLabelAr: string;
  modeLabelEn: string;
  isLiveLocal: boolean;
  isStale: boolean;
  staleReason: string | null;
  sourceId: LocalGoldSourceId | 'global_reference' | 'dynamic_sagha_delta';
  sourceLabelAr: string;
  sourceLabelEn: string;
  subSourcesUsed: string[];
  karats: LocalEgyptKarats;
  globalReference: GlobalReferenceKarats;
  gap: PriceGapBreakdown;
  providerUpdatedAt: string | null;
  fetchedAt: string;
  expiresAt: string | null;
  disclaimerAr: string;
  disclaimerEn: string;
  anomalyWarnings: string[];
  /** Explicit admin Sagha USD rate (null when following official global rate) */
  dynamicSaghaRateEgp?: number | null;
  /** Active configured dynamic Sagha Dollar offset vs official Bank USD/EGP */
  dynamicSaghaDeltaEgp?: number;
  dynamicSaghaSpread21Egp?: number;
}

export interface LocalGoldHistoryRow {
  id: string;
  recordedAt: string;
  mode: LocalGoldPricingMode;
  sourceId: string;
  sourceLabelAr: string;
  k24Sell: number;
  k24Buy: number;
  k21Sell: number;
  k21Buy: number;
  k18Sell: number;
  k18Buy: number;
  k14Sell: number;
  k14Buy: number;
  goldPoundSell: number;
  globalXauUsd: number;
  bankUsdEgp: number;
  globalK24Egp: number;
  gap24Egp: number | null;
  gap21Egp: number | null;
  gapPercent: number | null;
  saghaUsdEgp: number | null;
  anomalyRejected: boolean;
  note: string | null;
}

export interface LocalGoldAuditRow {
  id: string;
  createdAt: string;
  actorEmail: string;
  action: string;
  details: Record<string, any>;
}
