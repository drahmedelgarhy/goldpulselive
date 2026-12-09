import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
  Download,
  Layers,
  Eye,
  Crosshair,
} from 'lucide-react';
import { AIAnalysisResult, CandleDataPoint } from '../../types/chartAnalyst';
import { useTheme } from '../../providers/AppConfigProvider';
import {
  ChartDetailDensity,
  ChartLayerVisibility,
  DEFAULT_LAYER_VISIBILITY,
  InteractiveHitZone,
  SmartAnnotationPlan,
  computeEmaSeries,
  formatInstitutionalPrice,
  formatInstitutionalTime,
  renderInstitutionalChartOnCanvas,
} from './SmartAnnotationLayout';

interface InstitutionalChartCanvasProps {
  analysis: AIAnalysisResult;
  onExportPng?: (dataUrl: string) => void;
}

const LAYER_TOGGLE_ITEMS: Array<{ key: keyof ChartLayerVisibility; labelAr: string }> = [
  { key: 'candlesticks', labelAr: 'الشموع' },
  { key: 'ema', labelAr: 'EMA' },
  { key: 'fvg', labelAr: 'FVG / IFVG' },
  { key: 'orderBlocks', labelAr: 'Order Blocks' },
  { key: 'liquidity', labelAr: 'السيولة' },
  { key: 'structure', labelAr: 'BOS / CHoCH' },
  { key: 'tradeSetup', labelAr: 'الدخول والأهداف' },
  { key: 'supportResistance', labelAr: 'الدعم والمقاومة' },
];

