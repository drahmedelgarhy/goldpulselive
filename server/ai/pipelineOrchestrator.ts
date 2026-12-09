import crypto from 'crypto';
import type {
  AnalysisMode,
  AssetCategory,
  ChartRecognitionDetails,
  DetectedSourcePlatform,
  IndicatorReading,
  InstitutionalTradeSetup,
  PipelineStageId,
  PipelineStageResult,
  PriceActionAnalysis,
  PriceZone,
  ChartMarker,
  RecognitionFieldState,
  SeparatedEvaluationMetrics,
  SetupGrade,
  SmartMoneyAnalysis,
  SmcElementLocation,
  TrendDirection,
} from '../../src/types/chartAnalyst';
import type { DecisionEngineOutput, NineStagePipelineResponse, VisionEngineOutput, VisionZoneBound } from './types';
import {
  runVisionEngine,
  resolveSymbolMetadata,
  normalizeCanonicalTimeframe,
  type LocalVisionClientMeta,
} from './visionEngine';
import { analyzeMultiTimeframeContext, type MtfComputationResult } from './mtfIntelligenceService';
import { evaluateTechnicalRules, runDecisionEngine } from './decisionEngine';
import { runNativeTechnicalAnalysis, roundPrice } from './nativeTechnicalEngine';
import { runNativeSmcAnalysis } from './nativeSmcEngine';

export interface ImageInspectionResult {
  valid: boolean;
  mimeType: string;
  format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  width: number | null;
  height: number | null;
  sizeBytes: number;
  sha256: string;
  errorAr?: string;
}

export function inspectImageBuffer(base64Data: string, declaredMimeType: string, maxBytes: number = 10 * 1024 * 1024): ImageInspectionResult {
  const buf = Buffer.from(base64Data, 'base64');
  const sizeBytes = buf.length;
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');

  if (!sizeBytes || sizeBytes < 1024) {
    return {
      valid: false,
      mimeType: declaredMimeType,
      format: 'UNKNOWN',
      width: null,
      height: null,
      sizeBytes,
      sha256,
      errorAr: 'الملف المرفوع صغير جداً أو تالف ولا يحتوي على بيانات صورة شارت صالحة.',
    };
  }

  if (sizeBytes > maxBytes) {
    return {
      valid: false,
      mimeType: declaredMimeType,
      format: 'UNKNOWN',
      width: null,
      height: null,
      sizeBytes,
      sha256,
      errorAr: `حجم الصورة (${(sizeBytes / (1024 * 1024)).toFixed(2)} MB) يتجاوز الحد الأقصى المسموح (${(maxBytes / (1024 * 1024)).toFixed(0)} MB).`,
    };
  }

  let format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN' = 'UNKNOWN';
  let detectedMime = declaredMimeType;
  let width: number | null = null;
  let height: number | null = null;

  // PNG magic header: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 24 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    format = 'PNG';
    detectedMime = 'image/png';
    width = buf.readUInt32BE(16);
    height = buf.readUInt32BE(20);
  }
  // JPEG magic header: FF D8 FF
  else if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    format = 'JPEG';
    detectedMime = 'image/jpeg';
    let offset = 2;
    while (offset + 8 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc
      ) {
        height = buf.readUInt16BE(offset + 5);
        width = buf.readUInt16BE(offset + 7);
        break;
      }
      const segLen = buf.readUInt16BE(offset + 2);
      if (segLen < 2) break;
      offset += 2 + segLen;
    }
  }
  // WEBP magic header: RIFF....WEBP
  else if (
    buf.length >= 30 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    format = 'WEBP';
    detectedMime = 'image/webp';
    const chunk = buf.toString('ascii', 12, 16);
    if (chunk === 'VP8X' && buf.length >= 30) {
      width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
      height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
    } else if (chunk === 'VP8 ' && buf.length >= 30) {
      width = buf.readUInt16LE(26) & 0x3fff;
      height = buf.readUInt16LE(28) & 0x3fff;
    } else if (chunk === 'VP8L' && buf.length >= 25) {
      const b0 = buf[21];
      const b1 = buf[22];
      const b2 = buf[23];
      const b3 = buf[24];
      width = 1 + (((b1 & 0x3f) << 8) | b0);
      height = 1 + (((b3 & 0xf) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
    }
  }

  if (format === 'UNKNOWN') {
    return {
      valid: false,
      mimeType: declaredMimeType,
      format,
      width,
      height,
      sizeBytes,
      sha256,
      errorAr: 'صيغة الملف غير مدعومة أو غير أصلية. يرجى رفع صورة شارت بصيغة PNG أو JPG أو JPEG أو WEBP فقط.',
    };
  }

  if (width !== null && height !== null && (width < 320 || height < 200)) {
    return {
      valid: false,
      mimeType: detectedMime,
      format,
      width,
      height,
      sizeBytes,
      sha256,
      errorAr: `دقة صورة الشارت منخفضة جداً (${width}x${height} px). الحد الأدنى المطلوب للقراءة الموثوقة هو 320x200 بكسل.`,
    };
  }

  return {
    valid: true,
    mimeType: detectedMime,
    format,
    width,
    height,
    sizeBytes,
    sha256,
  };
}

function parseZoneBounds(item: string | VisionZoneBound, fallbackPrice: number): { minPrice: number; maxPrice: number; label: string; locationAr: string; status?: 'unmitigated' | 'mitigated' | 'active'; direction?: 'bullish' | 'bearish' | 'neutral' } | null {
  if (!item) return null;
  if (typeof item === 'object') {
    const min = Number(item.minPrice ?? (item as any).min);
    const max = Number(item.maxPrice ?? (item as any).max);
    if (Number.isFinite(min) && Number.isFinite(max) && min > 0 && max > 0) {
      const lo = Math.min(min, max);
      const hi = Math.max(min, max);
      return {
        minPrice: lo,
        maxPrice: hi,
        label: item.label || `${lo} - ${hi}`,
        locationAr: item.locationAr || `بين ${lo} و ${hi}`,
        status: item.status,
        direction: item.direction,
      };
    }
    return null;
  }
  const matches = String(item).match(/\d+(?:[.,]\d+)?/g) || [];
  const nums = matches.map((m) => Number(m.replace(',', '.'))).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length >= 2) {
    const lo = Math.min(nums[0], nums[1]);
    const hi = Math.max(nums[0], nums[1]);
    return { minPrice: lo, maxPrice: hi, label: String(item), locationAr: String(item) };
  }
  if (nums.length === 1) {
    const p = nums[0];
    const pad = p * 0.0015 || fallbackPrice * 0.0015;
    return {
      minPrice: Number((p - pad).toFixed(4)),
      maxPrice: Number((p + pad).toFixed(4)),
      label: String(item),
      locationAr: String(item),
    };
  }
  return null;
}

function isWeekendOrSessionGap(raw: any): boolean {
  const s = (typeof raw === 'string' ? raw : JSON.stringify(raw || '')).toLowerCase();
  return (
    s.includes('weekend') ||
    s.includes('market_open') ||
    s.includes('market open') ||
    s.includes('session_gap') ||
    s.includes('session gap') ||
    s.includes('open_gap')
  );
}

export interface TradeGeometryValidationResult {
  valid: boolean;
  reasonAr?: string;
  setup?: InstitutionalTradeSetup;
}

