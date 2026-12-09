export interface CurrencyItem {
  code: string;       // e.g. USD, EGP, SAR
  nameAr: string;     // e.g. دولار أمريكي
  nameEn: string;     // e.g. US Dollar
  flag: string;       // e.g. 🇺🇸
  symbol: string;     // e.g. $ or ج.م or ر.س
  defaultRate: number;// Rate relative to 1 USD
}

export const ALL_CURRENCIES: CurrencyItem[] = [
  // Arab & Middle East Currencies
  { code: 'USD', nameAr: 'دولار أمريكي', nameEn: 'US Dollar', flag: '🇺🇸', symbol: '$', defaultRate: 1.0 },
  { code: 'EGP', nameAr: 'جنيه مصري', nameEn: 'Egyptian Pound', flag: '🇪🇬', symbol: 'ج.م', defaultRate: 48.95 },
  { code: 'SAR', nameAr: 'ريال سعودي', nameEn: 'Saudi Riyal', flag: '🇸🇦', symbol: 'ر.س', defaultRate: 3.75 },
  { code: 'AED', nameAr: 'درهم إماراتي', nameEn: 'UAE Dirham', flag: '🇦🇪', symbol: 'د.إ', defaultRate: 3.67 },
  { code: 'KWD', nameAr: 'دينار كويتي', nameEn: 'Kuwaiti Dinar', flag: '🇰🇼', symbol: 'د.ك', defaultRate: 0.306 },
  { code: 'QAR', nameAr: 'ريال قطري', nameEn: 'Qatari Riyal', flag: '🇶🇦', symbol: 'ر.ق', defaultRate: 3.64 },
  { code: 'OMR', nameAr: 'ريال عماني', nameEn: 'Omani Rial', flag: '🇴🇲', symbol: 'ر.ع', defaultRate: 0.385 },
  { code: 'BHD', nameAr: 'دينار بحريني', nameEn: 'Bahraini Dinar', flag: '🇧🇭', symbol: 'د.ب', defaultRate: 0.377 },
  { code: 'JOD', nameAr: 'دينار أردني', nameEn: 'Jordanian Dinar', flag: '🇯🇴', symbol: 'د.أ', defaultRate: 0.709 },
  { code: 'EGP_BLACK', nameAr: 'جنيه مصري (موازي)', nameEn: 'EGP Parallel Market', flag: '🇪🇬', symbol: 'ج.م', defaultRate: 50.20 },
  { code: 'DZD', nameAr: 'دينار جزائري', nameEn: 'Algerian Dinar', flag: '🇩🇿', symbol: 'د.ج', defaultRate: 134.50 },
  { code: 'MAD', nameAr: 'درهم مغربي', nameEn: 'Moroccan Dirham', flag: '🇲🇦', symbol: 'د.م.', defaultRate: 9.95 },
  { code: 'TND', nameAr: 'دينار تونسي', nameEn: 'Tunisian Dinar', flag: '🇹🇳', symbol: 'د.ت', defaultRate: 3.10 },
  { code: 'LYD', nameAr: 'دينار ليبي', nameEn: 'Libyan Dinar', flag: '🇱🇾', symbol: 'د.ل', defaultRate: 4.82 },
  { code: 'IQD', nameAr: 'دينار عراقي', nameEn: 'Iraqi Dinar', flag: '🇮🇶', symbol: 'ع.د', defaultRate: 1310.0 },
  { code: 'SYP', nameAr: 'ليرة سورية', nameEn: 'Syrian Pound', flag: '🇸🇾', symbol: 'ل.س', defaultRate: 13000.0 },
  { code: 'LBP', nameAr: 'ليرة لبنانية', nameEn: 'Lebanese Pound', flag: '🇱🇧', symbol: 'ل.ل', defaultRate: 89500.0 },
  { code: 'YER', nameAr: 'ريال يمني', nameEn: 'Yemeni Rial', flag: '🇾🇪', symbol: 'ر.ي', defaultRate: 250.0 },
  { code: 'SDG', nameAr: 'جنيه سوداني', nameEn: 'Sudanese Pound', flag: '🇸🇩', symbol: 'ج.س', defaultRate: 600.0 },

  // Major Global Currencies
  { code: 'EUR', nameAr: 'يورو أوروبي', nameEn: 'Euro', flag: '🇪🇺', symbol: '€', defaultRate: 0.922 },
  { code: 'GBP', nameAr: 'جنيه إسترليني', nameEn: 'British Pound', flag: '🇬🇧', symbol: '£', defaultRate: 0.778 },
  { code: 'CHF', nameAr: 'فرنك سويسري', nameEn: 'Swiss Franc', flag: '🇨🇭', symbol: 'CHF', defaultRate: 0.885 },
  { code: 'JPY', nameAr: 'ين ياباني', nameEn: 'Japanese Yen', flag: '🇯🇵', symbol: '¥', defaultRate: 154.20 },
  { code: 'CAD', nameAr: 'دولار كندي', nameEn: 'Canadian Dollar', flag: '🇨🇦', symbol: 'C$', defaultRate: 1.382 },
  { code: 'AUD', nameAr: 'دولار أسترالي', nameEn: 'Australian Dollar', flag: '🇦🇺', symbol: 'A$', defaultRate: 1.526 },
  { code: 'CNY', nameAr: 'يوان صيني', nameEn: 'Chinese Yuan', flag: '🇨🇳', symbol: '¥', defaultRate: 7.24 },
  { code: 'INR', nameAr: 'روبية هندية', nameEn: 'Indian Rupee', flag: '🇮🇳', symbol: '₹', defaultRate: 84.10 },
  { code: 'RUB', nameAr: 'روبل روسي', nameEn: 'Russian Ruble', flag: '🇷🇺', symbol: '₽', defaultRate: 97.50 },
  { code: 'TRY', nameAr: 'ليرة تركية', nameEn: 'Turkish Lira', flag: '🇹🇷', symbol: '₺', defaultRate: 34.30 },
  { code: 'NZD', nameAr: 'دولار نيوزيلندي', nameEn: 'New Zealand Dollar', flag: '🇳🇿', symbol: 'NZ$', defaultRate: 1.689 },
  { code: 'SGD', nameAr: 'دولار سنغافوري', nameEn: 'Singapore Dollar', flag: '🇸🇬', symbol: 'S$', defaultRate: 1.345 },
  { code: 'HKD', nameAr: 'دولار هونغ كونغ', nameEn: 'Hong Kong Dollar', flag: '🇭🇰', symbol: 'HK$', defaultRate: 7.775 },
  { code: 'SEK', nameAr: 'كرونة السويد', nameEn: 'Swedish Krona', flag: '🇸🇪', symbol: 'kr', defaultRate: 10.85 },
  { code: 'NOK', nameAr: 'كرونة النرويج', nameEn: 'Norwegian Krone', flag: '🇳🇴', symbol: 'kr', defaultRate: 11.02 },
  { code: 'DKK', nameAr: 'كرونة الدنمارك', nameEn: 'Danish Krone', flag: '🇩🇰', symbol: 'kr', defaultRate: 6.88 },
  { code: 'ZAR', nameAr: 'راند جنوب أفريقيا', nameEn: 'South African Rand', flag: '🇿🇦', symbol: 'R', defaultRate: 17.65 },
  { code: 'BRL', nameAr: 'ريال برازيلي', nameEn: 'Brazilian Real', flag: '🇧🇷', symbol: 'R$', defaultRate: 5.75 },
  { code: 'MXN', nameAr: 'بيسو مكسيكي', nameEn: 'Mexican Peso', flag: '🇲🇽', symbol: 'Mex$', defaultRate: 20.15 },
  { code: 'THB', nameAr: 'بات تايلاندي', nameEn: 'Thai Baht', flag: '🇹🇭', symbol: '฿', defaultRate: 33.80 },
  { code: 'MYR', nameAr: 'رينغيت ماليزي', nameEn: 'Malaysian Ringgit', flag: '🇲🇾', symbol: 'RM', defaultRate: 4.38 },
  { code: 'IDR', nameAr: 'روبية إندونيسية', nameEn: 'Indonesian Rupiah', flag: '🇮🇩', symbol: 'Rp', defaultRate: 15650.0 },
  { code: 'PHP', nameAr: 'بيسو الفلبين', nameEn: 'Philippine Peso', flag: '🇵🇭', symbol: '₱', defaultRate: 58.40 },
  { code: 'KRW', nameAr: 'وون كوري جنوبي', nameEn: 'South Korean Won', flag: '🇰🇷', symbol: '₩', defaultRate: 1385.0 },
  { code: 'VND', nameAr: 'دونغ فيتنامي', nameEn: 'Vietnamese Dong', flag: '🇻🇳', symbol: '₫', defaultRate: 25300.0 },
  { code: 'PLN', nameAr: 'زلوتي بولندي', nameEn: 'Polish Zloty', flag: '🇵🇱', symbol: 'zł', defaultRate: 4.02 },
  { code: 'HUF', nameAr: 'فورينت مجري', nameEn: 'Hungarian Forint', flag: '🇭🇺', symbol: 'Ft', defaultRate: 378.0 },
  { code: 'CZK', nameAr: 'كرونة تشيكية', nameEn: 'Czech Koruna', flag: '🇨🇿', symbol: 'Kč', defaultRate: 23.45 },
  { code: 'ILS', nameAr: 'شيكل', nameEn: 'Israeli Shekel', flag: '🇵🇸', symbol: '₪', defaultRate: 3.72 },
  { code: 'CLP', nameAr: 'بيسو تشيلي', nameEn: 'Chilean Peso', flag: '🇨🇱', symbol: 'CLP$', defaultRate: 955.0 },
  { code: 'COP', nameAr: 'بيسو كولومبي', nameEn: 'Colombian Peso', flag: '🇨🇴', symbol: 'COL$', defaultRate: 4380.0 },
  { code: 'ARS', nameAr: 'بيسو أرجنتيني', nameEn: 'Argentine Peso', flag: '🇦🇷', symbol: 'ARS$', defaultRate: 995.0 },
  { code: 'PEN', nameAr: 'سول بيروفي', nameEn: 'Peruvian Sol', flag: '🇵🇪', symbol: 'S/', defaultRate: 3.76 },
  { code: 'PKR', nameAr: 'روبية باكستانية', nameEn: 'Pakistani Rupee', flag: '🇵🇰', symbol: 'Rs', defaultRate: 277.50 },
  { code: 'BDT', nameAr: 'تاكا بنغلاديشية', nameEn: 'Bangladeshi Taka', flag: '🇧🇩', symbol: '৳', defaultRate: 119.50 },
  { code: 'NGN', nameAr: 'نايرا نيجيرية', nameEn: 'Nigerian Naira', flag: '🇳🇬', symbol: '₦', defaultRate: 1680.0 },
  { code: 'EGP_GOLD_24', nameAr: 'جرام ذهب 24 (مصر)', nameEn: 'EGP Gold 24K', flag: '🏆', symbol: 'ج.م', defaultRate: 4365.0 },
  { code: 'EGP_GOLD_21', nameAr: 'جرام ذهب 21 (مصر)', nameEn: 'EGP Gold 21K', flag: '🥇', symbol: 'ج.م', defaultRate: 3820.0 },
  { code: 'EGP_SILVER', nameAr: 'جرام فضة 999 (مصر)', nameEn: 'EGP Silver 999', flag: '🥈', symbol: 'ج.م', defaultRate: 51.50 },
  { code: 'XAU', nameAr: 'أونصة ذهب عالمية ($)', nameEn: 'Gold Ounce (XAU)', flag: '🪙', symbol: '$', defaultRate: 2748.50 },
  { code: 'XAG', nameAr: 'أونصة فضة عالمية ($)', nameEn: 'Silver Ounce (XAG)', flag: '🥈', symbol: '$', defaultRate: 31.90 },
];
