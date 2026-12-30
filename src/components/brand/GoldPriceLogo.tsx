import React, { useId, useState, useEffect } from 'react';
import { heroService } from '../../services/heroService';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';

const OFFICIAL_EMBLEM_WEBP = '/brand/goldpulselive-emblem.webp';
const OFFICIAL_EMBLEM_PNG = '/brand/goldpulselive-emblem.png';

export interface GoldPriceLogoProps {
  className?: string;
  size?: number | string;
  showPulse?: boolean;
  variant?: 'full' | 'icon';
  hideSubtext?: boolean;
  alt?: string;
  onClick?: () => void;
  language?: string;
}

function buildEffectiveAssetUrl(rawUrl: string, updatedAt?: string): string {
  const clean = String(rawUrl || '').trim();
  if (!clean) return '';
  if (clean.startsWith('data:') || clean.startsWith('http://') || clean.startsWith('https://')) {
    if (!clean.startsWith('data:') && updatedAt) {
      const sep = clean.includes('?') ? '&' : '?';
      return `${clean}${sep}v=${encodeURIComponent(updatedAt)}`;
    }
    return clean;
  }
  const resolved = clean.startsWith('/uploads/') ? resolveApiUrl(clean) : clean;
  if (updatedAt) {
    const sep = resolved.includes('?') ? '&' : '?';
    return `${resolved}${sep}v=${encodeURIComponent(updatedAt)}`;
  }
  return resolved;
}

function isUsableCustomLogo(url: string): boolean {
  if (!url) return false;
  if (
    url.includes('goldpulse_logo') ||
    url.includes('goldprice-logo') ||
    url.includes('goldprice-gp-icon') ||
    url.includes('/brand/hero-')
  ) {
    return false;
  }
  return true;
}

/**
 * Bespoke Radiant 24K Metallic Gold Pulse Emblem ("نبض الذهب مباشر")
 * Crisp vector SVG engineered for pure white (#FFFFFF) & luminous gold luxury surfaces.
 */
