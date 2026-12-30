import React, { useState } from 'react';
import { Crown, ExternalLink, LogOut, Moon, ShieldCheck, Sun, Trash2, User } from 'lucide-react';
import { IOS_COUNTRIES } from '../countries';
import { deleteUserAccountServer, linkAlertsToUser } from '../api';
import {
  getIosIdToken,
  iosDeleteCurrentFirebaseUser,
  iosSignInEmail,
  iosSignInWithAppleCredential,
  iosSignInWithGoogleCredential,
  iosSignOut,
  iosSignUpEmail,
} from '../firebaseIos';
import {
  getExternalMobileShellAdapter,
  nativeAppleSignIn,
  nativeGoogleSignIn,
  openExternalUrl,
} from '../native/bridges';
import { IosNativeAdSlot } from '../components/IosNativeAdSlot';
import type { IosAuthUser, IosLang, IosTheme, KaratKey } from '../types';

interface SettingsScreenProps {
  lang: IosLang;
  theme: IosTheme;
  countrySlug: string;
  favoriteKarat: KaratKey;
  faceIdEnabled: boolean;
  deviceId: string | null;
  user: IosAuthUser | null;
  adFree: boolean;
  onOpenPaywall: () => void;
  onChangeLang: (l: IosLang) => void;
  onChangeTheme: (t: IosTheme) => void;
  onChangeCountry: (s: string) => void;
  onChangeKarat: (k: KaratKey) => void;
  onChangeFaceId: (v: boolean) => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  lang,
  theme,
  countrySlug,
  favoriteKarat,
  faceIdEnabled,
  deviceId,
  user,
  adFree,
  onOpenPaywall,
  onChangeLang,
  onChangeTheme,
  onChangeCountry,
  onChangeKarat,
  onChangeFaceId,
}) => {
  const isAr = lang === 'ar';
  const [authMode, setAuthMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const afterSignIn = async () => {
    const token = await getIosIdToken().catch(() => undefined);
    if (token && deviceId) {
      await linkAlertsToUser(deviceId, token);
    }
    setMsg(isAr ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully');
  };

  const handleApple = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const a = await nativeAppleSignIn();
      await iosSignInWithAppleCredential(a.idToken, a.rawNonce);
      await afterSignIn();
    } catch {
      setErr(isAr ? 'تعذر إتمام تسجيل الدخول بـ Apple.' : 'Unable to complete Sign in with Apple.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      const g = await nativeGoogleSignIn();
      await iosSignInWithGoogleCredential(g.idToken);
      await afterSignIn();
    } catch {
      setErr(isAr ? 'تعذر إتمام تسجيل الدخول بـ Google.' : 'Unable to complete Google Sign-In.');
    } finally {
      setBusy(false);
    }
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      if (authMode === 'in') await iosSignInEmail(email, password);
      else await iosSignUpEmail(email, password);
      await afterSignIn();
      setPassword('');
    } catch {
      setErr(isAr ? 'تحقق من البريد الإلكتروني وكلمة المرور.' : 'Please check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    const hasPassword = Boolean(user?.providerIds.includes('password'));
    const hasApple = Boolean(user?.providerIds.includes('apple.com'));
    const hasGoogle = Boolean(user?.providerIds.includes('google.com'));

    if (!deleteConfirmOpen) {
      const ok = window.confirm(
        isAr
          ? 'هل أنت متأكد من حذف حسابك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.'
          : 'Permanently delete your account? This action cannot be undone.'
      );
      if (!ok) return;
      if (hasPassword && !hasApple && !hasGoogle) {
        setDeleteConfirmOpen(true);
        setErr(null);
        setMsg(null);
        return;
      }
    }

    if (hasPassword && !hasApple && !hasGoogle && !deletePassword) {
      setErr(isAr ? 'أدخل كلمة المرور لتأكيد حذف الحساب.' : 'Enter your password to confirm account deletion.');
      return;
    }

    setBusy(true);
    setErr(null);
    setMsg(null);
    try {
      let appleAuthCode: string | undefined;
      if (hasApple) {
        const reauth = await nativeAppleSignIn();
        appleAuthCode = reauth.authorizationCode;
        await iosSignInWithAppleCredential(reauth.idToken, reauth.rawNonce);
      } else if (hasGoogle) {
        const reauth = await nativeGoogleSignIn();
        await iosSignInWithGoogleCredential(reauth.idToken);
      } else if (hasPassword && user?.email) {
        await iosSignInEmail(user.email, deletePassword);
      }

      const token = await getIosIdToken();
      if (!token) {
        setErr(isAr ? 'تعذر التحقق من الجلسة الحالية. أعد تسجيل الدخول وحاول مجدداً.' : 'Unable to verify session. Please sign in again.');
        return;
      }

      const delRes = await deleteUserAccountServer({ idToken: token, appleAuthCode });
      if (!delRes.ok) {
        setErr(
          delRes.error ||
            (isAr ? 'تعذر إكمال حذف الحساب على الخادم. حاول مجدداً.' : 'Unable to complete account deletion on server. Please retry.')
        );
        return;
      }

      await iosDeleteCurrentFirebaseUser().catch(() => {});
      await iosSignOut();
      setDeleteConfirmOpen(false);
      setDeletePassword('');
      setMsg(isAr ? 'تم حذف الحساب نهائياً.' : 'Account permanently deleted.');
    } catch {
      setErr(isAr ? 'تعذر إكمال حذف الحساب. أعد تسجيل الدخول وحاول مجدداً.' : 'Unable to delete account. Please sign in again and retry.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3.5 pb-8">
      {/* GoldPulse Plus Ad-Free Membership Card */}
      <div className="rounded-[22px] p-4 bg-[#10131B] text-white border border-[#D4AF37]/42 shadow-[0_10px_24px_rgba(0,0,0,0.4)] space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#F1CF66] via-[#D4AF37] to-[#9A6B0E] flex items-center justify-center text-[#110D03] shrink-0">
              <Crown className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm font-black text-[#F3D26B]">
                {isAr ? 'نبض الذهب بلس — بدون إعلانات' : 'GoldPulse Plus — Ad-Free'}
              </div>
              <div className="text-[11px] text-[#CBD5E1] mt-0.5">
                {adFree
                  ? isAr
                    ? 'اشتراكك نشط حالياً — تم إزالة جميع الإعلانات'
                    : 'Your Plus membership is active — 100% Ad-Free'
                  : isAr
                  ? 'إزالة الإعلانات نهائياً + كل المميزات المستقبلية ($1.99/شهرياً أو خصم 30% سنوياً)'
                  : 'Remove all ads + unlock all future features ($1.99/mo or Save 30% yearly)'}
              </div>
            </div>
          </div>
          {adFree && <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0" />}
        </div>

        <button
          type="button"
          onClick={onOpenPaywall}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#C89B2B] via-[#F2D16B] to-[#C89B2B] text-[#110D03] text-xs font-black"
        >
          {adFree
            ? isAr
              ? 'عرض تفاصيل الاشتراك أو استعادة المشتريات'
              : 'View Membership / Restore Purchases'
            : isAr
            ? 'اشترك الآن ($1.99 شهرياً · خصم 30% سنوياً)'
            : 'Upgrade Now ($1.99/mo · Save 30% Yearly)'}
        </button>
      </div>

      {/* Preferences */}
      <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 space-y-3.5">
        <div className="text-xs font-black text-[#64748B] dark:text-[#94A3B8]">
          {isAr ? 'التفضيلات والويدجت' : 'Preferences & Widget'}
        </div>

        <label className="flex items-center justify-between gap-3 text-xs font-bold">
          <span>{isAr ? 'الدولة الافتراضية' : 'Default Country'}</span>
          <select
            value={countrySlug}
            onChange={(e) => onChangeCountry(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
          >
            {IOS_COUNTRIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.flag} {isAr ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
        </label>

        <label className="flex items-center justify-between gap-3 text-xs font-bold">
          <span>{isAr ? 'العيار المفضل للويدجت' : 'Widget Karat'}</span>
          <select
            value={favoriteKarat}
            onChange={(e) => onChangeKarat(e.target.value as KaratKey)}
            className="px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs font-bold"
          >
            {(['24', '22', '21', '18', '14'] as KaratKey[]).map((k) => (
              <option key={k} value={k}>
                {isAr ? `عيار ${k}` : `${k}K`}
              </option>
            ))}
          </select>
        </label>

        <div className="flex items-center justify-between text-xs font-bold">
          <span>{isAr ? 'اللغة' : 'Language'}</span>
          <button
            type="button"
            onClick={() => onChangeLang(isAr ? 'en' : 'ar')}
            className="px-3.5 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-white/10 border border-[#CBD5E1] dark:border-white/15"
          >
            {isAr ? 'English' : 'العربية'}
          </button>
        </div>

        <div className="flex items-center justify-between text-xs font-bold">
          <span>{isAr ? 'المظهر' : 'Appearance'}</span>
          <button
            type="button"
            onClick={() => onChangeTheme(theme === 'light' ? 'dark' : 'light')}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#F8FAFC] dark:bg-white/10 border border-[#CBD5E1] dark:border-white/15"
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            <span>{theme === 'light' ? (isAr ? 'داكن' : 'Dark') : isAr ? 'فاتح' : 'Light'}</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-xs font-bold">
          <span>{isAr ? 'قفل المحفظة بـ Face ID' : 'Lock Portfolio with Face ID'}</span>
          <button
            type="button"
            onClick={() => onChangeFaceId(!faceIdEnabled)}
            className={`px-3.5 py-1.5 rounded-xl text-[11px] font-black ${
              faceIdEnabled ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300' : 'bg-black/10 dark:bg-white/10'
            }`}
          >
            {faceIdEnabled ? (isAr ? 'مفعّل' : 'On') : isAr ? 'معطّل' : 'Off'}
          </button>
        </div>
      </div>

      {/* Optional Account */}
      <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 space-y-3">
        <div className="flex items-center gap-2 text-xs font-black text-[#64748B] dark:text-[#94A3B8]">
          <User className="w-3.5 h-3.5" />
          <span>{isAr ? 'الحساب (اختياري لمزامنة التنبيهات)' : 'Account (Optional for Alert Sync)'}</span>
        </div>

        {msg && <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">{msg}</div>}
        {err && <div className="text-xs font-bold text-rose-600 dark:text-rose-400">{err}</div>}

        {user ? (
          <div className="space-y-3">
            <div className="text-xs font-bold">
              <div>{user.displayName}</div>
              <div className="text-[#64748B] dark:text-[#94A3B8] font-mono text-[11px]">{user.email}</div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => void iosSignOut()}
                className="flex-1 py-2.5 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{isAr ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeleteAccount()}
                className="flex-1 py-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-extrabold flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{isAr ? 'حذف الحساب' : 'Delete Account'}</span>
              </button>
            </div>
            {deleteConfirmOpen && (
              <div className="p-3 rounded-2xl bg-rose-500/8 border border-rose-500/30 space-y-2">
                <div className="text-[11px] font-bold text-rose-700 dark:text-rose-300">
                  {isAr ? 'أدخل كلمة المرور لتأكيد الحذف النهائي:' : 'Enter your password to confirm permanent deletion:'}
                </div>
                <input
                  type="password"
                  autoComplete="current-password"
                  placeholder={isAr ? 'كلمة المرور' : 'Password'}
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white dark:bg-[#0B0E11] border border-rose-500/30 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleDeleteAccount()}
                    className="flex-1 py-2 rounded-xl bg-rose-600 text-white text-xs font-black"
                  >
                    {isAr ? 'تأكيد الحذف النهائي' : 'Confirm Delete'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setDeleteConfirmOpen(false);
                      setDeletePassword('');
                    }}
                    className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/10 text-xs font-bold"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {!getExternalMobileShellAdapter()?.hideAppleSignIn && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleApple()}
                className="w-full py-2.5 rounded-xl bg-black border border-white/15 text-white text-xs font-extrabold"
              >
                {isAr ? 'متابعة باستخدام Apple' : 'Continue with Apple'}
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleGoogle()}
              className="w-full py-2.5 rounded-xl bg-[#F8FAFC] dark:bg-white/10 border border-[#CBD5E1] dark:border-white/15 text-xs font-extrabold"
            >
              {isAr ? 'متابعة باستخدام Google' : 'Continue with Google'}
            </button>
            <form onSubmit={handleEmail} className="space-y-2 pt-1 border-t border-black/5 dark:border-white/10">
              <input
                type="email"
                required
                placeholder={isAr ? 'البريد الإلكتروني' : 'Email'}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs"
              />
              <input
                type="password"
                required
                placeholder={isAr ? 'كلمة المرور' : 'Password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                className="w-full px-3 py-2 rounded-xl bg-[#F8FAFC] dark:bg-[#0B0E11] border border-[#CBD5E1] dark:border-white/15 text-xs"
              />
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2 rounded-xl bg-[#D4AF37] text-[#110D03] text-xs font-black"
                >
                  {authMode === 'in' ? (isAr ? 'تسجيل الدخول' : 'Sign In') : isAr ? 'إنشاء حساب' : 'Create Account'}
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode(authMode === 'in' ? 'up' : 'in')}
                  className="px-3 py-2 rounded-xl bg-black/5 dark:bg-white/10 text-[11px] font-bold"
                >
                  {authMode === 'in' ? (isAr ? 'حساب جديد' : 'Sign Up') : isAr ? 'لدي حساب' : 'Have Account'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Widget tip */}
      <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 space-y-1.5">
        <div className="text-xs font-black">{isAr ? 'إضافة الويدجت للشاشة الرئيسية' : 'Add Home Screen Widget'}</div>
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
          {isAr
            ? 'اضغط مطولاً على الشاشة الرئيسية ← زر (+) ← ابحث عن "نبض الذهب مباشر". يمكنك تغيير الدولة من الويدجت نفسه بالضغط المطول ثم "تعديل".'
            : 'Long-press your Home Screen → tap (+) → search "GoldPulse Live". Long-press any widget and choose Edit to change its country or karat.'}
        </p>
      </div>

      <IosNativeAdSlot slotKey="ios:settings:1" variant="compact" priority={10} />

      {/* Legal links */}
      <div className="rounded-[22px] p-4 bg-white dark:bg-[#10131B] border border-[#E5DEC9] dark:border-[#D4AF37]/24 space-y-2.5 text-xs font-bold">
        {([
          { url: 'https://goldpulselive.com/privacy', ar: 'سياسة الخصوصية', en: 'Privacy Policy' },
          { url: 'https://goldpulselive.com/terms', ar: 'الشروط والأحكام', en: 'Terms of Service' },
          { url: 'mailto:support@goldpulselive.com', ar: 'الدعم الفني (support@goldpulselive.com)', en: 'Support (support@goldpulselive.com)' },
        ]).map((l) => (
          <button
            key={l.url}
            type="button"
            onClick={() => void openExternalUrl(l.url)}
            className="w-full flex items-center justify-between py-1"
          >
            <span>{isAr ? l.ar : l.en}</span>
            <ExternalLink className="w-3.5 h-3.5 text-[#94A3B8]" />
          </button>
        ))}
      </div>

      <IosNativeAdSlot slotKey="ios:settings:2" variant="compact" priority={8} />
    </div>
  );
};
