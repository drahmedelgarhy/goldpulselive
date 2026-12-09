import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import {
  NewsIllustration,
  AnalysisIllustration,
  CalculatorIllustration,
  AcademyIllustration,
  ReportsIllustration,
} from './FeatureIllustrations3D';

interface FeatureCardsGridProps {
  onNavigateTab: (tabId: string) => void;
}

export const FeatureCardsGrid: React.FC<FeatureCardsGridProps> = ({ onNavigateTab }) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  // Exact Reference 01 Left-to-Right Visual Order:
  // 1. Daily Reports (Far Left) | 2. GoldPulse Live Academy | 3. Calculators | 4. Market Analysis | 5. Market News (Far Right)
  const cards = [
    {
      id: 'reports',
      titleAr: 'التقارير اليومية',
      titleEn: 'Daily Reports',
      descAr: 'ملخص شامل للأسواق',
      descEn: 'Comprehensive market digests',
      tab: 'news',
      Illustration: ReportsIllustration,
    },
    {
      id: 'academy',
      titleAr: 'أكاديمية GoldPulse Live',
      titleEn: 'GoldPulse Live Academy',
      descAr: 'تعلم تداول الذهب والأسواق',
      descEn: 'Learn gold & market trading',
      tab: 'academy',
      Illustration: AcademyIllustration,
    },
    {
      id: 'tools',
      titleAr: 'أدوات الحساب',
      titleEn: 'Calculators',
      descAr: 'حاسبة الذهب، العيارات، الربح',
      descEn: 'Gold, karat & profit suites',
      tab: 'tools',
      Illustration: CalculatorIllustration,
    },
    {
      id: 'analysis',
      titleAr: 'تحليل الأسواق',
      titleEn: 'Market Analysis',
      descAr: 'رؤية احترافية لحركة الأسعار',
      descEn: 'Institutional market intelligence',
      tab: 'technical',
      Illustration: AnalysisIllustration,
    },
    {
      id: 'news',
      titleAr: 'أخبار الأسواق',
      titleEn: 'Market News',
      descAr: 'آخر الأخبار والتطورات',
      descEn: 'Breaking market updates',
      tab: 'news',
      Illustration: NewsIllustration,
    },
  ];

  return (
    <section aria-label={isAr ? 'أقسام المنصة الرئيسية' : 'Platform Features'}>
      <div dir="ltr" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
        {cards.map(({ id, titleAr, titleEn, descAr, descEn, tab, Illustration }) => (
          <button
            key={id}
            type="button"
            onClick={() => onNavigateTab(tab)}
            className="goldprice-panel p-3.5 flex items-center justify-between gap-2.5 hover:border-[#C9A24B]/60 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer group text-left min-w-0"
          >
            {/* Far-Left: Circular Golden Arrow Badge */}
            <span className="w-6 h-6 rounded-full goldprice-btn-gold flex items-center justify-center shrink-0 self-end group-hover:scale-110 transition-transform">
              <ArrowRight className="w-3.5 h-3.5 text-[#050506]" />
            </span>

            {/* Center: Arabic / English Title + Subtitle */}
            <div dir={isAr ? 'rtl' : 'ltr'} className={`flex-1 min-w-0 ${isAr ? 'text-right' : 'text-left'}`}>
              <h3 className="text-[13.5px] font-black text-[#F5F6F8] group-hover:text-[#DFBE6F] transition-colors leading-snug">
                {isAr ? titleAr : titleEn}
              </h3>
              <p className="text-[11px] font-semibold text-[#8A8F99] mt-1 leading-tight">
                {isAr ? descAr : descEn}
              </p>
            </div>

            {/* Far-Right: Custom 3D Illustration */}
            <div className="w-14 h-14 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Illustration />
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
