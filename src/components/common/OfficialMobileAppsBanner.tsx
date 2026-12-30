import React, { useMemo } from 'react';
import { Capacitor } from '@capacitor/core';
import { Bell, ShieldCheck, Smartphone, Sparkles } from 'lucide-react';
import { APP_CONFIG } from '../../config/appConfig';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { aiVisibilityAnalytics } from '../../services/aiVisibilityAnalyticsService';
import { ga4Service } from '../../services/ga4Service';
import { AppStoreBadge, GooglePlayBadge } from './StoreBadges';

interface OfficialMobileAppsBannerProps {
  onOpenAppPage?: () => void;
  placement?: string;
}

export const OfficialMobileAppsBanner: React.FC<OfficialMobileAppsBannerProps> = React.memo(
  ({ onOpenAppPage, placement = 'home_official_apps_banner' }) => {
    const { language, resolvedTheme } = useAppConfig();
    const isAr = language === 'ar';
    const isLight = resolvedTheme === 'light';

    if (Capacitor.isNativePlatform()) {
      return null;
    }

    const preferIosFirst = useMemo(() => {
      if (typeof navigator === 'undefined') return true;
      const ua = navigator.userAgent || '';
      if (/android/i.test(ua)) return false;
      return true;
    }, []);

    const iosUrl = APP_CONFIG.APPLE_APP_STORE_URL;
    const androidUrl = APP_CONFIG.GOOGLE_PLAY_URL;

    const handleIosClick = () => {
      ga4Service.trackEvent('app_store_click', { placement, store: 'apple_app_store' });
      aiVisibilityAnalytics.trackStoreClick('app_store', iosUrl, placement);
    };

    const handleAndroidClick = () => {
      ga4Service.trackGooglePlayClick(placement, typeof window !== 'undefined' ? window.location.pathname : '/');
      aiVisibilityAnalytics.trackStoreClick('google_play', androidUrl, placement);
    };

    const appStoreButton = (
      <AppStoreBadge
        key="ios"
        href={iosUrl}
        onClick={handleIosClick}
        className="justify-center min-w-[162px] py-2.5 px-4 !rounded-xl border-[#D4AF37]/40 shadow-sm"
      />
    );

    const googlePlayButton = (
      <GooglePlayBadge
        key="android"
        href={androidUrl}
        onClick={handleAndroidClick}
        className="justify-center min-w-[162px] py-2.5 px-4 !rounded-xl shadow-sm"
      />
    );

    return (
      <section
        aria-label={isAr ? 'تحميل تطبيق نبض الذهب مباشر الرسمي' : 'Download Official GoldPulse Live App'}
        className={`tv-card p-3.5 sm:p-4 transition-colors ${
          isLight
            ? 'bg-gradient-to-l from-[#FFFDF7] via-white to-[#F8FAFC] border-[#E0E3EB]'
            : 'bg-gradient-to-l from-[#181C27] via-[#131722] to-[#11151F] border-[#2A2E39]'
        }`}
      >
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          {/* App Identity & Value Proposition */}
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <div className="w-12 h-12 sm:w-13 sm:h-13 rounded-2xl bg-[#0B0E11] border border-[#D4AF37]/45 p-1.5 flex items-center justify-center shrink-0 shadow-md">
              <img
                src="/brand/goldpulselive-emblem.svg"
                alt={isAr ? 'تطبيق نبض الذهب مباشر' : 'GoldPulse Live App'}
                width={40}
                height={40}
                className="w-9 h-9 object-contain"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-extrabold bg-[#089981]/12 text-[#089981] dark:text-[#26A69A] border border-[#089981]/25">
                  <Sparkles className="w-3 h-3 shrink-0" />
                  <span>
                    {isAr ? 'متاح رسمياً على App Store و Google Play' : 'Now Official on App Store & Google Play'}
                  </span>
                </span>
              </div>

              <h2 className="text-sm sm:text-[15px] font-black text-[#131722] dark:text-[#F8FAFC] leading-snug">
                {isAr
                  ? 'حمّل تطبيق نبض الذهب مباشر للآيفون والأندرويد مجاناً'
                  : 'Download Gold Pulse Live for iPhone, iPad & Android'}
              </h2>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold text-[#5D606B] dark:text-[#94A3B8]">
                <span className="inline-flex items-center gap-1">
                  <Smartphone className="w-3.5 h-3.5 text-[#089981] shrink-0" />
                  <span>{isAr ? 'ودجت الشاشة الرئيسية للأسعار' : 'Live Home Screen Widgets'}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <Bell className="w-3.5 h-3.5 text-[#B5891E] dark:text-[#F1CF66] shrink-0" />
                  <span>{isAr ? 'تنبيهات لحظية لعيار 21 والأونصة' : 'Instant Price Alerts'}</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#089981] shrink-0" />
                  <span>{isAr ? 'محفظة ذهب محمية بـ Face ID' : 'Face ID Protected Portfolio'}</span>
                </span>
                {onOpenAppPage && (
                  <button
                    type="button"
                    onClick={onOpenAppPage}
                    className="text-[11.5px] font-extrabold text-[#9A6B0E] dark:text-[#F1CF66] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    {isAr ? 'تفاصيل التطبيق ←' : 'App Details →'}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Official Store Badges */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            {preferIosFirst ? (
              <>
                {appStoreButton}
                {googlePlayButton}
              </>
            ) : (
              <>
                {googlePlayButton}
                {appStoreButton}
              </>
            )}
          </div>
        </div>
      </section>
    );
  }
);

OfficialMobileAppsBanner.displayName = 'OfficialMobileAppsBanner';
export default OfficialMobileAppsBanner;
