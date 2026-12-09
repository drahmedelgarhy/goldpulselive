import React, { useState } from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { AssetMiniIcon } from '../layout/AssetMiniIcon';

interface MarketOverviewGridProps {
  onOpenAssetDetails: (symbol: string) => void;
}

const buildSparklinePoints = (values: number[], width = 88, height = 34) => {
  if (!values || values.length < 4) return { line: '', area: '' };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - ((v - min) / range) * (height - 8) - 4;
    return [x, y] as const;
  });
  const line = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const area = `${line} ${width},${height} 0,${height}`;
  return { line, area };
};

export const MarketOverviewGrid: React.FC<MarketOverviewGridProps> = ({ onOpenAssetDetails }) => {
  const { assets, liveMarketAssets, getExchangeRate, isLive } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  // Gold (XAU/USD) selected by default in the Market Index
  const [selectedSymbol, setSelectedSymbol] = useState<string>('XAU/USD');

  const specs = [
    { symbol: 'XAU/USD', nameAr: 'الذهب', nameEn: 'Gold', decimals: 2 },
    { symbol: 'XAG/USD', nameAr: 'الفضة', nameEn: 'Silver', decimals: 2 },
    { symbol: 'BTC/USD', nameAr: 'البيتكوين', nameEn: 'Bitcoin', decimals: 2 },
    { symbol: 'NAS100', nameAr: 'ناسداك', nameEn: 'Nasdaq 100', decimals: 2 },
    { symbol: 'EUR/USD', nameAr: 'اليورو/دولار', nameEn: 'EUR/USD', decimals: 4 },
    { symbol: 'USD/EGP', nameAr: 'دولار / جنيه', nameEn: 'USD/EGP', decimals: 2 },
  ];

  return (
    <section aria-label={isAr ? 'ملخص الأسواق المباشرة' : 'Live Market Overview'} className="w-full">
      <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-3 min-[1360px]:grid-cols-6 gap-3">
        {specs.map((spec) => {
          const isSelected = selectedSymbol === spec.symbol;
          const detailed = liveMarketAssets.find((a) => a.symbol === spec.symbol);
          const basic = assets[spec.symbol];

          const rawPrice =
            (detailed?.price && detailed.price > 0 ? detailed.price : 0) ||
            (basic?.price && basic.price > 0 ? basic.price : 0);
          let price = rawPrice;
          let isAssetLive = Boolean(
            price > 0 &&
              ((detailed as any)?.isLive || (basic && basic.dataStatus !== 'reference' && isLive))
          );
          if (spec.symbol === 'USD/EGP' && price <= 0) {
            const fx = getExchangeRate('EGP', 0);
            if (fx > 0) price = fx;
            isAssetLive = false;
          }
          const hasPrice = Number.isFinite(price) && price > 0;
          const changePct = detailed?.changePercent ?? basic?.changePercent ?? 0;
          const isUp = changePct >= 0;
          const absPct = Math.abs(changePct).toFixed(2);

          const basicSpark = basic?.sparkline;
          const hasSpark = Array.isArray(basicSpark) && basicSpark.length >= 4;
          const { line, area } = hasSpark ? buildSparklinePoints(basicSpark as number[]) : { line: '', area: '' };
          const gradId = `spark_${spec.symbol.replace(/[^a-zA-Z0-9]/g, '')}`;
          const strokeColor = isUp ? '#C9A24B' : '#B0B5BF';

          return (
            <button
              key={spec.symbol}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedSymbol(spec.symbol);
                onOpenAssetDetails(spec.symbol);
              }}
              className={`p-3.5 text-left hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group flex flex-col justify-between gap-2.5 min-w-0 ${
                isSelected
                  ? 'goldprice-panel-gold border-[#D4A847]/70 ring-1 ring-[#D4A847]/30'
                  : 'goldprice-panel hover:border-[#C9A24B]/55'
              }`}
            >
              {/* Top Row: Asset Name & Symbol + Emblem */}
              <div className="flex items-start justify-between gap-2 w-full min-w-0">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  {spec.symbol === 'BTC/USD' ? (
                    <img
                      src="/assets/goldprice/bitcoin-coin-sm.webp"
                      alt="BTC"
                      width={32}
                      height={32}
                      loading="lazy"
                      decoding="async"
                      className="w-8 h-8 object-contain shrink-0 rounded-full drop-shadow"
                    />
                  ) : (
                    <AssetMiniIcon symbol={spec.symbol} size={32} className="shrink-0 drop-shadow" />
                  )}
                  <div className="min-w-0 flex-1">
                    <div
                      dir={isAr ? 'rtl' : 'ltr'}
                      className={`text-xs font-extrabold transition-colors truncate ${
                        isSelected ? 'text-[#F2DF9F]' : 'text-[#F5F6F8] group-hover:text-[#DFBE6F]'
                      }`}
                    >
                      {isAr ? spec.nameAr : spec.nameEn}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="text-[11px] font-bold text-[#8A8F99] font-sans tracking-wide">
                        {spec.symbol}
                      </span>
                      <span
                        className={`text-[9px] font-bold px-1.5 py-0.2 rounded border shrink-0 ${
                          isSelected
                            ? 'text-[#050506] border-[#DFBE6F] bg-[#D4A847] font-black'
                            : isAssetLive
                              ? 'text-[#DFBE6F] border-[#C9A24B]/35 bg-[#16130C]'
                              : 'text-[#8A8F99] border-white/15 bg-[#111115]'
                        }`}
                      >
                        {isSelected
                          ? isAr
                            ? 'الافتراضي'
                            : 'Active'
                          : isAssetLive
                            ? isAr
                              ? 'حي'
                              : 'Live'
                            : isAr
                              ? 'مرجعي'
                              : 'Ref'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Verified Mini Area Sparkline (only rendered when real plot points exist so labels never collide) */}
                {hasSpark && (
                  <svg width="56" height="28" viewBox="0 0 88 34" className="shrink-0 overflow-visible" aria-hidden="true">
                    <defs>
                      <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={strokeColor} stopOpacity="0.32" />
                        <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    {area && <polygon points={area} fill={`url(#${gradId})`} />}
                    {line && (
                      <polyline
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        points={line}
                      />
                    )}
                  </svg>
                )}
              </div>

              {/* Bottom Row: Price + Delta */}
              <div className="flex items-baseline justify-between gap-2 w-full pt-1 border-t border-white/10">
                <span className="text-[15px] xl:text-[16px] font-black text-[#F5F6F8] tabular-nums font-sans">
                  {hasPrice
                    ? price.toLocaleString('en-US', {
                        minimumFractionDigits: spec.decimals,
                        maximumFractionDigits: spec.decimals,
                      })
                    : '—'}
                </span>

                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-black tabular-nums font-sans ${
                    isUp ? 'text-[#DFBE6F]' : 'text-[#B0B5BF]'
                  }`}
                >
                  {hasPrice ? (
                    <>
                      {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                      <span>
                        {isUp ? '+' : '-'}
                        {absPct}%
                      </span>
                    </>
                  ) : (
                    <span>—</span>
                  )}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
