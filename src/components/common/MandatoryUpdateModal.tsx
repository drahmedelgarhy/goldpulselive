import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { App as CapacitorApp } from '@capacitor/app';
import { RefreshCw, ShieldAlert, ExternalLink, WifiOff, CheckCircle2 } from 'lucide-react';
import type { MandatoryVersionGateState } from '../../services/versionGateService';

interface MandatoryUpdateModalProps {
  state: MandatoryVersionGateState;
  language: string;
  onUpdateNow: () => void;
  onRecheck: () => void;
}

export const MandatoryUpdateModal: React.FC<MandatoryUpdateModalProps> = ({
  state,
  language,
  onUpdateNow,
  onRecheck,
}) => {
  const isAr = language === 'ar';

  useEffect(() => {
    if (!state.locked || typeof window === 'undefined') return;

    // Trap browser/WebView history & Escape key so user cannot dismiss or navigate behind the gate
    const pushGuardState = () => {
      try {
        window.history.pushState({ gpMandatoryUpdateLock: true }, '', window.location.href);
      } catch {
        // ignore history error
      }
    };
    pushGuardState();

    const handlePopState = () => {
      pushGuardState();
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener('popstate', handlePopState);
    window.addEventListener('keydown', handleKeyDown, true);

    const backSub = CapacitorApp.addListener('backButton', () => {
      // Consume Android hardware/gesture Back completely while mandatory update gate is active
    });

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = prevOverflow;
      void backSub.then((h) => h.remove()).catch(() => undefined);
    };
  }, [state.locked]);

  if (!state.locked || typeof document === 'undefined') return null;

  const content = (
    <div
      data-testid="mandatory-update-lock-screen"
      data-gp-overlay="true"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="gp-mandatory-update-title"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[2147483600] bg-[#050506] text-[#F5F6F8] flex flex-col items-center justify-center px-5 py-8 select-none overflow-y-auto"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#0D0E13] border border-[#C9A24B]/45 p-6 sm:p-7 shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-5 text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/50 flex items-center justify-center text-[#DFBE6F] shadow-inner">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div className="space-y-2">
          <span className="inline-block px-3 py-1 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#DFBE6F] text-[11px] font-black tracking-wide">
            {isAr ? 'تحديث إلزامي مطلوب' : 'MANDATORY UPDATE REQUIRED'}
          </span>
          <h1 id="gp-mandatory-update-title" className="text-xl sm:text-2xl font-black text-white leading-snug">
            {isAr ? 'يرجى تحديث تطبيق نبض الذهب مباشر للمتابعة' : 'Please Update GoldPulse Live to Continue'}
          </h1>
          <p className="text-xs sm:text-sm text-[#B8BDC7] leading-relaxed">
            {isAr ? state.messageAr : state.messageEn}
          </p>
        </div>

        {/* Version Comparison Badges */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[11px] text-[#8A8F99]">
              {isAr ? 'إصدارك الحالي' : 'Installed Version'}
            </div>
            <div className="text-sm font-mono font-black text-rose-300 mt-0.5" dir="ltr">
              {state.currentVersionName
                ? `v${state.currentVersionName} (${state.currentVersionCode})`
                : `Build #${state.currentVersionCode || '?'}`}
            </div>
          </div>
          <div className="p-3 rounded-2xl bg-[#C9A24B]/10 border border-[#C9A24B]/35">
            <div className="text-[11px] text-[#DFBE6F]">
              {isAr ? 'الإصدار المطلوب' : 'Required Version'}
            </div>
            <div className="text-sm font-mono font-black text-emerald-300 mt-0.5" dir="ltr">
              {`v${state.latestVersionName || '1.8.5'} (${state.minSupportedVersionCode}+)`}
            </div>
          </div>
        </div>

        {/* Offline / Cancel Notice */}
        {state.isOffline && (
          <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-amber-200 text-xs flex items-center justify-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              {isAr
                ? 'لا يوجد اتصال بالإنترنت حالياً. يرجى الاتصال بالإنترنت ثم الضغط على زر التحديث.'
                : 'No internet connection detected. Please reconnect and tap Update Now.'}
            </span>
          </div>
        )}

        {/* Data & Subscription Safety Assurance */}
        <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-200 text-[11px] sm:text-xs flex items-center gap-2 text-start">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>
            {isAr
              ? 'حسابك وجلسة الدخول ومحفظتك واشتراكاتك محفوظة بالكامل ولن يُحذف منها أي شيء بعد التحديث.'
              : 'Your account, login session, portfolio, and subscriptions are 100% preserved across the update.'}
          </span>
        </div>

        {/* Action Buttons (Zero Skip/Close Option) */}
        <div className="space-y-2.5 pt-1">
          <button
            type="button"
            data-testid="mandatory-update-cta-btn"
            onClick={onUpdateNow}
            className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#DFBE6F] hover:brightness-105 active:scale-[0.99] text-[#050506] font-black text-sm flex items-center justify-center gap-2 shadow-xl cursor-pointer transition"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            <span>
              {isAr ? 'التحديث الآن من Google Play' : 'Update Now on Google Play'}
            </span>
          </button>

          <button
            type="button"
            data-testid="mandatory-update-recheck-btn"
            onClick={onRecheck}
            disabled={state.checking}
            className="w-full py-2.5 px-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-bold text-[#D1D5DB] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${state.checking ? 'animate-spin' : ''}`} />
            <span>
              {state.checking
                ? isAr
                  ? 'جاري التحقق من الإصدار...'
                  : 'Checking version...'
                : isAr
                ? 'إعادة التحقق بعد إتمام التحديث'
                : 'Re-check After Updating'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(content, document.body);
};
