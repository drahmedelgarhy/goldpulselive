import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Key,
  Globe,
  Clock,
  Lock,
  CheckCircle2,
  Mail,
  Send,
  Monitor,
  AlertTriangle,
  Save,
} from 'lucide-react';
import { UserProfile } from '../../types/dashboard';
import { authService } from '../../services/authService';
import { useLanguage } from '../../providers/AppConfigProvider';
import { ThemeSwitcher } from '../common/ThemeSwitcher';

interface SettingsTabProps {
  user: UserProfile;
}

function getBrowserSessionLabel(isAr: boolean): { browser: string; os: string } {
  if (typeof navigator === 'undefined') {
    return { browser: 'Web Browser', os: 'Unknown OS' };
  }
  const ua = navigator.userAgent;
  let browser = isAr ? 'متصفح ويب قياسي' : 'Standard Web Browser';
  if (ua.includes('Edg/')) browser = 'Microsoft Edge';
  else if (ua.includes('Chrome/')) browser = 'Google Chrome';
  else if (ua.includes('Firefox/')) browser = 'Mozilla Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Apple Safari';

  let os = 'Desktop / Web';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  return { browser, os };
}

function resolveUserLang(user: UserProfile, fallbackLang: string): 'ar' | 'en' {
  const candidate = user.language || user.languagePreference || fallbackLang;
  return candidate === 'en' ? 'en' : 'ar';
}

