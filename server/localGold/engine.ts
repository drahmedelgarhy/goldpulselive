/**
 * GoldPulse Live Egyptian Local Gold Pricing Engine — Core Orchestrator
 * ---------------------------------------------------------------------------
 * - Preserves Global Reference (XAU/USD + USD/EGP) independently at all times.
 * - Evaluates enabled adapters in priority order (or Median across active live sources).
 * - Enforces strict freshness & anomaly circuit breakers.
 * - Falls back cleanly to Global Reference (`global_calculated`) with explicit badge
 *   and `saghaUsdEgp: null` whenever no verified fresh local source is available.
 * - Logs real price changes and rejected anomalies durably in SQLite WAL.
 */
import { createDefaultLocalGoldAdapters } from './adapters';
import {
  aggregateQuotesMedian,
  buildCalculatedFallbackKarats,
  buildKaratQuote,
  computeGapAndSaghaDollar,
  computeGlobalReference,
  TROY_OUNCE_GRAMS,
  validateLocalQuote,
} from './pricingMath';
import { LocalGoldStorage } from './storage';
import type {
  AdapterHealthSnapshot,
  GlobalReferenceKarats,
  LocalGoldAdapter,
  LocalGoldEngineConfig,
  LocalGoldPricingMode,
  LocalGoldSnapshot,
  LocalGoldSourceId,
  RawAdapterQuote,
} from './types';

export interface GlobalMarketInput {
  xauUsd: number;
  bankUsdEgp: number;
  providerName?: string;
  updatedAt?: string | null;
  isFresh?: boolean;
  isFallback?: boolean;
}

export interface LocalGoldEngineDeps {
  getGlobalMarket: () => Promise<GlobalMarketInput>;
  dbPath?: string;
  adaptersOverride?: Partial<Record<LocalGoldSourceId, LocalGoldAdapter>>;
  customFetcher?: typeof fetch;
}

const MODE_LABELS: Record<LocalGoldPricingMode, { ar: string; en: string }> = {
  live_local: {
    ar: 'سعر صاغة محلي مباشر',
    en: 'Live Local Sagha Price',
  },
  market_average: {
    ar: 'متوسط أسعار السوق المحلي',
    en: 'Local Market Average',
  },
  manual_admin: {
    ar: 'سعر محلي محدّث يدويًا من الإدارة',
    en: 'Admin Manual Local Price',
  },
  global_calculated: {
    ar: 'سعر استرشادي محسوب من العالمي',
    en: 'Calculated Global Reference',
  },
};

const DISCLAIMER_AR =
  'الأسعار المعروضة أسعار ذهب خام استرشادية وفق المصدر المعلن ولا تشمل المصنعية أو رسوم الدمغة أو الضريبة، وقد تختلف من محل صاغة لآخر ومن محافظة لأخرى؛ كما قد يخصم التاجر 1% إلى 2% عند شراء المشغولات المستعملة.';
const DISCLAIMER_EN =
  'Displayed figures are indicative raw gold prices per the declared source, excluding making fees, hallmarking stamp fees, and VAT. Local shop prices may vary across governorates, and shops may deduct 1%–2% when buying used jewelry.';

export class LocalGoldPricingEngine {
  public readonly storage: LocalGoldStorage;
  private adapters: Record<LocalGoldSourceId, LocalGoldAdapter>;
  private getGlobalMarket: () => Promise<GlobalMarketInput>;
  private customFetcher?: typeof fetch;
  private cachedSnapshot: { snapshot: LocalGoldSnapshot; cachedAtMs: number } | null = null;
  private lastVerifiedK21Sell: number | null = null;
  private lastRecordedSignature: string | null = null;
  private healthBySource = new Map<LocalGoldSourceId, AdapterHealthSnapshot>();

  constructor(deps: LocalGoldEngineDeps) {
    this.storage = new LocalGoldStorage(deps.dbPath);
    this.getGlobalMarket = deps.getGlobalMarket;
    this.customFetcher = deps.customFetcher;
    this.adapters = {
      ...createDefaultLocalGoldAdapters(this.storage),
      ...(deps.adaptersOverride || {}),
    };
    this.initHealthMap();
  }

