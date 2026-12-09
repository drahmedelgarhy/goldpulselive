import React from 'react';

interface AssetMiniIconProps {
  symbol: string;
  size?: number;
  className?: string;
}

export const AssetMiniIcon: React.FC<AssetMiniIconProps> = ({ symbol, size = 24, className = '' }) => {
  const s = (symbol || '').toUpperCase();

  // Gold 3D Ingot SVG
  if (s.includes('XAU') || s === 'GOLD' || s.startsWith('GAU')) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="miniGoldTop" x1="4" y1="7" x2="28" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#E6CE8A" />
            <stop offset="50%" stopColor="#C9A24B" />
            <stop offset="100%" stopColor="#8C6A22" />
          </linearGradient>
          <linearGradient id="miniGoldSide" x1="4" y1="18" x2="28" y2="25" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8C6A22" />
            <stop offset="100%" stopColor="#5C4415" />
          </linearGradient>
        </defs>
        <polygon points="8,8 22,8 28,17 4,17" fill="url(#miniGoldTop)" stroke="#E6CE8A" strokeWidth="0.75" />
        <polygon points="4,17 28,17 26,24 6,24" fill="url(#miniGoldSide)" stroke="#C9A24B" strokeWidth="0.6" />
        <polygon points="22,8 28,17 26,24 20,17" fill="#8C6A22" opacity="0.7" />
        <line x1="10" y1="11" x2="19" y2="11" stroke="#F5F6F8" strokeWidth="1" strokeLinecap="round" opacity="0.8" />
      </svg>
    );
  }

  // Silver 3D Ingot SVG
  if (s.includes('XAG') || s === 'SILVER') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <defs>
          <linearGradient id="miniSilverTop" x1="4" y1="7" x2="28" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5F6F8" />
            <stop offset="55%" stopColor="#D4D7DE" />
            <stop offset="100%" stopColor="#8A8F99" />
          </linearGradient>
        </defs>
        <polygon points="8,8 22,8 28,17 4,17" fill="url(#miniSilverTop)" stroke="#F5F6F8" strokeWidth="0.75" />
        <polygon points="4,17 28,17 26,24 6,24" fill="#17171D" stroke="#8A8F99" strokeWidth="0.6" />
        <line x1="10" y1="11" x2="19" y2="11" stroke="#F5F6F8" strokeWidth="1" strokeLinecap="round" opacity="0.85" />
      </svg>
    );
  }

  // Bitcoin 3D Coin SVG
  if (s.includes('BTC')) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="miniBtc" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#E6CE8A" />
            <stop offset="55%" stopColor="#C9A24B" />
            <stop offset="100%" stopColor="#8C6A22" />
          </radialGradient>
        </defs>
        <circle cx="16" cy="16" r="13.5" fill="url(#miniBtc)" stroke="#E6CE8A" strokeWidth="1" />
        <path
          d="M14.2 10.5v11M16.8 10.5v11M12.2 12.2h5.1a2.1 2.1 0 0 1 0 4.2h-5.1m0 0h5.6a2.2 2.2 0 0 1 0 4.4h-5.6"
          stroke="#F5F6F8"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // NAS100 / US Market Emblem
  if (s.includes('NAS') || s.includes('US100') || s.includes('SPX') || s.includes('DJI')) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <circle cx="16" cy="16" r="13.5" fill="#111115" stroke="#C8CBD2" strokeWidth="1.2" />
        <rect x="3.5" y="13.5" width="25" height="2.4" fill="#8A8F99" opacity="0.85" />
        <rect x="4.5" y="18.2" width="23" height="2.4" fill="#F5F6F8" opacity="0.9" />
        <rect x="6.5" y="22.5" width="19" height="2.2" fill="#8A8F99" opacity="0.85" />
        <circle cx="10.5" cy="9.5" r="5" fill="#17171D" />
        <polyline points="8,16 14,11 19,14 25,7" stroke="#C9A24B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // EUR/USD Emblem
  if (s.includes('EUR')) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <circle cx="16" cy="16" r="13.5" fill="#111115" stroke="#8A8F99" strokeWidth="1.2" />
        <path
          d="M19.5 11.2a5.5 5.5 0 1 0 0 9.6M10.5 14.5h6.5M10.5 17.5h5.5"
          stroke="#C9A24B"
          strokeWidth="2.1"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  // USD/EGP Egypt Pound & Dollar Emblem
  if (s.includes('EGP')) {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
        <clipPath id="egyptCircle">
          <circle cx="16" cy="16" r="13" />
        </clipPath>
        <g clipPath="url(#egyptCircle)">
          <rect x="2" y="2" width="28" height="9.5" fill="#8A8F99" />
          <rect x="2" y="11.5" width="28" height="9" fill="#F5F6F8" />
          <rect x="2" y="20.5" width="28" height="9.5" fill="#111115" />
          <path d="M16 13.2l1.6 3.5-1.6 2.1-1.6-2.1 1.6-3.5z" fill="#C9A24B" />
        </g>
        <circle cx="16" cy="16" r="13.2" stroke="#C9A24B" strokeWidth="1.2" />
      </svg>
    );
  }

  // Default Financial Sphere
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <circle cx="16" cy="16" r="13" fill="#111115" stroke="#C8CBD2" strokeWidth="1.2" />
      <polyline points="8,20 13,15 17,18 24,10" stroke="#C9A24B" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};
