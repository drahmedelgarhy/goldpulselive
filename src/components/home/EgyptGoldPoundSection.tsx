import React from 'react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { Calculator, ChevronLeft, Coins, ArrowUpRight, ArrowDownRight } from 'lucide-react';

interface EgyptGoldPoundSectionProps {
  onNavigateToEgypt?: () => void;
  onNavigateTab?: (tabId: string) => void;
}

export const EgyptGoldPoundSection: React.FC<EgyptGoldPoundSectionProps> = ({
  onNavigateToEgypt,
  onNavigateTab,
}) => {
  const { assets, egyptGoldPrices, egyptGoldPackages, getExchangeRate } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const goldSpotUsd = assets['XAU/USD']?.price || 2739.8;
  const usdEgp = assets['USD/EGP']?.price || getExchangeRate('EGP', 49.72);
  const gram24Base = (goldSpotUsd * usdEgp) / 31.1034768;

  const karat21Item = egyptGoldPrices.find((p) => String(p.karat).includes('21'));
  const karat24Item = egyptGoldPrices.find((p) => String(p.karat).includes('24'));

  const g21Buy = karat21Item?.buyPrice || Math.round(gram24Base * (21 / 24));
  const g21Sell = karat21Item?.sellPrice || Math.round(g21Buy + 25);
  const g24Buy = karat24Item?.buyPrice || Math.round(gram24Base);
  const g24Sell = karat24Item?.sellPrice || Math.round(g24Buy + 25);

  const poundPkg = egyptGoldPackages.find((pkg) => pkg.type === 'pound' || pkg.weightGrams === 8);
  const poundSell = poundPkg?.sellPrice ? Math.round(poundPkg.sellPrice) : Math.round(g21Sell * 8);
  const poundBuy = poundPkg?.buyPrice ? Math.round(poundPkg.buyPrice) : Math.round(g21Buy * 8);
  const goldPct = assets['XAU/USD']?.changePercent ?? 0.84;
  const isUp = goldPct >= 0;
  const absPct = Math.abs(goldPct).toFixed(2);
  const poundDelta = Math.round((poundSell * Math.abs(goldPct)) / 100);

  const weights = [
    { labelAr: 'سبيكة 1 جرام', labelEn: '1g Bar', g: 1 },
    { labelAr: 'سبيكة 2.5 جرام', labelEn: '2.5g Bar', g: 2.5 },
    { labelAr: 'سبيكة 5 جرام', labelEn: '5g Bar', g: 5 },
    { labelAr: 'سبيكة 10 جرام', labelEn: '10g Bar', g: 10 },
    { labelAr: 'أونصة 31.1 جرام', labelEn: '31.1g Ounce', g: 31.1 },
    { labelAr: 'سبيكة 50 جرام', labelEn: '50g Bar', g: 50 },
    { labelAr: 'سبيكة 100 جرام', labelEn: '100g Bar', g: 100 },
  ];

  return (
    <section
      dir={isAr ? 'rtl' : 'ltr'}
      className="goldprice-panel p-5 sm:p-6 overflow-hidden relative"
    >
      {/* Pyramids & Sphinx Subtle Cultural Panorama */}
      <div className="pointer-events-none absolute top-0 left-0 w-80 h-full opacity-15 hidden md:block">
        <img
          src="/assets/goldprice/pyramids-sphinx.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover object-left"
        />
      </div>

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        {/* Egyptian Gold Pound Highlight Showcase (5 cols) */}
        <div className="lg:col-span-5 goldprice-panel-gold p-4 sm:p-5 flex items-center justify-between gap-4 min-w-0">
          <div className="flex items-center gap-3.5 min-w-0">
            <img
              src="/assets/goldprice/egyptian-gold-pound.webp"
              alt={isAr ? 'الجنيه الذهب المصري' : 'Egyptian Gold Pound'}
              loading="lazy"
              decoding="async"
              className="w-24 sm:w-28 h-auto object-contain drop-shadow-[0_10px_24px_rgba(201,162,75,0.28)] shrink-0"
            />
            <div className="space-y-1 min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4D7DE]">
                <Coins className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{isAr ? '8 جرام • عيار 21' : '8g • 21K Pure'}</span>
              </div>
              <h3 className="text-base sm:text-lg font-black text-[#F5F6F8] leading-snug">
                {isAr ? 'سعر الجنيه الذهب في مصر' : 'Egyptian Gold Pound Price'}
              </h3>
              <div className="flex items-baseline gap-2 pt-1">
                <span className="text-xl sm:text-2xl font-semibold text-[#DFBE6F] gp-num gp-num-primary tabular-nums font-sans">
                  {poundSell.toLocaleString('en-US')}
                </span>
                <span className="text-xs font-bold text-[#B0B5BF]">{isAr ? 'جنيه' : 'EGP'}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                <span className="text-[#B0B5BF]">
                  {isAr ? 'شراء:' : 'Buy:'}{' '}
                  <span className="text-[#F5F6F8] tabular-nums font-sans">
                    {poundBuy.toLocaleString('en-US')}
                  </span>
                </span>
                <span
                  dir="ltr"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md tabular-nums font-sans border ${
                    isUp
                      ? 'bg-[#16130C] text-[#E6CE8A] border-[#C9A24B]/45'
                      : 'bg-[#141418] text-[#C8CBD2] border-white/20'
                  }`}
                >
                  {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                  {isUp ? '+' : '-'}
                  {absPct}% ({isUp ? '+' : '-'}
                  {poundDelta})
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Gold Bullion Weights Strip + Action Controls (7 cols) */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/assets/goldprice/gold-bullion-weights.webp"
                alt={isAr ? 'سبائك الذهب بأوزان متعددة' : 'Gold Bullion Weights'}
                loading="lazy"
                decoding="async"
                className="w-20 h-14 object-contain drop-shadow-[0_6px_16px_rgba(201,162,75,0.25)] shrink-0"
              />
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-black text-[#F5F6F8]">
                  {isAr ? 'أسعار السبائك والعملات الذهبية (عيار 24)' : 'Gold Bullion & Coin Weights (24K)'}
                </h3>
                <p className="text-xs text-[#8A8F99]">
                  {isAr
                    ? 'محسوبة لحظياً وفق سعر الجرام المحلي بدون مصنعية مع نصف وربع الجنيه الذهب'
                    : 'Calculated live per local 24K gram rate alongside Half & Quarter Pound coins'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab?.('tools')}
                className="px-3.5 py-2 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-xs font-bold text-[#D4D7DE] hover:text-[#DFBE6F] flex items-center gap-1.5 cursor-pointer transition"
              >
                <Calculator className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>{isAr ? 'حاسبة المصنعية' : 'Fee Calc'}</span>
              </button>
              <button
                type="button"
                onClick={onNavigateToEgypt}
                className="goldprice-btn-gold px-4 py-2 text-xs flex items-center gap-1 cursor-pointer"
              >
                <span>{isAr ? 'التفاصيل الكاملة' : 'All Weights'}</span>
                <ChevronLeft className={`w-3.5 h-3.5 ${isAr ? '' : 'rotate-180'}`} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-2.5">
            {weights.map((w) => {
              const val = Math.round(g24Sell * w.g);
              return (
                <button
                  key={w.g}
                  type="button"
                  onClick={onNavigateToEgypt}
                  className="rounded-xl bg-[#111115]/95 hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 p-2.5 text-center transition-all cursor-pointer group min-w-0"
                >
                  <div className="text-[11px] font-bold text-[#B0B5BF] group-hover:text-[#F5F6F8] truncate">
                    {isAr ? w.labelAr : w.labelEn}
                  </div>
                  <div className="text-sm font-black text-[#DFBE6F] tabular-nums font-sans mt-1">
                    {val.toLocaleString('en-US')}
                  </div>
                  <div className="text-[10px] text-[#8A8F99] font-semibold flex items-center justify-center gap-1 mt-0.5">
                    <span>{isAr ? 'جنيه' : 'EGP'}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
