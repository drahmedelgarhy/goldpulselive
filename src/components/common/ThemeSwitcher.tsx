import React, { useState, useEffect, useRef } from 'react';
import { Sun, Moon, Clock3, Check, ChevronDown } from 'lucide-react';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { ThemePreference } from '../../types';
import { getCairoFormattedTime } from '../../utils/themeEngine';

interface ThemeSwitcherProps {
  variant?: 'compact' | 'card';
  align?: 'left' | 'right';
  className?: string;
  compactMobile?: boolean;
  iconOnly?: boolean;
}

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'compact',
  align = 'left',
  className = '',
  compactMobile = false,
  iconOnly = false,
}) => {
  const { language } = useAppConfig();
  const { themePreference, resolvedTheme, setThemePreference } = useTheme();
  const isAr = language === 'ar';
  const [open, setOpen] = useState(false);
  const [cairoClock, setCairoClock] = useState(() => getCairoFormattedTime(new Date(), language));
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open && variant !== 'card' && themePreference !== 'auto') return;
    setCairoClock(getCairoFormattedTime(new Date(), language));
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      setCairoClock(getCairoFormattedTime(new Date(), language));
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [language, open, variant, themePreference]);

  useEffect(() => {
    const onCloseTheme = () => setOpen(false);
    window.addEventListener('goldpulse:close-theme-menu', onCloseTheme);
    return () => window.removeEventListener('goldpulse:close-theme-menu', onCloseTheme);
  }, []);

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new Event('goldpulse:close-header-menus'));
    const onOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, [open]);

  const options: {
    id: ThemePreference;
    labelAr: string;
    labelEn: string;
    shortAr: string;
    shortEn: string;
    descAr: string;
    descEn: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'dark',
      labelAr: 'الوضع الليلي (الافتراضي)',
      labelEn: 'Dark Mode (Default)',
      shortAr: 'ليلي',
      shortEn: 'Dark',
      descAr: 'داكن احترافي مريح للإضاءة المنخفضة',
      descEn: 'Obsidian dark institutional view',
      icon: <Moon className="w-3.5 h-3.5 text-[#64748B] dark:text-[#CBD5E1]" />,
    },
    {
      id: 'light',
      labelAr: 'الوضع النهاري',
      labelEn: 'Light Mode',
      shortAr: 'نهاري',
      shortEn: 'Light',
      descAr: 'أبيض وكريمي هادئ مريح للقراءة',
      descEn: 'Crisp warm ivory surface',
      icon: <Sun className="w-3.5 h-3.5 text-[#475569] dark:text-[#CBD5E1]" />,
    },
    {
      id: 'auto',
      labelAr: 'تلقائي (توقيت مصر)',
      labelEn: 'Auto (Cairo Time)',
      shortAr: 'تلقائي',
      shortEn: 'Auto',
      descAr: 'نهاري 07:00–17:59 · ليلي 18:00–06:59 بتوقيت القاهرة',
      descEn: 'Light 07:00–17:59 · Dark 18:00–06:59 Africa/Cairo',
      icon: <Clock3 className="w-3.5 h-3.5 text-[#64748B] dark:text-[#CBD5E1]" />,
    },
  ];

  const activeOpt = options.find((o) => o.id === themePreference) || options[0];
  const resolvedLabel =
    resolvedTheme === 'light'
      ? isAr
        ? 'النهاري'
        : 'Light'
      : isAr
      ? 'الليلي'
      : 'Dark';

  if (variant === 'card') {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        className={`rounded-2xl bg-[#0A0A0D] border border-white/10 p-4 sm:p-5 space-y-3.5 ${className}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {resolvedTheme === 'light' ? (
              <Sun className="w-4 h-4 text-[#475569]" />
            ) : (
              <Moon className="w-4 h-4 text-[#CBD5E1]" />
            )}
            <div>
              <h4 className="text-xs sm:text-sm font-black text-[#F5F6F8]">
                {isAr ? 'مظهر الموقع والثيم (Theme)' : 'Appearance & Theme Mode'}
              </h4>
              <p className="text-[11px] text-[#8A8F99]">
                {themePreference === 'auto'
                  ? isAr
                    ? `نشط الآن: ${resolvedLabel} تلقائياً حسب توقيت القاهرة (${cairoClock})`
                    : `Active now: ${resolvedLabel} via Cairo time (${cairoClock})`
                  : isAr
                  ? `وضع يدوي محفوظ: ${activeOpt.labelAr}`
                  : `Saved manual preference: ${activeOpt.labelEn}`}
              </p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE]">
            {isAr ? `مصر ${cairoClock}` : `Cairo ${cairoClock}`}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {options.map((opt) => {
            const selected = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setThemePreference(opt.id)}
                className={`p-3 rounded-xl border text-start transition cursor-pointer flex flex-col gap-1 ${
                  selected
                    ? 'bg-[#17171D] border-[#C9A24B] text-[#F5F6F8]'
                    : 'bg-[#111115] border-white/10 text-[#C8CBD2] hover:border-[#C9A24B]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-black">
                    {opt.icon}
                    <span>{isAr ? opt.labelAr : opt.labelEn}</span>
                  </span>
                  {selected && <Check className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />}
                </div>
                <p className="text-[10px] text-[#8A8F99] leading-relaxed">
                  {isAr ? opt.descAr : opt.descEn}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={dropdownRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={isAr ? 'تبديل مظهر الموقع' : 'Switch site theme'}
        title={
          isAr
            ? `المظهر: ${activeOpt.labelAr} (${resolvedLabel})`
            : `Theme: ${activeOpt.labelEn} (${resolvedLabel})`
        }
        className={
          compactMobile
            ? 'gp-header-icon-btn'
            : iconOnly
              ? 'w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-[#E0E3EB] dark:border-[#2A2E39] bg-[#F8F9FD] dark:bg-[#1E222D] hover:bg-[#F0F3FA] dark:hover:bg-[#252A37] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0'
              : 'flex items-center justify-center gap-1 2xl:gap-1.5 w-8 h-8 xl:w-9 xl:h-9 2xl:w-auto 2xl:px-2.5 rounded-lg bg-[#1E222D] hover:bg-[#252A37] border border-[#2A2E39] text-[#E5E7EC] transition-colors cursor-pointer shrink-0'
        }
      >
        {themePreference === 'auto' ? (
          <Clock3 className="w-3.5 h-3.5 text-[#475569] dark:text-[#CBD5E1] shrink-0" />
        ) : resolvedTheme === 'light' ? (
          <Sun className="w-3.5 h-3.5 text-[#334155] shrink-0" />
        ) : (
          <Moon className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0" />
        )}
        {!compactMobile && !iconOnly && (
          <>
            <span className="text-[11px] font-bold hidden 2xl:inline whitespace-nowrap">
              {isAr ? activeOpt.shortAr : activeOpt.shortEn}
            </span>
            <ChevronDown
              className={`hidden 2xl:inline w-3 h-3 text-[#8A8F99] transition-transform ${open ? 'rotate-180' : ''}`}
            />
          </>
        )}
      </button>

      {open && (
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          data-testid="theme-switcher-menu"
          data-gp-overlay="true"
          className={
            compactMobile
              ? 'fixed left-3 right-3 sm:left-auto sm:right-3 sm:w-64 top-[calc(var(--gp-safe-top,0px)+3.5rem)] rounded-xl bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] shadow-[0_16px_40px_rgba(0,0,0,0.22)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-2 z-[70]'
              : `absolute top-full ${
                  align === 'right' ? 'right-0' : 'left-0'
                } mt-2 w-64 rounded-xl bg-white dark:bg-[#131722] border border-[#E0E3EB] dark:border-[#2A2E39] shadow-[0_16px_40px_rgba(0,0,0,0.18)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.65)] p-2 z-[70]`
          }
        >
          <div className="px-3 py-2 border-b border-white/10 mb-1 flex items-center justify-between gap-2">
            <span className="text-[11px] font-black text-[#F5F6F8]">
              {isAr ? 'نظام المظهر' : 'Theme Mode'}
            </span>
            <span className="text-[10px] font-bold text-[#8A8F99]">
              {isAr ? `مصر ${cairoClock}` : `Cairo ${cairoClock}`}
            </span>
          </div>

          <div className="space-y-1">
            {options.map((opt) => {
              const selected = themePreference === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  data-theme-option={opt.id}
                  aria-pressed={selected}
                  onClick={() => {
                    setThemePreference(opt.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-start justify-between gap-2 px-3 py-2 rounded-xl text-start transition cursor-pointer ${
                    selected
                      ? 'bg-[#1E222D] text-[#F8FAFC] border border-[#525C73]'
                      : 'text-[#94A3B8] hover:bg-white/5 hover:text-[#F8FAFC] border border-transparent'
                  }`}
                >
                  <div className="flex items-start gap-2 min-w-0">
                    <span className="mt-0.5 shrink-0">{opt.icon}</span>
                    <div className="min-w-0">
                      <div className="text-xs font-black">
                        {isAr ? opt.labelAr : opt.labelEn}
                      </div>
                      <div className="text-[10px] text-[#8A8F99] leading-snug mt-0.5">
                        {isAr ? opt.descAr : opt.descEn}
                      </div>
                    </div>
                  </div>
                  {selected && <Check className="w-3.5 h-3.5 text-[#CBD5E1] shrink-0 mt-0.5" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
