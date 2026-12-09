import zlib from 'node:zlib';
import type {
  AssetCategory,
  DetectedSourcePlatform,
  RecognitionFieldState,
} from '../../src/types/chartAnalyst';
import type { VisionEngineOutput } from './types';
import { runLocalMultiStageChartRecognition } from './localChartOcrEngine';

function paethPredictor(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

interface ServerBinaryInspectionResult {
  valid: boolean;
  format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  width: number | null;
  height: number | null;
  sizeBytes: number;
  errorAr: string | null;
}

/**
 * Pure-Node magic-byte & header dimension parser for PNG, JPEG (SOF), and WEBP (VP8/VP8L/VP8X).
 */
function inspectImageBinaryServerSide(
  base64Data: string,
  _mimeType?: string | null
): ServerBinaryInspectionResult {
  try {
    const cleanB64 = base64Data.includes(';base64,') ? base64Data.split(';base64,')[1] : base64Data;
    const buf = Buffer.from(cleanB64, 'base64');
    if (buf.length < 12) {
      return {
        valid: false,
        format: 'UNKNOWN',
        width: null,
        height: null,
        sizeBytes: buf.length,
        errorAr:
          'بيانات الصورة فارغة أو تالفة. (Empty or corrupted image binary data.)',
      };
    }

    // PNG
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
      if (buf.toString('ascii', 12, 16) !== 'IHDR') {
        return {
          valid: false,
          format: 'PNG',
          width: null,
          height: null,
          sizeBytes: buf.length,
          errorAr: 'ملف PNG تالف: ترويسة IHDR مفقودة. (Corrupted PNG: missing IHDR header.)',
        };
      }
      const width = buf.readUInt32BE(16);
      const height = buf.readUInt32BE(20);
      if (!width || !height || width > 12000 || height > 12000) {
        return {
          valid: false,
          format: 'PNG',
          width,
          height,
          sizeBytes: buf.length,
          errorAr: 'أبعاد صورة PNG غير صالحة أو تالفة. (Invalid or corrupted PNG dimensions.)',
        };
      }
      if (width < 320 || height < 200) {
        return {
          valid: false,
          format: 'PNG',
          width,
          height,
          sizeBytes: buf.length,
          errorAr: `أبعاد الصورة (${width}×${height}) أصغر من الحد الأدنى المطلوب (320×200 بكسل). (Image dimensions ${width}×${height} are below 320×200 px minimum.)`,
        };
      }
      return { valid: true, format: 'PNG', width, height, sizeBytes: buf.length, errorAr: null };
    }

    // JPEG (SOF0..SOF15)
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let offset = 2;
      while (offset < buf.length) {
        if (buf[offset] !== 0xff) break;
        while (offset < buf.length && buf[offset] === 0xff) offset++;
        if (offset >= buf.length) break;
        const marker = buf[offset++];
        if (marker === 0xd9 || marker === 0xda) break;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
        if (offset + 2 > buf.length) break;
        const segLen = buf.readUInt16BE(offset);
        if (segLen < 2) {
          return {
            valid: false,
            format: 'JPEG',
            width: null,
            height: null,
            sizeBytes: buf.length,
            errorAr: 'ملف JPEG تالف (طول مقطع غير صالح). (Corrupted JPEG segment length.)',
          };
        }
        const isSof =
          (marker >= 0xc0 && marker <= 0xc3) ||
          (marker >= 0xc5 && marker <= 0xc7) ||
          (marker >= 0xc9 && marker <= 0xcb) ||
          (marker >= 0xcd && marker <= 0xcf);
        if (isSof && offset + 7 <= buf.length) {
          const height = buf.readUInt16BE(offset + 3);
          const width = buf.readUInt16BE(offset + 5);
          if (!width || !height || width > 12000 || height > 12000) {
            return {
              valid: false,
              format: 'JPEG',
              width,
              height,
              sizeBytes: buf.length,
              errorAr: 'أبعاد صورة JPEG غير صالحة. (Invalid JPEG dimensions.)',
            };
          }
          if (width < 320 || height < 200) {
            return {
              valid: false,
              format: 'JPEG',
              width,
              height,
              sizeBytes: buf.length,
              errorAr: `أبعاد الصورة (${width}×${height}) أصغر من الحد الأدنى المطلوب (320×200 بكسل). (Image dimensions ${width}×${height} are below 320×200 px minimum.)`,
            };
          }
          return { valid: true, format: 'JPEG', width, height, sizeBytes: buf.length, errorAr: null };
        }
        offset += segLen;
      }
      return {
        valid: false,
        format: 'JPEG',
        width: null,
        height: null,
        sizeBytes: buf.length,
        errorAr: 'ملف JPEG تالف أو يفتقر إلى ترويسة الأبعاد SOF. (Corrupted JPEG: missing SOF dimensions header.)',
      };
    }

    // WEBP (VP8 / VP8L / VP8X)
    if (
      buf.length >= 30 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
    ) {
      const chunk = buf.toString('ascii', 12, 16);
      let width = 0;
      let height = 0;
      if (chunk === 'VP8 ' && buf[23] === 0x9d && buf[24] === 0x01 && buf[25] === 0x2a) {
        width = buf.readUInt16LE(26) & 0x3fff;
        height = buf.readUInt16LE(28) & 0x3fff;
      } else if (chunk === 'VP8L' && buf[20] === 0x2f) {
        const b = buf.readUInt32LE(21);
        width = (b & 0x3fff) + 1;
        height = ((b >> 14) & 0x3fff) + 1;
      } else if (chunk === 'VP8X') {
        width = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        height = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
      }
      if (!width || !height || width > 12000 || height > 12000) {
        return {
          valid: false,
          format: 'WEBP',
          width: width || null,
          height: height || null,
          sizeBytes: buf.length,
          errorAr: 'ملف WEBP تالف أو أبعاده غير صالحة. (Corrupted WEBP or invalid dimensions.)',
        };
      }
      if (width < 320 || height < 200) {
        return {
          valid: false,
          format: 'WEBP',
          width,
          height,
          sizeBytes: buf.length,
          errorAr: `أبعاد الصورة (${width}×${height}) أصغر من الحد الأدنى المطلوب (320×200 بكسل). (Image dimensions ${width}×${height} are below 320×200 px minimum.)`,
        };
      }
      return { valid: true, format: 'WEBP', width, height, sizeBytes: buf.length, errorAr: null };
    }

    return {
      valid: false,
      format: 'UNKNOWN',
      width: null,
      height: null,
      sizeBytes: buf.length,
      errorAr:
        'صيغة الصورة غير مدعومة أو الملف تالف. الصيغ المدعومة فقط: PNG و JPG/JPEG و WEBP. (Unsupported or corrupted image format; only PNG, JPG/JPEG, and WEBP are supported.)',
    };
  } catch {
    return {
      valid: false,
      format: 'UNKNOWN',
      width: null,
      height: null,
      sizeBytes: 0,
      errorAr: 'تعذر فحص بايتات الصورة على الخادم. (Failed to parse image bytes on server.)',
    };
  }
}

