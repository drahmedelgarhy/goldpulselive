import type { VisionEngineOutput, DecisionEngineOutput } from './types';
import type { MtfComputationResult } from './mtfIntelligenceService';
import type { TechnicalSnapshot } from './nativeTechnicalEngine';
import type { NativeSmcOutput } from './nativeSmcEngine';
import { roundPrice } from './nativeTechnicalEngine';
import type { SetupGrade, TradeType, TrendDirection } from '../../src/types/chartAnalyst';

export interface DecisionCallResult {
  success: boolean;
  data?: DecisionEngineOutput;
  rawText?: string;
  error?: string;
  errorType?: string;
  httpStatus?: number;
  inputTokens?: number;
  outputTokens?: number;
  ruleEvaluation?: {
    finalScore: number;
    calculatedDecision: 'BUY' | 'SELL' | 'WAIT';
    breakdown: string[];
  };
}

export function evaluateTechnicalRules(
  vis: VisionEngineOutput,
  mtf?: MtfComputationResult,
  nativeTech?: TechnicalSnapshot,
  nativeSmc?: NativeSmcOutput
): {
  finalScore: number;
  calculatedDecision: 'BUY' | 'SELL' | 'WAIT';
  breakdown: string[];
} {
  let score = 50;
  const breakdown: string[] = [];

  // 1. Higher Timeframe Alignment (Weight ~30%)
  if (mtf?.mtfAnalysis?.available) {
    const lt = mtf.mtfAnalysis.longTermBias;
    const mt = mtf.mtfAnalysis.mediumTermBias;
    let htfDelta = 0;
    if (lt === 'bullish') htfDelta += 9;
    else if (lt === 'bearish') htfDelta -= 9;
    if (mt === 'bullish') htfDelta += 9;
    else if (mt === 'bearish') htfDelta -= 9;
    if (lt !== 'unavailable' && mt !== 'unavailable' && lt === mt && lt !== 'sideways') {
      htfDelta += lt === 'bullish' ? 4 : -4;
    }
    score += htfDelta;
    breakdown.push(`1. توافق الأطر العليا (HTF Bias: Long=${lt}, Medium=${mt}): ${htfDelta >= 0 ? `+${htfDelta}` : htfDelta}`);
  } else {
    breakdown.push('1. توافق الأطر العليا: غير متوفر (0)');
  }

  // 2. Target Timeframe Structure & EMA Alignment (Weight ~25%)
  let structDelta = 0;
  const tech = nativeTech;
  if (tech) {
    if (tech.structure.trend === 'bullish') structDelta += 8;
    else if (tech.structure.trend === 'bearish') structDelta -= 8;

    if (tech.ema.ema20 !== null && tech.ema.ema50 !== null) {
      if (tech.currentPrice > tech.ema.ema20 && tech.ema.ema20 > tech.ema.ema50) structDelta += 4;
      else if (tech.currentPrice < tech.ema.ema20 && tech.ema.ema20 < tech.ema.ema50) structDelta -= 4;
    }
    if (tech.ema.ema200 !== null) {
      if (tech.currentPrice > tech.ema.ema200) structDelta += 3;
      else if (tech.currentPrice < tech.ema.ema200) structDelta -= 3;
    }
  } else {
    const tr = (vis.trend || '').toLowerCase();
    if (tr.includes('bull')) structDelta += 10;
    else if (tr.includes('bear')) structDelta -= 10;
  }

  const bosEvents = nativeSmc?.bosEvents || [];
  const latestBos = bosEvents[bosEvents.length - 1];
  if (latestBos) {
    structDelta += latestBos.direction === 'bullish' ? 4 : -4;
  }
  const chochEvents = nativeSmc?.chochEvents || [];
  const latestChoch = chochEvents[chochEvents.length - 1];
  if (latestChoch) {
    structDelta += latestChoch.direction === 'bullish' ? 3 : -3;
  }
  score += Math.max(-18, Math.min(18, structDelta));
  breakdown.push(`2. الهيكل السعري والمتوسطات EMA (Trend/BOS/CHoCH): ${structDelta >= 0 ? `+${structDelta}` : structDelta}`);

  // 3. Smart Money Concepts (Weight ~25%)
  let smcDelta = 0;
  const smcElems = nativeSmc?.smcAnalysis.elements || [];
  if (nativeSmc) {
    const pos = nativeSmc.smcAnalysis.currentZonePosition;
    if (pos === 'discount') smcDelta += 4;
    else if (pos === 'premium') smcDelta -= 4;

    const bullFvg = smcElems.filter(
      (f) => f.category === 'FVG' && f.direction === 'bullish' && f.status !== 'mitigated'
    ).length;
    const bearFvg = smcElems.filter(
      (f) => f.category === 'FVG' && f.direction === 'bearish' && f.status !== 'mitigated'
    ).length;
    if (bullFvg > bearFvg) smcDelta += 4;
    else if (bearFvg > bullFvg) smcDelta -= 4;

    const bullOb = smcElems.filter(
      (o) => o.category === 'BULLISH_OB' && o.status !== 'mitigated'
    ).length;
    const bearOb = smcElems.filter(
      (o) => o.category === 'BEARISH_OB' && o.status !== 'mitigated'
    ).length;
    if (bullOb > bearOb) smcDelta += 4;
    else if (bearOb > bullOb) smcDelta -= 4;

    const hasBullDemand = nativeSmc.demandZones.length > 0;
    const hasBearSupply = nativeSmc.supplyZones.length > 0;
    if (hasBullDemand && !hasBearSupply) smcDelta += 3;
    else if (hasBearSupply && !hasBullDemand) smcDelta -= 3;

    if (nativeSmc.liquiditySweepNoteAr?.includes('سفلية')) smcDelta += 3;
    else if (nativeSmc.liquiditySweepNoteAr?.includes('علوية')) smcDelta -= 3;
  }
  score += Math.max(-16, Math.min(16, smcDelta));
  breakdown.push(`3. مناطق السيولة والأموال الذكية (SMC FVG/OB/PD): ${smcDelta >= 0 ? `+${smcDelta}` : smcDelta}`);

  // 4. Momentum, Volatility & Real Volume (Weight ~20%)
  let momDelta = 0;
  const rsiVal = tech?.rsi14.value ?? vis.rsi ?? mtf?.referenceIndicatorsSummary?.rsi14 ?? null;
  if (typeof rsiVal === 'number') {
    if (rsiVal >= 54 && rsiVal < 72) momDelta += 4;
    else if (rsiVal <= 46 && rsiVal > 28) momDelta -= 4;
    else if (rsiVal <= 28) momDelta += 2; // oversold bounce potential
    else if (rsiVal >= 76) momDelta -= 2; // stretched risk
  }
  const macdObj = tech?.macd ?? mtf?.referenceIndicatorsSummary?.macd ?? null;
  if (macdObj) {
    if (macdObj.histogram > 0 && macdObj.macd >= macdObj.signal) momDelta += 4;
    else if (macdObj.histogram < 0 && macdObj.macd <= macdObj.signal) momDelta -= 4;
  }
  if (tech?.vwap?.available && tech.vwap.value !== null) {
    momDelta += tech.currentPrice > tech.vwap.value ? 2 : -2;
  }
  if (tech?.volumeAnalysis?.available && (tech.volumeAnalysis.state === 'climax' || tech.volumeAnalysis.state === 'above_average')) {
    if (tech.volumeAnalysis.pressure === 'buying') momDelta += 2;
    else if (tech.volumeAnalysis.pressure === 'selling') momDelta -= 2;
  }
  score += Math.max(-12, Math.min(12, momDelta));
  breakdown.push(`4. الزخم والتذبذب (RSI/MACD/VWAP/Volume): ${momDelta >= 0 ? `+${momDelta}` : momDelta}`);

  const finalScore = Math.min(100, Math.max(0, Math.round(score)));
  let calculatedDecision: 'BUY' | 'SELL' | 'WAIT' = 'WAIT';
  if (finalScore >= 64) calculatedDecision = 'BUY';
  else if (finalScore <= 36) calculatedDecision = 'SELL';

  return { finalScore, calculatedDecision, breakdown };
}

