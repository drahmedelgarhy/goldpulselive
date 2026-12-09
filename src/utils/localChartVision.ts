import type { CandleDataPoint, DetectedSourcePlatform } from '../types/chartAnalyst';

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

export interface LocalChartInspectionResult {
  isValidImage: boolean;
  width: number;
  height: number;
  sharpnessScore: number;
  contrastScore: number;
  clarityStatus: 'high' | 'medium' | 'low';
  localMeta: LocalVisionClientMeta;
}

export interface ChartPlotGeometry {
  headerHeight: number;
  footerHeight: number;
  padding: number;
  chartAreaTop: number;
  chartAreaBottom: number;
  chartAreaHeight: number;
  minY: number;
  maxY: number;
  availableSpan: number;
}

const SYMBOL_PATTERNS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'XAU/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:XAU[\/_-]?USD[T]?|XAUUSD|GOLD\s+SPOT|SPOT\s+GOLD|GOLD|GC=F|GC1!)\b/i },
  { canonical: 'XAG/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:XAG[\/_-]?USD|XAGUSD|SILVER\s+SPOT|SILVER|SI=F|SI1!)\b/i },
  { canonical: 'PAXG/USD', regex: /\b(?:PAXG[\/_-]?USD[T]?|PAXG)\b/i },
  { canonical: 'BTC/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:BTC[\/_-]?USD[TC]?|BTCUSDT|XBTUSD|BITCOIN|\bBTC\b)\b/i },
  { canonical: 'ETH/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:ETH[\/_-]?USD[TC]?|ETHUSDT|ETHEREUM|\bETH\b)\b/i },
  { canonical: 'SOL/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:SOL[\/_-]?USD[TC]?|SOLUSDT|SOLANA|\bSOL\b)\b/i },
  { canonical: 'BNB/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:BNB[\/_-]?USD[TC]?|BNBUSDT|\bBNB\b)\b/i },
  { canonical: 'XRP/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:XRP[\/_-]?USD[TC]?|XRPUSDT|\bXRP\b)\b/i },
  { canonical: 'ADA/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:ADA[\/_-]?USD[TC]?|ADAUSDT)\b/i },
  { canonical: 'DOGE/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:DOGE[\/_-]?USD[TC]?|DOGEUSDT)\b/i },
  { canonical: 'AVAX/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:AVAX[\/_-]?USD[TC]?|AVAXUSDT)\b/i },
  { canonical: 'LINK/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:LINK[\/_-]?USD[TC]?|LINKUSDT)\b/i },
  { canonical: 'TON/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:TON[\/_-]?USD[TC]?|TONUSDT)\b/i },
  { canonical: 'EUR/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:EUR[\/_-]?USD|EURUSD)\b/i },
  { canonical: 'GBP/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:GBP[\/_-]?USD|GBPUSD)\b/i },
  { canonical: 'USD/JPY', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:USD[\/_-]?JPY|USDJPY)\b/i },
  { canonical: 'AUD/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:AUD[\/_-]?USD|AUDUSD)\b/i },
  { canonical: 'USD/CAD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:USD[\/_-]?CAD|USDCAD)\b/i },
  { canonical: 'USD/CHF', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:USD[\/_-]?CHF|USDCHF)\b/i },
  { canonical: 'NZD/USD', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:NZD[\/_-]?USD|NZDUSD)\b/i },
  { canonical: 'EUR/JPY', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:EUR[\/_-]?JPY|EURJPY)\b/i },
  { canonical: 'GBP/JPY', regex: /\b(?:[A-Z0-9]{2,12}:)?(?:GBP[\/_-]?JPY|GBPJPY)\b/i },
  { canonical: 'USD/EGP', regex: /\b(?:USD[\/_-]?EGP|USDEGP)\b/i },
  { canonical: 'NAS100', regex: /\b(?:NAS100|US100|USTEC|NQ=F|NQ1!|NDX)\b/i },
  { canonical: 'SPX500', regex: /\b(?:SPX500|US500|SPX|ES1!|GSPC)\b/i },
  { canonical: 'US30', regex: /\b(?:US30|DJ30|DOW|YM1!|DJI)\b/i },
  { canonical: 'DXY', regex: /\bDXY\b/i },
  { canonical: 'USOIL', regex: /\b(?:USOIL|UKOIL|BRENT|WTI|CL=F|CL1!)\b/i },
  { canonical: 'AAPL', regex: /\bAAPL\b/i },
  { canonical: 'NVDA', regex: /\bNVDA\b/i },
  { canonical: 'TSLA', regex: /\bTSLA\b/i },
  { canonical: 'MSFT', regex: /\bMSFT\b/i },
];

const TF_PATTERNS: Array<{ canonical: string; regex: RegExp }> = [
  { canonical: 'Monthly', regex: /\b(?:1MO|1MTH|MN1?|MONTHLY)\b/i },
  { canonical: 'Weekly', regex: /\b(?:1W|W1|WEEKLY)\b/i },
  { canonical: 'Daily', regex: /\b(?:1D|D1|DAILY)\b/i },
  { canonical: 'H4', regex: /\b(?:H4|4H|240M?)\b/i },
  { canonical: 'H1', regex: /\b(?:H1|1H|60M)\b/i },
  { canonical: 'M30', regex: /\b(?:M30|30M|30MIN)\b/i },
  { canonical: 'M15', regex: /\b(?:M15|15M|15MIN)\b/i },
  { canonical: 'M5', regex: /\b(?:M5|5M|5MIN)\b/i },
  { canonical: 'M1', regex: /\b1m\b/ }, // Lowercase 1m must resolve to M1, never Monthly
  { canonical: 'M1', regex: /\b(?:M1|1MIN|1MINUTE)\b/i },
  { canonical: 'Monthly', regex: /\b1M\b/ }, // Uppercase standalone 1M only
];

const PLATFORM_PATTERNS: Array<{ name: DetectedSourcePlatform; regex: RegExp }> = [
  { name: 'TradingView', regex: /tradingview|tv_/i },
  { name: 'MT5', regex: /\bmt5\b|metatrader\s*5/i },
  { name: 'MT4', regex: /\bmt4\b|metatrader\s*4/i },
  { name: 'Binance', regex: /binance/i },
  { name: 'Bybit', regex: /bybit/i },
  { name: 'OKX', regex: /\bokx\b/i },
  { name: 'Exness', regex: /exness/i },
  { name: 'cTrader', regex: /ctrader/i },
];

export function inferHintsFromStrings(texts: string[]): {
  symbol: string | null;
  timeframe: string | null;
  platform: DetectedSourcePlatform | null;
} {
  const joined = texts.filter(Boolean).join(' ').replace(/[_-]+/g, ' ');
  let symbol: string | null = null;
  let timeframe: string | null = null;
  let platform: DetectedSourcePlatform | null = null;

  for (const entry of SYMBOL_PATTERNS) {
    if (entry.regex.test(joined)) {
      symbol = entry.canonical;
      break;
    }
  }
  for (const tf of TF_PATTERNS) {
    if (tf.regex.test(joined)) {
      timeframe = tf.canonical;
      break;
    }
  }
  for (const pl of PLATFORM_PATTERNS) {
    if (pl.regex.test(joined)) {
      platform = pl.name;
      break;
    }
  }
  return { symbol, timeframe, platform };
}

/**
 * Shared layout geometry helper used by both native chart rendering and overlay annotation.
 */
export function getChartPlotGeometry(width: number, height: number): ChartPlotGeometry {
  const headerHeight = Math.max(40, Math.round(height * 0.055));
  const footerHeight = Math.max(30, Math.round(height * 0.045));
  const padding = Math.max(10, Math.round(width * 0.014));
  const chartAreaTop = headerHeight + padding * 0.5;
  const chartAreaBottom = height - footerHeight - padding * 0.5;
  const chartAreaHeight = Math.max(120, chartAreaBottom - chartAreaTop);
  const minY = chartAreaTop + chartAreaHeight * 0.06;
  const maxY = chartAreaTop + chartAreaHeight * 0.94;
  const availableSpan = Math.max(60, maxY - minY);

  return {
    headerHeight,
    footerHeight,
    padding,
    chartAreaTop,
    chartAreaBottom,
    chartAreaHeight,
    minY,
    maxY,
    availableSpan,
  };
}

/**
 * Computes consistent min/max vertical price bounds for native OHLCV canvas charts.
 */
export function computeNativeChartPriceRange(
  candles: CandleDataPoint[],
  focusLevels: Array<number | null | undefined> = []
): { minPrice: number; maxPrice: number } {
  const lows = candles.map((c) => c.low).filter((n) => Number.isFinite(n) && n > 0);
  const highs = candles.map((c) => c.high).filter((n) => Number.isFinite(n) && n > 0);
  if (!lows.length || !highs.length) {
    return { minPrice: 0, maxPrice: 1 };
  }

  let minP = Math.min(...lows);
  let maxP = Math.max(...highs);
  const baseSpan = Math.max(maxP - minP, minP * 0.002);

  for (const lvl of focusLevels) {
    if (typeof lvl === 'number' && Number.isFinite(lvl) && lvl > 0) {
      // Include setup levels within 1.8x candle range so SL/TP sit proportionally on canvas
      if (lvl >= minP - baseSpan * 0.9 && lvl <= maxP + baseSpan * 0.9) {
        if (lvl < minP) minP = lvl;
        if (lvl > maxP) maxP = lvl;
      }
    }
  }

  const finalSpan = Math.max(maxP - minP, minP * 0.002);
  return {
    minPrice: minP - finalSpan * 0.06,
    maxPrice: maxP + finalSpan * 0.06,
  };
}

export interface ChartCoordinateMapper {
  geom: ChartPlotGeometry;
  minPrice: number;
  maxPrice: number;
  priceSpan: number;
  priceToY: (price: number) => number;
  yToPrice: (y: number) => number;
  isPriceVisible: (price: number) => boolean;
}

/**
 * Extracts key setup levels (including entry zones) so chart range scaling and overlays align 1:1.
 */
export function extractChartFocusLevels(analysis: Record<string, any> | null | undefined): number[] {
  if (!analysis || typeof analysis !== 'object') return [];
  const setup = analysis.tradeSetupDetails ?? analysis.tradeSetup;
  const rawLevels: Array<number | null | undefined> = [
    analysis.optimalEntry,
    setup?.entryPrice,
    setup?.optimalEntryZone?.min,
    setup?.optimalEntryZone?.max,
    analysis.stopLoss,
    setup?.stopLoss,
    analysis.takeProfit1,
    setup?.takeProfit1,
    analysis.takeProfit2,
    setup?.takeProfit2,
    analysis.takeProfit3,
    setup?.takeProfit3,
  ];
  return Array.from(
    new Set(rawLevels.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0))
  );
}

/**
 * Shared bijective Price <-> Pixel-Y coordinate mapper used by both canvas rendering and overlay annotation.
 */
export function computeChartCoordinateMapper(
  width: number,
  height: number,
  candles: CandleDataPoint[],
  focusLevels: Array<number | null | undefined> = []
): ChartCoordinateMapper {
  const geom = getChartPlotGeometry(width, height);
  const { minPrice, maxPrice } = computeNativeChartPriceRange(candles.slice(-110), focusLevels);
  const priceSpan = Math.max(maxPrice - minPrice, 1e-6);

  return {
    geom,
    minPrice,
    maxPrice,
    priceSpan,
    priceToY: (price: number) => geom.maxY - ((price - minPrice) / priceSpan) * geom.availableSpan,
    yToPrice: (y: number) => minPrice + ((geom.maxY - y) / geom.availableSpan) * priceSpan,
    isPriceVisible: (price: number) =>
      typeof price === 'number' && Number.isFinite(price) && price >= minPrice && price <= maxPrice,
  };
}

function computeEmaPoints(values: number[], period: number): Array<number | null> {
  if (values.length < period) return values.map(() => null);
  const out: Array<number | null> = new Array(period - 1).fill(null);
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((acc, v) => acc + v, 0) / period;
  out.push(ema);
  for (let i = period; i < values.length; i++) {
    ema = values[i] * k + ema * (1 - k);
    out.push(ema);
  }
  return out;
}

interface BrowserBinaryHeaderResult {
  valid: boolean;
  format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  width: number | null;
  height: number | null;
  errorAr: string | null;
}

function decodeBase64PrefixToBytes(dataUrl: string, maxChars = 131072): Uint8Array | null {
  try {
    const cleanB64 = dataUrl.includes(';base64,') ? dataUrl.split(';base64,')[1] : dataUrl;
    if (!cleanB64 || cleanB64.length < 16) return null;
    const sliceLen = Math.min(cleanB64.length, maxChars) & ~3;
    const bin = atob(cleanB64.slice(0, sliceLen || cleanB64.length));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function parseBrowserImageHeader(dataUrl: string): BrowserBinaryHeaderResult {
  if (!dataUrl || typeof dataUrl !== 'string') {
    return {
      valid: false,
      format: 'UNKNOWN',
      width: null,
      height: null,
      errorAr: 'بيانات الصورة فارغة أو غير صالحة. (Empty or invalid image data.)',
    };
  }
  const bytes = decodeBase64PrefixToBytes(dataUrl);
  if (!bytes || bytes.length < 12) {
    return {
      valid: false,
      format: 'UNKNOWN',
      width: null,
      height: null,
      errorAr: 'تعذر فك تشفير بيانات الصورة. تأكد من سلامة الملف. (Failed to decode image binary data.)',
    };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A + IHDR
  if (
    bytes.length >= 24 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    const isIhdr =
      bytes[12] === 0x49 && bytes[13] === 0x48 && bytes[14] === 0x44 && bytes[15] === 0x52;
    if (!isIhdr) {
      return {
        valid: false,
        format: 'PNG',
        width: null,
        height: null,
        errorAr: 'ملف PNG تالف أو يفتقر إلى ترويسة IHDR. (Corrupted PNG: missing IHDR header.)',
      };
    }
    const width =
      ((bytes[16] << 24) | (bytes[17] << 16) | (bytes[18] << 8) | bytes[19]) >>> 0;
    const height =
      ((bytes[20] << 24) | (bytes[21] << 16) | (bytes[22] << 8) | bytes[23]) >>> 0;
    if (!width || !height || width > 12000 || height > 12000) {
      return {
        valid: false,
        format: 'PNG',
        width,
        height,
        errorAr: 'أبعاد صورة PNG غير صالحة أو تالفة. (Invalid or corrupted PNG dimensions.)',
      };
    }
    return { valid: true, format: 'PNG', width, height, errorAr: null };
  }

  // JPEG: FF D8 ... SOF0..SOF15
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let offset = 2;
    while (offset < bytes.length) {
      if (bytes[offset] !== 0xff) break;
      while (offset < bytes.length && bytes[offset] === 0xff) offset++;
      if (offset >= bytes.length) break;
      const marker = bytes[offset++];
      if (marker === 0xd9 || marker === 0xda) break;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;
      if (offset + 2 > bytes.length) break;
      const segLen = (bytes[offset] << 8) | bytes[offset + 1];
      if (segLen < 2) {
        return {
          valid: false,
          format: 'JPEG',
          width: null,
          height: null,
          errorAr: 'ملف JPEG تالف (طول مقطع غير صالح). (Corrupted JPEG segment length.)',
        };
      }
      const isSof =
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf);
      if (isSof && offset + 7 <= bytes.length) {
        const height = (bytes[offset + 3] << 8) | bytes[offset + 4];
        const width = (bytes[offset + 5] << 8) | bytes[offset + 6];
        if (!width || !height || width > 12000 || height > 12000) {
          return {
            valid: false,
            format: 'JPEG',
            width,
            height,
            errorAr: 'أبعاد صورة JPEG غير صالحة. (Invalid JPEG dimensions.)',
          };
        }
        return { valid: true, format: 'JPEG', width, height, errorAr: null };
      }
      offset += segLen;
    }
    // Valid SOI but SOF beyond prefix (large EXIF) — allow Image() decode to confirm dimensions
    return { valid: true, format: 'JPEG', width: null, height: null, errorAr: null };
  }

  // WEBP: RIFF....WEBP (VP8 / VP8L / VP8X)
  if (
    bytes.length >= 30 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    const chunk = String.fromCharCode(bytes[12], bytes[13], bytes[14], bytes[15]);
    let width = 0;
    let height = 0;
    if (chunk === 'VP8 ' && bytes[23] === 0x9d && bytes[24] === 0x01 && bytes[25] === 0x2a) {
      width = (bytes[26] | (bytes[27] << 8)) & 0x3fff;
      height = (bytes[28] | (bytes[29] << 8)) & 0x3fff;
    } else if (chunk === 'VP8L' && bytes[20] === 0x2f) {
      const b =
        (bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)) >>> 0;
      width = (b & 0x3fff) + 1;
      height = ((b >> 14) & 0x3fff) + 1;
    } else if (chunk === 'VP8X') {
      width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
    }
    if (!width || !height || width > 12000 || height > 12000) {
      return {
        valid: false,
        format: 'WEBP',
        width: width || null,
        height: height || null,
        errorAr: 'ملف WEBP تالف أو أبعاده غير صالحة. (Corrupted WEBP or invalid dimensions.)',
      };
    }
    return { valid: true, format: 'WEBP', width, height, errorAr: null };
  }

  return {
    valid: false,
    format: 'UNKNOWN',
    width: null,
    height: null,
    errorAr:
      'صيغة الصورة غير مدعومة أو الملف تالف. الصيغ المدعومة فقط: PNG و JPG/JPEG و WEBP. (Unsupported or corrupted image format; only PNG, JPG/JPEG, and WEBP are supported.)',
  };
}

/**
 * Local browser-only Computer Vision + native TextDetector OCR inspection at $0 cost.
 * Never invents OHLCV candles or indicators from pixel values.
 */
export async function analyzeUploadedChartLocally(
  dataUrl: string,
  fileName: string = ''
): Promise<LocalChartInspectionResult> {
  const fileHints = inferHintsFromStrings([fileName]);
  const binaryHeader = parseBrowserImageHeader(dataUrl);

  if (!binaryHeader.valid) {
    return {
      isValidImage: false,
      width: binaryHeader.width || 0,
      height: binaryHeader.height || 0,
      sharpnessScore: 0,
      contrastScore: 0,
      clarityStatus: 'low',
      localMeta: {
        fileName,
        width: binaryHeader.width || 0,
        height: binaryHeader.height || 0,
        imageFormat: binaryHeader.format,
        isLikelyChart: false,
        candleScore: 0,
        chartTheme: 'unknown',
        needsConfirmation: true,
        extractedTexts: fileName ? [fileName] : [],
        detectedSymbol: fileHints.symbol,
        detectedTimeframe: fileHints.timeframe,
        detectedPlatform: fileHints.platform,
        validationIssueAr: binaryHeader.errorAr,
      },
    };
  }

  if (
    binaryHeader.width !== null &&
    binaryHeader.height !== null &&
    (binaryHeader.width < 320 || binaryHeader.height < 200)
  ) {
    return {
      isValidImage: false,
      width: binaryHeader.width,
      height: binaryHeader.height,
      sharpnessScore: 15,
      contrastScore: 15,
      clarityStatus: 'low',
      localMeta: {
        fileName,
        width: binaryHeader.width,
        height: binaryHeader.height,
        imageFormat: binaryHeader.format,
        aspectRatio: Number((binaryHeader.width / Math.max(1, binaryHeader.height)).toFixed(2)),
        isMobileLayout: binaryHeader.height > binaryHeader.width,
        isLikelyChart: false,
        candleScore: 0.1,
        chartTheme: 'unknown',
        needsConfirmation: true,
        extractedTexts: fileName ? [fileName] : [],
        detectedSymbol: fileHints.symbol,
        detectedTimeframe: fileHints.timeframe,
        detectedPlatform: fileHints.platform,
        validationIssueAr: `أبعاد الصورة (${binaryHeader.width}×${binaryHeader.height}) أصغر من الحد الأدنى (320×200). (Image dimensions ${binaryHeader.width}×${binaryHeader.height} are below the 320×200 px minimum.)`,
      },
    };
  }

  return new Promise((resolve) => {
    const img = new Image();

    img.onload = async () => {
      const width = img.naturalWidth || img.width || binaryHeader.width || 0;
      const height = img.naturalHeight || img.height || binaryHeader.height || 0;
      const aspectRatio = Number((width / Math.max(1, height)).toFixed(2));
      const isMobileLayout = aspectRatio < 0.85;

      if (width < 320 || height < 200) {
        resolve({
          isValidImage: false,
          width,
          height,
          sharpnessScore: 15,
          contrastScore: 15,
          clarityStatus: 'low',
          localMeta: {
            fileName,
            width,
            height,
            imageFormat: binaryHeader.format,
            aspectRatio,
            isMobileLayout,
            isLikelyChart: false,
            candleScore: 0.1,
            chartTheme: 'unknown',
            needsConfirmation: true,
            extractedTexts: fileName ? [fileName] : [],
            detectedSymbol: fileHints.symbol,
            detectedTimeframe: fileHints.timeframe,
            detectedPlatform: fileHints.platform,
            validationIssueAr: `أبعاد الصورة (${width}×${height}) أصغر من الحد الأدنى (320×200). (Image dimensions ${width}×${height} are below the 320×200 px minimum.)`,
          },
        });
        return;
      }

      // Draw onto compact offscreen canvas <= 480px for fast CV heuristics
      const maxDim = 480;
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const cw = Math.max(64, Math.round(width * scale));
      const ch = Math.max(64, Math.round(height * scale));

      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');

      let sharpnessScore = 72;
      let contrastScore = 70;
      let candleScore = 0.65;
      let chartTheme: 'dark' | 'light' | 'unknown' = 'unknown';
      let hasRightPriceAxis = false;
      let hasLeftPriceAxis = false;
      let hasTopBarStrip = false;
      let hasVolumeBottomStrip = false;
      let visualCandleBias: 'bullish' | 'bearish' | 'balanced' | 'unknown' = 'unknown';
      let swingClusterDensity: 'high' | 'medium' | 'low' = 'medium';
      let visibleCandleColumnsRatio = 0;
      let layoutConfidence = 45;
      let binanceGoldPixels = 0;

      if (ctx) {
        ctx.drawImage(img, 0, 0, cw, ch);
        const imgData = ctx.getImageData(0, 0, cw, ch).data;
        const totalPixels = cw * ch;

        let lumSum = 0;
        let lumSqSum = 0;
        let edgeSum = 0;
        let edgeCount = 0;
        let candleColoredPixels = 0;
        let bullPixels = 0;
        let bearPixels = 0;

        const topLimitY = Math.max(4, Math.round(ch * 0.1));
        const plotTopY = topLimitY;
        const plotBottomY = Math.round(ch * 0.86);
        const volTopY = Math.round(ch * 0.72);
        const volBottomY = Math.round(ch * 0.89);
        const leftGutterX = Math.round(cw * 0.15);
        const rightGutterX = Math.round(cw * 0.85);

        let topBarEdges = 0;
        let topBarCount = 0;
        let leftGutterEdges = 0;
        let leftGutterCandles = 0;
        let leftGutterCount = 0;
        let rightGutterEdges = 0;
        let rightGutterCandles = 0;
        let rightGutterCount = 0;
        let volColoredPixels = 0;
        let volCount = 0;

        const plotColCount = Math.max(1, rightGutterX - leftGutterX);
        const colCandleHits = new Uint16Array(plotColCount);
        const colYSum = new Float32Array(plotColCount);
        const colCustomContrastHits = new Uint16Array(plotColCount);

        for (let y = 1; y < ch - 1; y++) {
          for (let x = 1; x < cw - 1; x++) {
            const idx = (y * cw + x) * 4;
            const r = imgData[idx];
            const g = imgData[idx + 1];
            const b = imgData[idx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            lumSum += lum;
            lumSqSum += lum * lum;

            // Bullish (green/teal/cyan) & Bearish (red/coral/orange-red) candle colors
            const isGreenCandle = (g > r + 16 && g > b + 8 && g > 65) || (b > r + 24 && g > r + 14 && g > 80);
            const isRedCandle = r > g + 20 && r > b + 12 && r > 75;
            const isBinanceYellow = r > 205 && g > 155 && g < 215 && b < 60;
            if (isBinanceYellow && y < topLimitY * 1.4) binanceGoldPixels++;

            if (isGreenCandle || isRedCandle) {
              candleColoredPixels++;
              if (isGreenCandle) bullPixels++;
              if (isRedCandle) bearPixels++;
            }

            const rIdx = (y * cw + (x + 1)) * 4;
            const dIdx = ((y + 1) * cw + x) * 4;
            const rLum = 0.299 * imgData[rIdx] + 0.587 * imgData[rIdx + 1] + 0.114 * imgData[rIdx + 2];
            const dLum = 0.299 * imgData[dIdx] + 0.587 * imgData[dIdx + 1] + 0.114 * imgData[dIdx + 2];
            const localEdge = Math.abs(lum - rLum) + Math.abs(lum - dLum);

            if (x % 2 === 0 && y % 2 === 0) {
              edgeSum += localEdge;
              edgeCount++;
            }

            if (y < topLimitY) {
              topBarEdges += localEdge;
              topBarCount++;
            }
            if (y >= volTopY && y <= volBottomY && x >= leftGutterX && x < rightGutterX) {
              volCount++;
              if (isGreenCandle || isRedCandle) volColoredPixels++;
            }
            if (y >= plotTopY && y < plotBottomY) {
              if (x < leftGutterX) {
                leftGutterEdges += localEdge;
                leftGutterCount++;
                if (isGreenCandle || isRedCandle) leftGutterCandles++;
              } else if (x >= rightGutterX) {
                rightGutterEdges += localEdge;
                rightGutterCount++;
                if (isGreenCandle || isRedCandle) rightGutterCandles++;
              } else {
                const colIdx = x - leftGutterX;
                if (isGreenCandle || isRedCandle) {
                  colCandleHits[colIdx]++;
                  colYSum[colIdx] += y;
                } else if (localEdge > 38) {
                  // Captures custom monochrome/hollow candle bodies & wicks
                  colCustomContrastHits[colIdx]++;
                }
              }
            }
          }
        }

        const meanLum = lumSum / Math.max(1, totalPixels);
        const variance = Math.max(0, lumSqSum / Math.max(1, totalPixels) - meanLum * meanLum);
        const stdDev = Math.sqrt(variance);
        const meanEdge = edgeSum / Math.max(1, edgeCount);

        chartTheme = meanLum < 115 ? 'dark' : meanLum > 165 ? 'light' : 'unknown';
        contrastScore = Math.min(98, Math.max(10, Math.round((stdDev / 72) * 100)));
        sharpnessScore = Math.min(98, Math.max(15, Math.round(24 + meanEdge * 2.1)));

        // Layout features
        const rightEdgeMean = rightGutterEdges / Math.max(1, rightGutterCount);
        const leftEdgeMean = leftGutterEdges / Math.max(1, leftGutterCount);
        const rightCandleRate = rightGutterCandles / Math.max(1, rightGutterCount);
        const leftCandleRate = leftGutterCandles / Math.max(1, leftGutterCount);
        const topEdgeMean = topBarEdges / Math.max(1, topBarCount);
        const volRatio = volColoredPixels / Math.max(1, volCount);

        hasRightPriceAxis = rightEdgeMean >= 4.2 && rightCandleRate < 0.018;
        hasLeftPriceAxis = !hasRightPriceAxis && leftEdgeMean >= 4.2 && leftCandleRate < 0.018;
        hasTopBarStrip = topEdgeMean >= 5.0;
        hasVolumeBottomStrip = volRatio >= 0.008 && volRatio <= 0.45;

        // Vertical candle column clustering + visual swing path
        let activeCols = 0;
        const yCentroids: number[] = [];
        for (let c = 0; c < plotColCount; c++) {
          if (colCandleHits[c] >= 3 || colCustomContrastHits[c] >= 6) {
            activeCols++;
          }
          if (colCandleHits[c] >= 3) {
            yCentroids.push(colYSum[c] / colCandleHits[c]);
          }
        }
        visibleCandleColumnsRatio = Number((activeCols / Math.max(1, plotColCount)).toFixed(2));

        // Estimate visible swing cluster turns from smoothed centroid path
        let swingTurns = 0;
        if (yCentroids.length >= 12) {
          const step = Math.max(1, Math.floor(yCentroids.length / 24));
          const sampled: number[] = [];
          for (let i = 0; i < yCentroids.length; i += step) sampled.push(yCentroids[i]);
          let prevDir = 0;
          for (let i = 1; i < sampled.length; i++) {
            const diff = sampled[i] - sampled[i - 1];
            if (Math.abs(diff) < 3) continue;
            const dir = diff > 0 ? 1 : -1;
            if (prevDir !== 0 && dir !== prevDir) swingTurns++;
            prevDir = dir;
          }
        }
        swingClusterDensity = swingTurns >= 6 ? 'high' : swingTurns >= 3 ? 'medium' : 'low';

        // Visual candle color bias (transparent heuristic, not a trade signal)
        if (bullPixels + bearPixels >= 40) {
          if (bullPixels > bearPixels * 1.35) visualCandleBias = 'bullish';
          else if (bearPixels > bullPixels * 1.35) visualCandleBias = 'bearish';
          else visualCandleBias = 'balanced';
        }

        const candleRatio = candleColoredPixels / Math.max(1, totalPixels);
        const hasColoredCandles = candleRatio >= 0.0025 && candleRatio <= 0.35;
        const hasClusteredColumns = visibleCandleColumnsRatio >= 0.08 && visibleCandleColumnsRatio <= 0.92;
        const hasContrast = stdDev >= 13;
        const hasEdges = meanEdge >= 4.2;

        let rawCandleScore = 0.22;
        if (hasContrast) rawCandleScore += 0.20;
        if (hasEdges) rawCandleScore += 0.18;
        if (hasColoredCandles) rawCandleScore += 0.22;
        else if (stdDev >= 22 && meanEdge >= 8.5 && hasClusteredColumns) rawCandleScore += 0.15;
        if (hasClusteredColumns) rawCandleScore += 0.10;
        if (hasRightPriceAxis || hasLeftPriceAxis) rawCandleScore += 0.04;

        candleScore = Number(Math.min(0.96, Math.max(0.12, rawCandleScore)).toFixed(2));

        let lConf = 35;
        if (hasRightPriceAxis || hasLeftPriceAxis) lConf += 22;
        if (hasTopBarStrip) lConf += 15;
        if (hasVolumeBottomStrip) lConf += 12;
        if (hasClusteredColumns) lConf += 14;
        layoutConfidence = Math.min(96, lConf);
      }

      // Optional browser TextDetector API (zero cost, wrapped in try/catch)
      const extractedTexts: string[] = [];
      if (fileName) extractedTexts.push(fileName);

      try {
        const TextDetectorCtor = (window as any)?.TextDetector;
        if (typeof TextDetectorCtor === 'function') {
          const detector = new TextDetectorCtor();
          const detected = await detector.detect(img);
          if (Array.isArray(detected)) {
            for (const block of detected.slice(0, 25)) {
              const txt = String(block?.rawValue || '').trim();
              if (txt) extractedTexts.push(txt);
            }
          }
        }
      } catch {
        // TextDetector unsupported or threw — cleanly ignore
      }

      const combinedHints = inferHintsFromStrings(extractedTexts);
      let inferredPlatform: DetectedSourcePlatform | string | null =
        combinedHints.platform || fileHints.platform || null;
      if (!inferredPlatform && candleScore >= 0.55) {
        if (chartTheme === 'dark' && binanceGoldPixels >= 12 && hasRightPriceAxis) {
          inferredPlatform = 'Binance';
        } else if (hasRightPriceAxis && hasTopBarStrip && !isMobileLayout) {
          inferredPlatform = 'TradingView';
        }
      }

      const detectedSymbol = combinedHints.symbol || fileHints.symbol || null;
      const detectedTimeframe = combinedHints.timeframe || fileHints.timeframe || null;
      const needsConfirmation = !detectedSymbol || !detectedTimeframe;

      const clarityStatus: 'high' | 'medium' | 'low' =
        candleScore >= 0.72 && sharpnessScore >= 55
          ? 'high'
          : candleScore >= 0.45 && sharpnessScore >= 35
          ? 'medium'
          : 'low';

      const isLikelyChart = candleScore >= 0.34;
      const validationIssueAr = !isLikelyChart
        ? 'الصورة المرفوعة تفتقر لملامح الشموع اليابانية والتباين الشبكي المعتاد في منصات التداول — يمكنك مع ذلك تأكيد الرمز والإطار أدناه للتحليل مباشرة. (Uploaded image lacks clear candlestick and grid features.)'
        : null;

      resolve({
        isValidImage: true,
        width,
        height,
        sharpnessScore,
        contrastScore,
        clarityStatus,
        localMeta: {
          fileName,
          width,
          height,
          imageFormat: binaryHeader.format,
          aspectRatio,
          isMobileLayout,
          isLikelyChart,
          candleScore,
          chartTheme,
          hasRightPriceAxis,
          hasLeftPriceAxis,
          hasTopBarStrip,
          hasVolumeBottomStrip,
          visualCandleBias,
          swingClusterDensity,
          visibleCandleColumnsRatio,
          layoutConfidence,
          needsConfirmation,
          extractedTexts: Array.from(new Set(extractedTexts)).slice(0, 20),
          detectedSymbol,
          detectedTimeframe,
          detectedPlatform: inferredPlatform,
          validationIssueAr,
        },
      });
    };

    img.onerror = () => {
      resolve({
        isValidImage: false,
        width: 0,
        height: 0,
        sharpnessScore: 0,
        contrastScore: 0,
        clarityStatus: 'low',
        localMeta: {
          fileName,
          imageFormat: binaryHeader.format,
          isLikelyChart: false,
          candleScore: 0,
          needsConfirmation: true,
          validationIssueAr: 'تعذر قراءة بيانات الصورة في المتصفح. (Failed to decode image in browser.)',
        },
      });
    };

    img.src = dataUrl;
  });
}

function formatAxisPrice(val: number): string {
  if (!Number.isFinite(val)) return '-';
  if (Math.abs(val) >= 1000) return val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  if (Math.abs(val) >= 20) return val.toFixed(2);
  return val.toFixed(4);
}

function formatAxisTime(ts: number, timeframe: string): string {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const tf = timeframe.toLowerCase();
  if (tf.includes('daily') || tf.includes('week') || tf.includes('month')) {
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  }
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

/**
 * Generates an institutional 1280x720 Deep Navy candlestick base chart from genuine OHLCV market candles.
 * Left/right plot geometry matches ChartAnnotator so overlaid zones, S/R, and SL/TP levels sit accurately on the price scale.
 */
export function renderNativeCandlesToDataUrl(
  candles: CandleDataPoint[],
  meta: {
    symbol: string;
    timeframe: string;
    currentPrice: number;
    tradeType?: string;
    sourceName?: string;
    focusLevels?: Array<number | null | undefined>;
  }
): string {
  const width = 1280;
  const height = 720;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  // Deep Navy background (#060B14)
  ctx.fillStyle = '#060B14';
  ctx.fillRect(0, 0, width, height);

  // Subtle institutional radial lighting
  const rad = ctx.createRadialGradient(width * 0.42, height * 0.45, 40, width * 0.45, height * 0.48, width * 0.65);
  rad.addColorStop(0, 'rgba(37, 99, 235, 0.08)');
  rad.addColorStop(1, 'rgba(6, 11, 20, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, width, height);

  const visibleCandles = candles.slice(-110);
  if (visibleCandles.length < 2) {
    return canvas.toDataURL('image/png');
  }

  const { geom, minPrice, maxPrice, priceSpan, priceToY } = computeChartCoordinateMapper(
    width,
    height,
    visibleCandles,
    meta.focusLevels
  );

  const plotLeft = 42;
  const plotRight = width - 210; // Leaves ample right gutter for Y-axis ticks & ChartAnnotator level pills
  const plotWidth = Math.max(200, plotRight - plotLeft);

  // Background Grid + Y-axis Price Labels
  ctx.save();
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
  ctx.lineWidth = 1;
  ctx.font = '600 12px monospace';
  ctx.fillStyle = '#94A3B8';
  ctx.textAlign = 'left';

  const yGridSteps = 6;
  for (let i = 0; i <= yGridSteps; i++) {
    const ratio = i / yGridSteps;
    const p = minPrice + ratio * priceSpan;
    const y = priceToY(p);

    ctx.beginPath();
    ctx.setLineDash([4, 6]);
    ctx.moveTo(plotLeft, y);
    ctx.lineTo(plotRight, y);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillText(formatAxisPrice(p), plotRight + 10, y + 4);
  }

  // Vertical time gridlines & timestamps
  const xStepCount = Math.min(8, Math.max(4, Math.floor(visibleCandles.length / 12)));
  ctx.textAlign = 'center';
  for (let i = 0; i < xStepCount; i++) {
    const idx = Math.min(
      visibleCandles.length - 1,
      Math.round((i / Math.max(1, xStepCount - 1)) * (visibleCandles.length - 1))
    );
    const x = plotLeft + ((idx + 0.5) / visibleCandles.length) * plotWidth;
    ctx.beginPath();
    ctx.setLineDash([4, 8]);
    ctx.moveTo(x, geom.minY);
    ctx.lineTo(x, geom.maxY);
    ctx.stroke();

    ctx.setLineDash([]);
    ctx.fillStyle = '#64748B';
    ctx.fillText(formatAxisTime(visibleCandles[idx].timestamp, meta.timeframe), x, geom.maxY + 20);
  }
  ctx.restore();

  // Optional Volume Histogram (strictly ONLY if genuine non-zero volume exists)
  const hasRealVolume = visibleCandles.some((c) => typeof c.volume === 'number' && c.volume > 0);
  if (hasRealVolume) {
    const maxVol = Math.max(...visibleCandles.map((c) => c.volume || 0), 1);
    const volMaxHeight = geom.availableSpan * 0.18;
    const stepW = plotWidth / visibleCandles.length;
    const barW = Math.max(2, stepW * 0.62);

    ctx.save();
    for (let i = 0; i < visibleCandles.length; i++) {
      const c = visibleCandles[i];
      if (!c.volume || c.volume <= 0) continue;
      const cx = plotLeft + (i + 0.5) * stepW;
      const barH = Math.max(2, (c.volume / maxVol) * volMaxHeight);
      ctx.fillStyle = c.close >= c.open ? 'rgba(16, 185, 129, 0.22)' : 'rgba(239, 68, 68, 0.22)';
      ctx.fillRect(cx - barW / 2, geom.maxY - barH, barW, barH);
    }
    ctx.restore();
  }

  // Watermark inside chart center
  ctx.save();
  ctx.fillStyle = 'rgba(212, 175, 55, 0.08)';
  ctx.font = '800 30px Cairo, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `GoldPulse Live • ${meta.symbol} (${meta.timeframe})`,
    plotLeft + plotWidth / 2,
    geom.minY + geom.availableSpan * 0.5
  );
  ctx.font = '600 13px Cairo, sans-serif';
  ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
  ctx.fillText(
    `Native Quant Market Feed • ${meta.sourceName || 'Verified OHLCV'}`,
    plotLeft + plotWidth / 2,
    geom.minY + geom.availableSpan * 0.5 + 24
  );
  ctx.restore();

  // Compute EMA 20 & EMA 50 across all input candles then slice last visibleCandles
  const fullCloses = candles.map((c) => c.close);
  const offset = Math.max(0, candles.length - visibleCandles.length);
  const ema20All = computeEmaPoints(fullCloses, 20).slice(offset);
  const ema50All = computeEmaPoints(fullCloses, 50).slice(offset);
  const stepW = plotWidth / visibleCandles.length;

  const drawEmaLine = (pts: Array<number | null>, color: string) => {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    let started = false;
    for (let i = 0; i < pts.length; i++) {
      const val = pts[i];
      if (val === null || !Number.isFinite(val)) continue;
      const x = plotLeft + (i + 0.5) * stepW;
      const y = priceToY(val);
      if (!started) {
        ctx.moveTo(x, y);
        started = true;
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  };

  drawEmaLine(ema50All, 'rgba(212, 175, 55, 0.85)');
  drawEmaLine(ema20All, 'rgba(56, 189, 248, 0.9)');

  // Render OHLC Candlesticks
  const bodyW = Math.max(3, Math.min(13, stepW * 0.66));
  for (let i = 0; i < visibleCandles.length; i++) {
    const c = visibleCandles[i];
    const xCenter = plotLeft + (i + 0.5) * stepW;
    const isBull = c.close >= c.open;
    const candleColor = isBull ? '#10B981' : '#EF4444';

    const yHigh = priceToY(c.high);
    const yLow = priceToY(c.low);
    const yOpen = priceToY(c.open);
    const yClose = priceToY(c.close);

    // Wick
    ctx.strokeStyle = candleColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(xCenter, yHigh);
    ctx.lineTo(xCenter, yLow);
    ctx.stroke();

    // Body
    const bodyTop = Math.min(yOpen, yClose);
    const bodyHeight = Math.max(2, Math.abs(yClose - yOpen));
    ctx.fillStyle = candleColor;
    ctx.fillRect(xCenter - bodyW / 2, bodyTop, bodyW, bodyHeight);
  }

  // EMA Key Tag inside chart top-left
  ctx.save();
  ctx.font = '700 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#38BDF8';
  ctx.fillText('— EMA 20', plotLeft + 8, geom.chartAreaTop + 34);
  ctx.fillStyle = '#D4AF37';
  ctx.fillText('— EMA 50', plotLeft + 86, geom.chartAreaTop + 34);
  ctx.restore();

  return canvas.toDataURL('image/png');
}
