import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { Language, ThemeMode, ThemePreference } from '../types';
import { t as translate, getLocalizedText } from '../services/i18n';
import { SUPPORTED_LANGUAGES, getLanguageOption, LanguageOption, DEFAULT_LANGUAGE } from '../constants/languages';
import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';
import { extractLocaleFromPath, switchLocaleUrl, stripBasePath } from '../utils/localeUrl';
import {
  THEME_STORAGE_KEY,
  isValidThemePreference,
  getStoredThemePreference,
  saveThemePreference,
  resolveThemePreference,
  applyResolvedThemeToDocument,
} from '../utils/themeEngine';
import {
  LANG_EXPLICIT_STORAGE_KEY,
  LANG_STORAGE_KEY,
  USER_LANG_SYNC_EVENT,
  resolveInitialLanguage,
} from '../services/languagePreference';
import { isNativeCapacitorApp } from '../services/appLanguageBoot';
import { admobService } from '../services/admobService';
import { ga4Service } from '../services/ga4Service';
import { nativeMobileService } from '../services/nativeMobileService';
import { fetchSharedRuntimeConfig } from '../services/runtimeConfigCache';

export interface PlatformBrandingState {
  logoHorizontalUrl: string;
  logoIconUrl: string;
  updatedAt: string;
}

interface AppConfigContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  setUserLanguage: (lang: Language) => void;
  applyAccountLanguage: (lang: Language) => void;
  setLang: (lang: Language) => void;
  toggleLanguage: () => void;
  theme: ThemeMode;
  resolvedTheme: ThemeMode;
  themePreference: ThemePreference;
  setTheme: (theme: ThemePreference | ThemeMode) => void;
  setThemePreference: (pref: ThemePreference) => void;
  toggleTheme: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
  getLocalizedText: (entity: any, fieldBaseName: string) => string;
  dir: 'rtl' | 'ltr';
  currentLangOption: LanguageOption;
  supportedLanguages: LanguageOption[];
  branding: PlatformBrandingState;
  refreshBranding: () => Promise<void>;
}

const AppConfigContext = createContext<AppConfigContextType | undefined>(undefined);

