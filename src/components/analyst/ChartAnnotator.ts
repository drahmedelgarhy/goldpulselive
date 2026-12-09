import { AIAnalysisResult } from '../../types/chartAnalyst';
import {
  DEFAULT_LAYER_VISIBILITY,
  formatInstitutionalPrice,
  renderInstitutionalChartOnCanvas,
} from './SmartAnnotationLayout';

export class ChartAnnotator {
  /**
   * Generates a clean, collision-free 1600x920 Institutional PNG snapshot when synchronized
   * OHLCV candles are present, preserving rawImageUrl untouched.
   * For uncalibrated legacy/aborted images without candles, avoids inventing pixel Y-coordinates.
   */
  public static async generateAnnotatedImage(
    originalImageDataUrl: string,
    analysis: AIAnalysisResult
  ): Promise<string> {
    if (
      Array.isArray(analysis.ohlcvCandles) &&
      analysis.ohlcvCandles.length >= 5 &&
      typeof document !== 'undefined'
    ) {
      const width = 1600;
      const height = 920;
      const headerHeight = 56;
      const footerHeight = 38;
      const chartHeight = height - headerHeight - footerHeight;

      const outCanvas = document.createElement('canvas');
      outCanvas.width = width;
      outCanvas.height = height;
      const ctx = outCanvas.getContext('2d');

      if (ctx) {
        ctx.fillStyle = '#070709';
        ctx.fillRect(0, 0, width, height);

        // Render Institutional Chart Plot into dedicated chart region
        const chartCanvas = document.createElement('canvas');
        chartCanvas.width = width;
        chartCanvas.height = chartHeight;
        const chartCtx = chartCanvas.getContext('2d');
        if (chartCtx) {
          renderInstitutionalChartOnCanvas(
            chartCtx,
            width,
            chartHeight,
            analysis.ohlcvCandles,
            analysis,
            {
              layers: DEFAULT_LAYER_VISIBILITY,
              detailMode: 'standard',
              viewportRange: {
                startIndex: Math.max(0, analysis.ohlcvCandles.length - 95),
                endIndex: analysis.ohlcvCandles.length,
                fitTradeSetup: true,
              },
              showWatermark: true,
            }
          );
          ctx.drawImage(chartCanvas, 0, headerHeight, width, chartHeight);
        }

        // Top Institutional Executive Banner
        ctx.fillStyle = '#0B0B0F';
        ctx.fillRect(0, 0, width, headerHeight);
        ctx.strokeStyle = '#C9A24B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, headerHeight);
        ctx.lineTo(width, headerHeight);
        ctx.stroke();

        const confRaw = analysis.evaluationMetrics?.analysisConfidence as any;
        const qualRaw = analysis.evaluationMetrics?.setupQuality as any;
        const confScore =
          typeof confRaw === 'number'
            ? confRaw
            : typeof confRaw?.score === 'number'
            ? confRaw.score
            : Number(analysis.confidenceScore ?? 0);
        const setupQuality =
          typeof qualRaw === 'number'
            ? qualRaw
            : typeof qualRaw?.score === 'number'
            ? qualRaw.score
            : Number(analysis.goldPulseScore ?? 0);

        ctx.fillStyle = '#F5F6F8';
        ctx.font = '800 18px Cairo, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `GoldPulse Live QUANT  •  ${analysis.pairSymbol || 'ASSET'} (${analysis.timeframe || 'H1'})`,
          24,
          headerHeight / 2
        );

        const isBuy = analysis.tradeType === 'BUY';
        const isSell = analysis.tradeType === 'SELL';
        const badgeColor = isBuy ? '#DFBE6F' : isSell ? '#B0B5BF' : '#D4D7DE';
        const badgeText = `${analysis.tradeType || 'WAIT'}${
          analysis.riskRewardRatio && analysis.tradeType !== 'WAIT'
            ? `  |  R:R ${analysis.riskRewardRatio}`
            : ''
        }`;

        ctx.font = '800 14px ui-monospace, SFMono-Regular, Menlo, monospace';
        const badgeW = Math.max(120, badgeText.length * 9 + 28);
        const badgeX = width - badgeW - 24;
        const badgeY = (headerHeight - 32) / 2;

        ctx.fillStyle = badgeColor;
        ctx.beginPath();
        ctx.roundRect(badgeX, badgeY, badgeW, 32, 6);
        ctx.fill();

        ctx.fillStyle = '#050506';
        ctx.textAlign = 'center';
        ctx.fillText(badgeText, badgeX + badgeW / 2, headerHeight / 2);

        const metaTxt = `Live: ${formatInstitutionalPrice(analysis.currentPrice)}   •   Data Conf: ${confScore}%   •   Setup Quality: ${setupQuality}% (${analysis.setupGrade})`;
        ctx.fillStyle = '#D4D7DE';
        ctx.font = '600 13px Cairo, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(metaTxt, badgeX - 18, headerHeight / 2);

        // Footer Legend Strip
        const footerTop = height - footerHeight;
        ctx.fillStyle = '#0A0A0D';
        ctx.fillRect(0, footerTop, width, footerHeight);
        ctx.strokeStyle = '#26272E';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, footerTop);
        ctx.lineTo(width, footerTop);
        ctx.stroke();

        const legendItems = [
          { color: '#D4D7DE', label: 'Entry Zone' },
          { color: '#B0B5BF', label: 'Stop Loss & Supply/OB-' },
          { color: '#DFBE6F', label: 'Take Profit & Demand/OB+' },
          { color: '#D4D7DE', label: 'Fair Value Gap (FVG)' },
          { color: '#C9A24B', label: 'Liquidity & Current Price' },
        ];

        ctx.font = '600 12px Cairo, sans-serif';
        ctx.textAlign = 'left';
        let lx = 24;
        const lyCenter = footerTop + footerHeight / 2;
        for (const item of legendItems) {
          ctx.fillStyle = item.color;
          ctx.fillRect(lx, lyCenter - 5, 10, 10);
          ctx.fillStyle = '#D4D7DE';
          ctx.fillText(item.label, lx + 16, lyCenter);
          lx += item.label.length * 7 + 44;
        }

        ctx.fillStyle = '#8A8F99';
        ctx.textAlign = 'right';
        ctx.fillText(
          `Native Zero-Cost Quant Engine • ${analysis.detectedSource || 'Market Feed'}`,
          width - 24,
          lyCenter
        );

        return outCanvas.toDataURL('image/png', 1.0);
      }
    }

    // Fallback when no synchronized OHLCV candles exist: keep image honest & never invent coordinates
    return new Promise((resolve) => {
      if (!originalImageDataUrl) {
        resolve('');
        return;
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(originalImageDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const headerH = Math.max(42, Math.round(canvas.height * 0.065));
        ctx.fillStyle = 'rgba(5, 5, 6, 0.92)';
        ctx.fillRect(0, 0, canvas.width, headerH);
        ctx.strokeStyle = '#C9A24B';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, headerH);
        ctx.lineTo(canvas.width, headerH);
        ctx.stroke();

        ctx.fillStyle = '#F5F6F8';
        ctx.font = `700 ${Math.max(12, Math.round(canvas.width * 0.015))}px Cairo, sans-serif`;
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `GoldPulse Live AI • ${analysis.pairSymbol || 'Chart'} (${analysis.timeframe || '-'}) • ${analysis.tradeType || 'WAIT'}`,
          16,
          headerH / 2
        );

        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(originalImageDataUrl);
      img.src = originalImageDataUrl;
    });
  }
}
