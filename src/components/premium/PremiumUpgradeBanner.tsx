import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Gem } from 'lucide-react';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';
import { googlePlayBillingService } from '../../services/googlePlayBillingService';

export interface PremiumUpgradeBannerProps {
  context: 'chart-analyst' | 'technical-analysis' | 'gold-direction' | 'dashboard';
  onUpgradeClick?: () => void;
  compact?: boolean;
  className?: string;
}

const CONTEXT_COPY: Record<
  PremiumUpgradeBannerProps['context'],
  { titleAr: string; titleEn: string; descAr: string; descEn: string }
> = {
  'chart-analyst': {
    titleAr: 'افتح محلل الشارت AI بدون حدود وبدون إعلانات',
    titleEn: 'Unlock AI Chart Analyst Ad-Free with GoldPulse Live Premium',
    descAr: 'اشتراك واحد يشمل إزالة جميع الإعلانات، تحليل اتجاه الذهب، التحليل الفني، ومحلل الشارت بالذكاء الاصطناعي.',
    descEn: 'One membership includes ad-free browsing, Gold Direction Analysis, Technical Analysis, and AI Chart Analyst.',
  },
  'technical-analysis': {
    titleAr: 'تصفّح التحليل الفني واتجاه الذهب بدون أي إعلانات',
    titleEn: 'Browse Technical Analysis & Gold Direction Ad-Free',
    descAr: 'ترقَّ إلى GoldPulse Live Premium لفتح تجربة خالية من الإعلانات ومحلل الشارت بالذكاء الاصطناعي على الموقع وتطبيق Android.',
    descEn: 'Upgrade to GoldPulse Live Premium for an ad-free experience and AI Chart Analyst across Web & Android.',
  },
  'gold-direction': {
    titleAr: 'تخطَّ إعلانات الفيديو دائماً مع GoldPulse Live Premium',
    titleEn: 'Skip Video Ads Forever with GoldPulse Live Premium',
    descAr: 'وصول فوري لتحليل اتجاه الذهب بدون مشاهدة إعلانات + التحليل الفني + محلل الشارت AI.',
    descEn: 'Instant Gold Direction Analysis with zero ads, plus Technical Analysis & AI Chart Analyst.',
  },
  dashboard: {
    titleAr: 'GoldPulse Live Premium — تجربة كاملة بدون إعلانات',
    titleEn: 'GoldPulse Live Premium — Complete Ad-Free Experience',
    descAr: 'إزالة الإعلانات بالكامل + تحليل اتجاه الذهب + التحليل الفني + محلل الشارت بالذكاء الاصطناعي بحساب واحد.',
    descEn: 'Zero ads across Web & Android + Gold Direction + Technical Analysis + AI Chart Analyst in one account.',
  },
};

export const PremiumUpgradeBanner: React.FC<PremiumUpgradeBannerProps> = ({
  context,
  onUpgradeClick,
  compact = false,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [isPremium, setIsPremium] = useState(
    () => Boolean(googlePlayBillingService.getCachedEntitlements()?.isPremium)
  );
  const [livePlayPrice, setLivePlayPrice] = useState<string | null>(() =>
    googlePlayBillingService.getFormattedPriceForSubscription('GoldPulse Live Premium', 'monthly')
  );

  useEffect(() => {
    const sync = () => {
      setIsPremium(Boolean(googlePlayBillingService.getCachedEntitlements()?.isPremium));
      setLivePlayPrice(
        googlePlayBillingService.getFormattedPriceForSubscription('GoldPulse Live Premium', 'monthly')
      );
    };
    sync();
    return googlePlayBillingService.subscribe(sync);
  }, []);

  // Automatically hide for active Premium members
  if (isPremium) return null;

  const copy = CONTEXT_COPY[context];
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;
  const priceLabel = livePlayPrice
    ? isAr
      ? `${livePlayPrice} / شهرياً`
      : `${livePlayPrice} / mo`
    : isAr
      ? '67.26 ج.م / $2.99 شهرياً'
      : '$2.99 / 67.26 EGP mo';

  const handleClick = () => {
    if (onUpgradeClick) {
      onUpgradeClick();
      return;
    }
    if (typeof window !== 'undefined') {
      const targetPath = isAr ? '/dashboard/subscription' : '/en/dashboard/subscription';
      window.history.pushState({}, '', targetPath);
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const surfaceCls = isLight
    ? 'bg-gradient-to-r from-[#FFFDF7] via-[#FBF4E4] to-[#FFFDF7] border-[#DFC994] text-[#171614]'
    : 'bg-gradient-to-r from-[#14120B] via-[#11100C] to-[#0B0B0E] border-[#C9A24B]/35 text-[#F5F6F8]';
  const mutedCls = isLight ? 'text-[#5A5448]' : 'text-[#A8ADB8]';

  if (compact) {
    return (
      <div
        dir={isAr ? 'rtl' : 'ltr'}
        data-testid={`premium-cta-${context}`}
        className={`flex flex-wrap items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 ${surfaceCls} ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <Gem className="w-4 h-4 text-[#C9A24B] shrink-0" />
          <span className="text-xs font-bold truncate">{isAr ? copy.titleAr : copy.titleEn}</span>
        </div>
        <button
          type="button"
          onClick={handleClick}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-[11px] transition cursor-pointer shrink-0"
        >
          <span>{isAr ? 'اكتشف Premium' : 'Go Premium'}</span>
          <span className="font-mono opacity-80">({priceLabel})</span>
          <ArrowIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      data-testid={`premium-cta-${context}`}
      className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm ${surfaceCls} ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 rounded-xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 flex items-center justify-center shrink-0">
          <Gem className="w-5 h-5 text-[#C9A24B]" />
        </div>
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs sm:text-sm font-black">
              {isAr ? copy.titleAr : copy.titleEn}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[10px] font-mono font-bold text-[#B0882C] dark:text-[#DFBE6F]">
              {priceLabel}
            </span>
          </div>
          <p className={`text-xs leading-relaxed ${mutedCls}`}>
            {isAr ? copy.descAr : copy.descEn}
          </p>
          <div className={`flex flex-wrap items-center gap-x-3 gap-y-1 pt-0.5 text-[11px] font-semibold ${mutedCls}`}>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#C9A24B]" />
              {isAr ? 'بدون إعلانات' : 'Ad-Free'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#C9A24B]" />
              {isAr ? 'تحليل اتجاه الذهب' : 'Gold Direction'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#C9A24B]" />
              {isAr ? 'التحليل الفني' : 'Technical Analysis'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CheckCircle2 className="w-3 h-3 text-[#C9A24B]" />
              {isAr ? 'محلل الشارت AI' : 'AI Chart Analyst'}
            </span>
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={handleClick}
        className="w-full sm:w-auto shrink-0 min-h-[42px] px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs inline-flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <span>{isAr ? 'اشترك في GoldPulse Live Premium' : 'Upgrade to Premium'}</span>
        <ArrowIcon className="w-4 h-4 shrink-0" />
      </button>
    </div>
  );
};

export default PremiumUpgradeBanner;
