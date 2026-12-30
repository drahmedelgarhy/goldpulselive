import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { IOS_COUNTRIES } from '../countries';
import type { IosLang, KaratKey } from '../types';

interface OnboardingScreenProps {
  lang: IosLang;
  initialCountry: string;
  initialKarat: KaratKey;
  onComplete: (country: string, karat: KaratKey, lang: IosLang) => void;
}

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({
  lang: initialLang,
  initialCountry,
  initialKarat,
  onComplete,
}) => {
  const [lang, setLang] = useState<IosLang>(initialLang);
  const [country, setCountry] = useState(initialCountry);
  const [karat, setKarat] = useState<KaratKey>(initialKarat);
  const isAr = lang === 'ar';

  const handleSelectCountry = (slug: string, defaultKarat: KaratKey) => {
    setCountry(slug);
    setKarat(defaultKarat);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-[100dvh] px-5 bg-[#050608] text-[#F8FAFC] flex flex-col justify-between"
      style={{
        paddingTop: 'max(20px, calc(var(--safe-area-inset-top, env(safe-area-inset-top, 0px)) + 12px))',
        paddingBottom: 'max(24px, calc(var(--safe-area-inset-bottom, env(safe-area-inset-bottom, 0px)) + 14px))',
        backgroundImage: 'radial-gradient(ellipse at 50% 0%, rgba(212,175,55,0.16) 0%, rgba(5,6,8,0) 45%)',
      }}
    >
      <div className="max-w-lg mx-auto w-full space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <img
              src="/brand/goldpulselive-emblem.png"
              alt="GoldPulse Live"
              className="w-11 h-11 rounded-2xl border border-[#E5B94C]/55 shadow-[0_4px_16px_rgba(212,175,55,0.25)] object-cover"
            />
            <div>
              <div className="text-base font-black">{isAr ? 'نبض الذهب مباشر' : 'GoldPulse Live'}</div>
              <div className="text-[11px] font-bold text-[#D4AF37]">{isAr ? 'أسعار لحظية بالثانية' : 'Live Spot Gold Prices'}</div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setLang(isAr ? 'en' : 'ar')}
            className="px-3 py-1.5 rounded-full text-xs font-bold bg-white/10 border border-white/15"
          >
            {isAr ? 'EN' : 'عربي'}
          </button>
        </div>

        <div className="space-y-1.5">
          <h1 className="text-2xl font-black leading-tight">
            {isAr ? 'اختر دولتك وعيارك المفضل' : 'Pick your country & karat'}
          </h1>
          <p className="text-xs text-[#9CA3AF] leading-relaxed">
            {isAr
              ? 'سنعرض أسعار الذهب بها تلقائياً، ونزامن اختيارك مع ويدجت الشاشة الرئيسية وشاشة القفل.'
              : 'Your choice powers the main price board and syncs directly with your Home & Lock Screen widgets.'}
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[42dvh] overflow-y-auto pe-1">
          {IOS_COUNTRIES.map((c) => {
            const active = country === c.slug;
            return (
              <button
                key={c.slug}
                type="button"
                onClick={() => handleSelectCountry(c.slug, c.defaultKarat)}
                className={`p-3 rounded-2xl border text-start transition-all flex items-center justify-between gap-2 ${
                  active
                    ? 'bg-gradient-to-br from-[#D4AF37]/25 to-[#8C6B14]/15 border-[#D4AF37] text-white'
                    : 'bg-white/[0.04] border-white/10 text-[#CBD5E1]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xl shrink-0">{c.flag}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">{isAr ? c.nameAr : c.nameEn}</div>
                    <div className="text-[10px] text-[#94A3B8]">{c.currencyCode}</div>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-[#F3D26B] shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-[#CBD5E1]">
            {isAr ? 'العيار المفضل للويدجت والتنبيهات:' : 'Preferred karat for widget & alerts:'}
          </div>
          <div className="grid grid-cols-5 gap-2">
            {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => {
              const active = karat === k;
              return (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKarat(k)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all ${
                    active
                      ? 'bg-[#D4AF37] border-[#F3D26B] text-[#0B0E11]'
                      : 'bg-white/[0.05] border-white/10 text-[#CBD5E1]'
                  }`}
                >
                  {isAr ? `${k}` : `${k}K`}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-lg mx-auto w-full pt-5">
        <button
          type="button"
          onClick={() => onComplete(country, karat, lang)}
          className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#110D03] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#D4AF37]/20"
        >
          <span>{isAr ? 'ابدأ متابعة الأسعار الآن' : 'Start Tracking Live Prices'}</span>
          {isAr ? <ArrowLeft className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
};
