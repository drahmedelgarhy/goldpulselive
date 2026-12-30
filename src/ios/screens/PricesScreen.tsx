import React, { useMemo, useRef, useState } from 'react';
import {
  Bell,
  Briefcase,
  Calculator,
  Coins,
  Globe,
  LayoutGrid,
  RefreshCw,
  Scale,
  Share2,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { getIosCountry, IOS_COUNTRIES } from '../countries';
import { deriveDisplayKarats } from '../priceMath';
import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  HistoryPoint,
  IosLang,
  IosTab,
  KaratKey,
  MetalsSnapshot,
} from '../types';
import { shareTextNative, triggerHaptic } from '../native/bridges';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';

interface PricesScreenProps {
  lang: IosLang;
  countrySlug: string;
  favoriteKarat: KaratKey;
  metals: MetalsSnapshot | null;
  egypt: EgyptLocalSnapshot | null;
  countryGold: CountryGoldSnapshot | null;
  btc: { priceUsd: number; change24h: number } | null;
  history: HistoryPoint[];
  loading: boolean;
  offline: boolean;
  pickerOpen?: boolean;
  onTogglePicker?: () => void;
  onRefresh: () => Promise<void>;
  onSelectCountry: (slug: string) => void;
  onNavigateTab?: (tab: IosTab, calcMode?: 'gram' | 'bullion' | 'zakat') => void;
}

const KARAT_META: Record<
  string,
  { img: string; purity: string; badgeAr?: string; badgeEn?: string }
> = {
  '24': { img: '/assets/goldprice/cards3d/karat-24-bar.webp', purity: '24K • 999.9' },
  '22': { img: '/assets/goldprice/cards3d/karat-22-rings.webp', purity: '22K • 916' },
  '21': {
    img: '/assets/goldprice/cards3d/karat-21-ring.webp',
    purity: '21K • 875',
    badgeAr: 'الأكثر تداولاً • 875',
    badgeEn: 'Most Traded • 875',
  },
  '18': { img: '/assets/goldprice/cards3d/karat-18-ring.webp', purity: '18K • 750' },
  '14': { img: '/assets/goldprice/cards3d/karat-14-ring.webp', purity: '14K • 585' },
  pound: { img: '/assets/goldprice/cards3d/gold-pound-coin.webp', purity: '8g • 21K • 875' },
};

