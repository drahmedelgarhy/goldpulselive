import type {
  GoldDirectionAnalysisSnapshot,
  GoldTimeframeReadout,
} from '../services/goldDirectionAnalysisService';
import { resolveApiUrl } from '../services/capacitorRuntimeBridge';

export const GOLD_ANALYSIS_CARD_WIDTH = 1080;
export const GOLD_ANALYSIS_CARD_HEIGHT = 1350;

/** Genuine original GoldPulse Live PNG logos (NEVER AI-redrawn) */
export const ORIGINAL_GOLDPRICE_LOGO_DARK_URL =
  '/assets/goldprice/processed/goldpulselive-emblem.png?v=gp5';
export const ORIGINAL_GOLDPRICE_LOGO_FALLBACK_URL =
  '/brand/goldpulselive-emblem.png?v=gp5';

export interface RenderedGoldAnalysisImage {
  canvas: HTMLCanvasElement;
  blob: Blob;
  dataUrl: string;
  fileName: string;
  width: number;
  height: number;
  logoLoaded: boolean;
  logoNaturalWidth: number;
  logoNaturalHeight: number;
  snapshotId: string;
  deliveryMode?: 'browser-download' | 'webview-preview';
}

export interface ShareGoldAnalysisResult {
  ok: boolean;
  method: 'web-share-file' | 'web-share-text-and-download' | 'download-and-copy' | 'download-only' | 'cancelled';
  fileName: string;
  messageAr: string;
  messageEn: string;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) {
        resolve(img);
      } else {
        reject(new Error('Image has zero dimensions'));
      }
    };
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

async function loadOriginalGoldPriceLogo(): Promise<HTMLImageElement | null> {
  const candidates = [
    ORIGINAL_GOLDPRICE_LOGO_DARK_URL,
    resolveApiUrl(ORIGINAL_GOLDPRICE_LOGO_DARK_URL),
    ORIGINAL_GOLDPRICE_LOGO_FALLBACK_URL,
  ];
  const tried = new Set<string>();
  for (const src of candidates) {
    if (!src || tried.has(src)) continue;
    tried.add(src);
    try {
      return await loadImageElement(src);
    } catch {
      // try next genuine original logo asset
    }
  }
  return null;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        let clipped = rest;
        while (clipped.length > 4 && ctx.measureText(`${clipped}…`).width > maxWidth) {
          clipped = clipped.slice(0, -1);
        }
        lines.push(clipped === rest ? rest : `${clipped.trim()}…`);
        return lines;
      }
      current = words[i];
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function formatSnapshotTimestamp(iso: string, isAr: boolean): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

function buildFileName(snapshot: GoldDirectionAnalysisSnapshot): string {
  const d = new Date(snapshot.computedAt || Date.now());
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = Number.isNaN(d.getTime())
    ? String(Date.now())
    : `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}-${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}`;
  return `goldprice-gold-analysis-${stamp}.png`;
}

function directionColors(dir: GoldDirectionAnalysisSnapshot['direction']): {
  accent: string;
  softBg: string;
  border: string;
} {
  if (dir === 'bullish') {
    return {
      accent: '#22C55E',
      softBg: 'rgba(34, 197, 94, 0.12)',
      border: 'rgba(34, 197, 94, 0.36)',
    };
  }
  if (dir === 'bearish') {
    return {
      accent: '#EF4444',
      softBg: 'rgba(239, 68, 68, 0.12)',
      border: 'rgba(239, 68, 68, 0.36)',
    };
  }
  if (dir === 'neutral') {
    return {
      accent: '#D4AF37',
      softBg: 'rgba(212, 175, 55, 0.12)',
      border: 'rgba(212, 175, 55, 0.38)',
    };
  }
  return {
    accent: '#9EA4B0',
    softBg: 'rgba(158, 164, 176, 0.12)',
    border: 'rgba(158, 164, 176, 0.32)',
  };
}