export const InstitutionalChartCanvas: React.FC<InstitutionalChartCanvasProps> = ({
  analysis,
  onExportPng,
}) => {
  const { resolvedTheme } = useTheme();
  const candles: CandleDataPoint[] = useMemo(
    () => (Array.isArray(analysis.ohlcvCandles) ? analysis.ohlcvCandles : []),
    [analysis.ohlcvCandles]
  );

  const [detailMode, setDetailMode] = useState<ChartDetailDensity>('standard');
  const [layers, setLayers] = useState<ChartLayerVisibility>({ ...DEFAULT_LAYER_VISIBILITY });
  const [fitTradeSetup, setFitTradeSetup] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);

  const defaultWindowCount = Math.min(candles.length, 95);
  const [sliceRange, setSliceRange] = useState<{ start: number; end: number }>(() => ({
    start: Math.max(0, candles.length - defaultWindowCount),
    end: candles.length,
  }));
  const [yScaleMult, setYScaleMult] = useState<number>(1);
  const [yPanRatio, setYPanRatio] = useState<number>(0);
  const [crosshair, setCrosshair] = useState<{ x: number; y: number } | null>(null);
  const [hoveredHit, setHoveredHit] = useState<InteractiveHitZone | null>(null);
  const [hoveredCandleIdx, setHoveredCandleIdx] = useState<number | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasWrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lastPlanRef = useRef<SmartAnnotationPlan | null>(null);
  const [canvasCssSize, setCanvasCssSize] = useState<{ w: number; h: number }>({ w: 960, h: 560 });

  const dragStateRef = useRef<{
    active: boolean;
    mode: 'pan_x' | 'scale_y';
    startX: number;
    startY: number;
    initStart: number;
    initEnd: number;
    initYMult: number;
    initYPan: number;
  } | null>(null);

  const pinchDistRef = useRef<number | null>(null);

  // Sync default slice whenever a fresh analysis arrives
  useEffect(() => {
    const win = Math.min(candles.length, 95);
    setSliceRange({
      start: Math.max(0, candles.length - win),
      end: candles.length,
    });
    setYScaleMult(1);
    setYPanRatio(0);
    setCrosshair(null);
    setHoveredHit(null);
    setHoveredCandleIdx(null);
  }, [analysis.id, candles.length]);

  // Responsive ResizeObserver
  useEffect(() => {
    const wrap = canvasWrapRef.current;
    if (!wrap) return;

    const updateSize = () => {
      const rect = wrap.getBoundingClientRect();
      const w = Math.max(236, Math.floor(rect.width));
      const h = isFullscreen
        ? Math.max(420, window.innerHeight - 170)
        : w < 360
        ? 390
        : w < 540
        ? 410
        : w < 720
        ? 440
        : 560;
      setCanvasCssSize({ w, h });
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(wrap);
    window.addEventListener('resize', updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateSize);
    };
  }, [isFullscreen]);

  // Precompute EMA 20 / 50 for the live crosshair readout bar
  const emaReadouts = useMemo(() => {
    const closes = candles.map((c) => c.close);
    return {
      ema20: computeEmaSeries(closes, 20),
      ema50: computeEmaSeries(closes, 50),
    };
  }, [candles]);

  // Render Canvas at native devicePixelRatio
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || candles.length < 2) return;

    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(canvasCssSize.w * dpr);
    canvas.height = Math.round(canvasCssSize.h * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    const plan = renderInstitutionalChartOnCanvas(
      ctx,
      canvasCssSize.w,
      canvasCssSize.h,
      candles,
      analysis,
      {
        layers,
        detailMode,
        viewportRange: {
          startIndex: sliceRange.start,
          endIndex: sliceRange.end,
          fitTradeSetup,
          yScaleMultiplier: yScaleMult,
          yPanOffsetRatio: yPanRatio,
        },
        crosshair,
        hoveredHitId: hoveredHit?.id || null,
        showWatermark: true,
        theme: resolvedTheme,
      }
    );
    ctx.restore();
    lastPlanRef.current = plan;
  }, [
    candles,
    analysis,
    canvasCssSize,
    layers,
    detailMode,
    sliceRange,
    fitTradeSetup,
    yScaleMult,
    yPanRatio,
    crosshair,
    hoveredHit,
    resolvedTheme,
  ]);

  const zoomBy = useCallback(
    (factor: number, anchorRatio = 0.72) => {
      if (candles.length < 15) return;
      const curSpan = sliceRange.end - sliceRange.start;
      const newSpan = Math.round(
        Math.max(Math.min(candles.length, 22), Math.min(candles.length, curSpan * factor))
      );
      const anchorIndex = sliceRange.start + Math.round(curSpan * anchorRatio);
      let newStart = Math.round(anchorIndex - newSpan * anchorRatio);
      let newEnd = newStart + newSpan;
      if (newEnd > candles.length) {
        newEnd = candles.length;
        newStart = Math.max(0, newEnd - newSpan);
      }
      if (newStart < 0) {
        newStart = 0;
        newEnd = Math.min(candles.length, newSpan);
      }
      setSliceRange({ start: newStart, end: newEnd });
    },
    [candles.length, sliceRange]
  );

  const handleResetView = () => {
    const win = Math.min(candles.length, 95);
    setSliceRange({ start: Math.max(0, candles.length - win), end: candles.length });
    setYScaleMult(1);
    setYPanRatio(0);
    setFitTradeSetup(true);
  };

  const handleToggleLayer = (key: keyof ChartLayerVisibility) => {
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = e.clientX - rect.left;
    const plan = lastPlanRef.current;
    const ratio = plan
      ? Math.max(
          0.1,
          Math.min(
            0.95,
            (relX - plan.viewport.plotLeft) /
              Math.max(40, plan.viewport.candlesAreaRight - plan.viewport.plotLeft)
          )
        )
      : 0.7;
    zoomBy(e.deltaY > 0 ? 1.18 : 0.84, ratio);
  };

  const updatePointerInspection = (clientX: number, clientY: number, el: HTMLCanvasElement) => {
    const rect = el.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    setCrosshair({ x, y });

    const plan = lastPlanRef.current;
    if (!plan) return;
    const vp = plan.viewport;

    if (x >= vp.plotLeft && x <= vp.candlesAreaRight && vp.visibleCandles.length > 0) {
      const localIdx = Math.max(
        0,
        Math.min(vp.visibleCandles.length - 1, Math.floor((x - vp.plotLeft) / vp.stepW))
      );
      setHoveredCandleIdx(vp.startIndex + localIdx);
    } else {
      setHoveredCandleIdx(null);
    }

    // Reverse iteration prefers top-most trade setup or smaller specific badges over wide background boxes
    let found: InteractiveHitZone | null = null;
    for (let i = plan.hitZones.length - 1; i >= 0; i--) {
      const hz = plan.hitZones[i];
      if (
        x >= hz.rect.x &&
        x <= hz.rect.x + hz.rect.width &&
        y >= hz.rect.y &&
        y <= hz.rect.y + hz.rect.height
      ) {
        found = hz;
        break;
      }
    }
    setHoveredHit(found);
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const plan = lastPlanRef.current;
    const isOverYAxis = plan ? x >= plan.viewport.plotRight : false;

    dragStateRef.current = {
      active: true,
      mode: isOverYAxis ? 'scale_y' : 'pan_x',
      startX: e.clientX,
      startY: e.clientY,
      initStart: sliceRange.start,
      initEnd: sliceRange.end,
      initYMult: yScaleMult,
      initYPan: yPanRatio,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const drag = dragStateRef.current;
    if (drag?.active) {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (drag.mode === 'scale_y') {
        const nextMult = Math.max(0.45, Math.min(3.5, drag.initYMult * (1 - dy * 0.004)));
        setYScaleMult(nextMult);
      } else {
        const plan = lastPlanRef.current;
        const stepW = plan?.viewport.stepW || 8;
        const shiftCandles = Math.round(-dx / Math.max(4, stepW));
        const span = drag.initEnd - drag.initStart;
        let nextStart = drag.initStart + shiftCandles;
        let nextEnd = nextStart + span;
        if (nextStart < 0) {
          nextStart = 0;
          nextEnd = span;
        }
        if (nextEnd > candles.length) {
          nextEnd = candles.length;
          nextStart = Math.max(0, nextEnd - span);
        }
        setSliceRange({ start: nextStart, end: nextEnd });
        if (Math.abs(dy) > 4) {
          const nextPan = Math.max(-0.45, Math.min(0.45, drag.initYPan + dy / 500));
          setYPanRatio(nextPan);
        }
      }
    }
    updatePointerInspection(e.clientX, e.clientY, e.currentTarget);
  };

  const handleMouseUp = () => {
    dragStateRef.current = null;
  };

  const handleMouseLeave = () => {
    dragStateRef.current = null;
    setCrosshair(null);
    setHoveredHit(null);
    setHoveredCandleIdx(null);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      const t = e.touches[0];
      dragStateRef.current = {
        active: true,
        mode: 'pan_x',
        startX: t.clientX,
        startY: t.clientY,
        initStart: sliceRange.start,
        initEnd: sliceRange.end,
        initYMult: yScaleMult,
        initYPan: yPanRatio,
      };
      pinchDistRef.current = null;
    } else if (e.touches.length === 2) {
      dragStateRef.current = null;
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchDistRef.current = Math.hypot(dx, dy);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1 && dragStateRef.current?.active) {
      const t = e.touches[0];
      const drag = dragStateRef.current;
      const dx = t.clientX - drag.startX;
      const stepW = lastPlanRef.current?.viewport.stepW || 7;
      const shiftCandles = Math.round(-dx / Math.max(4, stepW));
      const span = drag.initEnd - drag.initStart;
      let nextStart = drag.initStart + shiftCandles;
      let nextEnd = nextStart + span;
      if (nextStart < 0) {
        nextStart = 0;
        nextEnd = span;
      }
      if (nextEnd > candles.length) {
        nextEnd = candles.length;
        nextStart = Math.max(0, nextEnd - span);
      }
      setSliceRange({ start: nextStart, end: nextEnd });
    } else if (e.touches.length === 2 && pinchDistRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = pinchDistRef.current / Math.max(20, dist);
      pinchDistRef.current = dist;
      zoomBy(Math.max(0.85, Math.min(1.18, ratio)), 0.5);
    }
  };

  const handleTouchEnd = () => {
    dragStateRef.current = null;
    pinchDistRef.current = null;
  };

  const handleExportCurrentPng = () => {
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = 1600;
    exportCanvas.height = 920;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    renderInstitutionalChartOnCanvas(ctx, 1600, 920, candles, analysis, {
      layers,
      detailMode,
      viewportRange: {
        startIndex: sliceRange.start,
        endIndex: sliceRange.end,
        fitTradeSetup,
        yScaleMultiplier: yScaleMult,
        yPanOffsetRatio: yPanRatio,
      },
      showWatermark: true,
    });

    const dataUrl = exportCanvas.toDataURL('image/png', 1.0);
    if (onExportPng) {
      onExportPng(dataUrl);
    } else {
      const a = document.createElement('a');
      a.href = dataUrl;
      a.download = `GOLDPRICE_${(analysis.pairSymbol || 'Chart').replace(/[^a-zA-Z0-9_-]/g, '_')}_${analysis.timeframe}.png`;
      a.click();
    }
  };

  const toggleFullscreen = () => {
    setIsFullscreen((prev) => !prev);
  };

  const inspectIdx =
    hoveredCandleIdx !== null && hoveredCandleIdx >= 0 && hoveredCandleIdx < candles.length
      ? hoveredCandleIdx
      : candles.length - 1;
  const activeCandle = candles[inspectIdx];
  const ema20Val = emaReadouts.ema20[inspectIdx];
  const ema50Val = emaReadouts.ema50[inspectIdx];

  if (candles.length < 2) {
    return (
      <div className="p-8 rounded-2xl bg-[#050506] border border-white/10 text-center text-[#8A8F99]">
        لا تتوفر شموع سوقية كافية لعرض الرسم البياني التفاعلي لهذا السجل.
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-[120] bg-[#050506] p-3 md:p-5 flex flex-col gap-3'
          : 'rounded-2xl bg-[#050506] border border-white/10 overflow-hidden shadow-2xl w-full max-w-full min-w-0'
      }
    >
      {/* Top Toolbar: Density + Zoom/View Controls + Export */}
      <div className="bg-[#0B0B0F] border-b border-white/10 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        {/* Detail Density Segmented Selector */}
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-[#8A8F99] flex items-center gap-1">
            <Eye className="w-3.5 h-3.5 text-[#D4D7DE]" />
            كثافة العرض:
          </span>
          <div className="inline-flex rounded-xl bg-[#050506] p-0.5 border border-white/10">
            {(
              [
                { id: 'compact', label: 'مختصر' },
                { id: 'standard', label: 'قياسي' },
                { id: 'advanced', label: 'متقدم' },
              ] as Array<{ id: ChartDetailDensity; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDetailMode(opt.id)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors ${
                  detailMode === opt.id
                    ? 'bg-[#C9A24B] text-[#050506]'
                    : 'text-[#B0B5BF] hover:text-white hover:bg-white/5'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Live Hovered OHLC Readout */}
        {activeCandle && (
          <div
            dir="ltr"
            className="hidden xl:flex items-center gap-3 text-[11px] font-mono bg-[#050506] px-3 py-1.5 rounded-xl border border-white/10"
          >
            <span className="text-[#D4D7DE] font-bold flex items-center gap-1">
              <Crosshair className="w-3 h-3" />
              {formatInstitutionalTime(activeCandle.timestamp, analysis.timeframe, true)}
            </span>
            <span className="text-[#B0B5BF]">O:{formatInstitutionalPrice(activeCandle.open)}</span>
            <span className="text-[#D4D7DE]">H:{formatInstitutionalPrice(activeCandle.high)}</span>
            <span className="text-[#B0B5BF]">L:{formatInstitutionalPrice(activeCandle.low)}</span>
            <span className="text-white font-bold">C:{formatInstitutionalPrice(activeCandle.close)}</span>
            {typeof ema20Val === 'number' && (
              <span className="text-[#D4D7DE]">EMA20:{formatInstitutionalPrice(ema20Val)}</span>
            )}
            {typeof ema50Val === 'number' && (
              <span className="text-[#B0B5BF]">EMA50:{formatInstitutionalPrice(ema50Val)}</span>
            )}
          </div>
        )}

        {/* Zoom / Reset / AutoFit / Fullscreen / PNG */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFitTradeSetup((v) => !v)}
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-colors ${
              fitTradeSetup
                ? 'bg-[#111115] border-[#C9A24B]/40 text-[#D4D7DE]'
                : 'bg-[#050506] border-white/10 text-[#B0B5BF] hover:text-white'
            }`}
            title="ملاءمة المقياس الرأسي ليشمل منطقة الدخول والوقف والأهداف"
          >
            {fitTradeSetup ? 'ملاءمة الصفقة ✓' : 'ملاءمة الشموع فقط'}
          </button>

          <button
            type="button"
            onClick={() => zoomBy(0.78, 0.72)}
            className="p-1.5 rounded-lg bg-[#050506] border border-white/10 text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/50 transition-colors"
            title="تكبير الشارت"
            aria-label="Zoom In"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomBy(1.28, 0.72)}
            className="p-1.5 rounded-lg bg-[#050506] border border-white/10 text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/50 transition-colors"
            title="تصغير الشارت"
            aria-label="Zoom Out"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleResetView}
            className="px-2 py-1.5 rounded-lg bg-[#050506] border border-white/10 text-[#D4D7DE] hover:text-white hover:border-[#C9A24B]/50 text-[11px] font-bold flex items-center gap-1 transition-colors"
            title="إعادة ضبط العرض والمقياس"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>إعادة ضبط</span>
          </button>
          <button
            type="button"
            onClick={handleExportCurrentPng}
            className="px-2.5 py-1.5 rounded-lg bg-[#111115] border border-[#C9A24B]/40 text-white hover:border-[#C9A24B]/60 hover:bg-[#17171D] text-[11px] font-bold flex items-center gap-1 transition-colors"
            title="تحميل صورة الشارت عالية الدقة"
          >
            <Download className="w-3.5 h-3.5" />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            className="p-1.5 rounded-lg bg-[#050506] border border-white/10 text-[#D4D7DE] hover:text-white transition-colors"
            title={isFullscreen ? 'إنهاء ملء الشاشة' : 'ملء الشاشة'}
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Independent Layer Toggles Bar */}
      <div className="bg-[#0B0B0F] border-b border-white/10 px-3.5 py-2 flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-[#8A8F99] flex items-center gap-1 ml-1">
          <Layers className="w-3.5 h-3.5 text-[#D4D7DE]" />
          الطبقات:
        </span>
        {LAYER_TOGGLE_ITEMS.map((item) => {
          const active = layers[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => handleToggleLayer(item.key)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                active
                  ? 'bg-[#111115] border-[#C9A24B]/40 text-white'
                  : 'bg-[#050506] border-white/10 text-[#8A8F99] hover:text-[#D4D7DE]'
              }`}
            >
              {active ? '✓ ' : ''}
              {item.labelAr}
            </button>
          );
        })}
      </div>

      {/* Interactive High-DPI Canvas Container */}
      <div ref={canvasWrapRef} className="relative w-full max-w-full overflow-hidden select-none bg-[#050506]">
        <canvas
          ref={canvasRef}
          style={{ width: `${canvasCssSize.w}px`, height: `${canvasCssSize.h}px` }}
          className="block cursor-crosshair touch-none"
          onWheel={handleWheel}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseLeave}
          onDoubleClick={handleResetView}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        />

        {/* Floating Non-Intrusive Hovered Zone Inspector */}
        {hoveredHit && (
          <div className="pointer-events-none absolute top-12 right-3 max-w-xs rounded-xl bg-[#0B0B0F]/95 border border-[#C9A24B]/40 px-3 py-2 shadow-xl backdrop-blur-sm text-right">
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span className="text-xs font-extrabold text-white">{hoveredHit.title}</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#17171D] text-[#D4D7DE] border border-white/10">
                {hoveredHit.statusLabel}
              </span>
            </div>
            <div className="text-[11px] font-mono font-bold text-[#D4D7DE]" dir="ltr">
              {hoveredHit.priceText}
            </div>
            <p className="text-[11px] text-[#B0B5BF] mt-0.5 leading-snug">{hoveredHit.subtitle}</p>
          </div>
        )}

        {/* Helpful Interaction Hint Footer */}
        <div className="bg-[#0B0B0F] border-t border-white/10 px-3.5 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#8A8F99]">
          <span>
            اسحب للتنقل عبر الشموع • عجلة الفأرة للتكبير والتصغير • مرّر المؤشر على أي منطقة SMC لقراءة تفاصيلها • اسحب محور السعر لتعديل المقياس
          </span>
          <span className="font-mono text-[#D4D7DE]" dir="ltr">
            Showing {Math.max(0, sliceRange.end - sliceRange.start)} / {candles.length} candles
          </span>
        </div>
      </div>
    </div>
  );
};
