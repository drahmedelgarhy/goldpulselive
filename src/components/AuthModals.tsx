import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  CheckCircle2,
  Eye,
  EyeOff,
  AlertCircle,
  AtSign,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { authService } from '../services/authService';
import { firebaseAuthService } from '../services/firebaseAuthService';
import { ga4Service } from '../services/ga4Service';
import { nativeMobileService } from '../services/nativeMobileService';
import { GoldPriceLogo } from './brand/GoldPriceLogo';
import { useLanguage } from '../providers/AppConfigProvider';

interface AuthModalsProps {
  isOpen: boolean;
  mode: 'login' | 'register' | 'forgot';
  onClose: () => void;
  onSwitchMode: (newMode: 'login' | 'register' | 'forgot') => void;
  onSuccessLogin?: () => void;
}

export const AuthModals: React.FC<AuthModalsProps> = ({
  isOpen,
  mode,
  onClose,
  onSwitchMode,
  onSuccessLogin,
}) => {
  const { language, dir } = useLanguage();
  const isAr = language === 'ar';

  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isOtpStep, setIsOtpStep] = useState(false);
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [emailVerifyNotice, setEmailVerifyNotice] = useState(false);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Reset errors and messages when switching mode
  React.useEffect(() => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsOtpStep(false);
    setEmailVerifyNotice(false);
  }, [mode, isOpen]);

  if (!isOpen) return null;

  const currentUser = authService.getCurrentUser();
  if (authService.isLoggedIn() && currentUser) {
    const isAdminUser = authService.isAdminUser(currentUser);
    return (
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget && !isSubmitting) onClose();
        }}
        className="fixed inset-0 bg-[#050506]/85 backdrop-blur-md z-[80] flex items-center justify-center p-4"
      >
        <div
          data-preserve-dark="true"
          onClick={(e) => e.stopPropagation()}
          dir={dir}
          className="bg-[#0A0A0D] rounded-3xl max-w-md w-full p-6 sm:p-8 border border-white/10 shadow-2xl relative animate-fadeIn text-start"
        >
          <button
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="absolute top-5 end-5 text-[#8A8F99] hover:text-[#F5F6F8] p-1.5 rounded-xl bg-[#050506] border border-white/10 hover:border-[#C9A24B]/50 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="text-center mb-6 space-y-2">
            <GoldPriceLogo variant="full" className="h-12 w-auto mx-auto" showPulse={false} />
            <h3 className="font-black text-xl text-[#F5F6F8]">
              {isAr ? 'أنت مسجل الدخول بالفعل' : 'You are already signed in'}
            </h3>
            <p className="text-xs text-[#D4D7DE]">
              {isAr ? (
                <>
                  مرحباً بك <strong className="text-[#F5F6F8]">{currentUser.fullName || currentUser.username}</strong> ({currentUser.email}). حسابك نشط حالياً.
                </>
              ) : (
                <>
                  Welcome back <strong className="text-[#F5F6F8]">{currentUser.fullName || currentUser.username}</strong> ({currentUser.email}). Your account is active.
                </>
              )}
            </p>
          </div>
          <div className="space-y-3">
            {isAdminUser && (
              <button
                onClick={() => {
                  onClose();
                  window.history.pushState(null, '', '/admin');
                  window.dispatchEvent(new PopStateEvent('popstate'));
                }}
                className="goldprice-btn-gold w-full py-3.5 rounded-xl font-black text-xs shadow-lg transition cursor-pointer flex items-center justify-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{isAr ? 'فتح لوحة الإدارة المركزية (Super Admin)' : 'Open Master Admin Console'}</span>
              </button>
            )}
            <button
              onClick={() => {
                onClose();
                window.history.pushState(null, '', '/dashboard');
                window.dispatchEvent(new PopStateEvent('popstate'));
              }}
              className={`w-full py-3.5 rounded-xl font-black text-xs shadow-lg transition cursor-pointer ${
                isAdminUser
                  ? 'bg-[#111115] border border-white/15 text-[#F5F6F8] hover:bg-[#17171D]'
                  : 'goldprice-btn-gold'
              }`}
            >
              {isAr ? 'المتابعة للوحة تحكم العضو' : 'Continue to Member Dashboard'}
            </button>
            <button
              onClick={() => {
                authService.logout();
                onClose();
              }}
              className="w-full py-3 rounded-xl bg-[#111115] border border-white/15 text-[#D4D7DE] font-bold text-xs hover:bg-[#17171D] hover:text-[#F5F6F8] transition cursor-pointer"
            >
              {isAr ? 'تسجيل الخروج بالحساب الحالي' : 'Sign out of current account'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const handleGoogleLogin = async () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const res = await authService.loginWithGoogle();
      if (res.success) {
        ga4Service.trackAuthOutcome(mode === 'register' ? 'sign_up' : 'login', 'google');
        setSuccessMessage(res.message || 'تم تسجيل الدخول بنجاح عبر Google!');
        setTimeout(() => {
          onClose();
          if (onSuccessLogin) onSuccessLogin();
        }, 1000);
      } else {
        setErrorMessage(res.message || 'فشل تسجيل الدخول بواسطة Google');
      }
    } catch (e: any) {
      setErrorMessage(e?.message || 'حدث خطأ في الاتصال بخدمة Google');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckFirebaseEmailVerified = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);
    try {
      const res = await authService.verifyEmailOTP(pendingVerifyEmail);
      if (!res.success) {
        setErrorMessage(res.message || 'لم يتم تأكيد البريد الإلكتروني بعد عبر رابط Firebase.');
        return;
      }
      setSuccessMessage('تم تأكيد بريدك الإلكتروني عبر Firebase بنجاح! جاري تحويلك...');
      setTimeout(() => {
        setIsOtpStep(false);
        onClose();
        if (onSuccessLogin) onSuccessLogin();
      }, 1000);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Password Strength Calculation
  const getPasswordStrength = (pass: string) => {
    if (!pass) return { score: 0, label: isAr ? 'ضعيفة جداً' : 'Very weak', color: 'bg-[#8A8F99]/40' };
    let score = 0;
    if (pass.length >= 8) score++;
    if (/[A-Z]/.test(pass) || /[0-9]/.test(pass)) score++;
    if (/[^A-Za-z0-9]/.test(pass)) score++;

    if (score === 1) return { score: 33, label: isAr ? 'ضعيفة' : 'Weak', color: 'bg-[#8A8F99]' };
    if (score === 2) return { score: 66, label: isAr ? 'متوسطة' : 'Medium', color: 'bg-[#C8CBD2]' };
    return { score: 100, label: isAr ? 'قوية جداً' : 'Very strong', color: 'bg-[#C9A24B]' };
  };

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);
    setIsSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await authService.login(email || username, password);
        if (!res.success) {
          if (res.user && !res.user.isEmailVerified) {
            setPendingVerifyEmail(res.user.email);
            setIsOtpStep(true);
            setSuccessMessage(res.message);
            return;
          }
          setErrorMessage(res.message || 'فشل تسجيل الدخول');
          return;
        }
        ga4Service.trackAuthOutcome('login', 'email');
        setSuccessMessage('تم تسجيل الدخول بنجاح! جاري تحويلك للوحة التحكم...');
        setTimeout(() => {
          onClose();
          if (onSuccessLogin) onSuccessLogin();
        }, 1000);
      } else if (mode === 'register') {
        const res = await authService.register({
          username,
          fullName,
          email,
          password,
          confirmPassword,
        });
        if (!res.success) {
          setErrorMessage(res.message || 'فشل إنشاء الحساب');
          return;
        }
        ga4Service.trackAuthOutcome('sign_up', 'email');
        if (firebaseAuthService.isAvailable()) {
          setEmailVerifyNotice(true);
          setSuccessMessage(
            res.message ||
              'تم إنشاء حسابك بنجاح عبر Firebase! تم إرسال رابط تفعيل إلى بريدك الإلكتروني.'
          );
          setTimeout(() => {
            onClose();
            if (onSuccessLogin) onSuccessLogin();
          }, 1400);
        } else {
          setPendingVerifyEmail(email);
          setIsOtpStep(true);
          setSuccessMessage('تم إنشاء الحساب! يتم تأكيد البريد الإلكتروني حصرياً عبر رابط Firebase Authentication.');
        }
      } else if (mode === 'forgot') {
        const res = await authService.requestPasswordReset(email);
        if (!res.success) {
          setErrorMessage(res.message);
          return;
        }
        setSuccessMessage(res.message);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className="fixed inset-0 bg-[#050506]/85 backdrop-blur-sm z-[80] flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        dir={dir}
        className="gpl-crystal-slab rounded-3xl max-w-sm sm:max-w-md w-full p-5 sm:p-6 shadow-2xl relative my-auto max-h-[92vh] overflow-y-auto animate-fadeIn text-start"
      >
        {/* Close Button X */}
        <button
          onClick={onClose}
          type="button"
          aria-label={isAr ? 'إغلاق' : 'Close'}
          className="absolute top-4 end-4 text-[#8A8F99] hover:text-[#F5F6F8] p-1.5 rounded-lg bg-[#050506] border border-white/10 hover:border-[#C9A24B]/50 transition cursor-pointer z-20"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Compact Logo Badge Header */}
        <div className="text-center mb-4 space-y-1.5 pt-1">
          <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/40 flex items-center justify-center mx-auto shadow-inner mb-2">
            <GoldPriceLogo variant="icon" className="h-7 w-7" showPulse={false} />
          </div>
          <h3 className="font-extrabold text-base sm:text-lg text-[#F5F6F8]">
            {isOtpStep
              ? isAr
                ? 'تأكيد البريد الإلكتروني عبر Firebase'
                : 'Verify Your Email via Firebase'
              : mode === 'login'
              ? isAr
                ? 'تسجيل الدخول إلى GoldPulse Live'
                : 'Sign In to GoldPulse Live'
              : mode === 'register'
              ? isAr
                ? 'إنشاء حساب جديد في GoldPulse Live'
                : 'Create Your GoldPulse Live Account'
              : isAr
                ? 'استعادة كلمة المرور'
                : 'Reset Your Password'}
          </h3>
          <p className="text-[11px] sm:text-xs text-[#8A8F99] max-w-xs mx-auto leading-relaxed">
            {isOtpStep
              ? isAr
                ? `تم إرسال رابط التفعيل عبر Firebase Authentication إلى بريدك الإلكتروني: ${pendingVerifyEmail}`
                : `A verification link was sent via Firebase Authentication to: ${pendingVerifyEmail}`
              : mode === 'login'
              ? isAr
                ? 'سجل دخولك لمتابعة أسعار الذهب والأسواق والتحليلات الحية'
                : 'Sign in to track live gold prices, markets, and real-time analysis'
              : mode === 'register'
              ? isAr
                ? 'سجل حسابك للحصول على العضوية المجانية وتنبيهات الأسعار فوراً'
                : 'Create your free account for price alerts and portfolio tracking'
              : isAr
                ? 'أدخل بريدك الإلكتروني المسجل لإرسال رابط إعادة تعيين كلمة المرور عبر Firebase'
                : 'Enter your registered email to receive a Firebase password reset link'}
          </p>
        </div>

        {/* Feedback Messages */}
        {errorMessage && (
          <div className="mb-3 p-3 rounded-xl bg-[#111115] border border-white/25 text-[#F5F6F8] text-xs font-bold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-[#D4D7DE]" />
            <span className="leading-tight">{errorMessage}</span>
          </div>
        )}

        {successMessage && (
          <div className="mb-3 p-3 rounded-xl bg-[#111115] border border-[#C9A24B]/45 text-[#F5F6F8] text-xs font-bold flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-[#D4D7DE]" />
              <span className="leading-tight">{successMessage}</span>
            </div>
            {emailVerifyNotice && (
              <button
                type="button"
                onClick={async () => {
                  const res = await authService.resendVerificationEmail();
                  setSuccessMessage(res.message);
                }}
                className="text-[11px] text-[#D4D7DE] hover:underline self-start cursor-pointer mt-1 font-bold"
              >
                إعادة إرسال رابط تأكيد البريد الإلكتروني
              </button>
            )}
          </div>
        )}

        {/* Prominent Google Sign-In (Login & Register modes) */}
        {!isOtpStep && mode !== 'forgot' && nativeMobileService.isGoogleSignInAvailableOnCurrentShell() && (
          <div className="mb-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={isSubmitting}
              className="gpl-crystal-pill w-full py-3 px-4 rounded-full text-[#18181B] dark:text-[#F5F6F8] font-extrabold text-xs flex items-center justify-center gap-3 transition-all cursor-pointer disabled:opacity-50 group"
            >
              <svg className="w-4 h-4 shrink-0 transition-transform group-hover:scale-110" viewBox="0 0 24 24">
                <path
                  fill="#EA4335"
                  d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.2 9 5 12 5z"
                />
                <path
                  fill="#4285F4"
                  d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12 0 14.8s.7 5.1 1.9 7.5l3.7-2.9c-.2-.7-.4-1.5-.4-2.3z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.2-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"
                />
              </svg>
              <span>
                {mode === 'login'
                  ? isAr
                    ? 'تسجيل الدخول السريع عبر Google'
                    : 'Continue with Google'
                  : isAr
                    ? 'التسجيل السريع باستخدام Google'
                    : 'Sign up with Google'}
              </span>
            </button>

            <div className="flex items-center gap-3 my-3">
              <div className="flex-1 h-px bg-white/10" />
              <span className="text-[10px] text-[#8A8F99] font-bold">
                {mode === 'login'
                  ? isAr
                    ? 'أو بالبريد الإلكتروني'
                    : 'or continue with email'
                  : isAr
                    ? 'أو إنشاء حساب بالبريد'
                    : 'or sign up with email'}
              </span>
              <div className="flex-1 h-px bg-white/10" />
            </div>
          </div>
        )}

        {/* Firebase Email Link Verification Step */}
        {isOtpStep ? (
          <form onSubmit={handleCheckFirebaseEmailVerified} className="space-y-3.5 text-xs font-bold">
            <div className="p-3.5 rounded-xl bg-[#111115] border border-[#C9A24B]/35 text-[11px] text-[#D4D7DE] leading-relaxed flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#C9A24B] shrink-0 mt-0.5" />
              <span>
                {isAr ? (
                  <>
                    يرجى فتح رسالة التفعيل المرسلة من <strong className="text-[#F5F6F8]">Firebase Authentication</strong> والضغط على الرابط، ثم الضغط على الزر أدناه للمتابعة.
                  </>
                ) : (
                  <>
                    Please open the verification email from <strong className="text-[#F5F6F8]">Firebase Authentication</strong>, click the link, then press the button below to continue.
                  </>
                )}
              </span>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="goldprice-btn-gold w-full h-11 rounded-xl font-extrabold text-xs shadow-md transition cursor-pointer disabled:opacity-50"
            >
              {isSubmitting
                ? isAr
                  ? 'جاري التحقق من Firebase...'
                  : 'Verifying via Firebase...'
                : isAr
                  ? 'تحققت من البريد — متابعة'
                  : 'I verified my email — Continue'}
            </button>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={async () => {
                setErrorMessage(null);
                setIsSubmitting(true);
                const res = await authService.resendVerificationEmail();
                setIsSubmitting(false);
                if (res.success) {
                  setSuccessMessage(res.message);
                } else {
                  setErrorMessage(res.message);
                }
              }}
              className="w-full h-10 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#F5F6F8] font-bold text-xs transition cursor-pointer disabled:opacity-50"
            >
              {isAr ? 'إعادة إرسال رابط التفعيل عبر Firebase' : 'Resend Firebase Verification Link'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setIsOtpStep(false)}
                className="text-xs text-[#8A8F99] hover:text-[#F5F6F8] underline cursor-pointer"
              >
                {isAr ? 'الرجوع لصفحة الدخول' : 'Back to Sign In'}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs font-bold">
            {/* Registration Fields */}
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-[11px] text-[#D4D7DE] mb-1">
                    {isAr ? 'اسم المستخدم (أحرف إنجليزية وأرقام):' : 'Username:'}
                  </label>
                  <div className="relative" dir="ltr">
                    <AtSign className="w-4 h-4 text-[#8A8F99] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase().trim())}
                      placeholder="ahmed_ali"
                      className="w-full h-10 sm:h-11 ps-9 pe-3 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono text-xs transition-colors"
                      dir="ltr"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-[#D4D7DE] mb-1">
                    {isAr ? 'الاسم بالكامل:' : 'Full Name:'}
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-[#8A8F99] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      required
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={isAr ? 'الاسم الثلاثي أو الثنائي' : 'Your full name'}
                      className="w-full h-10 sm:h-11 ps-9 pe-3 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] focus:border-[#C9A24B] outline-none text-xs transition-colors"
                    />
                  </div>
                </div>
              </>
            )}

            {/* Email Field */}
            <div>
              <label className="block text-[11px] text-[#D4D7DE] mb-1">
                {mode === 'login'
                  ? isAr
                    ? 'البريد الإلكتروني أو اسم المستخدم:'
                    : 'Email or Username:'
                  : isAr
                    ? 'البريد الإلكتروني:'
                    : 'Email Address:'}
              </label>
              <div className="relative" dir="ltr">
                <Mail className="w-4 h-4 text-[#8A8F99] absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  required
                  type={mode === 'login' ? 'text' : 'email'}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={mode === 'login' ? 'user@domain.com / username' : 'name@example.com'}
                  className="w-full h-10 sm:h-11 ps-9 pe-3 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono text-[11px] sm:text-xs transition-colors"
                  dir="ltr"
                />
              </div>
            </div>

            {/* Password Field */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-[11px] text-[#D4D7DE]">
                    {isAr ? 'كلمة المرور:' : 'Password:'}
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => onSwitchMode('forgot')}
                      className="text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline text-[10px] font-bold cursor-pointer"
                    >
                      {isAr ? 'نسيت كلمة المرور؟' : 'Forgot password?'}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A8F99] absolute start-3 top-3.5" />
                  <input
                    required
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 sm:h-11 ps-9 pe-9 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono text-xs transition-colors"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute end-3 top-3 text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Strength Meter on Registration */}
                {mode === 'register' && password.length > 0 && (
                  <div className="mt-1.5 space-y-1">
                    <div className="flex justify-between text-[10px] text-[#8A8F99]">
                      <span>{isAr ? 'قوة كلمة المرور:' : 'Password strength:'}</span>
                      <span className="font-bold text-[#F5F6F8]">{strength.label}</span>
                    </div>
                    <div className="w-full h-1 bg-[#050506] rounded-full overflow-hidden border border-white/10">
                      <div
                        className={`h-full ${strength.color} transition-all duration-300`}
                        style={{ width: `${strength.score}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Confirm Password Field on Register */}
            {mode === 'register' && (
              <div>
                <label className="block text-[11px] text-[#D4D7DE] mb-1">
                  {isAr ? 'تأكيد كلمة المرور:' : 'Confirm Password:'}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#8A8F99] absolute start-3 top-3.5" />
                  <input
                    required
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full h-10 sm:h-11 ps-9 pe-9 rounded-xl border border-white/10 bg-[#050506] text-[#F5F6F8] focus:border-[#C9A24B] outline-none font-mono text-xs transition-colors"
                    dir="ltr"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute end-3 top-3 text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer"
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            {/* Remember Me Checkbox */}
            {mode === 'login' && (
              <div className="flex items-center gap-2 pt-0.5">
                <input
                  type="checkbox"
                  id="remember"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded accent-[#C9A24B] w-3.5 h-3.5 cursor-pointer"
                />
                <label htmlFor="remember" className="text-[#8A8F99] text-[11px] cursor-pointer select-none">
                  {isAr ? 'تذكر بيانات الدخول' : 'Remember my session'}
                </label>
              </div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting}
              className="goldprice-btn-gold w-full h-11 rounded-xl font-black text-xs shadow-md active:scale-[0.98] transition disabled:opacity-50 cursor-pointer mt-2 flex items-center justify-center gap-2"
            >
              {isSubmitting ? (
                <div className="flex items-center gap-2">
                  <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>{isAr ? 'جاري المعالجة...' : 'Processing...'}</span>
                </div>
              ) : mode === 'login' ? (
                <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
              ) : mode === 'register' ? (
                <span>{isAr ? 'إنشاء الحساب مجاناً' : 'Create Free Account'}</span>
              ) : (
                <span>{isAr ? 'إرسال رابط استعادة كلمة المرور' : 'Send Password Reset Link'}</span>
              )}
            </button>

            {/* Footer Mode Switcher */}
            <div className="pt-3 text-center border-t border-white/10 text-xs text-[#8A8F99] font-normal space-y-2">
              {mode === 'login' ? (
                <>
                  <p className="text-[11px]">
                    {isAr ? 'ليس لديك حساب؟' : "Don't have an account?"}{' '}
                    <button
                      type="button"
                      onClick={() => onSwitchMode('register')}
                      className="font-extrabold text-[#F5F6F8] hover:underline cursor-pointer ms-1"
                    >
                      {isAr ? 'سجل الآن مجاناً' : 'Sign up free'}
                    </button>
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        window.history.pushState(null, '', '/admin');
                        window.dispatchEvent(new PopStateEvent('popstate'));
                      }}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline cursor-pointer"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{isAr ? 'دخول لوحة الإدارة المركزية' : 'Open Master Admin Console'}</span>
                    </button>
                  </div>
                </>
              ) : mode === 'register' ? (
                <p className="text-[11px]">
                  {isAr ? 'لديك حساب بالفعل؟' : 'Already have an account?'}{' '}
                  <button
                    type="button"
                    onClick={() => onSwitchMode('login')}
                    className="font-extrabold text-[#F5F6F8] hover:underline cursor-pointer ms-1"
                  >
                    {isAr ? 'سجل دخولك هنا' : 'Sign in here'}
                  </button>
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => onSwitchMode('login')}
                  className="inline-flex items-center gap-1.5 font-bold text-[#F5F6F8] hover:underline text-[11px] cursor-pointer"
                >
                  <ArrowRight className="w-3.5 h-3.5" />
                  <span>{isAr ? 'العودة لصفحة تسجيل الدخول' : 'Back to Sign In'}</span>
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
