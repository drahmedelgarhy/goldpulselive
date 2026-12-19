import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Home, Coins, Activity, Calculator, Wallet } from 'lucide-react';
import { Language } from '../types';
import { useTheme } from '../providers/AppConfigProvider';
import { buildLocalizedPath } from '../utils/localeUrl';

interface MobileBottomNavProps {
  activeTab: string;
  onTabChange: (tabId: string, slug?: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
  theme?: 'dark' | 'light';
  onThemeToggle?: () => void;
  language: Language;
  onLanguageChange?: (lang: Language) => void;
}

type BottomNavKey = 'home' | 'prices' | 'technical' | 'tools' | 'portfolio';

interface BottomNavItem {
  key: BottomNavKey;
  labelAr: string;
  labelEn: string;
  tabId: string;
  slug?: string;
  href: string;
  icon: React.FC<{ className?: string }>;
}

// Concept 4 Exact 5-Tab TradingView Pro Mobile Navigation Bar
const BOTTOM_NAV_ITEMS: readonly BottomNavItem[] = [
  { key: 'home', labelAr: 'الرئيسية', labelEn: 'Home', tabId: 'home', href: '/', icon: Home },
  { key: 'prices', labelAr: 'الأسعار', labelEn: 'Prices', tabId: 'prices', href: '/prices', icon: Coins },
  { key: 'technical', labelAr: 'التحليل', labelEn: 'Analysis', tabId: 'technical', href: '/technical-analysis', icon: Activity },
  { key: 'tools', labelAr: 'الحاسبات', labelEn: 'Tools', tabId: 'tools', href: '/tools', icon: Calculator },
  { key: 'portfolio', labelAr: 'المحفظة', labelEn: 'Portfolio', tabId: 'portfolio', href: '/portfolio', icon: Wallet },
] as const;

const GOLD_SECTION_TABS = new Set([
  'egypt-gold',
  'egypt-silver',
  'gold',
  'silver',
  'prices',
  'bullion',
  'compare-gold',
  'crypto-hub',
  'crypto',
  'forex',
]);

function resolveActiveKey(activeTab: string): BottomNavKey | null {
  if (activeTab === 'home') return 'home';
  if (GOLD_SECTION_TABS.has(activeTab)) return 'prices';
  if (activeTab === 'technical') return 'technical';
  if (activeTab === 'tools') return 'tools';
  if (activeTab === 'portfolio' || activeTab === 'watchlist') return 'portfolio';
  return null;
}

function isEditableKeyboardElement(el: Element | null): boolean {
  if (!el) return false;
  const tag = el.tagName;
  if (tag === 'TEXTAREA') return true;
  if (tag === 'INPUT') {
    const type = ((el as HTMLInputElement).type || 'text').toLowerCase();
    return !['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'range', 'color', 'hidden'].includes(type);
  }
  return Boolean((el as HTMLElement).isContentEditable);
}

let mountedBottomNavOwner: symbol | null = null;

/**
 * Edge-to-Edge TradingView Pro Mobile Bottom Navigation Dock (Concept 4 Dark & Light)
 */
export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  onTabChange,
  language,
}) => {
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === 'light';
  const isAr = language === 'ar';
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    const token = Symbol('gpl-tv-dock');
    if (!mountedBottomNavOwner) {
      mountedBottomNavOwner = token;
      setIsOwner(true);
    }
    return () => {
      if (mountedBottomNavOwner === token) mountedBottomNavOwner = null;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onFocusIn = () => setKeyboardOpen(isEditableKeyboardElement(document.activeElement));
    const onFocusOut = () => setKeyboardOpen(false);
    window.addEventListener('focusin', onFocusIn);
    window.addEventListener('focusout', onFocusOut);
    return () => {
      window.removeEventListener('focusin', onFocusIn);
      window.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  if (!isOwner || typeof document === 'undefined') return null;

  const activeKey = resolveActiveKey(activeTab);

  const navContent = (
    <div
      data-keyboard-open={keyboardOpen ? 'true' : 'false'}
      className="gp-bottom-dock lg:hidden z-50 pb-safe"
    >
      <nav
        aria-label={isAr ? 'التنقل السريع' : 'Quick Navigation'}
        className="max-w-lg mx-auto grid grid-cols-5 items-stretch"
      >
        {BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeKey === item.key;

          return (
            <a
              key={item.key}
              href={buildLocalizedPath(item.href, language)}
              onClick={(e) => {
                e.preventDefault();
                onTabChange(item.tabId, item.slug);
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-1 py-2.5 px-1 transition-colors duration-150 no-underline ${
                isActive
                  ? isLight
                    ? 'text-[#131722]'
                    : 'text-[#F8FAFC]'
                  : isLight
                    ? 'text-[#787B86] hover:text-[#131722]'
                    : 'text-[#787B86] hover:text-[#CBD5E1]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-3 h-[2px] rounded-b-full bg-[#131722] dark:bg-[#CBD5E1]"
                />
              )}
              <Icon className={isActive ? 'w-[19px] h-[19px] stroke-[2.25]' : 'w-[19px] h-[19px] stroke-[1.8]'} />
              <span className={`text-[10px] leading-none truncate ${isActive ? 'font-extrabold' : 'font-semibold'}`}>
                {isAr ? item.labelAr : item.labelEn}
              </span>
            </a>
          );
        })}
      </nav>
    </div>
  );

  return createPortal(navContent, document.body);
};

export default MobileBottomNav;
