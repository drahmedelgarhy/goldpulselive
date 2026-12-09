import React, { useState } from 'react';
import { X, Lock, Mail, Check, Key } from 'lucide-react';
import { adminService } from '../../services/adminService';

interface AdminCredentialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessToast: (msg: string) => void;
}

export const AdminCredentialsModal: React.FC<AdminCredentialsModalProps> = ({
  isOpen,
  onClose,
  onSuccessToast,
}) => {
  const currentCreds = adminService.getAdminCredentials();
  const [email, setEmail] = useState(currentCreds.email);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email || !email.includes('@')) {
      setErrorMsg('يرجى كتابة بريد إلكتروني صحيح');
      return;
    }

    if (newPassword) {
      if (newPassword.length < 8) {
        setErrorMsg('كلمة المرور الجديدة يجب أن تتكون من 8 خانات على الأقل');
        return;
      }
      if (newPassword !== confirmPassword) {
        setErrorMsg('كلمتا المرور غير متطابقتين');
        return;
      }
    }

    setIsLoading(true);
    try {
      const res = await adminService.updateAdminCredentials(email, newPassword || undefined);
      if (res.success) {
        onSuccessToast('تم تغيير بيانات الدخول الإلكتروني وكلمة السر بنجاح');
        setNewPassword('');
        setConfirmPassword('');
        onClose();
      } else {
        setErrorMsg(res.message || 'فشل التعديل');
      }
    } catch {
      setErrorMsg('حدث خطأ أثناء حفظ التحديثات');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md dir-rtl font-['Cairo',sans-serif]">
      <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl p-6 relative text-right">
        <button
          onClick={onClose}
          className="absolute top-4 left-4 p-1.5 rounded-full bg-[#111115] text-[#B0B5BF] hover:text-[#F5F6F8] border border-white/15"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 rounded-2xl bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35">
            <Key className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-black text-[#F5F6F8]">تعديل بيانات الحساب الإداري</h2>
            <p className="text-xs text-[#8A8F99]">تغيير البريد الإلكتروني وكلمة المرور المشفرة</p>
          </div>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-[#111115] border border-white/20 text-[#F5F6F8] text-xs font-bold">
            {errorMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#D4D7DE]">البريد الإلكتروني الجديد للآدمن</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-[#D4D7DE]">كلمة المرور الجديدة (اختياري)</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                placeholder="اتركها فارغة إذا لم ترد التغيير"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          {newPassword.length > 0 && (
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-[#D4D7DE]">تأكيد كلمة المرور الجديدة</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#8A8F99] absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  placeholder="تأكيد كلمة المرور"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full pr-10 pl-3 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 text-xs font-bold hover:bg-[#17171D]"
            >
              إلغاء
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-xl bg-[#C9A24B] hover:brightness-110 text-[#050506] text-xs font-black flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>حفظ الاعتمادات الجديدة</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