  private initHealthMap(): void {
    const cfg = this.storage.getConfig();
    for (const adapter of Object.values(this.adapters)) {
      const s = cfg.sources[adapter.id];
      const configured = adapter.isConfigured();
      this.healthBySource.set(adapter.id, {
        id: adapter.id,
        nameAr: adapter.nameAr,
        nameEn: adapter.nameEn,
        kind: adapter.kind,
        enabled: Boolean(s?.enabled),
        configured,
        status: !s?.enabled ? 'disabled' : configured ? 'degraded' : 'unconfigured',
        lastCheckedAt: null,
        lastSuccessAt: null,
        lastLatencyMs: null,
        lastK21Sell: null,
        lastError: null,
        commercialNotesAr: adapter.commercialNotesAr,
        envVarsRequired: adapter.envVarsRequired,
      });
    }
  }

  public invalidateCache(): void {
    this.cachedSnapshot = null;
  }

  public getCachedSnapshotSync(): LocalGoldSnapshot | null {
    return this.cachedSnapshot?.snapshot || null;
  }

  public getConfig(): LocalGoldEngineConfig {
    return this.storage.getConfig();
  }

  public updateConfig(patch: Partial<LocalGoldEngineConfig>, actorEmail: string): LocalGoldEngineConfig {
    const current = this.storage.getConfig();
    let cleanRate: number | null = current.saghaDollarRateEgp ?? null;
    let resetDeltaBecauseRateCleared = false;
    if ('saghaDollarRateEgp' in patch) {
      const r = patch.saghaDollarRateEgp;
      if (r === null || Number(r) === 0 || (typeof r === 'string' && String(r).trim() === '')) {
        cleanRate = null;
        resetDeltaBecauseRateCleared = patch.saghaDollarDeltaEgp === undefined;
      } else if (Number.isFinite(Number(r)) && Number(r) >= 10) {
        cleanRate = Math.round(Math.max(10, Math.min(250, Number(r))) * 100) / 100;
      }
    }
    const rawDelta = resetDeltaBecauseRateCleared
      ? 0
      : patch.saghaDollarDeltaEgp !== undefined
        ? Number(patch.saghaDollarDeltaEgp)
        : Number(current.saghaDollarDeltaEgp ?? 0);
    const cleanDelta = Number.isFinite(rawDelta)
      ? Math.round(Math.max(-15, Math.min(25, rawDelta)) * 100) / 100
      : 0;
    const rawSpread21 =
      patch.saghaBuySpread21Egp !== undefined
        ? Number(patch.saghaBuySpread21Egp)
        : Number(current.saghaBuySpread21Egp ?? 20);
    const cleanSpread21 = Number.isFinite(rawSpread21)
      ? Math.max(0, Math.min(200, Math.round(rawSpread21)))
      : 20;

    const merged: LocalGoldEngineConfig = {
      ...current,
      ...patch,
      refreshIntervalSec: Math.max(30, Math.min(3600, Number(patch.refreshIntervalSec ?? current.refreshIntervalSec))),
      maxStaleMinutes: Math.max(5, Math.min(1440, Number(patch.maxStaleMinutes ?? current.maxStaleMinutes))),
      maxJumpPercent: Math.max(1, Math.min(25, Number(patch.maxJumpPercent ?? current.maxJumpPercent))),
      maxGapPercent: Math.max(5, Math.min(50, Number(patch.maxGapPercent ?? current.maxGapPercent))),
      maxSpreadPercent: Math.max(1, Math.min(20, Number(patch.maxSpreadPercent ?? current.maxSpreadPercent))),
      saghaDollarRateEgp: cleanRate,
      saghaDollarDeltaEgp: cleanDelta,
      saghaBuySpread21Egp: cleanSpread21,
      sources: {
        ...current.sources,
        ...(patch.sources || {}),
      },
      updatedBy: actorEmail,
      updatedAt: new Date().toISOString(),
    };
    const saved = this.storage.saveConfig(merged);
    this.storage.appendAudit(actorEmail, 'update_config', {
      enabled: saved.enabled,
      primarySourceId: saved.primarySourceId,
      fallbackSourceId: saved.fallbackSourceId,
      aggregationMode: saved.aggregationMode,
      refreshIntervalSec: saved.refreshIntervalSec,
      maxStaleMinutes: saved.maxStaleMinutes,
      maxJumpPercent: saved.maxJumpPercent,
      maxGapPercent: saved.maxGapPercent,
      saghaDollarRateEgp: saved.saghaDollarRateEgp ?? null,
      saghaDollarDeltaEgp: saved.saghaDollarDeltaEgp ?? 0,
      saghaBuySpread21Egp: saved.saghaBuySpread21Egp ?? 20,
    });
    this.invalidateCache();
    return saved;
  }

