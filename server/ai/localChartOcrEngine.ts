import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import Tesseract from 'tesseract.js';
import type {
  AssetCategory,
  DetectedSourcePlatform,
  ExtractedChartIntelligence,
  PlatformProfileType,
  RecognitionFieldState,
  TrendDirection,
} from '../../src/types/chartAnalyst';

interface OcrWordItem {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
}

interface RegionOcrResult {
  regionName: string;
  text: string;
  confidence: number;
  words: OcrWordItem[];
  scaleFactor: number;
  cropBox: { left: number; top: number; width: number; height: number };
}

interface PixelGeometryScan {
  width: number;
  height: number;
  format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
  aspectRatio: number;
  isMobileAspect: boolean;
  chartTheme: 'dark' | 'light' | 'unknown';
  hasTopToolbar: boolean;
  hasLeftToolbar: boolean;
  hasRightPriceAxis: boolean;
  hasLeftPriceAxis: boolean;
  hasBottomBar: boolean;
  hasSubPaneDivider: boolean;
  subPaneDividerY: number | null;
  binanceAccentScore: number;
  mtClassicGreenBlackScore: number;
  tvDarkNavyScore: number;
  isLikelyChart: boolean;
  candleScore: number;
  clarity: 'high' | 'medium' | 'low' | 'unreadable';
  plotBounds: { left: number; top: number; right: number; bottom: number };
  detectedCandleColumns: number;
  activeColumnsRatio: number;
  bullishPixelRatio: number;
  bearishPixelRatio: number;
  visibleHighPx: number | null;
  visibleLowPx: number | null;
  swingHighYsPx: number[];
  swingLowYsPx: number[];
  visualDirection: TrendDirection | null;
  directionConfidence: number;
  highlightedAxisBadgeY: number | null;
  validationIssueAr: string | null;
}

const TESSDATA_DIR = path.resolve(process.cwd(), 'src', 'data', 'tessdata');
const TESSDATA_GZ = path.join(TESSDATA_DIR, 'eng.traineddata.gz');
const TESSDATA_CDN =
  'https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz';

interface ManagedWorker {
  worker: Tesseract.Worker;
  busy: boolean;
}

const workerPool: ManagedWorker[] = [];
const MAX_OCR_WORKERS = 2;
let tessdataInitPromise: Promise<boolean> | null = null;
const waitQueue: Array<(mw: ManagedWorker) => void> = [];

async function ensureLocalTessdata(): Promise<boolean> {
  if (fs.existsSync(TESSDATA_GZ) && fs.statSync(TESSDATA_GZ).size > 500_000) {
    return true;
  }
  if (tessdataInitPromise) return tessdataInitPromise;

  tessdataInitPromise = (async () => {
    try {
      fs.mkdirSync(TESSDATA_DIR, { recursive: true });
      const res = await fetch(TESSDATA_CDN);
      if (!res.ok) return false;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 500_000) return false;
      const tmpPath = `${TESSDATA_GZ}.tmp_${process.pid}`;
      fs.writeFileSync(tmpPath, buf);
      fs.renameSync(tmpPath, TESSDATA_GZ);
      return true;
    } catch {
      return fs.existsSync(TESSDATA_GZ);
    } finally {
      tessdataInitPromise = null;
    }
  })();

  return tessdataInitPromise;
}

async function acquireOcrWorker(): Promise<ManagedWorker | null> {
  const free = workerPool.find((w) => !w.busy);
  if (free) {
    free.busy = true;
    return free;
  }

  if (workerPool.length < MAX_OCR_WORKERS) {
    const hasLocal = await ensureLocalTessdata();
    try {
      const worker = await Tesseract.createWorker(
        'eng',
        1,
        hasLocal
          ? { langPath: TESSDATA_DIR, cachePath: TESSDATA_DIR, gzip: true }
          : { cachePath: TESSDATA_DIR }
      );
      const managed: ManagedWorker = { worker, busy: true };
      workerPool.push(managed);
      return managed;
    } catch {
      return null;
    }
  }

  return new Promise<ManagedWorker>((resolve) => {
    waitQueue.push(resolve);
  });
}

function releaseOcrWorker(mw: ManagedWorker): void {
  const next = waitQueue.shift();
  if (next) {
    next(mw);
  } else {
    mw.busy = false;
  }
}

async function runTesseractOnBuffer(
  pngBuffer: Buffer,
  regionName: string,
  scaleFactor: number,
  cropBox: { left: number; top: number; width: number; height: number }
): Promise<RegionOcrResult> {
  const mw = await acquireOcrWorker();
  if (!mw) {
    return { regionName, text: '', confidence: 0, words: [], scaleFactor, cropBox };
  }
  try {
    const ret = await mw.worker.recognize(pngBuffer, {}, { blocks: true });
    const text = String(ret?.data?.text || '').trim();
    const confidence = Number.isFinite(ret?.data?.confidence) ? Math.round(ret.data.confidence) : 0;
    const blocks: any[] = Array.isArray(ret?.data?.blocks) ? ret.data.blocks : [];
    const words: OcrWordItem[] = [];

    for (const b of blocks) {
      for (const p of b?.paragraphs || []) {
        for (const l of p?.lines || []) {
          for (const w of l?.words || []) {
            const wText = String(w?.text || '').trim();
            if (!wText) continue;
            const bx = w?.bbox || { x0: 0, y0: 0, x1: 0, y1: 0 };
            words.push({
              text: wText,
              confidence: Number.isFinite(w?.confidence) ? Math.round(w.confidence) : confidence,
              bbox: {
                x0: cropBox.left + Math.round((bx.x0 || 0) / scaleFactor),
                y0: cropBox.top + Math.round((bx.y0 || 0) / scaleFactor),
                x1: cropBox.left + Math.round((bx.x1 || 0) / scaleFactor),
                y1: cropBox.top + Math.round((bx.y1 || 0) / scaleFactor),
              },
            });
          }
        }
      }
    }

    return { regionName, text, confidence, words, scaleFactor, cropBox };
  } catch {
    return { regionName, text: '', confidence: 0, words: [], scaleFactor, cropBox };
  } finally {
    releaseOcrWorker(mw);
  }
}

async function preprocessCropForOcr(
  imgBuffer: Buffer,
  fullW: number,
  fullH: number,
  box: { left: number; top: number; width: number; height: number },
  options?: {
    extremeContrastWatermark?: boolean;
    minTargetHeight?: number;
    forceNormalPolarity?: boolean;
    format?: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN';
    suppressNoise?: boolean;
  }
): Promise<{ buffer: Buffer; scaleFactor: number; clampedBox: { left: number; top: number; width: number; height: number } } | null> {
  const left = Math.max(0, Math.min(fullW - 8, Math.round(box.left)));
  const top = Math.max(0, Math.min(fullH - 8, Math.round(box.top)));
  const width = Math.max(8, Math.min(fullW - left, Math.round(box.width)));
  const height = Math.max(8, Math.min(fullH - top, Math.round(box.height)));
  if (width < 12 || height < 10) return null;

  try {
    const rawStats = await sharp(imgBuffer)
      .extract({ left, top, width, height })
      .stats();
    const rMean = rawStats.channels[0]?.mean ?? 128;
    const gMean = rawStats.channels[1]?.mean ?? rMean;
    const bMean = rawStats.channels[2]?.mean ?? rMean;
    const meanLum = 0.299 * rMean + 0.587 * gMean + 0.114 * bMean;
    const isDarkRegion = meanLum < 134;

    const minH = options?.minTargetHeight || 220;
    let scale = Math.max(1.8, Math.min(3.4, minH / Math.max(1, height)));
    if (width * scale > 2600) {
      scale = Math.max(1.0, 2600 / width);
    }
    const targetW = Math.max(24, Math.round(width * scale));
    const targetH = Math.max(20, Math.round(height * scale));

    if (options?.extremeContrastWatermark) {
      // Band-pass watermark extractor: isolate subtle monochrome watermark strokes behind candlesticks & gridlines
      const { data: rawRgb, info } = await sharp(imgBuffer)
        .extract({ left, top, width, height })
        .flatten({ background: isDarkRegion ? '#10141E' : '#FFFFFF' })
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = info.width;
      const h = info.height;
      const hist = new Uint32Array(256);
      const pxCount = w * h;
      for (let i = 0; i < rawRgb.length; i += 3) {
        const lum = Math.round(0.299 * rawRgb[i] + 0.587 * rawRgb[i + 1] + 0.114 * rawRgb[i + 2]);
        hist[Math.max(0, Math.min(255, lum))]++;
      }
      let bgModeLum = isDarkRegion ? 20 : 245;
      let maxBucket = 0;
      for (let l = 0; l < 256; l++) {
        if (hist[l] > maxBucket) {
          maxBucket = hist[l];
          bgModeLum = l;
        }
      }

      const rawMask = new Uint8Array(pxCount);
      for (let p = 0; p < pxCount; p++) {
        const i = p * 3;
        const r = rawRgb[i];
        const g = rawRgb[i + 1];
        const b = rawRgb[i + 2];
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const diff = Math.abs(lum - bgModeLum);
        if (diff >= 7 && diff <= 56 && chroma < 42) {
          rawMask[p] = 1;
        }
      }

      // Step 1: Strip 1px-2px horizontal/vertical chart gridlines via 3x3 structural density opening
      const opened = new Uint8Array(pxCount);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const idx = y * w + x;
          if (!rawMask[idx]) continue;
          let neighbors = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              neighbors += rawMask[(y + dy) * w + (x + dx)];
            }
          }
          const hasVertThickness = rawMask[(y - 1) * w + x] + rawMask[(y + 1) * w + x] >= 1;
          const hasHorizThickness = rawMask[y * w + (x - 1)] + rawMask[y * w + (x + 1)] >= 1;
          if (neighbors >= 5 && hasVertThickness && hasHorizThickness) {
            opened[idx] = 1;
          }
        }
      }

      // Step 2: Radius-2 morphological closing to bridge thin candle-wick gaps across watermark glyphs
      const dilated = new Uint8Array(pxCount);
      const rad = 2;
      for (let y = rad; y < h - rad; y++) {
        for (let x = rad; x < w - rad; x++) {
          let hit = 0;
          for (let dy = -rad; dy <= rad && !hit; dy++) {
            const rowOff = (y + dy) * w;
            for (let dx = -rad; dx <= rad; dx++) {
              if (opened[rowOff + x + dx]) {
                hit = 1;
                break;
              }
            }
          }
          dilated[y * w + x] = hit;
        }
      }

      const grayMask = Buffer.alloc(pxCount, 255);
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          let all = 1;
          for (let dy = -1; dy <= 1 && all; dy++) {
            const rowOff = (y + dy) * w;
            for (let dx = -1; dx <= 1; dx++) {
              if (!dilated[rowOff + x + dx]) {
                all = 0;
                break;
              }
            }
          }
          if (all) grayMask[y * w + x] = 0;
        }
      }

      // Watermark fonts are already 40-85px tall; scale near 0.85x-1.0x so glyphs sit in LSTM's ~40px sweet spot
      const wmScale = w > 720 ? 0.8 : w < 380 ? 1.25 : 0.95;
      const wmW = Math.max(60, Math.round(w * wmScale));
      const wmH = Math.max(40, Math.round(h * wmScale));

      const outBuf = await sharp(grayMask, {
        raw: { width: w, height: h, channels: 1 },
      })
        .resize({ width: wmW, height: wmH, kernel: sharp.kernel.lanczos3 })
        .threshold(175)
        .extend({
          top: 24,
          bottom: 24,
          left: 24,
          right: 24,
          background: { r: 255, g: 255, b: 255 },
        })
        .withMetadata({ density: 300 })
        .png({ compressionLevel: 4 })
        .toBuffer();

      return {
        buffer: outBuf,
        scaleFactor: wmScale,
        clampedBox: { left, top, width, height },
      };
    }

    let pipe = sharp(imgBuffer)
      .extract({ left, top, width, height })
      .flatten({ background: isDarkRegion ? '#10141E' : '#FFFFFF' });

    if (options?.suppressNoise || (options?.format === 'JPEG' && !options?.extremeContrastWatermark)) {
      pipe = pipe.median(3);
    }

    if (isDarkRegion && !options?.forceNormalPolarity) {
      pipe = pipe.negate({ alpha: false });
    }

    pipe = pipe
      .grayscale()
      .resize({ width: targetW, height: targetH, kernel: sharp.kernel.lanczos3 })
      .normalise({ lower: 1, upper: 99 })
      .linear(1.28, -18);

    const outBuf = await pipe
      .sharpen({ sigma: 1.1 })
      .withMetadata({ density: 300 })
      .png({ compressionLevel: 4 })
      .toBuffer();
    return {
      buffer: outBuf,
      scaleFactor: targetW / width,
      clampedBox: { left, top, width, height },
    };
  } catch {
    return null;
  }
}