function relationColors(rel: GoldTimeframeReadout['relationToPrimary']): {
  text: string;
  bg: string;
  border: string;
} {
  if (rel === 'supports') {
    return {
      text: '#34D399',
      bg: 'rgba(52, 211, 153, 0.12)',
      border: 'rgba(52, 211, 153, 0.32)',
    };
  }
  if (rel === 'opposes') {
    return {
      text: '#FB7185',
      bg: 'rgba(251, 113, 133, 0.12)',
      border: 'rgba(251, 113, 133, 0.32)',
    };
  }
  if (rel === 'neutral') {
    return {
      text: '#DFBE6F',
      bg: 'rgba(201, 162, 75, 0.12)',
      border: 'rgba(201, 162, 75, 0.32)',
    };
  }
  return {
    text: '#8A8F99',
    bg: 'rgba(255, 255, 255, 0.05)',
    border: 'rgba(255, 255, 255, 0.12)',
  };
}

/**
 * Generates a genuine, high-resolution 1080×1350 PNG from an immutable frozen
 * GoldDirectionAnalysisSnapshot — embeds the authentic original GoldPulse Live PNG logo
 * with exact aspect ratio preservation (NEVER DOM screenshot, NEVER AI-redrawn logo).
 */
export async function renderGoldAnalysisSnapshotToCanvas(
  snapshot: GoldDirectionAnalysisSnapshot,
  language: 'ar' | 'en' = 'ar'
): Promise<RenderedGoldAnalysisImage> {
  if (typeof document === 'undefined') {
    throw new Error('Canvas export requires a browser document context.');
  }

  // Wait for custom Arabic/Latin fonts to finish loading so Canvas text never clips or falls back mid-render
  if ((document as any).fonts?.ready) {
    try {
      await Promise.race([
        (document as any).fonts.ready,
        new Promise((r) => window.setTimeout(r, 1500)),
      ]);
    } catch {
      // ignore font wait errors
    }
  }

  const isAr = language === 'ar';
  const W = GOLD_ANALYSIS_CARD_WIDTH;
  const H = GOLD_ANALYSIS_CARD_HEIGHT;
  const PAD = 56;
  const INNER_W = W - PAD * 2;
  const fontFamily = isAr
    ? '"Cairo", "Tajawal", "Segoe UI", system-ui, sans-serif'
    : '"Inter", "Segoe UI", system-ui, sans-serif';
  const monoFamily = '"JetBrains Mono", "Consolas", ui-monospace, monospace';

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context.');
  }

  // Set direction for proper RTL/LTR punctuation & bidi rendering
  (ctx as any).direction = isAr ? 'rtl' : 'ltr';
  ctx.textBaseline = 'middle';

  // 1. Crisp Institutional Dark Financial Background (NO neon glow)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#090A0F');
  bgGrad.addColorStop(0.55, '#07080C');
  bgGrad.addColorStop(1, '#050609');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle top metallic accent rule (2px)
  const topBarGrad = ctx.createLinearGradient(PAD, 0, W - PAD, 0);
  topBarGrad.addColorStop(0, 'rgba(201, 162, 75, 0.15)');
  topBarGrad.addColorStop(0.5, '#C9A24B');
  topBarGrad.addColorStop(1, 'rgba(201, 162, 75, 0.15)');
  ctx.fillStyle = topBarGrad;
  ctx.fillRect(0, 0, W, 6);

  // Outer card frame
  drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 28);
  ctx.strokeStyle = 'rgba(201, 162, 75, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 2. Top Brand Row: Authentic Original GoldPulse Live PNG Logo (preserved aspect ratio) + XAU/USD Benchmark
  const logoImg = await loadOriginalGoldPriceLogo();
  let logoLoaded = false;
  let logoNaturalWidth = 0;
  let logoNaturalHeight = 0;
  const headerTopY = 58;

  if (logoImg) {
    logoLoaded = true;
    logoNaturalWidth = logoImg.naturalWidth;
    logoNaturalHeight = logoImg.naturalHeight;
    const targetH = 74;
    const targetW = Math.round((logoImg.naturalWidth / logoImg.naturalHeight) * targetH);
    const logoX = isAr ? W - PAD - targetW : PAD;
    ctx.drawImage(logoImg, logoX, headerTopY, targetW, targetH);
  } else {
    ctx.fillStyle = '#DFBE6F';
    ctx.font = `900 36px ${fontFamily}`;
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText('GoldPulse Live', isAr ? W - PAD : PAD, headerTopY + 36);
  }

  // Spot Price & Timestamp Chip on opposite side
  const spotPillW = 310;
  const spotPillH = 72;
  const spotPillX = isAr ? PAD : W - PAD - spotPillW;
  drawRoundedRect(ctx, spotPillX, headerTopY, spotPillW, spotPillH, 16);
  ctx.fillStyle = '#11131A';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();

  (ctx as any).direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#9EA4B0';
  ctx.font = `700 16px ${monoFamily}`;
  ctx.fillText('XAU / USD SPOT', spotPillX + spotPillW / 2, headerTopY + 23);

  ctx.fillStyle = '#F5F6F8';
  ctx.font = `800 26px ${monoFamily}`;
  const spotText =
    snapshot.spotPriceUsd !== null
      ? `$${snapshot.spotPriceUsd.toLocaleString('en-US', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })}`
      : '—';
  const chgText =
    snapshot.changePercent !== null
      ? ` (${snapshot.changePercent >= 0 ? '+' : ''}${snapshot.changePercent.toFixed(2)}%)`
      : '';
  ctx.fillText(`${spotText}${chgText}`, spotPillX + spotPillW / 2, headerTopY + 51);
  (ctx as any).direction = isAr ? 'rtl' : 'ltr';

  // Subtle horizontal divider under brand header
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, 154);
  ctx.lineTo(W - PAD, 154);
  ctx.stroke();

  // 3. Title Section
  const titleY = 196;
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#F5F6F8';
  ctx.font = `900 44px ${fontFamily}`;
  ctx.fillText(
    isAr ? 'تحليل اتجاه الذهب' : 'Gold Direction Analysis',
    isAr ? W - PAD : PAD,
    titleY
  );

  ctx.fillStyle = '#9EA4B0';
  ctx.font = `600 20px ${fontFamily}`;
  const formattedTs = formatSnapshotTimestamp(snapshot.computedAt, isAr);
  ctx.fillText(
    isAr ? `وقت التحليل: ${formattedTs}` : `Analysis Time: ${formattedTs}`,
    isAr ? W - PAD : PAD,
    titleY + 42
  );

  // 4. Primary Direction & Indicator Alignment Strength Hero Card
  const heroY = 272;
  const heroH = 228;
  const dColors = directionColors(snapshot.direction);

  drawRoundedRect(ctx, PAD, heroY, INNER_W, heroH, 22);
  ctx.fillStyle = '#0F1118';
  ctx.fill();
  ctx.strokeStyle = dColors.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Direction badge & big label
  const dirColX = isAr ? W - PAD - 34 : PAD + 34;
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#9EA4B0';
  ctx.font = `700 18px ${fontFamily}`;
  ctx.fillText(
    isAr ? 'الاتجاه الفني العام للذهب' : 'Primary Technical Gold Direction',
    dirColX,
    heroY + 42
  );

  ctx.fillStyle = dColors.accent;
  ctx.font = `900 62px ${fontFamily}`;
  ctx.fillText(
    isAr ? snapshot.directionLabelAr : snapshot.directionLabelEn,
    dirColX,
    heroY + 106
  );

  // Alignment Strength Metric on opposite side of hero card
  const alignColX = isAr ? PAD + 34 : W - PAD - 34;
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillStyle = '#9EA4B0';
  ctx.font = `700 17px ${fontFamily}`;
  ctx.fillText(
    isAr ? 'قوة توافق المؤشرات الفنية' : 'Technical Indicator Alignment',
    alignColX,
    heroY + 42
  );

  ctx.fillStyle = '#F5F6F8';
  ctx.font = `900 58px ${monoFamily}`;
  (ctx as any).direction = 'ltr';
  ctx.fillText(
    snapshot.alignmentPercent !== null ? `${snapshot.alignmentPercent}%` : '—',
    alignColX,
    heroY + 106
  );
  (ctx as any).direction = isAr ? 'rtl' : 'ltr';

  // Horizontal alignment strength bar
  const barX = PAD + 34;
  const barY = heroY + 152;
  const barW = INNER_W - 68;
  const barH = 12;
  drawRoundedRect(ctx, barX, barY, barW, barH, 6);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();

  if (snapshot.alignmentPercent !== null && snapshot.alignmentPercent > 0) {
    const fillW = Math.max(16, Math.round((barW * Math.min(100, snapshot.alignmentPercent)) / 100));
    const fillStartX = isAr ? barX + (barW - fillW) : barX;
    drawRoundedRect(ctx, fillStartX, barY, fillW, barH, 6);
    ctx.fillStyle = dColors.accent;
    ctx.fill();
  }

  // Honest alignment definition line (NEVER profit probability or price guarantee) — clamped to inner card width
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#B0B5BF';
  ctx.font = `600 17px ${fontFamily}`;
  const defText = isAr ? snapshot.alignmentDefinitionAr : snapshot.alignmentDefinitionEn;
  ctx.fillText(defText, isAr ? W - PAD - 34 : PAD + 34, heroY + 194, INNER_W - 68);

  // 5. Key Levels Bar (Support / Pivot / Resistance) when available
  const levelsY = 520;
  const levelsH = 74;
  drawRoundedRect(ctx, PAD, levelsY, INNER_W, levelsH, 16);
  ctx.fillStyle = '#0D0F15';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const levelItems = [
    {
      label: isAr ? 'الدعم الأقرب (S1)' : 'Support (S1)',
      val: snapshot.support1 !== null ? `$${snapshot.support1.toFixed(2)}` : '—',
      color: '#34D399',
    },
    {
      label: isAr ? 'نقطة الارتكاز (Pivot)' : 'Pivot Point',
      val: snapshot.pivot !== null ? `$${snapshot.pivot.toFixed(2)}` : '—',
      color: '#DFBE6F',
    },
    {
      label: isAr ? 'المقاومة الأقرب (R1)' : 'Resistance (R1)',
      val: snapshot.resistance1 !== null ? `$${snapshot.resistance1.toFixed(2)}` : '—',
      color: '#FB7185',
    },
  ];
  const colW = INNER_W / 3;
  levelItems.forEach((lv, idx) => {
    const cx = PAD + colW * idx + colW / 2;
    if (idx > 0) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.beginPath();
      ctx.moveTo(PAD + colW * idx, levelsY + 14);
      ctx.lineTo(PAD + colW * idx, levelsY + levelsH - 14);
      ctx.stroke();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8A8F99';
    ctx.font = `700 16px ${fontFamily}`;
    ctx.fillText(lv.label, cx, levelsY + 24);
    ctx.fillStyle = lv.color;
    ctx.font = `800 22px ${monoFamily}`;
    (ctx as any).direction = 'ltr';
    ctx.fillText(lv.val, cx, levelsY + 52, colW - 24);
    (ctx as any).direction = isAr ? 'rtl' : 'ltr';
  });

  // 6. Multi-Timeframe Breakdown Panel
  const tfPanelY = 616;
  const tfPanelH = 342;
  drawRoundedRect(ctx, PAD, tfPanelY, INNER_W, tfPanelH, 20);
  ctx.fillStyle = '#0F1118';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#DFBE6F';
  ctx.font = `800 22px ${fontFamily}`;
  ctx.fillText(
    isAr ? 'ملخص الأطر الزمنية (دعم / معارضة / حياد)' : 'Multi-Timeframe Breakdown (Support / Oppose / Neutral)',
    isAr ? W - PAD - 28 : PAD + 28,
    tfPanelY + 34
  );

  const displayFrames = snapshot.timeframes.slice(0, 5);
  if (displayFrames.length === 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8A8F99';
    ctx.font = `700 20px ${fontFamily}`;
    ctx.fillText(
      isAr ? 'بيانات الأطر الزمنية غير متاحة حالياً' : 'Timeframe data is currently unavailable',
      W / 2,
      tfPanelY + 185
    );
  } else {
    const rowStartY = tfPanelY + 64;
    const rowH = 52;
    displayFrames.forEach((tf, idx) => {
      const ry = rowStartY + idx * rowH;
      if (idx > 0) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.beginPath();
        ctx.moveTo(PAD + 24, ry);
        ctx.lineTo(W - PAD - 24, ry);
        ctx.stroke();
      }
      const centerY = ry + rowH / 2;
      const rColors = relationColors(tf.relationToPrimary);

      // Column 1: Timeframe label
      ctx.textAlign = isAr ? 'right' : 'left';
      ctx.fillStyle = '#F5F6F8';
      ctx.font = `800 20px ${fontFamily}`;
      ctx.fillText(isAr ? tf.labelAr : tf.labelEn, isAr ? W - PAD - 28 : PAD + 28, centerY);

      // Column 2: Frame direction
      ctx.textAlign = 'center';
      ctx.fillStyle =
        tf.direction === 'bullish'
          ? '#34D399'
          : tf.direction === 'bearish'
            ? '#FB7185'
            : tf.direction === 'neutral'
              ? '#DFBE6F'
              : '#8A8F99';
      ctx.font = `800 19px ${fontFamily}`;
      ctx.fillText(
        isAr ? tf.directionLabelAr : tf.directionLabelEn,
        isAr ? W - PAD - 330 : PAD + 330,
        centerY
      );

      // Column 3: Relation badge pill
      const badgeW = 220;
      const badgeH = 34;
      const badgeX = isAr ? PAD + 170 : W - PAD - 170 - badgeW;
      drawRoundedRect(ctx, badgeX, centerY - badgeH / 2, badgeW, badgeH, 10);
      ctx.fillStyle = rColors.bg;
      ctx.fill();
      ctx.strokeStyle = rColors.border;
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = rColors.text;
      ctx.font = `800 17px ${fontFamily}`;
      ctx.fillText(
        isAr ? tf.relationLabelAr : tf.relationLabelEn,
        badgeX + badgeW / 2,
        centerY
      );

      // Column 4: Alignment % (explicit LTR so % never flips in Arabic RTL)
      ctx.textAlign = isAr ? 'left' : 'right';
      ctx.fillStyle = '#D4D7DE';
      ctx.font = `700 20px ${monoFamily}`;
      (ctx as any).direction = 'ltr';
      ctx.fillText(
        tf.alignmentPercent !== null ? `${tf.alignmentPercent}%` : '—',
        isAr ? PAD + 28 : W - PAD - 28,
        centerY
      );
      (ctx as any).direction = isAr ? 'rtl' : 'ltr';
    });
  }

  // 7. Technical Reasons Summary Panel
  const reasonsY = 980;
  const reasonsH = 228;
  drawRoundedRect(ctx, PAD, reasonsY, INNER_W, reasonsH, 20);
  ctx.fillStyle = '#0F1118';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#DFBE6F';
  ctx.font = `800 21px ${fontFamily}`;
  ctx.fillText(
    isAr ? 'ملخص الأسباب الفنية' : 'Technical Reasons Summary',
    isAr ? W - PAD - 28 : PAD + 28,
    reasonsY + 34
  );

  const reasonsList = (isAr ? snapshot.technicalReasonsAr : snapshot.technicalReasonsEn).slice(0, 3);
  ctx.fillStyle = '#D4D7DE';
  ctx.font = `600 18px ${fontFamily}`;
  let curY = reasonsY + 72;
  const maxReasonW = INNER_W - 72;
  const maxBottomY = reasonsY + reasonsH - 18;
  for (const reason of reasonsList) {
    const remainingLines = Math.floor((maxBottomY - curY) / 26) + 1;
    if (remainingLines < 1) break;
    const bullet = `• ${reason}`;
    const wrapped = wrapTextLines(ctx, bullet, maxReasonW, Math.min(2, remainingLines));
    for (const line of wrapped) {
      if (curY > maxBottomY) break;
      ctx.fillText(line, isAr ? W - PAD - 28 : PAD + 28, curY, maxReasonW);
      curY += 26;
    }
    curY += 5;
  }

  // 8. Footer Brand Lockup (goldpulselive.com + Gold Prices. Every Day. + Informational Note)
  const footerLineY = 1232;
  ctx.strokeStyle = 'rgba(201, 162, 75, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(PAD, footerLineY);
  ctx.lineTo(W - PAD, footerLineY);
  ctx.stroke();

  (ctx as any).direction = 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#DFBE6F';
  ctx.font = `800 24px ${monoFamily}`;
  ctx.fillText('goldpulselive.com', isAr ? W - PAD : PAD, 1266);

  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillStyle = '#F5F6F8';
  ctx.font = `700 21px "Inter", "Segoe UI", system-ui, sans-serif`;
  ctx.fillText('Gold Prices. Every Day.', isAr ? PAD : W - PAD, 1266);
  (ctx as any).direction = isAr ? 'rtl' : 'ltr';

  ctx.textAlign = 'center';
  ctx.fillStyle = '#7E8492';
  ctx.font = `600 15px ${fontFamily}`;
  ctx.fillText(
    isAr
      ? 'قراءة فنية معلوماتية من محرك GoldPulse Live — لا تُعد توصية استثمارية أو ضماناً لحركة السعر'
      : 'Informational technical readout from GoldPulse Live Engine — not investment advice or a price guarantee',
    W / 2,
    1304
  );

  // Encode genuine PNG Blob + Data URL
  const dataUrl = canvas.toDataURL('image/png');
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => {
        if (b) resolve(b);
        else reject(new Error('Failed to encode analysis PNG blob'));
      },
      'image/png',
      1.0
    );
  });

  return {
    canvas,
    blob,
    dataUrl,
    fileName: buildFileName(snapshot),
    width: W,
    height: H,
    logoLoaded,
    logoNaturalWidth,
    logoNaturalHeight,
    snapshotId: snapshot.snapshotId,
  };
}

function triggerBrowserBlobDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 1500);
  } catch {
    URL.revokeObjectURL(url);
    throw new Error('Download trigger failed');
  }
}

function isCapacitorNativeWebView(): boolean {
  try {
    const cap = (typeof window !== 'undefined' ? (window as any).Capacitor : null);
    return Boolean(cap && typeof cap.isNativePlatform === 'function' && cap.isNativePlatform());
  } catch {
    return false;
  }
}

export async function downloadGoldAnalysisImage(
  snapshot: GoldDirectionAnalysisSnapshot,
  language: 'ar' | 'en' = 'ar'
): Promise<RenderedGoldAnalysisImage> {
  const rendered = await renderGoldAnalysisSnapshotToCanvas(snapshot, language);
  if (isCapacitorNativeWebView()) {
    // Android WebView without native DownloadListener silently ignores blob <a download>.
    // Try native Web Share file sheet first; otherwise return webview-preview so UI shows an honest save/preview modal (never fake success!).
    const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;
    if (nav && typeof nav.share === 'function') {
      try {
        const file = new File([rendered.blob], rendered.fileName, { type: 'image/png' });
        if (typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
          await nav.share({ files: [file], title: rendered.fileName });
          return { ...rendered, deliveryMode: 'browser-download' };
        }
      } catch {
        // Fall through to honest in-app preview modal
      }
    }
    return { ...rendered, deliveryMode: 'webview-preview' };
  }
  triggerBrowserBlobDownload(rendered.blob, rendered.fileName);
  return { ...rendered, deliveryMode: 'browser-download' };
}