  public getAdapterHealthList(): AdapterHealthSnapshot[] {
    const cfg = this.storage.getConfig();
    return Object.values(this.adapters).map((adapter) => {
      const existing = this.healthBySource.get(adapter.id);
      const s = cfg.sources[adapter.id];
      const configured = adapter.isConfigured();
      const enabled = Boolean(s?.enabled);
      let status = existing?.status || 'unconfigured';
      if (!enabled) status = 'disabled';
      else if (!configured) status = 'unconfigured';
      return {
        id: adapter.id,
        nameAr: adapter.nameAr,
        nameEn: adapter.nameEn,
        kind: adapter.kind,
        enabled,
        configured,
        status,
        lastCheckedAt: existing?.lastCheckedAt || null,
        lastSuccessAt: existing?.lastSuccessAt || null,
        lastLatencyMs: existing?.lastLatencyMs ?? null,
        lastK21Sell: existing?.lastK21Sell ?? null,
        lastError: existing?.lastError || null,
        commercialNotesAr: adapter.commercialNotesAr,
        envVarsRequired: adapter.envVarsRequired,
      };
    });
  }

  private updateHealth(
    id: LocalGoldSourceId,
    patch: Partial<AdapterHealthSnapshot>
  ): void {
    const prev = this.healthBySource.get(id);
    if (!prev) return;
    this.healthBySource.set(id, { ...prev, ...patch });
  }

  private getOrderedEnabledSourceIds(cfg: LocalGoldEngineConfig): LocalGoldSourceId[] {
    const allIds: LocalGoldSourceId[] = [
      'rapidapi_egypt_gold',
      'b2b_dahab_masr',
      'b2b_isagha',
      'b2b_gold_bullion',
      'manual_admin',
    ];
    const enabled = allIds.filter((id) => cfg.sources[id]?.enabled);
    const ordered: LocalGoldSourceId[] = [];
    if (enabled.includes(cfg.primarySourceId)) ordered.push(cfg.primarySourceId);
    if (cfg.fallbackSourceId !== cfg.primarySourceId && enabled.includes(cfg.fallbackSourceId)) {
      ordered.push(cfg.fallbackSourceId);
    }
    const rest = enabled
      .filter((id) => !ordered.includes(id))
      .sort((a, b) => (cfg.sources[a]?.priority ?? 99) - (cfg.sources[b]?.priority ?? 99));
    return [...ordered, ...rest];
  }

