import { withBasePath } from './localeUrl';

export interface DailyGoldCardInput {
  countryName: string;
  currencySymbol: string;
  currencyCode: string;
  decimals: number;
  xauUsd: number;
  xauPct: number;
  k24: number;
  k22: number;
  k21: number;
  k18: number;
  pound: number;
  fairGapEgp?: number | null;
  verdictLabel?: string;
  isAr: boolean;
}

function fmtCardPrice(val: number, decimals: number): string {
  if (!Number.isFinite(val) || val <= 0) return '—';
  return val.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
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

function loadBrandEmblem(): Promise<HTMLImageElement | null> {
  if (typeof window === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img.naturalWidth > 0 ? img : null);
    img.onerror = () => resolve(null);
    img.src = withBasePath('/assets/goldprice/processed/goldpulselive-emblem.png');
  });
}

export async function generateCountryGoldShareCard(
  input: DailyGoldCardInput
): Promise<{ blob: Blob; dataUrl: string; fileName: string }> {
  const size = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D Canvas unavailable');
  }

  const isAr = input.isAr;

  // Obsidian Liquid Luxury Background
  const bgGrad = ctx.createRadialGradient(540, 220, 80, 540, 540, 880);
  bgGrad.addColorStop(0, '#222228');
  bgGrad.addColorStop(0.55, '#121216');
  bgGrad.addColorStop(1, '#09090B');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle metallic highlight border frame
  drawRoundedRect(ctx, 36, 36, size - 72, size - 72, 42);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  // Header Brand & Date Strip
  const emblem = await loadBrandEmblem();
  if (emblem) {
    ctx.drawImage(emblem, 76, 74, 72, 72);
  }

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 32px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText('GoldPulse Live', emblem ? 166 : 76, 98);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 20px "IBM Plex Sans Arabic", system-ui, sans-serif';
  const nowStr = new Date().toLocaleString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  ctx.fillText(nowStr, emblem ? 166 : 76, 134);

  // Global Spot Badge Top-Right
  const up = input.xauPct >= 0;
  drawRoundedRect(ctx, size - 376, 74, 300, 74, 24);
  ctx.fillStyle = up ? 'rgba(16, 185, 129, 0.16)' : 'rgba(244, 63, 94, 0.16)';
  ctx.fill();
  ctx.strokeStyle = up ? 'rgba(16, 185, 129, 0.45)' : 'rgba(244, 63, 94, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'right';
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '700 18px system-ui, sans-serif';
  ctx.fillText('XAU/USD SPOT', size - 98, 98);

  ctx.fillStyle = up ? '#34D399' : '#FB7185';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(
    `$${fmtCardPrice(input.xauUsd, 2)}  (${up ? '+' : ''}${input.xauPct.toFixed(2)}%)`,
    size - 98,
    129
  );

  // Country Main Headline
  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  const titleX = isAr ? size - 78 : 78;
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 46px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(
    isAr ? `أسعار الذهب اليوم في ${input.countryName}` : `Live Gold Prices in ${input.countryName}`,
    titleX,
    230
  );

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '700 24px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(
    isAr
      ? `الأسعار الفورية بالـ ${input.currencySymbol} (${input.currencyCode})`
      : `Spot Gram Equivalents in ${input.currencyCode}`,
    titleX,
    278
  );

  // 5 Karat & Gold Pound Glass Cards
  const cards = [
    {
      title: isAr ? 'عيار 24' : '24K Pure',
      value: fmtCardPrice(input.k24, input.decimals),
      accent: '#FFFFFF',
    },
    {
      title: isAr ? 'عيار 22' : '22K Gold',
      value: fmtCardPrice(input.k22, input.decimals),
      accent: '#E4E4E7',
    },
    {
      title: isAr ? 'عيار 21' : '21K Gold',
      value: fmtCardPrice(input.k21, input.decimals),
      accent: '#FDE68A',
    },
    {
      title: isAr ? 'عيار 18' : '18K Gold',
      value: fmtCardPrice(input.k18, input.decimals),
      accent: '#E4E4E7',
    },
  ];

  const cardW = 450;
  const cardH = 165;
  const startY = 330;
  const positions = [
    { x: 76, y: startY },
    { x: size - 76 - cardW, y: startY },
    { x: 76, y: startY + cardH + 24 },
    { x: size - 76 - cardW, y: startY + cardH + 24 },
  ];

  cards.forEach((c, idx) => {
    const pos = positions[idx];
    drawRoundedRect(ctx, pos.x, pos.y, cardW, cardH, 28);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = idx === 2 ? 'rgba(253, 230, 138, 0.45)' : 'rgba(255, 255, 255, 0.14)';
    ctx.stroke();

    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#A1A1AA';
    ctx.font = '800 24px "IBM Plex Sans Arabic", system-ui, sans-serif';
    ctx.fillText(c.title, pos.x + cardW / 2, pos.y + 48);

    ctx.direction = 'ltr';
    ctx.fillStyle = c.accent;
    ctx.font = '900 46px system-ui, sans-serif';
    ctx.fillText(`${c.value} ${input.currencyCode}`, pos.x + cardW / 2, pos.y + 112);
  });

  // Full-width Gold Pound Card
  const poundY = startY + cardH * 2 + 48;
  drawRoundedRect(ctx, 76, poundY, size - 152, 135, 28);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.stroke();

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = isAr ? 'right' : 'left';
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '800 28px "IBM Plex Sans Arabic", system-ui, sans-serif';
  ctx.fillText(
    isAr ? 'سعر الجنيه الذهب (8 جرام عيار 21)' : '8g Gold Sovereign Coin (21K)',
    isAr ? size - 114 : 114,
    poundY + 68
  );

  ctx.direction = 'ltr';
  ctx.textAlign = isAr ? 'left' : 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(
    `${fmtCardPrice(input.pound, 0)} ${input.currencyCode}`,
    isAr ? 114 : size - 114,
    poundY + 68
  );

  // Market Insight / Fair Price Gap Strip
  const infoY = poundY + 162;
  drawRoundedRect(ctx, 76, infoY, size - 152, 96, 22);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.stroke();

  ctx.direction = isAr ? 'rtl' : 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#E4E4E7';
  ctx.font = '700 23px "IBM Plex Sans Arabic", system-ui, sans-serif';
  const insightLine =
    typeof input.fairGapEgp === 'number' && Number.isFinite(input.fairGapEgp)
      ? isAr
        ? `فجوة الصاغة عن السعر العادل في مصر: ${input.fairGapEgp > 0 ? '+' : ''}${Math.round(input.fairGapEgp)} ج.م/جم`
        : `Egypt Fair Price Gap: ${input.fairGapEgp > 0 ? '+' : ''}${Math.round(input.fairGapEgp)} EGP/g`
      : input.verdictLabel
        ? isAr
          ? `قراءة التحليل الفني المباشر للذهب: ${input.verdictLabel}`
          : `Live Technical Verdict: ${input.verdictLabel}`
        : isAr
          ? 'تحديث لحظي بدون مصنعية أو دمغة — نبض الذهب مباشر'
          : 'Real-time raw spot equivalent — GoldPulse Live';
  ctx.fillText(insightLine, size / 2, infoY + 49);

  // Footer
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#A1A1AA';
  ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('goldpulselive.com  ·  Real-Time Global & Arab Gold Tracker', size / 2, size - 68);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG'));
    }, 'image/png');
  });
  const dataUrl = canvas.toDataURL('image/png');
  const stamp = new Date().toISOString().slice(0, 10);
  const fileName = `goldpulselive-${input.currencyCode.toLowerCase()}-${stamp}.png`;
  return { blob, dataUrl, fileName };
}

