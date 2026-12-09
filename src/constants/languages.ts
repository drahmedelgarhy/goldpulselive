import { Language } from '../types';

export interface LanguageOption {
  code: Language;
  name: string;
  nativeName: string;
  flag: string;
  dir: 'rtl' | 'ltr';
  isComplete: boolean;
  coverageStatus: 'complete' | 'planned_untranslated';
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'ar', name: 'Arabic', nativeName: 'العربية', flag: '🇸🇦', dir: 'rtl', isComplete: true, coverageStatus: 'complete' },
  { code: 'en', name: 'English', nativeName: 'English', flag: '🇺🇸', dir: 'ltr', isComplete: true, coverageStatus: 'complete' },
  { code: 'fr', name: 'French', nativeName: 'Français', flag: '🇫🇷', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'de', name: 'German', nativeName: 'Deutsch', flag: '🇩🇪', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'es', name: 'Spanish', nativeName: 'Español', flag: '🇪🇸', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇧🇷', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'it', name: 'Italian', nativeName: 'Italiano', flag: '🇮🇹', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'tr', name: 'Turkish', nativeName: 'Türkçe', flag: '🇹🇷', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'ru', name: 'Russian', nativeName: 'Русский', flag: '🇷🇺', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'zh', name: 'Chinese (Simplified)', nativeName: '简体中文', flag: '🇨🇳', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'ja', name: 'Japanese', nativeName: '日本語', flag: '🇯🇵', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'ko', name: 'Korean', nativeName: '한국어', flag: '🇰🇷', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'hi', name: 'Hindi', nativeName: 'हिन्दी', flag: '🇮🇳', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
  { code: 'id', name: 'Indonesian', nativeName: 'Bahasa Indonesia', flag: '🇮🇩', dir: 'ltr', isComplete: false, coverageStatus: 'planned_untranslated' },
];

export const COMPLETE_SUPPORTED_LANGUAGES: LanguageOption[] = SUPPORTED_LANGUAGES.filter((l) => l.isComplete);
export const PLANNED_LOCALIZATION_LANGUAGES: LanguageOption[] = SUPPORTED_LANGUAGES.filter((l) => !l.isComplete);

export const DEFAULT_LANGUAGE: Language = 'ar';

export function isCompleteLanguageCode(code: string): boolean {
  const norm = String(code || '').trim().toLowerCase();
  return COMPLETE_SUPPORTED_LANGUAGES.some((l) => l.code === norm);
}

export function getLanguageOption(code: Language): LanguageOption {
  return SUPPORTED_LANGUAGES.find((l) => l.code === code) || SUPPORTED_LANGUAGES[0];
}
