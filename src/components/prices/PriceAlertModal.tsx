import React, { useState, useEffect } from 'react';
import { X, Bell, CheckCircle2, Globe, Percent, ShieldCheck } from 'lucide-react';
import { DetailedMarketAsset } from '../../data/marketsData';
import { ALL_COUNTRIES } from '../../data/countriesData';
import { useMarketData } from '../../providers/MarketDataProvider';
import { priceAlertsService } from '../../services/priceAlertsService';

interface PriceAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  asset: DetailedMarketAsset;
}

export const PriceAlertModal: React.FC<PriceAlertModalProps> = ({ isOpen, onClose, asset }) => {
  const { assets, getExchangeRate, isLive } = useMarketData();
  const [mode, setMode] = useState<'spot' | 'country'>('spot');
  const [countrySlug, setCountrySlug] = useState<string>('egypt');
  const [karat, setKarat] = useState<'24K' | '22K' | '21K' | '18K' | '14K'>('21K');
  const [condition, setCondition] = useState<'above' | 'below' | 'pct_change'>('above');
  const [percentDelta, setPercentDelta] = useState<number>(2);
  const [cooldownMinutes, setCooldownMinutes] = useState<number>(60);
  const [enablePush, setEnablePush] = useState<boolean>(true);
  const [note, setNote] = useState<string>('');
  const [isSaved, setIsSaved] = useState<boolean>(false);

  const selectedCountry = ALL_COUNTRIES.find((c) => c.slug === countrySlug) || ALL_COUNTRIES[0];
  const goldSpotUsd = assets['XAU/USD']?.price || asset.price || 2742.8;
  const countryRate = getExchangeRate(selectedCountry.currencyCode, selectedCountry.defaultExchangeRate);
  const karatFactor =
    karat === '24K' ? 1 : karat === '22K' ? 22 / 24 : karat === '21K' ? 21 / 24 : karat === '18K' ? 18 / 24 : 14 / 24;
  const computedCountryGram = (goldSpotUsd * countryRate / 31.1034768) * karatFactor;

  const activeCurrentPrice = mode === 'country' ? Number(computedCountryGram.toFixed(2)) : asset.price;
  const activeCurrency = mode === 'country' ? selectedCountry.currencyCode : asset.currency;

  const [targetPrice, setTargetPrice] = useState<number>(activeCurrentPrice);

  useEffect(() => {
    setTargetPrice(Number((activeCurrentPrice * (condition === 'below' ? 0.985 : 1.015)).toFixed(2)));
  }, [mode, countrySlug, karat, asset.price]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!isOpen) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enablePush) {
      await priceAlertsService.ensureWebPushPermission();
    }

    const alertSymbol =
      mode === 'country' ? `GOLD-${selectedCountry.slug.toUpperCase()}-${karat}` : asset.symbol;
    const alertName =
      mode === 'country' ? `ذهب ${selectedCountry.nameAr} ${karat}` : asset.nameAr || asset.symbol;

    await priceAlertsService.createAlert({
      assetId: asset.id,
      symbol: alertSymbol,
      assetName: alertName,
      targetPrice: condition === 'pct_change' ? activeCurrentPrice : targetPrice,
      condition,
      percentDelta: condition === 'pct_change' ? percentDelta : undefined,
      baselinePrice: activeCurrentPrice,
      countrySlug: mode === 'country' ? selectedCountry.slug : undefined,
      karat: mode === 'country' ? karat : undefined,
      currency: activeCurrency,
      cooldownMinutes,
      channels: enablePush ? ['in_app', 'web_push'] : ['in_app'],
      note,
    });

    setIsSaved(true);
    setTimeout(() => {
      setIsSaved(false);
      onClose();
    }, 1500);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200 dir-rtl"
      dir="rtl"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg bg-[#0B0B0F] rounded-3xl border border-white/10 shadow-2xl p-6 space-y-5 text-white"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-black text-sm text-white">
                تنبيه السعر الذكي: {mode === 'country' ? `ذهب ${selectedCountry.nameAr} (${karat})` : asset.symbol}
              </h3>
              <p className="text-[11px] text-[#8A8F99]">
                السعر المرجعي: <strong className="font-mono text-white">{activeCurrentPrice.toLocaleString('en-US')} {activeCurrency}</strong>
                {' • '}
                <span className={isLive ? 'text-[#D4D7DE] font-bold' : 'text-[#8A8F99] font-bold'}>
                  {isLive ? 'مباشر' : 'التفعيل ينتظر البث الحي فقط'}
                </span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#111115] border border-white/10 text-[#B0B5BF] hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isSaved ? (
          <div className="py-8 text-center space-y-2 animate-in zoom-in-95 duration-200">
            <CheckCircle2 className="w-12 h-12 text-[#D4D7DE] mx-auto" />
            <h4 className="font-black text-sm text-white">تم حفظ وتفعيل تنبيه السعر الذكي!</h4>
            <p className="text-xs text-[#8A8F99]">
              يُطلق التنبيه حصراً عند تحقق الشرط على تكة سعر حية (Live) مع منع التكرار لمدة {cooldownMinutes} دقيقة.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            {/* Spot vs Country Karat Selector */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMode('spot')}
                className={`py-2 px-3 rounded-xl font-black border transition cursor-pointer ${
                  mode === 'spot'
                    ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                    : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-white/20'
                }`}
              >
                الأصل العالمي ({asset.symbol})
              </button>
              <button
                type="button"
                onClick={() => setMode('country')}
                className={`py-2 px-3 rounded-xl font-black border transition cursor-pointer flex items-center justify-center gap-1.5 ${
                  mode === 'country'
                    ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B]'
                    : 'bg-[#111115] text-[#D4D7DE] border-white/10 hover:border-white/20'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>عيار دولة محددة</span>
              </button>
            </div>

            {mode === 'country' && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={countrySlug}
                  onChange={(e) => setCountrySlug(e.target.value)}
                  className="py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]/50"
                >
                  {ALL_COUNTRIES.slice(0, 35).map((c) => (
                    <option key={c.slug} value={c.slug}>
                      {c.flag} {c.nameAr} ({c.currencyCode})
                    </option>
                  ))}
                </select>
                <select
                  value={karat}
                  onChange={(e) => setKarat(e.target.value as typeof karat)}
                  className="py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]/50"
                >
                  <option value="24K">عيار 24</option>
                  <option value="22K">عيار 22</option>
                  <option value="21K">عيار 21</option>
                  <option value="18K">عيار 18</option>
                  <option value="14K">عيار 14</option>
                </select>
              </div>
            )}

            {/* Condition Type */}
            <div>
              <label className="block font-bold text-[#D4D7DE] mb-1.5">نوع الشرط:</label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCondition('above')}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                    condition === 'above'
                      ? 'bg-[#17171D] border-[#C9A24B]/50 text-white'
                      : 'bg-[#111115] border-white/10 text-[#8A8F99] hover:text-[#D4D7DE]'
                  }`}
                >
                  فوق السعر
                </button>
                <button
                  type="button"
                  onClick={() => setCondition('below')}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer ${
                    condition === 'below'
                      ? 'bg-[#17171D] border-[#C9A24B]/50 text-white'
                      : 'bg-[#111115] border-white/10 text-[#8A8F99] hover:text-[#D4D7DE]'
                  }`}
                >
                  تحت السعر
                </button>
                <button
                  type="button"
                  onClick={() => setCondition('pct_change')}
                  className={`py-2 px-2.5 rounded-xl font-bold border transition cursor-pointer flex items-center justify-center gap-1 ${
                    condition === 'pct_change'
                      ? 'bg-[#17171D] border-[#C9A24B]/50 text-white'
                      : 'bg-[#111115] border-white/10 text-[#8A8F99] hover:text-[#D4D7DE]'
                  }`}
                >
                  <Percent className="w-3 h-3" />
                  <span>نسبة تغير %</span>
                </button>
              </div>
            </div>

            {/* Target Value */}
            {condition === 'pct_change' ? (
              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">تنبيه عند تحرك السعر بنسبة (%):</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="50"
                  value={percentDelta}
                  onChange={(e) => setPercentDelta(parseFloat(e.target.value) || 1)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 font-mono font-bold text-white focus:outline-none focus:border-[#C9A24B]/50"
                  required
                />
              </div>
            ) : (
              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">السعر المستهدف ({activeCurrency}):</label>
                <input
                  type="number"
                  step="any"
                  value={targetPrice}
                  onChange={(e) => setTargetPrice(parseFloat(e.target.value) || 0)}
                  className="w-full py-2.5 px-3 rounded-xl bg-[#111115] border border-white/10 font-mono font-bold text-white focus:outline-none focus:border-[#C9A24B]/50"
                  required
                />
              </div>
            )}

            {/* Cooldown + Push */}
            <div className="grid grid-cols-2 gap-3 items-center">
              <div>
                <label className="block font-bold text-[#D4D7DE] mb-1">فترة التهدئة (Cooldown):</label>
                <select
                  value={cooldownMinutes}
                  onChange={(e) => setCooldownMinutes(Number(e.target.value))}
                  className="w-full py-2 px-3 rounded-xl bg-[#111115] border border-white/10 text-white font-bold focus:outline-none focus:border-[#C9A24B]/50"
                >
                  <option value={15}>15 دقيقة</option>
                  <option value={60}>ساعة واحدة</option>
                  <option value={240}>4 ساعات</option>
                  <option value={1440}>مرة يومياً</option>
                </select>
              </div>

              <label className="flex items-center gap-2 pt-5 cursor-pointer text-[#D4D7DE] font-bold">
                <input
                  type="checkbox"
                  checked={enablePush}
                  onChange={(e) => setEnablePush(e.target.checked)}
                  className="accent-[#C9A24B] w-4 h-4"
                />
                <span>إشعار متصفح Web Push</span>
              </label>
            </div>

            <div>
              <input
                type="text"
                placeholder="ملاحظة شخصية (اختياري)..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full py-2 px-3 rounded-xl bg-[#111115] border border-white/10 text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/50"
              />
            </div>

            <div className="flex items-center gap-2 text-[11px] text-[#B0B5BF] bg-[#050506] border border-white/10 p-2.5 rounded-xl">
              <ShieldCheck className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>لا تُطلق التنبيهات أبداً على الأسعار المخزنة (Cached/Stale) لتجنب التنبيهات الكاذبة.</span>
            </div>

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition shadow-md cursor-pointer"
            >
              تفعيل التنبيه الذكي
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
