import React, { useMemo, useRef, useState } from 'react';
import { RefreshCw, Share2, TrendingDown, TrendingUp, ArrowLeftRight } from 'lucide-react';
import { getIosCountry, IOS_COUNTRIES } from '../countries';
import type {
  CountryGoldSnapshot,
  EgyptLocalSnapshot,
  HistoryPoint,
  IosLang,
  KaratKey,
  MetalsSnapshot,
} from '../types';
import { shareTextNative, triggerHaptic } from '../native/bridges';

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
  onRefresh: () => Promise<void>;
  onSelectCountry: (slug: string) => void;
}

function fmt(val: number | undefined | null, decimals = 0): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n <= 0) return '—';
  return n.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function Sparkline({ points, up }: { points: HistoryPoint[]; up: boolean }) {
  if (!points || points.length < 2) return null;
  const vals = points.map((p) => p.price);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = Math.max(1e-6, max - min);
  const w = 240;
  const h = 48;
  const path = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 4 - ((v - min) / range) * (h - 8);
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const stroke = up ? '#10B981' : '#F43F5E';
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-12 overflow-visible" preserveAspectRatio="none">
      <path d={path} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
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
  onRefresh,
  onSelectCountry,
}) => {
  const isAr = lang === 'ar';
  const country = getIosCountry(countrySlug);
  const isEgypt = countrySlug === 'egypt';
  const [egyptMode, setEgyptMode] = useState<'sagha' | 'official'>('sagha');
  const [pickerOpen, setPickerOpen] = useState(false);
  const pullStartY = useRef<number | null>(null);
  const [pullDist, setPullDist] = useState(0);

  const histUp = useMemo(() => {
    if (history.length < 2) return true;
    return history[history.length - 1].price >= history[0].price;
  }, [history]);

  const karats = useMemo(() => {
    if (isEgypt && egypt) {
      if (egyptMode === 'sagha') {
        return [
          { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: egypt.karats.k24.sell, buy: egypt.karats.k24.buy },
          { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: egypt.karats.k21.sell, buy: egypt.karats.k21.buy, featured: true },
          { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: egypt.karats.k22.sell, buy: egypt.karats.k22.buy },
          { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: egypt.karats.k18.sell, buy: egypt.karats.k18.buy },
          { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: egypt.karats.k14.sell, buy: egypt.karats.k14.buy },
          { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: egypt.karats.goldPound.sell, buy: egypt.karats.goldPound.buy },
        ];
      }
      return [
        { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: egypt.globalReference.k24, buy: null },
        { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: egypt.globalReference.k21, buy: null, featured: true },
        { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: egypt.globalReference.k22, buy: null },
        { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: egypt.globalReference.k18, buy: null },
        { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: egypt.globalReference.k14, buy: null },
        { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: egypt.globalReference.goldPound, buy: null },
      ];
    }
    if (countryGold?.prices) {
      return [
        { key: '24', labelAr: 'عيار 24', labelEn: '24K', sell: countryGold.prices.k24, buy: null, featured: favoriteKarat === '24' },
        { key: '21', labelAr: 'عيار 21', labelEn: '21K', sell: countryGold.prices.k21, buy: null, featured: favoriteKarat === '21' },
        { key: '22', labelAr: 'عيار 22', labelEn: '22K', sell: countryGold.prices.k22, buy: null, featured: favoriteKarat === '22' },
        { key: '18', labelAr: 'عيار 18', labelEn: '18K', sell: countryGold.prices.k18, buy: null, featured: favoriteKarat === '18' },
        { key: '14', labelAr: 'عيار 14', labelEn: '14K', sell: countryGold.prices.k14, buy: null, featured: favoriteKarat === '14' },
        { key: 'pound', labelAr: 'الجنيه الذهب', labelEn: 'Gold Pound', sell: countryGold.prices.pound, buy: null },
      ];
    }
    return [];
  }, [isEgypt, egypt, egyptMode, countryGold, favoriteKarat]);

  const updatedIso = isEgypt ? egypt?.providerUpdatedAt || metals?.lastUpdated : countryGold?.updatedAt || metals?.lastUpdated;
  const updatedText = useMemo(() => {
    if (!updatedIso) return '';
    try {
      return new Date(updatedIso).toLocaleTimeString(isAr ? 'ar-EG' : 'en-US', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  }, [updatedIso, isAr]);

  const handleShare = async () => {
    void triggerHaptic('light');
    const c21 = karats.find((k) => k.key === '21');
    const c24 = karats.find((k) => k.key === '24');
    const text = isAr
      ? `أسعار الذهب الآن في ${country.nameAr} (${country.symbolAr})\nعيار 24: ${fmt(c24?.sell, country.decimals)}\nعيار 21: ${fmt(c21?.sell, country.decimals)}\nالأونصة العالمية: $${fmt(metals?.goldOunceUsd, 2)}\nعبر نبض الذهب مباشر`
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

  return (
    <div
      className="space-y-4 pb-6"
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
    >
      {pullDist > 12 && (
        <div className="flex justify-center text-xs font-bold text-[#9A7418] dark:text-[#F3D26B] py-1">
          {pullDist > 64 ? (isAr ? 'اترك للتحديث الآن' : 'Release to refresh') : isAr ? 'اسحب لتحديث الأسعار' : 'Pull to refresh'}
        </div>
      )}

      {/* Top Action Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 shadow-sm text-xs font-extrabold"
        >
          <span className="text-base">{country.flag}</span>
          <span>{isAr ? country.nameAr : country.nameEn}</span>
          <ArrowLeftRight className="w-3.5 h-3.5 text-[#9A7418] dark:text-[#F3D26B]" />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleShare}
            aria-label={isAr ? 'مشاركة الأسعار' : 'Share prices'}
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              void triggerHaptic('light');
              void onRefresh();
            }}
            aria-label={isAr ? 'تحديث' : 'Refresh'}
            className="w-9 h-9 rounded-xl bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 flex items-center justify-center"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-[#D4AF37]' : ''}`} />
          </button>
        </div>
      </div>

      {offline && (
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/12 border border-amber-500/30 text-[11px] font-bold text-amber-800 dark:text-amber-300">
          {isAr
            ? `وضع عدم الاتصال — يتم عرض آخر أسعار محفوظة${updatedText ? ` (${updatedText})` : ''}`
            : `Offline mode — showing last saved prices${updatedText ? ` (${updatedText})` : ''}`}
        </div>
      )}

      {pickerOpen && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-2xl bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 shadow-md">
          {IOS_COUNTRIES.map((c) => (
            <button
              key={c.slug}
              type="button"
              onClick={() => {
                onSelectCountry(c.slug);
                setPickerOpen(false);
                void triggerHaptic('light');
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 border ${
                c.slug === countrySlug
                  ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#7A580A] dark:text-[#F3D26B]'
                  : 'border-transparent hover:bg-black/5 dark:hover:bg-white/5'
              }`}
            >
              <span>{c.flag}</span>
              <span className="truncate">{isAr ? c.nameAr : c.nameEn}</span>
            </button>
          ))}
        </div>
      )}

      {/* Hero Global Gold Card */}
      <div className="rounded-3xl p-4 sm:p-5 bg-gradient-to-br from-[#12161E] via-[#1B202B] to-[#0B0E11] text-white border border-[#D4AF37]/35 shadow-xl space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-[11px] font-bold text-[#F3D26B] uppercase tracking-wide">
              {isAr ? 'الذهب العالمي · XAU/USD' : 'Spot Gold · XAU/USD'}
            </div>
            <div dir="ltr" className="text-3xl sm:text-4xl font-black tabular-nums mt-1">
              ${fmt(metals?.goldOunceUsd, 2)}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5">
              {isAr ? 'للأونصة (31.1 جم)' : 'per troy ounce (31.1g)'}
              {updatedText ? ` · ${isAr ? 'تحديث' : 'Updated'} ${updatedText}` : ''}
            </div>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
              histUp ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
            }`}
          >
            {histUp ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
            <span>{isAr ? '7 أيام' : '7D'}</span>
          </span>
        </div>
        <Sparkline points={history} up={histUp} />
      </div>

      {/* 3 Compact Market Cards: Silver, USD Rate, Bitcoin */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl p-3 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 shadow-sm">
          <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {isAr ? 'الفضة XAG' : 'Silver XAG'}
          </div>
          <div dir="ltr" className="text-sm sm:text-base font-black tabular-nums mt-1">
            ${fmt(metals?.silverOunceUsd, 2)}
          </div>
        </div>
        <div className="rounded-2xl p-3 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 shadow-sm">
          <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {isAr ? `الدولار/${country.symbolAr}` : `USD/${country.currencyCode}`}
          </div>
          <div dir="ltr" className="text-sm sm:text-base font-black tabular-nums mt-1">
            {fmt(usdRate, country.currencyCode === 'IQD' ? 0 : 2)}
          </div>
        </div>
        <div className="rounded-2xl p-3 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10 shadow-sm">
          <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
            {isAr ? 'بيتكوين BTC' : 'Bitcoin BTC'}
          </div>
          <div dir="ltr" className="text-sm sm:text-base font-black tabular-nums mt-1">
            {btc ? `$${fmt(btc.priceUsd, 0)}` : '—'}
          </div>
        </div>
      </div>

      {/* Egypt Sagha / Official Switch & Gap Strip */}
      {isEgypt && egypt && (
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-[#EEF2F6] dark:bg-[#151921] border border-[#E2E8F0] dark:border-white/10">
            <button
              type="button"
              onClick={() => setEgyptMode('sagha')}
              className={`py-2 rounded-xl text-xs font-extrabold transition ${
                egyptMode === 'sagha' ? 'bg-gradient-to-r from-[#C89B2B] to-[#E6C45B] text-[#110D03]' : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {isAr ? 'سعر الصاغة' : 'Sagha Price'}
            </button>
            <button
              type="button"
              onClick={() => setEgyptMode('official')}
              className={`py-2 rounded-xl text-xs font-extrabold transition ${
                egyptMode === 'official' ? 'bg-white dark:bg-[#232936] text-[#131722] dark:text-white shadow-sm' : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {isAr ? 'السعر الرسمي' : 'Official Parity'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl p-3 bg-white dark:bg-[#151921] border border-[#D4AF37]/40">
              <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'دولار الصاغة' : 'Sagha USD'}
              </div>
              <div dir="ltr" className="text-lg font-black tabular-nums text-[#9A7418] dark:text-[#F3D26B]">
                {fmt(egypt.gap.saghaUsdEgp, 2)} <span className="text-[11px]">{isAr ? 'ج.م' : 'EGP'}</span>
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? `البنك: ${fmt(egypt.globalReference.bankUsdEgp, 2)}` : `Bank: ${fmt(egypt.globalReference.bankUsdEgp, 2)}`}
              </div>
            </div>
            <div className="rounded-2xl p-3 bg-white dark:bg-[#151921] border border-[#E5E7EB] dark:border-white/10">
              <div className="text-[10.5px] font-bold text-[#64748B] dark:text-[#94A3B8]">
                {isAr ? 'الفجوة السعرية (21)' : 'Price Gap (21K)'}
              </div>
              <div dir="ltr" className="text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                {egypt.gap.gap21Egp >= 0 ? '+' : ''}
                {fmt(egypt.gap.gap21Egp, 0)} <span className="text-[11px]">{isAr ? 'ج.م' : 'EGP'}</span>
              </div>
              <div className="text-[10px] text-[#64748B] dark:text-[#94A3B8]">
                {egypt.gap.gapPercent >= 0 ? '+' : ''}
                {fmt(egypt.gap.gapPercent, 2)}%
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Country Karat Grid */}
      <div className="space-y-2">
        <h2 className="text-sm font-black px-1">
          {isAr ? `أسعار الذهب في ${country.nameAr}` : `Gold Prices in ${country.nameEn}`}
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
          {karats.map((item) => (
            <div
              key={item.key}
              className={`rounded-2xl p-3.5 border transition ${
                item.featured
                  ? 'bg-gradient-to-br from-[#12161E] to-[#1E2430] text-white border-[#D4AF37]'
                  : 'bg-white dark:bg-[#151921] border-[#E5E7EB] dark:border-white/10'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className={`text-xs font-extrabold ${item.featured ? 'text-[#F3D26B]' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                  {isAr ? item.labelAr : item.labelEn}
                </span>
                {item.featured && (
                  <span className="text-[9.5px] font-black px-1.5 py-0.5 rounded-full bg-[#D4AF37]/20 text-[#F3D26B]">
                    {isAr ? 'المفضل' : 'Top'}
                  </span>
                )}
              </div>
              <div dir="ltr" className="text-xl font-black tabular-nums mt-1.5">
                {fmt(item.sell, country.decimals)}
                <span className={`text-[11px] font-bold ms-1 ${item.featured ? 'text-[#CBD5E1]' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                  {isAr ? country.symbolAr : country.symbolEn}
                </span>
              </div>
              {item.buy != null && (
                <div className={`text-[10.5px] mt-0.5 ${item.featured ? 'text-[#94A3B8]' : 'text-[#64748B] dark:text-[#94A3B8]'}`}>
                  {isAr ? 'شراء: ' : 'Buy: '}
                  <span dir="ltr" className="font-bold tabular-nums">{fmt(item.buy, country.decimals)}</span>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <p className="text-[10.5px] text-center text-[#64748B] dark:text-[#94A3B8] px-2">
        {isAr
          ? 'الأسعار استرشادية للذهب الخام بدون مصنعية أو دمغة أو ضريبة.'
          : 'Indicative raw spot gold prices excluding making fees, hallmarking, and taxes.'}
      </p>
    </div>
  );
};