export function buildWhatsAppGoldShareText(input: DailyGoldCardInput): string {
  if (input.isAr) {
    return [
      `📊 *أسعار الذهب اليوم في ${input.countryName}* (تحديث مباشر)`,
      `• عيار 24: *${fmtCardPrice(input.k24, input.decimals)} ${input.currencySymbol}*`,
      `• عيار 21: *${fmtCardPrice(input.k21, input.decimals)} ${input.currencySymbol}*`,
      `• عيار 18: *${fmtCardPrice(input.k18, input.decimals)} ${input.currencySymbol}*`,
      `• الجنيه الذهب: *${fmtCardPrice(input.pound, 0)} ${input.currencySymbol}*`,
      `🌍 الأونصة عالمياً: *$${fmtCardPrice(input.xauUsd, 2)}* (${input.xauPct >= 0 ? '+' : ''}${input.xauPct.toFixed(2)}%)`,
      `🔗 تابع التحديث لحظة بلحظة على نبض الذهب مباشر:`,
      `https://goldpulselive.com`,
    ].join('\n');
  }
  return [
    `📊 *Live Gold Prices in ${input.countryName}*`,
    `• 24K: *${fmtCardPrice(input.k24, input.decimals)} ${input.currencyCode}*`,
    `• 21K: *${fmtCardPrice(input.k21, input.decimals)} ${input.currencyCode}*`,
    `• 18K: *${fmtCardPrice(input.k18, input.decimals)} ${input.currencyCode}*`,
    `• Gold Coin (8g): *${fmtCardPrice(input.pound, 0)} ${input.currencyCode}*`,
    `🌍 Global Spot: *$${fmtCardPrice(input.xauUsd, 2)}* (${input.xauPct >= 0 ? '+' : ''}${input.xauPct.toFixed(2)}%)`,
    `🔗 Track live on https://goldpulselive.com`,
  ].join('\n');
}
