import React, { useState, useEffect } from 'react';
import { Download, AlertCircle, CheckCircle2, Monitor, Smartphone, Globe, Shield, ExternalLink, Clock } from 'lucide-react';
import { appSettingsService, AppLinksSettings } from '../../services/appSettingsService';
import { aiVisibilityAnalytics } from '../../services/aiVisibilityAnalyticsService';
import { AppStoreBadge, GooglePlayBadge } from './StoreBadges';

interface AppDownloadSectionProps {
  title?: string;
  subtitle?: string;
  showTitle?: boolean;
  className?: string;
}

export const AppDownloadSection: React.FC<AppDownloadSectionProps> = ({
  title = 'تطبيقات GoldPulse Live لجميع المنصات',
  subtitle = 'حمّل التطبيق الرسمي المباشر على جميع أجهزة الكمبيوتر والهواتف الذكية لمتابعة حركة السوق والتحليل الفني بالذكاء الاصطناعي لحظياً',
  showTitle = true,
  className = '',
}) => {
  const [settings, setSettings] = useState<AppLinksSettings>(() => appSettingsService.getSettings());
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    const unsub = appSettingsService.subscribe(() => {
      setSettings(appSettingsService.getSettings());
    });
    return () => unsub();
  }, []);

  const showSoonToast = (platformName: string) => {
    setToastMessage(`تطبيق ${platformName} سيتوفر قريباً.`);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleDownload = (url: string | undefined, enabled: boolean | undefined, platformName: string) => {
    if (enabled && url && url.trim() !== '' && url !== '#') {
      window.open(url, '_blank', 'noopener,noreferrer');
    } else {
      showSoonToast(platformName);
    }
  };

  return (
    <div className={`space-y-6 sm:space-y-8 animate-fadeIn ${className}`}>
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/50 text-[#F5F6F8] font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      {showTitle && (
        <div className="text-center space-y-3 max-w-3xl mx-auto px-4">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black">
            <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
            <span>التطبيق الرسمي الموحد</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#F5F6F8] tracking-tight">
            {title}
          </h2>
          <p className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed font-medium">
            {subtitle}
          </p>
        </div>
      )}

      {/* 4 Platform Grid: Responsive Desktop (4 cols), Tablet (2 cols), Mobile (1 col) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">

        {/* CARD 1: Windows Desktop */}
        <div className="group relative p-6 rounded-3xl goldprice-panel hover:border-[#C9A24B]/60 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-5">
          {/* Top Badge (Coming Soon if disabled/no url) */}
          {(!settings.windowsEnabled || !settings.windowsUrl) && (
            <div className="absolute top-4 left-4 px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-[10px]">
              Coming Soon | قريباً
            </div>
          )}

          <div className="space-y-4">
            {/* Header / Official Windows Logo */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8] group-hover:scale-110 transition-transform duration-300 shadow-md">
                {/* Official Windows Logo SVG */}
                <svg className="w-6 h-6 fill-current" viewBox="0 0 88 88" aria-hidden="true">
                  <path d="M0 12.402l35.687-4.858v34.708H0V12.402zm0 63.196l35.687 4.859V45.75H0v29.848zM40.548 6.843L88 0v42.252H40.548V6.843zm0 74.314L88 88V45.75H40.548v35.407z" />
                </svg>
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors">
                  Download for Windows
                </h3>
                <span className="text-[11px] font-medium text-[#8A8F99] block">نظام ويندوز (.exe)</span>
              </div>
            </div>

            <p className="text-xs text-[#D4D7DE] leading-relaxed line-clamp-3">
              تطبيق سطح المكتب السريع بنظام التنبيهات الصوتية المباشرة والشارتات اللحظية بدون تأخير.
            </p>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/10">
            {/* Download Button */}
            {settings.windowsEnabled && settings.windowsUrl ? (
              <button
                type="button"
                onClick={() => handleDownload(settings.windowsUrl, settings.windowsEnabled, 'Windows')}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-all duration-200 cursor-pointer active:scale-98"
              >
                <Download className="w-4 h-4" />
                <span>تحميل لنظام Windows</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleDownload(settings.windowsUrl, false, 'Windows')}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#141418] hover:bg-[#17171D] text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-2 border border-white/15 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[#8A8F99]" />
                <span>قريباً - Windows</span>
              </button>
            )}

            {/* Version Info */}
            <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
              <span>آخر إصدار:</span>
              <span className="font-bold text-[#F5F6F8]">Windows {settings.windowsVersion || 'v1.0.0'}</span>
            </div>
          </div>
        </div>

        {/* CARD 2: macOS Desktop */}
        <div className="group relative p-6 rounded-3xl goldprice-panel hover:border-[#C9A24B]/60 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-5">
          {(!settings.macEnabled || !settings.macUrl) && (
            <div className="absolute top-4 left-4 px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-[10px]">
              Coming Soon | قريباً
            </div>
          )}

          <div className="space-y-4">
            {/* Header / Official Apple Logo */}
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8] group-hover:scale-110 transition-transform duration-300 shadow-md">
                {/* Official Apple Logo SVG */}
                <svg className="w-6 h-6 fill-current text-[#F5F6F8]" viewBox="0 0 170 170" aria-hidden="true">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.13-1.9-14.38-6.08-3.37-2.73-7.23-7.39-11.59-13.98-6.84-10.22-12.28-21.73-16.32-34.52-4.04-12.79-6.06-24.62-6.06-35.49 0-14.74 3.82-26.78 11.45-36.12 7.63-9.34 17.13-14.11 28.51-14.31 4.23 0 9.25 1.15 15.06 3.46 5.81 2.31 9.75 3.46 11.82 3.46 1.83 0 5.88-1.2 12.16-3.6 6.28-2.4 11.19-3.52 14.73-3.35 10.89.52 19.82 4.41 26.8 11.67-9.67 5.85-14.38 13.97-14.13 24.36.26 10.26 4.4 18.57 12.42 24.93 3.65 2.9 7.76 4.96 12.33 6.18-2.61 7.64-6.06 15.22-10.35 22.75zM119.22 31.84c0-6.93 2.51-13.43 7.54-19.5 5.03-6.07 11.23-9.87 18.6-11.4 0.26 1.05.39 1.97.39 2.76 0 6.81-2.58 13.31-7.74 19.5-5.16 6.19-11.4 9.94-18.72 11.25-0.07-.86-0.07-1.73-0.07-2.61z" />
                </svg>
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors">
                  Download for macOS
                </h3>
                <span className="text-[11px] font-medium text-[#8A8F99] block">نظام ماك (.dmg)</span>
              </div>
            </div>

            <p className="text-xs text-[#D4D7DE] leading-relaxed line-clamp-3">
              تطبيق أبل الماك السلس والمخصص لأجهزة Mac لمتابعة تحليلات الذهب وإشارات التداول.
            </p>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/10">
            {settings.macEnabled && settings.macUrl ? (
              <button
                type="button"
                onClick={() => handleDownload(settings.macUrl, settings.macEnabled, 'macOS')}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition-all duration-200 cursor-pointer active:scale-98"
              >
                <Download className="w-4 h-4" />
                <span>تحميل لنظام macOS</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleDownload(settings.macUrl, false, 'macOS')}
                className="w-full py-2.5 px-4 rounded-2xl bg-[#141418] hover:bg-[#17171D] text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-2 border border-white/15 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[#8A8F99]" />
                <span>قريباً - macOS</span>
              </button>
            )}

            <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
              <span>آخر إصدار:</span>
              <span className="font-bold text-[#F5F6F8]">macOS {settings.macVersion || 'v1.0.0'}</span>
            </div>
          </div>
        </div>

        {/* CARD 3: Android / Google Play */}
        <div className="group relative p-6 rounded-3xl goldprice-panel hover:border-[#C9A24B]/60 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-5">
          {(!settings.androidEnabled || !settings.androidUrl) && (
            <div className="absolute top-4 left-4 px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-[10px]">
              Coming Soon | قريباً
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8] group-hover:scale-110 transition-transform duration-300 shadow-md">
                {/* Official Google Play Icon */}
                <svg className="w-6 h-6 shrink-0" viewBox="0 0 512 512" aria-hidden="true">
                  <path fill="#41A5EE" d="M380.9 243.6L79.4 12.3C71.3 6.6 61.3 5 51.8 8.2l249.7 249.7 79.4-14.3z" />
                  <path fill="#00E676" d="M380.9 268.4l-79.4-14.3L51.8 503.8c9.5 3.2 19.5 1.6 27.6-4.1l301.5-231.3z" />
                  <path fill="#FFD600" d="M466.8 238.1l-85.9 17.9 85.9 17.9c13.7 2.8 25.2-7.8 25.2-21.8 0-14-11.5-24.6-25.2-21.8z" />
                  <path fill="#FF3D00" d="M51.8 8.2C38 12.8 28.2 25.7 28.2 41v430c0 15.3 9.8 28.2 23.6 32.8l249.7-249.7L51.8 8.2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors">
                  Google Play
                </h3>
                <span className="text-[11px] font-medium text-[#8A8F99] block">تطبيق أندرويد</span>
              </div>
            </div>

            <p className="text-xs text-[#D4D7DE] leading-relaxed line-clamp-3">
              احصل على التطبيق الرسمي لأجهزة أندرويد من متجر Google Play مع التنبيهات الفورية.
            </p>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/10">
            {/* Official Badge Component */}
            <GooglePlayBadge
              href={settings.androidEnabled && settings.androidUrl ? settings.androidUrl : undefined}
              onClick={() => {
                if (settings.androidEnabled && settings.androidUrl) {
                  aiVisibilityAnalytics.trackStoreClick('google_play', settings.androidUrl, 'footer_download_section');
                } else {
                  showSoonToast('Android');
                }
              }}
              disabled={!settings.androidEnabled || !settings.androidUrl}
              className="w-full justify-center py-2"
            />

            <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
              <span>آخر إصدار:</span>
              <span className="font-bold text-[#F5F6F8]">Android {settings.androidVersion || 'v1.1.0'}</span>
            </div>
          </div>
        </div>

        {/* CARD 4: iOS / App Store */}
        <div className="group relative p-6 rounded-3xl goldprice-panel hover:border-[#C9A24B]/60 transition-all duration-300 hover:-translate-y-1 flex flex-col justify-between space-y-5">
          {(!settings.iosEnabled || !settings.iosUrl) && (
            <div className="absolute top-4 left-4 px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] font-bold text-[10px]">
              Coming Soon | قريباً
            </div>
          )}

          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8] group-hover:scale-110 transition-transform duration-300 shadow-md">
                <svg className="w-6 h-6 fill-current text-[#F5F6F8]" viewBox="0 0 170 170" aria-hidden="true">
                  <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.13-1.9-14.38-6.08-3.37-2.73-7.23-7.39-11.59-13.98-6.84-10.22-12.28-21.73-16.32-34.52-4.04-12.79-6.06-24.62-6.06-35.49 0-14.74 3.82-26.78 11.45-36.12 7.63-9.34 17.13-14.11 28.51-14.31 4.23 0 9.25 1.15 15.06 3.46 5.81 2.31 9.75 3.46 11.82 3.46 1.83 0 5.88-1.2 12.16-3.6 6.28-2.4 11.19-3.52 14.73-3.35 10.89.52 19.82 4.41 26.8 11.67-9.67 5.85-14.38 13.97-14.13 24.36.26 10.26 4.4 18.57 12.42 24.93 3.65 2.9 7.76 4.96 12.33 6.18-2.61 7.64-6.06 15.22-10.35 22.75zM119.22 31.84c0-6.93 2.51-13.43 7.54-19.5 5.03-6.07 11.23-9.87 18.6-11.4 0.26 1.05.39 1.97.39 2.76 0 6.81-2.58 13.31-7.74 19.5-5.16 6.19-11.4 9.94-18.72 11.25-0.07-.86-0.07-1.73-0.07-2.61z" />
                </svg>
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#F5F6F8] group-hover:text-[#D4D7DE] transition-colors">
                  App Store
                </h3>
                <span className="text-[11px] font-medium text-[#8A8F99] block">تطبيق آيفون وآيباد</span>
              </div>
            </div>

            <p className="text-xs text-[#D4D7DE] leading-relaxed line-clamp-3">
              {settings.iosEnabled && settings.iosUrl
                ? 'متوفر رسمياً على متجر أبل لجميع أجهزة iPhone و iPad بمتابعة لحظية.'
                : 'نسخة iOS لمتجر أبل قيد التحضير؛ يمكنك متابعة الأسعار عبر الويب أو تطبيق Android على Google Play.'}
            </p>
          </div>

          <div className="space-y-3 pt-3 border-t border-white/10">
            <AppStoreBadge
              href={settings.iosEnabled && settings.iosUrl ? settings.iosUrl : undefined}
              onClick={() => {
                if (settings.iosEnabled && settings.iosUrl) {
                  aiVisibilityAnalytics.trackStoreClick('app_store', settings.iosUrl, 'footer_download_section');
                } else {
                  showSoonToast('iOS');
                }
              }}
              disabled={!settings.iosEnabled || !settings.iosUrl}
              className="w-full justify-center py-2"
            />

            <div className="flex items-center justify-between text-[11px] text-[#8A8F99] font-mono">
              <span>آخر إصدار:</span>
              <span className="font-bold text-[#F5F6F8]">iOS {settings.iosVersion || 'v1.0.0'}</span>
            </div>
          </div>
        </div>

      </div>

      {/* Footer Meta info */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-[#111115] border border-white/10 text-xs text-[#8A8F99] font-medium">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#D4D7DE] shrink-0" />
          <span>تطبيقات معتمدة وآمنة 100% مع التحديثات المباشرة.</span>
        </div>
        {settings.lastUpdated && (
          <div className="flex items-center gap-1.5 font-mono text-[11px] text-[#8A8F99]">
            <span>آخر تحديث للنظام:</span>
            <span className="text-[#F5F6F8] font-bold">{settings.lastUpdated}</span>
          </div>
        )}
      </div>
    </div>
  );
};
