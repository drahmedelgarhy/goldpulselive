// Slug Utility for Arabic & English auto slug generation

export function generateSlug(title: string, lang: 'ar' | 'en' = 'ar'): string {
  if (!title) return `news-${Date.now()}`;

  const cleanTitle = title.trim().toLowerCase();

  if (lang === 'en' || !/[\u0600-\u06FF]/.test(cleanTitle)) {
    // English or Latin title
    const slugified = cleanTitle
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-');
    return slugified || `article-${Date.now()}`;
  }

  // Arabic Title -> Transliterate key terms or create clean Arabic-English SEO slug
  const arabicMap: Record<string, string> = {
    ذهب: 'gold',
    أسعار: 'prices',
    سعر: 'price',
    الفيدرالي: 'fed',
    أمريكا: 'us',
    دولار: 'usd',
    توقعات: 'forecast',
    مصر: 'egypt',
    جنيه: 'egp',
    تضخم: 'inflation',
    فائدة: 'interest-rate',
    أسواق: 'markets',
    صاغة: 'bullion',
    عاجل: 'breaking',
    تحليل: 'analysis',
    اقتصاد: 'economy',
    بنوك: 'banks',
    مركزي: 'central-bank',
    فضة: 'silver',
    كريبتو: 'crypto',
    بيتكوين: 'bitcoin'
  };

  const words = cleanTitle.split(/\s+/);
  const translatedWords = words
    .map(w => {
      const cleanWord = w.replace(/[^\u0600-\u06FF]/g, '');
      return arabicMap[cleanWord] || null;
    })
    .filter(Boolean);

  if (translatedWords.length > 0) {
    const baseSlug = translatedWords.join('-');
    return `${baseSlug}-${Date.now().toString(36)}`;
  }

  // Fallback slug for Arabic text
  const cleanAr = cleanTitle
    .replace(/[^\w\s\u0600-\u06FF-]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 50);

  return `${cleanAr}-${Date.now().toString(36)}`;
}
