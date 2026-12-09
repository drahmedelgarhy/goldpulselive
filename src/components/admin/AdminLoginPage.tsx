import React, { useState } from 'react';
import { ShieldCheck, Lock, Mail, Eye, EyeOff, ArrowRight, ShieldAlert, KeyRound, Home } from 'lucide-react';
import { authService } from '../../services/authService';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';

interface AdminLoginPageProps {
  onLoginSuccess: () => void;
  onNavigateHome?: () => void;
}

export const AdminLoginPage: React.FC<AdminLoginPageProps> = ({ onLoginSuccess, onNavigateHome }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading || isGoogleLoading) return;
    setErrorMessage(null);
    setIsLoading(true);

    try {
      // Unified single login flow (Firebase Auth -> Server Session Sync -> Server RBAC Check in AdminContainer)
      const fbResult = await authService.login(email, password);
      if (fbResult.success) {
        onLoginSuccess();
        return;
      }

      setErrorMessage(
        fbResult.message || 'بيانات الاعتماد غير صحيحة أو تعذر إتمام المصادقة.'
      );
    } catch {
      setErrorMessage('حدث خطأ أثناء محاولة تسجيل الدخول. أعد المحاولة بعد لحظات.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGoogleAdminLogin = async () => {
    if (isLoading || isGoogleLoading) return;
    setErrorMessage(null);
    setIsGoogleLoading(true);
    try {
      const res = await authService.loginWithGoogle();
      if (!res.success) {
        setErrorMessage(res.message || 'تعذر تسجيل الدخول بواسطة Google.');
        return;
      }
      // Server RBAC inside AdminContainer will deterministically authorize Super Admin / Admin roles or show 'forbidden' for regular users
      onLoginSuccess();
    } catch {
      setErrorMessage('حدث خطأ أثناء مصادقة Google.');
    } finally {
      setIsGoogleLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F6F8] flex items-center justify-center p-4 font-['Cairo',sans-serif] relative overflow-hidden dir-rtl">
      <div className="absolute inset-0 bg-[radial-gradient(#17171D_1px,transparent_1px)] [background-size:24px_24px] opacity-35 pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="text-center mb-7 space-y-3">
          <div className="flex justify-center">
            <GoldPriceLogo variant="full" className="h-12 w-auto" showPulse={true} />
          </div>
          <div>
            <h1 className="text-xl font-black text-[#F5F6F8] tracking-tight">لوحة الإدارة المركزية — نبض الذهب مباشر</h1>
            <p className="text-xs text-[#8A8F99] font-medium mt-1">
              دخول موحّد بنفس جلسة الحساب على المنصة والتحكم الأمني من الخادم
            </p>
          </div>
        </div>

        <div className="bg-[#0A0A0D]/95 backdrop-blur-xl rounded-3xl border border-[#C9A24B]/35 p-6 sm:p-8 shadow-2xl space-y-5">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <span className="text-xs font-bold text-[#D4D7DE] flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-[#D4D7DE]" />
              مصادقة المسؤول المعتمد
            </span>
            <span className="text-[10px] font-mono text-[#D4D7DE] bg-[#111115] px-2.5 py-0.5 rounded-full border border-white/15 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3" />
              Unified Session
            </span>
          </div>

          {errorMessage && (
            <div className="bg-[#111115] border border-white/20 p-3.5 rounded-2xl text-[#F5F6F8] text-xs font-bold flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleAdminLogin}
            disabled={isGoogleLoading || isLoading}
            className="w-full py-3 rounded-2xl bg-[#111115] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/40 text-[#F5F6F8] text-xs font-black transition-all flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
          >
            {isGoogleLoading ? (
              <div className="w-4 h-4 border-2 border-[#D4D7DE] border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <span className="w-5 h-5 rounded-full bg-[#F5F6F8] text-[#050506] font-black text-[11px] flex items-center justify-center">G</span>
                <span>الدخول السريع بحساب Google المعتمد</span>
              </>
            )}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-white/10" />
            <span className="px-3 text-[11px] text-[#8A8F99] font-bold">أو بالبريد الإلكتروني</span>
            <div className="flex-1 border-t border-white/10" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#D4D7DE] block">بريد المسؤول</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="أدخل بريد المسؤول"
                  className="w-full pr-10 pl-3 py-3 rounded-2xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B] font-mono transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#D4D7DE] block">كلمة المرور</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="أدخل كلمة المرور"
                  className="w-full pr-10 pl-10 py-3 rounded-2xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B] font-mono transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isGoogleLoading}
              className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:brightness-110 text-[#050506] text-xs font-black transition-all shadow-xl flex items-center justify-center gap-2 disabled:opacity-50 mt-2 cursor-pointer"
            >
              {isLoading ? (
                <div className="w-5 h-5 border-2 border-[#050506] border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>تسجيل الدخول إلى لوحة الإدارة</span>
                  <ArrowRight className="w-4 h-4 rotate-180" />
                </>
              )}
            </button>
          </form>

          {onNavigateHome && (
            <button
              type="button"
              onClick={onNavigateHome}
              className="w-full py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-xs font-bold text-[#D4D7DE] flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>العودة إلى الموقع الرئيسي</span>
            </button>
          )}
        </div>

        <div className="text-center mt-6 text-[11px] text-[#8A8F99] font-medium">
          GoldPulse Live Enterprise Control Panel • Protected Session
        </div>
      </div>
    </div>
  );
};