export const GoldPulseEmblemSvg: React.FC<{ className?: string }> = ({ className = 'w-10 h-10' }) => {
  const uid = useId().replace(/:/g, '');
  const mainId = `gplMain_${uid}`;
  const specId = `gplSpec_${uid}`;
  const deepId = `gplDeep_${uid}`;
  const auraId = `gplAura_${uid}`;
  const pulseId = `gplPulse_${uid}`;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={mainId} x1="64" y1="48" x2="448" y2="464" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF2B2" />
          <stop offset="22%" stopColor="#F2CA52" />
          <stop offset="48%" stopColor="#D4AF37" />
          <stop offset="72%" stopColor="#F8DC78" />
          <stop offset="100%" stopColor="#9A6B0E" />
        </linearGradient>
        <linearGradient id={specId} x1="90" y1="70" x2="410" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF0" stopOpacity="0.96" />
          <stop offset="40%" stopColor="#FFE694" stopOpacity="0.72" />
          <stop offset="100%" stopColor="#FFF4C2" stopOpacity="0.82" />
        </linearGradient>
        <linearGradient id={deepId} x1="120" y1="100" x2="420" y2="420" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#B8860B" />
          <stop offset="50%" stopColor="#E5B94C" />
          <stop offset="100%" stopColor="#7D5408" />
        </linearGradient>
        <radialGradient id={auraId} cx="50%" cy="46%" r="44%">
          <stop offset="0%" stopColor="#FFF6D1" stopOpacity="0.75" />
          <stop offset="60%" stopColor="#F5D97E" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={pulseId} x1="64" y1="256" x2="452" y2="215" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#A67410" />
          <stop offset="30%" stopColor="#E5B94C" />
          <stop offset="52%" stopColor="#FFF3BA" />
          <stop offset="76%" stopColor="#D4AF37" />
          <stop offset="100%" stopColor="#F5CE57" />
        </linearGradient>
      </defs>

      <circle cx="256" cy="256" r="224" fill={`url(#${auraId})`} />
      <circle
        cx="256"
        cy="256"
        r="214"
        stroke={`url(#${mainId})`}
        strokeWidth="5"
        strokeOpacity="0.52"
        strokeDasharray="14 10"
      />

      {/* Open Sovereign 24K Gold Crest Rings */}
      <path d="M 86 208 A 178 178 0 0 1 426 208" stroke={`url(#${mainId})`} strokeWidth="28" strokeLinecap="round" />
      <path d="M 92 204 A 174 174 0 0 1 420 204" stroke={`url(#${specId})`} strokeWidth="7" strokeLinecap="round" />
      <path d="M 426 304 A 178 178 0 0 1 86 304" stroke={`url(#${mainId})`} strokeWidth="28" strokeLinecap="round" />
      <path d="M 420 308 A 174 174 0 0 1 92 308" stroke={`url(#${deepId})`} strokeWidth="5" strokeLinecap="round" />

      {/* Inner Bullion Diamond Facet */}
      <polygon
        points="256,120 392,256 256,392 120,256"
        stroke={`url(#${mainId})`}
        strokeWidth="4"
        strokeOpacity="0.32"
        fill="#FFFDF5"
        fillOpacity="0.65"
      />
      <polygon points="256,48 273,72 256,96 239,72" fill={`url(#${mainId})`} stroke="#FFF8DC" strokeWidth="2.5" />

      {/* Gleaming Heartbeat / ECG Live Gold Pulse Wave */}
      <path
        d="M 50 264 L 136 264 L 164 214 L 194 318 L 246 132 L 298 356 L 336 232 L 368 264 L 424 264 L 452 224"
        stroke={`url(#${deepId})`}
        strokeWidth="26"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 50 258 L 136 258 L 164 208 L 194 312 L 246 126 L 298 350 L 336 226 L 368 258 L 424 258 L 452 218"
        stroke={`url(#${pulseId})`}
        strokeWidth="19"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M 55 255 L 134 255 L 163 206 L 194 307 L 246 124 L 298 345 L 336 224 L 369 255 L 422 255 L 449 216"
        stroke="#FFFDF2"
        strokeWidth="3.8"
        strokeOpacity="0.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Live Ascending Spark Beacon */}
      <circle cx="456" cy="214" r="24" fill="#F4CE5A" fillOpacity="0.28" />
      <circle cx="456" cy="214" r="13" fill={`url(#${mainId})`} stroke="#FFFDF5" strokeWidth="3.5" />
      <path
        d="M 456 184 L 461 209 L 486 214 L 461 219 L 456 244 L 451 219 L 426 214 L 451 209 Z"
        fill="#FFF9DE"
        fillOpacity="0.94"
      />
    </svg>
  );
};