interface ServerPngCvResult {
  width: number;
  height: number;
  aspectRatio: number;
  isMobileLayout: boolean;
  chartTheme: 'dark' | 'light' | 'unknown';
  hasRightPriceAxis: boolean;
  hasLeftPriceAxis: boolean;
  hasTopBarStrip: boolean;
  hasVolumeBottomStrip: boolean;
  visualCandleBias: 'bullish' | 'bearish' | 'balanced' | 'unknown';
  swingClusterDensity: 'high' | 'medium' | 'low';
  visibleCandleColumnsRatio: number;
  layoutConfidence: number;
  inferredPlatform: DetectedSourcePlatform | null;
  isLikelyChart: boolean;
  candleScore: number;
  stdDev: number;
  meanEdge: number;
  candleRatio: number;
  validationIssueAr: string | null;
}

/**
 * Pure-Node PNG pixel + layout inspection (RGB/RGBA 8-bit) so server-side calls without client CV
 * never accept blank/solid/random non-chart images as valid candlestick charts.
 */
function inspectPngPixelsServerSide(base64Data: string): ServerPngCvResult | null {
  try {
    const cleanB64 = base64Data.includes(';base64,') ? base64Data.split(';base64,')[1] : base64Data;
    const buf = Buffer.from(cleanB64, 'base64');
    if (
      buf.length < 33 ||
      buf[0] !== 0x89 ||
      buf[1] !== 0x50 ||
      buf[2] !== 0x4e ||
      buf[3] !== 0x47
    ) {
      return null;
    }

    let offset = 8;
    let width = 0;
    let height = 0;
    let bitDepth = 0;
    let colorType = 0;
    let interlace = 0;
    const idatChunks: Buffer[] = [];

    while (offset + 12 <= buf.length) {
      const len = buf.readUInt32BE(offset);
      const type = buf.toString('ascii', offset + 4, offset + 8);
      const dataStart = offset + 8;
      if (dataStart + len + 4 > buf.length) break;

      if (type === 'IHDR' && len >= 13) {
        width = buf.readUInt32BE(dataStart);
        height = buf.readUInt32BE(dataStart + 4);
        bitDepth = buf[dataStart + 8];
        colorType = buf[dataStart + 9];
        interlace = buf[dataStart + 12];
      } else if (type === 'IDAT') {
        idatChunks.push(buf.subarray(dataStart, dataStart + len));
      } else if (type === 'IEND') {
        break;
      }
      offset = dataStart + len + 4;
    }

    if (
      !width ||
      !height ||
      width > 5000 ||
      height > 5000 ||
      bitDepth !== 8 ||
      interlace !== 0 ||
      (colorType !== 2 && colorType !== 6) ||
      idatChunks.length === 0
    ) {
      return null;
    }

    const raw = zlib.inflateSync(Buffer.concat(idatChunks));
    const bpp = colorType === 6 ? 4 : 3;
    const scanlineBytes = width * bpp;
    const stride = 1 + scanlineBytes;
    if (raw.length < stride * height) return null;

    const step = Math.max(1, Math.floor(Math.max(width, height) / 320));
    const sw = Math.max(2, Math.ceil(width / step));
    const sh = Math.max(2, Math.ceil(height / step));
    const lumGrid = new Float32Array(sw * sh);
    const candleTagGrid = new Uint8Array(sw * sh); // 1 = bull, 2 = bear

    let prevRow: Uint8Array | null = null;
    let currRow = new Uint8Array(scanlineBytes);
    let nextRow = new Uint8Array(scanlineBytes);

    let lumSum = 0;
    let lumSqSum = 0;
    let sampleCount = 0;
    let candleColoredPixels = 0;
    let bullPixels = 0;
    let bearPixels = 0;
    let binanceGoldPixels = 0;

    for (let y = 0; y < height; y++) {
      const rowOffset = y * stride;
      const filterType = raw[rowOffset];
      const srcStart = rowOffset + 1;

      for (let i = 0; i < scanlineBytes; i++) {
        const xVal = raw[srcStart + i];
        const a = i >= bpp ? currRow[i - bpp] : 0;
        const b = prevRow ? prevRow[i] : 0;
        const c = i >= bpp && prevRow ? prevRow[i - bpp] : 0;
        let recon = xVal;
        if (filterType === 1) recon = (xVal + a) & 0xff;
        else if (filterType === 2) recon = (xVal + b) & 0xff;
        else if (filterType === 3) recon = (xVal + ((a + b) >> 1)) & 0xff;
        else if (filterType === 4) recon = (xVal + paethPredictor(a, b, c)) & 0xff;
        currRow[i] = recon;
      }

      if (y % step === 0) {
        const gy = Math.floor(y / step);
        for (let x = 0; x < width; x += step) {
          const gx = Math.floor(x / step);
          const p = x * bpp;
          const r = currRow[p];
          const g = currRow[p + 1];
          const b = currRow[p + 2];
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const gIdx = gy * sw + gx;
          lumGrid[gIdx] = lum;
          lumSum += lum;
          lumSqSum += lum * lum;
          sampleCount++;
          const isGreen = (g > r + 16 && g > b + 8 && g > 65) || (b > r + 24 && g > r + 14 && g > 80);
          const isRed = r > g + 20 && r > b + 12 && r > 75;
          if (isGreen || isRed) {
            candleColoredPixels++;
            if (isGreen) {
              bullPixels++;
              candleTagGrid[gIdx] = 1;
            } else {
              bearPixels++;
              candleTagGrid[gIdx] = 2;
            }
          }
          if (gy < sh * 0.14 && r > 205 && g > 155 && g < 215 && b < 60) {
            binanceGoldPixels++;
          }
        }
      }

      // Swap row buffers
      const tmp = prevRow || nextRow;
      prevRow = currRow;
      currRow = tmp;
    }

    const topLimitGy = Math.max(2, Math.round(sh * 0.1));
    const plotBottomGy = Math.round(sh * 0.86);
    const volTopGy = Math.round(sh * 0.72);
    const volBottomGy = Math.round(sh * 0.89);
    const leftGutterGx = Math.round(sw * 0.15);
    const rightGutterGx = Math.round(sw * 0.85);
    const plotCols = Math.max(1, rightGutterGx - leftGutterGx);

    const colCandleHits = new Uint16Array(plotCols);
    const colYSum = new Float32Array(plotCols);
    const colCustomHits = new Uint16Array(plotCols);

    let edgeSum = 0;
    let edgeCount = 0;
    let topEdges = 0;
    let topCount = 0;
    let leftEdges = 0;
    let leftCandles = 0;
    let leftCount = 0;
    let rightEdges = 0;
    let rightCandles = 0;
    let rightCount = 0;
    let volCandles = 0;
    let volCount = 0;

    for (let gy = 0; gy < sh - 1; gy++) {
      for (let gx = 0; gx < sw - 1; gx++) {
        const idx = gy * sw + gx;
        const lum = lumGrid[idx];
        const localEdge = Math.abs(lum - lumGrid[idx + 1]) + Math.abs(lum - lumGrid[idx + sw]);
        edgeSum += localEdge;
        edgeCount++;

        const tag = candleTagGrid[idx];
        if (gy < topLimitGy) {
          topEdges += localEdge;
          topCount++;
        }
        if (gy >= volTopGy && gy <= volBottomGy && gx >= leftGutterGx && gx < rightGutterGx) {
          volCount++;
          if (tag > 0) volCandles++;
        }
        if (gy >= topLimitGy && gy < plotBottomGy) {
          if (gx < leftGutterGx) {
            leftEdges += localEdge;
            leftCount++;
            if (tag > 0) leftCandles++;
          } else if (gx >= rightGutterGx) {
            rightEdges += localEdge;
            rightCount++;
            if (tag > 0) rightCandles++;
          } else {
            const c = gx - leftGutterGx;
            if (tag > 0) {
              colCandleHits[c]++;
              colYSum[c] += gy;
            } else if (localEdge > 36) {
              colCustomHits[c]++;
            }
          }
        }
      }
    }

    const meanLum = lumSum / Math.max(1, sampleCount);
    const stdDev = Math.sqrt(Math.max(0, lumSqSum / Math.max(1, sampleCount) - meanLum * meanLum));
    const meanEdge = edgeSum / Math.max(1, edgeCount);
    const candleRatio = candleColoredPixels / Math.max(1, sampleCount);

    const aspectRatio = Number((width / Math.max(1, height)).toFixed(2));
    const isMobileLayout = aspectRatio < 0.85;
    const chartTheme: 'dark' | 'light' | 'unknown' =
      meanLum < 115 ? 'dark' : meanLum > 165 ? 'light' : 'unknown';

    const hasRightPriceAxis =
      rightEdges / Math.max(1, rightCount) >= 3.5 &&
      rightCandles / Math.max(1, rightCount) < 0.018;
    const hasLeftPriceAxis =
      !hasRightPriceAxis &&
      leftEdges / Math.max(1, leftCount) >= 3.5 &&
      leftCandles / Math.max(1, leftCount) < 0.018;
    const hasTopBarStrip = topEdges / Math.max(1, topCount) >= 4.2;
    const volRatio = volCandles / Math.max(1, volCount);
    const hasVolumeBottomStrip = volRatio >= 0.008 && volRatio <= 0.45;

    let activeCols = 0;
    const yCentroids: number[] = [];
    for (let c = 0; c < plotCols; c++) {
      if (colCandleHits[c] >= 2 || colCustomHits[c] >= 4) activeCols++;
      if (colCandleHits[c] >= 2) yCentroids.push(colYSum[c] / colCandleHits[c]);
    }
    const visibleCandleColumnsRatio = Number((activeCols / Math.max(1, plotCols)).toFixed(2));

    let swingTurns = 0;
    if (yCentroids.length >= 10) {
      const s = Math.max(1, Math.floor(yCentroids.length / 22));
      const sampled: number[] = [];
      for (let i = 0; i < yCentroids.length; i += s) sampled.push(yCentroids[i]);
      let prevDir = 0;
      for (let i = 1; i < sampled.length; i++) {
        const diff = sampled[i] - sampled[i - 1];
        if (Math.abs(diff) < 2) continue;
        const dir = diff > 0 ? 1 : -1;
        if (prevDir !== 0 && dir !== prevDir) swingTurns++;
        prevDir = dir;
      }
    }
    const swingClusterDensity: 'high' | 'medium' | 'low' =
      swingTurns >= 6 ? 'high' : swingTurns >= 3 ? 'medium' : 'low';

    let visualCandleBias: 'bullish' | 'bearish' | 'balanced' | 'unknown' = 'unknown';
    if (bullPixels + bearPixels >= 30) {
      if (bullPixels > bearPixels * 1.35) visualCandleBias = 'bullish';
      else if (bearPixels > bullPixels * 1.35) visualCandleBias = 'bearish';
      else visualCandleBias = 'balanced';
    }

    const hasColoredCandles = candleRatio >= 0.0025 && candleRatio <= 0.35;
    const hasClusteredCols = visibleCandleColumnsRatio >= 0.08 && visibleCandleColumnsRatio <= 0.92;
    const hasContrast = stdDev >= 10;
    const hasEdges = meanEdge >= 2.2;
    const isLikelyChart =
      hasContrast &&
      hasEdges &&
      (hasColoredCandles || (stdDev >= 18 && meanEdge >= 6 && hasClusteredCols));

    let rawScore = 0.22;
    if (hasContrast) rawScore += 0.20;
    if (hasEdges) rawScore += 0.18;
    if (hasColoredCandles) rawScore += 0.22;
    if (hasClusteredCols) rawScore += 0.10;
    if (hasRightPriceAxis || hasLeftPriceAxis) rawScore += 0.04;
    const candleScore = Number(Math.min(0.96, Math.max(0.1, rawScore)).toFixed(2));

    let layoutConfidence = 35;
    if (hasRightPriceAxis || hasLeftPriceAxis) layoutConfidence += 22;
    if (hasTopBarStrip) layoutConfidence += 15;
    if (hasVolumeBottomStrip) layoutConfidence += 12;
    if (hasClusteredCols) layoutConfidence += 14;
    layoutConfidence = Math.min(96, layoutConfidence);

    let inferredPlatform: DetectedSourcePlatform | null = null;
    if (candleScore >= 0.55) {
      if (chartTheme === 'dark' && binanceGoldPixels >= 8 && hasRightPriceAxis) {
        inferredPlatform = 'Binance';
      } else if (hasRightPriceAxis && hasTopBarStrip && !isMobileLayout) {
        inferredPlatform = 'TradingView';
      }
    }

    const validationIssueAr = !isLikelyChart
      ? 'الصورة المرفوعة لا تحتوي على ملامح شارت شموع يابانية واضحة أو تباين سعري كافٍ (صورة مصمتة أو منخفضة التفاصيل). (Uploaded image lacks clear candlestick structure or sufficient price-chart contrast.)'
      : null;

    return {
      width,
      height,
      aspectRatio,
      isMobileLayout,
      chartTheme,
      hasRightPriceAxis,
      hasLeftPriceAxis,
      hasTopBarStrip,
      hasVolumeBottomStrip,
      visualCandleBias,
      swingClusterDensity,
      visibleCandleColumnsRatio,
      layoutConfidence,
      inferredPlatform,
      isLikelyChart,
      candleScore,
      stdDev: Number(stdDev.toFixed(2)),
      meanEdge: Number(meanEdge.toFixed(2)),
      candleRatio: Number(candleRatio.toFixed(4)),
      validationIssueAr,
    };
  } catch {
    return null;
  }
}

