import React, { useState, useEffect } from 'react';
import {
  Smartphone,
  Download,
  Share2,
  PlusSquare,
  CheckCircle2,
  Zap,
  Bell,
  ShieldCheck,
  MonitorDown,
} from 'lucide-react';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export const PwaInstallTab: React.FC = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true
    );
  });
  const [installMsg, setInstallMsg] = useState<string | null>(null);

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      setInstallMsg('تم تثبيت تطبيق نبض الذهب مباشر على جهازك بنجاح.');
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setInstallMsg('بدأت عملية تثبيت تطبيق نبض الذهب مباشر على جهازك.');
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto dir-rtl font-sans">
      {/* Header Banner */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-l from-[#111115] via-[#0B0B0E] to-[#050506] border border-[#C9A24B]/35 shadow-2xl text-center space-y-4">
        <div className="flex justify-center">
          <GoldPriceLogo variant="full" className="h-12 w-auto" showPulse={false} />
        </div>

        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black">
          <Smartphone className="w-4 h-4 text-[#D4D7DE]" />
          <span>تطبيق الويب المتقدم (PWA App)</span>
        </div>

        <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
          ثبت تطبيق نبض الذهب مباشر على هاتفك أو حاسوبك مباشرة
        </h2>

        <p className="text-xs sm:text-sm text-[#D4D7DE] max-w-xl mx-auto leading-relaxed">
          تصفح أسعار الذهب والتوصيات الفورية بسرعة فائقة دون متاجر، مع تنبيهات لحظية وتجربة شاشة كاملة على أندرويد وiOS وسطح المكتب.
        </p>

        {/* Interactive Install Action */}
        <div className="pt-2 flex flex-col items-center gap-3">
          {isInstalled ? (
            <div className="inline-flex items-center gap-2 px-5 py-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-black">
              <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
              <span>التطبيق مثبت ويعمل بوضع التطبيق المستقل</span>
            </div>
          ) : deferredPrompt ? (
            <button
              type="button"
              onClick={handleInstallClick}
              className="px-6 py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-sm shadow-xl transition flex items-center gap-2 cursor-pointer"
            >
              <MonitorDown className="w-5 h-5" />
              <span>تثبيت تطبيق نبض الذهب مباشر الآن</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#111115] border border-white/15 text-xs text-[#D4D7DE] font-bold">
              <Download className="w-4 h-4" />
              <span>اتبع خطوات التثبيت حسب نوع جهازك بالأسفل أو افتح قائمة المتصفح واختر التثبيت</span>
            </div>
          )}

          {installMsg && (
            <p className="text-xs font-bold text-[#F5F6F8]">{installMsg}</p>
          )}
        </div>
      </div>

      {/* Platform Guides */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Android Guide */}
        <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/10 space-y-5 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#D4D7DE]">
                <Download className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#F5F6F8]">أجهزة أندرويد وسطح المكتب (Chrome / Edge)</h3>
                <span className="text-[10px] text-[#8A8F99] font-bold">التثبيت المباشر السريع</span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[#D4D7DE]">PWA</span>
          </div>

          <div className="space-y-4 text-xs text-[#D4D7DE]">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                1
              </span>
              <p className="leading-relaxed">
                اضغط على قائمة المتصفح (الثلاث نقاط في الأعلى) أثناء فتح منصة نبض الذهب مباشر.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                2
              </span>
              <p className="leading-relaxed">
                اختر <strong className="text-[#F5F6F8]">تثبيت التطبيق (Install App)</strong> أو <strong className="text-[#F5F6F8]">الإضافة إلى الشاشة الرئيسية</strong>.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                3
              </span>
              <p className="leading-relaxed">
                أكد التثبيت لتظهر أيقونة GoldPulse Live على شاشتك كتطبيق مستقل سريع الاستجابة.
              </p>
            </div>
          </div>
        </div>

        {/* iOS Guide */}
        <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/10 space-y-5 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#D4D7DE]">
                <Share2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-[#F5F6F8]">أجهزة iPhone و iPad (متصفح Safari)</h3>
                <span className="text-[10px] text-[#8A8F99] font-bold">iOS Web Application</span>
              </div>
            </div>
            <span className="text-xs font-mono font-bold text-[#D4D7DE]">iOS</span>
          </div>

          <div className="space-y-4 text-xs text-[#D4D7DE]">
            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                1
              </span>
              <p className="leading-relaxed">
                افتح الموقع عبر متصفح <strong className="text-[#F5F6F8]">Safari</strong> واضغط على أيقونة <strong className="text-[#F5F6F8]">المشاركة (Share)</strong> أسفل الشاشة.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                2
              </span>
              <p className="leading-relaxed flex items-center gap-1 flex-wrap">
                مرر للأسفل واختر <strong className="text-[#F5F6F8]">إضافة إلى الشاشة الرئيسية (Add to Home Screen)</strong>
                <PlusSquare className="w-4 h-4 text-[#D4D7DE] inline" />.
              </p>
            </div>

            <div className="flex items-start gap-3">
              <span className="w-6 h-6 rounded-full bg-[#111115] text-[#F5F6F8] font-mono font-black flex items-center justify-center shrink-0 text-[11px] border border-[#C9A24B]/35">
                3
              </span>
              <p className="leading-relaxed">
                اضغط <strong className="text-[#F5F6F8]">إضافة (Add)</strong> للوصول الفوري إلى لوحة الأعضاء والتوصيات من شاشة الهاتف.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Benefits Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/10 flex items-center gap-3">
          <Zap className="w-5 h-5 text-[#D4D7DE] shrink-0" />
          <div className="text-xs">
            <strong className="text-[#F5F6F8] block">أداء فوري خفيف</strong>
            <span className="text-[#8A8F99]">تشغيل مباشر بدون استهلاك مساحة تخزين كبيرة.</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/10 flex items-center gap-3">
          <Bell className="w-5 h-5 text-[#D4D7DE] shrink-0" />
          <div className="text-xs">
            <strong className="text-[#F5F6F8] block">إشعارات متصفح حية</strong>
            <span className="text-[#8A8F99]">تنبيهات فورية للتوصيات وتحديثات الحساب.</span>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-[#0A0A0D] border border-white/10 flex items-center gap-3">
          <ShieldCheck className="w-5 h-5 text-[#D4D7DE] shrink-0" />
          <div className="text-xs">
            <strong className="text-[#F5F6F8] block">حماية مشفرة</strong>
            <span className="text-[#8A8F99]">اتصال مؤمن ومزامنة مباشرة مع حسابك.</span>
          </div>
        </div>
      </div>
    </div>
  );
};
