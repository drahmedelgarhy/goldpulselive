import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clapperboard, Coins, Lock, RefreshCw, ShieldCheck, Sparkles } from 'lucide-react';
import { admobService, type RewardUiPhase, type RewardedVideoStatus } from '../../services/admobService';
import { authService } from '../../services/authService';
import { useAppConfig, useTheme } from '../../providers/AppConfigProvider';

interface RewardedTokenCardProps {
  onOpenAuth?: (mode: 'login' | 'register') => void;
  compact?: boolean;
  className?: string;
}

export const RewardedTokenCard: React.FC<RewardedTokenCardProps> = ({
  onOpenAuth,
  compact = false,
  className = '',
}) => {
  const { language } = useAppConfig();
  const { resolvedTheme } = useTheme();
  const isAr = language === 'ar';
  const isLight = resolvedTheme === 'light';

  const [isNativeSupported] = useState<boolean>(() => admobService.isSupportedNative());
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(() => authService.isLoggedIn());
  const [status, setStatus] = useState<RewardedVideoStatus>(() => admobService.getCachedRewardStatus());
  const [isWatching, setIsWatching] = useState<boolean>(() => admobService.isRewardLoading());
  const [uiState, setUiState] = useState<{
    phase: RewardUiPhase;
    statusMessage: string | null;
    canRetryVerification: boolean;
  }>(() => admobService.getRewardUiState());
  const [isRetryingVerify, setIsRetryingVerify] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'warn' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!isNativeSupported) return;

    const syncAll = () => {
      setIsLoggedIn(authService.isLoggedIn());
      setStatus(admobService.getCachedRewardStatus());
      setIsWatching(admobService.isRewardLoading());
      const nextUi = admobService.getRewardUiState();
      setUiState(nextUi);
      if (nextUi.statusMessage) {
        setFeedback({
          kind:
            nextUi.phase === 'verified'
              ? 'success'
              : nextUi.phase === 'verifying_reward' ||
                  nextUi.phase === 'pending_background_verify' ||
                  nextUi.phase === 'retry_needed'
                ? 'warn'
                : nextUi.phase === 'failed'
                  ? 'error'
                  : 'warn',
          text: nextUi.statusMessage,
        });
      }
    };

    syncAll();
    void admobService.fetchRewardStatus();
    const unsubAd = admobService.subscribe(syncAll);
    const unsubAuth = authService.subscribe(() => {
      setIsLoggedIn(authService.isLoggedIn());
      void admobService.fetchRewardStatus();
    });

    return () => {
      unsubAd();
      unsubAuth();
    };
  }, [isNativeSupported]);

  useEffect(() => {
    if (!isNativeSupported || !isLoggedIn || !status.canWatchNow || isWatching) return;
    void admobService.preloadRewardedIfEligible();
  }, [isNativeSupported, isLoggedIn, status.canWatchNow, isWatching]);

  useEffect(() => {
    if (!isNativeSupported || !isLoggedIn || status.cooldownRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      setStatus((prev) => {
        if (prev.cooldownRemainingSec <= 1) {
          void admobService.fetchRewardStatus();
          return { ...prev, cooldownRemainingSec: 0, canWatchNow: true };
        }
        return { ...prev, cooldownRemainingSec: prev.cooldownRemainingSec - 1 };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isNativeSupported, isLoggedIn, status.cooldownRemainingSec > 0]);

  if (!isNativeSupported) return null;

  const completed = Math.max(0, Math.min(5, status.completedInCycle || 0));

  const handleWatch = async () => {
    setFeedback(null);
    if (!authService.isLoggedIn()) {
      onOpenAuth?.('login');
      return;
    }
    const res = await admobService.watchRewardedVideoForToken();
    if (res.progress) setStatus(res.progress);
    setFeedback({
      kind: res.verified ? 'success' : res.completed ? 'warn' : 'error',
      text: res.message,
    });
  };

  const handleRetryVerification = async () => {
    if (isRetryingVerify || isWatching) return;
    setIsRetryingVerify(true);
    try {
      const res = await admobService.retryPendingRewardVerification();
      if (res.progress) setStatus(res.progress);
      setFeedback({
        kind: res.verified ? 'success' : res.pendingSsv ? 'warn' : 'error',
        text: res.message,
      });
    } finally {
      setIsRetryingVerify(false);
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className={`rounded-2xl border transition-colors ${
        compact ? 'p-3.5' : 'p-4 sm:p-5'
      } ${
        isLight
          ? 'bg-gradient-to-br from-[#FFFDF9] to-[#F7EEDB] border-[#DFC99B] text-[#171614]'
          : 'bg-gradient-to-br from-[#0E0E13] to-[#08080B] border-[#C9A24B]/40 text-[#F5F6F8]'
      } ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-xl bg-[#C9A24B]/18 border border-[#C9A24B]/45 flex items-center justify-center text-[#C9A24B] shrink-0">
              <Clapperboard className="w-4 h-4" />
            </span>
            <h4 className="text-xs sm:text-sm font-black">
              {isAr
                ? 'شاهد 5 فيديوهات مكتملة = 1 توكن لتحليل الشارت'
                : 'Watch 5 Completed Videos = 1 Chart Analysis Token'}
            </h4>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            <span className={isLight ? 'text-[#6E4E10]' : 'text-[#DFBE6F]'}>
              {isAr
                ? `التقدم الحالي: ${completed} من 5`
                : `Progress: ${completed} / 5 completed`}
            </span>
            <span className="opacity-45">•</span>
            <span className="inline-flex items-center gap-1 opacity-80">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              {isAr ? 'تحقق آمن من الخادم (SSV)' : 'Server-Verified (SSV)'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleWatch()}
          disabled={isWatching || (isLoggedIn && status.cooldownRemainingSec > 0)}
          className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] disabled:opacity-55 text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-md transition cursor-pointer shrink-0"
        >
          {!isLoggedIn ? (
            <>
              <Lock className="w-3.5 h-3.5" />
              <span>{isAr ? 'سجّل الدخول لكسب توكن مجاني' : 'Sign in to earn free token'}</span>
            </>
          ) : isWatching ? (
            <>
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              <span>
                {uiState.phase === 'verifying_reward'
                  ? isAr
                    ? 'جاري التحقق...'
                    : 'Verifying...'
                  : isAr
                    ? 'جارٍ تشغيل الفيديو...'
                    : 'Loading video...'}
              </span>
            </>
          ) : status.cooldownRemainingSec > 0 ? (
            <span>
              {isAr
                ? `انتظر ${status.cooldownRemainingSec}ث`
                : `Wait ${status.cooldownRemainingSec}s`}
            </span>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              <span>{isAr ? 'شاهد إعلان (+1/5)' : 'Watch Ad (+1/5)'}</span>
            </>
          )}
        </button>
      </div>

      {/* 5-Step Segmented Bar */}
      <div className="grid grid-cols-5 gap-1.5 mt-3" aria-label={`${completed}/5`}>
        {[0, 1, 2, 3, 4].map((idx) => {
          const filled = idx < completed;
          return (
            <div
              key={idx}
              className={`h-2 rounded-full transition-all ${
                filled
                  ? 'bg-gradient-to-r from-[#C9A24B] to-[#E6CE8A] shadow-[0_0_8px_rgba(201,162,75,0.45)]'
                  : isLight
                  ? 'bg-[#E5DAC2]'
                  : 'bg-white/10'
              }`}
            />
          );
        })}
      </div>

      {status.totalTokensEarned > 0 && (
        <div className="mt-2 flex items-center gap-1.5 text-[10.5px] font-bold opacity-80">
          <Coins className="w-3.5 h-3.5 text-[#C9A24B]" />
          <span>
            {isAr
              ? `إجمالي التوكنز المكتسبة من المشاهدة: ${status.totalTokensEarned}`
              : `Total tokens earned from rewarded ads: ${status.totalTokensEarned}`}
          </span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          data-testid="rewarded-feedback-banner"
          className={`mt-2.5 rounded-xl px-3 py-2 text-[11px] font-bold border flex flex-wrap items-center justify-between gap-2 ${
            feedback.kind === 'success'
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-500 dark:text-emerald-400'
              : feedback.kind === 'warn'
              ? 'bg-[#C9A24B]/12 border-[#C9A24B]/40 text-[#9A721C] dark:text-[#DFBE6F]'
              : 'bg-rose-500/12 border-rose-500/35 text-rose-500 dark:text-rose-400'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {feedback.kind === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : uiState.phase === 'verifying_reward' || uiState.phase === 'pending_background_verify' ? (
              <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" />
            ) : null}
            <span>{feedback.text}</span>
          </span>

          {uiState.canRetryVerification && (
            <button
              type="button"
              onClick={() => void handleRetryVerification()}
              disabled={isRetryingVerify}
              data-testid="rewarded-retry-verify-btn"
              className="px-2.5 py-1 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-[10.5px] font-black inline-flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-60"
            >
              <RefreshCw className={`w-3 h-3 ${isRetryingVerify ? 'animate-spin' : ''}`} />
              <span>{isAr ? 'إعادة التحقق' : 'Retry Verification'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