export interface LocalVisionClientMeta {
  fileName?: string;
  width?: number;
  height?: number;
  imageFormat?: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  aspectRatio?: number;
  isMobileLayout?: boolean;
  isLikelyChart?: boolean;
  candleScore?: number;
  chartTheme?: 'dark' | 'light' | 'unknown';
  hasRightPriceAxis?: boolean;
  hasLeftPriceAxis?: boolean;
  hasTopBarStrip?: boolean;
  hasVolumeBottomStrip?: boolean;
  visualCandleBias?: 'bullish' | 'bearish' | 'balanced' | 'unknown';
  swingClusterDensity?: 'high' | 'medium' | 'low';
  visibleCandleColumnsRatio?: number;
  layoutConfidence?: number;
  needsConfirmation?: boolean;
  extractedTexts?: string[];
  detectedSymbol?: string | null;
  detectedTimeframe?: string | null;
  detectedPlatform?: DetectedSourcePlatform | string | null;
  validationIssueAr?: string | null;
}

export interface VisionCallResult {
  success: boolean;
  data?: VisionEngineOutput;
  needsConfirmation?: boolean;
  rawText?: string;
  error?: string;
  errorType?: string;
  httpStatus?: number;
  inputTokens?: number;
  outputTokens?: number;
}

interface SymbolDictionaryEntry {
  canonical: string;
  assetNameAr: string;
  category: AssetCategory;
  patterns: RegExp[];
}

