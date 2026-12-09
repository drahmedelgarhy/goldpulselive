import React, { useId } from 'react';

/**
 * GoldPulse Live — 3D Mirror-Polished 24K Metallic Gold & Optical Crystal SVG Library
 * True chrome-gold reflection physics (champagne-white catchlights, satin 24K gold body,
 * rich burnished bronze-gold metallic horizon fold — ZERO flat mustard yellow).
 */

/** 3D Mirror-Polished Solid Gold Pulse-Crest Emblem */
export const Gold3DPulseMedallion: React.FC<{ className?: string }> = ({ className = 'w-11 h-11' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        {/* True Mirror-Polished 24K Bullion Gradient */}
        <linearGradient id={`g3dCoin_${uid}`} x1="14" y1="10" x2="106" y2="110" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="18%" stopColor="#F5E1A4" />
          <stop offset="44%" stopColor="#D4AF54" />
          <stop offset="68%" stopColor="#9E731C" />
          <stop offset="86%" stopColor="#DFBA62" />
          <stop offset="100%" stopColor="#FFF4CC" />
        </linearGradient>
        <linearGradient id={`g3dFace_${uid}`} x1="20" y1="16" x2="98" y2="102" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFF9DF" />
          <stop offset="28%" stopColor="#E9C972" />
          <stop offset="56%" stopColor="#C39432" />
          <stop offset="82%" stopColor="#8E6212" />
          <stop offset="100%" stopColor="#E6C36B" />
        </linearGradient>
        <linearGradient id={`g3dShine_${uid}`} x1="24" y1="14" x2="72" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
          <stop offset="45%" stopColor="#FFF7D6" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <filter id={`g3dDrop_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#8F6516" floodOpacity="0.34" />
        </filter>
      </defs>

      <g filter={`url(#g3dDrop_${uid})`}>
        {/* Outer Thick Beveled 24K Mirror Gold Rim */}
        <circle cx="60" cy="60" r="50" fill={`url(#g3dCoin_${uid})`} />
        {/* Recessed Inner Satin-Polished Gold Medallion Face */}
        <circle cx="60" cy="60" r="42" fill={`url(#g3dFace_${uid})`} stroke="#FFF9DF" strokeWidth="1.4" strokeOpacity="0.8" />
        {/* Specular Top-Left Liquid Light Glare */}
        <ellipse cx="47" cy="36" rx="28" ry="15" fill={`url(#g3dShine_${uid})`} transform="rotate(-22 47 36)" />

        {/* Engraved & Raised 3D ECG Heartbeat Pulse Line */}
        <path
          d="M 24 63 L 40 63 L 47 49 L 55 77 L 64 36 L 73 79 L 80 56 L 87 63 L 96 63"
          stroke="#6E4A09"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          transform="translate(0, 2)"
          opacity="0.55"
        />
        <path
          d="M 24 62 L 40 62 L 47 48 L 55 76 L 64 35 L 73 78 L 80 55 L 87 62 L 96 62"
          stroke="#FFFDF2"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Live Ascending Peak Spark */}
        <circle cx="64" cy="35" r="4.2" fill="#FFFFFF" />
      </g>
    </svg>
  );
};

/** 3D Minted 24K Solid Gold Sovereign Coin for Egypt, Saudi Arabia & UAE */
export const Gold3DCoinMedallion: React.FC<{
  karatLabel: string;
  countryCode: 'EG' | 'SA' | 'AE';
  className?: string;
}> = ({ karatLabel, countryCode, className = 'w-12 h-12' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`cRim_${uid}`} x1="10" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="20%" stopColor="#F5DE98" />
          <stop offset="48%" stopColor="#CFA443" />
          <stop offset="72%" stopColor="#8F6516" />
          <stop offset="92%" stopColor="#E4BE64" />
          <stop offset="100%" stopColor="#FFF5CE" />
        </linearGradient>
        <radialGradient id={`cFace_${uid}`} cx="36%" cy="28%" r="72%">
          <stop offset="0%" stopColor="#FFFBE6" />
          <stop offset="32%" stopColor="#EDD07E" />
          <stop offset="68%" stopColor="#C1912E" />
          <stop offset="100%" stopColor="#865B10" />
        </radialGradient>
        <filter id={`cShd_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="5" stdDeviation="4.5" floodColor="#7E5610" floodOpacity="0.32" />
        </filter>
      </defs>

      <g filter={`url(#cShd_${uid})`}>
        {/* Milled Sovereign Gold Rim */}
        <circle cx="60" cy="60" r="52" fill={`url(#cRim_${uid})`} />
        <circle cx="60" cy="60" r="46" stroke="#7E5610" strokeWidth="1.5" strokeDasharray="3 3" strokeOpacity="0.45" />
        {/* Inner Specular Bullion Face */}
        <circle cx="60" cy="60" r="41" fill={`url(#cFace_${uid})`} stroke="#FFFDF2" strokeWidth="1.4" strokeOpacity="0.85" />
        {/* Glassy Specular Glint Arc */}
        <path
          d="M 30 42 A 34 34 0 0 1 78 27"
          stroke="#FFFFFF"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeOpacity="0.78"
        />
        {/* Embossed Karat & Country Stamp */}
        <text
          x="60"
          y="56"
          textAnchor="middle"
          fontFamily="Roboto, Inter, sans-serif"
          fontWeight="800"
          fontSize="22"
          fill="#5B3D08"
          opacity="0.72"
        >
          {karatLabel}
        </text>
        <text
          x="60"
          y="55"
          textAnchor="middle"
          fontFamily="Roboto, Inter, sans-serif"
          fontWeight="800"
          fontSize="22"
          fill="#FFFDF0"
        >
          {karatLabel}
        </text>
        <text
          x="60"
          y="78"
          textAnchor="middle"
          fontFamily="Inter, sans-serif"
          fontWeight="800"
          fontSize="12"
          letterSpacing="1.6"
          fill="#5C3D07"
          opacity="0.85"
        >
          {countryCode} • 999
        </text>
      </g>
    </svg>
  );
};

/** 3D Sculpted Crystal Glass & Mirror-Polished 24K Gold Donut Gauge (Live Technical Analysis) */
export const Gold3DTechnicalGauge: React.FC<{
  percent: number;
  label: string;
  direction?: 'bullish' | 'bearish' | 'neutral' | null;
  size?: number;
}> = ({ percent, label, direction = 'bullish', size = 156 }) => {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(10, Math.min(95, Math.round(percent)));
  const r = 52;
  const circ = 2 * Math.PI * r;
  const dash = (clamped / 100) * circ;

  const arcColors =
    direction === 'bearish'
      ? { c0: '#FDA4AF', c1: '#FB7185', c2: '#E11D48', c3: '#9F1239', glow: '#E11D48' }
      : direction === 'neutral'
        ? { c0: '#A1A1AA', c1: '#52525B', c2: '#27272A', c3: '#09090B', glow: '#27272A' }
        : { c0: '#A7F3D0', c1: '#34D399', c2: '#059669', c3: '#047857', glow: '#059669' };

  return (
    <div className="relative inline-flex items-center justify-center select-none" style={{ width: size, height: size }}>
      <svg viewBox="0 0 140 140" className="w-full h-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id={`tGold_${uid}`} x1="15" y1="15" x2="125" y2="125" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={arcColors.c0} />
            <stop offset="28%" stopColor={arcColors.c1} />
            <stop offset="62%" stopColor={arcColors.c2} />
            <stop offset="100%" stopColor={arcColors.c3} />
          </linearGradient>
          <linearGradient id={`tGlass_${uid}`} x1="0" y1="0" x2="140" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="100%" stopColor="#E6E4DF" stopOpacity="0.6" />
          </linearGradient>
          <filter id={`tGlow_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor={arcColors.glow} floodOpacity="0.28" />
          </filter>
        </defs>

        {/* Thick Outer Crystal Glass Ring Track */}
        <circle
          cx="70"
          cy="70"
          r={r}
          fill="none"
          stroke={`url(#tGlass_${uid})`}
          strokeWidth="16"
        />
        <circle
          cx="70"
          cy="70"
          r={r + 8}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.2"
          strokeOpacity="0.9"
        />
        <circle
          cx="70"
          cy="70"
          r={r - 8}
          fill="none"
          stroke="rgba(184,158,104,0.28)"
          strokeWidth="1"
        />

        {/* 3D Direction-Colored Crystal Arc */}
        <g transform="rotate(-90 70 70)" filter={`url(#tGlow_${uid})`}>
          <circle
            cx="70"
            cy="70"
            r={r}
            fill="none"
            stroke={`url(#tGold_${uid})`}
            strokeWidth="13"
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circ}`}
          />
          {/* Specular White Light Ridge on the Active Arc */}
          <circle
            cx="70"
            cy="70"
            r={r + 1.8}
            fill="none"
            stroke="#FFFDF5"
            strokeWidth="2.2"
            strokeOpacity="0.72"
            strokeLinecap="round"
            strokeDasharray={`${Math.max(8, dash - 8)} ${circ}`}
          />
        </g>

        {/* Inner Frosted Crystal Core */}
        <circle cx="70" cy="70" r="39" fill="rgba(255,255,255,0.82)" stroke="#FFFFFF" strokeWidth="1.5" />
      </svg>

      {/* Center Tabular Readout */}
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-5">
        <span dir="ltr" className="gp-num-primary text-2xl sm:text-[26px] font-black text-[#18181B] leading-none">
          {clamped}%
        </span>
        <span
          className={`mt-1 max-w-[76px] text-[10px] font-extrabold leading-tight line-clamp-2 ${
            direction === 'bearish'
              ? 'text-rose-600'
              : direction === 'neutral'
                ? 'text-[#7A6A4B]'
                : 'text-emerald-700'
          }`}
        >
          {label.replace(/\s*\([^)]*\)\s*/g, '').trim() || label}
        </span>
      </div>
    </div>
  );
};

/** 3D Embossed Mirror-Gold AI Chart Analyst Medallion */
export const Gold3DAiMedallion: React.FC<{ className?: string }> = ({ className = 'w-20 h-20' }) => {
  const uid = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 120 120" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={`aiRim_${uid}`} x1="10" y1="8" x2="112" y2="112" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="22%" stopColor="#F5DE98" />
          <stop offset="50%" stopColor="#CFA443" />
          <stop offset="76%" stopColor="#8E6313" />
          <stop offset="100%" stopColor="#F6E2A4" />
        </linearGradient>
        <radialGradient id={`aiFace_${uid}`} cx="35%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#FFFCE9" />
          <stop offset="35%" stopColor="#EAD084" />
          <stop offset="72%" stopColor="#BE8F2D" />
          <stop offset="100%" stopColor="#825910" />
        </radialGradient>
        <filter id={`aiShd_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="8" stdDeviation="7" floodColor="#8F6516" floodOpacity="0.34" />
        </filter>
      </defs>

      {/* Outer Crystal Halo Ring */}
      <circle cx="60" cy="60" r="56" fill="rgba(255,255,255,0.72)" stroke="#FFFFFF" strokeWidth="2" />
      <g filter={`url(#aiShd_${uid})`}>
        <circle cx="60" cy="60" r="46" fill={`url(#aiRim_${uid})`} />
        <circle cx="60" cy="60" r="40" fill={`url(#aiFace_${uid})`} stroke="#FFFDF2" strokeWidth="1.5" strokeOpacity="0.85" />

        {/* Rising Candlestick Bars + AI Sparkle */}
        <rect x="38" y="64" width="8" height="16" rx="2.5" fill="#FFFDF2" fillOpacity="0.92" />
        <rect x="51" y="54" width="8" height="26" rx="2.5" fill="#FFFDF2" fillOpacity="0.95" />
        <rect x="64" y="45" width="8" height="35" rx="2.5" fill="#FFFDF2" />
        <path
          d="M 38 56 L 54 44 L 78 36 M 78 36 L 68 35 M 78 36 L 75 45"
          stroke="#FFFDF2"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* 4-point AI Star */}
        <path
          d="M 41 33 L 43 39 L 49 41 L 43 43 L 41 49 L 39 43 L 33 41 L 39 39 Z"
          fill="#FFFFFF"
        />
      </g>
    </svg>
  );
};

/** 3D Liquid Molten 24K Gold Wave Area Chart — Real Data Driven */
export const LiquidGoldWaveChart: React.FC<{
  values: number[];
  height?: number;
}> = ({ values, height = 165 }) => {
  const uid = useId().replace(/:/g, '');
  const safeVals = values.length >= 4 ? values : [3680, 3710, 3698, 3735, 3728, 3758, 3749, 3786];
  const min = Math.min(...safeVals);
  const max = Math.max(...safeVals);
  const span = max - min || 1;
  const W = 600;
  const H = 190;
  const padTop = 26;
  const padBottom = 18;
  const usableH = H - padTop - padBottom;

  const pts = safeVals.map((v, i) => ({
    x: (i / (safeVals.length - 1)) * W,
    y: padTop + usableH - ((v - min) / span) * usableH,
  }));

  // Smooth cubic spline path
  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(1);
    linePath += ` C ${midX} ${p0.y.toFixed(1)}, ${midX} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${W} ${H} L 0 ${H} Z`;
  const last = pts[pts.length - 1];

  return (
    <div className="w-full overflow-hidden rounded-2xl relative" style={{ height }}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        preserveAspectRatio="none"
        className="w-full h-full block"
        aria-hidden="true"
      >
        <defs>
          {/* Molten 3D Liquid 24K Gold Depth Fill */}
          <linearGradient id={`lwFill_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6C265" stopOpacity="0.62" />
            <stop offset="42%" stopColor="#C99B3B" stopOpacity="0.30" />
            <stop offset="82%" stopColor="#EBD28C" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.02" />
          </linearGradient>
          {/* Metallic Chrome-Gold Wave Spine */}
          <linearGradient id={`lwStroke_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#A6791D" />
            <stop offset="28%" stopColor="#E8C66A" />
            <stop offset="55%" stopColor="#FFF6D2" />
            <stop offset="78%" stopColor="#C99935" />
            <stop offset="100%" stopColor="#F5DC8E" />
          </linearGradient>
          <filter id={`lwGlow_${uid}`} x="-10%" y="-25%" width="120%" height="150%">
            <feDropShadow dx="0" dy="6" stdDeviation="5" floodColor="#9E731C" floodOpacity="0.34" />
          </filter>
        </defs>

        {/* Subtle Crystal Hairline Grid */}
        <line x1="0" y1="48" x2={W} y2="48" stroke="rgba(184,162,112,0.16)" strokeDasharray="4 6" />
        <line x1="0" y1="100" x2={W} y2="100" stroke="rgba(184,162,112,0.16)" strokeDasharray="4 6" />
        <line x1="0" y1="152" x2={W} y2="152" stroke="rgba(184,162,112,0.14)" strokeDasharray="4 6" />

        {/* Molten Gold Volume Fill */}
        <path d={areaPath} fill={`url(#lwFill_${uid})`} />

        {/* Deep Metallic Gold Under-Bevel */}
        <path
          d={linePath}
          fill="none"
          stroke="#8F6516"
          strokeWidth="6"
          strokeOpacity="0.35"
          transform="translate(0, 3)"
          strokeLinecap="round"
        />

        {/* Primary 3D Mirror-Gold Liquid Ridge */}
        <path
          d={linePath}
          fill="none"
          stroke={`url(#lwStroke_${uid})`}
          strokeWidth="4.5"
          strokeLinecap="round"
          filter={`url(#lwGlow_${uid})`}
        />

        {/* Specular Pure-White Glint Line on Top Crest */}
        <path
          d={linePath}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="1.4"
          strokeOpacity="0.88"
          transform="translate(0, -1.2)"
          strokeLinecap="round"
        />
      </svg>

      {/* Perfectly Circular Luminous 3D Gold Peak Beacon Orb (Undistorted by SVG Aspect Ratio) */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -translate-y-1/2 flex items-center justify-center"
        style={{
          left: 'calc(100% - 14px)',
          top: `${(last.y / H) * 100}%`,
        }}
      >
        <span className="absolute w-6 h-6 rounded-full bg-[#F5DE98]/45 animate-ping" />
        <span className="relative w-3.5 h-3.5 rounded-full gpl-gold3d-orb !border-2 !border-white" />
      </span>
    </div>
  );
};

/** Crisp Vector National Flag Medallion for Egypt, Saudi Arabia & UAE (Never falls back to monochrome letters on Windows) */
export const ArabFlagIcon: React.FC<{
  code: 'EG' | 'SA' | 'AE';
  className?: string;
}> = ({ code, className = 'w-5 h-3.5' }) => {
  if (code === 'EG') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 shadow-[0_1px_3px_rgba(0,0,0,0.2)] ring-1 ring-black/10`} aria-hidden="true">
        <rect width="24" height="5.33" y="0" fill="#CE1126" />
        <rect width="24" height="5.34" y="5.33" fill="#FFFFFF" />
        <rect width="24" height="5.33" y="10.67" fill="#111111" />
        <path d="M12 6.2 L13.4 7.7 L12.8 9.6 L11.2 9.6 L10.6 7.7 Z" fill="#C09300" />
      </svg>
    );
  }
  if (code === 'SA') {
    return (
      <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 shadow-[0_1px_3px_rgba(0,0,0,0.2)] ring-1 ring-black/10`} aria-hidden="true">
        <rect width="24" height="16" fill="#006C35" />
        <path d="M6 6.2 H18 M7.5 8.4 H16.5" stroke="#FFFFFF" strokeWidth="1.25" strokeLinecap="round" />
        <path d="M7 11.4 H17.5 M16 10.6 L17.6 11.4 L16 12.2" stroke="#FFFFFF" strokeWidth="1.1" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 shadow-[0_1px_3px_rgba(0,0,0,0.2)] ring-1 ring-black/10`} aria-hidden="true">
      <rect width="6.5" height="16" x="0" y="0" fill="#FF0000" />
      <rect width="17.5" height="5.33" x="6.5" y="0" fill="#00732F" />
      <rect width="17.5" height="5.34" x="6.5" y="5.33" fill="#FFFFFF" />
      <rect width="17.5" height="5.33" x="6.5" y="10.67" fill="#111111" />
    </svg>
  );
};

/**
 * 3D Sculpted Crystal Glass & Mirror-Gold Circular Orbital Price Dial (Mobile Hero Centerpiece)
 * Inspired directly by Approved Concept 3: physical 5mm optical glass disc ringed by a thin
 * mirror-polished 24K gold metallic orbital ring with gleaming solid gold beacon spheres.
 */
export const Gold3DOrbitalDial: React.FC<{
  priceText: string;
  changePct: number;
  isLive: boolean;
  isAr: boolean;
  onClick?: () => void;
}> = ({ priceText, changePct, isLive, isAr, onClick }) => {
  const uid = useId().replace(/:/g, '');
  const positive = changePct >= 0;

  return (
    <button
      type="button"
      onClick={onClick}
      className="relative mx-auto flex items-center justify-center w-[248px] h-[248px] select-none cursor-pointer group focus:outline-none"
      aria-label={isAr ? 'تفاصيل أونصة الذهب العالمية' : 'Global Spot Gold Details'}
    >
      {/* Sculptural 3D Crystal Orbital SVG Frame */}
      <svg
        viewBox="0 0 260 260"
        fill="none"
        className="absolute inset-0 w-full h-full overflow-visible transition-transform duration-500 group-hover:scale-[1.02]"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`orbGold_${uid}`} x1="20" y1="18" x2="242" y2="240" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFDF2" />
            <stop offset="22%" stopColor="#F5DE98" />
            <stop offset="50%" stopColor="#CFA443" />
            <stop offset="74%" stopColor="#8E6313" />
            <stop offset="100%" stopColor="#F5DF9A" />
          </linearGradient>
          <radialGradient id={`orbDisc_${uid}`} cx="34%" cy="24%" r="74%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="56%" stopColor="#FBFBFD" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#EEECE6" stopOpacity="0.88" />
          </radialGradient>
          <radialGradient id={`orbSphere_${uid}`} cx="32%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#FFFDF4" />
            <stop offset="28%" stopColor="#F4DC94" />
            <stop offset="66%" stopColor="#BE8E2A" />
            <stop offset="100%" stopColor="#7C530E" />
          </radialGradient>
          <filter id={`orbShadow_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#18181B" floodOpacity="0.12" />
            <feDropShadow dx="0" dy="6" stdDeviation="8" floodColor="#A87E24" floodOpacity="0.18" />
          </filter>
        </defs>

        {/* Outer Tilted Thin Mirror-24K Gold Orbital Ring */}
        <ellipse
          cx="130"
          cy="130"
          rx="121"
          ry="112"
          transform="rotate(-18 130 130)"
          stroke={`url(#orbGold_${uid})`}
          strokeWidth="2.8"
          strokeOpacity="0.92"
        />

        {/* Secondary Faint Optical Glass Halo */}
        <circle
          cx="130"
          cy="130"
          r="107"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeOpacity="0.9"
          fill="rgba(255,255,255,0.28)"
        />

        {/* Physical Thick Beveled Crystal Glass Disc */}
        <g filter={`url(#orbShadow_${uid})`}>
          <circle
            cx="130"
            cy="130"
            r="98"
            fill={`url(#orbDisc_${uid})`}
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          {/* Inner 24K Specular Hairline */}
          <circle
            cx="130"
            cy="130"
            r="92"
            fill="none"
            stroke={`url(#orbGold_${uid})`}
            strokeWidth="1.35"
            strokeOpacity="0.58"
          />
          {/* Top-Left Specular Liquid Glass Crescent Glint */}
          <path
            d="M 56 96 A 82 82 0 0 1 174 56"
            stroke="#FFFFFF"
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeOpacity="0.92"
          />
        </g>

        {/* Orbiting 3D Mirror-Gold Beacon Spheres */}
        <circle cx="48" cy="58" r="7.5" fill={`url(#orbSphere_${uid})`} stroke="#FFFDF5" strokeWidth="1.2" />
        <circle cx="218" cy="196" r="6" fill={`url(#orbSphere_${uid})`} stroke="#FFFDF5" strokeWidth="1" />
        <circle cx="222" cy="70" r="3.6" fill={`url(#orbSphere_${uid})`} />
      </svg>

      {/* Center Live Tabular Price Stack */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center px-5">
        <span className="inline-flex items-center gap-1.5 text-[10.5px] font-black tracking-[0.16em] uppercase text-[#8A6214]">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#C99B35] opacity-80" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#B88926]" />
          </span>
          XAU / USD
        </span>

        <div
          dir="ltr"
          className="gp-num-primary mt-1.5 text-[33px] font-black tracking-tight text-[#141416] dark:text-[#FFFDF7] leading-none"
        >
          ${priceText}
        </div>

        <span
          dir="ltr"
          className={`gp-num mt-2.5 inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11.5px] font-extrabold ${
            positive ? 'gpl-emerald-gem' : 'gpl-ruby-gem'
          }`}
        >
          <span>{positive ? '▲' : '▼'}</span>
          <span>
            {positive ? '+' : ''}
            {changePct.toFixed(2)}%
          </span>
        </span>

        <span className="mt-2 text-[10px] font-extrabold text-[#6E6A62]">
          {isAr ? (isLive ? 'الأونصة العالمية • مباشر' : 'أونصة الذهب العالمية') : 'Global Spot Gold'}
        </span>
      </div>
    </button>
  );
};

/** Ambient Optical 3D Crystal Spheres & Prism Rings (Pure Atmospheric Depth Behind Glass Cards) */
export const FloatingCrystalOrbs: React.FC = () => {
  const uid = useId().replace(/:/g, '');
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden z-0">
      {/* Top-Right Optical Crystal Sphere */}
      <svg
        viewBox="0 0 180 180"
        fill="none"
        className="hidden md:block absolute top-28 right-[2%] w-28 h-28 opacity-65 gpl-crystal-float"
      >
        <defs>
          <radialGradient id={`sp1_${uid}`} cx="32%" cy="26%" r="72%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
            <stop offset="52%" stopColor="#F5F3EE" stopOpacity="0.45" />
            <stop offset="86%" stopColor="#DFD7C5" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.85" />
          </radialGradient>
        </defs>
        <circle cx="90" cy="90" r="68" fill={`url(#sp1_${uid})`} stroke="#FFFFFF" strokeWidth="2.5" />
        <ellipse cx="66" cy="54" rx="22" ry="11" fill="#FFFFFF" fillOpacity="0.85" transform="rotate(-24 66 54)" />
      </svg>

      {/* Mid-Left Subtle Gold-Edged Crystal Ring */}
      <svg
        viewBox="0 0 220 220"
        fill="none"
        className="hidden lg:block absolute top-[46%] left-[1.5%] w-36 h-36 opacity-50 gpl-crystal-float-delayed"
      >
        <defs>
          <linearGradient id={`rg1_${uid}`} x1="20" y1="20" x2="200" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="48%" stopColor="#E6C775" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFFFFF" />
          </linearGradient>
        </defs>
        <circle cx="110" cy="110" r="78" stroke={`url(#rg1_${uid})`} strokeWidth="14" strokeOpacity="0.55" />
        <circle cx="110" cy="110" r="85" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.85" />
      </svg>
    </div>
  );
};
