import React, { useEffect, useMemo, useState } from 'react';
import { DecimalInput } from '../common/DecimalInput';
import {
  Coins,
  Scale,
  Calculator,
  ArrowRight,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
  Globe,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { ALL_COUNTRIES, TAX_STAMP_DISCLAIMER_AR } from '../../data/countriesData';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface GoldBullionCenterProps {
  onBackToHub?: () => void;
  onNavigateCompare?: () => void;
  onNavigateToGold?: (slug: string) => void;
  onNavigateTab?: (tab: string, slug?: string) => void;
}

interface BullionSpec {
  id: string;
  labelAr: string;
  labelEn: string;
  grams: number;
  purityRatio: number; // 1.0 for 24K, 21/24 for Gold Pound coins
  kind: 'bar' | 'coin';
  defaultWorkmanshipPerGramUsd: number;
  cashbackShare: number; // share of workmanship returned when sealed
}

const BULLION_ITEMS: BullionSpec[] = [
  { id: 'bar-1g', labelAr: 'سبيكة ذهب 1 جرام (24K)', labelEn: '1g Gold Bar (999.9)', grams: 1, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 3.6, cashbackShare: 0.45 },
  { id: 'bar-2.5g', labelAr: 'سبيكة ذهب 2.5 جرام (24K)', labelEn: '2.5g Gold Bar (999.9)', grams: 2.5, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 2.4, cashbackShare: 0.45 },
  { id: 'bar-5g', labelAr: 'سبيكة ذهب 5 جرام (24K)', labelEn: '5g Gold Bar (999.9)', grams: 5, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 1.75, cashbackShare: 0.45 },
  { id: 'bar-10g', labelAr: 'سبيكة ذهب 10 جرام (24K)', labelEn: '10g Gold Bar (999.9)', grams: 10, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 1.45, cashbackShare: 0.45 },
  { id: 'bar-20g', labelAr: 'سبيكة ذهب 20 جرام (24K)', labelEn: '20g Gold Bar (999.9)', grams: 20, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 1.3, cashbackShare: 0.48 },
  { id: 'bar-1oz', labelAr: 'أونصة ذهب صافي 31.1 جرام (24K)', labelEn: '1 Troy Oz Bar (31.1035g)', grams: 31.1034768, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 1.2, cashbackShare: 0.5 },
  { id: 'bar-50g', labelAr: 'سبيكة ذهب 50 جرام (24K)', labelEn: '50g Gold Bar (999.9)', grams: 50, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 1.1, cashbackShare: 0.5 },
  { id: 'bar-100g', labelAr: 'سبيكة ذهب 100 جرام (24K)', labelEn: '100g Gold Bar (999.9)', grams: 100, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 0.95, cashbackShare: 0.5 },
  { id: 'bar-250g', labelAr: 'سبيكة ذهب 250 جرام (24K)', labelEn: '250g Gold Bar (999.9)', grams: 250, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 0.78, cashbackShare: 0.5 },
  { id: 'bar-500g', labelAr: 'سبيكة ذهب 500 جرام (24K)', labelEn: '500g Gold Bar (999.9)', grams: 500, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 0.65, cashbackShare: 0.5 },
  { id: 'bar-1kg', labelAr: 'سبيكة ذهب 1 كيلو (1000g)', labelEn: '1 Kilogram Bar (999.9)', grams: 1000, purityRatio: 1, kind: 'bar', defaultWorkmanshipPerGramUsd: 0.52, cashbackShare: 0.55 },
  { id: 'coin-pound', labelAr: 'الجنيه الذهب الكامل (8 جرام عيار 21)', labelEn: 'Sovereign Gold Pound (8g 21K)', grams: 8, purityRatio: 21 / 24, kind: 'coin', defaultWorkmanshipPerGramUsd: 1.25, cashbackShare: 0.45 },
  { id: 'coin-half', labelAr: 'نصف جنيه ذهب (4 جرام عيار 21)', labelEn: 'Half Gold Pound (4g 21K)', grams: 4, purityRatio: 21 / 24, kind: 'coin', defaultWorkmanshipPerGramUsd: 1.4, cashbackShare: 0.45 },
  { id: 'coin-quarter', labelAr: 'ربع جنيه ذهب (2 جرام عيار 21)', labelEn: 'Quarter Gold Pound (2g 21K)', grams: 2, purityRatio: 21 / 24, kind: 'coin', defaultWorkmanshipPerGramUsd: 1.65, cashbackShare: 0.45 },
];

const FEATURED_SLUGS = ['egypt', 'saudi-arabia', 'uae', 'kuwait', 'qatar', 'jordan', 'usa', 'uk'];

export const GoldBullionCenter: React.FC<GoldBullionCenterProps> = ({
  onBackToHub,
  onNavigateCompare,
  onNavigateToGold,
}) => {
  const { assets, isLive, isLoading, lastUpdated, refreshData, getExchangeRate } = useMarketData();
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const taxDisclaimerText = t('taxDisclaimer', { defaultValue: TAX_STAMP_DISCLAIMER_AR });

  const [selectedSlug, setSelectedSlug] = useState<string>('egypt');
  const [filterKind, setFilterKind] = useState<'all' | 'bar' | 'coin'>('all');
  const [workmanshipMultiplier, setWorkmanshipMultiplier] = useState<number>(1.0);
  const [taxRatePct, setTaxRatePct] = useState<number>(0);

  // Unit & Karat Converter State
  const [convQty, setConvQty] = useState<number>(1);
  const [convUnit, setConvUnit] = useState<'gram' | 'ounce' | 'kg' | 'tola' | 'pound'>('ounce');
  const [convKarat, setConvKarat] = useState<'24K' | '22K' | '21K' | '18K' | '14K'>('24K');

  const country = useMemo(
    () => ALL_COUNTRIES.find((c) => c.slug === selectedSlug) || ALL_COUNTRIES[0],
    [selectedSlug]
  );

  const ssrSpotUsd = Number(
    (typeof window !== 'undefined' && (window as any).__GP_SSR_INIT__?.liveMarket?.xauUsd) || 0
  );
  const goldSpotUsd = assets['XAU/USD']?.price || ssrSpotUsd || 0;
  const exchangeRate = getExchangeRate(country.currencyCode, country.defaultExchangeRate);
  const gram24Usd = goldSpotUsd / 31.1034768;
  const gram24Local = gram24Usd * exchangeRate;

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalUrl = `${base}${buildLocalizedPath('/bullion', language)}`;
    const title = isAr
      ? `مركز سبائك الذهب والجنيهات في ${country.nameAr}`
      : `Gold Bullion & Sovereign Coins Center (${country.currencyCode})`;
    const description = isAr
      ? `أسعار سبائك الذهب من 1 جرام حتى 1 كيلو والجنيه الذهب عيار 21 في ${country.nameAr} مع المصنعية والكاش باك ومحول الأونصة والتولة. ${TAX_STAMP_DISCLAIMER_AR}`
      : `Live gold bullion prices from 1g to 1kg, gold pound coins, estimated premiums, and ounce/tola/gram converter.`;

    updateHeadMetaData({
      title,
      description,
      canonicalUrl,
      ogType: 'website',
      lang: language,
      keywords: [
        `سعر سبيكة الذهب اليوم في ${country.nameAr}`,
        'أسعار سبائك الذهب BTC',
        'سعر الجنيه الذهب اليوم',
        `Gold bullion price ${country.currencyCode}`,
      ],
      schemas: [
        {
          '@type': 'FinancialProduct',
          name: title,
          description,
          currency: country.currencyCode,
        },
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', language)}` },
            { '@type': 'ListItem', position: 2, name: isAr ? 'مركز السبائك' : 'Bullion Center', item: canonicalUrl },
          ],
        },
      ],
    });
  }, [country, isAr, language]);

  const rows = useMemo(() => {
    return BULLION_ITEMS.filter((it) => filterKind === 'all' || it.kind === filterKind).map((item) => {
      const pureGrams = item.grams * item.purityRatio;
      const rawValueUsd = pureGrams * gram24Usd;
      const rawValueLocal = rawValueUsd * exchangeRate;
      const workmanshipLocal =
        item.grams * item.defaultWorkmanshipPerGramUsd * exchangeRate * workmanshipMultiplier;
      const stampTaxLocal = rawValueLocal * (taxRatePct / 100);
      const totalBuyLocal = rawValueLocal + workmanshipLocal + stampTaxLocal;
      const cashbackLocal = workmanshipLocal * item.cashbackShare;
      const sealedResaleLocal = rawValueLocal + cashbackLocal;
      const netSpreadLocal = totalBuyLocal - sealedResaleLocal;

      return {
        ...item,
        pureGrams,
        rawValueUsd,
        rawValueLocal,
        workmanshipLocal,
        stampTaxLocal,
        totalBuyLocal,
        cashbackLocal,
        sealedResaleLocal,
        netSpreadLocal,
      };
    });
  }, [filterKind, gram24Usd, exchangeRate, workmanshipMultiplier, taxRatePct]);

  // Unit & Weight Converter Calculations
  const UNIT_TO_GRAMS: Record<'gram' | 'ounce' | 'kg' | 'tola' | 'pound', number> = {
    gram: 1,
    ounce: 31.1034768,
    kg: 1000,
    tola: 11.6638038,
    pound: 8,
  };
  const KARAT_RATIO: Record<'24K' | '22K' | '21K' | '18K' | '14K', number> = {
    '24K': 1,
    '22K': 22 / 24,
    '21K': 21 / 24,
    '18K': 18 / 24,
    '14K': 14 / 24,
  };

  const convTotalGrams = convQty * UNIT_TO_GRAMS[convUnit];
  const convEffectiveRatio = convUnit === 'pound' ? 21 / 24 : KARAT_RATIO[convKarat];
  const convPureGoldGrams = convTotalGrams * convEffectiveRatio;
  const convValueUsd = convPureGoldGrams * gram24Usd;
  const convValueLocal = convValueUsd * exchangeRate;

  const formatMoney = (val: number, maxDigits = 2) =>
    val.toLocaleString(isAr ? 'en-US' : 'en-US', {
      minimumFractionDigits: val > 1000 ? 0 : Math.min(2, maxDigits),
      maximumFractionDigits: val > 1000 ? 0 : maxDigits,
    });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 pb-12 font-['IBM_Plex_Sans_Arabic',sans-serif]">
      {/* Top Hero Banner */}
      <div className="bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] rounded-3xl p-6 sm:p-8 border border-[#C9A24B]/30 relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black">
                <Coins className="w-3.5 h-3.5 text-[#D4D7DE]" />
                <span>{isAr ? 'مركز السبائك والمسكوكات الذهبية' : 'Gold Bullion & Coins Center'}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                  isLive
                    ? 'bg-[#17171D] border-[#C9A24B]/40 text-[#D4D7DE]'
                    : 'bg-[#111115] border-white/15 text-[#B0B5BF]'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${isLive ? 'bg-[#C9A24B] animate-pulse' : 'bg-[#8A8F99]'}`} />
                <span>{isLive ? (isAr ? 'بث مباشر' : 'Live Spot') : isAr ? 'بيانات مخزنة' : 'Cached Spot'}</span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black text-white">
              {isAr
                ? `أسعار سبائك الذهب والجنيه الذهب في ${country.nameAr}`
                : `Gold Bullion & Coin Prices — ${country.nameEn}`}
            </h1>
            <p className="text-xs sm:text-sm text-[#B0B5BF] max-w-3xl">
              {isAr
                ? 'تسعير شفاف لـ 11 وزن سبيكة عيار 24 (999.9) من 1 جرام حتى 1 كيلو بالإضافة إلى الجنيه الذهب ونصفه وربعه، مع تفصيل الخام والمصنعية التقديرية والكاش باك عند البيع.'
                : 'Live valuation for 11 24K bullion bar weights (1g to 1kg) and sovereign pound coins with adjustable workmanship & sealed cashback estimates.'}
            </p>

            {/* Mandatory Tax & Stamp Disclaimer */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#111115] border border-[#C9A24B]/30 text-[#D4D7DE] text-xs font-extrabold">
              <ShieldAlert className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>{taxDisclaimerText}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {onNavigateCompare && (
              <button
                type="button"
                onClick={onNavigateCompare}
                className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] hover:text-white text-xs font-black flex items-center gap-2 cursor-pointer transition"
              >
                <Globe className="w-4 h-4 text-[#D4D7DE]" />
                <span>{isAr ? 'مقارنة الدول' : 'Compare Countries'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={refreshData}
              disabled={isLoading}
              className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/30 text-[#D4D7DE] hover:text-white text-xs font-black flex items-center gap-2 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              <span>{lastUpdated ? lastUpdated.toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US') : '--:--'}</span>
            </button>
            {onBackToHub && (
              <button
                type="button"
                onClick={onBackToHub}
                className="px-3.5 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                <span>{isAr ? 'مركز الأسعار' : 'Prices Hub'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Country Selector & Estimator Controls */}
        <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-5 space-y-2">
            <label className="block text-xs font-extrabold text-[#D4D7DE]">
              {isAr ? 'الدولة وعملة التسعير' : 'Country & Currency'}
            </label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {FEATURED_SLUGS.map((slug) => {
                const c = ALL_COUNTRIES.find((x) => x.slug === slug);
                if (!c) return null;
                const active = c.slug === selectedSlug;
                return (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() => setSelectedSlug(c.slug)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                      active
                        ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                        : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/50'
                    }`}
                  >
                    {c.flag} {isAr ? c.nameAr : c.nameEn}
                  </button>
                );
              })}
            </div>
            <select
              value={selectedSlug}
              onChange={(e) => setSelectedSlug(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold focus:outline-none focus:border-[#C9A24B]"
            >
              {ALL_COUNTRIES.map((c) => (
                <option key={c.slug} value={c.slug}>
                  {c.flag} {isAr ? c.nameAr : c.nameEn} ({c.currencyCode})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 space-y-2">
            <label className="flex items-center justify-between text-xs font-extrabold text-[#D4D7DE]">
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4D7DE]" />
                {isAr ? 'معامل المصنعية التقديرية' : 'Workmanship Estimate Factor'}
              </span>
              <span className="font-mono text-white">{(workmanshipMultiplier * 100).toFixed(0)}%</span>
            </label>
            <input
              type="range"
              min="0"
              max="2"
              step="0.1"
              value={workmanshipMultiplier}
              onChange={(e) => setWorkmanshipMultiplier(Number(e.target.value))}
              className="w-full accent-[#C9A24B] cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-[#8A8F99]">
              <span>{isAr ? '0% خام فقط' : '0% Raw Spot'}</span>
              <span>{isAr ? '100% متوسط السوق' : '100% Market Avg'}</span>
              <span>{isAr ? '200% عالي' : '200% High'}</span>
            </div>
          </div>

          <div className="lg:col-span-3 space-y-2">
            <label className="block text-xs font-extrabold text-[#D4D7DE]">
              {isAr ? 'الفلتر وضريبة إضافية (%)' : 'Filter & Extra Tax (%)'}
            </label>
            <div className="flex items-center gap-2">
              <select
                value={filterKind}
                onChange={(e) => setFilterKind(e.target.value as 'all' | 'bar' | 'coin')}
                className="flex-1 px-2.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs font-bold"
              >
                <option value="all">{isAr ? 'الكل (14)' : 'All (14)'}</option>
                <option value="bar">{isAr ? 'السبائك (11)' : 'Bars (11)'}</option>
                <option value="coin">{isAr ? 'الجنيهات (3)' : 'Coins (3)'}</option>
              </select>
              <DecimalInput
                min={0}
                max={25}
                value={taxRatePct}
                onValueChange={(_, num) => setTaxRatePct(Math.max(0, Math.min(25, num)))}
                aria-label={isAr ? 'ضريبة مضافة %' : 'VAT %'}
                className="w-20 px-2.5 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs gp-num font-mono text-center"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Live Key Benchmarks */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-[#0B0B0F] p-4 rounded-2xl border border-white/10">
          <span className="text-xs text-[#8A8F99] font-bold block">
            {isAr ? 'جرام الذهب الخام 24K' : '24K Pure Gram Spot'}
          </span>
          <div className="text-xl font-black text-white tabular-nums mt-1">
            {formatMoney(gram24Local, 2)} <span className="text-xs text-[#B0B5BF]">{country.symbolNative}</span>
          </div>
          <span className="text-[11px] text-[#8A8F99] font-mono">${gram24Usd.toFixed(2)} USD</span>
        </div>

        <div className="bg-[#111115] p-4 rounded-2xl border border-[#C9A24B]/35">
          <span className="text-xs text-[#D4D7DE] font-bold block">
            {isAr ? 'الأونصة العالمية (31.1035g)' : 'Global Ounce (31.1035g)'}
          </span>
          <div className="text-xl font-black text-white tabular-nums mt-1">
            {formatMoney(goldSpotUsd * exchangeRate, 0)}{' '}
            <span className="text-xs text-[#B0B5BF]">{country.symbolNative}</span>
          </div>
          <span className="text-[11px] text-[#8A8F99] font-mono">${goldSpotUsd.toFixed(2)} USD</span>
        </div>

        <div className="bg-[#0B0B0F] p-4 rounded-2xl border border-white/10">
          <span className="text-xs text-[#8A8F99] font-bold block">
            {isAr ? 'سعر الصرف المستخدم' : 'Exchange Rate'}
          </span>
          <div dir="ltr" className="text-xl font-black text-white font-mono tabular-nums mt-1 text-end">
            1 USD = {exchangeRate.toFixed(2)} {country.currencyCode}
          </div>
          <button
            type="button"
            onClick={() => onNavigateToGold?.(country.slug)}
            className="text-[11px] text-[#D4D7DE] hover:text-white hover:underline mt-0.5 cursor-pointer"
          >
            {isAr ? `عرض جدول عيارات الذهب في ${country.nameAr} ←` : `View ${country.nameEn} karat table →`}
          </button>
        </div>
      </div>

      {/* Interactive Bullion Weights Table */}
      <div className="bg-[#0B0B0F] rounded-3xl border border-white/10 overflow-hidden">
        <div className="p-5 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#D4D7DE]" />
              <span>{isAr ? 'جدول أسعار السبائك والجنيهات (خام vs مصنعية vs استرداد)' : 'Bullion & Coins Pricing Matrix'}</span>
            </h2>
            <p className="text-[11px] text-[#B0B5BF] font-bold mt-0.5">{taxDisclaimerText}</p>
          </div>
          <span className="text-[11px] text-[#D4D7DE] bg-[#111115] border border-white/15 px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
            <Info className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>{isAr ? 'المصنعية قابلة للتعديل وتختلف حسب الشركة' : 'Premiums are editable dealer estimates'}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-[#111115] text-[#8A8F99] border-b border-white/10">
                <th className="p-3.5 text-right font-extrabold">{isAr ? 'السبيكة / العملة' : 'Item'}</th>
                <th className="p-3.5 font-extrabold">{isAr ? 'الذهب الصافي (USD)' : 'Pure Value (USD)'}</th>
                <th className="p-3.5 font-extrabold">{isAr ? 'قيمة الخام' : 'Raw Gold'}</th>
                <th className="p-3.5 font-extrabold text-[#B0B5BF]">{isAr ? 'مصنعية + ضريبة تقديرية' : 'Est. Premium + Tax'}</th>
                <th className="p-3.5 font-extrabold text-white">{isAr ? 'إجمالي الشراء التقديري' : 'Est. Buy Total'}</th>
                <th className="p-3.5 font-extrabold text-[#D4D7DE]">{isAr ? 'سعر البيع مغلفة (استرداد)' : 'Sealed Resale (w/ Cashback)'}</th>
                <th className="p-3.5 font-extrabold text-[#B0B5BF]">{isAr ? 'صافي الفرق' : 'Net Spread'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 font-mono">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-[#111115] transition">
                  <td className="p-3.5 font-sans font-bold text-white text-right">
                    <div>{isAr ? r.labelAr : r.labelEn}</div>
                    <div className="text-[10px] text-[#8A8F99] font-mono">
                      {r.pureGrams.toFixed(2)}g 24K eq.
                    </div>
                  </td>
                  <td className="p-3.5 text-center text-[#B0B5BF] tabular-nums">${formatMoney(r.rawValueUsd, 2)}</td>
                  <td className="p-3.5 text-center text-white font-bold tabular-nums">
                    {formatMoney(r.rawValueLocal)} {country.symbolNative}
                  </td>
                  <td className="p-3.5 text-center text-[#B0B5BF] tabular-nums">
                    +{formatMoney(r.workmanshipLocal + r.stampTaxLocal)} {country.symbolNative}
                  </td>
                  <td className="p-3.5 text-center text-white font-black tabular-nums">
                    {formatMoney(r.totalBuyLocal)} {country.symbolNative}
                  </td>
                  <td className="p-3.5 text-center text-[#D4D7DE] font-extrabold tabular-nums">
                    {formatMoney(r.sealedResaleLocal)} {country.symbolNative}
                    <div className="text-[10px] text-[#8A8F99] font-sans">
                      (+{formatMoney(r.cashbackLocal)} {isAr ? 'كاش باك' : 'cb'})
                    </div>
                  </td>
                  <td className="p-3.5 text-center text-[#B0B5BF] tabular-nums">
                    {formatMoney(r.netSpreadLocal)} {country.symbolNative}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bullion Center In-Content Ad Slot #1 (After Pricing Matrix) */}
      <InContentNativeAd
        slotKey="page:bullion:slot-1"
        placement="content-slot-1"
        variant="native-card"
        nativeVariant="native"
        priority={8}
      />

      {/* Interactive Ounce / Gram / Kilogram / Tola / Gold Pound Unit Converter */}
      <div className="bg-[#0B0B0F] rounded-3xl p-6 border border-white/10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calculator className="w-5 h-5 text-[#D4D7DE]" />
            <h2 className="text-base sm:text-lg font-black text-white">
              {isAr ? 'محول وحدات الذهب الفوري (أونصة • جرام • كيلو • تولة • جنيه)' : 'Instant Gold Weight & Unit Converter'}
            </h2>
          </div>
          <span className="text-xs text-[#8A8F99] font-mono">{country.currencyCode} / USD</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-bold">
          <div>
            <label className="block text-[#D4D7DE] mb-1.5">{isAr ? 'الكمية / العدد' : 'Quantity'}</label>
            <DecimalInput
              min={0}
              value={convQty}
              onValueChange={(_, num) => setConvQty(Math.max(0, num))}
              className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white gp-num font-mono focus:outline-none focus:border-[#C9A24B]/50"
            />
          </div>

          <div>
            <label className="block text-[#D4D7DE] mb-1.5">{isAr ? 'وحدة القياس' : 'Weight Unit'}</label>
            <select
              value={convUnit}
              onChange={(e) => setConvUnit(e.target.value as typeof convUnit)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]/50"
            >
              <option value="ounce">{isAr ? 'أونصة تروي (31.1035 جم)' : 'Troy Ounce (31.1035g)'}</option>
              <option value="gram">{isAr ? 'جرام (1 جم)' : 'Gram (1g)'}</option>
              <option value="kg">{isAr ? 'كيلوجرام (1000 جم)' : 'Kilogram (1000g)'}</option>
              <option value="tola">{isAr ? 'تولة (11.6638 جم)' : 'Tola (11.6638g)'}</option>
              <option value="pound">{isAr ? 'جنيه ذهب (8 جم عيار 21)' : 'Gold Pound (8g 21K)'}</option>
            </select>
          </div>

          <div>
            <label className="block text-[#D4D7DE] mb-1.5">{isAr ? 'العيار' : 'Karat'}</label>
            <select
              value={convUnit === 'pound' ? '21K' : convKarat}
              disabled={convUnit === 'pound'}
              onChange={(e) => setConvKarat(e.target.value as typeof convKarat)}
              className="w-full px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 text-white disabled:opacity-60 focus:outline-none focus:border-[#C9A24B]/50"
            >
              <option value="24K">24K (999.9)</option>
              <option value="22K">22K (916.7)</option>
              <option value="21K">21K (875.0)</option>
              <option value="18K">18K (750.0)</option>
              <option value="14K">14K (583.3)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10">
            <span className="text-[11px] text-[#8A8F99] block">{isAr ? 'الوزن الصافي (24K)' : 'Pure Gold Eq.'}</span>
            <strong className="text-base font-black text-white font-mono">{convPureGoldGrams.toFixed(2)} g</strong>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10">
            <span className="text-[11px] text-[#8A8F99] block">{isAr ? 'المعادل بالأونصة' : 'In Troy Ounces'}</span>
            <strong className="text-base font-black text-[#D4D7DE] font-mono">
              {(convPureGoldGrams / 31.1034768).toFixed(3)} oz
            </strong>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/35">
            <span className="text-[11px] text-[#B0B5BF] block">{isAr ? 'القيمة المحلية' : `Value (${country.currencyCode})`}</span>
            <strong className="text-base font-black text-white font-mono">
              {formatMoney(convValueLocal)} {country.symbolNative}
            </strong>
          </div>
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/10">
            <span className="text-[11px] text-[#8A8F99] block">{isAr ? 'القيمة بالدولار' : 'Value (USD)'}</span>
            <strong className="text-base font-black text-white font-mono">${formatMoney(convValueUsd, 2)}</strong>
          </div>
        </div>

        <div className="flex items-start gap-2 text-[11px] text-[#8A8F99] bg-[#111115] border border-white/10 rounded-xl p-3">
          <ShieldCheck className="w-4 h-4 text-[#D4D7DE] shrink-0 mt-0.5" />
          <span>
            {isAr
              ? 'تعكس أسعار الخام سعر أونصة الذهب الفوري العالمي المحوّل بسعر الصرف الحي. أرقام المصنعية والدمغة والكاش باك استرشادية قابلة للتعديل وتختلف حسب الشركة المنتجة والعيار.'
              : 'Raw bullion values derive directly from live global spot gold and FX rates. Dealer premiums and cashback tiers are customizable estimates.'}
          </span>
        </div>
      </div>

      {/* Bullion Center In-Content Ad Slot #2 (Below Converter & Disclaimer) */}
      <InContentNativeAd
        slotKey="page:bullion:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />
    </div>
  );
};