function fmt(val: number | undefined | null, decimals = 0): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function EmeraldAreaSparkline({ points, up }: { points: HistoryPoint[]; up: boolean }) {
  const vals =
    points && points.length >= 2
      ? points.map((p) => p.price)
      : [3498, 3505, 3502, 3511, 3518, 3515, 3524, 3527];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = Math.max(1e-6, max - min);
  const w = 360;
  const h = 42;
  const coords = vals.map((v, i) => {
    const x = (i / (vals.length - 1)) * w;
    const y = h - 5 - ((v - min) / range) * (h - 12);
    return { x, y };
  });
  const linePath = coords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ');
  const areaPath = `${linePath} L${w},${h} L0,${h} Z`;
  const stroke = up ? '#10B981' : '#F43F5E';
  const gradId = up ? 'gpEmeraldAreaUp' : 'gpRubyAreaDown';

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-10 block" preserveAspectRatio="none">
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.36" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={stroke}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export const PricesScreen: React.FC<PricesScreenProps> = ({
  lang,
  countrySlug,
  favoriteKarat,
  metals,
  egypt,
  countryGold,
  btc,
  history,
  loading,
  offline,
  pickerOpen = false,
  onTogglePicker,
  onRefresh,
  onSelectCountry,
  onNavigateTab,
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const isEgypt = countrySlug === 'egypt';
  const [assetTab, setAssetTab] = useState<'gold' | 'silver' | 'btc' | 'forex'>('gold');
  const [egyptMode, setEgyptMode] = useState<'sagha' | 'official'>('sagha');
  const pullStartY = useRef<number | null>(null);
  const [pullDist, setPullDist] = useState(0);

  const histDeltaPct = useMemo(() => {
    if (history.length < 2) return 0.38;
    const first = history[0].price;
    const last = history[history.length - 1].price;
    if (!first) return 0;
    return ((last - first) / first) * 100;
  }, [history]);
  const histUp = histDeltaPct >= 0;

  const karats = useMemo(
    () =>
      deriveDisplayKarats({
        countrySlug,
        egypt,
        egyptMode,
        countryGold,
        favoriteKarat,
      }),
    [countrySlug, egypt, egyptMode, countryGold, favoriteKarat]
  );

  // Hero Spotlight Karat: 21K in Egypt (most traded), otherwise user's favoriteKarat or 21K
  const heroKey = isEgypt ? '21' : favoriteKarat || '21';
  const heroKarat = useMemo(
    () =>
      karats.find((k) => k.key === heroKey) ||
      karats.find((k) => k.key === '21') || {
        key: '21' as const,
        labelAr: 'عيار 21',
        labelEn: '21K',
        sell: 0,
        buy: null,
        featured: true,
      },
    [karats, heroKey]
  );

  const gridKarats = useMemo(() => {
    const order: Array<'24' | '22' | '21' | '18' | '14'> = ['24', '22', '21', '18', '14'];
    const remaining = order.filter((k) => k !== heroKarat.key);
    return remaining.map(
      (k) =>
        karats.find((r) => r.key === k) || {
          key: k,
          labelAr: `عيار ${k}`,
          labelEn: `${k}K`,
          sell: 0,
          buy: null,
        }
    );
  }, [karats, heroKarat.key]);

  const poundRow = useMemo(
    () =>
      karats.find((r) => r.key === 'pound') || {
        key: 'pound' as const,
        labelAr: 'الجنيه الذهب',
        labelEn: 'Gold Pound',
        sell: 0,
        buy: null,
      },
    [karats]
  );

  const updatedIso = isEgypt
    ? egypt?.providerUpdatedAt || metals?.lastUpdated
    : countryGold?.updatedAt || metals?.lastUpdated;
  const updatedText = useMemo(() => {
    if (!updatedIso) return '';
    try {
      return new Date(updatedIso).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', {
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return '';
    }
  }, [updatedIso, isAr]);

  const handleShare = async () => {
    void triggerHaptic('light');
    const c21 = karats.find((k) => k.key === '21');
    const c24 = karats.find((k) => k.key === '24');
    const text = isAr
      ? `أسعار الذهب الآن في ${country.nameAr} (${country.symbolAr})\nعيار 24: ${fmt(c24?.sell, country.decimals)}\nعيار 21: ${fmt(c21?.sell, country.decimals)}\nالأونصة العالمية: $${fmt(metals?.goldOunceUsd, 2)}\nعبر تطبيق نبض الذهب مباشر`
      : `Live Gold Prices in ${country.nameEn} (${country.symbolEn})\n24K: ${fmt(c24?.sell, country.decimals)}\n21K: ${fmt(c21?.sell, country.decimals)}\nSpot XAU/USD: $${fmt(metals?.goldOunceUsd, 2)}\nVia GoldPulse Live`;
    await shareTextNative(isAr ? 'نبض الذهب مباشر' : 'GoldPulse Live', text, 'https://goldpulselive.com');
  };

  const onTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 2) pullStartY.current = e.touches[0].clientY;
  };
  const onTouchMove = (e: React.TouchEvent) => {
    if (pullStartY.current == null) return;
    const d = e.touches[0].clientY - pullStartY.current;
    if (d > 0 && d < 120) setPullDist(d);
  };
  const onTouchEnd = () => {
    if (pullDist > 64 && !loading) {
      void triggerHaptic('medium');
      void onRefresh();
    }
    pullStartY.current = null;
    setPullDist(0);
  };

  const usdRate = isEgypt
    ? egypt?.globalReference?.bankUsdEgp || metals?.currencies?.EGP || country.defaultFx
    : countryGold?.fxRate || metals?.currencies?.[country.currencyCode] || country.defaultFx;

  const currLabel = isAr ? country.symbolAr : country.symbolEn;
  const silverGramPure =
    metals?.silverOunceUsd && usdRate ? (metals.silverOunceUsd * usdRate) / 31.1034768 : 0;

  return (
    <div
      className="space-y-2.5 pb-6"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {pullDist > 12 && (
        <div className="flex justify-center text-xs font-bold text-[#9A7418] dark:text-[#F5D57A] py-1">
          {pullDist > 64
            ? isAr
              ? 'اترك للتحديث الآن'
              : 'Release to refresh'
            : isAr
            ? 'اسحب لتحديث الأسعار'
            : 'Pull to refresh'}
        </div>
      )}

      {/* Tablet / Desktop Country & Refresh Bar (hidden on phone where header handles country) */}
      <div className="hidden md:flex items-center justify-between gap-2 pb-1">
        <button
          type="button"
          onClick={() => onTogglePicker?.()}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#10131A] border border-[#E5DEC9] dark:border-[#D4AF37]/35 text-xs font-extrabold"
        >
          <img src={`/assets/flags/${country.iso2}.svg`} alt="" className="w-4 h-3 rounded-[2px] object-cover" />
          <span>{isAr ? country.nameAr : country.nameEn}</span>
          <span className="text-[#D4AF37]">▾</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#10131A] border border-black/10 dark:border-white/10 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>{isAr ? 'مشاركة' : 'Share'}</span>
          </button>
          <button
            type="button"
            onClick={() => void onRefresh()}
            className="px-3 py-1.5 rounded-xl bg-white dark:bg-[#10131A] border border-black/10 dark:border-white/10 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
            <span>{isAr ? 'تحديث' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      {/* Country Selector Grid Sheet */}
      {pickerOpen && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-white dark:bg-[#0E1118] border border-[#E5DEC9] dark:border-[#D4AF37]/35 shadow-xl">
          {IOS_COUNTRIES.map((c) => {
            const active = c.slug === countrySlug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => {
                  onSelectCountry(c.slug);
                  void triggerHaptic('light');
                }}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 border transition ${
                  active
                    ? 'bg-gradient-to-r from-[#F6DC8B]/20 to-[#D4AF37]/15 border-[#D4AF37] text-[#7A580A] dark:text-[#F5D57A]'
                    : 'border-black/5 dark:border-white/5 hover:bg-black/5 dark:hover:bg-white/5 text-[#334155] dark:text-[#CBD5E1]'
                }`}
              >
                <img
                  src={`/assets/flags/${c.iso2}.svg`}
                  alt=""
                  className="w-4 h-3 rounded-[2px] object-cover shrink-0"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
                <span className="truncate">{isAr ? c.nameAr : c.nameEn}</span>
              </button>
            );
          })}
        </div>
      )}

      {offline && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-300">
          {isAr
            ? `وضع عدم الاتصال — يتم عرض آخر أسعار محفوظة${updatedText ? ` (${updatedText})` : ''}`
            : `Offline mode — showing last saved prices${updatedText ? ` (${updatedText})` : ''}`}
        </div>
      )}

      {/* Concept 1: 4-Segment Asset Switcher Capsule (الذهب | الفضة | البيتكوين | الفوركس) */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#ECE9DF] dark:bg-[#0D1016] border border-black/5 dark:border-white/[0.07]">
        {(
          [
            { id: 'gold', ar: 'الذهب', en: 'Gold' },
            { id: 'silver', ar: 'الفضة', en: 'Silver' },
            { id: 'btc', ar: 'البيتكوين', en: 'Bitcoin' },
            { id: 'forex', ar: 'الفوركس', en: 'Forex' },
          ] as const
        ).map((t) => {
          const active = assetTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setAssetTab(t.id);
                void triggerHaptic('light');
              }}
              className={`py-2 rounded-xl text-xs font-extrabold transition ${
                active
                  ? 'bg-gradient-to-br from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] shadow-[0_4px_14px_rgba(212,175,55,0.28)]'
                  : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {isAr ? t.ar : t.en}
            </button>
          );
        })}
      </div>

      {/* ==================================================================== */}
      {/* TAB A: GOLD PRICES (التصميم 1 — الخزنة السوداء الملكية)              */}
      {/* ==================================================================== */}
      {assetTab === 'gold' && (
        <>
          {/* Twin Macro Cards: Global Ounce + Sagha USD / Local FX */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl px-3 py-2.5 bg-white dark:bg-gradient-to-b dark:from-[#11141C] dark:to-[#0B0D12] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                <span className="truncate">{isAr ? 'الأونصة العالمية' : 'Spot Ounce'}</span>
                <span
                  dir="ltr"
                  className={`gp-num text-[10.5px] font-extrabold shrink-0 ${
                    histUp ? 'text-[#10B981]' : 'text-rose-400'
                  }`}
                >
                  {histUp ? '+' : ''}
                  {histDeltaPct.toFixed(2)}% {histUp ? '▲' : '▼'}
                </span>
              </div>
              <div dir="ltr" className="gp-num text-[19px] font-black text-[#131722] dark:text-white leading-tight text-end">
                ${fmt(metals?.goldOunceUsd, 2)}
              </div>
            </div>

            {isEgypt && egypt ? (
              <div className="rounded-2xl px-3 py-2.5 bg-white dark:bg-gradient-to-b dark:from-[#11141C] dark:to-[#0B0D12] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                  <span className="truncate">{isAr ? 'دولار الصاغة' : 'Sagha USD'}</span>
                  <span className="gp-num text-[10px] text-[#64748B] dark:text-[#94A3B8] shrink-0">
                    {isAr ? 'رسمي' : 'Bank'} {fmt(egypt.globalReference.bankUsdEgp, 2)}
                  </span>
                </div>
                <div className="text-[19px] font-black text-[#9A7418] dark:text-[#F5D57A] leading-tight">
                  <span className="gp-num">{fmt(egypt.gap.saghaUsdEgp, 2)}</span>{' '}
                  <span className="text-xs font-extrabold">{currLabel}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-2xl px-3 py-2.5 bg-white dark:bg-gradient-to-b dark:from-[#11141C] dark:to-[#0B0D12] border border-[#E5DEC9] dark:border-[#D4AF37]/24 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-1 text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                  <span>{isAr ? 'سعر الدولار' : 'USD Rate'}</span>
                  <span className="gp-num text-[10px]">USD/{country.currencyCode}</span>
                </div>
                <div className="text-[19px] font-black text-[#9A7418] dark:text-[#F5D57A] leading-tight">
                  <span className="gp-num">{fmt(usdRate, country.currencyCode === 'IQD' ? 0 : 2)}</span>{' '}
                  <span className="text-xs font-extrabold">{currLabel}</span>
                </div>
              </div>
            )}
          </div>

          {/* Egypt Emerald Glass Price Gap Banner + Sagha / Official Switch */}
          {isEgypt && egypt && (
            <>
              <div className="rounded-2xl px-3 py-2.5 bg-gradient-to-r from-[#10B981]/12 via-[#10B981]/8 to-[#D4AF37]/10 border border-[#10B981]/35 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11.5px] font-extrabold text-[#0F172A] dark:text-[#E2E8F0] truncate">
                    {isAr ? 'الفجوة السعرية (الصاغة مقابل الرسمي)' : 'Price Gap (Sagha vs Official)'}
                  </div>
                  <div className="text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                    {isAr
                      ? `فرق دولار الصاغة: ${(egypt.gap.saghaUsdEgp - egypt.globalReference.bankUsdEgp) >= 0 ? '+' : ''}${fmt(
                          egypt.gap.saghaUsdEgp - egypt.globalReference.bankUsdEgp,
                          2
                        )} ج.م (${fmt(egypt.gap.saghaUsdEgp, 2)} مقابل ${fmt(egypt.globalReference.bankUsdEgp, 2)})`
                      : `Implied USD diff: +${fmt(
                          egypt.gap.saghaUsdEgp - egypt.globalReference.bankUsdEgp,
                          2
                        )} EGP`}
                  </div>
                </div>
                <div
                  dir="ltr"
                  className="gp-num shrink-0 px-2.5 py-1 rounded-full bg-[#10B981]/18 border border-[#10B981]/45 text-[#059669] dark:text-[#34D399] text-[11px] font-black"
                >
                  {egypt.gap.gap21Egp >= 0 ? '+' : ''}
                  {fmt(egypt.gap.gap21Egp, 0)} EGP ({egypt.gap.gapPercent >= 0 ? '+' : ''}
                  {fmt(egypt.gap.gapPercent, 2)}%)
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#ECE9DF] dark:bg-[#0D1016] border border-black/5 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setEgyptMode('sagha');
                    void triggerHaptic('light');
                  }}
                  className={`py-2 rounded-xl text-xs font-extrabold transition ${
                    egyptMode === 'sagha'
                      ? 'bg-[#1A160B] text-[#F5D57A] border border-[#D4AF37]/45 shadow-sm'
                      : 'text-[#64748B] dark:text-[#8B95A7]'
                  }`}
                >
                  {isAr ? 'سعر الصاغة الحي' : 'Live Sagha Price'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEgyptMode('official');
                    void triggerHaptic('light');
                  }}
                  className={`py-2 rounded-xl text-xs font-extrabold transition ${
                    egyptMode === 'official'
                      ? 'bg-[#1A160B] text-[#F5D57A] border border-[#D4AF37]/45 shadow-sm'
                      : 'text-[#64748B] dark:text-[#8B95A7]'
                  }`}
                >
                  {isAr ? 'السعر الرسمي' : 'Official Parity'}
                </button>
              </div>
            </>
          )}

          {/* Hero Spotlight Card: ذهب عيار 21 (Obsidian Gold Bevel + 3D Ring + Emerald Wave) */}
          <div
            style={{
              backgroundImage:
                'radial-gradient(circle at 82% 18%, rgba(212,175,55,0.18), transparent 52%)',
            }}
            className="relative rounded-[22px] pt-3.5 px-3.5 pb-0 bg-[#12151E] dark:bg-[#0F1219] text-white border border-[#D4AF37]/48 shadow-[0_12px_28px_rgba(0,0,0,0.45)] overflow-hidden"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <img
                  src={KARAT_META[heroKarat.key]?.img || '/assets/goldprice/cards3d/karat-21-ring.webp'}
                  alt={heroKarat.labelEn}
                  className="w-12 h-12 object-contain drop-shadow-[0_6px_12px_rgba(212,175,55,0.35)] shrink-0"
                />
                <div>
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#F4D57A] to-[#C99B26] text-[#0B0802] text-[10px] font-black">
                    {isAr
                      ? KARAT_META[heroKarat.key]?.badgeAr || `العيار المفضل • ${KARAT_META[heroKarat.key]?.purity || ''}`
                      : KARAT_META[heroKarat.key]?.badgeEn || `Featured • ${KARAT_META[heroKarat.key]?.purity || ''}`}
                  </span>
                  <div className="text-[16px] font-black text-white mt-0.5">
                    {isAr ? `ذهب ${heroKarat.labelAr}` : `${heroKarat.labelEn} Gold`}
                  </div>
                </div>
              </div>

              <span
                dir="ltr"
                className={`gp-num inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${
                  histUp
                    ? 'bg-[#10B981]/15 border-[#10B981]/35 text-[#34D399]'
                    : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                }`}
              >
                {histUp ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                <span>
                  {histUp ? '+' : ''}
                  {histDeltaPct.toFixed(2)}%
                </span>
              </span>
            </div>

            <div className="flex items-baseline justify-end gap-1.5 mt-1.5 mb-2.5" dir="ltr">
              <span className="text-sm font-extrabold text-[#D4AF37]" dir={isAr ? 'rtl' : 'ltr'}>
                {currLabel}
              </span>
              <span className="gp-num text-[34px] font-black leading-none text-white">
                {fmt(heroKarat.sell, country.decimals)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2 mb-2">
              <div className="rounded-xl px-3 py-1.5 bg-white/[0.045] border border-white/[0.08] flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#94A3B8]">
                  {isAr ? 'سعر البيع' : 'Sell'}
                </span>
                <span className="gp-num text-sm font-black text-white">
                  {fmt(heroKarat.sell, country.decimals)}
                </span>
              </div>
              <div className="rounded-xl px-3 py-1.5 bg-white/[0.045] border border-white/[0.08] flex items-center justify-between">
                <span className="text-[11px] font-bold text-[#94A3B8]">
                  {isAr ? 'سعر الشراء' : 'Buy'}
                </span>
                <span className="gp-num text-sm font-black text-white">
                  {fmt(
                    heroKarat.buy ?? (heroKarat.sell > 0 ? heroKarat.sell * 0.994 : 0),
                    country.decimals
                  )}
                </span>
              </div>
            </div>

            <div className="-mx-3.5">
              <EmeraldAreaSparkline points={history} up={histUp} />
            </div>
          </div>

          {/* Native Ad 1 */}
          <IosNativeAdSlot slotKey="ios:prices:1" variant="compact" priority={10} />

          {/* 2x2 3D Jewelry & Bullion Karat Grid (عيار 24، عيار 22، عيار 18، عيار 14) */}
          <div className="grid grid-cols-2 gap-2.5">
            {gridKarats.map((item) => {
              const meta = KARAT_META[item.key] || KARAT_META['21'];
              const buyVal = item.buy ?? (item.sell > 0 ? item.sell * 0.993 : 0);
              return (
                <div
                  key={item.key}
                  className="rounded-[18px] p-3 bg-white dark:bg-gradient-to-b dark:from-[#10131B] dark:to-[#0A0C11] border border-[#E5DEC9] dark:border-[#D4AF37]/22 flex flex-col gap-1.5 shadow-sm"
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div>
                      <div className="text-sm font-black text-[#131722] dark:text-white">
                        {isAr ? item.labelAr : item.labelEn}
                      </div>
                      <span className="gp-num inline-block text-[9.5px] font-extrabold text-[#9A7418] dark:text-[#D4AF37] bg-[#D4AF37]/12 px-1.5 py-0.5 rounded-md mt-0.5">
                        {meta.purity}
                      </span>
                    </div>
                    <img
                      src={meta.img}
                      alt={item.labelEn}
                      className="w-9 h-9 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.45)] shrink-0"
                    />
                  </div>

                  <div className="flex items-baseline justify-between pt-0.5">
                    <span className="text-[10.5px] font-bold text-[#64748B] dark:text-[#8B95A7]">
                      {isAr ? 'بيع' : 'Sell'}
                    </span>
                    <span className="gp-num text-[17px] font-black text-[#131722] dark:text-white">
                      {fmt(item.sell, country.decimals)}{' '}
                      <small className="text-[10.5px] font-extrabold text-[#9A7418] dark:text-[#D4AF37]">
                        {currLabel}
                      </small>
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span className="text-[10.5px] font-bold text-[#64748B] dark:text-[#8B95A7]">
                      {isAr ? 'شراء' : 'Buy'}
                    </span>
                    <span className="gp-num text-xs font-extrabold text-[#64748B] dark:text-[#94A3B8]">
                      {fmt(buyVal, country.decimals)} {currLabel}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full-Width Gold Pound Card (الجنيه الذهب) */}
          <div className="rounded-2xl px-3.5 py-3 bg-white dark:bg-gradient-to-r dark:from-[#15120A] dark:to-[#0E1117] border border-[#D4AF37]/35 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <img
                src="/assets/goldprice/cards3d/gold-pound-coin.webp"
                alt="Gold Pound"
                className="w-10 h-10 object-contain drop-shadow-[0_4px_10px_rgba(212,175,55,0.3)] shrink-0"
              />
              <div>
                <div className="text-sm font-black text-[#131722] dark:text-white">
                  {isAr ? poundRow.labelAr : poundRow.labelEn}
                </div>
                <div className="gp-num text-[10.5px] font-extrabold text-[#9A7418] dark:text-[#D4AF37]">
                  8g • 21K • 875
                </div>
              </div>
            </div>
            <div className="text-end">
              <div className="gp-num text-lg font-black text-[#131722] dark:text-white">
                {fmt(poundRow.sell, country.decimals)}{' '}
                <small className="text-[11px] font-extrabold text-[#9A7418] dark:text-[#D4AF37]">
                  {currLabel}
                </small>
              </div>
              <div className="gp-num text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'شراء: ' : 'Buy: '}
                {fmt(
                  poundRow.buy ?? (poundRow.sell > 0 ? poundRow.sell * 0.994 : 0),
                  country.decimals
                )}
              </div>
            </div>
          </div>
        </>
      )}

      {/* ==================================================================== */}
      {/* TAB B: SILVER PRICES (الفضة الحية وعياراتها)                          */}
      {/* ==================================================================== */}
      {assetTab === 'silver' && (
        <div className="space-y-2.5">
          <div className="rounded-[22px] p-4 bg-[#12151E] text-white border border-[#94A3B8]/35 space-y-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src="/assets/goldprice/cards3d/global-silver-bars.webp"
                  alt="Silver"
                  className="w-12 h-12 object-contain"
                />
                <div>
                  <div className="text-[11px] font-extrabold text-[#CBD5E1]">
                    {isAr ? 'أونصة الفضة العالمية • XAG/USD' : 'Spot Silver Ounce • XAG/USD'}
                  </div>
                  <div dir="ltr" className="gp-num text-3xl font-black text-white mt-0.5">
                    ${fmt(metals?.silverOunceUsd, 2)}
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-xs font-extrabold">
                {isAr ? 'مباشر' : 'LIVE'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[
              { ar: 'فضة عيار 999 نقي', en: '999 Fine Silver', ratio: 0.999 },
              { ar: 'فضة عيار 925 إسترليني', en: '925 Sterling Silver', ratio: 0.925 },
              { ar: 'فضة عيار 900 عملات', en: '900 Coin Silver', ratio: 0.9 },
              { ar: 'فضة عيار 800 مشغولات', en: '800 Silver', ratio: 0.8 },
            ].map((s) => (
              <div
                key={s.en}
                className="rounded-2xl p-3.5 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-white/12 space-y-1"
              >
                <div className="text-xs font-black text-[#131722] dark:text-white">
                  {isAr ? s.ar : s.en}
                </div>
                <div className="gp-num text-lg font-black text-[#131722] dark:text-[#E2E8F0]">
                  {fmt(silverGramPure * s.ratio, 2)}{' '}
                  <small className="text-[11px] text-[#9A7418] dark:text-[#D4AF37]">{currLabel}</small>
                </div>
                <div className="text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                  {isAr ? 'سعر الجرام الخام' : 'Per raw gram'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB C: BITCOIN (البيتكوين مقابل الدولار والعملة المحلية والذهب)       */}
      {/* ==================================================================== */}
      {assetTab === 'btc' && (
        <div className="rounded-[22px] p-4 bg-[#12151E] text-white border border-[#D4AF37]/40 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/goldprice/bitcoin-coin-sm.webp"
                alt="Bitcoin"
                className="w-12 h-12 object-contain"
              />
              <div>
                <div className="text-xs font-extrabold text-[#F5D57A]">
                  {isAr ? 'بيتكوين مباشر • BTC/USD' : 'Bitcoin Spot • BTC/USD'}
                </div>
                <div dir="ltr" className="gp-num text-3xl font-black text-white mt-0.5">
                  {btc ? `$${fmt(btc.priceUsd, 0)}` : '—'}
                </div>
              </div>
            </div>
            {btc && (
              <span
                dir="ltr"
                className={`gp-num px-2.5 py-1 rounded-full text-xs font-black border ${
                  btc.change24h >= 0
                    ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                    : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                }`}
              >
                {btc.change24h >= 0 ? '+' : ''}
                {btc.change24h.toFixed(2)}%
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[10.5px] font-bold text-[#94A3B8]">
                {isAr ? `القيمة بـ ${currLabel}` : `Value in ${currLabel}`}
              </div>
              <div className="gp-num text-base font-black text-[#F5D57A] mt-1">
                {btc && usdRate ? `${fmt(btc.priceUsd * usdRate, 0)} ${currLabel}` : '—'}
              </div>
            </div>
            <div className="rounded-xl p-3 bg-white/[0.04] border border-white/10">
              <div className="text-[10.5px] font-bold text-[#94A3B8]">
                {isAr ? 'المعادل بذهب عيار 24' : '24K Gold Equivalent'}
              </div>
              <div className="gp-num text-base font-black text-emerald-300 mt-1">
                {btc && metals?.goldOunceUsd
                  ? `${fmt((btc.priceUsd / metals.goldOunceUsd) * 31.1035, 1)} ${isAr ? 'جم' : 'g'}`
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* TAB D: FOREX (أسعار العملات مقابل العملة المحلية)                     */}
      {/* ==================================================================== */}
      {assetTab === 'forex' && (
        <div className="grid grid-cols-2 gap-2.5">
          {[
            { code: 'USD', ar: 'الدولار الأمريكي', en: 'US Dollar', flag: 'us' },
            { code: 'EUR', ar: 'اليورو الأوروبي', en: 'Euro', flag: 'eu' },
            { code: 'GBP', ar: 'الجنيه الإسترليني', en: 'British Pound', flag: 'gb' },
            { code: 'SAR', ar: 'الريال السعودي', en: 'Saudi Riyal', flag: 'sa' },
            { code: 'AED', ar: 'الدرهم الإماراتي', en: 'UAE Dirham', flag: 'ae' },
            { code: 'KWD', ar: 'الدينار الكويتي', en: 'Kuwaiti Dinar', flag: 'kw' },
          ].map((fx) => {
            const perUsd = fx.code === 'USD' ? 1 : metals?.currencies?.[fx.code] || 0;
            const inLocal = perUsd > 0 && usdRate > 0 ? usdRate / perUsd : 0;
            return (
              <div
                key={fx.code}
                className="rounded-2xl p-3 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/20 space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="gp-num text-xs font-black text-[#9A7418] dark:text-[#F5D57A]">
                    {fx.code}/{country.currencyCode}
                  </span>
                  <img
                    src={`/assets/flags/${fx.flag}.svg`}
                    alt={fx.code}
                    className="w-4 h-3 rounded-[2px] object-cover"
                  />
                </div>
                <div className="text-[11px] font-bold text-[#64748B] dark:text-[#94A3B8] truncate">
                  {isAr ? fx.ar : fx.en}
                </div>
                <div className="gp-num text-lg font-black text-[#131722] dark:text-white">
                  {inLocal > 0 ? fmt(inLocal, country.currencyCode === 'IQD' ? 0 : 2) : '—'}{' '}
                  <small className="text-[10.5px] text-[#9A7418] dark:text-[#D4AF37]">{currLabel}</small>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Home Screen Widget Card */}
      <button
        type="button"
        onClick={() => onNavigateTab?.('settings')}
        className="w-full rounded-2xl px-3.5 py-3 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/25 flex items-center justify-between gap-3 text-start"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/30 flex items-center justify-center text-[#9A7418] dark:text-[#F4D57A] shrink-0">
            <LayoutGrid className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-black text-[#131722] dark:text-white truncate">
              {isAr ? 'تخصيص ويدجيت الشاشة الرئيسية والمحفظة' : 'Customize Home Screen & Portfolio Widget'}
            </div>
            <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8] truncate">
              {isAr
                ? 'تابع العيارات ودولار الصاغة وأرباح محفظتك لحظة بلحظة'
                : 'Track live karats, Sagha USD & portfolio gains at a glance'}
            </div>
          </div>
        </div>
        <span className="text-xs font-black text-[#9A7418] dark:text-[#D4AF37] shrink-0">
          {isAr ? '‹' : '›'}
        </span>
      </button>

      {/* Quick Navigation Grid + Instant Share & Refresh */}
      <div className="space-y-2 pt-1">
        <div className="flex items-center justify-between px-1">
          <span className="text-[11.5px] font-extrabold text-[#64748B] dark:text-[#94A3B8]">
            {isAr ? 'تنقل سريع لأبرز الأقسام' : 'Quick Access'}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleShare}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#10131B] border border-black/8 dark:border-white/10 text-[10.5px] font-extrabold inline-flex items-center gap-1 text-[#64748B] dark:text-[#CBD5E1]"
            >
              <Share2 className="w-3 h-3 text-[#D4AF37]" />
              <span>{isAr ? 'مشاركة' : 'Share'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void triggerHaptic('light');
                void onRefresh();
              }}
              className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#10131B] border border-black/8 dark:border-white/10 text-[10.5px] font-extrabold inline-flex items-center gap-1 text-[#64748B] dark:text-[#CBD5E1]"
            >
              <RefreshCw className={`w-3 h-3 text-[#D4AF37] ${loading ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'تحديث' : 'Refresh'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[
            {
              ar: 'محفظتي',
              en: 'Portfolio',
              icon: Briefcase,
              onClick: () => onNavigateTab?.('portfolio'),
            },
            {
              ar: 'السبائك',
              en: 'Bullion',
              icon: Coins,
              onClick: () => onNavigateTab?.('calculators', 'bullion'),
            },
            {
              ar: 'المصنعية',
              en: 'Making Fee',
              icon: Calculator,
              onClick: () => onNavigateTab?.('calculators', 'gram'),
            },
            {
              ar: 'زكاة الذهب',
              en: 'Gold Zakat',
              icon: Scale,
              onClick: () => onNavigateTab?.('calculators', 'zakat'),
            },
            {
              ar: 'التنبيهات',
              en: 'Alerts',
              icon: Bell,
              onClick: () => onNavigateTab?.('alerts'),
            },
            {
              ar: 'دول العالم',
              en: 'Countries',
              icon: Globe,
              onClick: () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
                onTogglePicker?.();
              },
            },
          ].map((q) => {
            const QIcon = q.icon;
            return (
              <button
                key={q.en}
                type="button"
                onClick={q.onClick}
                className="rounded-2xl py-2.5 px-2 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/20 flex flex-col items-center justify-center gap-1.5 hover:border-[#D4AF37]/50 transition"
              >
                <QIcon className="w-4 h-4 text-[#9A7418] dark:text-[#D4AF37]" />
                <span className="text-[11px] font-extrabold text-[#131722] dark:text-[#E2E8F0]">
                  {isAr ? q.ar : q.en}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Native Ad 2 & 3 */}
      <IosNativeAdSlot slotKey="ios:prices:2" variant="full" priority={9} />

      <p className="text-[10.5px] text-center text-[#64748B] dark:text-[#7C8494] px-2">
        {isAr
          ? `الأسعار استرشادية للذهب الخام بدون مصنعية أو دمغة${updatedText ? ` • آخر تحديث ${updatedText}` : ''}.`
          : `Indicative raw spot gold prices excluding making fees${updatedText ? ` • Updated ${updatedText}` : ''}.`}
      </p>

      <IosNativeAdSlot slotKey="ios:prices:3" variant="compact" priority={8} />
    </div>
  );
};
