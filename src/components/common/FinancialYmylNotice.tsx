import React from 'react';
import { ShieldCheck, Info, BookOpen, Scale } from 'lucide-react';
import { useLanguage } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';

export interface FinancialYmylNoticeProps {
  variant?: 'prices' | 'signals' | 'analysis' | 'news';
  onNavigatePath?: (path: string) => void;
  className?: string;
}

/**
 * Compact E-E-A-T / YMYL methodology and financial risk disclosure box
 * with real crawlable `<a href>` links to GoldPulse Live governance policies.
 */
export const FinancialYmylNotice: React.FC<FinancialYmylNoticeProps> = ({
  variant = 'prices',
  onNavigatePath,
  className = '',
}) => {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';

  const handleLinkClick = (path: string) => (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!onNavigatePath || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigatePath(path);
  };

  const titleText = isAr
    ? variant === 'signals'
      ? 'الشفافية التحريرية وإفصاح مخاطر إشارات التداول (YMYL)'
      : variant === 'analysis'
        ? 'منهجية التحليل الكمي وإخلاء المسؤولية المالية'
        : variant === 'news'
          ? 'معايير التحرير المالي وموثوقية البيانات'
          : 'منهجية تسعير الذهب الفوري والفرق عن مصنعية السوق'
    : variant === 'signals'
      ? 'Editorial Transparency & Trading Signals Risk Disclosure (YMYL)'
      : variant === 'analysis'
        ? 'Quantitative Chart Methodology & Financial Disclaimer'
        : variant === 'news'
          ? 'Financial Editorial Standards & Source Verification'
          : 'Spot Bullion Pricing Formula & Retail Workmanship Distinction';

  const bodyText = isAr
    ? variant === 'signals' || variant === 'analysis'
      ? 'جميع الإشارات والتحليلات الفنية والكمية على GoldPulse Live تعليمية ومعلوماتية ولا تُعد توصية استثمارية ملزمة أو إدارة محافظ. التداول في الذهب والعملات ينطوي على مخاطر عالية، ويُنصح بالالتزام بإدارة رأس المال ووقف الخسارة قبل أي قرار.'
      : 'تُحسب أسعار الجرام الخام المرجعية من سعر أونصة الذهب الفوري العالمي (XAU/USD) مقسوماً على 31.1034768 جرام ومضروباً في سعر الصرف ونقاء العيار (عيار 21 = 0.875، عيار 18 = 0.750)، وهي أسعار خام قبل إضافة المصنعية والدمغة وهامش التاجر المحلي.'
    : variant === 'signals' || variant === 'analysis'
      ? 'All quantitative analysis, chart annotations, and trading signals published by GoldPulse Live are strictly educational and informational and do not constitute regulated investment advice. Leveraged precious metals and FX trading carry substantial risk of capital loss.'
      : 'Local reference gold gram rates are calculated from live international spot gold (XAU/USD) divided by 31.1034768g, multiplied by the live FX rate and karat fineness (e.g., 21K = 0.875, 18K = 0.750), representing raw bullion value before retail making fees, hallmark stamps, or local dealer spreads.';

  const links = [
    {
      path: '/editorial-policy',
      label: isAr ? 'السياسة التحريرية ومنهجية التسعير' : 'Editorial Policy & Methodology',
      Icon: BookOpen,
    },
    {
      path: '/risk-disclosure',
      label: isAr ? 'الإفصاح عن المخاطر' : 'Risk Disclosure',
      Icon: Scale,
    },
    {
      path: '/disclaimer',
      label: isAr ? 'إخلاء المسؤولية المالي' : 'Financial Disclaimer',
      Icon: Info,
    },
  ];

  return (
    <aside
      dir={dir}
      aria-label={titleText}
      className={`rounded-2xl border border-[#C9A24B]/30 bg-[#0A0A0D] p-4 sm:p-5 text-xs shadow-lg ${className}`}
    >
      <div className="flex items-start gap-3">
        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#C9A24B]/35 bg-[#111115] text-[#C9A24B]">
          <ShieldCheck className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <h3 className="text-xs sm:text-sm font-black text-[#F5F6F8]">{titleText}</h3>
          <p className="text-[11px] sm:text-xs leading-relaxed text-[#B0B5BF]">{bodyText}</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            {links.map(({ path, label, Icon }) => {
              const href = buildLocalizedPath(path, language);
              return (
                <a
                  key={path}
                  href={href}
                  onClick={handleLinkClick(path)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#111115] px-2.5 py-1 text-[11px] font-bold text-[#D4D7DE] transition hover:border-[#C9A24B]/50 hover:text-[#F5F6F8]"
                >
                  <Icon className="h-3 w-3 text-[#C9A24B]" />
                  <span>{label}</span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
};

export default FinancialYmylNotice;
