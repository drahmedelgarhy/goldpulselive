import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Home, Coins, Wallet, Bitcoin, Users } from 'lucide-react';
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

type BottomNavKey = 'home' | 'prices' | 'portfolio' | 'bitcoin' | 'community';

interface BottomNavItem {
  key: BottomNavKey;
  labelAr: string;
  labelEn: string;
  tabId: string;
  slug?: string;
  href: string;
  icon: React.FC<{ className?: string }>;
}

const BOTTOM_NAV_ITEMS: readonly BottomNavItem[] = [
  { key: 'home', labelAr: 'الرئيسية', labelEn: 'Home', tabId: 'home', href: '/', icon: Home },
  { key: 'prices', labelAr: 'الأسعار', labelEn: 'Prices', tabId: 'prices', href: '/prices', icon: Coins },
  { key: 'portfolio', labelAr: 'المحفظة', labelEn: 'Portfolio', tabId: 'portfolio', href: '/portfolio', icon: Wallet },
  { key: 'bitcoin', labelAr: 'البيتكوين', labelEn: 'Bitcoin', tabId: 'crypto-hub', href: '/crypto', icon: Bitcoin },
  { key: 'community', labelAr: 'المجتمع', labelEn: 'Community', tabId: 'community', href: '/community', icon: Users },
] as const;

const GOLD_SECTION_TABS = new Set([
  'egypt-gold',
  'egypt-silver',
  'gold',
  'silver',
  'prices',
  'bullion',
  'compare-gold',
]);

function resolveActiveKey(activeTab: string): BottomNavKey | null {
  if (activeTab === 'home') return 'home';
  if (GOLD_SECTION_TABS.has(activeTab)) return 'prices';
  if (activeTab === 'portfolio' || activeTab === 'watchlist') return 'portfolio';
  if (activeTab === 'crypto-hub' || activeTab === 'crypto') return 'bitcoin';
  if (activeTab === 'community') return 'community';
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
 * Floating 3D Liquid Crystal Capsule Bottom Dock with Raised 3D Mirror-Polished 24K Gold Active Orb
 * (Faithfully implements Approved Mobile Concepts 3 & 4)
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
    const token = Symbol('gpl-crystal-dock');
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
      className="gp-bottom-dock lg:hidden z-50 px-3 pb-3 pt-1 pointer-events-none"
    >
      <nav
        aria-label={isAr ? 'التنقل السريع' : 'Quick Navigation'}
        className={`pointer-events-auto max-w-md mx-auto rounded-full px-2 py-1.5 grid grid-cols-5 items-center gap-1 ${
          isLight
            ? 'gpl-crystal-dock'
            : 'bg-[#17140E]/92 backdrop-blur-2xl border border-[#D4AF37]/30 shadow-2xl'
        }`}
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
              className="relative flex flex-col items-center justify-center gap-0.5 py-1 rounded-full transition-all duration-200 no-underline"
            >
              <span
                className={`inline-flex items-center justify-center transition-all duration-200 ${
                  isActive
                    ? 'gpl-gold3d-orb w-10 h-10 -mt-3 rounded-full scale-105'
                    : isLight
                      ? 'w-8 h-8 rounded-full text-[#4C4840] hover:text-[#18181B]'
                      : 'w-8 h-8 rounded-full text-[#C4B89E]'
                }`}
              >
                <Icon className={isActive ? 'w-4.5 h-4.5 stroke-[2.3]' : 'w-4.5 h-4.5'} />
              </span>
              <span
                className={`text-[10px] font-extrabold leading-none truncate ${
                  isActive
                    ? isLight
                      ? 'text-[#7C560D]'
                      : 'text-[#F2CA52]'
                    : isLight
                      ? 'text-[#625D52]'
                      : 'text-[#B5AA92]'
                }`}
              >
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
