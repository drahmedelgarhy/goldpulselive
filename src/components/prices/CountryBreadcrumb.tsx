import React from 'react';
import { Home, ChevronLeft, ChevronRight } from 'lucide-react';
import { CountryData } from '../../data/countriesData';
import { useAppConfig } from '../../providers/AppConfigProvider';

interface CountryBreadcrumbProps {
  country: CountryData;
  metalType: 'gold' | 'silver';
  onBackToHub: () => void;
}

export const CountryBreadcrumb: React.FC<CountryBreadcrumbProps> = ({
  country,
  metalType,
  onBackToHub,
}) => {
  const { language } = useAppConfig();
  const isAr = language === 'ar';
  const SepChevron = isAr ? ChevronLeft : ChevronRight;
  const metalLabel =
    metalType === 'gold'
      ? isAr
        ? 'الذهب'
        : 'Gold'
      : isAr
        ? 'الفضة'
        : 'Silver';

  return (
    <nav
      aria-label="Breadcrumb"
      dir={isAr ? 'rtl' : 'ltr'}
      className="flex items-center gap-1.5 text-xs text-[#8A8F99] font-medium py-1 overflow-x-auto whitespace-nowrap scrollbar-none"
    >
      <button
        type="button"
        onClick={onBackToHub}
        className="flex items-center gap-1 hover:text-white transition text-[#B0B5BF] cursor-pointer"
      >
        <Home className="w-3.5 h-3.5" />
        <span>{isAr ? 'الرئيسية' : 'Home'}</span>
      </button>

      <SepChevron className="w-3.5 h-3.5 text-[#8A8F99] shrink-0" />

      <button
        type="button"
        onClick={onBackToHub}
        className="hover:text-white transition text-[#B0B5BF] cursor-pointer"
      >
        {isAr ? 'أسعار الذهب والفضة' : 'Gold & Silver Prices'}
      </button>

      <SepChevron className="w-3.5 h-3.5 text-[#8A8F99] shrink-0" />

      <span className="text-[#D4D7DE] font-semibold">
        {country.flag} {isAr ? country.nameAr : country.nameEn}
      </span>

      <SepChevron className="w-3.5 h-3.5 text-[#8A8F99] shrink-0" />

      <span className="text-white font-black">
        {isAr ? `أسعار ${metalLabel}` : `${metalLabel} Prices`}
      </span>
    </nav>
  );
};
