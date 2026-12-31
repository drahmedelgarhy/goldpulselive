import React, { useEffect, useRef, useState } from 'react';
import { Briefcase, Crown, Play, X } from 'lucide-react';
import type { IosLang } from '../types';
import { showPortfolioRewardedGate } from '../native/bridges';

interface PortfolioRewardedGateModalProps {
  isOpen: boolean;
  lang: IosLang;
  onUnlocked: () => void;
  onCancel: () => void;
  onOpenPlusPaywall: () => void;
}

/**
 * Policy-Compliant Rewarded Interstitial Pre-Ad Prompt for Gold Portfolio Entry:
 * - Provides mandatory clear disclosure, visible 5-second countdown, and explicit Cancel button
 *   before presenting the Rewarded Interstitial ad (strictly required by AdMob Rewarded Interstitial Policy).
 * - Unlocks Portfolio for the entire session on ad completion, or immediately if no ad fills.
 */
export const PortfolioRewardedGateModal: React.FC<PortfolioRewardedGateModalProps> = ({
  isOpen,
  lang,
  onUnlocked,
  onCancel,
  onOpenPlusPaywall,
}) => {
  const isAr = lang === 'ar';
  const [countdown, setCountdown] = useState<number>(5);
  const [playing, setPlaying] = useState<boolean>(false);
  const [earlyCloseNotice, setEarlyCloseNotice] = useState<boolean>(false);
  const cancelledRef = useRef<boolean>(false);
  const runningRef = useRef<boolean>(false);

  const launchRewardedGate = async () => {
    if (runningRef.current || cancelledRef.current) return;
    runningRef.current = true;
    setPlaying(true);
    setEarlyCloseNotice(false);
    try {
      const outcome = await showPortfolioRewardedGate();
      if (cancelledRef.current) return;
      if (outcome.completed || outcome.noFillOrUnavailable || !outcome.shown) {
        onUnlocked();
        return;
      }
      setEarlyCloseNotice(true);
      setPlaying(false);
    } catch {
      if (!cancelledRef.current) {
        onUnlocked();
      }
    } finally {
      runningRef.current = false;
    }
  };

  useEffect(() => {
    if (!isOpen) {
      cancelledRef.current = true;
      runningRef.current = false;
      setCountdown(5);
      setPlaying(false);
      setEarlyCloseNotice(false);
      return;
    }

    cancelledRef.current = false;
    runningRef.current = false;
    setCountdown(5);
    setPlaying(false);
    setEarlyCloseNotice(false);

    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          window.clearInterval(interval);
          void launchRewardedGate();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      window.clearInterval(interval);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCancel = () => {
    cancelledRef.current = true;
    onCancel();
  };

  const handleOpenPlus = () => {
    cancelledRef.current = true;
    onCancel();
    onOpenPlusPaywall();
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm rounded-[26px] p-5 bg-[#0B0E14] text-white border border-[#D4AF37]/40 shadow-[0_20px_50px_rgba(0,0,0,0.75)] space-y-4 relative">
        <button
          type="button"
          onClick={handleCancel}
          aria-label={isAr ? 'إلغاء' : 'Cancel'}
          className="absolute top-4 end-4 w-8 h-8 rounded-full bg-white/8 border border-white/10 flex items-center justify-center text-[#94A3B8] hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex flex-col items-center text-center space-y-2.5 pt-1">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#161B26] to-[#0A0C11] border border-[#D4AF37]/45 flex items-center justify-center shadow-[0_8px_24px_rgba(212,175,55,0.22)]">
            <Briefcase className="w-6 h-6 text-[#F5D77F]" />
          </div>

          <h3 className="text-base font-black text-white">
            {isAr ? 'فتح المحفظة الذهبية الحية' : 'Unlock Live Gold Portfolio'}
          </h3>

          <p className="text-xs text-[#94A3B8] leading-relaxed">
            {earlyCloseNotice
              ? isAr
                ? 'تم إغلاق الإعلان قبل اكتماله. أكمل الإعلان القصير لفتح المحفظة طوال الجلسة أو أزل الإعلانات مع بلس.'
                : 'The ad closed early. Complete the short ad to unlock Portfolio for this session, or upgrade to Plus.'
              : isAr
              ? 'تُفتح محفظتك وحساب الأرباح والخسائر اللحظي طوال الجلسة بعد إعلان قصير مدعوم.'
              : 'Unlock your live Gold Portfolio & real-time profit tracking for this session after a short sponsored ad.'}
          </p>

          {!earlyCloseNotice && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D4AF37]/14 border border-[#D4AF37]/35 text-[11px] font-extrabold text-[#F5D77F]">
              <span>
                {playing
                  ? isAr
                    ? 'جاري تجهيز الإعلان...'
                    : 'Preparing short ad...'
                  : isAr
                  ? `يبدأ الإعلان تلقائياً خلال ${countdown} ثوانٍ`
                  : `Ad starts automatically in ${countdown}s`}
              </span>
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <button
            type="button"
            disabled={playing}
            onClick={() => void launchRewardedGate()}
            className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#F6DC8B] via-[#D4AF37] to-[#A57A14] text-[#0B0802] text-xs font-black flex items-center justify-center gap-2 shadow-[0_6px_18px_rgba(212,175,55,0.28)] disabled:opacity-60"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>
              {earlyCloseNotice
                ? isAr
                  ? 'إعادة مشاهدة الإعلان وفتح المحفظة'
                  : 'Watch Short Ad & Open Portfolio'
                : isAr
                ? 'متابعة الآن للمحفظة (إعلان قصير)'
                : 'Continue to Portfolio Now'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleOpenPlus}
            className="w-full py-2.5 rounded-2xl bg-[#121722] border border-[#D4AF37]/35 text-[#F5D77F] text-xs font-extrabold flex items-center justify-center gap-1.5"
          >
            <Crown className="w-3.5 h-3.5" />
            <span>
              {isAr ? 'إزالة جميع الإعلانات مع بلس ($1.99)' : 'Remove All Ads with Plus ($1.99)'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCancel}
            className="w-full py-2 rounded-xl text-[11.5px] font-bold text-[#94A3B8] hover:text-white"
          >
            {isAr ? 'إلغاء والبقاء في الصفحة الحالية' : 'Cancel & Stay on Current Screen'}
          </button>
        </div>
      </div>
    </div>
  );
};