  public async getSnapshot(opts: { forceFresh?: boolean; nowMs?: number } = {}): Promise<LocalGoldSnapshot> {
    const cfg = this.storage.getConfig();
    const nowMs = opts.nowMs ?? Date.now();
    const rawRate = cfg.saghaDollarRateEgp;
    const configuredRate =
      rawRate !== null && rawRate !== undefined && Number.isFinite(Number(rawRate)) && Number(rawRate) >= 10
        ? Math.round(Math.max(10, Math.min(250, Number(rawRate))) * 100) / 100
        : null;
    const configuredDelta = Number(cfg.saghaDollarDeltaEgp ?? 0);
    const configuredSpread21 = Math.max(0, Math.round(Number(cfg.saghaBuySpread21Egp ?? 20)));
    const hasConfiguredDelta = Number.isFinite(configuredDelta) && Math.abs(configuredDelta) >= 0.01;
    const hasCustomSagha = configuredRate !== null || hasConfiguredDelta;
    // When explicit Sagha Dollar or Dynamic Offset is active, refresh every 15s so local prices track XAU/USD smoothly in real time
    const ttlMs = (hasCustomSagha ? 15 : Math.max(15, cfg.refreshIntervalSec)) * 1000;

    if (!opts.forceFresh && this.cachedSnapshot && nowMs - this.cachedSnapshot.cachedAtMs < ttlMs) {
      const expIso = this.cachedSnapshot.snapshot.expiresAt;
      const isExpired = expIso ? Date.parse(expIso) <= nowMs : false;
      if (!isExpired) {
        return this.cachedSnapshot.snapshot;
      }
    }

    // 1. Always compute independent Global Reference first
    const rawGlobal = await this.getGlobalMarket();
    const globalRef: GlobalReferenceKarats = computeGlobalReference(rawGlobal);

    const anomalyWarnings: string[] = [];
    const fetchedAt = new Date(nowMs).toISOString();

    if (!cfg.enabled) {
      const snap = this.buildFallbackSnapshot(
        globalRef,
        fetchedAt,
        'local_engine_disabled_by_admin',
        anomalyWarnings,
        0,
        configuredSpread21,
        null
      );
      this.cachedSnapshot = { snapshot: snap, cachedAtMs: nowMs };
      return snap;
    }

    const orderedIds = this.getOrderedEnabledSourceIds(cfg);
    const validQuotes: RawAdapterQuote[] = [];
    let staleNotice: string | null = null;

    for (const id of orderedIds) {
      const adapter = this.adapters[id];
      if (!adapter) continue;
      const srcCfg = cfg.sources[id];
      const configured = adapter.isConfigured(nowMs);

      if (!configured) {
        this.updateHealth(id, {
          enabled: true,
          configured: false,
          status: 'unconfigured',
          lastCheckedAt: fetchedAt,
          lastError: id === 'manual_admin' ? 'no_active_manual_override' : 'credentials_not_configured',
        });
        continue;
      }

      const res = await adapter.fetchQuote({
        timeoutMs: 6000,
        subSources: srcCfg?.subSources,
        customFetcher: this.customFetcher,
        nowMs,
      });

      if (!res.ok || !res.quote) {
        this.updateHealth(id, {
          enabled: true,
          configured: res.configured,
          status: res.configured ? 'error' : 'unconfigured',
          lastCheckedAt: fetchedAt,
          lastLatencyMs: res.latencyMs ?? null,
          lastError: res.reason || 'fetch_failed',
        });
        if (res.reason === 'manual_override_expired') {
          staleNotice = 'manual_override_expired';
        }
        continue;
      }

      const validation = validateLocalQuote({
        quote: res.quote,
        globalRef,
        config: cfg,
        previousK21Sell: id === 'manual_admin' ? null : this.lastVerifiedK21Sell,
        nowMs,
        ignoreStaleForManualExpiry: id === 'manual_admin',
      });

      if (!validation.valid) {
        this.updateHealth(id, {
          enabled: true,
          configured: true,
          status: validation.stale ? 'stale' : 'degraded',
          lastCheckedAt: fetchedAt,
          lastLatencyMs: res.latencyMs ?? null,
          lastK21Sell: res.quote.karats.k21.sell,
          lastError: validation.reasons.join(', '),
        });
        anomalyWarnings.push(`${id}: ${validation.reasons.join(', ')}`);
        if (validation.stale) staleNotice = `${id}:${validation.reasons.join(',')}`;

        if (validation.anomaly) {
          this.storage.insertHistory({
            recordedAt: fetchedAt,
            mode: 'global_calculated',
            sourceId: id,
            sourceLabelAr: res.quote.sourceLabelAr,
            k24Sell: res.quote.karats.k24.sell,
            k24Buy: res.quote.karats.k24.buy,
            k21Sell: res.quote.karats.k21.sell,
            k21Buy: res.quote.karats.k21.buy,
            k18Sell: res.quote.karats.k18.sell,
            k18Buy: res.quote.karats.k18.buy,
            k14Sell: res.quote.karats.k14.sell,
            k14Buy: res.quote.karats.k14.buy,
            goldPoundSell: res.quote.karats.goldPound.sell,
            globalXauUsd: globalRef.xauUsd,
            bankUsdEgp: globalRef.bankUsdEgp,
            globalK24Egp: globalRef.k24,
            gap24Egp: null,
            gap21Egp: null,
            gapPercent: null,
            saghaUsdEgp: null,
            anomalyRejected: true,
            note: `rejected:${validation.reasons.join('|')}`,
          });
        }
        continue;
      }

      this.updateHealth(id, {
        enabled: true,
        configured: true,
        status: 'healthy',
        lastCheckedAt: fetchedAt,
        lastSuccessAt: fetchedAt,
        lastLatencyMs: res.latencyMs ?? null,
        lastK21Sell: res.quote.karats.k21.sell,
        lastError: null,
      });
      validQuotes.push(res.quote);

      // In primary_with_fallback mode, stop as soon as highest-priority valid source succeeds!
      if (cfg.aggregationMode === 'primary_with_fallback') {
        break;
      }
    }

    // 2. Build final snapshot from valid local quote(s) OR honest global fallback
    let snapshot: LocalGoldSnapshot;
    const liveApiQuotes = validQuotes.filter((q) => q.sourceId !== 'manual_admin');

    if (cfg.aggregationMode === 'median_active' && liveApiQuotes.length >= 2) {
      const medianKarats = aggregateQuotesMedian(liveApiQuotes);
      const gap = computeGapAndSaghaDollar({
        localKarats: medianKarats,
        globalRef,
        isVerifiedLocal: true,
        isLocalFresh: true,
      });
      const used = liveApiQuotes.map((q) => q.sourceId);
      const latestProviderTs = liveApiQuotes
        .map((q) => Date.parse(q.providerUpdatedAt))
        .filter(Number.isFinite)
        .sort((a, b) => b - a)[0];

      snapshot = {
        success: true,
        mode: 'market_average',
        modeLabelAr: MODE_LABELS.market_average.ar,
        modeLabelEn: MODE_LABELS.market_average.en,
        isLiveLocal: true,
        isStale: false,
        staleReason: null,
        sourceId: liveApiQuotes[0].sourceId,
        sourceLabelAr: `متوسط السوق المحلي (${liveApiQuotes.length} مصادر معتمدة)`,
        sourceLabelEn: `Local Market Median (${liveApiQuotes.length} verified sources)`,
        subSourcesUsed: used,
        karats: medianKarats,
        globalReference: globalRef,
        gap,
        providerUpdatedAt: latestProviderTs ? new Date(latestProviderTs).toISOString() : fetchedAt,
        fetchedAt,
        expiresAt: null,
        disclaimerAr: DISCLAIMER_AR,
        disclaimerEn: DISCLAIMER_EN,
        anomalyWarnings,
        dynamicSaghaDeltaEgp: configuredDelta,
        dynamicSaghaSpread21Egp: configuredSpread21,
      };
      this.lastVerifiedK21Sell = medianKarats.k21.sell;
    } else if (validQuotes.length >= 1) {
      const chosen = validQuotes[0];
      const mode: LocalGoldPricingMode =
        chosen.sourceId === 'manual_admin'
          ? 'manual_admin'
          : chosen.isMultiSourceAverage
          ? 'market_average'
          : 'live_local';
      const gap = computeGapAndSaghaDollar({
        localKarats: chosen.karats,
        globalRef,
        isVerifiedLocal: true,
        isLocalFresh: true,
      });
      snapshot = {
        success: true,
        mode,
        modeLabelAr: MODE_LABELS[mode].ar,
        modeLabelEn: MODE_LABELS[mode].en,
        isLiveLocal: mode === 'live_local' || mode === 'market_average',
        isStale: false,
        staleReason: null,
        sourceId: chosen.sourceId,
        sourceLabelAr: chosen.sourceLabelAr,
        sourceLabelEn: chosen.sourceLabelEn,
        subSourcesUsed: chosen.subSourcesUsed || [chosen.sourceId],
        karats: chosen.karats,
        globalReference: globalRef,
        gap,
        providerUpdatedAt: chosen.providerUpdatedAt,
        fetchedAt,
        expiresAt: chosen.metadata?.expiresAt || null,
        disclaimerAr: DISCLAIMER_AR,
        disclaimerEn: DISCLAIMER_EN,
        anomalyWarnings,
        dynamicSaghaRateEgp: configuredRate,
        dynamicSaghaDeltaEgp: configuredDelta,
        dynamicSaghaSpread21Egp: configuredSpread21,
      };
      this.lastVerifiedK21Sell = chosen.karats.k21.sell;
    } else if (hasCustomSagha && globalRef.xauUsd > 500 && globalRef.bankUsdEgp > 5) {
      snapshot = this.buildDynamicSaghaDeltaSnapshot(
        globalRef,
        configuredDelta,
        configuredSpread21,
        fetchedAt,
        anomalyWarnings,
        configuredRate
      );
      this.lastVerifiedK21Sell = snapshot.karats.k21.sell;
    } else {
      snapshot = this.buildFallbackSnapshot(
        globalRef,
        fetchedAt,
        staleNotice || 'no_active_verified_local_source',
        anomalyWarnings,
        0,
        configuredSpread21,
        null
      );
    }

    this.recordHistoryIfChanged(snapshot);
    this.cachedSnapshot = { snapshot, cachedAtMs: nowMs };
    return snapshot;
  }

