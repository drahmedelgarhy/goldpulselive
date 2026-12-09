import React, { useEffect, useState } from 'react';
import { CheckCircle2, Image as ImageIcon, RotateCcw, Save, Upload } from 'lucide-react';
import { authService } from '../../../services/authService';
import { resolveApiUrl } from '../../../services/capacitorRuntimeBridge';
import { masterApiFetch } from '../master/masterApiClient';

interface AdminBrandingLogoCardProps {
  onSuccessToast?: (msg: string) => void;
}

export const AdminBrandingLogoCard: React.FC<AdminBrandingLogoCardProps> = ({ onSuccessToast }) => {
  const [savedHorizontal, setSavedHorizontal] = useState('');
  const [savedIcon, setSavedIcon] = useState('');
  const [draftHorizontal, setDraftHorizontal] = useState('');
  const [draftIcon, setDraftIcon] = useState('');
  const [uploadingField, setUploadingField] = useState<'horizontal' | 'icon' | null>(null);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    masterApiFetch<{ success: boolean; config?: any }>('/platform-config')
      .then((res) => {
        if (cancelled) return;
        const b = res?.config?.branding || {};
        const h = String(b.logoHorizontalUrl || '').trim();
        const ic = String(b.logoIconUrl || '').trim();
        setSavedHorizontal(h);
        setSavedIcon(ic);
        setDraftHorizontal(h);
        setDraftIcon(ic);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleUploadFile = async (
    file: File | undefined,
    target: 'horizontal' | 'icon'
  ) => {
    if (!file) return;
    setErrorMsg(null);
    setStatusMsg(null);
    if (file.type.toLowerCase().includes('svg') || file.name.toLowerCase().endsWith('.svg')) {
      setErrorMsg('لأسباب أمنية (منع XSS)، يرجى رفع الشعار بصيغة PNG شفافة أو WebP أو JPG.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setErrorMsg('حجم الملف يتجاوز 8 ميجابايت. يرجى اختيار شعار مضغوط بجودة عالية.');
      return;
    }

    setUploadingField(target);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('تعذر قراءة ملف الشعار'));
        reader.readAsDataURL(file);
      });

      const res = await fetch(resolveApiUrl('/api/upload'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({
          fileData: dataUrl,
          fileName: file.name,
          mimeType: file.type || 'image/png',
          folder: 'branding',
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success || !json?.url) {
        throw new Error(json?.error || 'فشل رفع الشعار إلى الخادم');
      }

      if (target === 'horizontal') {
        setDraftHorizontal(String(json.url));
      } else {
        setDraftIcon(String(json.url));
      }
      setStatusMsg('تم رفع الملف للمعاينة الحية — راجع المعاينة بالأسفل ثم اضغط "حفظ واعتماد الشعار".');
    } catch (err: any) {
      setErrorMsg(err?.message || 'حدث خطأ أثناء رفع ملف الشعار');
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveBranding = async (resetToDefault = false) => {
    setSaving(true);
    setErrorMsg(null);
    setStatusMsg(null);
    const nextHorizontal = resetToDefault ? '' : draftHorizontal.trim();
    const nextIcon = resetToDefault ? '' : draftIcon.trim();
    try {
      const res = await masterApiFetch<{ success: boolean; config?: any }>('/platform-config', {
        method: 'PUT',
        body: {
          branding: {
            logoHorizontalUrl: nextHorizontal,
            logoIconUrl: nextIcon,
          },
        },
      });
      const updated = res?.config?.branding || {
        logoHorizontalUrl: nextHorizontal,
        logoIconUrl: nextIcon,
        updatedAt: new Date().toISOString(),
      };
      setSavedHorizontal(updated.logoHorizontalUrl || '');
      setSavedIcon(updated.logoIconUrl || '');
      setDraftHorizontal(updated.logoHorizontalUrl || '');
      setDraftIcon(updated.logoIconUrl || '');

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('gp-branding-updated', { detail: updated }));
      }
      const msg = resetToDefault
        ? 'تمت استعادة الشعار الرسمي الافتراضي للموقع والتطبيق بنجاح'
        : 'تم حفظ واعتماد الشعار الجديد وتعميمه فورياً على الموقع وتطبيق Android';
      setStatusMsg(msg);
      onSuccessToast?.(msg);
    } catch (err: any) {
      setErrorMsg(err?.message || 'تعذر حفظ إعدادات الشعار في الخادم');
    } finally {
      setSaving(false);
    }
  };

  const previewHorizontalDark = draftHorizontal
    ? draftHorizontal.startsWith('/uploads/')
      ? resolveApiUrl(draftHorizontal)
      : draftHorizontal
    : '/assets/goldprice/processed/goldpulselive-emblem.png?v=gp2';
  const previewHorizontalLight = draftHorizontal
    ? draftHorizontal.startsWith('/uploads/')
      ? resolveApiUrl(draftHorizontal)
      : draftHorizontal
    : '/brand/goldpulselive-emblem.png?v=gp2';
  const previewIconSrc = draftIcon
    ? draftIcon.startsWith('/uploads/')
      ? resolveApiUrl(draftIcon)
      : draftIcon
    : '/assets/goldprice/goldprice-gp-icon-sm.webp?v=gp3';

  const hasUnsavedChanges = draftHorizontal !== savedHorizontal || draftIcon !== savedIcon;

  return (
    <div className="p-5 rounded-2xl bg-[#0B0B10] border border-[#C9A24B]/35 space-y-4 text-right" dir="rtl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-sm sm:text-base font-black text-[#F5F6F8] flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#DFBE6F]" />
            <span>إدارة الشعار الرسمي الموحد (الموقع + الهيدر + الفوتر + تطبيق Android)</span>
          </h2>
          <p className="text-[11px] text-[#B0B5BF] mt-0.5">
            ارفع شعارك بصيغة PNG شفافة أو WebP، وعاينه على الخلفية الداكنة والفاتحة وعلى شريط الهاتف قبل الحفظ والاعتماد (مع كسر الكاش تلقائياً).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(savedHorizontal || savedIcon || draftHorizontal || draftIcon) && (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveBranding(true)}
              className="px-3 py-2 rounded-xl bg-[#15151C] hover:bg-[#1D1D26] border border-white/15 text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>استعادة الشعار الافتراضي</span>
            </button>
          )}
          <button
            type="button"
            disabled={saving || uploadingField !== null}
            onClick={() => void handleSaveBranding(false)}
            className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-black flex items-center gap-1.5 shadow-md cursor-pointer disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{saving ? 'جارٍ الاعتماد...' : hasUnsavedChanges ? 'حفظ واعتماد الشعار *' : 'حفظ الشعار'}</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs font-bold">
          {errorMsg}
        </div>
      )}
      {statusMsg && (
        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* Upload Controls */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-[#F5F6F8]">1. الشعار الأفقي الكامل (Header & Footer)</label>
            <label className="px-3 py-1.5 rounded-lg bg-[#16161E] hover:bg-[#20202C] border border-[#C9A24B]/35 text-[11px] font-bold text-[#DFBE6F] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingField === 'horizontal' ? 'جارٍ الرفع...' : 'رفع PNG / WebP'}</span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg,image/avif"
                className="hidden"
                onChange={(e) => void handleUploadFile(e.target.files?.[0], 'horizontal')}
              />
            </label>
          </div>
          <input
            type="text"
            dir="ltr"
            value={draftHorizontal}
            onChange={(e) => setDraftHorizontal(e.target.value)}
            placeholder="اتركه فارغاً لاستخدام شعار GoldPulse Live الرسمي الافتراضي"
            className="w-full px-3 py-2 rounded-lg bg-[#0D0D12] border border-white/10 text-xs font-mono text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]"
          />
        </div>

        <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-black text-[#F5F6F8]">2. أيقونة الشعار المربعة (الموبايل والتطبيق)</label>
            <label className="px-3 py-1.5 rounded-lg bg-[#16161E] hover:bg-[#20202C] border border-[#C9A24B]/35 text-[11px] font-bold text-[#DFBE6F] inline-flex items-center gap-1.5 cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>{uploadingField === 'icon' ? 'جارٍ الرفع...' : 'رفع أيقونة PNG / WebP'}</span>
              <input
                type="file"
                accept="image/png,image/webp,image/jpeg,image/avif"
                className="hidden"
                onChange={(e) => void handleUploadFile(e.target.files?.[0], 'icon')}
              />
            </label>
          </div>
          <input
            type="text"
            dir="ltr"
            value={draftIcon}
            onChange={(e) => setDraftIcon(e.target.value)}
            placeholder="اتركه فارغاً لاستخدام أيقونة GP الذهبية الرسمية الافتراضية"
            className="w-full px-3 py-2 rounded-lg bg-[#0D0D12] border border-white/10 text-xs font-mono text-[#D4D7DE] focus:outline-none focus:border-[#C9A24B]"
          />
        </div>
      </div>

      {/* Live Preview Grid (Before Saving!) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
        <div className="p-3.5 rounded-xl bg-[#050506] border border-white/10 flex flex-col items-center justify-center gap-2">
          <span className="text-[10px] font-bold text-[#8A8F99]">معاينة الهيدر — الوضع الداكن (Desktop)</span>
          <div className="h-12 flex items-center justify-center px-3">
            <img src={previewHorizontalDark} alt="Dark Header Preview" className="max-h-10 w-auto object-contain" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#F8F5EE] border border-[#D8C7A0] flex flex-col items-center justify-center gap-2">
          <span className="text-[10px] font-bold text-[#5C5343]">معاينة الهيدر — الوضع الفاتح (Light)</span>
          <div className="h-12 flex items-center justify-center px-3">
            <img src={previewHorizontalLight} alt="Light Header Preview" className="max-h-10 w-auto object-contain" />
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-[#0D0D14] border border-white/10 flex flex-col items-center justify-center gap-2">
          <span className="text-[10px] font-bold text-[#8A8F99]">معاينة الموبايل وتطبيق Android</span>
          <div className="h-12 flex items-center justify-center gap-2.5" dir="ltr">
            <img src={previewIconSrc} alt="Mobile Icon Preview" className="w-9 h-9 object-contain rounded-lg" />
            <span className="text-sm font-black text-[#DFBE6F] tracking-tight">GoldPulse Live</span>
          </div>
        </div>
      </div>
    </div>
  );
};
