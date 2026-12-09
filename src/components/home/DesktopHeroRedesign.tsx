import React, { useState } from 'react';
import { Play, BarChart3, Zap, LineChart, Target, Layers } from 'lucide-react';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { useMarketData } from '../../providers/MarketDataProvider';

interface DesktopHeroRedesignProps {
  onNavigateTab?: (tabId: string, slug?: string) => void;
  onOpenAssetDetails?: (symbol: string) => void;
}

export const DesktopHeroRedesign: React.FC<DesktopHeroRedesignProps> = ({
  onNavigateTab,
  onOpenAssetDetails,
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const { getLiveAsset } = useMarketData();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const goldSpot = getLiveAsset('XAU/USD');

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ x: nx * 14, y: ny * 10 });
  };

  const handleMouseLeave = () => setTilt({ x: 0, y: 0 });

  const highlights = [
    {
      labelAr: 'أسعار فورية',
      labelEn: 'Live Prices',
      icon: <Zap className={`w-3.5 h-3.5 ${isLight ? 'text-[#B8892D]' : 'text-[#D4A847]'}`} />,
      tab: 'prices',
    },
    {
      labelAr: 'تحليلات الأسواق',
      labelEn: 'Technical Analysis',
      icon: <LineChart className={`w-3.5 h-3.5 ${isLight ? 'text-[#5A5449]' : 'text-[#D6DAE2]'}`} />,
      tab: 'technical',
    },
    {
      labelAr: 'توقعات الخبراء',
      labelEn: 'Expert Forecasts',
      icon: <Target className={`w-3.5 h-3.5 ${isLight ? 'text-[#996E1D]' : 'text-[#E6C473]'}`} />,
      tab: 'signals',
    },
    {
      labelAr: 'أدوات ذكية',
      labelEn: 'Smart Tools',
      icon: <Layers className={`w-3.5 h-3.5 ${isLight ? 'text-[#6E7480]' : 'text-[#B4B9C4]'}`} />,
      tab: 'tools',
    },
  ];

  const candlesticks = [
    { x: 18, h: 42, y: 120, up: true },
    { x: 36, h: 28, y: 128, up: false },
    { x: 54, h: 52, y: 108, up: true },
    { x: 72, h: 36, y: 112, up: false },
    { x: 90, h: 64, y: 92, up: true },
    { x: 108, h: 48, y: 98, up: true },
    { x: 126, h: 34, y: 106, up: false },
    { x: 144, h: 72, y: 76, up: true },
    { x: 162, h: 58, y: 66, up: true },
    { x: 180, h: 86, y: 42, up: true },
  ];

  return (
    <section
      dir="ltr"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative w-full overflow-hidden rounded-[26px] border select-none transition-colors duration-300 ${
        isLight
          ? 'border-[#E2CFA8] bg-gradient-to-br from-[#FFFDF9] via-[#F9F2E4] to-[#F2E5C9] shadow-[0_20px_54px_rgba(140,108,42,0.12),inset_0_1px_0_#FFFFFF]'
          : 'border-white/10 bg-gradient-to-br from-[#0D0D12] via-[#07070A] to-[#040405] shadow-[0_24px_70px_rgba(0,0,0,0.85)]'
      }`}
    >
      {/* Atmospheric Pearl-Champagne (Light) or Glossy Obsidian-Gold (Dark) Studio Lighting */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div
          className="absolute -top-24 left-[18%] w-[520px] h-[520px] rounded-full opacity-55 blur-3xl"
          style={{
            background: isLight
              ? 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(226,196,132,0.22) 48%, transparent 72%)'
              : 'radial-gradient(circle, rgba(214,218,226,0.16) 0%, rgba(142,148,160,0.06) 45%, transparent 72%)',
          }}
        />
        <div
          className="absolute -bottom-24 left-[8%] w-[620px] h-[300px] rounded-full opacity-55 blur-3xl"
          style={{
            background: isLight
              ? 'radial-gradient(ellipse, rgba(218,176,86,0.28) 0%, rgba(184,137,45,0.10) 52%, transparent 76%)'
              : 'radial-gradient(ellipse, rgba(212,168,71,0.28) 0%, rgba(142,105,30,0.11) 50%, transparent 75%)',
          }}
        />
        {/* Background ascending financial candlestick chart lattice */}
        <svg
          className={`absolute top-6 right-[32%] w-[440px] h-[250px] ${isLight ? 'opacity-35' : 'opacity-30'}`}
          viewBox="0 0 220 180"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="heroChartLine" x1="0" y1="160" x2="220" y2="20" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor={isLight ? '#9CA3B0' : '#B4B9C4'} stopOpacity="0.2" />
              <stop offset="100%" stopColor={isLight ? '#B8892D' : '#E6C473'} stopOpacity="0.92" />
            </linearGradient>
          </defs>
          {candlesticks.map((c, idx) => (
            <g key={idx}>
              <line
                x1={c.x}
                y1={c.y - 12}
                x2={c.x}
                y2={c.y + c.h + 12}
                stroke={c.up ? (isLight ? '#B8892D' : '#D4A847') : isLight ? '#9CA3B0' : '#8E94A0'}
                strokeWidth="1.5"
                opacity="0.72"
              />
              <rect
                x={c.x - 4}
                y={c.y}
                width="8"
                height={c.h}
                rx="1.5"
                fill={c.up ? (isLight ? '#CFA140' : '#D4A847') : isLight ? '#B8BECA' : '#B4B9C4'}
                opacity={0.78}
              />
            </g>
          ))}
          <polyline
            points="10,155 48,136 86,120 124,102 162,72 204,34"
            stroke="url(#heroChartLine)"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>

        {/* Subtle horizon floor arc across bottom edge */}
        <div
          className="absolute bottom-0 inset-x-0 h-[2px]"
          style={{
            background: isLight
              ? 'linear-gradient(90deg, transparent 0%, rgba(184,137,45,0.22) 25%, rgba(184,137,45,0.55) 50%, rgba(184,137,45,0.22) 75%, transparent 100%)'
              : 'linear-gradient(90deg, transparent 0%, rgba(214,218,226,0.28) 25%, rgba(212,168,71,0.58) 50%, rgba(214,218,226,0.28) 75%, transparent 100%)',
          }}
        />
      </div>

      {/* Main 12-Column Composition (Left: 3D Stage | Right: Executive Typography & Actions) */}
      <div className="relative z-10 grid grid-cols-12 items-center min-h-[380px] xl:min-h-[415px] px-4 xl:px-8 pt-6 pb-4">
        {/* LEFT COLUMN (Cols 1-7): Authentic Multi-Asset 3D Interactive Stage */}
        <div className="col-span-7 relative h-[340px] xl:h-[385px] flex items-end justify-start">
          <div
            className="absolute top-1 left-[26%] xl:left-[28%] w-[290px] xl:w-[340px] transition-transform duration-300 ease-out pointer-events-none"
            style={{
              transform: `translate3d(${tilt.x * -0.45}px, ${tilt.y * -0.45}px, 0)`,
            }}
          >
            <div className="relative">
              <div
                className="absolute inset-4 rounded-full blur-2xl opacity-45"
                style={{
                  background: isLight
                    ? 'radial-gradient(circle, rgba(212,168,71,0.24), transparent 70%)'
                    : 'radial-gradient(circle, rgba(214,218,226,0.28), transparent 70%)',
                }}
              />
              <img
                src="/assets/goldprice/processed/earth-globe-clean.webp"
                alt={isAr ? 'الأسواق العالمية GoldPulse Live' : 'GoldPulse Live Global Markets'}
                decoding="async"
                className={`relative w-full h-auto object-contain ${
                  isLight
                    ? 'drop-shadow-[0_12px_24px_rgba(140,108,42,0.22)]'
                    : 'drop-shadow-[0_0_28px_rgba(214,218,226,0.22)]'
                }`}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenAssetDetails?.('XAU/USD')}
            aria-label={goldSpot ? `XAU/USD ${goldSpot.price}` : 'XAU/USD'}
            className="relative z-20 -ml-2 xl:ml-0 mb-0 w-[60%] max-w-[445px] transition-transform duration-300 ease-out cursor-pointer focus:outline-none group"
            style={{
              transform: `translate3d(${tilt.x * 0.75}px, ${tilt.y * 0.5}px, 0)`,
            }}
          >
            <img
              src="/assets/goldprice/processed/golden-bull-clean.webp"
              alt={isAr ? 'ثور الذهب الاستثماري ثلاثي الأبعاد' : 'GoldPulse Live 3D Golden Bull'}
              decoding="async"
              className={`w-full h-auto object-contain filter group-hover:brightness-105 transition ${
                isLight
                  ? 'drop-shadow-[0_18px_30px_rgba(110,82,24,0.34)]'
                  : 'drop-shadow-[0_22px_36px_rgba(0,0,0,0.85)]'
              }`}
            />
          </button>

          <div
            className="absolute bottom-1 left-[34%] xl:left-[36%] z-30 w-[265px] xl:w-[305px] transition-transform duration-300 ease-out cursor-pointer"
            onClick={() => onOpenAssetDetails?.('XAU/USD')}
            style={{
              transform: `translate3d(${tilt.x * 1.1}px, ${tilt.y * 0.7}px, 0)`,
            }}
          >
            <img
              src="/assets/goldprice/gold-silver-bullion.webp"
              alt={isAr ? 'سبائك الذهب والفضة الخالصة' : 'Fine Gold & Silver Bullion'}
              decoding="async"
              className={`w-full h-auto object-contain hover:scale-[1.02] transition-transform ${
                isLight
                  ? 'drop-shadow-[0_16px_26px_rgba(110,82,24,0.32)]'
                  : 'drop-shadow-[0_18px_28px_rgba(0,0,0,0.9)]'
              }`}
            />
          </div>

          <div
            className="hidden xl:block absolute bottom-2 left-[53%] z-30 w-[76px] transition-transform duration-300 ease-out cursor-pointer"
            onClick={() => onOpenAssetDetails?.('BTC/USD')}
            style={{
              transform: `translate3d(${tilt.x * 1.4}px, ${tilt.y * 0.9}px, 0)`,
            }}
          >
            <img
              src="/assets/goldprice/bitcoin-coin.webp"
              alt="Bitcoin 3D"
              decoding="async"
              className="w-full h-auto object-contain drop-shadow-[0_10px_22px_rgba(212,168,71,0.35)] hover:scale-110 transition-transform rounded-full"
            />
          </div>

          <div
            className="pointer-events-none absolute -bottom-2 left-4 right-12 h-8 blur-xl opacity-75"
            style={{
              background: isLight
                ? 'radial-gradient(ellipse at center, rgba(184,137,45,0.26) 0%, rgba(255,255,255,0.5) 60%, transparent 82%)'
                : 'radial-gradient(ellipse at center, rgba(212,168,71,0.28) 0%, rgba(214,218,226,0.12) 55%, transparent 80%)',
            }}
          />
        </div>

        {/* RIGHT COLUMN (Cols 8-12): Editorial Typography & Primary/Secondary CTAs */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="col-span-5 flex flex-col justify-center space-y-5 xl:space-y-6 py-4 pr-1 xl:pr-2"
        >
          <div className="space-y-2">
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black border ${
                isLight
                  ? 'bg-[#FDF6E7] border-[#DECAA2] text-[#8F6516]'
                  : 'bg-[#16130C] border-[#C9A24B]/35 text-[#DFBE6F]'
              }`}
            >
              <span>
                {isAr
                  ? 'منصة عالمية تعرض سعر الذهب في مصر والعالم • GoldPulse Live'
                  : 'Global Gold Prices Platform in Egypt & Worldwide • GoldPulse Live'}
              </span>
            </div>
            <h1
              className={`text-3xl xl:text-[36px] 2xl:text-[40px] font-black leading-[1.22] tracking-tight ${
                isLight
                  ? 'text-[#171614] drop-shadow-[0_2px_10px_rgba(255,255,255,0.8)]'
                  : 'text-[#F6F7F9] drop-shadow-[0_4px_16px_rgba(0,0,0,0.65)]'
              }`}
            >
              {isAr ? (
                <>
                  <span className="block">منصة أسعار الذهب</span>
                  <span className="block mt-1 xl:whitespace-nowrap">
                    سعر الذهب في مصر والعالم{' '}
                    <span className="goldprice-text-gradient">
                      مباشر الآن
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <span className="block">GoldPulse Live —</span>
                  <span className="block mt-1">
                    Egypt &amp; Global Gold{' '}
                    <span className="goldprice-text-gradient">
                      Live Every Second
                    </span>
                  </span>
                </>
              )}
            </h1>
          </div>

          <div className={`border-t border-b py-3 ${isLight ? 'border-[#DECAA2]' : 'border-white/10'}`}>
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-2">
              {highlights.map((item) => (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => onNavigateTab?.(item.tab)}
                  className={`flex items-center gap-1.5 text-[12px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    isLight
                      ? 'text-[#3E3A33] hover:text-[#8F6516]'
                      : 'text-[#D6DAE2] hover:text-[#E6C473]'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  <span>{isAr ? item.labelAr : item.labelEn}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigateTab?.('prices')}
              className="goldprice-btn-gold px-6 py-3.5 text-sm xl:text-[15px] flex items-center gap-2.5 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#070709] shrink-0" />
              <span>{isAr ? 'عرض الأسعار المباشرة' : 'View Live Prices'}</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab?.('chart-analyst')}
              className="goldprice-btn-dark px-5 py-3.5 text-sm xl:text-[15px] flex items-center gap-2.5 cursor-pointer"
            >
              <span
                className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                  isLight
                    ? 'bg-[#FBF3E0] border-[#CFA140]/70'
                    : 'bg-[#16130C] border-[#D4A847]/55'
                }`}
              >
                <Play
                  className={`w-2.5 h-2.5 ${
                    isLight ? 'text-[#996E1D] fill-[#996E1D]' : 'text-[#E6C473] fill-[#E6C473]'
                  }`}
                />
              </span>
              <span>{isAr ? 'تحليل اليوم' : "Today's Analysis"}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
