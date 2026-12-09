import React, { useState } from 'react';
import {
  Calculator,
  Coins,
  ArrowRightLeft,
  Layers,
  Scale,
} from 'lucide-react';
import { CountryData } from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { DecimalInput } from '../common/DecimalInput';

interface CountryCalculatorProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  spotPriceUsd: number;
  exchangeRate: number;
}

type CalculatorTab = 'gold' | 'silver' | 'bullion' | 'currency' | 'gram';

export const CountryCalculator: React.FC<CountryCalculatorProps> = ({
  country,
  metalType,
  spotPriceUsd,
  exchangeRate,
}) => {
  const { assets } = useMarketData();
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  const [activeTab, setActiveTab] = useState<CalculatorTab>(
    metalType === 'silver' ? 'silver' : 'gold'
  );

  // Live Spot Calculations in local currency (strictly from live MarketDataProvider)
  const goldLivePrice = assets['XAU/USD']?.price;
  const effectiveGoldSpotUsd =
    metalType === 'gold'
      ? (spotPriceUsd > 0 ? spotPriceUsd : null)
      : (typeof goldLivePrice === 'number' && goldLivePrice > 0 ? goldLivePrice : null);
  const goldSpotLocal = effectiveGoldSpotUsd !== null ? effectiveGoldSpotUsd * exchangeRate : null;
  const goldGram24 = goldSpotLocal !== null ? goldSpotLocal / 31.1034768 : null;

  const silverLivePrice = assets['XAG/USD']?.price;
  const silverSpotUsd =
    metalType === 'silver'
      ? (spotPriceUsd > 0 ? spotPriceUsd : null)
      : (typeof silverLivePrice === 'number' && silverLivePrice > 0 ? silverLivePrice : null);
  const silverSpotLocal = silverSpotUsd !== null ? silverSpotUsd * exchangeRate : null;
  const silverGram999 = silverSpotLocal !== null ? silverSpotLocal / 31.1034768 : null;

  const currencyUnit = isAr ? country.symbolNative : country.currencyCode;
  const countryName = isAr ? country.nameAr : country.nameEn;
  const currencyName = isAr ? country.currencyNameAr : country.currencyNameEn;

  // -------------------------------------------------------------
  // TAB 1: GOLD CALCULATOR
  // -------------------------------------------------------------
  const goldKarats = [
    { labelAr: 'عيار 24 (ذهب خالص 999)', labelEn: '24K (999 Pure Gold)', ratio: 1.0, key: '24K' },
    { labelAr: 'عيار 22 (ذهب مجوهرات ممتاز)', labelEn: '22K (916 Jewelry Gold)', ratio: 22 / 24, key: '22K' },
    { labelAr: 'عيار 21 (الأكثر مبيعاً)', labelEn: '21K (875 Most Popular)', ratio: 21 / 24, key: '21K' },
    { labelAr: 'عيار 18 (مجوهرات زينة)', labelEn: '18K (750 Fine Jewelry)', ratio: 18 / 24, key: '18K' },
    { labelAr: 'عيار 14', labelEn: '14K (585)', ratio: 14 / 24, key: '14K' },
    { labelAr: 'عيار 12', labelEn: '12K (500)', ratio: 12 / 24, key: '12K' },
    { labelAr: 'عيار 9', labelEn: '9K (375)', ratio: 9 / 24, key: '9K' },
  ];
  const [goldKaratKey, setGoldKaratKey] = useState<string>('21K');
  const goldKarat = goldKarats.find((k) => k.key === goldKaratKey) || goldKarats[2];
  const [goldGrams, setGoldGrams] = useState<string>('10');
  const [goldMakingFeePerGram, setGoldMakingFeePerGram] = useState<string>('0');

  const numGoldGrams = Math.max(0, parseFloat(goldGrams) || 0);
  const numGoldFee = Math.max(0, parseFloat(goldMakingFeePerGram) || 0);
  const goldRawGramPrice = goldGram24 !== null ? goldGram24 * goldKarat.ratio : null;
  const goldTotalRaw = goldRawGramPrice !== null ? goldRawGramPrice * numGoldGrams : null;
  const goldTotalFee = numGoldFee * numGoldGrams;
  const goldGrandTotal = goldTotalRaw !== null ? goldTotalRaw + goldTotalFee : null;

  // -------------------------------------------------------------
  // TAB 2: SILVER CALCULATOR
  // -------------------------------------------------------------
  const silverPurities = [
    { labelAr: 'فضة عيار 999 (نقية سبائك)', labelEn: '999 Fine Silver (Bullion)', ratio: 0.999, key: '999' },
    { labelAr: 'فضة عيار 958 (بريطانية)', labelEn: '958 Britannia Silver', ratio: 0.958, key: '958' },
    { labelAr: 'فضة عيار 925 (إسترليني)', labelEn: '925 Sterling Silver', ratio: 0.925, key: '925' },
    { labelAr: 'فضة عيار 900 (عملات)', labelEn: '900 Coin Silver', ratio: 0.900, key: '900' },
    { labelAr: 'فضة عيار 800 (مجوهرات)', labelEn: '800 Jewelry Silver', ratio: 0.800, key: '800' },
  ];
  const [silverPurityKey, setSilverPurityKey] = useState<string>('925');
  const silverPurity = silverPurities.find((p) => p.key === silverPurityKey) || silverPurities[2];
  const [silverGrams, setSilverGrams] = useState<string>('50');
  const [silverFeePerGram, setSilverFeePerGram] = useState<string>('0');

  const numSilverGrams = Math.max(0, parseFloat(silverGrams) || 0);
  const numSilverFee = Math.max(0, parseFloat(silverFeePerGram) || 0);
  const silverRawGramPrice = silverGram999 !== null ? silverGram999 * silverPurity.ratio : null;
  const silverTotalRaw = silverRawGramPrice !== null ? silverRawGramPrice * numSilverGrams : null;
  const silverTotalFee = numSilverFee * numSilverGrams;
  const silverGrandTotal = silverTotalRaw !== null ? silverTotalRaw + silverTotalFee : null;

  // -------------------------------------------------------------
  // TAB 3: BULLION / INGOT CALCULATOR
  // -------------------------------------------------------------
  const bullionTypes = [
    { id: '1g', labelAr: 'سبيكة 1 جرام (24K)', labelEn: '1g Gold Bar (24K)', weightGrams: 1, type: 'ingot' },
    { id: '2.5g', labelAr: 'سبيكة 2.5 جرام (24K)', labelEn: '2.5g Gold Bar (24K)', weightGrams: 2.5, type: 'ingot' },
    { id: '5g', labelAr: 'سبيكة 5 جرام (24K)', labelEn: '5g Gold Bar (24K)', weightGrams: 5, type: 'ingot' },
    { id: '10g', labelAr: 'سبيكة 10 جرام (24K)', labelEn: '10g Gold Bar (24K)', weightGrams: 10, type: 'ingot' },
    { id: '20g', labelAr: 'سبيكة 20 جرام (24K)', labelEn: '20g Gold Bar (24K)', weightGrams: 20, type: 'ingot' },
    { id: '1oz', labelAr: 'سبيكة أونصة 31.1 جرام (24K)', labelEn: '1 oz Gold Bar 31.1g (24K)', weightGrams: 31.1035, type: 'ingot' },
    { id: '50g', labelAr: 'سبيكة 50 جرام (24K)', labelEn: '50g Gold Bar (24K)', weightGrams: 50, type: 'ingot' },
    { id: '100g', labelAr: 'سبيكة 100 جرام (24K)', labelEn: '100g Gold Bar (24K)', weightGrams: 100, type: 'ingot' },
    { id: '250g', labelAr: 'سبيكة 250 جرام (24K)', labelEn: '250g Gold Bar (24K)', weightGrams: 250, type: 'ingot' },
    { id: '500g', labelAr: 'سبيكة 500 جرام (24K)', labelEn: '500g Gold Bar (24K)', weightGrams: 500, type: 'ingot' },
    { id: '1kg', labelAr: 'سبيكة كيلو 1000 جرام (24K)', labelEn: '1kg Gold Bar (24K)', weightGrams: 1000, type: 'ingot' },
    { id: 'pound', labelAr: 'جنيه ذهب 8 جرام (21K)', labelEn: 'Gold Pound Coin 8g (21K)', weightGrams: 8 * (21 / 24), type: 'coin' },
  ];
  const [selectedBullionId, setSelectedBullionId] = useState<string>('10g');
  const selectedBullion = bullionTypes.find((b) => b.id === selectedBullionId) || bullionTypes[3];
  const [bullionQty, setBullionQty] = useState<string>('1');
  const [bullionMarginPct, setBullionMarginPct] = useState<string>('2'); // 2% default premium

  const numBullionQty = Math.max(1, parseInt(bullionQty, 10) || 1);
  const numBullionMargin = Math.max(0, parseFloat(bullionMarginPct) || 0);

  const bullionRawUnitPrice = goldGram24 !== null ? goldGram24 * selectedBullion.weightGrams : null;
  const bullionUnitMargin = bullionRawUnitPrice !== null ? bullionRawUnitPrice * (numBullionMargin / 100) : null;
  const bullionUnitPrice = bullionRawUnitPrice !== null && bullionUnitMargin !== null ? bullionRawUnitPrice + bullionUnitMargin : null;
  const bullionGrandTotal = bullionUnitPrice !== null ? bullionUnitPrice * numBullionQty : null;

  // -------------------------------------------------------------
  // TAB 4: CURRENCY CONVERTER
  // -------------------------------------------------------------
  const [converterAmountUsd, setConverterAmountUsd] = useState<string>('100');
  const numConverterUsd = Math.max(0, parseFloat(converterAmountUsd) || 0);
  const convertedLocalAmount = numConverterUsd * exchangeRate;

  // -------------------------------------------------------------
  // TAB 5: GRAM PRICE CALCULATOR
  // -------------------------------------------------------------
  const [customGramWeight, setCustomGramWeight] = useState<string>('1');
  const [customKaratRatio, setCustomKaratRatio] = useState<number>(21 / 24);
  const numCustomWeight = Math.max(0, parseFloat(customGramWeight) || 0);
  const customUnitPrice = goldGram24 !== null ? goldGram24 * customKaratRatio : null;
  const customTotalVal = customUnitPrice !== null ? customUnitPrice * numCustomWeight : null;

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="bg-[#0B0B0F] rounded-3xl border border-white/10 p-6 space-y-6 shadow-xl"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] font-black shadow-md">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-white">
              {isAr
                ? `حاسبة أسعار ${metalType === 'gold' ? 'الذهب' : 'الفضة'} والعملات في ${countryName}`
                : `${metalType === 'gold' ? 'Gold' : 'Silver'} & Currency Calculator — ${countryName}`}
            </h3>
            <p className="text-xs text-[#8A8F99] font-medium">
              {isAr
                ? `أدوات حاسبة ذكية مخصصة بـ ${currencyName} (${currencyUnit}) وسعر الصرف المباشر`
                : `Instant calculators in ${currencyName} (${currencyUnit}) using live spot and FX rates`}
            </p>
          </div>
        </div>

        <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30 font-mono dir-ltr">
          1 USD = {exchangeRate.toFixed(2)} {country.currencyCode}
        </span>
      </div>

      {/* Tabs Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('gold')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'gold'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>{isAr ? 'حاسبة الذهب' : 'Gold Calculator'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('silver')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'silver'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          <Coins className="w-3.5 h-3.5" />
          <span>{isAr ? 'حاسبة الفضة' : 'Silver Calculator'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('bullion')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'bullion'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{isAr ? 'حاسبة السبائك' : 'Bullion Bars'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('currency')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'currency'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          <ArrowRightLeft className="w-3.5 h-3.5" />
          <span>{isAr ? 'تحويل العملات' : 'Currency Converter'}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('gram')}
          className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
            activeTab === 'gram'
              ? 'bg-[#C9A24B] text-[#050506] shadow-md'
              : 'bg-[#111115] text-[#D4D7DE] border border-white/10 hover:border-[#C9A24B]/40'
          }`}
        >
          <Scale className="w-3.5 h-3.5" />
          <span>{isAr ? 'حاسبة سعر الجرام' : 'Gram Price'}</span>
        </button>
      </div>

      {/* TAB CONTENT 1: GOLD */}
      {activeTab === 'gold' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'اختر عيار الذهب:' : 'Select Gold Karat:'}
              </label>
              <select
                value={goldKarat.key}
                onChange={(e) => setGoldKaratKey(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:border-[#C9A24B]/60 outline-none"
              >
                {goldKarats.map((k) => (
                  <option key={k.key} value={k.key}>
                    {isAr ? k.labelAr : k.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'الوزن بالجرام:' : 'Weight (grams):'}
              </label>
              <DecimalInput
                min={0}
                value={goldGrams}
                onValueChange={(val) => setGoldGrams(val)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'مصنعية الجرام (اختياري):' : 'Making Fee / Gram (optional):'}
              </label>
              <DecimalInput
                min={0}
                value={goldMakingFeePerGram}
                onValueChange={(val) => setGoldMakingFeePerGram(val)}
                placeholder="0"
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="text-xs text-[#8A8F99] font-bold block">
                {isAr
                  ? `القيمة الكلية لـ ${numGoldGrams} جرام (${goldKarat.key}) بـ ${countryName}:`
                  : `Total Value for ${numGoldGrams}g (${goldKarat.key}) in ${countryName}:`}
              </span>
              <span className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr block mt-0.5">
                {goldGrandTotal !== null
                  ? `${goldGrandTotal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} ${currencyUnit}`
                  : '—'}
              </span>
            </div>

            <div className={`text-xs text-[#D4D7DE] font-medium ${isAr ? 'text-left' : 'text-right'}`}>
              <span>{isAr ? 'سعر الجرام الصافي: ' : 'Raw Gram Price: '}</span>
              <strong className="font-mono text-white">
                {goldRawGramPrice !== null ? `${goldRawGramPrice.toFixed(2)} ${currencyUnit}` : '—'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 2: SILVER */}
      {activeTab === 'silver' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'اختر عيار/نقاوة الفضة:' : 'Select Silver Purity:'}
              </label>
              <select
                value={silverPurity.key}
                onChange={(e) => setSilverPurityKey(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:border-[#C9A24B]/60 outline-none"
              >
                {silverPurities.map((p) => (
                  <option key={p.key} value={p.key}>
                    {isAr ? p.labelAr : p.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'الوزن بالجرام:' : 'Weight (grams):'}
              </label>
              <DecimalInput
                min={0}
                value={silverGrams}
                onValueChange={(val) => setSilverGrams(val)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'مصنعية الجرام (إن وجدت):' : 'Making Fee / Gram (optional):'}
              </label>
              <DecimalInput
                min={0}
                value={silverFeePerGram}
                onValueChange={(val) => setSilverFeePerGram(val)}
                placeholder="0"
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="text-xs text-[#8A8F99] font-bold block">
                {isAr
                  ? `القيمة الكلية لـ ${numSilverGrams} جرام فضة (${silverPurity.key}) بـ ${countryName}:`
                  : `Total Value for ${numSilverGrams}g Silver (${silverPurity.key}) in ${countryName}:`}
              </span>
              <span className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr block mt-0.5">
                {silverGrandTotal !== null
                  ? `${silverGrandTotal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} ${currencyUnit}`
                  : '—'}
              </span>
            </div>

            <div className={`text-xs text-[#D4D7DE] font-medium ${isAr ? 'text-left' : 'text-right'}`}>
              <span>{isAr ? 'سعر جرام الفضة الصافي: ' : 'Raw Silver Gram Price: '}</span>
              <strong className="font-mono text-white">
                {silverRawGramPrice !== null ? `${silverRawGramPrice.toFixed(2)} ${currencyUnit}` : '—'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 3: BULLION */}
      {activeTab === 'bullion' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'اختر نوع السبيكة/الجنيه:' : 'Select Bullion Bar / Coin:'}
              </label>
              <select
                value={selectedBullion.id}
                onChange={(e) => setSelectedBullionId(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:border-[#C9A24B]/60 outline-none"
              >
                {bullionTypes.map((b) => (
                  <option key={b.id} value={b.id}>
                    {isAr ? b.labelAr : b.labelEn}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'العدد:' : 'Quantity:'}
              </label>
              <DecimalInput
                min={1}
                allowDecimal={false}
                value={bullionQty}
                onValueChange={(val) => setBullionQty(val)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'نسبة المصنعية/الهامش (%):' : 'Dealer Premium (%):'}
              </label>
              <DecimalInput
                min={0}
                value={bullionMarginPct}
                onValueChange={(val) => setBullionMarginPct(val)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex flex-col sm:flex-row items-center justify-between gap-3">
            <div>
              <span className="text-xs text-[#8A8F99] font-bold block">
                {isAr
                  ? `السعر الإجمالي لـ (${numBullionQty}) من ${selectedBullion.labelAr}:`
                  : `Total Price for (${numBullionQty}) × ${selectedBullion.labelEn}:`}
              </span>
              <span className="text-xl sm:text-2xl font-black text-white font-mono dir-ltr block mt-0.5">
                {bullionGrandTotal !== null
                  ? `${bullionGrandTotal.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 2 })} ${currencyUnit}`
                  : '—'}
              </span>
            </div>

            <div className={`text-xs text-[#D4D7DE] font-medium ${isAr ? 'text-left' : 'text-right'}`}>
              <span>{isAr ? 'سعر القطعة الواحدة: ' : 'Unit Price: '}</span>
              <strong className="font-mono text-white">
                {bullionUnitPrice !== null ? `${bullionUnitPrice.toFixed(2)} ${currencyUnit}` : '—'}
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* TAB CONTENT 4: CURRENCY CONVERTER */}
      {activeTab === 'currency' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'المبلغ بالدولار الأمريكي (USD):' : 'Amount in US Dollars (USD):'}
              </label>
              <div className="relative">
                <span className={`absolute ${isAr ? 'right-3' : 'left-3'} top-2.5 text-xs font-black text-[#8A8F99]`}>$</span>
                <DecimalInput
                  min={0}
                  value={converterAmountUsd}
                  onValueChange={(val) => setConverterAmountUsd(val)}
                  className={`w-full ${isAr ? 'pr-8 pl-4' : 'pl-8 pr-4'} py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none`}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr
                  ? `النتيجة بـ ${currencyName} (${country.currencyCode}):`
                  : `Converted Value in ${currencyName} (${country.currencyCode}):`}
              </label>
              <div className="p-2.5 rounded-xl bg-[#111115] border border-[#C9A24B]/30 text-xs font-black text-white font-mono dir-ltr">
                {convertedLocalAmount.toLocaleString('en-US', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}{' '}
                {currencyUnit}
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#8A8F99] leading-relaxed font-medium">
            {isAr ? 'سعر الصرف الرسمي المطبق حالياً: ' : 'Live FX Rate Applied: '}
            <strong className="font-mono text-[#D4D7DE]">
              1 USD = {exchangeRate.toFixed(4)} {country.currencyCode}
            </strong>{' '}
            ({currencyName}).
          </p>
        </div>
      )}

      {/* TAB CONTENT 5: GRAM PRICE */}
      {activeTab === 'gram' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr
                  ? 'نسبة عيار الذهب مخصصة (مثال: عيار 21 = 0.875):'
                  : 'Custom Gold Purity (e.g., 21K = 87.5%):'}
              </label>
              <select
                value={customKaratRatio}
                onChange={(e) => setCustomKaratRatio(parseFloat(e.target.value))}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-white focus:border-[#C9A24B]/60 outline-none"
              >
                <option value={1.0}>{isAr ? 'عيار 24 (100% نقاء)' : '24K (99.9% Purity)'}</option>
                <option value={21 / 24}>{isAr ? 'عيار 21 (87.5% نقاء)' : '21K (87.5% Purity)'}</option>
                <option value={18 / 24}>{isAr ? 'عيار 18 (75.0% نقاء)' : '18K (75.0% Purity)'}</option>
                <option value={14 / 24}>{isAr ? 'عيار 14 (58.3% نقاء)' : '14K (58.3% Purity)'}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-extrabold text-[#D4D7DE]">
                {isAr ? 'الوزن بالجرام:' : 'Weight (grams):'}
              </label>
              <DecimalInput
                min={0}
                value={customGramWeight}
                onValueChange={(val) => setCustomGramWeight(val)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-medium gp-num text-white focus:border-[#C9A24B]/60 outline-none"
              />
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/30 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#8A8F99]">
              {isAr ? 'سعر الجرام الصافي للوزن المكتوب:' : 'Net Raw Metal Value:'}
            </span>
            <span className="text-lg font-black text-white font-mono dir-ltr">
              {customTotalVal !== null ? `${customTotalVal.toFixed(2)} ${currencyUnit}` : '—'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};