export async function shareGoldAnalysisImage(
  snapshot: GoldDirectionAnalysisSnapshot,
  language: 'ar' | 'en' = 'ar'
): Promise<ShareGoldAnalysisResult> {
  const isAr = language === 'ar';
  const rendered = await renderGoldAnalysisSnapshotToCanvas(snapshot, language);
  const file = new File([rendered.blob], rendered.fileName, { type: 'image/png' });
  const shareTitle = isAr ? 'تحليل اتجاه الذهب — نبض الذهب مباشر' : 'Gold Direction Analysis — نبض الذهب مباشر';
  const alignPart =
    snapshot.alignmentPercent !== null
      ? isAr
        ? ` (قوة توافق المؤشرات الفنية: ${snapshot.alignmentPercent}%)`
        : ` (Technical Indicator Alignment: ${snapshot.alignmentPercent}%)`
      : '';
  const shareText = isAr
    ? `تحليل اتجاه الذهب على GoldPulse Live: ${snapshot.directionLabelAr}${alignPart}\n${snapshot.timeframeSummaryAr}\nhttps://goldpulselive.com/technical-analysis`
    : `GoldPulse Live Gold Direction Analysis: ${snapshot.directionLabelEn}${alignPart}\n${snapshot.timeframeSummaryEn}\nhttps://goldpulselive.com/technical-analysis`;

  const nav = typeof navigator !== 'undefined' ? (navigator as any) : null;

  // 1. Primary path: Native OS / Mobile Web Share API with PNG File attached
  if (nav && typeof nav.share === 'function') {
    try {
      const canShareFiles =
        typeof nav.canShare === 'function' ? Boolean(nav.canShare({ files: [file] })) : false;
      if (canShareFiles) {
        await nav.share({
          title: shareTitle,
          text: shareText,
          files: [file],
        });
        return {
          ok: true,
          method: 'web-share-file',
          fileName: rendered.fileName,
          messageAr: 'تمت مشاركة صورة التحليل بنجاح.',
          messageEn: 'Analysis image shared successfully.',
        };
      }

      // 2. Fallback: Web Share text + automatic PNG download so user keeps the image
      triggerBrowserBlobDownload(rendered.blob, rendered.fileName);
      await nav.share({
        title: shareTitle,
        text: shareText,
        url: 'https://goldpulselive.com/technical-analysis',
      });
      return {
        ok: true,
        method: 'web-share-text-and-download',
        fileName: rendered.fileName,
        messageAr: 'تم تنزيل صورة التحليل وفتح قائمة المشاركة.',
        messageEn: 'Analysis image downloaded and share sheet opened.',
      };
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        return {
          ok: false,
          method: 'cancelled',
          fileName: rendered.fileName,
          messageAr: 'تم إلغاء المشاركة.',
          messageEn: 'Share cancelled.',
        };
      }
      // Fall through to reliable download + clipboard copy fallback
    }
  }

  // 3. Reliable Desktop / Unsupported Browser Fallback: Download PNG + Copy Summary Text
  triggerBrowserBlobDownload(rendered.blob, rendered.fileName);
  let copied = false;
  if (nav?.clipboard && typeof nav.clipboard.writeText === 'function') {
    try {
      await nav.clipboard.writeText(shareText);
      copied = true;
    } catch {
      copied = false;
    }
  }

  return {
    ok: true,
    method: copied ? 'download-and-copy' : 'download-only',
    fileName: rendered.fileName,
    messageAr: copied
      ? 'تم تنزيل صورة التحليل ونسخ ملخص التحليل للمشاركة الفورية.'
      : 'تم تنزيل صورة التحليل عالية الدقة — يمكنك مشاركتها مباشرة من جهازك.',
    messageEn: copied
      ? 'Analysis PNG downloaded and summary copied to clipboard for instant sharing.'
      : 'High-resolution analysis PNG downloaded — ready to share from your device.',
  };
}
