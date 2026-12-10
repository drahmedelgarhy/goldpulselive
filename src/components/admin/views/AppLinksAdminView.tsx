import React, { useState, useEffect } from'react';
import {
  Smartphone,
  Globe,
  Monitor,
  Apple,
  Save,
  RotateCcw,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Download,
  AlertCircle,
  FileCode,
  ToggleLeft,
  ToggleRight
} from'lucide-react';
import { appSettingsService, AppLinksSettings } from'../../../services/appSettingsService';

interface AppLinksAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const AppLinksAdminView: React.FC<AppLinksAdminViewProps> = ({ onSuccessToast }) => {
  const [settings, setSettings] = useState<AppLinksSettings>(() => appSettingsService.getSettings());
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    const unsub = appSettingsService.subscribe(() => {
      setSettings(appSettingsService.getSettings());
    });
    return () => unsub();
  }, []);

  const handleChange = (key: keyof AppLinksSettings, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    appSettingsService.saveSettings(settings);
    setSaved(true);
    if (onSuccessToast) {
      onSuccessToast('تم حفظ روابط وإعدادات التطبيق بنجاح');
    }
    setTimeout(() => setSaved(false), 3000);
  };

  const handleResetDefaults = () => {
    if (window.confirm('هل أنت متأكد من إعادة ضبط روابط التحميل إلى الإعدادات الافتراضية؟')) {
      const defs = appSettingsService.saveSettings({
        androidUrl: 'https://play.google.com/store/apps/details?id=com.goldpulselive.app',
        androidEnabled: true,
        androidVersion: 'v1.1.0',
        iosUrl: '',
        iosEnabled: false,
        windowsUrl: '',
        windowsEnabled: false,
        macUrl: '',
        macEnabled: false,
        apkUrl: '',
        apkEnabled: false,
      });
      setSettings(defs);
      if (onSuccessToast) {
        onSuccessToast('تمت إعادة ضبط الروابط بنجاح');
      }
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn pb-12">
      
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0A0A0D] via-[#0A0A0D] to-[#0A0A0D] border border-white/15 shadow-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#C9A24B] p-0.5 shadow-lg shrink-0">
            <div className="w-full h-full bg-[#050506] rounded-[14px] flex items-center justify-center text-[#F5F6F8]">
              <Smartphone className="w-7 h-7" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-white">
                � إدارة التطبيق (App Links)
              </h1>
              <span className="px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-mono font-black">
                Dynamic Engine
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-1">
              قم بإدارة وتحديث روابط تحميل تطبيقات GoldPulse Live لكافة المنصات (Android, iOS, Windows, macOS, Direct APK).
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-gray-300 font-bold text-xs border border-white/15 transition flex items-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#F5F6F8]" />
            <span>إعادة ضبط</span>
          </button>

          <button
            onClick={handleSave}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 transition flex items-center gap-2 shadow-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>حفظ الإعدادات</span>
          </button>
        </div>
      </div>

      {saved && (
        <div className="p-4 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold text-xs flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-5 h-5" />
          <span>تم حفظ إعدادات الروابط بنجاح! سيتم تطبيقها تلقائياً على أزرار التنزيل عبر الموقع.</span>
        </div>
      )}

      {/* Main Settings Form */}
      <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* 1. Android / Google Play */}
        <div className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-4 hover:border-[#C9A24B]/45 transition">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#17171D] text-[#F5F6F8] flex items-center justify-center font-black">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">رابط تطبيق Android (Google Play)</h3>
                <span className="text-[11px] text-gray-400">الرابط المباشر للمتجر</span>
              </div>
            </div>

            {/* Toggle switch */}
            <button
              type="button"
              onClick={() => handleChange('androidEnabled', !settings.androidEnabled)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                settings.androidEnabled
                  ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                  :'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              {settings.androidEnabled ?<ToggleRight className="w-5 h-5" /> :<ToggleLeft className="w-5 h-5" />}
              <span>{settings.androidEnabled ?'مُفعّل' :'معطّل'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-gray-300 block mb-1.5">رابط متجر Google Play:</label>
              <input
                type="url"
                value={settings.androidUrl}
                onChange={(e) => handleChange('androidUrl', e.target.value)}
                placeholder="https://play.google.com/store/apps/details?id=..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1.5">إصدار Android:</label>
              <input
                type="text"
                value={settings.androidVersion ||'v1.0.0'}
                onChange={(e) => handleChange('androidVersion', e.target.value)}
                placeholder="v1.0.0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
          </div>
          {!settings.androidUrl && settings.androidEnabled && (
            <span className="text-[10px] text-[#F5F6F8] mt-1 block">⚠️ الرابط فارغ، سيظهر شريط"قريباً" تلقائياً.</span>
          )}
        </div>

        {/* 2. iPhone / Apple App Store */}
        <div className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-4 hover:border-[#C9A24B]/45 transition">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center font-black">
                <Apple className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">رابط تطبيق iPhone (Apple App Store)</h3>
                <span className="text-[11px] text-gray-400">الرابط المباشر لمتجر أبل</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleChange('iosEnabled', !settings.iosEnabled)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                settings.iosEnabled
                  ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                  :'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              {settings.iosEnabled ?<ToggleRight className="w-5 h-5" /> :<ToggleLeft className="w-5 h-5" />}
              <span>{settings.iosEnabled ?'مُفعّل' :'معطّل'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-gray-300 block mb-1.5">رابط متجر Apple App Store:</label>
              <input
                type="url"
                value={settings.iosUrl}
                onChange={(e) => handleChange('iosUrl', e.target.value)}
                placeholder="https://apps.apple.com/app/goldpulse/id..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1.5">إصدار iOS:</label>
              <input
                type="text"
                value={settings.iosVersion ||'v1.0.0'}
                onChange={(e) => handleChange('iosVersion', e.target.value)}
                placeholder="v1.0.0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
          </div>
          {!settings.iosUrl && settings.iosEnabled && (
            <span className="text-[10px] text-[#F5F6F8] mt-1 block">⚠️ الرابط فارغ، سيظهر شريط"قريباً" تلقائياً.</span>
          )}
        </div>

        {/* 3. Windows Desktop App */}
        <div className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-4 hover:border-[#C9A24B]/45 transition">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center font-black">
                <Monitor className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">رابط تطبيق Windows (.exe / .msi)</h3>
                <span className="text-[11px] text-gray-400">تطبيق أجهزة الكمبيوتر لنظام ويندوز</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleChange('windowsEnabled', !settings.windowsEnabled)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                settings.windowsEnabled
                  ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                  :'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              {settings.windowsEnabled ?<ToggleRight className="w-5 h-5" /> :<ToggleLeft className="w-5 h-5" />}
              <span>{settings.windowsEnabled ?'مُفعّل' :'معطّل'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-gray-300 block mb-1.5">رابط التحميل لنظام Windows:</label>
              <input
                type="url"
                value={settings.windowsUrl}
                onChange={(e) => handleChange('windowsUrl', e.target.value)}
                placeholder="https://goldpulselive.com/download/GoldPulse Live-Setup.exe"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1.5">إصدار Windows:</label>
              <input
                type="text"
                value={settings.windowsVersion ||'v1.0.0'}
                onChange={(e) => handleChange('windowsVersion', e.target.value)}
                placeholder="v1.0.0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
          </div>
        </div>

        {/* 4. macOS Desktop App */}
        <div className="p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 space-y-4 hover:border-[#C9A24B]/45 transition">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#F5F6F8] flex items-center justify-center font-black">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">رابط تطبيق macOS (.dmg / .zip)</h3>
                <span className="text-[11px] text-gray-400">تطبيق أجهزة أبل الماك</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleChange('macEnabled', !settings.macEnabled)}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold transition cursor-pointer ${
                settings.macEnabled
                  ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                  :'bg-gray-800 text-gray-400 border border-gray-700'
              }`}
            >
              {settings.macEnabled ?<ToggleRight className="w-5 h-5" /> :<ToggleLeft className="w-5 h-5" />}
              <span>{settings.macEnabled ?'مُفعّل' :'معطّل'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-xs font-bold text-gray-300 block mb-1.5">رابط التحميل لنظام macOS:</label>
              <input
                type="url"
                value={settings.macUrl}
                onChange={(e) => handleChange('macUrl', e.target.value)}
                placeholder="https://goldpulselive.com/download/GoldPulse Live-Mac.dmg"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-gray-300 block mb-1.5">إصدار macOS:</label>
              <input
                type="text"
                value={settings.macVersion ||'v1.0.0'}
                onChange={(e) => handleChange('macVersion', e.target.value)}
                placeholder="v1.0.0"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
              />
            </div>
          </div>
        </div>

        {/* 5. Date & Metadata */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-[#0A0A0D] border border-white/15 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-300 block mb-1.5">تاريخ آخر تحديث:</label>
            <input
              type="text"
              value={settings.lastUpdated ||'2026-08-01'}
              onChange={(e) => handleChange('lastUpdated', e.target.value)}
              placeholder="YYYY-MM-DD"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-300 block mb-1.5">رابط ملف APK المباشر (اختياري):</label>
            <input
              type="url"
              value={settings.apkUrl}
              onChange={(e) => handleChange('apkUrl', e.target.value)}
              placeholder="https://goldpulselive.com/download/GoldPulse Live-Latest.apk"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] focus:outline-none dir-ltr"
            />
          </div>
        </div>

        {/* Save CTA Bar */}
        <div className="lg:col-span-2 flex items-center justify-between pt-4 border-t border-white/15">
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
            <span>سيتم حفظ التغييرات محلياً ومشاركتها مع جميع واجهات المستخدم.</span>
          </div>

          <button
            type="submit"
            className="px-8 py-3 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:opacity-90 transition flex items-center gap-2 shadow-xl cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>حفظ جميع التغييرات</span>
          </button>
        </div>

      </form>

    </div>
  );
};