export function validateAndNormalizeTradeSetup(params: {
  decision: DecisionEngineOutput;
  anchorPrice: number;
  assetName: string;
  symbol: string;
  timeframe: string;
  trend: TrendDirection;
}): TradeGeometryValidationResult {
  const { decision, anchorPrice, assetName, symbol, timeframe, trend } = params;
  const entry = Number(decision.optimalEntry);
  const sl = Number(decision.stopLoss);
  const rawTp1 = Number(decision.takeProfit1);
  const rawTp2 = Number(decision.takeProfit2);
  const rawTp3 = Number(decision.takeProfit3);

  if (
    !Number.isFinite(entry) ||
    !Number.isFinite(sl) ||
    !Number.isFinite(rawTp1) ||
    !Number.isFinite(rawTp2) ||
    !Number.isFinite(rawTp3) ||
    entry <= 0 ||
    sl <= 0 ||
    rawTp1 <= 0 ||
    rawTp2 <= 0 ||
    rawTp3 <= 0
  ) {
    return {
      valid: false,
      reasonAr: 'تحتوي مخرجات الصفقة على قيم سعرية غير صالحة أو مفقودة.',
    };
  }

  // Ensure prices stay within plausible range of chart anchor (not 10x off scale)
  if (anchorPrice > 0 && (entry > anchorPrice * 2.5 || entry < anchorPrice * 0.25)) {
    return {
      valid: false,
      reasonAr: `سعر الدخول المقترح (${entry}) بعيد عن النطاق السعري الفعلي للشارت (${anchorPrice}).`,
    };
  }

  const stopDist = Math.abs(entry - sl);
  if (!(stopDist > 0) || stopDist < entry * 0.0001) {
    return {
      valid: false,
      reasonAr: 'المسافة بين سعر الدخول ووقف الخسارة صفرية أو ضيقة بشكل غير قابل للتنفيذ.',
    };
  }

  const rawTradeType: 'BUY' | 'SELL' | 'WAIT' =
    decision.tradeType === 'BUY' || decision.tradeType === 'SELL' || decision.tradeType === 'WAIT'
      ? decision.tradeType
      : (decision as any).recommendation === 'BUY'
      ? 'BUY'
      : (decision as any).recommendation === 'SELL'
      ? 'SELL'
      : 'WAIT';

  let isBullishSetup = rawTradeType === 'BUY';
  if (rawTradeType === 'SELL') {
    isBullishSetup = false;
  } else if (rawTradeType === 'WAIT') {
    // Infer direction from stop placement vs entry
    isBullishSetup = sl < entry;
  }

  const tps = [rawTp1, rawTp2, rawTp3];

  if (isBullishSetup) {
    if (sl >= entry) {
      return {
        valid: false,
        reasonAr: `منطق الصفقة متناقض: في صفقة الشراء يجب أن يكون وقف الخسارة (${sl}) أقل من سعر الدخول (${entry}).`,
      };
    }
    if (tps.some((tp) => tp <= entry)) {
      return {
        valid: false,
        reasonAr: `منطق الأهداف متناقض: يجب أن تكون جميع أهداف الشراء أعلى من سعر الدخول (${entry}).`,
      };
    }
    tps.sort((a, b) => a - b);
  } else {
    if (sl <= entry) {
      return {
        valid: false,
        reasonAr: `منطق الصفقة متناقض: في صفقة البيع يجب أن يكون وقف الخسارة (${sl}) أعلى من سعر الدخول (${entry}).`,
      };
    }
    if (tps.some((tp) => tp >= entry)) {
      return {
        valid: false,
        reasonAr: `منطق الأهداف متناقض: يجب أن تكون جميع أهداف البيع أدنى من سعر الدخول (${entry}).`,
      };
    }
    tps.sort((a, b) => b - a);
  }

  const [tp1, tp2, tp3] = tps;
  const rr1 = Number((Math.abs(tp1 - entry) / stopDist).toFixed(2));
  const rr2 = Number((Math.abs(tp2 - entry) / stopDist).toFixed(2));
  const rr3 = Number((Math.abs(tp3 - entry) / stopDist).toFixed(2));
  const stopDistancePct = Number(((stopDist / entry) * 100).toFixed(2));

  if ((rawTradeType === 'BUY' || rawTradeType === 'SELL') && rr2 < 1.5) {
    return {
      valid: false,
      reasonAr: `نسبة العائد إلى المخاطرة المحسوبة (1:${rr2.toFixed(2)}) أقل من الحد الأدنى المؤسسي المطلوب (1:1.50) لصفقات الشراء والبيع المباشرة.`,
    };
  }

  const optZone = decision.optimalEntryZone && Number.isFinite(decision.optimalEntryZone.min) && Number.isFinite(decision.optimalEntryZone.max)
    ? {
        min: Math.min(Number(decision.optimalEntryZone.min), Number(decision.optimalEntryZone.max)),
        max: Math.max(Number(decision.optimalEntryZone.min), Number(decision.optimalEntryZone.max)),
        labelAr: decision.optimalEntryZone.labelAr || 'منطقة الدخول المثالية',
      }
    : {
        min: Number((entry - stopDist * 0.15).toFixed(4)),
        max: Number((entry + stopDist * 0.15).toFixed(4)),
        labelAr: 'نطاق الدخول المثالي',
      };

  const altZone =
    decision.alternativeEntryZone &&
    Number.isFinite(decision.alternativeEntryZone.min) &&
    Number.isFinite(decision.alternativeEntryZone.max)
      ? {
          min: Math.min(Number(decision.alternativeEntryZone.min), Number(decision.alternativeEntryZone.max)),
          max: Math.max(Number(decision.alternativeEntryZone.min), Number(decision.alternativeEntryZone.max)),
          labelAr: decision.alternativeEntryZone.labelAr || 'منطقة الدخول البديلة',
        }
      : null;

  const setup: InstitutionalTradeSetup = {
    tradeType: rawTradeType,
    assetName,
    symbol,
    timeframe,
    marketDirection: trend,
    entryPrice: Number(entry.toFixed(4)),
    optimalEntryZone: optZone,
    alternativeEntryZone: altZone,
    entrySelectionReasonsAr: decision.entrySelectionReasonsAr || decision.rationaleAr,
    executionMode: rawTradeType === 'WAIT' ? 'WAIT_CONFIRMATION' : decision.executionMode || 'WAIT_CONFIRMATION',
    activationConditionsAr:
      Array.isArray(decision.activationConditionsAr) && decision.activationConditionsAr.length > 0
        ? decision.activationConditionsAr
        : [decision.entryConditionsAr || 'انتظار إغلاق شمعة تأكيدية داخل منطقة الدخول المحددة'],
    stopLoss: Number(sl.toFixed(4)),
    takeProfit1: Number(tp1.toFixed(4)),
    takeProfit2: Number(tp2.toFixed(4)),
    takeProfit3: Number(tp3.toFixed(4)),
    rr1,
    rr2,
    rr3,
    riskRewardRatio: `1:${rr2.toFixed(2)}`,
    stopDistanceAbs: Number(stopDist.toFixed(4)),
    stopDistancePct,
    invalidationPoint: Number((Number.isFinite(Number(decision.invalidationPoint)) ? Number(decision.invalidationPoint) : sl).toFixed(4)),
    invalidationConditionAr:
      decision.invalidationDetailsAr || `إغلاق شمعة واضحة ${isBullishSetup ? 'أسفل' : 'أعلى'} مستوى الإبطال (${sl}) يلغي السيناريو بالكامل.`,
    validityDurationAr: decision.validityDurationAr || 'صالحة لحين تحقق أحد الأهداف أو تفعيل مستوى الإبطال.',
  };

  return { valid: true, setup };
}

