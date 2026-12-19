import type { IosCountry } from './types';

export const IOS_COUNTRIES: readonly IosCountry[] = [
  { slug: 'egypt', iso2: 'eg', nameAr: 'مصر', nameEn: 'Egypt', flag: '🇪🇬', currencyCode: 'EGP', symbolAr: 'ج.م', symbolEn: 'EGP', defaultKarat: '21', decimals: 0, defaultFx: 54.15 },
  { slug: 'saudi-arabia', iso2: 'sa', nameAr: 'السعودية', nameEn: 'Saudi Arabia', flag: '🇸🇦', currencyCode: 'SAR', symbolAr: 'ر.س', symbolEn: 'SAR', defaultKarat: '21', decimals: 2, defaultFx: 3.75 },
  { slug: 'uae', iso2: 'ae', nameAr: 'الإمارات', nameEn: 'UAE', flag: '🇦🇪', currencyCode: 'AED', symbolAr: 'د.إ', symbolEn: 'AED', defaultKarat: '24', decimals: 2, defaultFx: 3.6725 },
  { slug: 'kuwait', iso2: 'kw', nameAr: 'الكويت', nameEn: 'Kuwait', flag: '🇰🇼', currencyCode: 'KWD', symbolAr: 'د.ك', symbolEn: 'KWD', defaultKarat: '21', decimals: 3, defaultFx: 0.307 },
  { slug: 'qatar', iso2: 'qa', nameAr: 'قطر', nameEn: 'Qatar', flag: '🇶🇦', currencyCode: 'QAR', symbolAr: 'ر.ق', symbolEn: 'QAR', defaultKarat: '22', decimals: 2, defaultFx: 3.64 },
  { slug: 'bahrain', iso2: 'bh', nameAr: 'البحرين', nameEn: 'Bahrain', flag: '🇧🇭', currencyCode: 'BHD', symbolAr: 'د.ب', symbolEn: 'BHD', defaultKarat: '21', decimals: 3, defaultFx: 0.376 },
  { slug: 'oman', iso2: 'om', nameAr: 'عُمان', nameEn: 'Oman', flag: '🇴🇲', currencyCode: 'OMR', symbolAr: 'ر.ع', symbolEn: 'OMR', defaultKarat: '22', decimals: 3, defaultFx: 0.385 },
  { slug: 'jordan', iso2: 'jo', nameAr: 'الأردن', nameEn: 'Jordan', flag: '🇯🇴', currencyCode: 'JOD', symbolAr: 'د.أ', symbolEn: 'JOD', defaultKarat: '21', decimals: 2, defaultFx: 0.709 },
  { slug: 'iraq', iso2: 'iq', nameAr: 'العراق', nameEn: 'Iraq', flag: '🇮🇶', currencyCode: 'IQD', symbolAr: 'د.ع', symbolEn: 'IQD', defaultKarat: '21', decimals: 0, defaultFx: 1310 },
  { slug: 'morocco', iso2: 'ma', nameAr: 'المغرب', nameEn: 'Morocco', flag: '🇲🇦', currencyCode: 'MAD', symbolAr: 'د.م', symbolEn: 'MAD', defaultKarat: '18', decimals: 2, defaultFx: 10.0 },
  { slug: 'algeria', iso2: 'dz', nameAr: 'الجزائر', nameEn: 'Algeria', flag: '🇩🇿', currencyCode: 'DZD', symbolAr: 'د.ج', symbolEn: 'DZD', defaultKarat: '21', decimals: 0, defaultFx: 134 },
  { slug: 'tunisia', iso2: 'tn', nameAr: 'تونس', nameEn: 'Tunisia', flag: '🇹🇳', currencyCode: 'TND', symbolAr: 'د.ت', symbolEn: 'TND', defaultKarat: '18', decimals: 2, defaultFx: 3.1 },
  { slug: 'libya', iso2: 'ly', nameAr: 'ليبيا', nameEn: 'Libya', flag: '🇱🇾', currencyCode: 'LYD', symbolAr: 'د.ل', symbolEn: 'LYD', defaultKarat: '21', decimals: 2, defaultFx: 4.85 },
  { slug: 'turkey', iso2: 'tr', nameAr: 'تركيا', nameEn: 'Turkey', flag: '🇹🇷', currencyCode: 'TRY', symbolAr: '₺', symbolEn: 'TRY', defaultKarat: '22', decimals: 2, defaultFx: 35.0 },
  { slug: 'united-states', iso2: 'us', nameAr: 'أمريكا', nameEn: 'United States', flag: '🇺🇸', currencyCode: 'USD', symbolAr: '$', symbolEn: '$', defaultKarat: '24', decimals: 2, defaultFx: 1 },
  { slug: 'united-kingdom', iso2: 'gb', nameAr: 'بريطانيا', nameEn: 'United Kingdom', flag: '🇬🇧', currencyCode: 'GBP', symbolAr: '£', symbolEn: '£', defaultKarat: '22', decimals: 2, defaultFx: 0.79 },
];

export function getIosCountry(slug: string): IosCountry {
  return IOS_COUNTRIES.find((c) => c.slug === slug) || IOS_COUNTRIES[0];
}