export const AppConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const isNative = isNativeCapacitorApp();
    const fromUrl =
      !isNative && typeof window !== 'undefined'
        ? extractLocaleFromPath(window.location.pathname)
        : null;
    return resolveInitialLanguage({
      isNativePlatform: isNative,
      urlLocale: fromUrl,
      pathname: typeof window !== 'undefined' ? stripBasePath(window.location.pathname) : '/',
      storedLanguage: safeGetLocalStorage(LANG_STORAGE_KEY),
      storedExplicit: safeGetLocalStorage(LANG_EXPLICIT_STORAGE_KEY),
      websiteDefault: DEFAULT_LANGUAGE,
    });
  });

  // Dark Mode is the primary default; user can switch to 'light' or 'auto' (Africa/Cairo 07:00-17:59 light, 18:00-06:59 dark)
  const [themePreference, setThemePreferenceState] = useState<ThemePreference>(() =>
    getStoredThemePreference()
  );
  const [resolvedTheme, setResolvedTheme] = useState<ThemeMode>(() =>
    resolveThemePreference(getStoredThemePreference())
  );
  const [branding, setBranding] = useState<PlatformBrandingState>({
    logoHorizontalUrl: '',
    logoIconUrl: '',
    updatedAt: '',
  });

  const refreshBranding = useCallback(async (force = false) => {
    if (typeof window === 'undefined') return;
    try {
      const json = await fetchSharedRuntimeConfig(force);
      const b = json?.config?.branding || json?.branding;
      if (b && typeof b === 'object') {
        setBranding({
          logoHorizontalUrl: String(b.logoHorizontalUrl || '').trim(),
          logoIconUrl: String(b.logoIconUrl || '').trim(),
          updatedAt: String(b.updatedAt || '').trim(),
        });
      }
      const gi = json?.config?.googleIntegrations || json?.googleIntegrations;
      if (gi && typeof gi === 'object') {
        ga4Service.configureGtmContainer(String(gi.gtmContainerId || ''), Boolean(gi.gtmEnabled));
      }
    } catch {
      // keep official default branding if offline
    }
  }, []);

  useEffect(() => {
    void refreshBranding(false);
    if (typeof window === 'undefined') return;
    const onBrandingUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (detail && typeof detail === 'object') {
        setBranding({
          logoHorizontalUrl: String(detail.logoHorizontalUrl || '').trim(),
          logoIconUrl: String(detail.logoIconUrl || '').trim(),
          updatedAt: String(detail.updatedAt || new Date().toISOString()).trim(),
        });
      } else {
        void refreshBranding(true);
      }
    };
    window.addEventListener('gp-branding-updated', onBrandingUpdated);
    return () => window.removeEventListener('gp-branding-updated', onBrandingUpdated);
  }, [refreshBranding]);

  // Programmatic / route-driven language setter (does NOT set gp_lang_explicit)
  const setLanguage = useCallback((newLang: Language) => {
    if (!SUPPORTED_LANGUAGES.some((l) => l.code === newLang)) return;
    setLanguageState((prev) => {
      if (prev === newLang) return prev;
      safeSetLocalStorage(LANG_STORAGE_KEY, newLang);
      return newLang;
    });
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang;
      document.documentElement.dir = getLanguageOption(newLang).dir;
    }
  }, []);

  // Account-synced explicit language setter (sets explicit flag without re-emitting user event)
  const applyAccountLanguage = useCallback((newLang: Language) => {
    if (!SUPPORTED_LANGUAGES.some((l) => l.code === newLang)) return;
    setLanguageState(newLang);
    safeSetLocalStorage(LANG_STORAGE_KEY, newLang);
    safeSetLocalStorage(LANG_EXPLICIT_STORAGE_KEY, '1');
    if (typeof document !== 'undefined') {
      document.documentElement.lang = newLang;
      document.documentElement.dir = getLanguageOption(newLang).dir;
    }
  }, []);

  // User-initiated language setter (persists gp_lang_explicit='1', syncs Web URL path, and emits sync event)
  const setUserLanguage = useCallback(
    (newLang: Language) => {
      if (!SUPPORTED_LANGUAGES.some((l) => l.code === newLang)) return;
      applyAccountLanguage(newLang);
      if (typeof window !== 'undefined') {
        if (!isNativeCapacitorApp()) {
          const currentFull = `${stripBasePath(window.location.pathname)}${window.location.search}${window.location.hash}`;
          const nextUrl = switchLocaleUrl(currentFull, newLang);
          if (nextUrl !== currentFull) {
            window.history.pushState(null, '', nextUrl);
            window.dispatchEvent(new Event('goldprice:route'));
            ga4Service.trackPageView(nextUrl);
          }
        }
        window.dispatchEvent(
          new CustomEvent(USER_LANG_SYNC_EVENT, { detail: { language: newLang } })
        );
      }
    },
    [applyAccountLanguage]
  );

  // If a returning human web visitor with explicit 'en' preference landed on root '/',
  // keep URL and canonical synchronized at '/en' cleanly on client without IP redirects.
  useEffect(() => {
    if (typeof window === 'undefined' || isNativeCapacitorApp()) return;
    const cleanPath = (stripBasePath(window.location.pathname) || '/').replace(/\/+$/, '') || '/';
    if (cleanPath === '/' && language === 'en') {
      const targetUrl = `/en${window.location.search}${window.location.hash}`;
      window.history.replaceState(null, '', targetUrl);
      window.dispatchEvent(new Event('goldprice:route'));
    }
  }, []);

  const toggleLanguage = useCallback(() => {
    setUserLanguage(language === 'ar' ? 'en' : 'ar');
  }, [language, setUserLanguage]);

  const setThemePreference = useCallback((pref: ThemePreference) => {
    if (!isValidThemePreference(pref)) return;
    saveThemePreference(pref);
    const nextResolved = resolveThemePreference(pref);
    setThemePreferenceState(pref);
    setResolvedTheme(nextResolved);
    applyResolvedThemeToDocument(pref, nextResolved);
  }, []);

  const setTheme = useCallback(
    (newTheme: ThemePreference | ThemeMode) => {
      setThemePreference(newTheme);
    },
    [setThemePreference]
  );

  const toggleTheme = useCallback(() => {
    const nextPref: ThemePreference = resolvedTheme === 'dark' ? 'light' : 'dark';
    setThemePreference(nextPref);
  }, [resolvedTheme, setThemePreference]);

  // Keep Auto mode synchronized with Africa/Cairo clock; NEVER override manual 'light' or 'dark'
  useEffect(() => {
    const syncNow = () => {
      const nextResolved = resolveThemePreference(themePreference);
      setResolvedTheme((prev) => (prev !== nextResolved ? nextResolved : prev));
      applyResolvedThemeToDocument(themePreference, nextResolved);
    };

    syncNow();
    if (themePreference !== 'auto') {
      return;
    }

    const timer = window.setInterval(syncNow, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') syncNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [themePreference]);

  // Sync theme changes across browser tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (e: StorageEvent) => {
      if (e.key === THEME_STORAGE_KEY) {
        const nextPref = isValidThemePreference(e.newValue) ? e.newValue : 'dark';
        const nextResolved = resolveThemePreference(nextPref);
        setThemePreferenceState(nextPref);
        setResolvedTheme(nextResolved);
        applyResolvedThemeToDocument(nextPref, nextResolved);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const currentLangOption = getLanguageOption(language);
  const dir: 'rtl' | 'ltr' = currentLangOption.dir;

  // Sync Document Attributes for Language, Direction, Theme and Font
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.dir = dir;
    root.lang = language;
    applyResolvedThemeToDocument(themePreference, resolvedTheme);

    if (dir === 'rtl') {
      document.body.style.fontFamily = "var(--gp-font-ar, 'Cairo', system-ui, -apple-system, sans-serif)";
    } else {
      document.body.style.fontFamily = "var(--gp-font-en, 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif)";
    }
    admobService.setLanguage(language === 'ar' ? 'ar' : 'en');
    nativeMobileService.syncSystemBarsForTheme(resolvedTheme);
  }, [language, dir, resolvedTheme, themePreference]);

  const t = useCallback((key: string, params?: Record<string, string | number>) => {
    return translate(key, language, params);
  }, [language]);

  const getLocalizedEntityField = useCallback((entity: any, fieldBaseName: string) => {
    return getLocalizedText(entity, fieldBaseName, language);
  }, [language]);

  const contextValue = useMemo<AppConfigContextType>(
    () => ({
      language,
      setLanguage,
      setUserLanguage,
      applyAccountLanguage,
      setLang: setLanguage,
      toggleLanguage,
      theme: resolvedTheme,
      resolvedTheme,
      themePreference,
      setTheme,
      setThemePreference,
      toggleTheme,
      t,
      getLocalizedText: getLocalizedEntityField,
      dir,
      currentLangOption,
      supportedLanguages: SUPPORTED_LANGUAGES,
      branding,
      refreshBranding,
    }),
    [
      language,
      setLanguage,
      setUserLanguage,
      applyAccountLanguage,
      toggleLanguage,
      resolvedTheme,
      themePreference,
      setTheme,
      setThemePreference,
      toggleTheme,
      t,
      getLocalizedEntityField,
      dir,
      currentLangOption,
      branding,
      refreshBranding,
    ]
  );

  return (
    <AppConfigContext.Provider value={contextValue}>
      {children}
    </AppConfigContext.Provider>
  );
};

export const useAppConfig = () => {
  const context = useContext(AppConfigContext);
  if (!context) {
    throw new Error('useAppConfig must be used within an AppConfigProvider');
  }
  return context;
};

export const useLanguage = () => {
  const { language, setLanguage, setUserLanguage, applyAccountLanguage, setLang, toggleLanguage, t, getLocalizedText, dir, currentLangOption, supportedLanguages } = useAppConfig();
  return { language, setLanguage, setUserLanguage, applyAccountLanguage, setLang, toggleLanguage, t, getLocalizedText, lt: getLocalizedText, dir, currentLangOption, supportedLanguages };
};

export const useTheme = () => {
  const { theme, resolvedTheme, themePreference, setTheme, setThemePreference, toggleTheme } = useAppConfig();
  return { theme, resolvedTheme, themePreference, setTheme, setThemePreference, toggleTheme };
};