const SYMBOL_DICTIONARY: SymbolDictionaryEntry[] = [
  {
    canonical: 'XAU/USD',
    assetNameAr: 'الذهب الفوري مقابل الدولار الأمريكي',
    category: 'gold_metal',
    patterns: [/\bXAU[\/_-]?USD\b/i, /\bXAUUSD\b/i, /\bGOLD\b/i, /\bGC=F\b/i],
  },
  {
    canonical: 'XAG/USD',
    assetNameAr: 'الفضة الفورية مقابل الدولار الأمريكي',
    category: 'gold_metal',
    patterns: [/\bXAG[\/_-]?USD\b/i, /\bXAGUSD\b/i, /\bSILVER\b/i, /\bSI=F\b/i],
  },
  {
    canonical: 'PAXG/USD',
    assetNameAr: 'ذهب باكسوس الرقمي',
    category: 'crypto',
    patterns: [/\bPAXG[\/_-]?USD[T]?\b/i, /\bPAXG\b/i],
  },
  {
    canonical: 'BTC/USD',
    assetNameAr: 'البيتكوين مقابل الدولار الأمريكي',
    category: 'crypto',
    patterns: [/\bBTC[\/_-]?USD[T]?\b/i, /\bXBTUSD\b/i, /\bBITCOIN\b/i, /\bBTC\b/i],
  },
  {
    canonical: 'ETH/USD',
    assetNameAr: 'الإيثيريوم مقابل الدولار الأمريكي',
    category: 'crypto',
    patterns: [/\bETH[\/_-]?USD[T]?\b/i, /\bETHEREUM\b/i, /\bETH\b/i],
  },
  {
    canonical: 'SOL/USD',
    assetNameAr: 'سولانا مقابل الدولار الأمريكي',
    category: 'crypto',
    patterns: [/\bSOL[\/_-]?USD[T]?\b/i, /\bSOLANA\b/i, /\bSOL\b/i],
  },
  {
    canonical: 'BNB/USD',
    assetNameAr: 'عملة بينانس مقابل الدولار',
    category: 'crypto',
    patterns: [/\bBNB[\/_-]?USD[T]?\b/i, /\bBNB\b/i],
  },
  {
    canonical: 'XRP/USD',
    assetNameAr: 'ريبل مقابل الدولار',
    category: 'crypto',
    patterns: [/\bXRP[\/_-]?USD[T]?\b/i, /\bXRP\b/i],
  },
  {
    canonical: 'ADA/USD',
    assetNameAr: 'كاردانو مقابل الدولار',
    category: 'crypto',
    patterns: [/\bADA[\/_-]?USD[T]?\b/i, /\bADA\b/i],
  },
  {
    canonical: 'DOGE/USD',
    assetNameAr: 'دوجكوين مقابل الدولار',
    category: 'crypto',
    patterns: [/\bDOGE[\/_-]?USD[T]?\b/i, /\bDOGE\b/i],
  },
  {
    canonical: 'EUR/USD',
    assetNameAr: 'اليورو مقابل الدولار الأمريكي',
    category: 'forex',
    patterns: [/\bEUR[\/_-]?USD\b/i],
  },
  {
    canonical: 'GBP/USD',
    assetNameAr: 'الجنيه الإسترليني مقابل الدولار الأمريكي',
    category: 'forex',
    patterns: [/\bGBP[\/_-]?USD\b/i],
  },
  {
    canonical: 'USD/JPY',
    assetNameAr: 'الدولار الأمريكي مقابل الين الياباني',
    category: 'forex',
    patterns: [/\bUSD[\/_-]?JPY\b/i],
  },
  {
    canonical: 'USD/CHF',
    assetNameAr: 'الدولار الأمريكي مقابل الفرنك السويسري',
    category: 'forex',
    patterns: [/\bUSD[\/_-]?CHF\b/i],
  },
  {
    canonical: 'AUD/USD',
    assetNameAr: 'الدولار الأسترالي مقابل الدولار الأمريكي',
    category: 'forex',
    patterns: [/\bAUD[\/_-]?USD\b/i],
  },
  {
    canonical: 'USD/CAD',
    assetNameAr: 'الدولار الأمريكي مقابل الدولار الكندي',
    category: 'forex',
    patterns: [/\bUSD[\/_-]?CAD\b/i],
  },
  {
    canonical: 'NZD/USD',
    assetNameAr: 'الدولار النيوزيلندي مقابل الدولار الأمريكي',
    category: 'forex',
    patterns: [/\bNZD[\/_-]?USD\b/i],
  },
  {
    canonical: 'GBP/JPY',
    assetNameAr: 'الجنيه الإسترليني مقابل الين الياباني',
    category: 'forex',
    patterns: [/\bGBP[\/_-]?JPY\b/i],
  },
  {
    canonical: 'EUR/JPY',
    assetNameAr: 'اليورو مقابل الين الياباني',
    category: 'forex',
    patterns: [/\bEUR[\/_-]?JPY\b/i],
  },
  {
    canonical: 'USD/EGP',
    assetNameAr: 'الدولار الأمريكي مقابل الجنيه المصري',
    category: 'forex',
    patterns: [/\bUSD[\/_-]?EGP\b/i],
  },
  {
    canonical: 'US30',
    assetNameAr: 'مؤشر داو جونز الصناعي US30',
    category: 'indices',
    patterns: [/\bUS30\b/i, /\bDJ30\b/i, /\bDOW\b/i, /\bDJI\b/i],
  },
  {
    canonical: 'NAS100',
    assetNameAr: 'مؤشر ناسداك 100 التكنولوجي',
    category: 'indices',
    patterns: [/\bNAS100\b/i, /\bUS100\b/i, /\bNDX\b/i, /\bQQQ\b/i],
  },
  {
    canonical: 'SPX500',
    assetNameAr: 'مؤشر إس آند بي 500',
    category: 'indices',
    patterns: [/\bSPX500\b/i, /\bUS500\b/i, /\bSPX\b/i, /\bS&P500\b/i],
  },
  {
    canonical: 'WTI/USD',
    assetNameAr: 'النفط الخام الأمريكي غرب تكساس WTI',
    category: 'gold_metal',
    patterns: [/\bUSOIL\b/i, /\bWTI\b/i, /\bCRUDE\b/i, /\bXTI[\/_-]?USD\b/i],
  },
  {
    canonical: 'BRENT',
    assetNameAr: 'خام برنت القياسي',
    category: 'gold_metal',
    patterns: [/\bUKOIL\b/i, /\bBRENT\b/i],
  },
  {
    canonical: 'AAPL',
    assetNameAr: 'سهم شركة أبل (AAPL)',
    category: 'stocks',
    patterns: [/\bAAPL\b/i, /\bAPPLE\b/i],
  },
  {
    canonical: 'NVDA',
    assetNameAr: 'سهم شركة إنفيديا (NVDA)',
    category: 'stocks',
    patterns: [/\bNVDA\b/i, /\bNVIDIA\b/i],
  },
  {
    canonical: 'TSLA',
    assetNameAr: 'سهم شركة تسلا (TSLA)',
    category: 'stocks',
    patterns: [/\bTSLA\b/i, /\bTESLA\b/i],
  },
  {
    canonical: 'MSFT',
    assetNameAr: 'سهم شركة مايكروسوفت (MSFT)',
    category: 'stocks',
    patterns: [/\bMSFT\b/i],
  },
  {
    canonical: 'AMD',
    assetNameAr: 'سهم شركة إيه إم دي (AMD)',
    category: 'stocks',
    patterns: [/\bAMD\b/i],
  },
];

