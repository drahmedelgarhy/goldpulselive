import React, { useState, useRef, useEffect } from 'react';
import { Globe, Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../providers/AppConfigProvider';
import { COMPLETE_SUPPORTED_LANGUAGES } from '../constants/languages';
import { switchLocaleUrl, buildLocalizedPath } from '../utils/localeUrl';
import { Language } from '../types';

interface LanguageSelectorProps {
  currentLanguage?: Language;
  onLanguageChange?: (lang: Language) => void;
  variant?: 'pill' | 'dropdown' | 'compact';
  compact?: boolean;
  className?: string;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  currentLanguage,
  onLanguageChange,
  variant = 'compact',
  className = '',
}) => {
  const { language: contextLang, setUserLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const activeLang = currentLanguage || contextLang;
  const visibleLanguages = COMPLETE_SUPPORTED_LANGUAGES;
  const activeIsComplete = visibleLanguages.some((l) => l.code === activeLang);

  const handleSelect = (code: Language) => {
    if (onLanguageChange) {
      onLanguageChange(code);
    } else {
      setUserLanguage(code);
    }
    setIsOpen(false);
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div className={`relative inline-block text-start ${className}`} ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        type="button"
        aria-label={activeLang === 'ar' ? 'تغيير اللغة' : 'Change Language'}
        data-testid="language-selector-btn"
        className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] text-xs font-bold transition cursor-pointer"
      >
        <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
        <span className="text-[11px] font-bold">
          {activeLang === 'ar' ? 'العربية' : 'EN'}
        </span>
        {!activeIsComplete && (
          <span className="text-[9px] px-1 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold">
            UI
          </span>
        )}
        <ChevronDown className={`w-3 h-3 text-[#8A8F99] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div
          onClick={(e) => e.stopPropagation()}
          data-testid="language-selector-menu"
          className="absolute end-0 mt-2 w-48 rounded-2xl bg-[#111115] border border-white/10 shadow-2xl p-1.5 z-50 animate-fadeIn max-h-64 overflow-y-auto"
        >
          {visibleLanguages.map((opt) => {
            const targetHref =
              typeof window !== 'undefined'
                ? switchLocaleUrl(`${window.location.pathname}${window.location.search}`, opt.code)
                : buildLocalizedPath('/', opt.code);
            return (
              <a
                key={opt.code}
                href={targetHref}
                hrefLang={opt.code}
                onClick={(e) => {
                  e.preventDefault();
                  handleSelect(opt.code);
                }}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  opt.code === activeLang
                    ? 'bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8]'
                    : 'text-[#D4D7DE] hover:bg-[#17171D]'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span className="text-sm">{opt.flag}</span>
                  <span>{opt.nativeName}</span>
                </div>
                {opt.code === activeLang && <Check className="w-3.5 h-3.5 text-[#F5F6F8]" />}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
};