async function scanChartPixelsAndGeometry(imgBuffer: Buffer): Promise<PixelGeometryScan | null> {
  try {
    const meta = await sharp(imgBuffer).metadata();
    const origW = meta.width || 0;
    const origH = meta.height || 0;
    const fmtUpper = String(meta.format || '').toUpperCase();
    const format: 'PNG' | 'JPEG' | 'WEBP' | 'UNKNOWN' =
      fmtUpper === 'PNG'
        ? 'PNG'
        : fmtUpper === 'JPEG' || fmtUpper === 'JPG'
        ? 'JPEG'
        : fmtUpper === 'WEBP'
        ? 'WEBP'
        : 'UNKNOWN';

    if (!origW || !origH || origW < 280 || origH < 200) {
      return null;
    }

    const sampleW = Math.min(origW, 960);
    const scaleX = origW / sampleW;
    const { data, info } = await sharp(imgBuffer)
      .flatten({ background: '#131722' })
      .ensureAlpha()
      .resize({ width: sampleW, withoutEnlargement: true })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const cw = info.width;
    const ch = info.height;
    const scaleY = origH / ch;

    const topStripH = Math.max(12, Math.round(ch * 0.068));
    const bottomStripY = Math.min(ch - 8, Math.round(ch * 0.89));
    const leftToolbarW = Math.max(10, Math.round(cw * 0.048));
    const leftAxisW = Math.max(18, Math.round(cw * 0.11));
    const rightAxisX = Math.min(cw - 14, Math.round(cw * 0.875));

    let lumSum = 0;
    let lumSqSum = 0;
    let edgeSum = 0;
    let edgeCount = 0;
    let sharpEdgeHits = 0;
    let topEdges = 0;
    let topCount = 0;
    let leftToolEdges = 0;
    let leftToolCount = 0;
    let rightAxisEdges = 0;
    let rightAxisCount = 0;
    let rightAxisCandles = 0;
    let leftAxisEdges = 0;
    let leftAxisCount = 0;
    let leftAxisCandles = 0;
    let bottomEdges = 0;
    let bottomCount = 0;

    let bullPixels = 0;
    let bearPixels = 0;
    let binanceGoldPixels = 0;
    let mtLimeOnBlackPixels = 0;
    let tvDarkNavyPixels = 0;

    for (let y = 1; y < ch - 1; y++) {
      for (let x = 1; x < cw - 1; x++) {
        const idx = (y * cw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;

        lumSum += lum;
        lumSqSum += lum * lum;

        const rIdx = (y * cw + (x + 1)) * 4;
        const dIdx = ((y + 1) * cw + x) * 4;
        const rLum = 0.299 * data[rIdx] + 0.587 * data[rIdx + 1] + 0.114 * data[rIdx + 2];
        const dLum = 0.299 * data[dIdx] + 0.587 * data[dIdx + 1] + 0.114 * data[dIdx + 2];
        const edge = Math.abs(lum - rLum) + Math.abs(lum - dLum);

        if ((x & 1) === 0 && (y & 1) === 0) {
          edgeSum += edge;
          edgeCount++;
          if (edge >= 24) sharpEdgeHits++;
        }

        const isBull =
          (g > r + 15 && g > b + 6 && g > 62) ||
          (b > r + 25 && g > r + 25 && g >= 120 && Math.abs(g - b) < 65);
        const isBear = r > g + 18 && r > b + 12 && r > 72;

        if (isBull) bullPixels++;
        if (isBear) bearPixels++;

        if (r > 205 && g > 155 && g < 215 && b < 55 && y < ch * 0.22) {
          binanceGoldPixels++;
        }
        if (g > 210 && r < 45 && b < 45) {
          mtLimeOnBlackPixels++;
        }
        if (r >= 14 && r <= 28 && g >= 18 && g <= 34 && b >= 28 && b <= 48) {
          tvDarkNavyPixels++;
        }

        if (y < topStripH) {
          topEdges += edge;
          topCount++;
        } else if (y >= bottomStripY) {
          bottomEdges += edge;
          bottomCount++;
        } else {
          if (x < leftToolbarW) {
            leftToolEdges += edge;
            leftToolCount++;
          }
          if (x < leftAxisW) {
            leftAxisEdges += edge;
            leftAxisCount++;
            if (isBull || isBear) leftAxisCandles++;
          }
          if (x >= rightAxisX) {
            rightAxisEdges += edge;
            rightAxisCount++;
            if (isBull || isBear) rightAxisCandles++;
          }
        }
      }
    }

    const totalPx = Math.max(1, (cw - 2) * (ch - 2));
    const meanLum = lumSum / totalPx;
    const variance = Math.max(0, lumSqSum / totalPx - meanLum * meanLum);
    const stdDev = Math.sqrt(variance);
    const meanEdge = edgeSum / Math.max(1, edgeCount);
    const sharpEdgeRatio = sharpEdgeHits / Math.max(1, edgeCount);
    const isMonochrome = (bullPixels + bearPixels) / totalPx < 0.0008;

    const chartTheme: 'dark' | 'light' | 'unknown' =
      meanLum < 120 ? 'dark' : meanLum > 165 ? 'light' : 'unknown';

    const topEdgeMean = topEdges / Math.max(1, topCount);
    const leftToolMean = leftToolEdges / Math.max(1, leftToolCount);
    const rightAxisMean = rightAxisEdges / Math.max(1, rightAxisCount);
    const leftAxisMean = leftAxisEdges / Math.max(1, leftAxisCount);
    const bottomEdgeMean = bottomEdges / Math.max(1, bottomCount);

    const hasRightPriceAxis =
      rightAxisMean >= 1.4 && rightAxisCandles / Math.max(1, rightAxisCount) < 0.04;
    const hasLeftPriceAxis =
      !hasRightPriceAxis &&
      leftAxisMean >= 1.4 &&
      leftAxisCandles / Math.max(1, leftAxisCount) < 0.04;
    const hasTopToolbar = topEdgeMean >= 1.2;
    const hasLeftToolbar = leftToolMean >= 1.6 && leftAxisCandles / Math.max(1, leftAxisCount) < 0.025;
    const hasBottomBar = bottomEdgeMean >= 1.0;

    // Detect horizontal sub-pane divider (e.g. Volume / RSI / MACD oscillator pane between 55% and 85% Y)
    let hasSubPaneDivider = false;
    let subPaneDividerY: number | null = null;
    const plotSampleLeft = hasLeftToolbar ? leftToolbarW + 4 : hasLeftPriceAxis ? leftAxisW : 8;
    const plotSampleRight = hasRightPriceAxis ? rightAxisX - 4 : cw - 8;
    const plotW = Math.max(20, plotSampleRight - plotSampleLeft);
    for (let y = Math.round(ch * 0.55); y < Math.round(ch * 0.85); y++) {
      let lineHits = 0;
      for (let x = plotSampleLeft; x < plotSampleRight; x += 2) {
        const idx = (y * cw + x) * 4;
        const upIdx = ((y - 1) * cw + x) * 4;
        const lum = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
        const upLum = 0.299 * data[upIdx] + 0.587 * data[upIdx + 1] + 0.114 * data[upIdx + 2];
        if (Math.abs(lum - upLum) >= 12) lineHits++;
      }
      if (lineHits / (plotW / 2) >= 0.65) {
        hasSubPaneDivider = true;
        subPaneDividerY = Math.round(y * scaleY);
        break;
      }
    }

    // Scan candlestick columns inside main plot bounds
    const plotTopSample = hasTopToolbar ? topStripH + 4 : 6;
    const plotBottomSample = hasBottomBar ? bottomStripY - 4 : ch - 6;
    const colHighs = new Int32Array(plotW).fill(ch + 1);
    const colLows = new Int32Array(plotW).fill(-1);
    const colHits = new Uint16Array(plotW);

    for (let x = plotSampleLeft; x < plotSampleRight; x++) {
      const col = x - plotSampleLeft;
      for (let y = plotTopSample; y < plotBottomSample; y++) {
        const idx = (y * cw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const isBull =
          (g > r + 15 && g > b + 6 && g > 62) ||
          (b > r + 25 && g > r + 25 && g >= 120 && Math.abs(g - b) < 65);
        const isBear = r > g + 18 && r > b + 12 && r > 72;

        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        const isDarkCandle = (chartTheme === 'light' || meanLum > 165) && (meanLum - lum > 45);
        const isLightCandle = (chartTheme === 'dark' || meanLum < 90) && (lum - meanLum > 45);
        const isMonoCandle = isMonochrome && (isDarkCandle || isLightCandle);

        if (isBull || isBear || isMonoCandle) {
          colHits[col]++;
          if (y < colHighs[col]) colHighs[col] = y;
          if (y > colLows[col]) colLows[col] = y;
        }
      }
    }

    let activeCols = 0;
    let globalMinY = ch + 1;
    let globalMaxY = -1;
    const validColCenters: Array<{ col: number; midY: number; highY: number; lowY: number }> = [];

    for (let c = 0; c < plotW; c++) {
      if (colHits[c] >= 3 && colLows[c] >= colHighs[c]) {
        activeCols++;
        if (colHighs[c] < globalMinY) globalMinY = colHighs[c];
        if (colLows[c] > globalMaxY) globalMaxY = colLows[c];
        validColCenters.push({
          col: c,
          midY: (colHighs[c] + colLows[c]) * 0.5,
          highY: colHighs[c],
          lowY: colLows[c],
        });
      }
    }

    // Count distinct candlestick bodies (contiguous runs of active columns)
    let candleRunCount = 0;
    let inRun = false;
    for (let c = 0; c < plotW; c++) {
      if (colHits[c] >= 3) {
        if (!inRun) {
          candleRunCount++;
          inRun = true;
        }
      } else {
        inRun = false;
      }
    }

    const activeColumnsRatio = Number((activeCols / Math.max(1, plotW)).toFixed(3));
    const totalColorCandles = Math.max(1, bullPixels + bearPixels);
    const bullishPixelRatio =
      bullPixels + bearPixels >= 20 ? Number((bullPixels / totalColorCandles).toFixed(3)) : 0;
    const bearishPixelRatio =
      bullPixels + bearPixels >= 20 ? Number((bearPixels / totalColorCandles).toFixed(3)) : 0;

    // Visual chart direction from left-third vs right-third candle Y centroids (smaller Y = higher price!)
    let visualDirection: TrendDirection | null = null;
    let directionConfidence = 0;
    if (validColCenters.length >= 12 && globalMaxY > globalMinY + 12) {
      const third = Math.max(4, Math.floor(validColCenters.length / 3));
      const leftAvgY =
        validColCenters.slice(0, third).reduce((s, v) => s + v.midY, 0) / third;
      const rightAvgY =
        validColCenters.slice(-third).reduce((s, v) => s + v.midY, 0) / third;
      const verticalSpan = Math.max(20, globalMaxY - globalMinY);
      const normDelta = (leftAvgY - rightAvgY) / verticalSpan; // positive = price rose (smaller Y on right)

      if (normDelta >= 0.09) {
        visualDirection = 'bullish';
        directionConfidence = Math.min(89, Math.round(58 + Math.min(0.5, normDelta) * 62));
      } else if (normDelta <= -0.09) {
        visualDirection = 'bearish';
        directionConfidence = Math.min(89, Math.round(58 + Math.min(0.5, Math.abs(normDelta)) * 62));
      } else {
        visualDirection = 'sideways';
        directionConfidence = 66;
      }
    }

    // Swing High & Swing Low pixel Y detection across buckets
    const swingHighYsPx: number[] = [];
    const swingLowYsPx: number[] = [];
    if (validColCenters.length >= 15) {
      const bucketSize = Math.max(4, Math.floor(validColCenters.length / 10));
      const bucketHighs: number[] = [];
      const bucketLows: number[] = [];
      for (let i = 0; i < validColCenters.length; i += bucketSize) {
        const slice = validColCenters.slice(i, i + bucketSize);
        if (!slice.length) continue;
        bucketHighs.push(Math.min(...slice.map((s) => s.highY)));
        bucketLows.push(Math.max(...slice.map((s) => s.lowY)));
      }
      for (let i = 0; i < bucketHighs.length; i++) {
        const prev = i > 0 ? bucketHighs[i - 1] : Infinity;
        const next = i + 1 < bucketHighs.length ? bucketHighs[i + 1] : Infinity;
        if (bucketHighs[i] <= prev && bucketHighs[i] <= next) {
          swingHighYsPx.push(Math.round(bucketHighs[i] * scaleY));
        }
      }
      for (let i = 0; i < bucketLows.length; i++) {
        const prev = i > 0 ? bucketLows[i - 1] : -Infinity;
        const next = i + 1 < bucketLows.length ? bucketLows[i + 1] : -Infinity;
        if (bucketLows[i] >= prev && bucketLows[i] >= next) {
          swingLowYsPx.push(Math.round(bucketLows[i] * scaleY));
        }
      }
    }

    // Detect highlighted live-price badge Y on the price axis
    let highlightedAxisBadgeY: number | null = null;
    if (hasRightPriceAxis || hasLeftPriceAxis) {
      const axStart = hasRightPriceAxis ? rightAxisX : 2;
      const axEnd = hasRightPriceAxis ? cw - 2 : leftAxisW;
      let bestRowScore = 0;
      let bestRowY = -1;

      for (let y = plotTopSample + 4; y < plotBottomSample - 4; y++) {
        let satHits = 0;
        let invertedHits = 0;
        const rowLen = Math.max(1, axEnd - axStart);
        for (let x = axStart; x < axEnd; x++) {
          const idx = (y * cw + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const maxC = Math.max(r, g, b);
          const minC = Math.min(r, g, b);
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          if (maxC - minC >= 42 && maxC >= 95) satHits++;
          if (chartTheme === 'dark' && lum >= 195) invertedHits++;
          if (chartTheme === 'light' && lum <= 55) invertedHits++;
        }
        const score = (satHits * 1.4 + invertedHits) / rowLen;
        if (score > bestRowScore && score >= 0.26) {
          bestRowScore = score;
          bestRowY = y;
        }
      }
      if (bestRowY > 0) {
        highlightedAxisBadgeY = Math.round(bestRowY * scaleY);
      }
    }

    // Overall chart likelihood & candle clarity score
    const coloredRatio = (bullPixels + bearPixels) / totalPx;
    let rawScore = 0.2;
    if (stdDev >= 4.5) rawScore += 0.2;
    if (meanEdge >= 1.1) rawScore += 0.18;
    if (coloredRatio >= 0.0012 && coloredRatio <= 0.42) rawScore += 0.24;
    else if (stdDev >= 14 && meanEdge >= 4.5 && activeColumnsRatio >= 0.06 && (hasRightPriceAxis || hasLeftPriceAxis)) rawScore += 0.16;
    if (candleRunCount >= 5 && activeColumnsRatio >= 0.04 && activeColumnsRatio <= 0.96) rawScore += 0.12;
    if (hasRightPriceAxis || hasLeftPriceAxis) rawScore += 0.06;

    const candleScore = Number(Math.min(0.97, Math.max(0.08, rawScore)).toFixed(2));
    const hasDetectedAxis = hasRightPriceAxis || hasLeftPriceAxis;
    const isLikelyChart =
      candleScore >= 0.36 &&
      stdDev >= 4.0 &&
      meanEdge >= 0.9 &&
      sharpEdgeRatio >= 0.003 &&
      candleRunCount >= 5 &&
      (
        (coloredRatio >= 0.0012 && activeColumnsRatio >= 0.04) ||
        (hasDetectedAxis && isMonochrome && activeColumnsRatio >= 0.04)
      );
    const clarity: 'high' | 'medium' | 'low' | 'unreadable' = !isLikelyChart
      ? 'unreadable'
      : candleScore >= 0.72
      ? 'high'
      : candleScore >= 0.48
      ? 'medium'
      : 'low';

    const aspectRatio = Number((origW / Math.max(1, origH)).toFixed(2));
    const isMobileAspect = aspectRatio < 0.92 || (origW <= 620 && aspectRatio < 1.15);

    return {
      width: origW,
      height: origH,
      format,
      aspectRatio,
      isMobileAspect,
      chartTheme,
      hasTopToolbar,
      hasLeftToolbar,
      hasRightPriceAxis,
      hasLeftPriceAxis,
      hasBottomBar,
      hasSubPaneDivider,
      subPaneDividerY,
      binanceAccentScore: binanceGoldPixels,
      mtClassicGreenBlackScore: mtLimeOnBlackPixels,
      tvDarkNavyScore: Number((tvDarkNavyPixels / totalPx).toFixed(3)),
      isLikelyChart,
      candleScore,
      clarity,
      plotBounds: {
        left: Math.round(plotSampleLeft * scaleX),
        top: Math.round(plotTopSample * scaleY),
        right: Math.round(plotSampleRight * scaleX),
        bottom: Math.round(plotBottomSample * scaleY),
      },
      detectedCandleColumns: candleRunCount,
      activeColumnsRatio,
      bullishPixelRatio,
      bearishPixelRatio,
      visibleHighPx: globalMinY <= ch ? Math.round(globalMinY * scaleY) : null,
      visibleLowPx: globalMaxY >= 0 ? Math.round(globalMaxY * scaleY) : null,
      swingHighYsPx,
      swingLowYsPx,
      visualDirection,
      directionConfidence,
      highlightedAxisBadgeY,
      validationIssueAr: isLikelyChart
        ? null
        : 'الصورة المرفوعة لا تظهر هيكل شارت مالي واضح بالشموع والمحاور السعرية. لم يتم خصم أي توكن.',
    };
  } catch {
    return null;
  }
}

interface SymbolCatalogItem {
  canonical: string;
  assetNameAr: string;
  category: AssetCategory;
  exactRegexes: RegExp[];
  titleRegexes?: RegExp[];
  fuzzyRegexes?: RegExp[];
}

const BROKER_SUFFIX_REGEX_STR =
  '(?:[._\\-#]?(?:m|c|pro|raw|ecn|std|vip|zero|cent|cash|a|micro)|#|!)?';
const SYMBOL_END_BOUNDARY =
  '(?=\\b|[,\\s\\-–—/·•:;]|$)';

const SYMBOL_CATALOG: SymbolCatalogItem[] = [
  {
    canonical: 'XAU/USD',
    assetNameAr: 'الذهب الفوري مقابل الدولار الأمريكي (XAU/USD)',
    category: 'gold_metal',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?XAU\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      new RegExp('\\b(?:TVC|OANDA|FOREXCOM|PEPPERSTONE|ICMARKETS|FXCM|EXNESS)\\s*:\\s*GOLD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\b(?:GC1!|GC=F)\b/i,
      new RegExp('\\bGOLD(?:[._\\-#]?(?:m|c|pro|raw|ecn|std|vip|zero|cent|cash|a|micro)|#|!)' + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bGOLD\s+SPOT\b/i,
      /\bSPOT\s+GOLD\b/i,
      /\bGOLD\s*[/·•\-]\s*U\.?S\.?\s*DOLLAR\b/i,
      /\bGOLD\s+VS\s+US\s+DOLLAR\b/i,
      new RegExp('\\bXAUUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bGOLD\b(?=.*(?:OANDA|FOREX|TVC|USD|SPOT|15M|1H|4H|1D|D1|H1|H4|M15|M5|M30|DAILY|WEEKLY|MONTHLY))/i,
    ],
    fuzzyRegexes: [
      new RegExp('\\bXAU[U0O][S5][D0OP]' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bX[A4LRH]UU[S5][D0OP]\b/i,
      /\bXAU\s*U[S5]D\b/i,
    ],
  },
  {
    canonical: 'XAG/USD',
    assetNameAr: 'الفضة الفورية مقابل الدولار الأمريكي (XAG/USD)',
    category: 'gold_metal',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?XAG\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\b(?:SI1!|SI=F)\b/i,
      new RegExp('\\bSILVER(?:[._\\-#]?(?:m|c|pro|raw|ecn|std|vip|zero|cent|cash|a|micro)|#|!)' + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bSILVER\s+SPOT\b/i,
      /\bSILVER\s*[/·•\-]\s*U\.?S\.?\s*DOLLAR\b/i,
      new RegExp('\\bXAGUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\bXAG[U0O][S5]D' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bX[A4LRH]GU[S5][D0OP]\b/i,
    ],
  },
  {
    canonical: 'PAXG/USD',
    assetNameAr: 'ذهب باكس الرقمي (PAXG/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\bPAXG\\s*[/·•\\-_]?\\s*USD[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'BTC/USD',
    assetNameAr: 'بيتكوين مقابل الدولار (BTC/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:BTC|XBT)\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bBTCUSD(?:T)?\.?P\b/i,
    ],
    titleRegexes: [
      /\bBITCOIN\s*[/·•\-]\s*(?:TETHER(?:US)?|U\.?S\.?\s*DOLLAR|USD[T]?)\b/i,
      new RegExp('\\bBTCUSD[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\b[B8]TCU[S5]D[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'ETH/USD',
    assetNameAr: 'إيثيريوم مقابل الدولار (ETH/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?ETH\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bETHUSD(?:T)?\.?P\b/i,
    ],
    titleRegexes: [
      /\bETHEREUM\s*[/·•\-]\s*(?:TETHER(?:US)?|U\.?S\.?\s*DOLLAR|USD[T]?)\b/i,
      new RegExp('\\bETHUSD[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\bETHU[S5]D[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'SOL/USD',
    assetNameAr: 'سولانا مقابل الدولار (SOL/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?SOL\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\bSOLUSD(?:T)?\.?P\b/i,
    ],
    titleRegexes: [
      /\bSOLANA\s*[/·•\-]\s*(?:TETHER(?:US)?|U\.?S\.?\s*DOLLAR|USD[T]?)\b/i,
      new RegExp('\\bSOLUSD[T]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'BNB/USD',
    assetNameAr: 'عملة بينانس مقابل الدولار (BNB/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?BNB\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'XRP/USD',
    assetNameAr: 'ريبل مقابل الدولار (XRP/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?XRP\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'ADA/USD',
    assetNameAr: 'كاردانو مقابل الدولار (ADA/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?ADA\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'DOGE/USD',
    assetNameAr: 'دوجكوين مقابل الدولار (DOGE/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?DOGE\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'AVAX/USD',
    assetNameAr: 'أفالانش مقابل الدولار (AVAX/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?AVAX\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'LINK/USD',
    assetNameAr: 'تشين لينك مقابل الدولار (LINK/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?LINK\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'TON/USD',
    assetNameAr: 'تون كوين مقابل الدولار (TON/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?TON\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'TRX/USD',
    assetNameAr: 'ترون مقابل الدولار (TRX/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?TRX\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'LTC/USD',
    assetNameAr: 'لايتكوين مقابل الدولار (LTC/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?LTC\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'DOT/USD',
    assetNameAr: 'بولكادوت مقابل الدولار (DOT/USD)',
    category: 'crypto',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?DOT\\s*[/·•\\-_]?\\s*USD[TC]?' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'EUR/USD',
    assetNameAr: 'اليورو مقابل الدولار الأمريكي (EUR/USD)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?EUR\\s*[/·•\\-_]?\\s*USD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bEURO\s*[/·•\-]\s*U\.?S\.?\s*DOLLAR\b/i,
      new RegExp('\\bEURUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\bEURU[S5]D' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'GBP/USD',
    assetNameAr: 'الجنيه الإسترليني مقابل الدولار (GBP/USD)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?GBP\\s*[/·•\\-_]?\\s*USD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bBRITISH\s+POUND\s*[/·•\-]\s*U\.?S\.?\s*DOLLAR\b/i,
      new RegExp('\\bGBPUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\b[G6]BPU[S5]D' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'USD/JPY',
    assetNameAr: 'الدولار الأمريكي مقابل الين الياباني (USD/JPY)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?USD\\s*[/·•\\-_]?\\s*JPY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bU\.?S\.?\s*DOLLAR\s*[/·•\-]\s*JAPANESE\s+YEN\b/i,
      new RegExp('\\bUSDJPY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    fuzzyRegexes: [
      new RegExp('\\bU[S5]DJPY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'AUD/USD',
    assetNameAr: 'الدولار الأسترالي مقابل الدولار الأمريكي (AUD/USD)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?AUD\\s*[/·•\\-_]?\\s*USD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bAUSTRALIAN\s+DOLLAR\s*[/·•\-]\s*U\.?S\.?\s*DOLLAR\b/i,
      new RegExp('\\bAUDUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'USD/CAD',
    assetNameAr: 'الدولار الأمريكي مقابل الدولار الكندي (USD/CAD)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?USD\\s*[/·•\\-_]?\\s*CAD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bU\.?S\.?\s*DOLLAR\s*[/·•\-]\s*CANADIAN\s+DOLLAR\b/i,
      new RegExp('\\bUSDCAD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'USD/CHF',
    assetNameAr: 'الدولار الأمريكي مقابل الفرنك السويسري (USD/CHF)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?USD\\s*[/·•\\-_]?\\s*CHF' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      /\bU\.?S\.?\s*DOLLAR\s*[/·•\-]\s*SWISS\s+FRANC\b/i,
      new RegExp('\\bUSDCHF' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'NZD/USD',
    assetNameAr: 'الدولار النيوزيلندي مقابل الدولار الأمريكي (NZD/USD)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?NZD\\s*[/·•\\-_]?\\s*USD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [
      new RegExp('\\bNZDUSD' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'EUR/JPY',
    assetNameAr: 'اليورو مقابل الين الياباني (EUR/JPY)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?EUR\\s*[/·•\\-_]?\\s*JPY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'GBP/JPY',
    assetNameAr: 'الجنيه الإسترليني مقابل الين الياباني (GBP/JPY)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?GBP\\s*[/·•\\-_]?\\s*JPY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'EUR/GBP',
    assetNameAr: 'اليورو مقابل الجنيه الإسترليني (EUR/GBP)',
    category: 'forex',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?EUR\\s*[/·•\\-_]?\\s*GBP' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'NAS100',
    assetNameAr: 'مؤشر ناسداك 100 الأمريكي (NAS100)',
    category: 'indices',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:NAS(?:100)?|USTEC|US100|NDX|NQ1!|NQ=F)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\b(?:US100Cash|NAS100Cash|USTECCash)\b/i,
    ],
    titleRegexes: [
      /\bNASDAQ\s*100\b/i,
      /\bUS\s*TECH\s*100\b/i,
      /\bU\.?S\.?\s*100\b/i,
      new RegExp('\\b(?:NAS100|USTEC|US100)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'SPX500',
    assetNameAr: 'مؤشر ستاندرد آند بورز 500 (SPX500)',
    category: 'indices',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:SPX500|US500|SPX|ES1!|GSPC)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\b(?:US500Cash|SPX500Cash)\b/i,
    ],
    titleRegexes: [
      /\bS\s*&\s*P\s*500\b/i,
      new RegExp('\\b(?:SPX500|US500)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'US30',
    assetNameAr: 'مؤشر داو جونز الصناعي (US30)',
    category: 'indices',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:US30|DJ30|WS30|DJI|YM1!|WALL\\s*STREET\\s*30)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
      /\b(?:US30Cash|DJ30Cash|WS30Cash)\b/i,
    ],
    titleRegexes: [
      /\bDOW\s+JONES\b/i,
      new RegExp('\\b(?:US30|DJ30|WS30)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'DXY',
    assetNameAr: 'مؤشر الدولار الأمريكي (DXY)',
    category: 'indices',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?DXY' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [/\bU\.?S\.?\s*DOLLAR\s+INDEX\b/i],
  },
  {
    canonical: 'USOIL',
    assetNameAr: 'النفط الخام الأمريكي WTI (USOIL)',
    category: 'gold_metal',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:USOIL|WTI|XTIUSD|CL1!|CL=F)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
    titleRegexes: [/\bCRUDE\s+OIL\b/i, /\bLIGHT\s+CRUDE\b/i],
  },
  {
    canonical: 'BRENT',
    assetNameAr: 'خام برنت القياسي (BRENT)',
    category: 'gold_metal',
    exactRegexes: [
      new RegExp('\\b(?:[A-Z0-9]{2,12}:)?(?:UKOIL|BRENT|XBRUSD|BZ1!)' + BROKER_SUFFIX_REGEX_STR + SYMBOL_END_BOUNDARY, 'i'),
    ],
  },
  {
    canonical: 'AAPL',
    assetNameAr: 'سهم أبل (AAPL)',
    category: 'stocks',
    exactRegexes: [/\bAAPL\b/i],
    titleRegexes: [/\bAPPLE\s+INC\b/i],
  },
  {
    canonical: 'NVDA',
    assetNameAr: 'سهم إنفيديا (NVDA)',
    category: 'stocks',
    exactRegexes: [/\bNVDA\b/i],
    titleRegexes: [/\bNVIDIA\s+CORP\b/i],
  },
  {
    canonical: 'TSLA',
    assetNameAr: 'سهم تسلا (TSLA)',
    category: 'stocks',
    exactRegexes: [/\bTSLA\b/i],
    titleRegexes: [/\bTESLA\s+INC\b/i],
  },
  {
    canonical: 'MSFT',
    assetNameAr: 'سهم مايكروسوفت (MSFT)',
    category: 'stocks',
    exactRegexes: [/\bMSFT\b/i],
    titleRegexes: [/\bMICROSOFT\s+CORP\b/i],
  },
  {
    canonical: 'AMZN',
    assetNameAr: 'سهم أمازون (AMZN)',
    category: 'stocks',
    exactRegexes: [/\bAMZN\b/i],
    titleRegexes: [/\bAMAZON\.COM\b/i],
  },
  {
    canonical: 'META',
    assetNameAr: 'سهم ميتا (META)',
    category: 'stocks',
    exactRegexes: [/\bMETA\b(?=.*(?:NASDAQ|INC|PLATFORMS|1D|1H|4H|15M|5M))/i],
    titleRegexes: [/\bMETA\s+PLATFORMS\b/i],
  },
  {
    canonical: 'GOOGL',
    assetNameAr: 'سهم ألفابت جوجل (GOOGL)',
    category: 'stocks',
    exactRegexes: [/\bGOOGL?\b/i],
    titleRegexes: [/\bALPHABET\s+INC\b/i],
  },
];

const KNOWN_FX_CODES = new Set([
  'USD',
  'EUR',
  'GBP',
  'JPY',
  'CHF',
  'CAD',
  'AUD',
  'NZD',
  'EGP',
  'SAR',
  'AED',
  'TRY',
  'CNY',
  'SGD',
  'HKD',
]);

function detectInstrumentFromRegions(regions: RegionOcrResult[], fileName?: string): {
  symbol: string | null;
  assetName: string | null;
  category: AssetCategory;
  confidence: number;
  status: RecognitionFieldState;
  sourceRegion: string;
  rawMatch: string;
} {
  const orderedSources: Array<{ name: string; text: string; weight: number }> = [];
  for (const r of regions) {
    if (r.text) {
      orderedSources.push({
        name: r.regionName,
        text: r.text,
        weight: r.regionName === 'header_top' ? 1.0 : r.regionName === 'bottom_strip' ? 0.94 : 0.86,
      });
    }
  }
  if (fileName && !/^(?:image|screenshot|chart|capture|paste|photo|img|untitled)/i.test(fileName.trim())) {
    orderedSources.push({ name: 'file_name', text: fileName.replace(/[_-]+/g, ' '), weight: 0.84 });
  }

  for (const src of orderedSources) {
    for (const item of SYMBOL_CATALOG) {
      for (const re of item.exactRegexes) {
        const m = src.text.match(re);
        if (m) {
          const conf = Math.min(97, Math.round(93 * src.weight));
          return {
            symbol: item.canonical,
            assetName: item.assetNameAr,
            category: item.category,
            confidence: conf,
            status: conf >= 70 ? 'detected' : 'low_confidence',
            sourceRegion: src.name,
            rawMatch: m[0],
          };
        }
      }
      for (const re of item.titleRegexes || []) {
        const m = src.text.match(re);
        if (m) {
          const conf = Math.min(94, Math.round(89 * src.weight));
          return {
            symbol: item.canonical,
            assetName: item.assetNameAr,
            category: item.category,
            confidence: conf,
            status: conf >= 70 ? 'detected' : 'low_confidence',
            sourceRegion: src.name,
            rawMatch: m[0],
          };
        }
      }
      for (const re of item.fuzzyRegexes || []) {
        const m = src.text.match(re);
        if (m) {
          const conf = Math.min(88, Math.round(84 * src.weight));
          return {
            symbol: item.canonical,
            assetName: item.assetNameAr,
            category: item.category,
            confidence: conf,
            status: conf >= 70 ? 'detected' : 'low_confidence',
            sourceRegion: src.name,
            rawMatch: m[0],
          };
        }
      }
    }

    // Generic 6-letter FX pair or Crypto USDT pair in OCR text
    const cryptoPair = src.text.match(/\b([A-Z]{2,6})\s*[/·•\-]?\s*(USDT|USDC|BUSD)\b/);
    if (cryptoPair && !['TIME', 'OPEN', 'HIGH', 'AUTO'].includes(cryptoPair[1])) {
      const base = cryptoPair[1].toUpperCase();
      const sym = `${base}/USD`;
      const conf = Math.round(86 * src.weight);
      return {
        symbol: sym,
        assetName: `${base} / ${cryptoPair[2].toUpperCase()}`,
        category: 'crypto',
        confidence: conf,
        status: conf >= 70 ? 'detected' : 'low_confidence',
        sourceRegion: src.name,
        rawMatch: cryptoPair[0],
      };
    }

    const fxPair = src.text.match(/\b([A-Z]{3})\s*[/]\s*([A-Z]{3})\b/);
    if (fxPair && KNOWN_FX_CODES.has(fxPair[1]) && KNOWN_FX_CODES.has(fxPair[2]) && fxPair[1] !== fxPair[2]) {
      const sym = `${fxPair[1]}/${fxPair[2]}`;
      const conf = Math.round(88 * src.weight);
      return {
        symbol: sym,
        assetName: sym,
        category: 'forex',
        confidence: conf,
        status: conf >= 70 ? 'detected' : 'low_confidence',
        sourceRegion: src.name,
        rawMatch: fxPair[0],
      };
    }

    const compactFx = src.text.match(
      new RegExp(
        '\\b([A-Z]{3})([A-Z]{3})' +
          BROKER_SUFFIX_REGEX_STR +
          '(?=\\s*[,·•\\-]|\s+(?:M1|M5|M15|M30|H1|H4|D1|W1|MN|Daily|Weekly|Monthly|1m|5m|15m|30m|1h|4h|1D))',
        'i'
      )
    );
    if (compactFx && KNOWN_FX_CODES.has(compactFx[1]) && KNOWN_FX_CODES.has(compactFx[2]) && compactFx[1] !== compactFx[2]) {
      const sym = `${compactFx[1]}/${compactFx[2]}`;
      const conf = Math.round(87 * src.weight);
      return {
        symbol: sym,
        assetName: sym,
        category: 'forex',
        confidence: conf,
        status: conf >= 70 ? 'detected' : 'low_confidence',
        sourceRegion: src.name,
        rawMatch: compactFx[0],
      };
    }
  }

  return {
    symbol: null,
    assetName: null,
    category: 'gold_metal',
    confidence: 0,
    status: 'not_visible',
    sourceRegion: 'none',
    rawMatch: '',
  };
}

function mapRawTfToken(raw: string): { canonical: string; rawLabel: string } | null {
  const s = raw.trim();
  if (!s) return null;
  if (s === '1m' || s === '1') return { canonical: 'M1', rawLabel: s };
  if (s === '3m' || s === '3') return { canonical: 'M5', rawLabel: '3m' };
  if (s === '5m' || s === '5') return { canonical: 'M5', rawLabel: s };
  if (s === '15m' || s === '15') return { canonical: 'M15', rawLabel: s };
  if (s === '30m' || s === '30') return { canonical: 'M30', rawLabel: s };
  if (s === '45m' || s === '45') return { canonical: 'H1', rawLabel: '45m' };
  if (s === '1h' || s === '1H' || s === '60' || s === '60m') return { canonical: 'H1', rawLabel: s };
  if (s === '2h' || s === '2H' || s === '120') return { canonical: 'H4', rawLabel: '2h' };
  if (s === '4h' || s === '4H' || s === '240') return { canonical: 'H4', rawLabel: s };
  if (s === '1M') return { canonical: 'Monthly', rawLabel: '1M' };

  const u = s.toUpperCase();
  if (u === 'M1' || u === '1MIN' || u === '1MINUTE') return { canonical: 'M1', rawLabel: s };
  if (u === 'M5' || u === '5M' || u === '5MIN') return { canonical: 'M5', rawLabel: s };
  if (u === 'M15' || u === '15M' || u === '15MIN') return { canonical: 'M15', rawLabel: s };
  if (u === 'M30' || u === '30M' || u === '30MIN') return { canonical: 'M30', rawLabel: s };
  if (u === 'H1' || u === '1HR') return { canonical: 'H1', rawLabel: s };
  if (u === 'H4' || u === '4HR') return { canonical: 'H4', rawLabel: s };
  if (u === 'D' || u === '1D' || u === 'D1' || u === 'DAILY' || u === 'DAY') return { canonical: 'Daily', rawLabel: s };
  if (u === 'W' || u === '1W' || u === 'W1' || u === 'WEEKLY' || u === 'WK') return { canonical: 'Weekly', rawLabel: s };
  if (u === 'M' || u === 'MN' || u === 'MN1' || u === '1MO' || u === '1MTH' || u === 'MONTHLY') {
    return { canonical: 'Monthly', rawLabel: s };
  }
  return null;
}

async function scoreWordActiveHighlight(
  imgBuffer: Buffer,
  bbox: { x0: number; y0: number; x1: number; y1: number },
  fullW: number,
  fullH: number
): Promise<number> {
  try {
    const pad = 4;
    const left = Math.max(0, Math.min(fullW - 6, bbox.x0 - pad));
    const top = Math.max(0, Math.min(fullH - 6, bbox.y0 - pad));
    const width = Math.max(6, Math.min(fullW - left, bbox.x1 - bbox.x0 + pad * 2));
    const height = Math.max(6, Math.min(fullH - top, bbox.y1 - bbox.y0 + pad * 2));
    const stats = await sharp(imgBuffer).extract({ left, top, width, height }).stats();
    const r = stats.channels[0]?.mean ?? 0;
    const g = stats.channels[1]?.mean ?? 0;
    const b = stats.channels[2]?.mean ?? 0;
    const std = ((stats.channels[0]?.stdev ?? 0) + (stats.channels[1]?.stdev ?? 0) + (stats.channels[2]?.stdev ?? 0)) / 3;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    return chroma * 1.6 + std;
  } catch {
    return 0;
  }
}

async function detectTimeframeFromRegions(
  imgBuffer: Buffer,
  fullW: number,
  fullH: number,
  regions: RegionOcrResult[],
  fileName?: string
): Promise<{
  timeframe: string | null;
  rawLabel: string | null;
  confidence: number;
  status: RecognitionFieldState;
  sourceRegion: string;
}> {
  for (const reg of regions) {
    if (!reg.text) continue;

    if (reg.regionName === 'active_tf_pill') {
      const pillToken = reg.text.replace(/[^A-Za-z0-9]/g, '').trim();
      const mappedPill = mapRawTfToken(pillToken);
      if (mappedPill) {
        return {
          timeframe: mappedPill.canonical,
          rawLabel: mappedPill.rawLabel,
          confidence: Math.max(88, Math.min(96, reg.confidence || 90)),
          status: 'detected',
          sourceRegion: 'active_tf_pill',
        };
      }
    }

    const lines = reg.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    // Priority 1: MT4 / MT5 comma-joined legend: "XAUUSD,H1" or "EURUSD, M15" or watermark "XAUUSD, 15"
    for (const line of lines) {
      const mtMatch = line.match(
        /\b[A-Z0-9/._\-#!]{3,20}\s*,\s*(M1|M5|M15|M30|H1|H4|D1|W1|MN1?|Daily|Weekly|Monthly|1m|5m|15m|30m|1h|4h|1D|1W|1M|1|3|5|15|30|45|60|120|240|D|W)\b/i
      );
      if (mtMatch) {
        const mapped = mapRawTfToken(mtMatch[1]);
        if (mapped) {
          return {
            timeframe: mapped.canonical,
            rawLabel: mapped.rawLabel,
            confidence: 94,
            status: 'detected',
            sourceRegion: reg.regionName,
          };
        }
      }

      // Priority 2: TradingView Legend line: "<Asset/Symbol> · <TF> · <Broker>" (middle dot often OCRs as -, ., :, •)
      const tvLegendMatch = line.match(
        /[·•\-–—:|.]\s*(1m|3m|5m|15m|30m|45m|1h|2h|4h|1H|2H|4H|1D|1W|1M|M1|M5|M15|M30|H1|H4|D1|W1|Daily|Weekly|Monthly|1|3|5|15|30|45|60|120|240|D|W)\s*[·•\-–—:|.]\s*(?:OANDA|FOREXCOM|FXCM|TVC|BINANCE|BYBIT|OKX|COINBASE|PEPPERSTONE|ICMARKETS|EXNESS|CTRADER|KRAKEN|BITSTAMP|CAPITALCOM|VANTAGE|EIGHTCAP|FX_IDC|NASDAQ|NYSE|CME|COMEX|NYMEX|CBOT|[A-Z]{3,12})\b/
      );
      if (tvLegendMatch) {
        const mapped = mapRawTfToken(tvLegendMatch[1]);
        if (mapped) {
          return {
            timeframe: mapped.canonical,
            rawLabel: mapped.rawLabel,
            confidence: 95,
            status: 'detected',
            sourceRegion: reg.regionName,
          };
        }
      }

      // Also "<Symbol> · <ExplicitTF>" even when broker is truncated
      const symSepTf = line.match(
        /\b(?:XAU|XAG|BTC|ETH|SOL|BNB|XRP|EUR|GBP|USD|AUD|NZD|CAD|NAS100|US100|USTEC|SPX500|US500|US30|DJ30|WS30|USOIL|GOLD|SILVER|BITCOIN)[A-Z0-9/\s._\-#!]*?[·•\-–—,|:]\s*(1m|3m|5m|15m|30m|45m|1h|2h|4h|1H|2H|4H|1D|1W|1M|M1|M5|M15|M30|H1|H4|D1|W1|Daily|Weekly|Monthly|15|30|60|240)\b/i
      );
      if (symSepTf) {
        const mapped = mapRawTfToken(symSepTf[1]);
        if (mapped) {
          return {
            timeframe: mapped.canonical,
            rawLabel: mapped.rawLabel,
            confidence: 91,
            status: 'detected',
            sourceRegion: reg.regionName,
          };
        }
      }
    }

    // Priority 3: Toolbar / Mobile bottom bar explicit timeframe words with multi-button disambiguation!
    const tfWords = reg.words.filter((w) => {
      const cleaned = w.text.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
      return /^(?:1m|3m|5m|15m|30m|45m|1h|2h|4h|1H|2H|4H|1D|1W|1M|M1|M5|M15|M30|H1|H4|D1|W1|MN1?|Daily|Weekly|Monthly)$/.test(
        cleaned
      );
    });

    if (tfWords.length === 1) {
      const cleaned = tfWords[0].text.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
      const mapped = mapRawTfToken(cleaned);
      if (mapped) {
        const conf = Math.max(76, Math.min(93, tfWords[0].confidence || 85));
        return {
          timeframe: mapped.canonical,
          rawLabel: mapped.rawLabel,
          confidence: conf,
          status: conf >= 70 ? 'detected' : 'low_confidence',
          sourceRegion: reg.regionName,
        };
      }
    } else if (tfWords.length > 1) {
      // Multiple timeframe buttons on toolbar (e.g. "1m 5m 15m 1H 4H 1D"): inspect pixel highlight inside each word bbox!
      const scored: Array<{ word: OcrWordItem; mapped: { canonical: string; rawLabel: string }; score: number }> = [];
      for (const w of tfWords) {
        const cleaned = w.text.replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '');
        const mapped = mapRawTfToken(cleaned);
        if (!mapped) continue;
        const score = await scoreWordActiveHighlight(imgBuffer, w.bbox, fullW, fullH);
        scored.push({ word: w, mapped, score });
      }
      scored.sort((a, b) => b.score - a.score);
      if (scored.length >= 2 && scored[0].score > scored[1].score * 1.28 && scored[0].score >= 24) {
        return {
          timeframe: scored[0].mapped.canonical,
          rawLabel: scored[0].mapped.rawLabel,
          confidence: 80,
          status: 'detected',
          sourceRegion: `${reg.regionName}:active_pill`,
        };
      } else if (scored.length >= 1) {
        return {
          timeframe: scored[0].mapped.canonical,
          rawLabel: scored[0].mapped.rawLabel,
          confidence: 48,
          status: 'low_confidence',
          sourceRegion: `${reg.regionName}:multi_toolbar_ambiguous`,
        };
      }
    }
  }

  // Priority 4: Filename fallback (only if explicit)
  if (fileName) {
    const cleanName = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const fnTokens = cleanName.split(/\s+/);
    for (const tok of fnTokens) {
      if (/^(?:1m|5m|15m|30m|1h|4h|1H|4H|1D|1W|M1|M5|M15|M30|H1|H4|D1|W1|Daily|Weekly|Monthly)$/.test(tok)) {
        const mapped = mapRawTfToken(tok);
        if (mapped) {
          return {
            timeframe: mapped.canonical,
            rawLabel: mapped.rawLabel,
            confidence: 78,
            status: 'detected',
            sourceRegion: 'file_name',
          };
        }
      }
    }
  }

  return {
    timeframe: null,
    rawLabel: null,
    confidence: 0,
    status: 'not_visible',
    sourceRegion: 'none',
  };
}

function extractOhlcCloseFromHeader(headerText: string): number | null {
  if (!headerText) return null;
  const lines = headerText.split(/\r?\n/);
  for (const line of lines) {
    // Match TradingView OHLC status row: O3852.10 H3859.40 L3850.00 C3856.75 (where O may OCR as 0 and C may drop)
    const m = line.match(
      /\b(?:O|0)\s*([\d,]+(?:\.\d+)?)\s+H\s*([\d,]+(?:\.\d+)?)\s+L\s*([\d,]+(?:\.\d+)?)\s+(?:C\s*)?([\d,]+(?:\.\d+)?)/i
    );
    if (m) {
      const h = Number(m[2].replace(/,/g, ''));
      const l = Number(m[3].replace(/,/g, ''));
      const c = Number(m[4].replace(/,/g, ''));
      if (Number.isFinite(h) && Number.isFinite(l) && Number.isFinite(c) && c > 0 && l <= h * 1.005) {
        if (c >= l * 0.985 && c <= h * 1.015) {
          return c;
        }
      }
    }
    // Match MT4/MT5 OHLC status row: "XAUUSD,H1 3852.10 3859.40 3850.00 3856.75"
    const mt = line.match(
      /\b[A-Z0-9/._\-#!]{3,20}\s*,\s*(?:M1|M5|M15|M30|H1|H4|D1|W1|MN1?|Daily|Weekly|Monthly)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/i
    );
    if (mt) {
      const h = Number(mt[2]);
      const l = Number(mt[3]);
      const c = Number(mt[4]);
      if (Number.isFinite(c) && c > 0 && c >= l * 0.985 && c <= h * 1.015) {
        return c;
      }
    }
  }
  return null;
}

interface AxisTickPoint {
  price: number;
  centerY: number;
  confidence: number;
}

function extractMonotonicPriceScale(axisRegion: RegionOcrResult | null): {
  ticks: AxisTickPoint[];
  scaleValues: number[];
  confidence: number;
} {
  if (!axisRegion || !axisRegion.words.length) {
    return { ticks: [], scaleValues: [], confidence: 0 };
  }

  const rawCandidates: AxisTickPoint[] = [];
  for (const w of axisRegion.words) {
    const cleaned = w.text.replace(/[,$€£\s]/g, '').replace(/[^0-9.]/g, '');
    if (!cleaned || !/^\d+(?:\.\d{1,6})?$/.test(cleaned)) continue;
    const val = Number(cleaned);
    if (!Number.isFinite(val) || val <= 0) continue;
    // Exclude obvious 4-digit years only if no decimals and looks like year at very bottom
    const centerY = (w.bbox.y0 + w.bbox.y1) * 0.5;
    rawCandidates.push({ price: val, centerY, confidence: w.confidence || 75 });
  }

  if (rawCandidates.length === 0) {
    return { ticks: [], scaleValues: [], confidence: 0 };
  }

  // Sort top-to-bottom by Y; on a valid Y-axis, prices strictly DECREASE as Y increases!
  rawCandidates.sort((a, b) => a.centerY - b.centerY);

  // Longest Decreasing Subsequence (with plausible ratio <= 4x across visible axis)
  const n = rawCandidates.length;
  const dp = new Array<number>(n).fill(1);
  const prev = new Array<number>(n).fill(-1);
  let bestLen = 0;
  let bestEnd = -1;

  for (let i = 0; i < n; i++) {
    for (let j = 0; j < i; j++) {
      const dy = rawCandidates[i].centerY - rawCandidates[j].centerY;
      if (dy < 8) continue;
      const hi = rawCandidates[j].price;
      const lo = rawCandidates[i].price;
      if (hi > lo && hi / Math.max(1e-9, lo) <= 3.5) {
        if (dp[j] + 1 > dp[i]) {
          dp[i] = dp[j] + 1;
          prev[i] = j;
        }
      }
    }
    if (dp[i] > bestLen) {
      bestLen = dp[i];
      bestEnd = i;
    }
  }

  const chain: AxisTickPoint[] = [];
  let cur = bestEnd;
  while (cur !== -1) {
    chain.unshift(rawCandidates[cur]);
    cur = prev[cur];
  }

  if (chain.length < 2) {
    return { ticks: [], scaleValues: [], confidence: 0 };
  }

  const avgWordConf = chain.reduce((s, c) => s + c.confidence, 0) / chain.length;
  const conf = Math.min(95, Math.round(avgWordConf * 0.65 + Math.min(32, chain.length * 6)));
  const ascending = chain.map((c) => c.price).sort((a, b) => a - b);

  return {
    ticks: chain,
    scaleValues: Array.from(new Set(ascending)),
    confidence: conf,
  };
}

function fitLinearPriceModel(ticks: AxisTickPoint[]): ((yPx: number) => number | null) | null {
  if (ticks.length < 2) return null;
  const n = ticks.length;
  const meanY = ticks.reduce((s, t) => s + t.centerY, 0) / n;
  const meanP = ticks.reduce((s, t) => s + t.price, 0) / n;
  let num = 0;
  let den = 0;
  for (const t of ticks) {
    num += (t.centerY - meanY) * (t.price - meanP);
    den += (t.centerY - meanY) * (t.centerY - meanY);
  }
  if (den < 1e-3) return null;
  const slope = num / den; // negative (price decreases as Y increases)
  if (slope >= 0) return null;
  const intercept = meanP - slope * meanY;

  const sampleStr = String(ticks[0].price);
  const decimals = sampleStr.includes('.') ? Math.min(5, sampleStr.split('.')[1].length) : 2;

  return (yPx: number) => {
    const p = intercept + slope * yPx;
    if (!Number.isFinite(p) || p <= 0) return null;
    return Number(p.toFixed(decimals));
  };
}

function extractVisibleIndicators(texts: string[]): Array<{ name: string; rawText: string; confidence: number }> {
  const joined = texts.filter(Boolean).join('\n');
  if (!joined.trim()) return [];

  const specs: Array<{ name: string; re: RegExp }> = [
    { name: 'EMA', re: /\bEMA\s*\(?\s*(\d{1,3})\b[^\n]{0,28}/gi },
    { name: 'SMA / MA', re: /\b(?:SMA|MA)\s*\(?\s*(\d{1,3})\b[^\n]{0,28}/gi },
    { name: 'VWAP', re: /\bVWAP\b[^\n]{0,24}/gi },
    { name: 'Bollinger Bands', re: /\b(?:BB|Bollinger\s+Bands?)\s*\(?\s*\d{1,3}[^\n]{0,24}/gi },
    { name: 'RSI', re: /\bRSI\s*\(?\s*\d{1,3}\b[^\n]{0,24}/gi },
    { name: 'MACD', re: /\bMACD\s*\(?\s*\d{1,2}[^\n]{0,28}/gi },
    { name: 'ATR', re: /\bATR\s*\(?\s*\d{1,3}\b[^\n]{0,20}/gi },
    { name: 'Stochastic', re: /\bStoch(?:astic)?\b[^\n]{0,24}/gi },
    { name: 'Ichimoku', re: /\bIchimoku\b[^\n]{0,24}/gi },
    { name: 'SuperTrend', re: /\bSuper\s*Trend\b[^\n]{0,24}/gi },
    { name: 'Volume', re: /\b(?:Vol(?:ume)?\s*(?:SMA|MA|\d+)?)\b(?=.*(?:\d|K|M))/gi },
  ];

  const found: Array<{ name: string; rawText: string; confidence: number }> = [];
  const seen = new Set<string>();

  for (const sp of specs) {
    let m: RegExpExecArray | null;
    while ((m = sp.re.exec(joined)) !== null) {
      const raw = m[0].trim().slice(0, 48);
      const key = `${sp.name}:${m[1] || raw.slice(0, 12)}`.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({
        name: m[1] ? `${sp.name} ${m[1]}` : sp.name,
        rawText: raw,
        confidence: 86,
      });
      if (found.length >= 10) break;
    }
  }
  return found;
}

function extractVisibleTimestamps(bottomText: string): string[] {
  if (!bottomText) return [];
  const stamps: string[] = [];
  const patterns = [
    /\b\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+'?\d{2,4})?(?:\s+\d{1,2}:\d{2})?\b/gi,
    /\b(?:20\d{2})[-/.](?:0[1-9]|1[0-2])[-/.](?:0[1-9]|[12]\d|3[01])(?:\s+\d{1,2}:\d{2})?\b/g,
    /\b(?:[01]?\d|2[0-3]):(?:00|05|10|15|20|25|30|35|40|45|50|55)\b/g,
  ];
  for (const re of patterns) {
    const matches = bottomText.match(re) || [];
    for (const m of matches) {
      const clean = m.trim();
      if (!stamps.includes(clean)) stamps.push(clean);
      if (stamps.length >= 10) return stamps;
    }
  }
  return stamps;
}

function classifyPlatformAndBroker(
  allText: string,
  scan: PixelGeometryScan,
  bottomHadSymbolOrTf: boolean,
  hasHeaderText: boolean,
  hasBottomTimestamps: boolean
): {
  platformProfile: PlatformProfileType;
  platform: DetectedSourcePlatform;
  platformConfidence: number;
  brokerName: string | null;
} {
  const lower = allText.toLowerCase();
  const brokerMatch = allText.match(
    /\b(OANDA|FOREXCOM|FOREX\.COM|FXCM|BINANCE|BYBIT|OKX|COINBASE|EXNESS|PEPPERSTONE|ICMARKETS|CTRADER|VANTAGE|EIGHTCAP|TVC|NASDAQ|NYSE|CME|COMEX)\b/i
  );
  const brokerName = brokerMatch ? brokerMatch[1].toUpperCase() : null;

  if (/\bmetatrader\s*5\b|\bmt5\b/i.test(allText)) {
    return { platformProfile: 'MetaTrader 5', platform: 'MT5', platformConfidence: 93, brokerName };
  }
  if (/\bmetatrader\s*4\b|\bmt4\b/i.test(allText)) {
    return { platformProfile: 'MetaTrader 4', platform: 'MT4', platformConfidence: 93, brokerName };
  }
  if (/\b[A-Z0-9/._\-#!]{3,20}\s*,\s*(?:M1|M5|M15|M30|H1|H4|D1|W1|MN1?|Daily|Weekly|Monthly|1m|5m|15m|30m|1h|4h|1D)\s+\d+\.\d+\s+\d+\.\d+/i.test(allText)) {
    const isMt4Classic = scan.mtClassicGreenBlackScore > 80 || /metatrader\s*4|mt4/i.test(allText);
    return {
      platformProfile: isMt4Classic ? 'MetaTrader 4' : 'MetaTrader 5',
      platform: isMt4Classic ? 'MT4' : 'MT5',
      platformConfidence: 88,
      brokerName,
    };
  }
  if (lower.includes('binance') || (scan.binanceAccentScore >= 18 && /\bma\s*\(\s*7\s*\)/i.test(allText))) {
    return { platformProfile: 'Binance', platform: 'Binance', platformConfidence: 91, brokerName: brokerName || 'BINANCE' };
  }
  if (lower.includes('bybit')) {
    return { platformProfile: 'Other Exchange / Broker', platform: 'Bybit', platformConfidence: 90, brokerName: 'BYBIT' };
  }
  if (/\bokx\b/i.test(allText)) {
    return { platformProfile: 'Other Exchange / Broker', platform: 'OKX', platformConfidence: 90, brokerName: 'OKX' };
  }
  if (lower.includes('exness') && !lower.includes('tradingview')) {
    return { platformProfile: 'Other Exchange / Broker', platform: 'Exness', platformConfidence: 86, brokerName: 'EXNESS' };
  }
  if (lower.includes('ctrader')) {
    return { platformProfile: 'Other Exchange / Broker', platform: 'cTrader', platformConfidence: 88, brokerName };
  }

  const hasTvText =
    lower.includes('tradingview') ||
    /[·•\-]\s*(?:1m|5m|15m|30m|1h|4h|1d|1w|15|60|240)\s*[·•\-]\s*(?:oanda|forexcom|fxcm|tvc|binance|pepperstone|icmarkets|coinbase|bybit)/i.test(
      allText
    ) ||
    /\b(?:o|0)\d[\d,.]*\s+h\d[\d,.]*\s+l\d[\d,.]*/i.test(allText);

  if (hasTvText || (scan.tvDarkNavyScore >= 0.25 && scan.hasRightPriceAxis && (scan.hasLeftToolbar || scan.hasTopToolbar))) {
    if (scan.isMobileAspect || bottomHadSymbolOrTf) {
      return {
        platformProfile: 'TradingView Mobile',
        platform: 'TradingView',
        platformConfidence: hasTvText ? 92 : 78,
        brokerName,
      };
    }
    if (!hasHeaderText && !hasBottomTimestamps && !scan.hasTopToolbar) {
      return {
        platformProfile: 'Cropped Chart',
        platform: 'TradingView',
        platformConfidence: 84,
        brokerName,
      };
    }
    return {
      platformProfile: 'TradingView Desktop',
      platform: 'TradingView',
      platformConfidence: hasTvText ? 94 : 80,
      brokerName,
    };
  }

  if (!hasHeaderText && !hasBottomTimestamps) {
    return {
      platformProfile: 'Cropped Chart',
      platform: 'Unknown',
      platformConfidence: 76,
      brokerName,
    };
  }

  if (brokerName) {
    return {
      platformProfile: 'Other Exchange / Broker',
      platform: 'Unknown',
      platformConfidence: 74,
      brokerName,
    };
  }

  return {
    platformProfile: 'Unknown',
    platform: 'Unknown',
    platformConfidence: 40,
    brokerName: null,
  };
}

async function extractToolbarActivePillCrops(
  imgBuffer: Buffer,
  fullW: number,
  fullH: number
): Promise<Array<{ buffer: Buffer; scaleFactor: number; clampedBox: { left: number; top: number; width: number; height: number } }>> {
  const results: Array<{ buffer: Buffer; scaleFactor: number; clampedBox: { left: number; top: number; width: number; height: number } }> = [];
  try {
    const scanW = Math.min(fullW, Math.max(80, Math.round(fullW * 0.85)));
    const scanH = Math.min(fullH, Math.max(48, Math.min(140, Math.round(fullH * 0.16))));
    if (scanW < 60 || scanH < 24) return results;

    const { data, info } = await sharp(imgBuffer)
      .extract({ left: 0, top: 0, width: scanW, height: scanH })
      .flatten({ background: '#10141E' })
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });

    const w = info.width;
    const h = info.height;
    const isHighlight = new Uint8Array(w * h);
    const colHits = new Uint16Array(w);

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const chroma = Math.max(r, g, b) - Math.min(r, g, b);
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        if ((chroma >= 60 && lum >= 65) || lum >= 175) {
          isHighlight[y * w + x] = 1;
          colHits[x]++;
        }
      }
    }

    const xSpans: Array<{ x0: number; x1: number }> = [];
    let inSpan = false;
    let spanStart = 0;
    for (let x = 0; x < w; x++) {
      if (colHits[x] >= 8) {
        if (!inSpan) {
          inSpan = true;
          spanStart = x;
        }
      } else if (inSpan) {
        inSpan = false;
        const spanW = x - spanStart;
        if (spanW >= 18 && spanW <= 115) {
          xSpans.push({ x0: spanStart, x1: x - 1 });
        }
      }
    }
    if (inSpan) {
      const spanW = w - spanStart;
      if (spanW >= 18 && spanW <= 115) {
        xSpans.push({ x0: spanStart, x1: w - 1 });
      }
    }

    for (const sp of xSpans.slice(0, 4)) {
      const spanW = sp.x1 - sp.x0 + 1;
      const minRowHits = Math.max(6, Math.floor(spanW * 0.42));
      let y0 = -1;
      let y1 = -1;
      for (let y = 0; y < h; y++) {
        let rowCount = 0;
        for (let x = sp.x0; x <= sp.x1; x++) {
          if (isHighlight[y * w + x]) rowCount++;
        }
        if (rowCount >= minRowHits) {
          if (y0 === -1) y0 = y;
          y1 = y;
        }
      }
      if (y0 === -1 || y1 === -1) continue;
      const spanH = y1 - y0 + 1;
      if (spanH < 13 || spanH > 48) continue;

      let totalFill = 0;
      for (let y = y0; y <= y1; y++) {
        for (let x = sp.x0; x <= sp.x1; x++) {
          totalFill += isHighlight[y * w + x];
        }
      }
      const fillRatio = totalFill / Math.max(1, spanW * spanH);
      if (fillRatio < 0.42) continue;

      // Inset 3px horizontally and 2px vertically to remove rounded pill border corners cleanly
      const insetX = Math.min(3, Math.floor((spanW - 12) / 2));
      const insetY = Math.min(2, Math.floor((spanH - 10) / 2));
      const left = Math.max(0, sp.x0 + Math.max(0, insetX));
      const top = Math.max(0, y0 + Math.max(0, insetY));
      const cropW = Math.max(10, spanW - Math.max(0, insetX) * 2);
      const cropH = Math.max(10, spanH - Math.max(0, insetY) * 2);

      const innerStats = await sharp(imgBuffer)
        .extract({ left, top, width: cropW, height: cropH })
        .stats();
      const ir = innerStats.channels[0]?.mean ?? 160;
      const ig = innerStats.channels[1]?.mean ?? ir;
      const ib = innerStats.channels[2]?.mean ?? ir;
      const innerLum = 0.299 * ir + 0.587 * ig + 0.114 * ib;

      const scale = 3.6;
      const targetW = Math.round(cropW * scale);
      const targetH = Math.round(cropH * scale);

      let pipe = sharp(imgBuffer)
        .extract({ left, top, width: cropW, height: cropH })
        .flatten({ background: innerLum >= 125 ? '#FFFFFF' : '#10141E' });

      // If pill fill is medium/dark (e.g. blue #2962FF pill with white text), invert so text becomes dark on white
      if (innerLum < 125) {
        pipe = pipe.negate({ alpha: false });
      }

      const buf = await pipe
        .grayscale()
        .resize({ width: targetW, height: targetH, kernel: sharp.kernel.lanczos3 })
        .normalise()
        .threshold(145)
        .extend({
          top: 24,
          bottom: 24,
          left: 28,
          right: 28,
          background: { r: 255, g: 255, b: 255 },
        })
        .withMetadata({ density: 300 })
        .png({ compressionLevel: 4 })
        .toBuffer();

      results.push({
        buffer: buf,
        scaleFactor: scale,
        clampedBox: { left, top, width: cropW, height: cropH },
      });
    }
  } catch {
    // Non-fatal pill extraction fallback
  }
  return results;
}

export async function runLocalMultiStageChartRecognition(params: {
  base64Data: string;
  fileName?: string;
  clientHints?: {
    extractedTexts?: string[];
    detectedSymbol?: string | null;
    detectedTimeframe?: string | null;
    detectedPlatform?: string | null;
  };
}): Promise<{
  validChart: boolean;
  validationIssueAr: string | null;
  intelligence: ExtractedChartIntelligence | null;
  scan: PixelGeometryScan | null;
}> {
  const cleanB64 = params.base64Data.includes(';base64,')
    ? params.base64Data.split(';base64,')[1]
    : params.base64Data;
  const imgBuffer = Buffer.from(cleanB64, 'base64');

  const scan = await scanChartPixelsAndGeometry(imgBuffer);
  if (!scan) {
    return {
      validChart: false,
      validationIssueAr: 'تعذر قراءة أبعاد وبكسلات الصورة أو أن دقتها أقل من 280×200 بكسل.',
      intelligence: null,
      scan: null,
    };
  }

  if (!scan.isLikelyChart) {
    return {
      validChart: false,
      validationIssueAr: scan.validationIssueAr,
      intelligence: null,
      scan,
    };
  }

  const { width: W, height: H } = scan;

  // Prepare primary region crops in parallel
  const headerBox = {
    left: 0,
    top: 0,
    width: Math.round(W * (scan.isMobileAspect ? 0.96 : 0.82)),
    height: Math.round(H * (scan.isMobileAspect ? 0.22 : 0.20)),
  };
  const bottomBox = {
    left: 0,
    top: Math.round(H * 0.82),
    width: W,
    height: H - Math.round(H * 0.82),
  };
  const axisBox = scan.hasLeftPriceAxis && !scan.hasRightPriceAxis
    ? { left: 0, top: Math.round(H * 0.04), width: Math.round(W * 0.16), height: Math.round(H * 0.86) }
    : { left: Math.round(W * 0.84), top: Math.round(H * 0.04), width: W - Math.round(W * 0.84), height: Math.round(H * 0.86) };

  const [headerPrep, bottomPrep, axisPrep] = await Promise.all([
    preprocessCropForOcr(imgBuffer, W, H, headerBox, { minTargetHeight: 260, format: scan.format, suppressNoise: scan.format === 'JPEG' }),
    preprocessCropForOcr(imgBuffer, W, H, bottomBox, { minTargetHeight: 200, format: scan.format, suppressNoise: scan.format === 'JPEG' }),
    preprocessCropForOcr(imgBuffer, W, H, axisBox, { minTargetHeight: 540, format: scan.format, suppressNoise: scan.format === 'JPEG' }),
  ]);

  const primaryOcrTasks: Promise<RegionOcrResult>[] = [];
  if (headerPrep) {
    primaryOcrTasks.push(
      runTesseractOnBuffer(headerPrep.buffer, 'header_top', headerPrep.scaleFactor, headerPrep.clampedBox)
    );
  }
  if (bottomPrep) {
    primaryOcrTasks.push(
      runTesseractOnBuffer(bottomPrep.buffer, 'bottom_strip', bottomPrep.scaleFactor, bottomPrep.clampedBox)
    );
  }
  if (axisPrep) {
    primaryOcrTasks.push(
      runTesseractOnBuffer(axisPrep.buffer, 'price_axis', axisPrep.scaleFactor, axisPrep.clampedBox)
    );
  }

  // Optional sub-pane oscillator header crop (e.g. MACD / RSI / Stochastic below divider)
  if (scan.subPaneDividerY !== null) {
    const subTop = Math.max(0, scan.subPaneDividerY);
    const subBox = {
      left: 0,
      top: subTop,
      width: Math.round(W * 0.52),
      height: Math.min(H - subTop, Math.max(44, Math.round(H * 0.08))),
    };
    const subPrep = await preprocessCropForOcr(imgBuffer, W, H, subBox, { minTargetHeight: 160, format: scan.format, suppressNoise: scan.format === 'JPEG' });
    if (subPrep) {
      primaryOcrTasks.push(
        runTesseractOnBuffer(subPrep.buffer, 'subpane_header', subPrep.scaleFactor, subPrep.clampedBox)
      );
    }
  }

  // Optional badge micro-crop for highlighted live price on axis
  if (scan.highlightedAxisBadgeY !== null) {
    const badgeTop = Math.max(0, scan.highlightedAxisBadgeY - 22);
    const badgeBox = {
      left: axisBox.left,
      top: badgeTop,
      width: axisBox.width,
      height: Math.min(H - badgeTop, 46),
    };
    const badgePrep = await preprocessCropForOcr(imgBuffer, W, H, badgeBox, { minTargetHeight: 150, format: scan.format, suppressNoise: scan.format === 'JPEG' });
    if (badgePrep) {
      primaryOcrTasks.push(
        runTesseractOnBuffer(badgePrep.buffer, 'axis_price_badge', badgePrep.scaleFactor, badgePrep.clampedBox)
      );
    }
  }

  // Detect and OCR interior of highlighted active toolbar pills (e.g. Binance #F0B90B yellow or TradingView #2962FF blue active timeframe button)
  if (scan.chartTheme === 'dark') {
    const pillCrops = await extractToolbarActivePillCrops(imgBuffer, W, H);
    for (const pc of pillCrops) {
      primaryOcrTasks.push(
        runTesseractOnBuffer(pc.buffer, 'active_tf_pill', pc.scaleFactor, pc.clampedBox)
      );
    }
  }

  const regionResults = await Promise.all(primaryOcrTasks);

  // Put active_tf_pill first when checking timeframes so an explicitly highlighted toolbar button wins cleanly over unselected neighbor buttons!
  const orderedForTf = [
    ...regionResults.filter((r) => r.regionName === 'active_tf_pill'),
    ...regionResults.filter((r) => r.regionName !== 'active_tf_pill'),
  ];

  let inst = detectInstrumentFromRegions(regionResults, undefined);
  let tfRes = await detectTimeframeFromRegions(imgBuffer, W, H, orderedForTf, undefined);

  // Conditional Region 4: Center Watermark high-contrast OCR for cropped/headerless charts!
  if (!inst.symbol || !tfRes.timeframe) {
    const watermarkBox = {
      left: Math.round(W * 0.18),
      top: Math.round(H * 0.24),
      width: Math.round(W * 0.64),
      height: Math.round(H * 0.50),
    };
    const wmPrep = await preprocessCropForOcr(imgBuffer, W, H, watermarkBox, {
      extremeContrastWatermark: true,
      minTargetHeight: 320,
    });
    if (wmPrep) {
      const wmOcr = await runTesseractOnBuffer(
        wmPrep.buffer,
        'center_watermark',
        wmPrep.scaleFactor,
        wmPrep.clampedBox
      );
      regionResults.push(wmOcr);
      if (!inst.symbol) {
        inst = detectInstrumentFromRegions([wmOcr], undefined);
      }
      if (!tfRes.timeframe) {
        tfRes = await detectTimeframeFromRegions(imgBuffer, W, H, [wmOcr], undefined);
      }
    }
  }

  // Fallback to client TextDetector hints or informative filename if still missing
  const fallbackClientStrings = (params.clientHints?.extractedTexts || []).filter(
    (s) => s && s !== params.fileName
  );
  if (!inst.symbol && (fallbackClientStrings.length > 0 || params.fileName)) {
    const syntheticRegions: RegionOcrResult[] = fallbackClientStrings.length
      ? [
          {
            regionName: 'client_text_detector',
            text: fallbackClientStrings.join('\n'),
            confidence: 80,
            words: [],
            scaleFactor: 1,
            cropBox: { left: 0, top: 0, width: W, height: H },
          },
        ]
      : [];
    inst = detectInstrumentFromRegions(syntheticRegions, params.fileName);
  }
  if (!tfRes.timeframe && params.fileName) {
    tfRes = await detectTimeframeFromRegions(imgBuffer, W, H, [], params.fileName);
  }

  const headerRes = regionResults.find((r) => r.regionName === 'header_top') || null;
  const bottomRes = regionResults.find((r) => r.regionName === 'bottom_strip') || null;
  const axisRes = regionResults.find((r) => r.regionName === 'price_axis') || null;
  const badgeRes = regionResults.find((r) => r.regionName === 'axis_price_badge') || null;

  // Price scale & linear pixel-Y -> price calibration
  const scaleParsed = extractMonotonicPriceScale(axisRes);
  const yToPrice = fitLinearPriceModel(scaleParsed.ticks);

  // Extra safety validation: if image completely lacks price scale, symbol, timeframe, and candlestick colors
  if (
    scaleParsed.scaleValues.length === 0 &&
    !inst.symbol &&
    !tfRes.timeframe &&
    scan.bullishPixelRatio === 0 &&
    scan.bearishPixelRatio === 0
  ) {
    return {
      validChart: false,
      validationIssueAr:
        'الصورة المرفوعة لا تظهر هيكل شارت مالي واضح بالشموع والمحاور السعرية. لم يتم خصم أي توكن.',
      intelligence: null,
      scan,
    };
  }

  // Current visible price extraction (OHLC Close OR Highlighted Axis Badge)
  let currentPrice: number | null = null;
  let currentPriceConfidence = 0;
  let currentPriceRegion = 'none';

  const ohlcClose = extractOhlcCloseFromHeader(headerRes?.text || '');
  if (ohlcClose !== null) {
    currentPrice = ohlcClose;
    currentPriceConfidence = 90;
    currentPriceRegion = 'header_ohlc_close';
  }

  if (currentPrice === null && badgeRes?.text) {
    const nums = (badgeRes.text.replace(/,/g, '').match(/\d+(?:\.\d{1,6})?/g) || [])
      .map(Number)
      .filter((n) => Number.isFinite(n) && n > 0);
    if (nums.length > 0) {
      const minScale = scaleParsed.scaleValues[0] ?? 0;
      const maxScale = scaleParsed.scaleValues[scaleParsed.scaleValues.length - 1] ?? Infinity;
      const plausible =
        scaleParsed.scaleValues.length >= 2
          ? nums.find((n) => n >= minScale * 0.85 && n <= maxScale * 1.15)
          : nums[0];
      if (plausible !== undefined) {
        currentPrice = plausible;
        currentPriceConfidence = 84;
        currentPriceRegion = 'axis_price_badge';
      }
    }
  }

  if (currentPrice === null && yToPrice && scan.highlightedAxisBadgeY !== null) {
    const interpolated = yToPrice(scan.highlightedAxisBadgeY);
    if (interpolated !== null) {
      currentPrice = interpolated;
      currentPriceConfidence = 64;
      currentPriceRegion = 'axis_badge_interpolated';
    }
  }

  // Map visible candlestick high/low & S/R swing candidates using verified Y-axis linear model
  const visibleHighPrice =
    yToPrice && scan.visibleHighPx !== null ? yToPrice(scan.visibleHighPx) : null;
  const visibleLowPrice =
    yToPrice && scan.visibleLowPx !== null ? yToPrice(scan.visibleLowPx) : null;

  const supports: number[] = [];
  const resistances: number[] = [];
  if (yToPrice) {
    const refMidPrice =
      currentPrice ??
      (visibleHighPrice !== null && visibleLowPrice !== null
        ? (visibleHighPrice + visibleLowPrice) * 0.5
        : scaleParsed.scaleValues[Math.floor(scaleParsed.scaleValues.length / 2)] ?? 0);

    const rawCandidates = [
      ...scan.swingHighYsPx.map((y) => yToPrice(y)),
      ...scan.swingLowYsPx.map((y) => yToPrice(y)),
    ].filter((p): p is number => typeof p === 'number' && Number.isFinite(p) && p > 0);

    const deduped: number[] = [];
    for (const p of rawCandidates.sort((a, b) => a - b)) {
      if (!deduped.some((existing) => Math.abs(existing - p) / Math.max(1e-9, p) < 0.0018)) {
        deduped.push(p);
      }
    }
    for (const lvl of deduped) {
      if (lvl < refMidPrice) supports.push(lvl);
      else if (lvl > refMidPrice) resistances.push(lvl);
    }
  }

  const allOcrTexts = regionResults.map((r) => r.text).filter(Boolean);
  const indicators = extractVisibleIndicators(allOcrTexts);
  const timestamps = extractVisibleTimestamps(bottomRes?.text || '');

  const bottomHadSymOrTf =
    inst.sourceRegion === 'bottom_strip' || tfRes.sourceRegion.startsWith('bottom_strip');
  const usedWatermarkOnly =
    inst.sourceRegion === 'center_watermark' || tfRes.sourceRegion === 'center_watermark';
  const hasGenuineHeaderSignal =
    !usedWatermarkOnly &&
    Boolean(
      inst.sourceRegion === 'header_top' ||
        tfRes.sourceRegion.startsWith('header_top') ||
        tfRes.sourceRegion.startsWith('active_tf_pill') ||
        ohlcClose !== null ||
        indicators.length > 0 ||
        (headerRes && headerRes.confidence >= 68 && headerRes.text.replace(/[^A-Za-z0-9]/g, '').length >= 6)
    );
  const hasBottomTimestamps = timestamps.length >= 1;
  const platformInfo = classifyPlatformAndBroker(
    allOcrTexts.join('\n'),
    scan,
    bottomHadSymOrTf,
    hasGenuineHeaderSignal,
    hasBottomTimestamps
  );

  const fieldsRequiringConfirmation: Array<'symbol' | 'timeframe'> = [];
  let finalSymStatus: RecognitionFieldState = inst.status;
  if (!inst.symbol || inst.confidence < 65) {
    fieldsRequiringConfirmation.push('symbol');
    finalSymStatus = inst.symbol ? 'low_confidence' : 'not_visible';
  }

  let finalTfStatus: RecognitionFieldState = tfRes.status;
  if (!tfRes.timeframe || tfRes.confidence < 65) {
    fieldsRequiringConfirmation.push('timeframe');
    finalTfStatus = tfRes.timeframe ? 'low_confidence' : 'not_visible';
  }

  const regionTexts: Record<string, string> = {};
  for (const r of regionResults) {
    if (r.text) regionTexts[r.regionName] = r.text;
  }

  const srConfidence =
    supports.length + resistances.length > 0 ? Math.min(86, Math.round(scaleParsed.confidence * 0.85)) : 0;

  const intelligence: ExtractedChartIntelligence = {
    ocrEngine: 'tesseract.js-v7-lstm + sharp-region-cv',
    platformProfile: platformInfo.platformProfile,
    platform: platformInfo.platform,
    platformConfidence: platformInfo.platformConfidence,
    brokerName: platformInfo.brokerName,
    instrument: {
      value: inst.symbol,
      assetName: inst.assetName,
      confidence: inst.confidence,
      status: finalSymStatus,
      sourceRegion: inst.sourceRegion,
      rawText: inst.rawMatch || undefined,
    },
    assetCategory: {
      value: inst.category,
      confidence: inst.symbol ? Math.max(75, inst.confidence) : 0,
      status: inst.symbol ? 'detected' : 'not_visible',
      sourceRegion: inst.sourceRegion,
    },
    timeframe: {
      value: tfRes.timeframe,
      rawLabel: tfRes.rawLabel,
      confidence: tfRes.confidence,
      status: finalTfStatus,
      sourceRegion: tfRes.sourceRegion,
    },
    currentVisiblePrice: {
      value: currentPrice,
      confidence: currentPriceConfidence,
      status:
        currentPrice === null
          ? 'not_visible'
          : currentPriceConfidence >= 70
          ? 'detected'
          : 'low_confidence',
      sourceRegion: currentPriceRegion,
    },
    priceScale: {
      value: scaleParsed.scaleValues,
      confidence: scaleParsed.confidence,
      status:
        scaleParsed.scaleValues.length >= 3
          ? 'detected'
          : scaleParsed.scaleValues.length >= 2
          ? 'low_confidence'
          : 'not_visible',
      sourceRegion: 'price_axis',
    },
    chartDirection: {
      value: scan.visualDirection,
      confidence: scan.directionConfidence,
      status:
        scan.visualDirection === null
          ? 'not_visible'
          : scan.directionConfidence >= 65
          ? 'detected'
          : 'low_confidence',
      sourceRegion: 'plot_candlesticks',
    },
    candlestickStructure: {
      detectedCandleColumns: scan.detectedCandleColumns,
      activeColumnsRatio: scan.activeColumnsRatio,
      bullishPixelRatio: scan.bullishPixelRatio,
      bearishPixelRatio: scan.bearishPixelRatio,
      plotBounds: scan.plotBounds,
      visibleHighPx: scan.visibleHighPx,
      visibleLowPx: scan.visibleLowPx,
      visibleHighPrice,
      visibleLowPrice,
      clarity: scan.clarity,
      confidence: Math.round(scan.candleScore * 100),
      status: scan.clarity === 'unreadable' ? 'not_visible' : 'detected',
    },
    visibleIndicators: {
      value: indicators,
      confidence: indicators.length > 0 ? 86 : 0,
      status: indicators.length > 0 ? 'detected' : 'not_visible',
      sourceRegion: 'header_top',
    },
    supportResistanceCandidates: {
      value: {
        supports: supports.slice(-4),
        resistances: resistances.slice(0, 4),
      },
      confidence: srConfidence,
      status: srConfidence >= 65 ? 'detected' : srConfidence > 0 ? 'low_confidence' : 'not_visible',
      sourceRegion: 'plot_swings+price_axis',
    },
    visibleTimestamps: {
      value: timestamps,
      confidence: timestamps.length >= 2 ? 84 : timestamps.length === 1 ? 62 : 0,
      status:
        timestamps.length >= 2 ? 'detected' : timestamps.length === 1 ? 'low_confidence' : 'not_visible',
      sourceRegion: 'bottom_strip',
    },
    fieldsRequiringConfirmation,
    regionTexts,
  };

  return {
    validChart: true,
    validationIssueAr: null,
    intelligence,
    scan,
  };
}