export function resolveSymbolMetadata(rawText?: string | null): {
  symbol: string | null;
  assetName: string | null;
  assetCategory: AssetCategory;
} {
  const raw = String(rawText || '').trim();
  // Strip optional TradingView exchange prefix like "OANDA:XAUUSD" or "BINANCE:BTCUSDT"
  const input = raw.includes(':') ? raw.split(':').pop()!.trim() : raw;
  const upper = input.toUpperCase();
  if (!input || upper === 'AUTO' || upper === 'UNKNOWN' || upper === 'NONE') {
    return { symbol: null, assetName: null, assetCategory: 'gold_metal' };
  }
  for (const entry of SYMBOL_DICTIONARY) {
    if (entry.patterns.some((re) => re.test(input))) {
      return {
        symbol: entry.canonical,
        assetName: entry.assetNameAr,
        assetCategory: entry.category,
      };
    }
  }
  const compact = upper.replace(/[^A-Z0-9/_-]/g, '');
  const cryptoUsdt = compact.match(/^([A-Z]{2,6})\/?(?:USDT|USDC|BUSD)$/);
  if (cryptoUsdt) {
    const pair = `${cryptoUsdt[1]}/USD`;
    return { symbol: pair, assetName: pair, assetCategory: 'crypto' };
  }
  const fxMatch = compact.match(/^([A-Z]{3})\/?([A-Z]{3})$/);
  if (fxMatch) {
    const pair = `${fxMatch[1]}/${fxMatch[2]}`;
    return { symbol: pair, assetName: pair, assetCategory: 'forex' };
  }
  return {
    symbol: compact || upper,
    assetName: compact || upper,
    assetCategory: 'stocks',
  };
}

export function extractSymbolFromTexts(texts: string[]): {
  symbol: string | null;
  assetName: string | null;
  assetCategory: AssetCategory;
  confidence: number;
} {
  const joined = texts.filter(Boolean).join(' ').replace(/[_-]+/g, ' ');
  if (!joined.trim()) {
    return { symbol: null, assetName: null, assetCategory: 'gold_metal', confidence: 0 };
  }
  for (const entry of SYMBOL_DICTIONARY) {
    if (entry.patterns.some((re) => re.test(joined))) {
      return {
        symbol: entry.canonical,
        assetName: entry.assetNameAr,
        assetCategory: entry.category,
        confidence: 90,
      };
    }
  }
  const fx6 = joined.toUpperCase().match(/\b([A-Z]{3})\/([A-Z]{3})\b/);
  if (fx6 && !['PNG', 'JPG', 'IMG', 'PDF', 'TXT', 'CSV'].includes(fx6[1]) && !['PNG', 'JPG', 'IMG', 'PDF', 'TXT', 'CSV'].includes(fx6[2])) {
    return {
      symbol: `${fx6[1]}/${fx6[2]}`,
      assetName: `${fx6[1]}/${fx6[2]}`,
      assetCategory: 'forex',
      confidence: 82,
    };
  }
  return { symbol: null, assetName: null, assetCategory: 'gold_metal', confidence: 0 };
}

export function normalizeCanonicalTimeframe(rawTf?: string | null): string | null {
  const trimmed = String(rawTf || '').trim();
  if (!trimmed || trimmed.toUpperCase() === 'AUTO') return null;
  if (trimmed === '1m' || trimmed === '1') return 'M1';
  if (trimmed === '3m' || trimmed === '3') return 'M5';
  if (trimmed === '1M') return 'Monthly';
  const clean = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return null;
  if (clean === 'M1' || clean === '1MIN' || clean === '1MINUTE') return 'M1';
  if (clean === 'M5' || clean === '5M' || clean === '5MIN' || clean === '5') return 'M5';
  if (clean === 'M15' || clean === '15M' || clean === '15MIN' || clean === '15') return 'M15';
  if (clean === 'M30' || clean === '30M' || clean === '30MIN' || clean === '30') return 'M30';
  if (clean === 'H1' || clean === '1H' || clean === '60' || clean === '1HR' || clean === '60M' || clean === '45' || clean === '45M') return 'H1';
  if (clean === 'H4' || clean === '4H' || clean === '240' || clean === '4HR' || clean === '2H' || clean === '120') return 'H4';
  if (clean === 'DAILY' || clean === 'D1' || clean === '1D' || clean === 'DAY' || clean === 'D') return 'Daily';
  if (clean === 'WEEKLY' || clean === 'W1' || clean === '1W' || clean === 'WK' || clean === 'W') return 'Weekly';
  if (clean === 'MONTHLY' || clean === 'MN' || clean === 'MN1' || clean === '1MO' || clean === '1MTH' || clean === '1M') return 'Monthly';
  return null;
}

export function extractTimeframeFromTexts(texts: string[]): { timeframe: string | null; confidence: number } {
  const joined = texts.filter(Boolean).join(' ').replace(/[_-]+/g, ' ');
  if (!joined.trim()) return { timeframe: null, confidence: 0 };
  const rules: Array<{ re: RegExp; tf: string }> = [
    { re: /\b(?:MN1?|1MO|1MTH|MONTHLY)\b/i, tf: 'Monthly' },
    { re: /\b(?:1W|W1|WEEKLY)\b/i, tf: 'Weekly' },
    { re: /\b(?:1D|D1|DAILY)\b/i, tf: 'Daily' },
    { re: /\b(?:4H|H4|240M?)\b/i, tf: 'H4' },
    { re: /\b(?:1H|H1|60M)\b/i, tf: 'H1' },
    { re: /\b(?:30M|M30|30MIN)\b/i, tf: 'M30' },
    { re: /\b(?:15M|M15|15MIN)\b/i, tf: 'M15' },
    { re: /\b(?:5M|M5|5MIN)\b/i, tf: 'M5' },
    { re: /\b1m\b/, tf: 'M1' }, // Match lowercase 1m as 1-minute before uppercase 1M Monthly
    { re: /\b(?:M1|1MIN|1MINUTE)\b/i, tf: 'M1' },
    { re: /\b1M\b/, tf: 'Monthly' },
  ];
  for (const r of rules) {
    if (r.re.test(joined)) return { timeframe: r.tf, confidence: 88 };
  }
  return { timeframe: null, confidence: 0 };
}

function detectPlatform(texts: string[], hinted?: string | null): DetectedSourcePlatform {
  const joined = [hinted || '', ...texts].join(' ').toLowerCase();
  if (joined.includes('tradingview') || joined.includes('tv_')) return 'TradingView';
  if (joined.includes('mt5') || joined.includes('metatrader 5')) return 'MT5';
  if (joined.includes('mt4') || joined.includes('metatrader 4')) return 'MT4';
  if (joined.includes('binance')) return 'Binance';
  if (joined.includes('bybit')) return 'Bybit';
  if (joined.includes('okx')) return 'OKX';
  if (joined.includes('exness')) return 'Exness';
  if (joined.includes('ctrader')) return 'cTrader';
  return 'Unknown';
}

