import React, { useState, useRef, useCallback } from 'react';
import { ArrowLeftRight, Layers, Image as ImageIcon } from 'lucide-react';

interface BeforeAfterSliderProps {
  beforeImage: string;
  afterImage: string;
  beforeLabel?: string;
  afterLabel?: string;
}

export const BeforeAfterSlider: React.FC<BeforeAfterSliderProps> = ({
  beforeImage,
  afterImage,
  beforeLabel = 'الشارت الأصلي بدون تعديل',
  afterLabel = 'الشارت المرسوم ذكياً',
}) => {
  const [sliderPosition, setSliderPosition] = useState(50);
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    let percentage = (x / rect.width) * 100;
    if (percentage < 0) percentage = 0;
    if (percentage > 100) percentage = 100;
    setSliderPosition(percentage);
  }, []);

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches[0]) {
      handleMove(e.touches[0].clientX);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    handleMove(e.clientX);
  };

  return (
    <div className="space-y-3 font-['Cairo',sans-serif]">
      <div className="flex items-center justify-between text-xs text-[#D4D7DE] font-bold px-1">
        <span className="flex items-center gap-1.5 text-[#D4D7DE]">
          <Layers className="w-3.5 h-3.5" />
          <span>{afterLabel}</span>
        </span>
        <span className="flex items-center gap-1.5 text-[#8A8F99]">
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{beforeLabel}</span>
        </span>
      </div>

      <div
        ref={containerRef}
        onMouseDown={() => setIsDragging(true)}
        onMouseUp={() => setIsDragging(false)}
        onMouseLeave={() => setIsDragging(false)}
        onMouseMove={handleMouseMove}
        onTouchMove={handleTouchMove}
        className="relative w-full h-[380px] sm:h-[490px] bg-[#070709] rounded-2xl overflow-hidden select-none border border-white/10 shadow-xl cursor-ew-resize"
      >
        {/* AFTER Image (Smart Annotated) */}
        <img
          src={afterImage}
          alt={afterLabel}
          className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        />

        {/* BEFORE Image (Clipped Original) */}
        <div
          className="absolute inset-0 overflow-hidden"
          style={{ clipPath: `polygon(0 0, ${sliderPosition}% 0, ${sliderPosition}% 100%, 0 100%)` }}
        >
          <img
            src={beforeImage}
            alt={beforeLabel}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
          />
        </div>

        {/* Gold Divider Handle */}
        <div
          className="absolute top-0 bottom-0 w-1 bg-[#C9A24B] shadow-[0_0_15px_rgba(201,162,75,0.45)] cursor-ew-resize z-20"
          style={{ left: `${sliderPosition}%` }}
        >
          <div className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-9 h-9 rounded-full bg-[#C9A24B] text-[#050506] flex items-center justify-center shadow-2xl border-2 border-[#050506] transition-transform hover:scale-110">
            <ArrowLeftRight className="w-4 h-4 font-black" />
          </div>
        </div>

        {/* Floating Labels */}
        <div className="absolute bottom-3 left-3 bg-[#070709]/85 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-bold text-[#D4D7DE] border border-white/10 pointer-events-none">
          {beforeLabel}
        </div>
        <div className="absolute bottom-3 right-3 bg-[#070709]/85 backdrop-blur-md px-3 py-1 rounded-full text-[11px] font-bold text-[#D4D7DE] border border-[#C9A24B]/40 pointer-events-none flex items-center gap-1.5">
          <Layers className="w-3 h-3" />
          <span>{afterLabel}</span>
        </div>
      </div>

      <p className="text-[11px] text-center text-[#8A8F99]">
        اسحب الفاصل الذهبي يميناً ويساراً للمقارنة المباشرة بين الشارت الأصلي والتخطيط الفني الذكي
      </p>
    </div>
  );
};
