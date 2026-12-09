import React, { useState, useEffect } from 'react';
import { Bell, X, CheckCircle2, ShieldCheck, Zap } from 'lucide-react';
import { pushNotificationService } from '../../services/pushNotificationService';
import { authService } from '../../services/authService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { consentManagerService } from '../../services/consentManagerService';
import { safeGetLocalStorage, safeSetLocalStorage } from '../../utils/safeStorage';
import { useLanguage } from '../../providers/AppConfigProvider';

export const PushNotificationPrompt: React.FC = () => {
  const { language } = useLanguage();
  const isAr = language === 'ar';
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [permissionState, setPermissionState] = useState<NotificationPermission>('default');
  const [consentDecided, setConsentDecided] = useState<boolean>(() => {
    const s = consentManagerService.getState();
    return Boolean(s.decided || consentManagerService.isExternalCmpActive());
  });

  useEffect(() => {
    const unsub = consentManagerService.subscribe(() => {
      const s = consentManagerService.getState();
      setConsentDecided(Boolean(s.decided || consentManagerService.isExternalCmpActive()));
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (nativeMobileService.isNativeCapacitor()) return;
    if (!consentDecided) {
      setIsOpen(false);
      return;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) return;

    const currentPerm = Notification.permission;
    setPermissionState(currentPerm);

    // If user already granted browser notifications earlier, silently ensure their real VAPID PushSubscription is synced
    if (currentPerm === 'granted') {
      void pushNotificationService.ensureWebPushSubscriptionIfGranted();
      return;
    }

    // If default, check if user dismissed prompt recently — only after Consent Banner is resolved (zero stacking overlap)
    if (currentPerm === 'default') {
      const lastDismissed = safeGetLocalStorage('goldpulse_push_prompt_dismissed');
      if (!lastDismissed || Date.now() - parseInt(lastDismissed, 10) > 86400000 * 3) {
        const timer = setTimeout(() => {
          setIsOpen(true);
        }, 2500);
        return () => clearTimeout(timer);
      }
    }
  }, [consentDecided]);

  const handleEnablePush = async () => {
    setIsSubmitting(true);
    try {
      const granted = await pushNotificationService.requestWebNotificationPermission();
      if (granted) {
        const user = authService.getCurrentUser();
        // Register token / push subscription with backend
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user?.id || 'guest_' + Date.now(),
            userEmail: user?.email || 'guest@goldpulselive.com',
            membershipTier: user?.membershipPlan || user?.role || 'free',
            userAgent: navigator.userAgent,
            browser: detectBrowser(),
            device: /Mobi|Android/i.test(navigator.userAgent) ? 'mobile' : 'desktop',
            os: detectOS()
          })
        });
        setIsOpen(false);
      } else {
        setPermissionState(Notification.permission);
      }
    } catch (e) {
      console.error('Error enabling push:', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDismiss = () => {
    safeSetLocalStorage('goldpulse_push_prompt_dismissed', Date.now().toString());
    setIsOpen(false);
  };

  if (!isOpen || permissionState === 'granted') return null;

  return (
    <div
      data-gp-overlay="true"
      style={{
        bottom: 'calc(var(--gp-bottom-nav-total-height, calc(90px + var(--gp-safe-bottom, 0px))) + var(--gp-sticky-ad-height, 0px) + 10px)',
      }}
      className="fixed left-3 right-3 sm:left-5 sm:right-auto sm:max-w-sm z-[65] bg-[#0B0B0F] rounded-2xl p-3.5 sm:p-4 border border-[#C9A24B]/40 shadow-2xl animate-in fade-in slide-in-from-bottom-5 duration-300"
    >
      <button
        onClick={handleDismiss}
        aria-label={isAr ? 'إغلاق' : 'Close'}
        className="absolute top-2.5 left-2.5 p-1 text-[#8A8F99] hover:text-[#F5F6F8] rounded-full transition-colors cursor-pointer"
      >
        <X className="w-4 h-4" />
      </button>

      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-[#C9A24B] flex items-center justify-center text-[#050506] shrink-0 shadow-sm">
          <Bell className="w-5 h-5" />
        </div>

        <div className="flex-1 pr-1">
          <div className="flex items-center gap-1.5 mb-0.5">
            <span className="px-1.5 py-0.5 rounded-md bg-[#111217] border border-[#C9A24B]/30 text-[#D4D7DE] text-[9.5px] font-black uppercase tracking-wider">
              {isAr ? 'تنبيهات لحظية' : 'Live Alerts'}
            </span>
            <span className="text-[9.5px] text-[#B0B5BF] font-bold flex items-center gap-1">
              <Zap className="w-3 h-3" /> {isAr ? 'بدون إزعاج' : 'No Spam'}
            </span>
          </div>

          <h4 className="font-black text-xs sm:text-sm text-[#F5F6F8] leading-snug">
            {isAr ? 'تفعيل إشعارات توصيات الذهب والأخبار' : 'Enable Gold Signals & News Alerts'}
          </h4>

          <p className="text-[11px] text-[#8A8F99] mt-1 leading-snug">
            {isAr
              ? 'تنبيهات فورية عند تغير أسعار الذهب الفورية أو صدور توصيات تداول جديدة.'
              : 'Instant alerts when live gold prices move or new trading signals arrive.'}
          </p>
        </div>
      </div>

      <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center gap-2">
        <button
          onClick={handleEnablePush}
          disabled={isSubmitting}
          className="flex-1 py-2 px-3 bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
        >
          {isSubmitting ? (
            <div className="w-4 h-4 border-2 border-[#050506] border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'تفعيل الإشعارات الآن' : 'Enable Notifications'}</span>
            </>
          )}
        </button>

        <button
          onClick={handleDismiss}
          className="px-3 py-2 bg-[#111217] hover:bg-[#171820] text-[#D4D7DE] border border-white/10 font-bold text-xs rounded-xl transition-colors cursor-pointer"
        >
          {isAr ? 'لاحقاً' : 'Later'}
        </button>
      </div>
    </div>
  );
};

function detectBrowser(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  if (ua.includes('Firefox')) return 'Firefox';
  if (ua.includes('SamsungBrowser')) return 'Samsung Internet';
  if (ua.includes('Opera') || ua.includes('OPR')) return 'Opera';
  if (ua.includes('Trident')) return 'Internet Explorer';
  if (ua.includes('Edge') || ua.includes('Edg')) return 'Edge';
  if (ua.includes('Chrome')) return 'Chrome';
  if (ua.includes('Safari')) return 'Safari';
  return 'Browser';
}

function detectOS(): string {
  if (typeof navigator === 'undefined') return 'Unknown';
  const ua = navigator.userAgent;
  if (ua.includes('Win')) return 'Windows';
  if (ua.includes('Mac')) return 'macOS';
  if (ua.includes('Android')) return 'Android';
  if (ua.includes('Linux')) return 'Linux';
  if (ua.includes('iPhone') || ua.includes('iPad')) return 'iOS';
  return 'OS';
}