function mapCategoryFromUserHint(marketType?: string, fallback: AssetCategory = 'gold_metal'): AssetCategory {
  if (!marketType) return fallback;
  const m = marketType.toLowerCase();
  if (m === 'gold_metal' || m.includes('gold') || m.includes('metal')) return 'gold_metal';
  if (m === 'crypto') return 'crypto';
  if (m === 'forex') return 'forex';
  if (m === 'stocks') return 'stocks';
  if (m === 'indices') return 'indices';
  return fallback;
}

export async function runVisionEngine(
  _mimeType: string | null,
  _base64Data: string | null,
  options?: {
    analysisMode?: 'image_and_market' | 'live_market';
    userHints?: { marketType?: string; symbol?: string; timeframe?: string };
    localVisionMeta?: LocalVisionClientMeta;
    imageInspection?: { format: string; width: number | null; height: number | null; sizeBytes: number };
  }
): Promise<VisionCallResult> {
  const mode = options?.analysisMode || 'image_and_market';
  const hints = options?.userHints || {};
  const meta = options?.localVisionMeta || {};

  // Live Market Quant Mode — bypass image ambiguity cleanly
  if (mode === 'live_market') {
    const resolved = resolveSymbolMetadata(hints.symbol);
    const tf = normalizeCanonicalTimeframe(hints.timeframe || 'H1') || 'H1';
    const category = mapCategoryFromUserHint(hints.marketType, resolved.assetCategory);
    const clarity: 'high' = 'high';

    const out: VisionEngineOutput = {
      isValidTradingChart: Boolean(resolved.symbol),
      validationIssueAr: resolved.symbol ? null : 'يرجى تحديد رمز الأداة المالية المطلوب تحليلها في وضع البيانات الحية.',
      candleClarity: clarity,
      assetName: resolved.assetName || resolved.symbol,
      assetCategory: category,
      symbol: resolved.symbol,
      symbolConfidence: resolved.symbol ? 98 : 0,
      timeframe: tf,
      timeframeConfidence: 96,
      chartType: 'Candlestick',
      current_price: null,
      visible_high: null,
      visible_low: null,
      trend: null,
      market_structure: null,
      higher_highs_higher_lows: false,
      lower_highs_lower_lows: false,
      swing_highs: [],
      swing_lows: [],
      support_levels: [],
      resistance_levels: [],
      supply_zones: [],
      demand_zones: [],
      bullish_order_blocks: [],
      bearish_order_blocks: [],
      breaker_blocks: [],
      mitigation_blocks: [],
      bullish_fvg: [],
      bearish_fvg: [],
      ifvg_zones: [],
      liquidity_zones: [],
      bsl_levels: [],
      ssl_levels: [],
      inducement_levels: [],
      displacement_notes: null,
      liquidity_sweep_notes: null,
      stop_hunt_notes: null,
      breakout_fakeout_notes: null,
      consolidation_range: null,
      break_of_structure: [],
      change_of_character: [],
      equal_highs: [],
      equal_lows: [],
      premium_discount_zone: null,
      volume_analysis: null,
      momentum: null,
      volatility: null,
      candle_patterns: [],
      session: null,
      atr: null,
      rsi: null,
      macd: null,
      ema20: null,
      ema50: null,
      ema200: null,
      bollinger_bands: null,
      vwap: null,
      fibonacci_levels: null,
      priceScale: [],
      labels: resolved.symbol ? [resolved.symbol, tf, 'GoldPulse Live Native Quant Feed'] : [],
      zones: [],
      ocrConfidence: 98,
      platformDetected: 'Unknown',
      rawTextExtracted: `LIVE_MARKET_MODE:${resolved.symbol || 'NONE'}:${tf}`,
    };
    return {
      success: true,
      data: out,
      rawText: 'GoldPulse Live Native Quant Engine — Live Market Mode',
      httpStatus: 200,
      inputTokens: 0,
      outputTokens: 0,
    };
  }

  // Image + Market Mode — Real Multi-Stage Local OCR (Tesseract LSTM + Sharp Region Preprocessing) + Pixel CV
  const binaryCheck = _base64Data ? inspectImageBinaryServerSide(_base64Data, _mimeType) : null;
  if (binaryCheck && !binaryCheck.valid) {
    const invalidBinaryOut: VisionEngineOutput = {
      isValidTradingChart: false,
      validationIssueAr:
        binaryCheck.errorAr ||
        'صيغة الصورة غير مدعومة أو الملف تالف. (Unsupported or corrupted image format.)',
      candleClarity: 'unreadable',
      assetName: null,
      assetCategory: 'gold_metal',
      symbol: null,
      symbolConfidence: 0,
      timeframe: null,
      timeframeConfidence: 0,
      chartType: 'Unknown',
      current_price: null,
      visible_high: null,
      visible_low: null,
      trend: null,
      market_structure: null,
      higher_highs_higher_lows: false,
      lower_highs_lower_lows: false,
      swing_highs: [],
      swing_lows: [],
      support_levels: [],
      resistance_levels: [],
      supply_zones: [],
      demand_zones: [],
      bullish_order_blocks: [],
      bearish_order_blocks: [],
      breaker_blocks: [],
      mitigation_blocks: [],
      bullish_fvg: [],
      bearish_fvg: [],
      ifvg_zones: [],
      liquidity_zones: [],
      bsl_levels: [],
      ssl_levels: [],
      inducement_levels: [],
      displacement_notes: null,
      liquidity_sweep_notes: null,
      stop_hunt_notes: null,
      breakout_fakeout_notes: null,
      consolidation_range: null,
      break_of_structure: [],
      change_of_character: [],
      equal_highs: [],
      equal_lows: [],
      premium_discount_zone: null,
      volume_analysis: null,
      momentum: null,
      volatility: null,
      candle_patterns: [],
      session: null,
      atr: null,
      rsi: null,
      macd: null,
      ema20: null,
      ema50: null,
      ema200: null,
      bollinger_bands: null,
      vwap: null,
      fibonacci_levels: null,
      priceScale: [],
      labels: [],
      zones: [],
      ocrConfidence: 0,
      platformDetected: 'Unknown',
      rawTextExtracted: `BINARY_REJECTED:${binaryCheck.format}:${binaryCheck.width ?? 0}x${binaryCheck.height ?? 0}`,
    };
    return {
      success: true,
      data: invalidBinaryOut,
      needsConfirmation: false,
      rawText: 'Server binary magic-byte inspection rejected unsupported/corrupt/tiny image',
      httpStatus: 200,
      inputTokens: 0,
      outputTokens: 0,
    };
  }

  // Run full local multi-stage region OCR + sharp geometry scanner when image bytes are present
  const localOcrStage = _base64Data
    ? await runLocalMultiStageChartRecognition({
        base64Data: _base64Data,
        fileName: meta.fileName,
        clientHints: {
          extractedTexts: meta.extractedTexts,
          detectedSymbol: meta.detectedSymbol,
          detectedTimeframe: meta.detectedTimeframe,
          detectedPlatform: meta.detectedPlatform ? String(meta.detectedPlatform) : null,
        },
      })
    : null;

  const serverCv =
    !localOcrStage && _base64Data && (!binaryCheck || binaryCheck.format === 'PNG')
      ? inspectPngPixelsServerSide(_base64Data)
      : null;

  const effectiveIsLikelyChart = localOcrStage
    ? localOcrStage.validChart
    : meta.isLikelyChart === false || serverCv?.isLikelyChart === false
    ? false
    : typeof meta.isLikelyChart === 'boolean'
    ? meta.isLikelyChart
    : serverCv
    ? serverCv.isLikelyChart
    : true;

  if (!effectiveIsLikelyChart) {
    const issue =
      localOcrStage?.validationIssueAr ||
      meta.validationIssueAr ||
      serverCv?.validationIssueAr ||
      'الصورة المرفوعة لا تبدو كشارت شموع أو أسواق مالية واضحة (نسبة تباين الشموع والخطوط منخفضة أو صورة غير مالية). يرجى رفع لقطة شارت واضحة أو استخدام التحليل المباشر من بيانات السوق. (Uploaded image does not resemble a clear financial candlestick chart.)';
    const invalidOut: VisionEngineOutput = {
      isValidTradingChart: false,
      validationIssueAr: issue,
      candleClarity: 'unreadable',
      assetName: null,
      assetCategory: 'gold_metal',
      symbol: null,
      symbolConfidence: 0,
      timeframe: null,
      timeframeConfidence: 0,
      chartType: 'Unknown',
      current_price: null,
      visible_high: null,
      visible_low: null,
      trend: null,
      market_structure: null,
      higher_highs_higher_lows: false,
      lower_highs_lower_lows: false,
      swing_highs: [],
      swing_lows: [],
      support_levels: [],
      resistance_levels: [],
      supply_zones: [],
      demand_zones: [],
      bullish_order_blocks: [],
      bearish_order_blocks: [],
      breaker_blocks: [],
      mitigation_blocks: [],
      bullish_fvg: [],
      bearish_fvg: [],
      ifvg_zones: [],
      liquidity_zones: [],
      bsl_levels: [],
      ssl_levels: [],
      inducement_levels: [],
      displacement_notes: null,
      liquidity_sweep_notes: null,
      stop_hunt_notes: null,
      breakout_fakeout_notes: null,
      consolidation_range: null,
      break_of_structure: [],
      change_of_character: [],
      equal_highs: [],
      equal_lows: [],
      premium_discount_zone: null,
      volume_analysis: null,
      momentum: null,
      volatility: null,
      candle_patterns: [],
      session: null,
      atr: null,
      rsi: null,
      macd: null,
      ema20: null,
      ema50: null,
      ema200: null,
      bollinger_bands: null,
      vwap: null,
      fibonacci_levels: null,
      priceScale: [],
      labels: meta.extractedTexts || [],
      zones: [],
      ocrConfidence: 0,
      platformDetected: 'Unknown',
    };
    return {
      success: true,
      data: invalidOut,
      needsConfirmation: false,
      rawText: 'Local Chart CV rejected non-chart image cleanly',
      httpStatus: 200,
      inputTokens: 0,
      outputTokens: 0,
    };
  }

  const intel = localOcrStage?.intelligence || null;
  const ocrExtractedStrings = intel ? Object.values(intel.regionTexts).filter(Boolean) : [];
  const candidateTexts = [
    ...ocrExtractedStrings,
    ...(Array.isArray(meta.extractedTexts) ? meta.extractedTexts : []),
    meta.detectedSymbol || '',
    meta.fileName || '',
  ].filter(Boolean);

  const ocrSymbol = extractSymbolFromTexts(candidateTexts);
  const hintSymbol =
    hints.symbol && hints.symbol.toUpperCase() !== 'AUTO'
      ? resolveSymbolMetadata(hints.symbol)
      : null;

  let finalSymbol: string | null = null;
  let finalAssetName: string | null = null;
  let finalCategory: AssetCategory = 'gold_metal';
  let symbolConfidence = 0;
  let symbolStatus: RecognitionFieldState = 'not_visible';

  if (hintSymbol && hintSymbol.symbol) {
    finalSymbol = hintSymbol.symbol;
    finalAssetName = hintSymbol.assetName;
    finalCategory = mapCategoryFromUserHint(hints.marketType, hintSymbol.assetCategory);
    symbolConfidence = 100;
    symbolStatus = 'user_confirmed';
  } else if (intel?.instrument.value) {
    finalSymbol = intel.instrument.value;
    finalAssetName = intel.instrument.assetName || intel.instrument.value;
    finalCategory = mapCategoryFromUserHint(hints.marketType, intel.assetCategory.value);
    symbolConfidence = intel.instrument.confidence;
    symbolStatus = intel.instrument.status;
  } else if (ocrSymbol.symbol) {
    finalSymbol = ocrSymbol.symbol;
    finalAssetName = ocrSymbol.assetName;
    finalCategory = mapCategoryFromUserHint(hints.marketType, ocrSymbol.assetCategory);
    symbolConfidence = ocrSymbol.confidence;
    symbolStatus = ocrSymbol.confidence >= 70 ? 'detected' : 'low_confidence';
  }

  const ocrTf = extractTimeframeFromTexts([
    meta.detectedTimeframe || '',
    ...candidateTexts,
  ]);
  const hintTf =
    hints.timeframe && hints.timeframe.toUpperCase() !== 'AUTO'
      ? normalizeCanonicalTimeframe(hints.timeframe)
      : null;

  let finalTf: string | null = null;
  let timeframeConfidence = 0;
  let timeframeStatus: RecognitionFieldState = 'not_visible';

  if (hintTf) {
    finalTf = hintTf;
    timeframeConfidence = 100;
    timeframeStatus = 'user_confirmed';
  } else if (intel?.timeframe.value) {
    finalTf = intel.timeframe.value;
    timeframeConfidence = intel.timeframe.confidence;
    timeframeStatus = intel.timeframe.status;
  } else if (ocrTf.timeframe) {
    finalTf = ocrTf.timeframe;
    timeframeConfidence = ocrTf.confidence;
    timeframeStatus = ocrTf.confidence >= 70 ? 'detected' : 'low_confidence';
  }

  const fieldsRequiringConfirmation: Array<'symbol' | 'timeframe'> = [];
  if (!finalSymbol || symbolConfidence < 65) {
    fieldsRequiringConfirmation.push('symbol');
    if (symbolStatus !== 'user_confirmed') {
      symbolStatus = finalSymbol ? 'low_confidence' : 'not_visible';
    }
  }
  if (!finalTf || timeframeConfidence < 65) {
    fieldsRequiringConfirmation.push('timeframe');
    if (timeframeStatus !== 'user_confirmed') {
      timeframeStatus = finalTf ? 'low_confidence' : 'not_visible';
    }
  }

  const needsConfirmation = fieldsRequiringConfirmation.length > 0;

  const candleScore = intel
    ? intel.candlestickStructure.confidence / 100
    : typeof meta.candleScore === 'number'
    ? meta.candleScore
    : serverCv
    ? serverCv.candleScore
    : 0.7;
  const candleClarity: 'high' | 'medium' | 'low' =
    candleScore >= 0.72 ? 'high' : candleScore >= 0.45 ? 'medium' : 'low';

  const platform: DetectedSourcePlatform =
    intel && intel.platform !== 'Unknown'
      ? intel.platform
      : detectPlatform(
          candidateTexts,
          (meta.detectedPlatform && meta.detectedPlatform !== 'Unknown'
            ? String(meta.detectedPlatform)
            : serverCv?.inferredPlatform) || null
        );

  const visualTheme = localOcrStage?.scan?.chartTheme || meta.chartTheme || serverCv?.chartTheme || 'unknown';
  const visualDirection = intel?.chartDirection.value ?? null;
  const visualBias =
    visualDirection || meta.visualCandleBias || serverCv?.visualCandleBias || 'unknown';
  const swingDensity = meta.swingClusterDensity || serverCv?.swingClusterDensity || 'medium';
  const isMobile =
    localOcrStage?.scan?.isMobileAspect ??
    (typeof meta.isMobileLayout === 'boolean'
      ? meta.isMobileLayout
      : serverCv?.isMobileLayout ?? false);
  const hasVolStrip =
    localOcrStage?.scan?.hasSubPaneDivider ??
    (typeof meta.hasVolumeBottomStrip === 'boolean'
      ? meta.hasVolumeBottomStrip
      : serverCv?.hasVolumeBottomStrip ?? false);
  const hasPriceAxis = Boolean(
    localOcrStage?.scan?.hasRightPriceAxis ||
      localOcrStage?.scan?.hasLeftPriceAxis ||
      meta.hasRightPriceAxis ||
      meta.hasLeftPriceAxis ||
      serverCv?.hasRightPriceAxis ||
      serverCv?.hasLeftPriceAxis
  );

  const extractedScale = intel?.priceScale.value || [];
  const extractedPrice = intel?.currentVisiblePrice.value ?? null;
  const extractedSupports = intel?.supportResistanceCandidates.value.supports || [];
  const extractedResistances = intel?.supportResistanceCandidates.value.resistances || [];
  const extractedIndicators = intel?.visibleIndicators.value || [];
  const extractedTimestamps = intel?.visibleTimestamps.value || [];

  const diagnosticLabels = [
    finalSymbol ? `symbol:${finalSymbol}` : null,
    finalTf ? `tf:${finalTf}` : null,
    intel?.platformProfile ? `profile:${intel.platformProfile}` : null,
    intel?.brokerName ? `broker:${intel.brokerName}` : null,
    extractedPrice !== null ? `price:${extractedPrice}` : null,
    ...extractedIndicators.map((i) => `ind:${i.name}`),
    `theme:${visualTheme}`,
    `layout:${isMobile ? 'mobile' : 'desktop'}`,
    `bias:${visualBias}`,
    hasPriceAxis ? 'priceAxis:detected' : 'priceAxis:unclear',
    hasVolStrip ? 'subPane:detected' : 'subPane:none',
  ].filter((x): x is string => Boolean(x));

  const confSamples = [
    symbolConfidence > 0 ? symbolConfidence : null,
    timeframeConfidence > 0 ? timeframeConfidence : null,
    intel?.priceScale.confidence ? intel.priceScale.confidence : null,
    intel?.candlestickStructure.confidence ? intel.candlestickStructure.confidence : null,
  ].filter((n): n is number => typeof n === 'number' && n > 0);

  const computedOcrConf = confSamples.length
    ? Math.round(confSamples.reduce((s, v) => s + v, 0) / confSamples.length)
    : Math.round((symbolConfidence + timeframeConfidence) / 2);

  const rawOcrJoined = ocrExtractedStrings.join(' | ').replace(/\s+/g, ' ').trim();

  const output: VisionEngineOutput = {
    isValidTradingChart: true,
    validationIssueAr: null,
    candleClarity,
    assetName: finalAssetName,
    assetCategory: finalCategory,
    symbol: finalSymbol,
    symbolConfidence,
    symbolStatus,
    timeframe: finalTf,
    timeframeConfidence,
    timeframeStatus,
    chartType: 'Candlestick',
    current_price: extractedPrice,
    currentPriceConfidence: intel?.currentVisiblePrice.confidence ?? 0,
    visible_high: intel?.candlestickStructure.visibleHighPrice ?? null,
    visible_low: intel?.candlestickStructure.visibleLowPrice ?? null,
    trend: visualDirection,
    directionConfidence: intel?.chartDirection.confidence ?? 0,
    market_structure: null,
    higher_highs_higher_lows: visualDirection === 'bullish',
    lower_highs_lower_lows: visualDirection === 'bearish',
    swing_highs: extractedResistances,
    swing_lows: extractedSupports,
    support_levels: extractedSupports,
    resistance_levels: extractedResistances,
    supportResistanceConfidence: intel?.supportResistanceCandidates.confidence ?? 0,
    supply_zones: [],
    demand_zones: [],
    bullish_order_blocks: [],
    bearish_order_blocks: [],
    breaker_blocks: [],
    mitigation_blocks: [],
    bullish_fvg: [],
    bearish_fvg: [],
    ifvg_zones: [],
    liquidity_zones: [],
    bsl_levels: [],
    ssl_levels: [],
    inducement_levels: [],
    displacement_notes: null,
    liquidity_sweep_notes: null,
    stop_hunt_notes: null,
    breakout_fakeout_notes: null,
    consolidation_range: null,
    break_of_structure: [],
    change_of_character: [],
    equal_highs: [],
    equal_lows: [],
    premium_discount_zone: null,
    volume_analysis: null,
    momentum: null,
    volatility: null,
    candle_patterns: [],
    session: null,
    atr: null,
    rsi: null,
    macd: null,
    ema20: null,
    ema50: null,
    ema200: null,
    bollinger_bands: null,
    vwap: null,
    fibonacci_levels: null,
    priceScale: extractedScale,
    priceScaleConfidence: intel?.priceScale.confidence ?? 0,
    visibleIndicators: extractedIndicators,
    indicatorsConfidence: intel?.visibleIndicators.confidence ?? 0,
    visibleTimestamps: extractedTimestamps,
    timestampsConfidence: intel?.visibleTimestamps.confidence ?? 0,
    platformProfile: intel?.platformProfile || (isMobile ? 'TradingView Mobile' : 'Unknown'),
    platformConfidence: intel?.platformConfidence ?? (platform !== 'Unknown' ? 78 : 35),
    brokerName: intel?.brokerName ?? null,
    fieldsRequiringConfirmation,
    extractedIntelligence: intel || undefined,
    labels: Array.from(new Set(diagnosticLabels)).slice(0, 18),
    zones: [],
    ocrConfidence: computedOcrConf,
    platformDetected: platform,
    rawTextExtracted: [
      rawOcrJoined.slice(0, 420),
      `CV[fmt=${binaryCheck?.format || meta.imageFormat || 'IMG'},profile=${intel?.platformProfile || 'auto'},theme=${visualTheme},bias=${visualBias},swings=${swingDensity},candles=${intel?.candlestickStructure.detectedCandleColumns ?? '?'}]`,
    ]
      .filter(Boolean)
      .join(' • ')
      .slice(0, 600),
  };

  return {
    success: true,
    data: output,
    needsConfirmation,
    rawText: 'GoldPulse Live Local Tesseract LSTM + Sharp Multi-Region Chart Recognition Engine',
    httpStatus: 200,
    inputTokens: 0,
    outputTokens: 0,
  };
}