export const SettingsTab: React.FC<SettingsTabProps> = ({ user }) => {
  const { language, setUserLanguage } = useLanguage();
  const isAr = language === 'ar';

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passMessage, setPassMessage] = useState<{ success: boolean; msg: string } | null>(null);
  const [isUpdatingPass, setIsUpdatingPass] = useState(false);

  const [prefLanguage, setPrefLanguage] = useState<'ar' | 'en'>(() =>
    resolveUserLang(user, language)
  );
  const [timezone, setTimezone] = useState(
    user.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Cairo'
  );
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [prefToast, setPrefToast] = useState<{ success: boolean; msg: string } | null>(null);

  const [verifySending, setVerifySending] = useState(false);
  const [verifyMsg, setVerifyMsg] = useState<{ success: boolean; msg: string } | null>(null);

  useEffect(() => {
    setPrefLanguage(resolveUserLang(user, language));
    if (user.timezone) setTimezone(user.timezone);
  }, [user.language, user.languagePreference, user.timezone, language]);

  const sessionInfo = getBrowserSessionLabel(isAr);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMessage(null);
    if (newPassword !== confirmPassword) {
      setPassMessage({
        success: false,
        msg: isAr ? 'كلمتا المرور غير متطابقتين.' : 'Passwords do not match.',
      });
      return;
    }
    if (newPassword.length < 8) {
      setPassMessage({
        success: false,
        msg: isAr
          ? 'كلمة المرور الجديدة يجب أن تكون 8 أحرف على الأقل.'
          : 'New password must be at least 8 characters.',
      });
      return;
    }
    setIsUpdatingPass(true);
    try {
      const res = await authService.changePassword(currentPassword, newPassword);
      setPassMessage({ success: res.success, msg: res.message });
      if (res.success) {
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      }
    } finally {
      setIsUpdatingPass(false);
    }
  };

  const handleResendVerification = async () => {
    setVerifySending(true);
    setVerifyMsg(null);
    try {
      const res = await authService.resendVerificationEmail();
      setVerifyMsg({ success: res.success, msg: res.message });
    } catch (err: any) {
      setVerifyMsg({
        success: false,
        msg:
          err?.message ||
          (isAr
            ? 'تعذر إرسال رابط التوثيق حالياً، يرجى المحاولة لاحقاً.'
            : 'Unable to send verification link right now. Please try again later.'),
      });
    } finally {
      setVerifySending(false);
    }
  };

  const handleSaveGeneralPrefs = async () => {
    setIsSavingPrefs(true);
    setPrefToast(null);
    try {
      const result = await authService.updateProfileAsync({
        language: prefLanguage,
        languageExplicit: true,
        timezone,
      });
      if (result.success) {
        setUserLanguage(prefLanguage);
        setPrefToast({
          success: true,
          msg: isAr
            ? 'تم حفظ إعدادات اللغة والمنطقة الزمنية على حسابك بنجاح.'
            : 'Language and timezone preferences saved to your account.',
        });
      } else {
        setPrefToast({
          success: false,
          msg:
            result.error ||
            (isAr ? 'تعذر حفظ التفضيلات.' : 'Unable to save preferences.'),
        });
      }
    } finally {
      setIsSavingPrefs(false);
    }
  };

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-6 max-w-4xl mx-auto font-sans">
      {/* Header */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#D4D7DE]">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base sm:text-lg font-black text-[#F5F6F8]">
              {isAr ? 'الأمان وإعدادات الحساب' : 'Security & Account Settings'}
            </h2>
            <p className="text-xs text-[#8A8F99] mt-0.5">
              {isAr
                ? 'إدارة كلمة المرور، حالة توثيق البريد، وتفضيلات اللغة والمنطقة الزمنية لحساب نبض الذهب مباشر'
                : 'Manage password, email verification status, language, and timezone preferences for GoldPulse Live'}
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-xs font-bold self-start sm:self-auto">
          <Lock className="w-3.5 h-3.5 text-[#D4D7DE]" />
          <span>
            {user.authProvider
              ? isAr
                ? `مزود الدخول: ${user.authProvider}`
                : `Sign-in Provider: ${user.authProvider}`
              : isAr
              ? 'جلسة مشفرة'
              : 'Encrypted Session'}
          </span>
        </span>
      </div>

      {/* Platform Theme Settings (Light / Dark / Auto Egypt Time) */}
      <ThemeSwitcher variant="card" />

      {/* Email Verification & Active Session Card */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-6 space-y-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#D4D7DE]" />
              <span>{isAr ? 'حالة توثيق البريد الإلكتروني' : 'Email Verification Status'}</span>
            </h3>
            {user.isEmailVerified ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 text-[11px] font-bold">
                <CheckCircle2 className="w-3 h-3 text-[#D4D7DE]" />
                {isAr ? 'موثق ومفعل' : 'Verified'}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141418] text-[#B0B5BF] border border-white/15 text-[11px] font-bold">
                <AlertTriangle className="w-3 h-3 text-[#B0B5BF]" />
                {isAr ? 'غير موثق' : 'Unverified'}
              </span>
            )}
          </div>

          <p className="text-xs text-[#D4D7DE] leading-relaxed">
            {user.isEmailVerified
              ? isAr
                ? 'حسابك موثق رسمياً عبر Firebase Authentication وتتمتع بكافة صلاحيات حماية الحساب والاسترداد.'
                : 'Your account is officially verified via Firebase Authentication with full account security and recovery protections.'
              : isAr
              ? 'يرجى تأكيد بريدك الإلكتروني عبر الرابط المرسل إلى صندوق الوارد لتعزيز أمان حسابك.'
              : 'Please confirm your email via the link sent to your inbox to strengthen account security.'}
          </p>

          {!user.isEmailVerified && (
            <button
              type="button"
              onClick={handleResendVerification}
              disabled={verifySending}
              className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {verifySending
                  ? isAr
                    ? 'جاري الإرسال...'
                    : 'Sending...'
                  : isAr
                  ? 'إرسال رابط تأكيد البريد'
                  : 'Send Verification Link'}
              </span>
            </button>
          )}

          {verifyMsg && (
            <div
              className={`p-3 rounded-xl text-xs font-bold border ${
                verifyMsg.success
                  ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/40'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/20'
              }`}
            >
              {verifyMsg.msg}
            </div>
          )}
        </div>

        {/* Real Active Browser Session */}
        <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-6 space-y-4 shadow-xl">
          <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#D4D7DE]" />
            <span>{isAr ? 'الجلسة الحالية النشطة' : 'Active Session'}</span>
          </h3>

          <div className="p-4 rounded-2xl bg-[#050506] border border-white/10 flex items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-black text-[#F5F6F8]">
                {sessionInfo.browser} • {sessionInfo.os}
              </div>
              <div className="text-[11px] font-mono text-[#8A8F99]">
                {isAr ? 'آخر تسجيل دخول: ' : 'Last login: '}
                {user.lastLoginAt
                  ? new Date(user.lastLoginAt).toLocaleString(isAr ? 'ar-EG' : 'en-US')
                  : isAr
                  ? 'نشط الآن'
                  : 'Active now'}
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black shrink-0">
              {isAr ? 'متصل الآن' : 'Connected'}
            </span>
          </div>

          <p className="text-[11px] text-[#8A8F99] leading-relaxed">
            {isAr
              ? 'تدار الجلسة بواسطة Firebase Authentication ورمز تحقق JWT مشفر ومربوط ببيانات حسابك الحية.'
              : 'Managed via Firebase Authentication and encrypted JWT verification bound to your live account profile.'}
          </p>
        </div>
      </div>

      {/* Change Password */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-6 sm:p-8 space-y-6 shadow-xl">
        <div className="flex items-center gap-2 border-b border-white/10 pb-4">
          <Key className="w-5 h-5 text-[#D4D7DE]" />
          <div>
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {isAr ? 'تغيير كلمة المرور' : 'Change Password'}
            </h3>
            <p className="text-[11px] text-[#8A8F99]">
              {isAr
                ? 'تعمل مباشرة لحسابات البريد وكلمة المرور المسجلة في Firebase / GoldPulse Live'
                : 'Works directly for email & password accounts registered with Firebase / GoldPulse Live'}
            </p>
          </div>
        </div>

        <form onSubmit={handlePasswordChange} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">
                {isAr ? 'كلمة المرور الحالية' : 'Current Password'}
              </label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">
                {isAr ? 'كلمة المرور الجديدة' : 'New Password'}
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder={isAr ? '8 أحرف أو أكثر' : '8+ characters'}
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[#D4D7DE] font-bold block">
                {isAr ? 'تأكيد كلمة المرور الجديدة' : 'Confirm New Password'}
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] focus:outline-none"
              />
            </div>
          </div>

          {passMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs font-bold border ${
                passMessage.success
                  ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/40'
                  : 'bg-[#111115] text-[#D4D7DE] border-white/20'
              }`}
            >
              {passMessage.msg}
            </div>
          )}

          <button
            type="submit"
            disabled={isUpdatingPass}
            className="px-6 py-3 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-60 shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isUpdatingPass
                ? isAr
                  ? 'جاري التحديث...'
                  : 'Updating...'
                : isAr
                ? 'تحديث كلمة المرور'
                : 'Update Password'}
            </span>
          </button>
        </form>
      </div>

      {/* General Account Preferences */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-6 sm:p-8 space-y-5 shadow-xl">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <Globe className="w-5 h-5 text-[#D4D7DE]" />
            <div>
              <h3 className="text-sm font-black text-[#F5F6F8]">
                {isAr ? 'تفضيلات اللغة والمنطقة الزمنية' : 'Language & Timezone Preferences'}
              </h3>
              <p className="text-[11px] text-[#8A8F99]">
                {isAr
                  ? 'تُحفظ مباشرة في ملف حسابك على الخادم'
                  : 'Saved directly to your account profile on the server'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="space-y-1.5">
            <label className="text-[#D4D7DE] font-bold flex items-center gap-1.5">
              <Globe className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'لغة الواجهة الافتراضية' : 'Interface Language'}</span>
            </label>
            <select
              value={prefLanguage}
              onChange={(e) => setPrefLanguage(e.target.value === 'en' ? 'en' : 'ar')}
              className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
            >
              <option value="en">English (LTR)</option>
              <option value="ar">العربية (RTL)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-[#D4D7DE] font-bold flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-[#D4D7DE]" />
              <span>{isAr ? 'المنطقة الزمنية للمواعيد والإشارات' : 'Timezone for Alerts & Signals'}</span>
            </label>
            <select
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full p-3.5 rounded-xl bg-[#050506] border border-white/10 text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
            >
              <option value="Africa/Cairo">
                {isAr ? 'توقيت القاهرة (Africa/Cairo)' : 'Cairo Time (Africa/Cairo)'}
              </option>
              <option value="Asia/Riyadh">
                {isAr ? 'توقيت الرياض (Asia/Riyadh)' : 'Riyadh Time (Asia/Riyadh)'}
              </option>
              <option value="Asia/Dubai">
                {isAr ? 'توقيت دبي (Asia/Dubai)' : 'Dubai Time (Asia/Dubai)'}
              </option>
              <option value="Asia/Kuwait">
                {isAr ? 'توقيت الكويت (Asia/Kuwait)' : 'Kuwait Time (Asia/Kuwait)'}
              </option>
              <option value="Europe/London">
                {isAr ? 'توقيت لندن (UTC / GMT)' : 'London Time (UTC / GMT)'}
              </option>
              <option value="America/New_York">
                {isAr ? 'توقيت نيويورك (EST)' : 'New York Time (EST)'}
              </option>
            </select>
          </div>
        </div>

        {prefToast && (
          <div
            className={`p-3 rounded-xl text-xs font-bold border ${
              prefToast.success
                ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/40'
                : 'bg-[#111115] text-[#D4D7DE] border-white/20'
            }`}
          >
            {prefToast.msg}
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveGeneralPrefs}
          disabled={isSavingPrefs}
          className="px-6 py-3 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 font-black text-xs transition flex items-center gap-2 cursor-pointer disabled:opacity-60"
        >
          <Save className="w-4 h-4" />
          <span>
            {isSavingPrefs
              ? isAr
                ? 'جاري الحفظ...'
                : 'Saving...'
              : isAr
              ? 'حفظ التفضيلات'
              : 'Save Preferences'}
          </span>
        </button>
      </div>
    </div>
  );
};