export const GoldPriceLogo: React.FC<GoldPriceLogoProps> = ({
  className,
  size,
  showPulse = false,
  variant = 'full',
  hideSubtext = false,
  alt = 'نبض الذهب مباشر | GoldPulse Live',
  onClick,
  language,
}) => {
  const { resolvedTheme, branding } = useAppConfig();
  const isLight = resolvedTheme === 'light';
  const [heroLogoUrl, setHeroLogoUrl] = useState(() => heroService.getConfig().logoUrl || '');

  useEffect(() => {
    const unsub = heroService.subscribe(() => {
      setHeroLogoUrl(heroService.getConfig().logoUrl || '');
    });
    return unsub;
  }, []);

  const isAr =
    language
      ? language === 'ar'
      : typeof document !== 'undefined'
        ? document.documentElement.lang !== 'en'
        : true;

  const style = size ? { width: size, height: typeof size === 'number' ? `${size}px` : size } : undefined;
  const displayCls = className && /\bhidden\b/.test(className) ? '' : 'inline-flex';

  const serverIconUrl = isUsableCustomLogo(branding?.logoIconUrl || '')
    ? buildEffectiveAssetUrl(branding.logoIconUrl, branding.updatedAt)
    : '';
  const serverHorizontalUrl = isUsableCustomLogo(branding?.logoHorizontalUrl || '')
    ? buildEffectiveAssetUrl(branding.logoHorizontalUrl, branding.updatedAt)
    : isUsableCustomLogo(heroLogoUrl)
      ? buildEffectiveAssetUrl(heroLogoUrl, branding?.updatedAt)
      : '';

  if (variant === 'icon') {
    return (
      <div
        className={`relative ${displayCls} items-center justify-center shrink-0 ${onClick ? 'cursor-pointer' : ''} ${className || 'w-10 h-10'}`}
        style={style}
        onClick={onClick}
        aria-label={alt}
      >
        {serverIconUrl ? (
          <img
            src={serverIconUrl}
            alt={alt}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain transition-transform duration-200 hover:scale-105"
          />
        ) : (
          <picture className="w-full h-full block">
            <source srcSet={OFFICIAL_EMBLEM_WEBP} type="image/webp" />
            <img
              src={OFFICIAL_EMBLEM_PNG}
              alt={alt}
              decoding="async"
              className="w-full h-full object-contain transition-transform duration-300 hover:scale-105 drop-shadow-[0_4px_12px_rgba(20,16,8,0.22)]"
            />
          </picture>
        )}
        {showPulse && (
          <span
            className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white bg-emerald-500 animate-pulse pointer-events-none shadow-[0_0_8px_rgba(16,185,129,0.75)]"
          />
        )}
      </div>
    );
  }

  if (serverHorizontalUrl) {
    return (
      <div
        className={`relative ${displayCls} items-center shrink-0 ${onClick ? 'cursor-pointer' : ''} ${className || 'h-10 w-auto'}`}
        style={style}
        onClick={onClick}
      >
        <img
          src={serverHorizontalUrl}
          alt={alt}
          referrerPolicy="no-referrer"
          className="h-full w-auto max-h-12 object-contain transition-transform duration-200 hover:scale-105"
        />
      </div>
    );
  }

  // Official Signature 3D Mirror-Gold & Liquid Crystal «نبض الذهب مباشر» Lockup
  return (
    <div
      className={`group relative ${displayCls} items-center gap-2.5 shrink-0 select-none ${onClick ? 'cursor-pointer' : ''} ${className || ''}`}
      style={style}
      onClick={onClick}
      aria-label={alt}
    >
      <div className="relative w-9 h-9 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center transition-transform duration-200 group-hover:scale-105">
        <picture className="w-full h-full block">
          <source srcSet={OFFICIAL_EMBLEM_WEBP} type="image/webp" />
          <img
            src={OFFICIAL_EMBLEM_PNG}
            alt={alt}
            decoding="async"
            className="w-full h-full object-contain drop-shadow-[0_2px_8px_rgba(20,16,8,0.22)]"
          />
        </picture>
        {showPulse && (
          <span className="absolute -top-0.5 -right-0.5 flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#089981] opacity-80" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#089981] border-[1.5px] border-white dark:border-[#131722]" />
          </span>
        )}
      </div>

      <div className="flex flex-col leading-none">
        {isAr ? (
          <div className="flex items-center gap-1.5">
            <span
              className={`text-[15px] sm:text-[17px] font-black tracking-tight ${
                isLight ? 'text-[#131722]' : 'text-[#F1F4F9]'
              }`}
            >
              نبض <span className="gpl-gold3d-text">الذهب</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#089981]/12 border border-[#089981]/30 text-[9.5px] font-extrabold text-[#089981] dark:text-[#26A69A]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#089981] animate-pulse" />
              مباشر
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <span
              className={`text-sm sm:text-base font-black tracking-tight ${
                isLight ? 'text-[#131722]' : 'text-[#F1F4F9]'
              }`}
            >
              GOLD<span className="gpl-gold3d-text">PULSE</span>
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#089981]/12 border border-[#089981]/30 text-[9px] font-black tracking-wider text-[#089981] dark:text-[#26A69A]">
              LIVE
            </span>
          </div>
        )}
        {!hideSubtext && (
          <span
            className={`hidden sm:block mt-1 text-[10px] font-semibold tracking-[0.12em] uppercase ${
              isLight ? 'text-[#7A6F5E]' : 'text-[#DFC47B]'
            }`}
          >
            {isAr ? 'GOLDPULSE LIVE • مصر والسعودية والإمارات' : 'LIVE GOLD • EGYPT • KSA • UAE'}
          </span>
        )}
      </div>
    </div>
  );
};

export default GoldPriceLogo;
