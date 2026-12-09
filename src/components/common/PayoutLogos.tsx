import React from 'react';

// 1. USDT TRC20 Logo SVG
export const UsdtLogoSVG: React.FC<{ className?: string }> = ({ className = "h-5 w-auto" }) => (
  <svg className={className} viewBox="0 0 2000 2000" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="1000" cy="1000" r="1000" fill="#26A17B"/>
    <path d="M1275 625H1625V800H1275V625ZM725 625H375V800H725V625ZM1150 800V625H850V800H1150ZM1150 925H850V1175C850 1200 900 1225 1000 1225C1100 1225 1150 1200 1150 1175V925ZM1000 1375C750 1375 550 1288 550 1175V925H725V1125C725 1150 825 1175 1000 1175C1175 1175 1275 1150 1275 1125V925H1450V1175C1450 1288 1250 1375 1000 1375ZM1150 1450V1675H850V1450H1150Z" fill="white"/>
  </svg>
);

// 2. PayPal Logo SVG
export const PaypalLogoSVG: React.FC<{ className?: string }> = ({ className = "h-5 w-auto" }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944 3.72a1.282 1.282 0 0 1 1.266-1.082h6.811c2.477 0 4.417.65 5.253 1.764.78 1.041.802 2.502.065 4.341-.952 2.378-2.825 3.766-5.418 3.766H9.722L8.29 20.732a.641.641 0 0 1-.633.605z" fill="#003087"/>
    <path d="M8.887 14.887l1.08-6.852h3.195c1.884 0 3.32-.472 4.027-1.341.288-.354.492-.782.607-1.283.33 1.343.127 2.894-.65 4.836-.953 2.378-2.826 3.766-5.419 3.766H8.887z" fill="#0079C1"/>
  </svg>
);

// 3. Official InstaPay Logo SVG
export const InstapayLogoSVG: React.FC<{ className?: string }> = ({ className = "h-5 w-auto" }) => (
  <div className={`inline-flex items-center gap-1.5 ltr select-none ${className}`} dir="ltr">
    <div className="w-5 h-5 rounded-md bg-[#00C853] flex items-center justify-center text-slate-950 font-black text-[11px] shadow-sm">
      ⚡
    </div>
    <span className="font-sans font-black text-xs text-[#00E676] tracking-tight">InstaPay</span>
  </div>
);

// 4. Official Vodafone Cash Logo SVG
export const VodafoneCashLogoSVG: React.FC<{ className?: string }> = ({ className = "h-5 w-auto" }) => (
  <div className={`inline-flex items-center gap-1.5 ltr select-none ${className}`} dir="ltr">
    <div className="w-5 h-5 rounded-full bg-[#E60000] flex items-center justify-center text-white font-black text-[10px] shadow-sm">
      <svg className="w-3 h-3 fill-white" viewBox="0 0 24 24">
        <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 14h-2v-2h2v2zm0-4h-2V7h2v5z"/>
      </svg>
    </div>
    <span className="font-sans font-black text-xs text-[#E60000] tracking-tight">vodafone <span className="text-white font-bold text-[10px] bg-[#E60000] px-1 rounded">cash</span></span>
  </div>
);
