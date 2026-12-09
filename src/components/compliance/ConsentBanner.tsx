import React, { useEffect, useState } from 'react';
import { Cookie, ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { consentManagerService } from '../../services/consentManagerService';
import { nativeMobileService } from '../../services/nativeMobileService';
import { admobService } from '../../services/admobService';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { buildLocalizedPath } from '../../utils/localeUrl';

export const ConsentBanner: React.FC = () => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const isNativeApp = nativeMobileService.isNativeCapacitor();

  const [state, setState] = useState(() => consentManagerService.getState());
  const [externalCmp, setExternalCmp] = useState(() => consentManagerService.isExternalCmpActive());
  const [showPrefsModal, setShowPrefsModal] = useState(false);
  const [analyticsEnabled, setAnalyticsEnabled] = useState(
    () => consentManagerService.getState().analyticsStorage === 'granted'
  );
  const [adPersonalizationEnabled, setAdPersonalizationEnabled] = useState(
    () => consentManagerService.getState().adPersonalization === 'granted'
  );

  useEffect(() => {
    const syncState = () => {
      const next = consentManagerService.getState();
      setState(next);
      setExternalCmp(consentManagerService.isExternalCmpActive());
      setAnalyticsEnabled(next.analyticsStorage === 'granted');
      setAdPersonalizationEnabled(next.adPersonalization === 'granted');
    };
    const unsub = consentManagerService.subscribe(syncState);
    const unsubOpen = consentManagerService.onOpenPreferences(() => {
      syncState();
      if (isNativeApp && admobService.isSupportedNative()) {
        void admobService
          .openPrivacyOptionsForm()
          .then((res) => {
            if (!res?.shown) {
              setShowPrefsModal(true);
            }
          })
          .catch(() => setShowPrefsModal(true));
        return;
      }
      setShowPrefsModal(true);
    });
    return () => {
      unsub();
      unsubOpen();
    };
  }, [isNativeApp]);

  useEffect(() => {
    if (!isNativeApp) return;
    admobService.setExternalOverlayOpen(showPrefsModal);
    return () => {
      admobService.setExternalOverlayOpen(false);
    };
  }, [isNativeApp, showPrefsModal]);

  if (externalCmp) {
    return null;
  }

  const showBanner = !isNativeApp && !state.decided && !showPrefsModal;
  if (!showBanner && !showPrefsModal) {
    return null;
  }

  return (
    <>
      {showBanner && (
        <aside
          role="dialog"
          aria-live="polite"
          aria-label={isAr ? 'إعدادات الخصوصية وملفات الارتباط' : 'Privacy and Cookie Consent'}
          dir={dir}
          data-testid="consent-banner"
          style={{
            bottom: 'calc(var(--gp-bottom-nav-total-height, calc(90px + var(--gp-safe-bottom, 0px))) + var(--gp-sticky-ad-height, 0px) + 8px)',
          }}
          className="fixed left-3 right-3 sm:left-6 sm:right-6 lg:left-1/2 lg:right-auto lg:-translate-x-1/2 lg:w-[min(92vw,860px)] z-[60] rounded-2xl border border-[#C9A24B]/45 bg-[#0A0A0D]/95 p-3 sm:p-4 shadow-2xl backdrop-blur-xl"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#C9A24B]/35 bg-[#111115] text-[#C9A24B]">
                <Cookie className="h-4 w-4" />
              </div>
              <div className="space-y-1 text-xs">
                <p className="font-black text-[#F5F6F8]">
                  {isAr
                    ? 'إعدادات الخصوصية وملفات تعريف الارتباط (Consent Mode v2)'
                    : 'Privacy & Cookie Preferences (Google Consent Mode v2)'}
                </p>
                <p className="text-[11px] text-[#B0B5BF] leading-relaxed">
                  {isAr
                    ? 'نستخدم ملفات تعريف ارتباط أساسية لتشغيل المنصة بأمان، وملفات اختيارية للتحليلات وإعلانات Google AdSense. يمكنك القبول أو الرفض أو تخصيص خياراتك في أي وقت.'
                    : 'We use essential cookies to keep GoldPulse Live secure and functional, plus optional analytics and Google AdSense advertising cookies. You can accept, reject, or customize your choices anytime.'}{' '}
                  <a
                    href={buildLocalizedPath('/privacy', language)}
                    className="underline text-[#C9A24B] hover:text-[#DFBE6F]"
                  >
                    {isAr ? 'سياسة الخصوصية' : 'Privacy Policy'}
                  </a>{' '}
                  ·{' '}
                  <a
                    href={buildLocalizedPath('/cookies', language)}
                    className="underline text-[#C9A24B] hover:text-[#DFBE6F]"
                  >
                    {isAr ? 'ملفات الارتباط' : 'Cookie Policy'}
                  </a>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => consentManagerService.rejectNonEssential()}
                className="px-3.5 py-2 rounded-xl border border-white/15 bg-[#111115] hover:bg-[#17171D] text-xs font-bold text-[#F5F6F8] transition cursor-pointer"
              >
                {isAr ? 'رفض غير الضروري' : 'Reject Non-Essential'}
              </button>
              <button
                type="button"
                onClick={() => setShowPrefsModal(true)}
                className="px-3 py-2 rounded-xl border border-white/15 bg-[#111115] hover:border-[#C9A24B]/50 text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5 transition cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>{isAr ? 'تخصيص' : 'Customize'}</span>
              </button>
              <button
                type="button"
                onClick={() => consentManagerService.acceptAll()}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-xs font-black text-[#050506] transition cursor-pointer"
              >
                {isAr ? 'قبول الكل' : 'Accept All'}
              </button>
            </div>
          </div>
        </aside>
      )}

      {showPrefsModal && (
        <div
          dir={dir}
          role="dialog"
          aria-modal="true"
          aria-label={isAr ? 'تخصيص تفضيلات الخصوصية' : 'Customize Privacy Preferences'}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050506]/85 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-lg rounded-3xl border border-[#C9A24B]/40 bg-[#0A0A0D] p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#C9A24B]" />
                <h3 className="text-sm font-black text-[#F5F6F8]">
                  {isAr ? 'إدارة تفضيلات الخصوصية والإعلانات' : 'Manage Privacy & Ad Preferences'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrefsModal(false)}
                className="p-1.5 rounded-lg bg-[#111115] text-[#8A8F99] hover:text-white cursor-pointer"
                aria-label={isAr ? 'إغلاق' : 'Close'}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="rounded-2xl border border-white/10 bg-[#111115] p-3.5 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-[#F5F6F8]">
                    {isAr ? 'ملفات الارتباط الأساسية والأمنية' : 'Essential & Security Storage'}
                  </div>
                  <p className="text-[11px] text-[#8A8F99] mt-0.5">
                    {isAr
                      ? 'ضرورية لحفظ اللغة والعملة وتفضيلات الأمان والجلسة ولا يمكن تعطيلها.'
                      : 'Required for locale state, session security, and core platform functionality.'}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-black text-emerald-300 shrink-0">
                  {isAr ? 'مفعل دائماً' : 'Always Active'}
                </span>
              </div>

              <label className="rounded-2xl border border-white/10 bg-[#111115] p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="font-bold text-[#F5F6F8]">
                    {isAr ? 'التحليلات وقياس الأداء (Analytics Storage)' : 'Analytics Storage'}
                  </div>
                  <p className="text-[11px] text-[#8A8F99] mt-0.5">
                    {isAr
                      ? 'تساعدنا على تحسين سرعة الأسعار والأدوات دون مشاركة بيانات شخصية.'
                      : 'Helps measure Core Web Vitals and feature usage safely.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={analyticsEnabled}
                  onChange={(e) => setAnalyticsEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A24B]"
                />
              </label>

              <label className="rounded-2xl border border-white/10 bg-[#111115] p-3.5 flex items-center justify-between gap-3 cursor-pointer">
                <div>
                  <div className="font-bold text-[#F5F6F8]">
                    {isNativeApp
                      ? isAr
                        ? 'تخصيص إعلانات Google AdMob'
                        : 'Google AdMob Ad Personalization'
                      : isAr
                      ? 'إعلانات Google AdSense وقياس الإعلانات'
                      : 'Advertising & Personalization (Google AdSense)'}
                  </div>
                  <p className="text-[11px] text-[#8A8F99] mt-0.5">
                    {isNativeApp
                      ? isAr
                        ? 'عند التعطيل، يتم عرض إعلانات غير مخصصة فقط (npa=1) مع احترام خصوصيتك بالكامل.'
                        : 'When disabled, only non-personalized AdMob ads (npa=1) are requested.'
                      : isAr
                      ? 'يتيح تحميل إعلانات Google AdSense المتوافقة على صفحات المحتوى العام.'
                      : 'Enables policy-compliant Google AdSense delivery on public content routes.'}
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={adPersonalizationEnabled}
                  onChange={(e) => setAdPersonalizationEnabled(e.target.checked)}
                  className="h-4 w-4 accent-[#C9A24B]"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => {
                  consentManagerService.rejectNonEssential();
                  setShowPrefsModal(false);
                }}
                className="px-3.5 py-2 rounded-xl border border-white/15 bg-[#111115] text-xs font-bold text-[#D4D7DE] hover:text-white cursor-pointer"
              >
                {isAr ? 'رفض غير الضروري' : 'Reject All'}
              </button>
              <button
                type="button"
                onClick={() => {
                  consentManagerService.saveCustom({
                    analytics: analyticsEnabled,
                    adPersonalization: adPersonalizationEnabled,
                  });
                  setShowPrefsModal(false);
                }}
                className="px-4 py-2 rounded-xl border border-[#C9A24B]/50 bg-[#111115] text-xs font-bold text-[#C9A24B] hover:bg-[#17171D] cursor-pointer"
              >
                {isAr ? 'حفظ التفضيلات' : 'Save Preferences'}
              </button>
              <button
                type="button"
                onClick={() => {
                  consentManagerService.acceptAll();
                  setShowPrefsModal(false);
                }}
                className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-xs font-black text-[#050506] cursor-pointer"
              >
                {isAr ? 'قبول الكل' : 'Accept All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default ConsentBanner;