  private buildDynamicSaghaDeltaSnapshot(
    globalRef: GlobalReferenceKarats,
    deltaEgp: number,
    spread21Egp: number,
    fetchedAt: string,
    anomalyWarnings: string[],
    explicitRateEgp: number | null = null
  ): LocalGoldSnapshot {
    const cleanRate =
      explicitRateEgp !== null && Number.isFinite(explicitRateEgp) && explicitRateEgp >= 10
        ? Math.round(Math.max(10, Math.min(250, explicitRateEgp)) * 100) / 100
        : null;
    const cleanDelta = Math.round(deltaEgp * 100) / 100;
    const sp21 = Math.max(0, Math.round(spread21Egp));
    const effectiveSaghaUsd =
      cleanRate !== null
        ? cleanRate
        : Math.max(1, Math.round((globalRef.bankUsdEgp + cleanDelta) * 100) / 100);
    const effectiveDelta = Math.round((effectiveSaghaUsd - globalRef.bankUsdEgp) * 100) / 100;

    const k24Sell = Math.round((globalRef.xauUsd * effectiveSaghaUsd) / TROY_OUNCE_GRAMS);
    const k22Sell = Math.round((k24Sell * 22) / 24);
    const k21Sell = Math.round((k24Sell * 21) / 24);
    const k18Sell = Math.round((k24Sell * 18) / 24);
    const k14Sell = Math.round((k24Sell * 14) / 24);

    const sp24 = Math.round((sp21 * 24) / 21);
    const sp22 = Math.round((sp21 * 22) / 21);
    const sp18 = Math.round((sp21 * 18) / 21);
    const sp14 = Math.round((sp21 * 14) / 21);

    const karats = {
      k24: buildKaratQuote(k24Sell, Math.max(0, k24Sell - sp24)),
      k22: buildKaratQuote(k22Sell, Math.max(0, k22Sell - sp22)),
      k21: buildKaratQuote(k21Sell, Math.max(0, k21Sell - sp21)),
      k18: buildKaratQuote(k18Sell, Math.max(0, k18Sell - sp18)),
      k14: buildKaratQuote(k14Sell, Math.max(0, k14Sell - sp14)),
      goldPound: buildKaratQuote(k21Sell * 8, Math.max(0, (k21Sell - sp21) * 8)),
    };

    const computedGap = computeGapAndSaghaDollar({
      localKarats: karats,
      globalRef,
      isVerifiedLocal: true,
      isLocalFresh: true,
    });
    const gap = {
      ...computedGap,
      saghaUsdEgp: effectiveSaghaUsd,
      saghaDollarDeltaEgp: effectiveDelta,
    };
    const sign = effectiveDelta > 0 ? '+' : '';
    return {
      success: true,
      mode: 'live_local',
      modeLabelAr:
        cleanRate !== null
          ? 'سعر الصاغة الحي (بدولار الصاغة المعتمد)'
          : 'سعر صاغة حي (فارق دولار الصاغة التلقائي)',
      modeLabelEn:
        cleanRate !== null
          ? 'Live Sagha Price (Admin Sagha USD Rate)'
          : 'Live Sagha Price (Dynamic Sagha Dollar Offset)',
      isLiveLocal: true,
      isStale: false,
      staleReason: null,
      sourceId: 'dynamic_sagha_delta',
      sourceLabelAr:
        cleanRate !== null
          ? `تسعير الصاغة التلقائي على دولار الصاغة (${effectiveSaghaUsd.toFixed(2)} ج.م)`
          : `دولار الصاغة الحي (${sign}${cleanDelta.toFixed(2)} ج.م عن الدولار البنكي)`,
      sourceLabelEn:
        cleanRate !== null
          ? `Auto Sagha Pricing at ${effectiveSaghaUsd.toFixed(2)} EGP/USD`
          : `Dynamic Sagha Dollar (${sign}${cleanDelta.toFixed(2)} EGP vs Bank USD)`,
      subSourcesUsed: ['dynamic_sagha_delta'],
      karats,
      globalReference: globalRef,
      gap,
      providerUpdatedAt: globalRef.updatedAt || fetchedAt,
      fetchedAt,
      expiresAt: null,
      disclaimerAr: DISCLAIMER_AR,
      disclaimerEn: DISCLAIMER_EN,
      anomalyWarnings,
      dynamicSaghaRateEgp: cleanRate,
      dynamicSaghaDeltaEgp: effectiveDelta,
      dynamicSaghaSpread21Egp: sp21,
    };
  }