export function calibrateEvaluationMetrics(params: {
  recognition: ChartRecognitionDetails;
  setup: InstitutionalTradeSetup;
  mtfContext: MtfComputationResult;
  ruleScore: number;
  smcElementsCount: number;
  verifiedHistoricalHistory: any[];
  symbol: string;
}): SeparatedEvaluationMetrics {
  const { recognition, setup, mtfContext, ruleScore, smcElementsCount, verifiedHistoricalHistory, symbol } = params;

  // 1. Analysis Confidence: certainty in chart OCR, candle visibility, and data sources (NOT trade win rate!)
  let conf = 45;
  const factorsAr: string[] = [];
  if (recognition.candleClarity === 'high') {
    conf += 20;
    factorsAr.push('وضوح عالٍ للشموع اليابانية والهيكل السعري على الصورة المرفوعة.');
  } else if (recognition.candleClarity === 'medium') {
    conf += 12;
    factorsAr.push('وضوح متوسط للشموع مع قراءة مستقرة للمستويات الرئيسية.');
  } else {
    conf += 4;
    factorsAr.push('وضوح محدود للشموع — يُنصح بالتحقق البصري الإضافي من المستويات.');
  }

  if (recognition.priceScale.length >= 3) {
    conf += 12;
    factorsAr.push('تمت قراءة محور الأسعار (Y-Axis) بدقة رقمية مباشرة من الشارت.');
  } else if (mtfContext.latestMarketPrice !== null) {
    conf += 8;
    factorsAr.push('تمت مطابقة السعر المرجعي مع تغذية السوق الحقيقية.');
  }

  if (recognition.symbolConfidence >= 70 && recognition.timeframeConfidence >= 70) {
    conf += 8;
    factorsAr.push('تحديد الرمز والإطار الزمني بدرجة يقين عالية.');
  } else {
    factorsAr.push('تم الاعتماد على تأكيد المستخدم أو القراءة الجزئية للرمز/الفريم.');
  }

  if (mtfContext.mtfAnalysis.available) {
    conf += 7;
    factorsAr.push('تم تعزيز القراءة ببيانات سوق فعلية متعددة الأطر الزمنية.');
  }

  if (mtfContext.dataFreshness?.isWeekendClosure) {
    conf -= 6;
    factorsAr.push(mtfContext.dataFreshness.noticeAr || 'السوق مغلق في عطلة نهاية الأسبوع — القراءة مبنية على آخر إغلاق أسبوعي.');
  } else if (mtfContext.dataFreshness?.isStale) {
    conf -= 12;
    factorsAr.push(mtfContext.dataFreshness.noticeAr || 'تنبيه: أحدث شمعة مستلمة متأخرة نسبياً عن التوقيت اللحظي.');
  }

  const confidenceScore = Math.min(94, Math.max(30, Math.round(conf)));
  const confidenceLabelAr =
    mtfContext.dataFreshness?.isWeekendClosure
      ? 'ثقة متزنة (آخر إغلاق أسبوعي فعلي قبل الإجازة)'
      : mtfContext.dataFreshness?.isStale
      ? 'ثقة محكومة بحداثة التغذية — راجع السعر اللحظي قبل التنفيذ'
      : confidenceScore >= 82
      ? 'ثقة قراءة مرتفعة (تطابق كمي ومصدري قوي)'
      : confidenceScore >= 65
      ? 'ثقة قراءة جيدة'
      : 'ثقة قراءة متوسطة — يُرجى مراجعة المستويات قبل التنفيذ';

  // 2. Setup Quality: technical confluence strength
  let qualityScore = Math.abs(ruleScore - 50) * 1.45 + 32; // base alignment amplitude
  let confluences = 0;
  if (smcElementsCount >= 3) {
    qualityScore += 10;
    confluences += 2;
  } else if (smcElementsCount >= 1) {
    qualityScore += 5;
    confluences += 1;
  }
  if (setup.rr2 >= 2.0) {
    qualityScore += 10;
    confluences += 1;
  } else if (setup.rr2 < 1.2) {
    qualityScore -= 10;
  }
  if (mtfContext.mtfAnalysis.available) {
    confluences += mtfContext.mtfAnalysis.confluencesAr.length;
    if (mtfContext.mtfAnalysis.confluencesAr.length > 0 && mtfContext.mtfAnalysis.conflictsAr.length === 0) {
      qualityScore += 10;
    } else if (mtfContext.mtfAnalysis.conflictsAr.length > 0) {
      qualityScore -= 8;
    }
  }
  qualityScore = Math.min(92, Math.max(28, Math.round(qualityScore)));
  const grade: SetupGrade =
    qualityScore >= 84 ? 'A+' : qualityScore >= 74 ? 'A' : qualityScore >= 62 ? 'B+' : qualityScore >= 48 ? 'B' : 'C';
  const qualityLabelAr =
    grade === 'A+' || grade === 'A'
      ? 'إعداد فني عالي الجودة بتوافق قوي بين المستويات'
      : grade === 'B+' || grade === 'B'
      ? 'إعداد فني مقبول يتطلب التزاماً صارماً بشروط التفعيل'
      : 'إعداد متوسط/ضعيف — الأفضلية للمراقبة وعدم التسرع';

  // 3. Estimated Win Probability — STRICTLY calibrated only with >= 30 verified closed historical outcomes
  const REQUIRED_SAMPLES = 30;
  const closedSetups = (verifiedHistoricalHistory || []).filter((item) => {
    const st = String(item?.verificationStatus || '').toUpperCase();
    return ['WIN', 'LOSS', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT', 'SL_HIT'].includes(st);
  });
  const wins = closedSetups.filter((item) =>
    ['WIN', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT'].includes(String(item?.verificationStatus || '').toUpperCase())
  ).length;

  const isCalibrated = closedSetups.length >= REQUIRED_SAMPLES;
  let probabilityPercent: number | null = null;
  let displayLabelAr = `غير متاح إحصائياً بعد (${closedSetups.length}/${REQUIRED_SAMPLES} صفقة مُحققة للمعايرة)`;
  let methodologyNoteAr =
    'لا يتم عرض نسبة احتمال نجاح مئوية قبل اكتمال 30 صفقة مسجلة وموثقة النتائج على الأقل؛ اعتمد حالياً على تقييم Setup Quality وتطابق الأطر الزمنية.';

  if (isCalibrated) {
    const sameSymbolClosed = closedSetups.filter(
      (item) => String(item?.pairSymbol || '').toUpperCase() === String(symbol || '').toUpperCase()
    );
    const sameSymbolWins = sameSymbolClosed.filter((item) =>
      ['WIN', 'TP1_HIT', 'TP2_HIT', 'TP3_HIT'].includes(String(item?.verificationStatus || '').toUpperCase())
    ).length;

    const globalWinRate = wins / closedSetups.length;
    const blended =
      sameSymbolClosed.length >= 10
        ? (sameSymbolWins / sameSymbolClosed.length) * 0.55 + globalWinRate * 0.45
        : globalWinRate;
    probabilityPercent = Math.min(82, Math.max(28, Math.round(blended * 100)));
    displayLabelAr = `${probabilityPercent}% (معاير على ${closedSetups.length} نتيجة موثقة)`;
    methodologyNoteAr = `تم حساب التقدير الإحصائي استناداً إلى سجل الأداء الفعلي الموثق (${wins} رابحة من أصل ${closedSetups.length} صفقة مغلقة) دون أي مبالغة.`;
  }

  return {
    analysisConfidence: {
      score: confidenceScore,
      labelAr: confidenceLabelAr,
      factorsAr,
    },
    setupQuality: {
      score: qualityScore,
      grade,
      labelAr: qualityLabelAr,
      confluenceCount: Math.max(1, confluences),
    },
    estimatedWinProbability: {
      isCalibrated,
      probabilityPercent,
      sampleSize: closedSetups.length,
      requiredSamples: REQUIRED_SAMPLES,
      displayLabelAr,
      methodologyNoteAr,
    },
  };
}

export function estimateAiCostUsd(_modelName: string, _inputTokens: number, _outputTokens: number): number {
  return 0;
}

function makeStage(
  stepNumber: number,
  id: PipelineStageId,
  titleAr: string,
  titleEn: string,
  status: 'completed' | 'warning' | 'failed' | 'skipped',
  summaryAr: string,
  startMs: number,
  data?: Record<string, any>
): PipelineStageResult {
  return {
    id,
    stepNumber,
    titleAr,
    titleEn,
    status,
    summaryAr,
    durationMs: Math.max(1, Date.now() - startMs),
    data,
  };
}

export async function runNineStageChartPipeline(params: {
  analysisMode?: AnalysisMode;
  imageDataUrl?: string;
  configuredProvider?: string;
  configuredModel?: string;
  apiKey?: string;
  customEndpoint?: string;
  maxImageSizeMb?: number;
  clientMeta?: Record<string, any>;
  localVisionMeta?: LocalVisionClientMeta;
  userOverrides?: {
    manualMarketType?: string;
    manualSymbol?: string;
    manualTimeframe?: string;
    confirmedByUser?: boolean;
  };
  verifiedHistoricalHistory?: any[];
  ai?: null;
}): Promise<NineStagePipelineResponse> {
  const pipelineStart = Date.now();
  const stages: PipelineStageResult[] = [];
  const {
    analysisMode: requestedMode,
    imageDataUrl = '',
    maxImageSizeMb = 10,
    clientMeta,
    localVisionMeta,
    userOverrides,
    verifiedHistoricalHistory = [],
  } = params;

  const activeProvider = 'native';
  const activeModel = 'goldprice-native-quant-v2';
  const mode: AnalysisMode =
    requestedMode === 'live_market'
      ? 'live_market'
      : requestedMode === 'image_and_market'
      ? 'image_and_market'
      : imageDataUrl.trim()
      ? 'image_and_market'
      : 'live_market';

  // ==========================================================
  // STAGE 1: INPUT & IMAGE / MODE VALIDATION
  // ==========================================================
  const s1Start = Date.now();
  let inspection: ImageInspectionResult | null = null;
  let base64Data = '';

  if (mode === 'live_market') {
    stages.push(
      makeStage(
        1,
        'image_validation',
        '1. التحقق من وضع التحليل والمدخلات',
        'Input & Mode Validation',
        'completed',
        'وضع السوق المباشر الكمي (Live Market Quant): التحليل يعمل مباشرة من تغذية السوق الحية بدون صورة وبكلفة $0.00.',
        s1Start,
        { analysisMode: mode }
      )
    );
  } else {
    let declaredMime = 'image/png';
    base64Data = imageDataUrl;
    if (imageDataUrl.includes(';base64,')) {
      const parts = imageDataUrl.split(';base64,');
      declaredMime = parts[0].replace('data:', '').trim() || 'image/png';
      base64Data = parts[1];
    }

    if (!base64Data || base64Data.trim().length < 64) {
      const missingErr = 'يرجى رفع صورة شارت واضحة أو التبديل إلى وضع التحليل المباشر للسوق.';
      stages.push(makeStage(1, 'image_validation', '1. التحقق من صحة وجودة الصورة', 'Image Validation', 'failed', missingErr, s1Start));
      return {
        success: false,
        analysisMode: mode,
        error: missingErr,
        errorType: 'IMAGE_PARSING_FAILED',
        failedStage: 'image_validation',
        httpStatus: 400,
        modelUsed: activeModel,
        providerUsed: activeProvider,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: Date.now() - pipelineStart,
        pipelineStages: stages,
      };
    }

    inspection = inspectImageBuffer(base64Data, declaredMime, maxImageSizeMb * 1024 * 1024);
    if (!inspection.valid) {
      stages.push(
        makeStage(
          1,
          'image_validation',
          '1. التحقق من صحة وجودة الصورة',
          'Image Validation',
          'failed',
          inspection.errorAr || 'فشل فحص الصورة',
          s1Start
        )
      );
      return {
        success: false,
        analysisMode: mode,
        error: inspection.errorAr || 'الصورة المرفوعة غير صالحة.',
        errorType: 'IMAGE_PARSING_FAILED',
        failedStage: 'image_validation',
        httpStatus: 400,
        modelUsed: activeModel,
        providerUsed: activeProvider,
        inputTokens: 0,
        outputTokens: 0,
        estimatedCostUsd: 0,
        latencyMs: Date.now() - pipelineStart,
        pipelineStages: stages,
      };
    }
    stages.push(
      makeStage(
        1,
        'image_validation',
        '1. التحقق من صحة وجودة الصورة',
        'Image Validation',
        'completed',
        `صورة ${inspection.format} صالحة (${inspection.width || '?'}x${inspection.height || '?'} px • ${(inspection.sizeBytes / 1024).toFixed(1)} KB)`,
        s1Start,
        { format: inspection.format, width: inspection.width, height: inspection.height, sizeBytes: inspection.sizeBytes }
      )
    );
  }

  // ==========================================================
  // STAGE 2: LOCAL CV CHART RECOGNITION (ZERO PAID AI)
  // ==========================================================
  const s2Start = Date.now();
  const effectiveLocalMeta: LocalVisionClientMeta | undefined =
    localVisionMeta || (clientMeta as LocalVisionClientMeta | undefined);

  const visionRes = await runVisionEngine(inspection?.mimeType ?? null, base64Data || null, {
    analysisMode: mode,
    userHints: {
      marketType: userOverrides?.manualMarketType,
      symbol: userOverrides?.manualSymbol,
      timeframe: userOverrides?.manualTimeframe,
    },
    localVisionMeta: effectiveLocalMeta,
    imageInspection: inspection
      ? { format: inspection.format, width: inspection.width, height: inspection.height, sizeBytes: inspection.sizeBytes }
      : undefined,
  });

  if (!visionRes.success || !visionRes.data) {
    const errMsg = visionRes.error || 'تعذر قراءة الصورة عبر وحدة التعرف البصري المحلية.';
    stages.push(makeStage(2, 'chart_recognition', '2. التعرف البصري على الشارت', 'Chart Recognition', 'failed', errMsg, s2Start));
    return {
      success: false,
      analysisMode: mode,
      error: errMsg,
      errorType: visionRes.errorType || 'UNREADABLE_CHART',
      failedStage: 'chart_recognition',
      httpStatus: visionRes.httpStatus || 422,
      rawResponseBody: visionRes.rawText,
      realRootCause: errMsg,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  const vis: VisionEngineOutput = visionRes.data;
  if (mode === 'image_and_market' && (vis.isValidTradingChart === false || vis.candleClarity === 'unreadable')) {
    const issueAr =
      vis.validationIssueAr || 'الصورة المرفوعة لا تظهر شارت تداول واضح بالشموع. لم يتم خصم أي توكن.';
    stages.push(makeStage(2, 'chart_recognition', '2. التعرف البصري على الشارت', 'Chart Recognition', 'failed', issueAr, s2Start));
    return {
      success: false,
      analysisMode: mode,
      error: issueAr,
      errorType: 'UNREADABLE_CHART',
      failedStage: 'chart_recognition',
      httpStatus: 422,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  stages.push(
    makeStage(
      2,
      'chart_recognition',
      '2. التعرف البصري على الشارت',
      'Chart Recognition',
      vis.candleClarity === 'low' ? 'warning' : 'completed',
      mode === 'live_market'
        ? `وضع السوق الحي • رسم شموع قياسي مباشر (${vis.symbol || 'AUTO'} / ${vis.timeframe || 'AUTO'})`
        : `محرك OCR محلي (Tesseract + Sharp) • المنصة: ${vis.platformProfile || vis.platformDetected || 'Chart'} • وضوح الشموع: ${vis.candleClarity}`,
      s2Start,
      mode === 'image_and_market'
        ? {
            platform: vis.platformDetected,
            platformProfile: vis.platformProfile,
            platformConfidence: vis.platformConfidence,
            brokerName: vis.brokerName,
            candleClarity: vis.candleClarity,
            priceScaleCount: vis.priceScale?.length || 0,
            extractedVisiblePrice: vis.current_price,
            visibleIndicatorsCount: vis.visibleIndicators?.length || 0,
          }
        : undefined
    )
  );

  // ==========================================================
  // STAGE 3: INSTRUMENT & TIMEFRAME DETECTION + REAL MTF MARKET FEED
  // ==========================================================
  const s3Start = Date.now();
  const parsedManualSym =
    userOverrides?.manualSymbol && userOverrides.manualSymbol.trim().toUpperCase() !== 'AUTO'
      ? resolveSymbolMetadata(userOverrides.manualSymbol)
      : null;
  const manualSym = parsedManualSym?.symbol || '';

  const manualTf =
    userOverrides?.manualTimeframe && userOverrides.manualTimeframe.trim().toUpperCase() !== 'AUTO'
      ? normalizeCanonicalTimeframe(userOverrides.manualTimeframe) || userOverrides.manualTimeframe.trim()
      : '';

  const resolvedSymbol = manualSym || (vis.symbol ? String(vis.symbol).trim().toUpperCase() : '');
  const resolvedTimeframe = manualTf || (vis.timeframe ? String(vis.timeframe).trim() : '');
  const symConf = manualSym ? 100 : Number(vis.symbolConfidence ?? (vis.symbol ? 75 : 0));
  const tfConf = manualTf ? 100 : Number(vis.timeframeConfidence ?? (vis.timeframe ? 75 : 0));

  const symbolStatus: RecognitionFieldState = manualSym
    ? 'user_confirmed'
    : !resolvedSymbol
    ? 'not_visible'
    : symConf >= 65
    ? 'detected'
    : userOverrides?.confirmedByUser
    ? 'user_confirmed'
    : 'low_confidence';

  const timeframeStatus: RecognitionFieldState = manualTf
    ? 'user_confirmed'
    : !resolvedTimeframe
    ? 'not_visible'
    : tfConf >= 65
    ? 'detected'
    : userOverrides?.confirmedByUser
    ? 'user_confirmed'
    : 'low_confidence';

  const fieldsRequiringConfirmation: Array<'symbol' | 'timeframe'> = [];
  if (!resolvedSymbol || (!manualSym && !userOverrides?.confirmedByUser && symConf < 65)) {
    fieldsRequiringConfirmation.push('symbol');
  }
  if (!resolvedTimeframe || (!manualTf && !userOverrides?.confirmedByUser && tfConf < 65)) {
    fieldsRequiringConfirmation.push('timeframe');
  }

  const missingInLive = mode === 'live_market' && (!resolvedSymbol || !resolvedTimeframe);
  const requiresImageConfirmation =
    mode === 'image_and_market' && fieldsRequiringConfirmation.length > 0;

  // Never deduct tokens or invalidate a readable chart when only confirmation of missing/low-confidence field(s) is needed!
  if (missingInLive || requiresImageConfirmation) {
    let partialMsg = '';
    if (mode === 'live_market') {
      partialMsg = 'يرجى تحديد رمز الأصل والإطار الزمني قبل بدء التحليل الكمي الحي.';
    } else if (
      fieldsRequiringConfirmation.length === 1 &&
      fieldsRequiringConfirmation[0] === 'timeframe' &&
      resolvedSymbol
    ) {
      partialMsg =
        timeframeStatus === 'low_confidence'
          ? `تم التعرف بنجاح على الأصل (${resolvedSymbol} بثقة ${symConf}%)، بينما الإطار الزمني المكتشف (${resolvedTimeframe}) ذو ثقة منخفضة (${tfConf}%) — يرجى تأكيد الإطار الزمني فقط للمتابعة دون خصم أي توكن حالياً.`
          : `تم التعرف بنجاح على الأصل (${resolvedSymbol} بثقة ${symConf}%)، بينما الإطار الزمني غير ظاهر في اللقطة المرفوعة — يرجى اختيار الإطار الزمني فقط للمتابعة دون رفض الشارت.`;
    } else if (
      fieldsRequiringConfirmation.length === 1 &&
      fieldsRequiringConfirmation[0] === 'symbol' &&
      resolvedTimeframe
    ) {
      partialMsg =
        symbolStatus === 'low_confidence'
          ? `تم التعرف على الإطار الزمني (${resolvedTimeframe} بثقة ${tfConf}%)، بينما رمز الأصل المكتشف (${resolvedSymbol}) ذو ثقة منخفضة (${symConf}%) — يرجى تأكيد رمز الأصل فقط للمتابعة.`
          : `تم التعرف على الإطار الزمني (${resolvedTimeframe} بثقة ${tfConf}%)، بينما رمز الأصل غير ظاهر بوضوح في الصورة — يرجى تحديد رمز الأصل فقط للمتابعة.`;
    } else {
      partialMsg =
        'الشارت مقروء بصرياً، ولكن الرمز أو الإطار الزمني غير ظاهرين بوضوح كافٍ في اللقطة المرفوعة. يرجى تأكيد الحقول المطلوبة أدناه للمتابعة بدون خصم أي توكن حتى الآن.';
    }

    stages.push(
      makeStage(
        3,
        'instrument_timeframe',
        '3. استخراج وتأكيد الأصل والإطار الزمني',
        'Instrument & Timeframe Recognition',
        'warning',
        partialMsg,
        s3Start,
        {
          symbol: resolvedSymbol || null,
          symbolConfidence: symConf,
          symbolStatus,
          timeframe: resolvedTimeframe || null,
          timeframeConfidence: tfConf,
          timeframeStatus,
          fieldsRequiringConfirmation,
        }
      )
    );
    return {
      success: false,
      analysisMode: mode,
      needsConfirmation: true,
      detectedPartial: {
        symbol: resolvedSymbol || null,
        symbolConfidence: symConf,
        symbolStatus: fieldsRequiringConfirmation.includes('symbol')
          ? resolvedSymbol
            ? 'low_confidence'
            : 'not_visible'
          : symbolStatus,
        timeframe: resolvedTimeframe || null,
        timeframeConfidence: tfConf,
        timeframeStatus: fieldsRequiringConfirmation.includes('timeframe')
          ? resolvedTimeframe
            ? 'low_confidence'
            : 'not_visible'
          : timeframeStatus,
        assetName: parsedManualSym?.assetName || vis.assetName || null,
        assetCategory: (userOverrides?.manualMarketType && userOverrides.manualMarketType !== 'AUTO'
          ? userOverrides.manualMarketType
          : parsedManualSym?.assetCategory || vis.assetCategory || 'gold_metal') as AssetCategory,
        currentPrice: vis.current_price,
        currentPriceConfidence: vis.currentPriceConfidence ?? 0,
        priceScale: vis.priceScale || [],
        priceScaleConfidence: vis.priceScaleConfidence ?? 0,
        chartDirection: vis.trend || null,
        directionConfidence: vis.directionConfidence ?? 0,
        visibleIndicators: vis.visibleIndicators || [],
        visibleTimestamps: vis.visibleTimestamps || [],
        supportCandidates: vis.support_levels || [],
        resistanceCandidates: vis.resistance_levels || [],
        platform: vis.platformDetected ? String(vis.platformDetected) : null,
        platformProfile: vis.platformProfile,
        platformConfidence: vis.platformConfidence,
        brokerName: vis.brokerName ?? null,
        fieldsRequiringConfirmation,
        extractedIntelligence: vis.extractedIntelligence,
      },
      error: partialMsg,
      errorType: 'OCR_FAILED',
      failedStage: 'instrument_timeframe',
      httpStatus: 200,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  const extractedChartVisiblePrice = vis.current_price;
  const extractedChartPriceScale = Array.isArray(vis.priceScale) ? [...vis.priceScale] : [];

  vis.symbol = resolvedSymbol;
  vis.timeframe = resolvedTimeframe;
  if (parsedManualSym?.assetName && !vis.assetName) {
    vis.assetName = parsedManualSym.assetName;
  }
  if (userOverrides?.manualMarketType && userOverrides.manualMarketType !== 'AUTO') {
    vis.assetCategory = userOverrides.manualMarketType as AssetCategory;
  } else if (parsedManualSym?.assetCategory) {
    vis.assetCategory = parsedManualSym.assetCategory;
  }

  // Fetch genuine Multi-Timeframe OHLCV market candles
  const mtfContext = await analyzeMultiTimeframeContext(resolvedSymbol, resolvedTimeframe);
  const primaryCandles = mtfContext.primaryCandles || [];
  const anchorPrice = mtfContext.latestMarketPrice;

  if (!mtfContext.mtfAnalysis.available || primaryCandles.length < 20 || !anchorPrice || !(anchorPrice > 0)) {
    const errInsufficient =
      mtfContext.dataFreshness?.noticeAr ||
      `تعذر جلب عدد كافٍ من الشموع التاريخية الحقيقية للرمز ${resolvedSymbol} (${resolvedTimeframe}). لم يتم خصم أي توكن.`;
    stages.push(
      makeStage(
        3,
        'instrument_timeframe',
        '3. تحديد الأصل والإطار الزمني',
        'Instrument & Timeframe Detection',
        'failed',
        errInsufficient,
        s3Start
      )
    );
    return {
      success: false,
      analysisMode: mode,
      dataFreshness: mtfContext.dataFreshness,
      error: errInsufficient,
      errorType: 'INSUFFICIENT_MARKET_DATA',
      failedStage: 'instrument_timeframe',
      httpStatus: 422,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  const effectiveTimeframe = mtfContext.selectedTimeframe || resolvedTimeframe;
  const futuresTextSample = `${String(userOverrides?.manualSymbol || '')} ${String((vis as any).rawTextExtracted || '')} ${String((vis as any).assetName || '')}`;
  const futuresMarkerMatch = /(?:^|[^A-Z0-9])(GC1!|GC[FGHJKMNQUVXZ]\d{1,2}|MGC1!|SI1!|COMEX|FUTURES)(?=$|[^A-Z0-9])/i.test(
    futuresTextSample
  );
  const priceBasisSpread =
    extractedChartVisiblePrice !== null && anchorPrice > 0
      ? Number((extractedChartVisiblePrice - anchorPrice).toFixed(2))
      : null;
  const isSpreadFuturesRange =
    priceBasisSpread !== null &&
    Math.abs(priceBasisSpread) / anchorPrice > 0.004 &&
    Math.abs(priceBasisSpread) / anchorPrice < 0.05;
  const instrumentContractType: 'futures' | 'spot' =
    futuresMarkerMatch || isSpreadFuturesRange ? 'futures' : 'spot';
  const availableFrameCount = mtfContext.mtfAnalysis.frames.filter((f) => f.available).length;

  stages.push(
    makeStage(
      3,
      'instrument_timeframe',
      '3. تحديد الأصل والإطار الزمني',
      'Instrument & Timeframe Detection',
      mtfContext.dataFreshness.isStale && !mtfContext.dataFreshness.isWeekendClosure ? 'warning' : 'completed',
      `${resolvedSymbol} (${effectiveTimeframe}) [${instrumentContractType === 'futures' ? 'عقد آجل Futures مع فرق تسعير مقابل الفوري' : 'فوري Spot'}] • السعر الحي: ${anchorPrice}${extractedChartVisiblePrice !== null ? ` • سعر الصورة: ${extractedChartVisiblePrice}` : ''} • ${mtfContext.candleSourceName} (${primaryCandles.length} شمعة • ${availableFrameCount} أطر زمنية)`,
      s3Start,
      {
        symbol: resolvedSymbol,
        symbolConfidence: symConf,
        symbolStatus,
        timeframe: effectiveTimeframe,
        timeframeConfidence: tfConf,
        timeframeStatus,
        instrumentContractType,
        basisSpreadVsSpot: priceBasisSpread,
        extractedChartVisiblePrice,
        extractedPriceScaleCount: extractedChartPriceScale.length,
        source: mtfContext.candleSourceName,
        candleCount: primaryCandles.length,
        freshness: mtfContext.dataFreshness,
      }
    )
  );

  // ==========================================================
  // STAGE 4: NATIVE TECHNICAL STRUCTURE & INDICATORS ENGINE
  // ==========================================================
  const s4Start = Date.now();
  const nativeTech = runNativeTechnicalAnalysis(primaryCandles, effectiveTimeframe);
  const chartVisualIndicators: IndicatorReading[] = (vis.visibleIndicators || []).map((vi) => ({
    name: `${vi.name} (مرصود بصرياً على الشارت)`,
    valueText: vi.rawText,
    signalAr: `تم رصد المؤشر نصياً على لقطة الشارت بثقة ${vi.confidence}%`,
    source: 'chart_visual' as const,
  }));
  const indicatorsList: IndicatorReading[] = [
    ...nativeTech.indicatorsList,
    ...chartVisualIndicators,
  ];
  const visHigh = nativeTech.visibleHigh;
  const visLow = nativeTech.visibleLow;
  const computedMarketScaleNums = [
    roundPrice(visLow),
    roundPrice(visLow + (anchorPrice - visLow) * 0.5),
    roundPrice(anchorPrice),
    roundPrice(anchorPrice + (visHigh - anchorPrice) * 0.5),
    roundPrice(visHigh),
  ].filter((n) => Number.isFinite(n) && n > 0);
  const scaleNums =
    mode === 'image_and_market' && extractedChartPriceScale.length >= 2
      ? extractedChartPriceScale
      : computedMarketScaleNums;

  stages.push(
    makeStage(
      4,
      'technical_structure',
      '4. التحليل الكمي لهيكل السوق والمؤشرات',
      'Native Technical & Indicator Engine',
      'completed',
      `دعم (${nativeTech.supportLevels.length}) ومقاومة (${nativeTech.resistanceLevels.length}) • EMA ${nativeTech.ema.alignment} • ${nativeTech.rsi14.summaryAr}`,
      s4Start,
      {
        trend: nativeTech.structure.trend,
        ema: nativeTech.ema,
        rsi14: nativeTech.rsi14.value,
        atr14: nativeTech.atr14.value,
        volumeAvailable: nativeTech.volumeAnalysis.available,
      }
    )
  );

  // ==========================================================
  // STAGE 5: NATIVE SMART MONEY CONCEPTS (SMC) ENGINE
  // ==========================================================
  const s5Start = Date.now();
  const nativeSmc = runNativeSmcAnalysis(primaryCandles, nativeTech, effectiveTimeframe);
  const smcAnalysis: SmartMoneyAnalysis = nativeSmc.smcAnalysis;
  const smcElements: SmcElementLocation[] = smcAnalysis.elements;

  const bosEvents = nativeSmc.bosEvents;
  const chochEvents = nativeSmc.chochEvents;
  const liquidityZonesMapped: PriceActionAnalysis['liquidityZones'] = smcElements
    .filter(
      (e) =>
        e.category === 'EQUAL_HIGHS' ||
        e.category === 'EQUAL_LOWS' ||
        e.category === 'LIQUIDITY_SWEEP' ||
        e.category === 'LIQUIDITY_POOL' ||
        e.category === 'BSL' ||
        e.category === 'SSL'
    )
    .map((e) => ({
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: e.category,
      reasonAr: e.locationAr,
    }));

  const priceAction: PriceActionAnalysis = {
    marketStructure: nativeTech.structure.summaryAr,
    higherHighsHigherLows: nativeTech.structure.hhhl,
    lowerHighsLowerLows: nativeTech.structure.lhll,
    bos: bosEvents,
    choch: chochEvents,
    trendDirection: nativeTech.structure.trend,
    supportLevels: nativeTech.supportLevels.map((l) => l.price),
    resistanceLevels: nativeTech.resistanceLevels.map((l) => l.price),
    supplyZones: nativeSmc.supplyZones,
    demandZones: nativeSmc.demandZones,
    liquidityZones: liquidityZonesMapped,
    liquiditySweep: nativeSmc.liquiditySweepNoteAr,
    stopHunt: nativeSmc.stopHuntNoteAr,
    breakoutFakeout: nativeSmc.liquiditySweepNoteAr
      ? `مرصود سحب سيولة قريب: ${nativeSmc.liquiditySweepNoteAr}`
      : null,
    consolidationRange: nativeTech.structure.consolidationRange
      ? { minPrice: nativeTech.structure.consolidationRange.min, maxPrice: nativeTech.structure.consolidationRange.max }
      : null,
    momentumAr: nativeTech.structure.momentumAr,
    volatilityAr: nativeTech.structure.volatilityAr,
  };

  stages.push(
    makeStage(
      5,
      'smart_money',
      '5. محرك الأموال الذكية الأصلي (SMC)',
      'Native Smart Money Analysis',
      'completed',
      `رصد ${smcElements.length} عنصر SMC (FVG / OB / Mitigation / Liquidity) • التموضع: ${smcAnalysis.currentZonePosition}`,
      s5Start
    )
  );

  // ==========================================================
  // STAGE 6: QUANTITATIVE TRADE SETUP GENERATION + STAGE 7: R:R VALIDATION
  // ==========================================================
  const s6Start = Date.now();
  let decisionRes = await runDecisionEngine(vis, anchorPrice, {
    mtfContext,
    nativeTechnical: nativeTech,
    nativeSmc,
    analysisMode: mode,
  });

  if (!decisionRes.success || !decisionRes.data) {
    const errMsg = decisionRes.error || 'تعذر توليد خطة الصفقة من البيانات الكمية.';
    stages.push(makeStage(6, 'trade_setup', '6. بناء سيناريو الصفقة الكمية', 'Quantitative Trade Setup', 'failed', errMsg, s6Start));
    return {
      success: false,
      analysisMode: mode,
      dataFreshness: mtfContext.dataFreshness,
      error: errMsg,
      errorType: decisionRes.errorType || 'INSUFFICIENT_MARKET_DATA',
      failedStage: 'trade_setup',
      httpStatus: decisionRes.httpStatus || 422,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  let dec: DecisionEngineOutput = decisionRes.data;
  stages.push(
    makeStage(
      6,
      'trade_setup',
      '6. بناء سيناريو الصفقة الكمية',
      'Quantitative Trade Setup',
      'completed',
      `القرار الكمي: ${dec.tradeType} • الدخول: ${dec.optimalEntry} • الوقف: ${dec.stopLoss} • R:R ${dec.riskRewardRatio}`,
      s6Start
    )
  );

  // STAGE 7: Risk / Reward & Geometry Validation (with single deterministic retry)
  const s7Start = Date.now();
  let geoCheck = validateAndNormalizeTradeSetup({
    decision: dec,
    anchorPrice,
    assetName: dec.assetName || vis.assetName || resolvedSymbol,
    symbol: resolvedSymbol,
    timeframe: effectiveTimeframe,
    trend: priceAction.trendDirection,
  });

  if (!geoCheck.valid) {
    const retryRes = await runDecisionEngine(vis, anchorPrice, {
      mtfContext,
      nativeTechnical: nativeTech,
      nativeSmc,
      analysisMode: mode,
      correctionHint: geoCheck.reasonAr,
    });

    if (retryRes.success && retryRes.data) {
      dec = retryRes.data;
      geoCheck = validateAndNormalizeTradeSetup({
        decision: dec,
        anchorPrice,
        assetName: dec.assetName || vis.assetName || resolvedSymbol,
        symbol: resolvedSymbol,
        timeframe: effectiveTimeframe,
        trend: priceAction.trendDirection,
      });
    }
  }

  if (!geoCheck.valid || !geoCheck.setup) {
    const errGeo = geoCheck.reasonAr || 'فشل التحقق الحسابي من ترتيب أسعار الدخول ووقف الخسارة والأهداف — لم يتم خصم أي توكن.';
    stages.push(makeStage(7, 'rr_validation', '7. التحقق الحسابي من المخاطرة والعائد', 'Risk / Reward Validation', 'failed', errGeo, s7Start));
    return {
      success: false,
      analysisMode: mode,
      dataFreshness: mtfContext.dataFreshness,
      error: errGeo,
      errorType: 'INVALID_TRADE_GEOMETRY',
      failedStage: 'rr_validation',
      httpStatus: 422,
      modelUsed: activeModel,
      providerUsed: activeProvider,
      inputTokens: 0,
      outputTokens: 0,
      estimatedCostUsd: 0,
      latencyMs: Date.now() - pipelineStart,
      pipelineStages: stages,
    };
  }

  const verifiedSetup = geoCheck.setup;
  stages.push(
    makeStage(
      7,
      'rr_validation',
      '7. التحقق الحسابي من المخاطرة والعائد',
      'Risk / Reward Validation',
      'completed',
      `تم التحقق الصارم من ترتيب الأسعار • العائد/المخاطرة ${verifiedSetup.riskRewardRatio} • مسافة الوقف ${verifiedSetup.stopDistancePct}%`,
      s7Start
    )
  );

  // ==========================================================
  // STAGE 8: HONEST CONFIDENCE & PROBABILITY CALIBRATION
  // ==========================================================
  const s8Start = Date.now();
  const recognition: ChartRecognitionDetails = {
    assetName: verifiedSetup.assetName,
    tradingSymbol: resolvedSymbol,
    pairLabel: resolvedSymbol,
    assetCategory: vis.assetCategory || 'gold_metal',
    platform: (mode === 'live_market' ? 'TradingView' : vis.platformDetected || 'Unknown') as DetectedSourcePlatform,
    platformProfile: mode === 'live_market' ? 'TradingView Desktop' : vis.platformProfile || 'Unknown',
    platformConfidence: mode === 'live_market' ? 98 : vis.platformConfidence ?? 0,
    brokerName: vis.brokerName ?? null,
    chartType: vis.chartType || 'Candlestick',
    timeframe: effectiveTimeframe,
    marketDirection: priceAction.trendDirection,
    chartVisualDirection: vis.trend || null,
    visibleCurrentPrice: anchorPrice,
    extractedVisiblePrice: extractedChartVisiblePrice,
    currentPriceConfidence: vis.currentPriceConfidence ?? 0,
    visibleHigh: visHigh,
    visibleLow: visLow,
    priceScale: scaleNums,
    priceScaleConfidence: mode === 'live_market' ? 98 : vis.priceScaleConfidence ?? 0,
    visibleTimestamps: vis.visibleTimestamps || [],
    timestampsConfidence: vis.timestampsConfidence ?? 0,
    visibleIndicators: vis.visibleIndicators || [],
    indicatorsConfidence: vis.indicatorsConfidence ?? 0,
    visualSupportCandidates: vis.support_levels || [],
    visualResistanceCandidates: vis.resistance_levels || [],
    supportResistanceConfidence: vis.supportResistanceConfidence ?? 0,
    imageClarityScore: mode === 'live_market' ? 94 : Math.min(96, Math.max(45, Number(vis.ocrConfidence || 78))),
    candleClarity: mode === 'live_market' ? 'high' : vis.candleClarity || 'medium',
    isValidChart: true,
    symbolConfidence: symConf,
    timeframeConfidence: tfConf,
    symbolStatus,
    timeframeStatus,
    extractedIntelligence: vis.extractedIntelligence,
  };

  const ruleEval = decisionRes.ruleEvaluation || evaluateTechnicalRules(vis, mtfContext, nativeTech, nativeSmc);
  const evaluationMetrics = calibrateEvaluationMetrics({
    recognition,
    setup: verifiedSetup,
    mtfContext,
    ruleScore: ruleEval.finalScore,
    smcElementsCount: smcElements.length,
    verifiedHistoricalHistory,
    symbol: resolvedSymbol,
  });

  stages.push(
    makeStage(
      8,
      'confidence_calibration',
      '8. معايرة الثقة وجودة الإعداد',
      'Confidence Calibration',
      'completed',
      `ثقة القراءة ${evaluationMetrics.analysisConfidence.score}% • جودة الإعداد ${evaluationMetrics.setupQuality.grade} (${evaluationMetrics.setupQuality.score}/100)`,
      s8Start
    )
  );

  // ==========================================================
  // STAGE 9: FINAL REPORT, CANDLES & UI COMPATIBILITY ASSEMBLY
  // ==========================================================
  const s9Start = Date.now();

  const orderBlocksLegacy: PriceZone[] = smcElements
    .filter((e) => e.category === 'BULLISH_OB' || e.category === 'BEARISH_OB' || e.category === 'BREAKER_BLOCK' || e.category === 'MITIGATION_BLOCK')
    .map((e) => ({
      label: `${e.category === 'BULLISH_OB' ? 'Bullish OB' : e.category === 'BEARISH_OB' ? 'Bearish OB' : e.category}${e.timeframe ? ` (${e.timeframe})` : ''}`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: e.category === 'BULLISH_OB' || e.direction === 'bullish' ? 'bullish_ob' : 'bearish_ob',
      notes: e.locationAr,
    }));

  const fvgLegacy: PriceZone[] = smcElements
    .filter((e) => e.category === 'FVG' || e.category === 'IFVG')
    .map((e) => ({
      label: `${e.category === 'IFVG' ? 'IFVG' : e.direction === 'bearish' ? 'Bearish FVG' : 'Bullish FVG'}${e.timeframe ? ` (${e.timeframe})` : ''}`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: 'fvg',
      notes: e.locationAr,
    }));

  const liqLegacy: PriceZone[] = smcElements
    .filter(
      (e) =>
        e.category === 'LIQUIDITY_POOL' ||
        e.category === 'BSL' ||
        e.category === 'SSL' ||
        e.category === 'EQUAL_HIGHS' ||
        e.category === 'EQUAL_LOWS' ||
        e.category === 'LIQUIDITY_SWEEP' ||
        e.category === 'INDUCEMENT'
    )
    .map((e) => ({
      label: `${e.category}${e.timeframe ? ` (${e.timeframe})` : ''}`,
      minPrice: e.minPrice,
      maxPrice: e.maxPrice,
      type: 'liquidity_pool',
      notes: e.locationAr,
    }));

  const markersLegacy: ChartMarker[] = [
    ...bosEvents.map((b) => ({ type: 'BOS' as const, price: b.price, label: b.noteAr || 'BOS', timeframe: effectiveTimeframe })),
    ...chochEvents.map((c) => ({ type: 'CHoCH' as const, price: c.price, label: c.noteAr || 'CHoCH', timeframe: effectiveTimeframe })),
    ...priceAction.supportLevels.slice(0, 3).map((p) => ({ type: 'SUPPORT' as const, price: p, label: `دعم ${p}`, timeframe: effectiveTimeframe })),
    ...priceAction.resistanceLevels.slice(0, 3).map((p) => ({ type: 'RESISTANCE' as const, price: p, label: `مقاومة ${p}`, timeframe: effectiveTimeframe })),
  ];

  const reportSections: Record<string, any> = {
    marketSummaryAr: dec.reportSections?.marketSummaryAr || dec.rationaleAr,
    overallTrendAr: dec.reportSections?.overallTrendAr || dec.trendStrengthAr,
    generalTrendAr: dec.reportSections?.overallTrendAr || dec.trendStrengthAr,
    marketStructureAr: dec.reportSections?.marketStructureAr || priceAction.marketStructure,
    smartMoneyAnalysisAr: dec.reportSections?.smartMoneyAnalysisAr || smcAnalysis.summaryAr,
    smartMoneyAr: dec.reportSections?.smartMoneyAnalysisAr || smcAnalysis.summaryAr,
    technicalIndicatorsAr:
      dec.reportSections?.technicalIndicatorsAr ||
      indicatorsList
        .map((i) => `${i.name}: ${i.valueText || 'غير متاح'} (${i.signalAr || ''})`)
        .join(' | '),
    entryStrategyAr: dec.reportSections?.entryStrategyAr || verifiedSetup.entrySelectionReasonsAr,
    stopLossAndTargetsAr:
      dec.reportSections?.stopLossAndTargetsAr ||
      `وقف الخسارة عند ${verifiedSetup.stopLoss} (${verifiedSetup.stopDistancePct}%)، الأهداف عند ${verifiedSetup.takeProfit1} ثم ${verifiedSetup.takeProfit2} ثم ${verifiedSetup.takeProfit3}.`,
    stopAndTargetsAr:
      dec.reportSections?.stopLossAndTargetsAr ||
      `وقف الخسارة عند ${verifiedSetup.stopLoss} (${verifiedSetup.stopDistancePct}%)، الأهداف عند ${verifiedSetup.takeProfit1} ثم ${verifiedSetup.takeProfit2} ثم ${verifiedSetup.takeProfit3}.`,
    riskManagementAr:
      dec.reportSections?.riskManagementAr ||
      `نسبة المخاطرة للعائد ${verifiedSetup.riskRewardRatio} — يُنصح بألا تتجاوز المخاطرة 1% إلى 2% من رأس المال.`,
    alternativeScenariosAr: dec.reportSections?.alternativeScenariosAr || dec.alternativeScenarioAr,
    finalVerdictAr: dec.reportSections?.finalVerdictAr || dec.rationaleAr,
  };

  const scenariosMatrix = dec.scenariosMatrix;
  const goldPulseRating =
    evaluationMetrics.setupQuality.score >= 84
      ? 'Excellent'
      : evaluationMetrics.setupQuality.score >= 72
      ? 'Very Good'
      : evaluationMetrics.setupQuality.score >= 56
      ? 'Good'
      : 'Weak';

  stages.push(
    makeStage(
      9,
      'final_report',
      '9. إعداد التقرير التنفيذي الكمي المكون من 10 أقسام',
      'Final Quantitative Report Generation',
      'completed',
      'تم تجميع التقرير الفني والصفقة والسيناريوهات البديلة والشموع الحية للرسم التوضيحي بنجاح ($0.00 AI Cost).',
      s9Start
    )
  );

  const ohlcvCandles = primaryCandles.slice(-120).map((c) => ({
    timestamp: c.timestamp,
    open: c.open,
    high: c.high,
    low: c.low,
    close: c.close,
    volume: c.volume,
  }));

  const totalLatencyMs = Date.now() - pipelineStart;
  const parsedAnalysis: any = {
    analysisMode: mode,
    dataFreshness: mtfContext.dataFreshness,
    ohlcvCandles,
    symbol: resolvedSymbol,
    pairSymbol: resolvedSymbol,
    timeframe: effectiveTimeframe,
    assetType: recognition.assetCategory,
    assetLabelAr: recognition.assetName,
    instrumentContractType,
    basisSpreadVsSpot: priceBasisSpread,
    chartVisiblePrice: extractedChartVisiblePrice,
    currentPrice: anchorPrice,
    trend: priceAction.trendDirection,
    trendStrengthAr: dec.trendStrengthAr || 'قراءة هيكلية كمية مكتملة',
    tradeType: verifiedSetup.tradeType,
    optimalEntry: verifiedSetup.entryPrice,
    entry: verifiedSetup.entryPrice,
    stopLoss: verifiedSetup.stopLoss,
    tp1: verifiedSetup.takeProfit1,
    takeProfit1: verifiedSetup.takeProfit1,
    tp2: verifiedSetup.takeProfit2,
    takeProfit2: verifiedSetup.takeProfit2,
    tp3: verifiedSetup.takeProfit3,
    takeProfit3: verifiedSetup.takeProfit3,
    riskRewardRatio: verifiedSetup.riskRewardRatio,

    confidenceScore: evaluationMetrics.analysisConfidence.score,
    goldPulseScore: evaluationMetrics.setupQuality.score,
    goldPulseRating,
    goldPulseScoreRationaleAr: evaluationMetrics.setupQuality.labelAr,
    riskLevel: dec.riskLevel,
    riskColor: dec.riskColor,
    setupGrade: evaluationMetrics.setupQuality.grade,

    rationaleAr: reportSections.finalVerdictAr,
    entryConditionsAr: verifiedSetup.activationConditionsAr.join(' • '),
    alternativeScenarioAr: scenariosMatrix.bullish.summaryAr,
    invalidationDetailsAr: verifiedSetup.invalidationConditionAr,

    supportLevels: priceAction.supportLevels,
    resistanceLevels: priceAction.resistanceLevels,
    orderBlocks: orderBlocksLegacy,
    fairValueGaps: fvgLegacy,
    liquidityZones: liqLegacy,
    markers: markersLegacy,
    premiumDiscountZoneAr: dec.premiumDiscountZoneAr || smcAnalysis.summaryAr,

    priceScale: scaleNums,
    labels: vis.labels || [],
    zones: vis.zones || [],
    ocrConfidence: recognition.imageClarityScore,
    detectedSource: recognition.platform,
    platformDetected: recognition.platform,
    rawTextExtracted: vis.rawTextExtracted || '',
    visionData: vis,
    waitingDetails: dec.waitingDetails || null,

    // Upgraded Institutional V2 Structured Fields
    pipelineStages: stages,
    recognition,
    priceAction,
    smcAnalysis,
    indicatorsList,
    mtfAnalysis: mtfContext.mtfAnalysis,
    tradeSetupDetails: verifiedSetup,
    evaluationMetrics,
    scenariosMatrix,
    reportSections,

    // Backward-compatible mirrors for legacy UI components
    tradeSetup: verifiedSetup,
    multiTimeframe: mtfContext.mtfAnalysis,
    smartMoney: {
      ...smcAnalysis,
      orderBlocks: orderBlocksLegacy,
      fairValueGaps: fvgLegacy,
      liquidityPools: liqLegacy,
      equilibriumZone: {
        zone: smcAnalysis.currentZonePosition,
        equilibriumPrice: smcAnalysis.equilibriumPrice,
      },
    },
    indicators: indicatorsList,
    technicalIndicators: {
      rsi14: nativeTech.rsi14,
      macd: nativeTech.macd,
      ema: nativeTech.ema,
      bollinger: nativeTech.bollinger,
      atr14: nativeTech.atr14,
      vwap: nativeTech.vwap,
      volumeAnalysis: nativeTech.volumeAnalysis,
      fibonacci: nativeTech.fibonacci,
    },

    modelUsed: activeModel,
    providerUsed: activeProvider,
    executionTimeMs: totalLatencyMs,
    aiInputTokens: 0,
    aiOutputTokens: 0,
    estimatedApiCostUsd: 0,
    estimatedCostUsd: 0,

    isDataExtractable: true,
    validationResult: 'PASSED',
    analysisAllowed: true,
    missingDataFields: [],
    debugPipeline: {
      analysisMode: mode,
      platformDetected: recognition.platform,
      symbolExtracted: resolvedSymbol,
      timeframeExtracted: effectiveTimeframe,
      currentPriceExtracted: anchorPrice,
      priceScaleDetected: scaleNums.length > 0,
      ocrConfidence: recognition.imageClarityScore,
      visionConfidence: recognition.imageClarityScore,
      imageQuality: recognition.candleClarity,
      validationResult: 'PASSED',
      analysisAllowed: true,
      missingFields: [],
      marketDataSource: mtfContext.candleSourceName,
      candleCount: primaryCandles.length,
      dataFreshness: mtfContext.dataFreshness,
      ruleScore: ruleEval.finalScore,
      ruleBreakdown: ruleEval.breakdown,
      logs: stages.map((st) => ({
        stageName: st.titleEn,
        input: `Stage ${st.stepNumber}`,
        output: st.summaryAr,
        success: st.status !== 'failed',
      })),
      originalDimensions:
        mode === 'live_market'
          ? '1280x720 (Native Market Canvas)'
          : clientMeta?.originalDimensions || `${inspection?.width || '?'}x${inspection?.height || '?'}`,
      processedDimensions:
        mode === 'live_market'
          ? '1280x720'
          : `${inspection?.width || '?'}x${inspection?.height || '?'}`,
      mimeType: inspection?.mimeType || 'image/png',
      fileSizeFormatted: inspection ? `${(inspection.sizeBytes / 1024).toFixed(2)} KB` : '0 KB (Live Feed)',
      originalFileSizeBytes: clientMeta?.originalFileSizeBytes || inspection?.sizeBytes || 0,
      processedFileSizeBytes: inspection?.sizeBytes || 0,
      imageHash: inspection?.sha256 || `live_${resolvedSymbol}_${effectiveTimeframe}`,
      isIdentical:
        mode === 'live_market'
          ? 'LIVE_FEED'
          : clientMeta?.originalHash && inspection && clientMeta.originalHash.toLowerCase() !== inspection.sha256.toLowerCase()
          ? 'NO'
          : 'YES',
      differenceReason:
        mode === 'live_market'
          ? 'تحليل مباشر من تغذية السوق الحقيقية بدون حاجة لرفع صورة أو استدعاء AI خارجي.'
          : 'تم التحقق المحلي من الصورة ومطابقة التوصية مع الشموع السعرية الحقيقية مجاناً.',
      errorType: null,
      modelUsed: activeModel,
      endpointCalled: 'runNineStageChartPipeline',
      httpStatus: 200,
      realRootCause: 'Success',
    },
  };

  return {
    success: true,
    analysisMode: mode,
    dataFreshness: mtfContext.dataFreshness,
    analysis: parsedAnalysis,
    modelUsed: activeModel,
    providerUsed: activeProvider,
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
    estimatedCostUsd: 0,
    latencyMs: totalLatencyMs,
    pipelineStages: stages,
    httpStatus: 200,
  };
}
