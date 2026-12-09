import React, { useState } from 'react';
import { HelpCircle, ChevronDown, CheckCircle2 } from 'lucide-react';
import {
  CountryData,
  CountryFaqItem,
  buildCountryFaqs,
} from '../../data/countriesData';
import { useAppConfig } from '../../providers/AppConfigProvider';

export { buildCountryFaqs };
export type { CountryFaqItem };

interface CountryFAQSectionProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  gramPriceLocal: number;
  secondaryGramPriceLocal?: number;
}

export const CountryFAQSection: React.FC<CountryFAQSectionProps> = ({
  country,
  metalType,
  gramPriceLocal,
  secondaryGramPriceLocal,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const isGold = metalType === 'gold';
  const metalLabelAr = isGold ? 'الذهب' : 'الفضة';
  const metalLabelEn = isGold ? 'Gold' : 'Silver';

  const faqs = buildCountryFaqs({
    country,
    metalType,
    gramPriceLocal,
    secondaryGramPriceLocal,
    isAr,
  });

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="bg-[#0B0B0F] rounded-2xl border border-white/10 p-5 space-y-4 shadow-sm transition-colors"
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <h3 className="text-base font-extrabold text-white flex items-center gap-2">
          <HelpCircle className="w-5 h-5 text-[#D4D7DE]" />
          <span>
            {isAr
              ? `الأسئلة الشائعة حول أسعار ${metalLabelAr} في ${country.nameAr}`
              : `Frequently Asked Questions About ${metalLabelEn} Prices in ${country.nameEn}`}
          </span>
        </h3>
        <span className="text-xs text-[#8A8F99] font-medium">
          {isAr ? 'إجابات موثقة' : 'Verified Methodology'}
        </span>
      </div>

      <div className="space-y-2">
        {faqs.map((faq, idx) => {
          const isOpen = openIndex === idx;

          return (
            <div key={idx} className="rounded-xl border border-white/10 overflow-hidden transition">
              <button
                type="button"
                onClick={() => toggleFAQ(idx)}
                className={`w-full flex items-center justify-between p-4 bg-[#111115] ${
                  isAr ? 'text-right' : 'text-left'
                } text-xs sm:text-sm font-extrabold text-white hover:bg-[#17171D] transition gap-3 cursor-pointer`}
              >
                <span className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#D4D7DE] shrink-0" />
                  <span>{faq.q}</span>
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-[#8A8F99] shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-white' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div className="p-4 bg-[#0B0B0F] text-xs text-[#B0B5BF] leading-relaxed border-t border-white/10 font-medium">
                  {faq.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