  private buildFallbackSnapshot(
    globalRef: GlobalReferenceKarats,
    fetchedAt: string,
    reason: string,
    anomalyWarnings: string[],
    dynamicSaghaDeltaEgp = 0,
    dynamicSaghaSpread21Egp = 20,
    dynamicSaghaRateEgp: number | null = null
  ): LocalGoldSnapshot {
    const karats = buildCalculatedFallbackKarats(globalRef);
    const gap = computeGapAndSaghaDollar({
      localKarats: karats,
      globalRef,
      isVerifiedLocal: false,
      isLocalFresh: false,
    });
    return {
      success: true,
      mode: 'global_calculated',
      modeLabelAr: MODE_LABELS.global_calculated.ar,
      modeLabelEn: MODE_LABELS.global_calculated.en,
      isLiveLocal: false,
      isStale: Boolean(reason && reason.includes('stale')),
      staleReason: reason,
      sourceId: 'global_reference',
      sourceLabelAr: 'السعر العالمي المرجعي المحوّل بسعر الصرف البنكي',
      sourceLabelEn: 'Global Spot Reference Converted at Official FX',
      subSourcesUsed: [],
      karats,
      globalReference: globalRef,
      gap,
      providerUpdatedAt: globalRef.updatedAt || fetchedAt,
      fetchedAt,
      expiresAt: null,
      disclaimerAr: DISCLAIMER_AR,
      disclaimerEn: DISCLAIMER_EN,
      anomalyWarnings,
      dynamicSaghaRateEgp,
      dynamicSaghaDeltaEgp,
      dynamicSaghaSpread21Egp,
    };
  }

