import React, { useState } from 'react';
import { 
  TOOL_CATEGORIES, 
  TOOLS_REGISTRY, 
  ToolCategory, 
  ToolItem 
} from '../data/toolsRegistry';
import { 
  ChevronLeft, 
  ArrowLeft, 
  Calculator, 
  ShieldCheck, 
  Clock, 
  TrendingUp, 
  Activity,
  CheckCircle2,
  ExternalLink
} from 'lucide-react';

interface ToolsMegaMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectTool: (toolSlug: string) => void;
  onViewAllTools: () => void;
}

export const ToolsMegaMenu: React.FC<ToolsMegaMenuProps> = ({
  isOpen,
  onClose,
  onSelectTool,
  onViewAllTools,
}) => {
  const [activeCategory, setActiveCategory] = useState<ToolCategory>('gold');
  const [hoveredToolSlug, setHoveredToolSlug] = useState<string>('gold-making-fee');

  if (!isOpen) return null;

  // Filter tools by active category
  const activeCategoryTools = TOOLS_REGISTRY.filter((t) => t.category === activeCategory);
  
  // Find current tool for column 3 preview
  const activePreviewTool = 
    TOOLS_REGISTRY.find((t) => t.slug === hoveredToolSlug) || 
    activeCategoryTools[0] || 
    TOOLS_REGISTRY[0];

  const PreviewIcon = activePreviewTool.icon;

  return (
    <div 
      className="absolute top-full right-0 mt-2 w-[1100px] max-w-[94vw] bg-[#0A0A0D] border border-white/10 rounded-3xl shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-3 duration-200"
      onMouseLeave={onClose}
    >
      {/* Top Header Bar */}
      <div className="bg-gradient-to-r from-[#050506] via-[#111115] to-[#050506] px-6 py-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-extrabold text-sm text-[#F5F6F8]">
                منصة الأدوات والحاسبات المالية GoldPulse Live
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] text-[10px] font-semibold border border-[#C9A24B]/35 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
                بيانات حية
              </span>
            </div>
            <p className="text-[11px] text-[#8A8F99]">
              دليلك الحسابي المباشر لحسابات المصنعية، أسعار الصرف، الزكاة، والتداول
            </p>
          </div>
        </div>

        <button
          onClick={() => {
            onViewAllTools();
            onClose();
          }}
          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition shadow-md cursor-pointer"
        >
          <span>لوحة الأدوات كاملة ({TOOLS_REGISTRY.length})</span>
          <ArrowLeft className="w-4 h-4" />
        </button>
      </div>

      {/* THREE COLUMNS FLYOUT PANEL */}
      <div className="grid grid-cols-12 min-h-[420px] divide-x divide-x-reverse divide-white/10">
        
        {/* COLUMN 1: Categories List (3 cols) */}
        <div className="col-span-3 bg-[#050506]/90 p-3 space-y-1 overflow-y-auto max-h-[460px] no-scrollbar">
          <span className="block px-3 py-1.5 text-[10px] font-black text-[#8A8F99] uppercase tracking-wider">
            التصنيفات الرئيسية
          </span>

          {TOOL_CATEGORIES.map((cat) => {
            const CatIcon = cat.icon;
            const isSelected = cat.id === activeCategory;
            const count = TOOLS_REGISTRY.filter((t) => t.category === cat.id).length;

            return (
              <button
                key={cat.id}
                onMouseEnter={() => {
                  setActiveCategory(cat.id);
                  const firstTool = TOOLS_REGISTRY.find((t) => t.category === cat.id);
                  if (firstTool) setHoveredToolSlug(firstTool.slug);
                }}
                onClick={() => {
                  setActiveCategory(cat.id);
                  const firstTool = TOOLS_REGISTRY.find((t) => t.category === cat.id);
                  if (firstTool) setHoveredToolSlug(firstTool.slug);
                }}
                className={`w-full text-right p-3 rounded-2xl flex items-center justify-between transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/50 shadow-md scale-[1.01]'
                    : 'text-[#8A8F99] hover:text-[#F5F6F8] hover:bg-[#111115]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className={`p-2 rounded-xl shrink-0 ${isSelected ? 'bg-[#C9A24B] text-[#050506] font-bold' : 'bg-[#111115] text-[#B0B5BF]'}`}>
                    <CatIcon className="w-4 h-4" />
                  </div>
                  <div className="truncate">
                    <h4 className="font-extrabold text-xs truncate">
                      {cat.titleAr}
                    </h4>
                    <p className="text-[10px] text-[#8A8F99] truncate">
                      {cat.descriptionAr}
                    </p>
                  </div>
                </div>

                <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 ${isSelected ? 'bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8]' : 'bg-[#17171D] text-[#8A8F99]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* COLUMN 2: Tools Cards for Active Category (5 cols) */}
        <div className="col-span-5 p-4 space-y-2 overflow-y-auto max-h-[460px] no-scrollbar bg-[#0A0A0D]">
          <div className="flex items-center justify-between px-1 pb-1">
            <span className="text-[10px] font-black text-[#8A8F99] uppercase tracking-wider">
              الأدوات المتاحة للتصنيف
            </span>
            <span className="text-[10px] text-[#D4D7DE] font-bold">
              {activeCategoryTools.length} أدوات متخصصة
            </span>
          </div>

          {activeCategoryTools.map((tool) => {
            const ToolIcon = tool.icon;
            const isHovered = tool.slug === hoveredToolSlug;

            return (
              <div
                key={tool.id}
                onMouseEnter={() => setHoveredToolSlug(tool.slug)}
                onClick={() => {
                  onSelectTool(tool.slug);
                  onClose();
                }}
                className={`p-3.5 rounded-2xl border cursor-pointer transition-all duration-150 flex items-start justify-between gap-3 ${
                  isHovered
                    ? 'bg-[#17171D] border-[#C9A24B]/60 shadow-lg translate-x-[-2px]'
                    : 'bg-[#111115]/70 border-white/10 hover:border-[#C9A24B]/35'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className={`p-2.5 rounded-xl shrink-0 ${isHovered ? 'bg-[#C9A24B] text-[#050506] font-black' : 'bg-[#17171D] text-[#D4D7DE]'}`}>
                    <ToolIcon className="w-4 h-4" />
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className={`font-black text-xs truncate ${isHovered ? 'text-[#F5F6F8]' : 'text-[#D4D7DE]'}`}>
                        {tool.titleAr}
                      </h4>
                    </div>
                    <p className="text-[11px] text-[#8A8F99] line-clamp-1 leading-normal">
                      {tool.descriptionAr}
                    </p>
                  </div>
                </div>

                <ChevronLeft className={`w-4 h-4 shrink-0 transition-transform ${isHovered ? 'text-[#F5F6F8] translate-x-[-3px]' : 'text-[#8A8F99]'}`} />
              </div>
            );
          })}
        </div>

        {/* COLUMN 3: Active Tool Showcase & Live Preview (4 cols) */}
        <div className="col-span-4 bg-[#050506]/90 p-5 flex flex-col justify-between border-r border-white/10">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black text-[#D4D7DE] uppercase tracking-wider bg-[#111115] px-2.5 py-1 rounded-full border border-[#C9A24B]/35">
                معاينة الأداة المباشرة
              </span>
              <span className="text-[10px] text-[#8A8F99] flex items-center gap-1 font-bold">
                <Clock className="w-3 h-3 text-[#D4D7DE]" />
                بيانات حية
              </span>
            </div>

            {/* Illustration Icon Showcase */}
            <div className="bg-[#111115] p-5 rounded-2xl border border-white/10 shadow-sm text-center space-y-3 relative overflow-hidden">
              <div className="absolute -right-8 -bottom-8 w-28 h-28 bg-[#C9A24B]/8 rounded-full blur-xl pointer-events-none" />
              <div className="w-12 h-12 mx-auto rounded-2xl bg-[#C9A24B] flex items-center justify-center text-[#050506] shadow-md">
                <PreviewIcon className="w-6 h-6" />
              </div>
              <h4 className="font-black text-sm text-[#F5F6F8] leading-snug">
                {activePreviewTool.titleAr}
              </h4>
              <p className="text-xs text-[#8A8F99] leading-relaxed">
                {activePreviewTool.descriptionAr}
              </p>
            </div>

            {/* Practical Usage Illustration Box */}
            <div className="space-y-2 text-xs">
              <div className="bg-[#111115] p-3 rounded-xl border border-[#C9A24B]/35 space-y-1">
                <span className="text-[11px] font-extrabold text-[#F5F6F8] flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-[#D4D7DE]" />
                  حالة الاستخدام:
                </span>
                <p className="text-[11px] text-[#B0B5BF] font-medium">
                  {activePreviewTool.illustrationHint || 'محاكاة رياضية دقيقة بالربط المباشر مع محرك أسعار البورصة والصاغة.'}
                </p>
              </div>

              <div className="flex items-center justify-between text-[11px] font-bold text-[#8A8F99] pt-1">
                <span>إحصائيات الأداة:</span>
                <span className="text-[#F5F6F8] font-mono">{activePreviewTool.usageCountAr || '30.0k+ استخدام'}</span>
              </div>
            </div>
          </div>

          {/* Direct Action Button */}
          <button
            onClick={() => {
              onSelectTool(activePreviewTool.slug);
              onClose();
            }}
            className="w-full py-3 px-4 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-95 mt-4 cursor-pointer"
          >
            <span>تشغيل {activePreviewTool.titleAr}</span>
            <ArrowLeft className="w-4 h-4" />
          </button>
        </div>

      </div>

      {/* Bottom Footer Bar */}
      <div className="bg-[#050506] px-6 py-2.5 border-t border-white/10 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2 text-[#8A8F99] text-[11px]">
          <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE]" />
          <span>جميع الحسابات مدعومة بمحرك أسعار السوق اللحظي الشامل من GoldPulse Live</span>
        </div>

        <button
          onClick={() => {
            onViewAllTools();
            onClose();
          }}
          className="font-extrabold text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline text-[11px] flex items-center gap-1 cursor-pointer"
        >
          <span>تصفح دليل جميع الأدوات والحاسبات المتاحة</span>
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};
