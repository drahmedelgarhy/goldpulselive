import React, { useState } from 'react';
import {
  X,
  Download,
  Clock,
  CheckCircle2,
  ShieldCheck,
  HardDrive,
  Calendar,
  Layers,
  HelpCircle,
  FileText,
  ExternalLink,
  AlertCircle
} from 'lucide-react';
import { DownloadItem, downloadCenterService } from '../../services/downloadCenterService';
import { aiVisibilityAnalytics } from '../../services/aiVisibilityAnalyticsService';
import { renderIcon } from '../../utils/iconMap';
import { AppStoreBadge, GooglePlayBadge } from '../common/StoreBadges';

interface DownloadProductDetailModalProps {
  item: DownloadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onDownloadClick?: (item: DownloadItem) => void;
}

export const DownloadProductDetailModal: React.FC<DownloadProductDetailModalProps> = ({
  item,
  isOpen,
  onClose,
  onDownloadClick
}) => {
  if (!isOpen || !item) return null;

  const [toast, setToast] = useState<string | null>(null);

  const handleDownload = () => {
    if (item.isEnabled && item.downloadUrl && item.downloadUrl.trim() !== '') {
      downloadCenterService.incrementDownloadCount(item.id);
      window.open(item.downloadUrl, '_blank', 'noopener,noreferrer');
      if (onDownloadClick) onDownloadClick(item);
    } else {
      setToast('المنتج سيتوفر قريباً للتنزيل.');
      setTimeout(() => setToast(null), 3000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto animate-fadeIn bg-black/80 backdrop-blur-md">
      
      {/* Toast */}
      {toast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-[#111115] border border-[#C9A24B]/50 text-[#F5F6F8] font-black text-xs sm:text-sm shadow-2xl flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
          <span>{toast}</span>
        </div>
      )}

      <div className="relative w-full max-w-3xl bg-[#0A0A0D] border border-white/10 rounded-3xl shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
        
        {/* Modal Header */}
        <div className="relative p-6 sm:p-8 bg-[#111115] border-b border-white/10 flex items-start justify-between gap-4 shrink-0">
          
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8] shrink-0 shadow-lg">
              {renderIcon(item.icon, 'w-8 h-8')}
            </div>

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-[#C9A24B]/35 text-[#D4D7DE] text-[10px] font-black uppercase">
                  {item.category}
                </span>
                {item.badgeTextAr && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-bold">
                    {item.badgeTextAr}
                  </span>
                )}
                {item.isEnabled && item.downloadUrl ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-[10px] font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-[#D4D7DE]" />
                    جاهز للتحميل
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#141418] border border-white/15 text-[#B0B5BF] text-[10px] font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    قريباً | Coming Soon
                  </span>
                )}
              </div>

              <h2 className="text-xl sm:text-2xl font-black text-[#F5F6F8]">
                {item.titleAr}
              </h2>
              <p className="text-xs text-[#8A8F99] font-mono">
                {item.titleEn}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2.5 rounded-2xl bg-[#17171D] hover:bg-[#1E1E26] text-[#8A8F99] hover:text-[#F5F6F8] border border-white/10 transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 sm:p-8 space-y-6 overflow-y-auto custom-scrollbar flex-1">
          
          {/* Key Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 rounded-2xl bg-[#050506] border border-white/10 text-center">
            <div>
              <span className="text-[10px] text-[#8A8F99] block font-medium">رقم الإصدار</span>
              <span className="text-sm font-black text-[#F5F6F8] font-mono">{item.version}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#8A8F99] block font-medium">حجم الملف</span>
              <span className="text-sm font-black text-[#F5F6F8] font-mono">{item.fileSize}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#8A8F99] block font-medium">حالة التوفر</span>
              <span className="text-sm font-semibold text-[#F5F6F8] font-mono">{(item.downloadsCount || 0) > 0 ? item.downloadsCount.toLocaleString('en-US') : (item.isEnabled && item.downloadUrl ? 'متاح' : 'قريباً')}</span>
            </div>
            <div>
              <span className="text-[10px] text-[#8A8F99] block font-medium">آخر تحديث</span>
              <span className="text-sm font-black text-[#F5F6F8] font-mono">{item.lastUpdated}</span>
            </div>
          </div>

          {/* Special App Store / Google Play Badge render */}
          {item.id === 'dl_android_app' && (
            <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs font-bold text-[#D4D7DE]">التحميل المباشر من متجر Google Play الرسمى:</span>
              <GooglePlayBadge
                href={item.isEnabled && item.downloadUrl ? item.downloadUrl : undefined}
                onClick={() => {
                  if (item.isEnabled && item.downloadUrl) {
                    downloadCenterService.incrementDownloadCount(item.id);
                    aiVisibilityAnalytics.trackStoreClick('google_play', item.downloadUrl, 'download_detail_modal');
                    if (onDownloadClick) onDownloadClick(item);
                  } else {
                    handleDownload();
                  }
                }}
                disabled={!item.isEnabled || !item.downloadUrl}
              />
            </div>
          )}

          {item.id === 'dl_ios_app' && (
            <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4">
              <span className="text-xs font-bold text-[#D4D7DE]">التحميل المباشر من متجر Apple App Store الرسمى:</span>
              <AppStoreBadge
                href={item.isEnabled && item.downloadUrl ? item.downloadUrl : undefined}
                onClick={() => {
                  if (item.isEnabled && item.downloadUrl) {
                    downloadCenterService.incrementDownloadCount(item.id);
                    aiVisibilityAnalytics.trackStoreClick('app_store', item.downloadUrl, 'download_detail_modal');
                    if (onDownloadClick) onDownloadClick(item);
                  } else {
                    handleDownload();
                  }
                }}
                disabled={!item.isEnabled || !item.downloadUrl}
              />
            </div>
          )}

          {/* Description */}
          <div className="space-y-2">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D4D7DE]" />
              <span>نبذة الشرح الكامل للمنتج:</span>
            </h3>
            <p className="text-xs sm:text-sm text-[#D4D7DE] leading-relaxed bg-[#111115] p-4 rounded-2xl border border-white/10">
              {item.descriptionAr}
            </p>
          </div>

          {/* System Requirements */}
          {item.systemRequirementsAr && item.systemRequirementsAr.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#D4D7DE]" />
                <span>متطلبات النظام والتشغيل:</span>
              </h3>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#D4D7DE]">
                {item.systemRequirementsAr.map((req, idx) => (
                  <li key={idx} className="flex items-center gap-2 p-2.5 rounded-xl bg-[#111115] border border-white/10">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#D4D7DE] shrink-0" />
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Installation Steps */}
          {item.installationStepsAr && item.installationStepsAr.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#D4D7DE]" />
                <span>طريقة التثبيت والاستخدام:</span>
              </h3>
              <div className="space-y-2">
                {item.installationStepsAr.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3 rounded-2xl bg-[#111115] border border-white/10 text-xs text-[#D4D7DE]">
                    <span className="w-5 h-5 rounded-full bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-black text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Changelog */}
          {item.changelogAr && item.changelogAr.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#D4D7DE]" />
                <span>سجل التحديثات والتغييرات (Changelog):</span>
              </h3>
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2 text-xs text-[#D4D7DE] font-mono">
                {item.changelogAr.map((log, idx) => (
                  <div key={idx} className="flex items-center gap-2 border-b border-white/10 last:border-0 pb-1.5 last:pb-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#C9A24B]" />
                    <span>{log}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* FAQs */}
          {item.faqsAr && item.faqsAr.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#D4D7DE]" />
                <span>الأسئلة الشائعة حول {item.titleAr}:</span>
              </h3>
              <div className="space-y-2">
                {item.faqsAr.map((faq, idx) => (
                  <div key={idx} className="p-3.5 rounded-2xl bg-[#111115] border border-white/10 space-y-1">
                    <h4 className="text-xs font-bold text-[#F5F6F8]">س: {faq.q}</h4>
                    <p className="text-xs text-[#D4D7DE] leading-relaxed">ج: {faq.a}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Safety badge */}
          <div className="p-3.5 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs flex items-center gap-2 font-medium">
            <ShieldCheck className="w-4 h-4 shrink-0 text-[#D4D7DE]" />
            <span>جميع روابط وبرامج GoldPulse Live مفحوصة وآمنة 100% وخالية من أي برمجيات ضارة.</span>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-6 bg-[#111115] border-t border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-[#8A8F99] hidden sm:block">
            <span>التحديث الأخير: {item.lastUpdated}</span>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-2xl bg-[#17171D] hover:bg-[#1E1E26] border border-white/10 text-[#D4D7DE] font-bold text-xs transition cursor-pointer"
            >
              إغلاق
            </button>

            {item.isEnabled && item.downloadUrl ? (
              <button
                onClick={handleDownload}
                className="px-6 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer active:scale-98"
              >
                <Download className="w-4 h-4" />
                <span>تحميل الآن ({item.fileSize})</span>
              </button>
            ) : (
              <button
                onClick={handleDownload}
                className="px-6 py-2.5 rounded-2xl bg-[#141418] text-[#B0B5BF] font-bold text-xs flex items-center justify-center gap-2 border border-white/15 cursor-pointer"
              >
                <Clock className="w-4 h-4 text-[#8A8F99]" />
                <span>سيتوفر قريباً</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