function nearestBelow(levels: number[], price: number, minGap: number): number | null {
  const candidates = levels.filter((lvl) => Number.isFinite(lvl) && lvl < price - minGap).sort((a, b) => b - a);
  return candidates[0] ?? null;
}

function nearestAbove(levels: number[], price: number, minGap: number): number | null {
  const candidates = levels.filter((lvl) => Number.isFinite(lvl) && lvl > price + minGap).sort((a, b) => a - b);
  return candidates[0] ?? null;
}

export async function runDecisionEngine(
  visionData: VisionEngineOutput,
  anchorPrice: number,
  options?: {
    mtfContext?: MtfComputationResult;
    nativeTechnical?: TechnicalSnapshot;
    nativeSmc?: NativeSmcOutput;
    analysisMode?: 'image_and_market' | 'live_market';
    correctionHint?: string;
  }
): Promise<DecisionCallResult> {
  const mtf = options?.mtfContext;
  const tech = options?.nativeTechnical;
  const smc = options?.nativeSmc;

  const symbol = visionData.symbol || 'UNKNOWN';
  const assetName = visionData.assetName || symbol;
  const timeframe = mtf?.selectedTimeframe || visionData.timeframe || '';
  const currentPrice = roundPrice(anchorPrice || tech?.currentPrice || 0);

  if (!symbol || symbol === 'UNKNOWN' || !timeframe || !(currentPrice > 0) || !tech) {
    return {
      success: false,
      errorType: 'INSUFFICIENT_MARKET_DATA',
      httpStatus: 422,
      error: 'الرمز أو الإطار الزمني أو بيانات الشموع السعرية الحقيقية غير مكتملة — لا يتم الافتراض التلقائي.',
    };
  }

  const evalRes = evaluateTechnicalRules(visionData, mtf, tech, smc);
  const atr = tech.atr14?.value && tech.atr14.value > 0 ? tech.atr14.value : currentPrice * 0.008;

  // Resolve directional prospect: BUY/SELL directly, or prospective bias for WAIT setup geometry
  let prospectiveBullish = evalRes.finalScore >= 50;
  if (evalRes.calculatedDecision === 'BUY') prospectiveBullish = true;
  else if (evalRes.calculatedDecision === 'SELL') prospectiveBullish = false;
  else if (mtf?.mtfAnalysis?.longTermBias === 'bullish' && tech.structure.trend !== 'bearish') prospectiveBullish = true;
  else if (mtf?.mtfAnalysis?.longTermBias === 'bearish' && tech.structure.trend !== 'bullish') prospectiveBullish = false;

  const supValues = tech.supportLevels.map((s) => s.price);
  const resValues = tech.resistanceLevels.map((r) => r.price);
  const fib = tech.fibonacci;

  const smcElems = smc?.smcAnalysis.elements || [];
  const obElements = smcElems.filter(
    (e) => e.category === 'BULLISH_OB' || e.category === 'BEARISH_OB' || e.category === 'MITIGATION_BLOCK' || e.category === 'BREAKER_BLOCK'
  );
  const fvgElements = smcElems.filter((e) => e.category === 'FVG' || e.category === 'IFVG');
  const liqElements = smcElems.filter(
    (e) =>
      e.category === 'EQUAL_HIGHS' ||
      e.category === 'EQUAL_LOWS' ||
      e.category === 'BSL' ||
      e.category === 'SSL' ||
      e.category === 'LIQUIDITY_POOL' ||
      e.category === 'LIQUIDITY_SWEEP'
  );

  const bullZones = smcElems.filter(
    (e) =>
      ((e.category === 'FVG' && e.direction === 'bullish') || e.category === 'BULLISH_OB' || e.category === 'DEMAND_ZONE') &&
      e.status !== 'mitigated' &&
      e.maxPrice <= currentPrice * 1.006
  );
  const bearZones = smcElems.filter(
    (e) =>
      ((e.category === 'FVG' && e.direction === 'bearish') || e.category === 'BEARISH_OB' || e.category === 'SUPPLY_ZONE') &&
      e.status !== 'mitigated' &&
      e.minPrice >= currentPrice * 0.994
  );

  let optimalEntry = currentPrice;
  let optimalEntryZone = {
    min: roundPrice(currentPrice - atr * 0.2),
    max: roundPrice(currentPrice + atr * 0.2),
    labelAr: 'نطاق السعر الحالي / ارتكاز قريب',
  };
  let alternativeEntryZone: { min: number; max: number; labelAr: string } | null = null;
  let entrySelectionReasonsAr = '';
  let stopLoss: number;
  let tp1: number;
  let tp2: number;
  let tp3: number;

  if (prospectiveBullish) {
    // Prefer active Bullish OB / FVG / Demand or nearest Support / Fibonacci just below market
    const topZone = bullZones.sort((a, b) => b.maxPrice - a.maxPrice)[0];
    const supNear = nearestBelow(supValues, currentPrice, atr * 0.15);
    const r382 = fib?.retracements.r382 ?? null;
    const fibPullback = r382 !== null && r382 < currentPrice && r382 > currentPrice - atr * 2.5 ? r382 : null;

    if (topZone && currentPrice - topZone.maxPrice <= atr * 2.2) {
      const mid = (topZone.minPrice + topZone.maxPrice) / 2;
      optimalEntry = roundPrice(mid);
      optimalEntryZone = {
        min: roundPrice(topZone.minPrice),
        max: roundPrice(topZone.maxPrice),
        labelAr: `إعادة اختبار ${topZone.category === 'BULLISH_OB' ? 'كتلة أوامر شرائية (OB)' : topZone.category === 'DEMAND_ZONE' ? 'منطقة طلب مؤسسية' : 'فجوة قيمة عادلة صاعدة (FVG)'}`,
      };
      entrySelectionReasonsAr = `ارتكاز منطقة الدخول عند ${optimalEntryZone.min} - ${optimalEntryZone.max} المستند إلى (${topZone.locationAr}) دون ملاحقة السعر.`;
    } else if (supNear && currentPrice - supNear <= atr * 2.0) {
      optimalEntry = roundPrice(supNear + atr * 0.12);
      optimalEntryZone = {
        min: roundPrice(supNear - atr * 0.12),
        max: roundPrice(supNear + atr * 0.28),
        labelAr: 'نطاق ارتداد دعم عنقودي (Clustered Support)',
      };
      entrySelectionReasonsAr = `مبنية على دعم عنقودي محوري حول ${roundPrice(supNear)} مع زخم اتجاهي إيجابي.`;
    } else if (fibPullback) {
      optimalEntry = roundPrice(fibPullback);
      optimalEntryZone = {
        min: roundPrice(fibPullback - atr * 0.18),
        max: roundPrice(fibPullback + atr * 0.18),
        labelAr: 'مستوى ارتداد فيبوناتشي 38.2% الصحي',
      };
      entrySelectionReasonsAr = `توقع تصحيح خفيف إلى فيبوناتشي 38.2% (${optimalEntry}) قبل استئناف الصعود.`;
    } else {
      optimalEntry = roundPrice(currentPrice - atr * 0.25);
      optimalEntryZone = {
        min: roundPrice(currentPrice - atr * 0.45),
        max: roundPrice(currentPrice + atr * 0.05),
        labelAr: 'نطاق التمركز القريب مع تأكيد الإغلاق',
      };
      entrySelectionReasonsAr = `نطاق تمركز محسوب نسبةً إلى متوسط التذبذب ATR (${roundPrice(atr)}) قرب السعر الحالي.`;
    }

    const r618 = fib?.retracements.r618 ?? null;
    const deepDemand = nearestBelow(supValues, optimalEntry, atr * 0.5) ?? (r618 !== null && r618 < optimalEntry ? r618 : null);
    if (deepDemand) {
      alternativeEntryZone = {
        min: roundPrice(deepDemand - atr * 0.2),
        max: roundPrice(deepDemand + atr * 0.2),
        labelAr: 'منطقة الدخول البديلة (سيولة عميقة / فيبوناتشي 61.8%)',
      };
    }

    const slAnchor = nearestBelow(supValues, optimalEntry, atr * 0.35);
    const rawSl = slAnchor ? slAnchor - atr * 0.45 : optimalEntry - atr * 1.45;
    stopLoss = roundPrice(Math.min(optimalEntry - atr * 0.9, Math.max(optimalEntry - atr * 2.8, rawSl)));
    const stopDist = Math.max(optimalEntry - stopLoss, atr * 0.9);

    const resAbove = resValues.filter((r) => r > optimalEntry + stopDist * 1.05).sort((a, b) => a - b);
    const bslAbove = liqElements
      .filter((z) => z.minPrice > optimalEntry + stopDist * 1.1)
      .map((z) => z.minPrice)
      .sort((a, b) => a - b);
    const structuralUpside = Array.from(new Set([...resAbove, ...bslAbove])).sort((a, b) => a - b);

    tp1 = roundPrice(structuralUpside.find((x) => x >= optimalEntry + stopDist * 1.15) ?? optimalEntry + stopDist * 1.35);
    tp2 = roundPrice(structuralUpside.find((x) => x >= Math.max(tp1 + atr * 0.5, optimalEntry + stopDist * 2.0)) ?? optimalEntry + stopDist * 2.2);
    tp3 = roundPrice(structuralUpside.find((x) => x >= Math.max(tp2 + atr * 0.6, optimalEntry + stopDist * 3.0)) ?? optimalEntry + stopDist * 3.2);
    if (tp2 <= tp1) tp2 = roundPrice(tp1 + stopDist * 0.85);
    if (tp3 <= tp2) tp3 = roundPrice(tp2 + stopDist * 1.0);
  } else {
    const lowZone = bearZones.sort((a, b) => a.minPrice - b.minPrice)[0];
    const resNear = nearestAbove(resValues, currentPrice, atr * 0.15);
    const r382 = fib?.retracements.r382 ?? null;
    const fibPullback = r382 !== null && r382 > currentPrice && r382 < currentPrice + atr * 2.5 ? r382 : null;

    if (lowZone && lowZone.minPrice - currentPrice <= atr * 2.2) {
      const mid = (lowZone.minPrice + lowZone.maxPrice) / 2;
      optimalEntry = roundPrice(mid);
      optimalEntryZone = {
        min: roundPrice(lowZone.minPrice),
        max: roundPrice(lowZone.maxPrice),
        labelAr: `إعادة اختبار ${lowZone.category === 'BEARISH_OB' ? 'كتلة أوامر بيعية (OB)' : lowZone.category === 'SUPPLY_ZONE' ? 'منطقة عرض مؤسسية' : 'فجوة قيمة عادلة هابطة (FVG)'}`,
      };
      entrySelectionReasonsAr = `منطقة بيع متمركزة عند ${optimalEntryZone.min} - ${optimalEntryZone.max} المستندة إلى (${lowZone.locationAr}).`;
    } else if (resNear && resNear - currentPrice <= atr * 2.0) {
      optimalEntry = roundPrice(resNear - atr * 0.12);
      optimalEntryZone = {
        min: roundPrice(resNear - atr * 0.28),
        max: roundPrice(resNear + atr * 0.12),
        labelAr: 'نطاق ارتداد مقاومة عنقودية (Clustered Resistance)',
      };
      entrySelectionReasonsAr = `مبنية على مقاومة عنقودية قوية حول ${roundPrice(resNear)} مع ضغط بيعي واضح.`;
    } else if (fibPullback) {
      optimalEntry = roundPrice(fibPullback);
      optimalEntryZone = {
        min: roundPrice(fibPullback - atr * 0.18),
        max: roundPrice(fibPullback + atr * 0.18),
        labelAr: 'تصحيح صاعد إلى فيبوناتشي 38.2% قبل الهبوط',
      };
      entrySelectionReasonsAr = `استهداف ارتداد تصحيحي نحو ${optimalEntry} ثم العودة للاتجاه الهابط.`;
    } else {
      optimalEntry = roundPrice(currentPrice + atr * 0.25);
      optimalEntryZone = {
        min: roundPrice(currentPrice - atr * 0.05),
        max: roundPrice(currentPrice + atr * 0.45),
        labelAr: 'نطاق التمركز البيعي القريب مع تأكيد الإغلاق',
      };
      entrySelectionReasonsAr = `نطاق تمركز محسوب نسبةً إلى متوسط التذبذب ATR (${roundPrice(atr)}) قرب السعر الحالي.`;
    }

    const r618 = fib?.retracements.r618 ?? null;
    const deepSupply = nearestAbove(resValues, optimalEntry, atr * 0.5) ?? (r618 !== null && r618 > optimalEntry ? r618 : null);
    if (deepSupply) {
      alternativeEntryZone = {
        min: roundPrice(deepSupply - atr * 0.2),
        max: roundPrice(deepSupply + atr * 0.2),
        labelAr: 'منطقة الدخول البديلة (مقاومة أعلى / فيبوناتشي 61.8%)',
      };
    }

    const slAnchor = nearestAbove(resValues, optimalEntry, atr * 0.35);
    const rawSl = slAnchor ? slAnchor + atr * 0.45 : optimalEntry + atr * 1.45;
    stopLoss = roundPrice(Math.max(optimalEntry + atr * 0.9, Math.min(optimalEntry + atr * 2.8, rawSl)));
    const stopDist = Math.max(stopLoss - optimalEntry, atr * 0.9);

    const supBelow = supValues.filter((s) => s < optimalEntry - stopDist * 1.05).sort((a, b) => b - a);
    const sslBelow = liqElements
      .filter((z) => z.maxPrice < optimalEntry - stopDist * 1.1)
      .map((z) => z.maxPrice)
      .sort((a, b) => b - a);
    const structuralDownside = Array.from(new Set([...supBelow, ...sslBelow])).sort((a, b) => b - a);

    tp1 = roundPrice(structuralDownside.find((x) => x <= optimalEntry - stopDist * 1.15) ?? optimalEntry - stopDist * 1.35);
    tp2 = roundPrice(structuralDownside.find((x) => x <= Math.min(tp1 - atr * 0.5, optimalEntry - stopDist * 2.0)) ?? optimalEntry - stopDist * 2.2);
    tp3 = roundPrice(structuralDownside.find((x) => x <= Math.min(tp2 - atr * 0.6, optimalEntry - stopDist * 3.0)) ?? optimalEntry - stopDist * 3.2);
    if (tp2 >= tp1) tp2 = roundPrice(tp1 - stopDist * 0.85);
    if (tp3 >= tp2) tp3 = roundPrice(tp2 - stopDist * 1.0);
  }

  const stopDistFinal = Math.abs(optimalEntry - stopLoss);
  const rr2Ratio = stopDistFinal > 0 ? Math.abs(tp2 - optimalEntry) / stopDistFinal : 0;

  // Enforce Decision Discipline: directional trade requires R:R >= 1.5 and no severe HTF conflict
  let finalTradeType: TradeType = evalRes.calculatedDecision;
  const hasHtfConflict = (mtf?.mtfAnalysis?.conflictsAr || []).length > 0;
  if (finalTradeType !== 'WAIT' && rr2Ratio < 1.5) {
    finalTradeType = 'WAIT';
  }
  const executionMode: 'IMMEDIATE' | 'WAIT_CONFIRMATION' =
    finalTradeType === 'WAIT'
      ? 'WAIT_CONFIRMATION'
      : Math.abs(currentPrice - optimalEntry) <= atr * 0.35 && !hasHtfConflict
      ? 'IMMEDIATE'
      : 'WAIT_CONFIRMATION';

  const distFromCenter = Math.abs(evalRes.finalScore - 50);
  const setupGrade: SetupGrade =
    finalTradeType !== 'WAIT' && distFromCenter >= 24 && rr2Ratio >= 2.2
      ? 'A+'
      : finalTradeType !== 'WAIT' && distFromCenter >= 16 && rr2Ratio >= 1.8
      ? 'A'
      : distFromCenter >= 12 && rr2Ratio >= 1.6
      ? 'B+'
      : rr2Ratio >= 1.4
      ? 'B'
      : 'C';

  const riskLevel: 'Low Risk' | 'Medium Risk' | 'High Risk' =
    setupGrade === 'A+' || (setupGrade === 'A' && !hasHtfConflict)
      ? 'Low Risk'
      : finalTradeType === 'WAIT' || hasHtfConflict
      ? 'High Risk'
      : 'Medium Risk';
  const riskColor = riskLevel === 'Low Risk' ? '#10B981' : riskLevel === 'Medium Risk' ? '#F59E0B' : '#EF4444';

  const trend: TrendDirection = tech.structure.trend;
  const trendStrengthAr =
    trend === 'bullish'
      ? `اتجاه صاعد ${evalRes.finalScore >= 72 ? 'قوي ومتسق' : 'متوسط الزخم'} على إطار ${timeframe}`
      : trend === 'bearish'
      ? `اتجاه هابط ${evalRes.finalScore <= 28 ? 'قوي ومسيطر' : 'متوسط الضغط البيعي'} على إطار ${timeframe}`
      : `تذبذب عرضي متوازن على إطار ${timeframe} دون كسر حاسم للهياكل`;

  const freshnessNotice = mtf?.dataFreshness?.noticeAr || 'تم التحليل من شموع السوق الفعلية.';
  const activationConditionsAr = prospectiveBullish
    ? [
        `ارتداد أو إغلاق شمعة ${timeframe} صاعدة واضحة داخل/أعلى نطاق الدخول (${optimalEntryZone.min} - ${optimalEntryZone.max}).`,
        `ثبات السعر أعلى مستوى الإبطال (${stopLoss}) دون إغلاق شمعة أدناه.`,
        hasHtfConflict ? 'تأكيد كسر القمة القريبة لإزالة التعارض مع الأطر الزمنية المتوسطة.' : 'تأكيد الزخم عبر ثبات RSI أعلى 50.',
      ]
    : [
        `ارتداد بيعي أو إغلاق شمعة ${timeframe} هابطة واضحة من نطاق الدخول (${optimalEntryZone.min} - ${optimalEntryZone.max}).`,
        `عدم إغلاق شمعة واضحة أعلى مستوى الإبطال (${stopLoss}).`,
        hasHtfConflict ? 'تأكيد كسر القاع القريب لإزالة التعارض مع الأطر الزمنية المتوسطة.' : 'استمرار ضغط MACD والزخم البيعي.',
      ];

  const volSummaryText = tech.volumeAnalysis.available
    ? tech.volumeAnalysis.summaryAr
    : 'بيانات الحجم الفعلي غير متاحة من مزود البيانات لهذا الأصل (تم استبعاد VWAP وحجم التداول منعاً للبيانات الوهمية).';

  const rsiText = tech.rsi14.value !== null ? `RSI(14) = ${tech.rsi14.value}` : 'RSI(14) غير متاح';
  const macdText = tech.macd ? `MACD = ${tech.macd.macd} (Hist: ${tech.macd.histogram})` : 'MACD غير متاح';
  const emaText = [
    tech.ema.ema9 !== null ? `EMA9: ${tech.ema.ema9}` : null,
    tech.ema.ema20 !== null ? `EMA20: ${tech.ema.ema20}` : null,
    tech.ema.ema50 !== null ? `EMA50: ${tech.ema.ema50}` : null,
    tech.ema.ema100 !== null ? `EMA100: ${tech.ema.ema100}` : null,
    tech.ema.ema200 !== null ? `EMA200: ${tech.ema.ema200}` : null,
  ]
    .filter(Boolean)
    .join(' | ');

  const smcParts: string[] = [];
  if (smc) {
    smcParts.push(smc.smcAnalysis.summaryAr);
    const firstOb = obElements[0];
    if (firstOb) {
      smcParts.push(`أبرز Order Block على ${timeframe}: ${firstOb.category} [${firstOb.minPrice} - ${firstOb.maxPrice}] (${firstOb.validationStatus || firstOb.status}).`);
    }
    const firstFvg = fvgElements[0];
    if (firstFvg) {
      smcParts.push(`فجوة قيمة عادلة ${firstFvg.direction === 'bearish' ? 'هابطة' : 'صاعدة'} [${firstFvg.minPrice} - ${firstFvg.maxPrice}] (حالة: ${firstFvg.validationStatus || firstFvg.status}).`);
    }
    if (smc.liquiditySweepNoteAr) smcParts.push(smc.liquiditySweepNoteAr);
  }

  const bullTarget = prospectiveBullish ? tp2 : roundPrice(currentPrice + atr * 2.2);
  const bearTarget = !prospectiveBullish ? tp2 : roundPrice(currentPrice - atr * 2.2);
  const nearestSup = supValues[0] ? roundPrice(supValues[0]) : roundPrice(currentPrice - atr * 1.5);
  const nearestRes = resValues[0] ? roundPrice(resValues[0]) : roundPrice(currentPrice + atr * 1.5);

  const rationaleAr =
    finalTradeType === 'WAIT'
      ? `النتيجة الكمية المتوازنة (${evalRes.finalScore}/100) وتداخل المستويات يستدعيان الانتظار وعدم المخاطرة حالياً؛ ننتظر تفاعل السعر عند نطاق ${optimalEntryZone.min} - ${optimalEntryZone.max} مع تأكيد الإغلاق قبل التفعيل.`
      : `توصي خوارزمية GoldPulse Live الكمية بفرصة ${finalTradeType === 'BUY' ? 'شراء' : 'بيع'} بناءً على محصلة ${evalRes.finalScore}/100 وتوافق الأطر مع عائد إلى المخاطرة 1:${rr2Ratio.toFixed(2)} عند الدخول من ${optimalEntry}.`;

  const output: DecisionEngineOutput = {
    pairSymbol: symbol,
    assetName,
    timeframe,
    currentPrice,
    tradeType: finalTradeType,
    executionMode,
    activationConditionsAr,
    optimalEntry,
    optimalEntryZone,
    alternativeEntryZone,
    entrySelectionReasonsAr,
    stopLoss,
    takeProfit1: tp1,
    takeProfit2: tp2,
    takeProfit3: tp3,
    invalidationPoint: stopLoss,
    validityDurationAr:
      timeframe === 'M1' || timeframe === 'M5' || timeframe === 'M15'
        ? 'صالحة لجلسة التداول الحالية (2 إلى 6 ساعات) أو حتى كسر مستوى الإبطال.'
        : 'صالحة لمدة 12 إلى 48 ساعة أو حتى تحقق الأهداف / كسر مستوى الإبطال.',
    riskRewardRatio: `1:${rr2Ratio.toFixed(2)}`,
    setupGrade,
    riskLevel,
    riskColor,
    trend,
    trendStrengthAr,
    rationaleAr,
    entryConditionsAr: activationConditionsAr.join(' • '),
    alternativeScenarioAr: prospectiveBullish
      ? `كسر وإغلاق أسفل ${stopLoss} يلغي النظرة الشرائية ويفتح مجالاً هابطاً نحو ${roundPrice(stopLoss - atr * 1.5)}.`
      : `اختراق وإغلاق أعلى ${stopLoss} يلغي السيناريو البيعي ويستهدف السيولة العلوية عند ${roundPrice(stopLoss + atr * 1.5)}.`,
    invalidationDetailsAr: `إغلاق شمعة ${timeframe} واضحة ${prospectiveBullish ? 'أسفل' : 'أعلى'} مستوى ${stopLoss} يبطل الفكرة الفنية فوراً.`,
    supportLevels: supValues.map(roundPrice),
    resistanceLevels: resValues.map(roundPrice),
    orderBlocks: obElements.map((e) => ({
      label: `${e.category} (${e.timeframe || timeframe})`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: e.direction === 'bearish' ? 'bearish_ob' : 'bullish_ob',
      notes: e.locationAr,
    })),
    fairValueGaps: fvgElements.map((e) => ({
      label: `${e.direction === 'bearish' ? 'Bearish FVG' : 'Bullish FVG'} (${e.timeframe || timeframe})`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: 'fvg',
      notes: e.locationAr,
    })),
    liquidityZones: liqElements.map((e) => ({
      label: `${e.category} (${e.timeframe || timeframe})`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: 'liquidity_pool',
      notes: e.locationAr,
    })),
    markers: [],
    premiumDiscountZoneAr: smc?.smcAnalysis.summaryAr || 'منطقة متوازنة',
    scenariosMatrix: {
      bullish: {
        summaryAr: `السيناريو الصاعد: ثبات السعر أعلى ${nearestSup} واستهداف المقاومة ${bullTarget}.`,
        confirmationAr: `إغلاق ${timeframe} أعلى ${nearestRes} أو ارتداد من منطقة الطلب الشرائية.`,
        invalidationAr: `كسر الدعم المحوري ${nearestSup} بإغلاق واضح.`,
        targetPrice: bullTarget,
      },
      bearish: {
        summaryAr: `السيناريو الهابط: ضغط بيعي أسفل ${nearestRes} باتجاه ${bearTarget}.`,
        confirmationAr: `كسر ${nearestSup} أو رفض سعري من منطقة العرض المقاومة.`,
        invalidationAr: `اختراق ${nearestRes} واستقرار السعر أعلاه.`,
        targetPrice: bearTarget,
      },
      neutral: {
        summaryAr: `سيناريو النطاق العرضي: تذبذب السعر داخل القناة بين ${nearestSup} و ${nearestRes}.`,
        confirmationAr: `ارتدادات متكررة داخل حدي الدعم والمقاومة مع توازن RSI قرابة 50.`,
        invalidationAr: `كسر صريح لأي من الحدين (${nearestSup} أو ${nearestRes}) مع توسع المدى السعري.`,
        rangeBounds: `${nearestSup} - ${nearestRes}`,
      },
    },
    reportSections: {
      marketSummaryAr: `التحليل الكمي الآلي لـ ${assetName} (${symbol}) على إطار ${timeframe} عند السعر ${currentPrice}. ${freshnessNotice}`,
      overallTrendAr: `الاتجاه طويل المدى: ${mtf?.mtfAnalysis.longTermBias || 'غير متاح'} | المتوسط: ${mtf?.mtfAnalysis.mediumTermBias || 'غير متاح'} | القصير: ${mtf?.mtfAnalysis.shortTermBias || 'غير متاح'}. ${trendStrengthAr}.`,
      marketStructureAr: `${tech.structure.summaryAr} | ${smc?.bosEvents?.slice(-1)[0]?.noteAr || 'متوازن'} | الدعوم العنقودية: ${supValues.slice(0, 3).map(roundPrice).join('، ') || 'غير محددة'} | المقاومات العنقودية: ${resValues.slice(0, 3).map(roundPrice).join('، ') || 'غير محددة'}.`,
      smartMoneyAnalysisAr: smcParts.length ? smcParts.join(' ') : 'لا توجد اختلالات سعرية أو كتل أوامر غير مخففة عالية الوضوح في النافذة القريبة.',
      technicalIndicatorsAr: `${rsiText} • ${macdText} • ATR(14) = ${roundPrice(atr)} • ${emaText}. ${volSummaryText}`,
      entryStrategyAr: `${optimalEntryZone.labelAr}: بين ${optimalEntryZone.min} و ${optimalEntryZone.max} (محور الدخول ${optimalEntry}). ${alternativeEntryZone ? `النطاق البديل: ${alternativeEntryZone.min} - ${alternativeEntryZone.max}.` : ''}`,
      stopLossAndTargetsAr: `وقف الخسارة الهيكلي: ${stopLoss} • الهدف الأول TP1: ${tp1} • الهدف الثاني TP2: ${tp2} • الهدف الثالث TP3: ${tp3} (العائد للمخاطرة 1:${rr2Ratio.toFixed(2)}).`,
      riskManagementAr: `تصنيف الإعداد: ${setupGrade} (${riskLevel}) — يُنصح بألا تتجاوز المخاطرة 1%-2% من رأس المال وتفعيل النقل لنقطة التعادل بعد تحقيق TP1.`,
      alternativeScenariosAr: `السيناريو الصاعد يستهدف ${bullTarget}، بينما السيناريو الهابط يستهدف ${bearTarget}. الإبطال الصريح عند كسر ${stopLoss}.`,
      finalVerdictAr: `${rationaleAr} (${evalRes.breakdown.join(' | ')})`,
    },
    waitingDetails: {
      waitingEntryZone: `${optimalEntryZone.min} - ${optimalEntryZone.max}`,
      waitingTrigger: activationConditionsAr[0],
      waitingStopLoss: stopLoss,
      waitingTargets: `${tp1} / ${tp2} / ${tp3}`,
      waitingReason:
        finalTradeType === 'WAIT'
          ? 'انتظار تأكيد السعر عند المناطق السعرية المؤسسية لحماية رأس المال وتفادي الدخول العشوائي.'
          : 'خطة جاهزة مع الالتزام بشروط الدخول ووقف الخسارة الهيكلي.',
      alternativeBullishScenario: `اختراق ${nearestRes} يستهدف ${bullTarget}.`,
      alternativeBearishScenario: `كسر ${nearestSup} يستهدف ${bearTarget}.`,
    },
  };

  return {
    success: true,
    data: output,
    rawText: 'GoldPulse Live Native Deterministic Quant Decision Engine',
    httpStatus: 200,
    inputTokens: 0,
    outputTokens: 0,
    ruleEvaluation: evalRes,
  };
}
