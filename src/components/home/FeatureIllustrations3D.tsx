import React from 'react';

export const NewsIllustration: React.FC = () => (
  <svg width="84" height="68" viewBox="0 0 96 78" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="featGoldA" x1="0" y1="0" x2="96" y2="78" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6CE8A" />
        <stop offset="50%" stopColor="#C9A24B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Back slate tablet card */}
    <rect x="14" y="10" width="54" height="58" rx="8" fill="#0E2144" stroke="#B8BDC8" strokeWidth="1.5" />
    <rect x="22" y="18" width="38" height="12" rx="3" fill="url(#featGoldA)" />
    <text x="41" y="27" textAnchor="middle" fill="#070709" fontSize="8.5" fontWeight="900">NEWS</text>
    <rect x="22" y="35" width="22" height="18" rx="2.5" fill="#173466" stroke="#B8BDC8" strokeWidth="0.8" />
    <polyline points="25,49 30,43 34,46 41,38" stroke="#C9A24B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    <line x1="48" y1="37" x2="60" y2="37" stroke="#94A3B8" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="48" y1="43" x2="60" y2="43" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
    <line x1="48" y1="49" x2="57" y2="49" stroke="#64748B" strokeWidth="2.5" strokeLinecap="round" />
    {/* Glowing front gold badge */}
    <circle cx="72" cy="54" r="14" fill="url(#featGoldA)" stroke="#FFFBEB" strokeWidth="1.2" />
    <path d="M67 54h10M72 49v10" stroke="#070709" strokeWidth="2" strokeLinecap="round" opacity="0.15" />
    <path d="M67 57l4-5 3 2.5 4-4.5" stroke="#070709" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AnalysisIllustration: React.FC = () => (
  <svg width="84" height="68" viewBox="0 0 96 78" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="featGoldB" x1="12" y1="8" x2="86" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6CE8A" />
        <stop offset="50%" stopColor="#C9A24B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Candlestick screen */}
    <rect x="14" y="14" width="58" height="46" rx="8" fill="#0D1F40" stroke="#B8BDC8" strokeWidth="1.4" />
    <rect x="23" y="34" width="6" height="16" rx="1.5" fill="#DFBE6F" />
    <rect x="34" y="28" width="6" height="22" rx="1.5" fill="#C9A24B" />
    <rect x="45" y="23" width="6" height="27" rx="1.5" fill="#B8BDC8" />
    <polyline points="20,44 36,30 48,25 63,19" stroke="#C9A24B" strokeWidth="2" strokeLinecap="round" />
    {/* Metallic Gold Magnifying Lens */}
    <circle cx="58" cy="38" r="16" fill="rgba(56,189,248,0.12)" stroke="url(#featGoldB)" strokeWidth="4" />
    <line x1="70" y1="50" x2="82" y2="63" stroke="url(#featGoldB)" strokeWidth="5.5" strokeLinecap="round" />
    <polyline points="50,42 56,36 60,38 66,31" stroke="#DFBE6F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CalculatorIllustration: React.FC = () => (
  <svg width="84" height="68" viewBox="0 0 96 78" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="featGoldC" x1="18" y1="8" x2="80" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6CE8A" />
        <stop offset="50%" stopColor="#C9A24B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Navy Steel Calculator Body */}
    <rect x="26" y="10" width="44" height="58" rx="8" fill="#0D1E3D" stroke="#B8BDC8" strokeWidth="1.5" />
    <rect x="33" y="17" width="30" height="13" rx="3" fill="#050B18" stroke="#C9A24B" strokeWidth="1" />
    <text x="58" y="27" textAnchor="end" fill="#C9A24B" fontSize="8" fontWeight="900">24K</text>
    {/* Calculator Keypad */}
    {[0, 1, 2].map((r) =>
      [0, 1, 2].map((c) => (
        <rect
          key={`${r}_${c}`}
          x={34 + c * 11}
          y={35 + r * 9}
          width="7.5"
          height="6"
          rx="1.5"
          fill={r === 2 && c === 2 ? 'url(#featGoldC)' : '#1D396A'}
        />
      ))
    )}
    {/* Stacked Gold Coins */}
    <ellipse cx="22" cy="60" rx="10" ry="4" fill="url(#featGoldC)" />
    <ellipse cx="22" cy="54" rx="10" ry="4" fill="url(#featGoldC)" stroke="#78350F" strokeWidth="0.6" />
    <ellipse cx="22" cy="48" rx="10" ry="4" fill="#E6CE8A" stroke="#D97706" strokeWidth="0.8" />
  </svg>
);

export const AcademyIllustration: React.FC = () => (
  <svg width="84" height="68" viewBox="0 0 96 78" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="featGoldD" x1="12" y1="8" x2="84" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6CE8A" />
        <stop offset="50%" stopColor="#C9A24B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Stacked Financial Textbooks */}
    <rect x="18" y="48" width="58" height="14" rx="3.5" fill="#132B57" stroke="#B8BDC8" strokeWidth="1.2" />
    <rect x="24" y="37" width="48" height="12" rx="3" fill="#0B1936" stroke="#C9A24B" strokeWidth="1.2" />
    {/* Graduation Cap */}
    <polygon points="48,12 80,25 48,37 16,25" fill="#26272E" stroke="#B8BDC8" strokeWidth="1.5" />
    <path d="M32 30v9c0 4 32 4 32 0v-9" fill="#0F254E" stroke="#B8BDC8" strokeWidth="1.2" />
    <line x1="74" y1="27" x2="74" y2="42" stroke="url(#featGoldD)" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="74" cy="44" r="3.5" fill="url(#featGoldD)" />
    <polygon points="48,18 51,23 56,24 52,27 53,32 48,29 43,32 44,27 40,24 45,23" fill="url(#featGoldD)" opacity="0.9" />
  </svg>
);

export const ReportsIllustration: React.FC = () => (
  <svg width="84" height="68" viewBox="0 0 96 78" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="featGoldE" x1="15" y1="10" x2="80" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#E6CE8A" />
        <stop offset="50%" stopColor="#C9A24B" />
        <stop offset="100%" stopColor="#B45309" />
      </linearGradient>
    </defs>
    {/* Daily Report Sheet */}
    <rect x="20" y="12" width="52" height="56" rx="7" fill="#0E2042" stroke="#B8BDC8" strokeWidth="1.4" />
    <rect x="34" y="7" width="24" height="8" rx="3" fill="url(#featGoldE)" />
    {/* Rising Gold Bars & Trend Arrow */}
    <rect x="28" y="45" width="7" height="14" rx="1.5" fill="#B8BDC8" />
    <rect x="39" y="38" width="7" height="21" rx="1.5" fill="#60A5FA" />
    <rect x="50" y="30" width="7" height="29" rx="1.5" fill="url(#featGoldE)" />
    <rect x="61" y="22" width="7" height="37" rx="1.5" fill="url(#featGoldE)" />
    <polyline points="28,39 39,31 50,25 65,16" stroke="#DFBE6F" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
