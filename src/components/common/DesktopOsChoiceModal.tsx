import React from 'react';
import { X, Monitor, Apple, Download, FileCode, ExternalLink, Laptop } from 'lucide-react';
import { AppLinksSettings } from '../../services/appSettingsService';

interface DesktopOsChoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppLinksSettings;
}

export const DesktopOsChoiceModal: React.FC<DesktopOsChoiceModalProps> = ({
  isOpen,
  onClose,
  settings,
}) => {
  if (!isOpen) return null;

  const handleDownload = (url: string) => {
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
      onClose();
    }
  };

  const hasWin = settings.windowsEnabled && !!settings.windowsUrl;
  const hasMac = settings.macEnabled && !!settings.macUrl;
  const hasApk = settings.apkEnabled && !!settings.apkUrl;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn dir-rtl">
      <div className="relative w-full max-w-md bg-[#0A0A0D] border border-white/10 rounded-3xl shadow-2xl p-6 overflow-hidden">
        
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-2 rounded-full bg-[#111115] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10 transition cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-5">
          <div className="w-12 h-12 rounded-2xl bg-[#C9A24B] text-[#050506] flex items-center justify-center font-black shadow-lg">
            <Laptop className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-black text-[#F5F6F8]">اختر نظام التشغيل (OS)</h3>
            <p className="text-xs text-[#8A8F99]">حمّل تطبيق نبض الذهب مباشر المخصص لجهازك</p>
          </div>
        </div>

        {/* Options */}
        <div className="space-y-3 my-4">
          
          {/* Windows Button */}
          {hasWin ? (
            <button
              onClick={() => handleDownload(settings.windowsUrl)}
              className="w-full p-4 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 transition flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#17171D] border border-white/15 text-[#F5F6F8] flex items-center justify-center">
                  <Monitor className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold text-[#F5F6F8] block">نظام Windows (.exe)</span>
                  <span className="text-[10px] text-[#8A8F99]">أجهزة الكمبيوتر واللاب توب (Win 10/11)</span>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#D4D7DE] group-hover:scale-110 transition" />
            </button>
          ) : (
            <div className="w-full p-3 rounded-xl bg-[#111115] border border-white/10 text-[#8A8F99] text-xs flex items-center justify-between opacity-60">
              <span>نظام Windows (غير متاح حالياً)</span>
              <span className="text-[10px]">معطّل</span>
            </div>
          )}

          {/* macOS Button */}
          {hasMac ? (
            <button
              onClick={() => handleDownload(settings.macUrl)}
              className="w-full p-4 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/10 hover:border-[#C9A24B]/50 transition flex items-center justify-between group cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#17171D] border border-white/15 text-[#F5F6F8] flex items-center justify-center">
                  <Apple className="w-5 h-5" />
                </div>
                <div className="text-right">
                  <span className="text-sm font-extrabold text-[#F5F6F8] block">نظام macOS (.dmg)</span>
                  <span className="text-[10px] text-[#8A8F99]">أجهزة أبل ماك بوك وآي ماك</span>
                </div>
              </div>
              <Download className="w-4 h-4 text-[#D4D7DE] group-hover:scale-110 transition" />
            </button>
          ) : (
            <div className="w-full p-3 rounded-xl bg-[#111115] border border-white/10 text-[#8A8F99] text-xs flex items-center justify-between opacity-60">
              <span>نظام macOS (غير متاح حالياً)</span>
              <span className="text-[10px]">معطّل</span>
            </div>
          )}

          {/* Direct APK (Optional) */}
          {hasApk && (
            <button
              onClick={() => handleDownload(settings.apkUrl)}
              className="w-full p-3.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#D4D7DE] transition flex items-center justify-between cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <FileCode className="w-5 h-5 text-[#D4D7DE]" />
                <span className="text-xs font-bold">تحميل ملف APK المباشر (Android)</span>
              </div>
              <ExternalLink className="w-4 h-4" />
            </button>
          )}

        </div>

        {/* Footer */}
        <div className="mt-4 pt-3 border-t border-white/10 text-center">
          <button
            onClick={onClose}
            className="text-xs text-[#8A8F99] hover:text-[#F5F6F8] transition font-medium cursor-pointer"
          >
            إغلاق النافذة
          </button>
        </div>

      </div>
    </div>
  );
};