  private recordHistoryIfChanged(snap: LocalGoldSnapshot): void {
    const sig = `${snap.mode}|${snap.sourceId}|${snap.karats.k21.sell}|${snap.karats.k21.buy}|${snap.karats.k24.sell}`;
    if (sig === this.lastRecordedSignature) return;
    this.lastRecordedSignature = sig;
    this.storage.insertHistory({
      recordedAt: snap.fetchedAt,
      mode: snap.mode,
      sourceId: snap.sourceId,
      sourceLabelAr: snap.sourceLabelAr,
      k24Sell: snap.karats.k24.sell,
      k24Buy: snap.karats.k24.buy,
      k21Sell: snap.karats.k21.sell,
      k21Buy: snap.karats.k21.buy,
      k18Sell: snap.karats.k18.sell,
      k18Buy: snap.karats.k18.buy,
      k14Sell: snap.karats.k14.sell,
      k14Buy: snap.karats.k14.buy,
      goldPoundSell: snap.karats.goldPound.sell,
      globalXauUsd: snap.globalReference.xauUsd,
      bankUsdEgp: snap.globalReference.bankUsdEgp,
      globalK24Egp: snap.globalReference.k24,
      gap24Egp: snap.gap.gap24Egp,
      gap21Egp: snap.gap.gap21Egp,
      gapPercent: snap.gap.gapPercent,
      saghaUsdEgp: snap.gap.saghaUsdEgp,
      anomalyRejected: false,
      note: snap.staleReason,
    });
  }
}
