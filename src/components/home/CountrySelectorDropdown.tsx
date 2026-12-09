import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Search, Check, X, Globe } from 'lucide-react';
import {
  CountryInfo,
  PRIORITY_COUNTRY_SLUGS,
  getCountryBySlug,
  getOrderedCountries,
  normalizeCountrySearchText,
} from '../../data/countriesData';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { CountryFlag } from '../common/CountryFlag';

export interface CountrySelectorDropdownProps {
  selectedSlug: string;
  onSelectCountry: (slug: string) => void;
  compact?: boolean;
  align?: 'start' | 'end';
  className?: string;
}

export const CountrySelectorDropdown: React.FC<CountrySelectorDropdownProps> = ({
  selectedSlug,
  onSelectCountry,
  compact = false,
  align = 'end',
  className = '',
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';

  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const orderedCountries = useMemo(() => getOrderedCountries(), []);
  const selectedCountry: CountryInfo = useMemo(
    () => getCountryBySlug(selectedSlug) || orderedCountries[0],
    [selectedSlug, orderedCountries]
  );

  // Close on click outside or Escape
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Focus search input cleanly on desktop when opened
  useEffect(() => {
    if (isOpen && typeof window !== 'undefined' && window.innerWidth >= 768) {
      const timer = window.setTimeout(() => {
        searchInputRef.current?.focus();
      }, 30);
      return () => window.clearTimeout(timer);
    }
    if (!isOpen) {
      setSearchQuery('');
    }
  }, [isOpen]);

  const filteredCountries = useMemo(() => {
    const q = normalizeCountrySearchText(searchQuery);
    if (!q) return orderedCountries;

    return orderedCountries.filter((c) => {
      const haystacks = [
        c.nameAr,
        c.nameEn,
        c.currencyCode,
        c.currencyNameAr,
        c.currencyNameEn,
        c.slug,
      ];
      return haystacks.some((h) => normalizeCountrySearchText(h).includes(q));
    });
  }, [orderedCountries, searchQuery]);

  const prioritySet = useMemo(() => new Set<string>(PRIORITY_COUNTRY_SLUGS), []);

  const groupedSections = useMemo(() => {
    if (searchQuery.trim()) {
      return [
        {
          id: 'results',
          label: isAr
            ? `نتائج البحث (${filteredCountries.length})`
            : `Search Results (${filteredCountries.length})`,
          items: filteredCountries,
        },
      ];
    }

    const topArab = filteredCountries.filter((c) => prioritySet.has(c.slug));
    const otherArab = filteredCountries.filter(
      (c) => c.region === 'arab' && !prioritySet.has(c.slug)
    );
    const globalMarkets = filteredCountries.filter((c) => c.region !== 'arab');

    return [
      {
        id: 'priority-arab',
        label: t('arabCountries', {
          defaultValue: isAr ? 'الدول العربية' : 'Arab Countries',
        }),
        items: topArab,
      },
      {
        id: 'other-arab',
        label: isAr ? 'باقي الدول العربية' : 'Other Arab Countries',
        items: otherArab,
      },
      {
        id: 'global',
        label: t('globalCountries', {
          defaultValue: isAr ? 'دول العالم' : 'Global Countries',
        }),
        items: globalMarkets,
      },
    ].filter((sec) => sec.items.length > 0);
  }, [filteredCountries, isAr, prioritySet, searchQuery, t]);

  const handleSelect = (slug: string) => {
    onSelectCountry(slug);
    setIsOpen(false);
    setSearchQuery('');
  };

  // Alignment safe for both RTL and LTR and narrow 320px viewports
  const popoverPositionClass = useMemo(() => {
    if (align === 'start') {
      return isAr ? 'right-0' : 'left-0';
    }
    return isAr ? 'left-0' : 'right-0';
  }, [align, isAr]);

  return (
    <div
      ref={containerRef}
      dir={isAr ? 'rtl' : 'ltr'}
      className={`relative inline-block max-w-full ${className}`}
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={t('selectCountry', {
          defaultValue: isAr ? 'اختر الدولة' : 'Select country',
        })}
        className={`inline-flex items-center justify-between gap-1 rounded-xl bg-[#111217] hover:bg-[#171820] border border-white/12 hover:border-[#C9A24B]/55 text-[#F5F6F8] transition-all cursor-pointer max-w-full ${
          compact ? 'h-8 px-2 text-[11px]' : 'px-2.5 py-1.5 text-xs'
        }`}
      >
        <span className="inline-flex items-center gap-1 min-w-0 truncate">
          {compact ? (
            <Globe className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" aria-hidden="true" />
          ) : (
            <CountryFlag
              flag={selectedCountry.flag}
              alt={isAr ? selectedCountry.nameAr : selectedCountry.nameEn}
              className="w-4 h-3"
            />
          )}
          <span className="font-extrabold text-[#F5F6F8] truncate max-w-[68px] min-[390px]:max-w-[92px] sm:max-w-[110px]">
            {isAr ? selectedCountry.nameAr : selectedCountry.nameEn}
          </span>
          <span className={`${compact ? 'hidden min-[390px]:inline-block' : 'inline-block'} px-1.5 py-0.5 rounded-md text-[9px] font-black font-mono bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 shrink-0`}>
            {selectedCountry.currencyCode}
          </span>
        </span>
        <ChevronDown
          className={`w-3 h-3 text-slate-400 shrink-0 transition-transform duration-200 ${
            isOpen ? 'rotate-180 text-[#C9A24B]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          data-gp-overlay="true"
          className={`absolute ${popoverPositionClass} top-full mt-1.5 z-50 w-[min(276px,calc(100vw-2rem))] rounded-2xl bg-[#0B0B0E] border border-white/15 shadow-[0_18px_42px_rgba(0,0,0,0.45)] overflow-hidden`}
        >
          {/* Search Input Header */}
          <div className="p-2 border-b border-white/10 bg-[#111115]">
            <div className="relative flex items-center">
              <Search
                className={`w-3.5 h-3.5 text-slate-400 absolute pointer-events-none ${
                  isAr ? 'right-2.5' : 'left-2.5'
                }`}
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('searchCountry', {
                  defaultValue: isAr ? 'ابحث عن دولة...' : 'Search for a country...',
                })}
                className={`w-full rounded-xl bg-[#0A0A0D] border border-white/15 focus:border-[#C9A24B]/60 focus:outline-none py-1.5 text-xs text-white placeholder:text-slate-500 ${
                  isAr ? 'pr-8 pl-7' : 'pl-8 pr-7'
                }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                  className={`absolute text-slate-400 hover:text-white p-0.5 cursor-pointer ${
                    isAr ? 'left-2' : 'right-2'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Ordered Country List */}
          <div className="max-h-64 overflow-y-auto overscroll-contain p-1.5 space-y-1.5">
            {groupedSections.length === 0 ? (
              <div className="py-6 px-3 text-center text-xs text-slate-400 font-semibold">
                {isAr ? 'لا توجد دولة مطابقة للبحث' : 'No matching country found'}
              </div>
            ) : (
              groupedSections.map((section) => (
                <div key={section.id} className="space-y-0.5">
                  <div className="px-2 py-1 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    {section.label}
                  </div>
                  {section.items.map((country) => {
                    const isSelected = country.slug === selectedCountry.slug;
                    return (
                      <button
                        key={country.slug}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        onClick={() => handleSelect(country.slug)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition cursor-pointer ${
                          isSelected
                            ? 'bg-[#17171D] border border-[#C9A24B]/55 text-white font-black'
                            : 'hover:bg-white/5 text-slate-200 font-bold border border-transparent'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0 truncate">
                          <CountryFlag
                            flag={country.flag}
                            alt={isAr ? country.nameAr : country.nameEn}
                            className="w-4 h-3"
                          />
                          <span className="truncate">
                            {isAr ? country.nameAr : country.nameEn}
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 shrink-0">
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#111115] text-[#C8CBD2] border border-white/15">
                            {country.currencyCode}
                          </span>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default CountrySelectorDropdown;
