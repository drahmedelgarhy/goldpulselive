import React, { useState } from 'react';
import { Mail, Send, CheckCircle2, ShieldCheck, Newspaper, AlertCircle } from 'lucide-react';
import { authService } from '../../services/authService';

interface NewsletterSectionProps {
  className?: string;
}

export const NewsletterSection: React.FC<NewsletterSectionProps> = ({ className = '' }) => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setStatus('error');
      setMessage('الرجاء إدخال بريد إلكتروني صحيح');
      return;
    }

    setStatus('loading');
    setMessage('');

    try {
      const user = authService.getCurrentUser();
      const res = await fetch('/api/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          source: 'newsletter_footer_widget',
          userId: user?.id,
          membershipTier: user?.membershipPlan || user?.role || 'free'
        })
      });

      const data = await res.json();
      if (data.success) {
        setStatus('success');
        setMessage('تم الاشتراك بنجاح في القائمة البريدية لمنصة نبض الذهب مباشر!');
        setEmail('');
      } else {
        setStatus('error');
        setMessage(data.error || 'حدث خطأ أثناء الاشتراك. حاول مرة أخرى.');
      }
    } catch (err: any) {
      setStatus('error');
      setMessage('تعذر الاتصال بالخادم. يرجى التحقق من الاتصال بالإنترنت.');
    }
  };

  return (
    <div className={`goldprice-panel p-6 sm:p-8 border border-[#C9A24B]/30 relative overflow-hidden ${className}`}>
      {/* Background glow */}
      <div className="absolute top-0 right-0 w-64 h-64 bg-[#C9A24B]/5 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 flex flex-col lg:flex-row items-center justify-between gap-6">
        
        {/* Left Info */}
        <div className="max-w-xl text-right">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-extrabold mb-3">
            <Newspaper className="w-3.5 h-3.5 text-[#D4D7DE]" />
            <span>النشرة البريدية اليومية الخاصة بأسواق الذهب</span>
          </div>

          <h3 className="font-black text-xl sm:text-2xl text-[#F5F6F8] tracking-tight">
            اشترك الآن في القائمة البريدية الرسمية لـ GoldPulse Live
          </h3>

          <p className="text-xs sm:text-sm text-[#D4D7DE] mt-2 leading-relaxed font-medium">
            احصل على ملخص يومي حصري لأسعار الذهب الفورية، تقارير التضخم، وتحليلات الأسواق مباشرة إلى صندوق بريدك.
          </p>
        </div>

        {/* Right Form */}
        <div className="w-full lg:w-auto min-w-0 sm:min-w-[420px]">
          {status === 'success' ? (
            <div className="bg-[#111115] border border-[#C9A24B]/40 rounded-2xl p-4 flex items-center gap-3 text-[#F5F6F8] text-xs font-bold animate-in fade-in">
              <CheckCircle2 className="w-6 h-6 shrink-0 text-[#D4D7DE]" />
              <span>{message}</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-2">
              <div className="relative flex items-center">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="أدخل بريدك الإلكتروني (e.g. name@goldpulselive.com)"
                  required
                  className="w-full pl-24 sm:pl-28 pr-10 sm:pr-11 py-3.5 bg-[#050506] border border-white/15 focus:border-[#C9A24B] text-[#F5F6F8] text-xs font-medium rounded-2xl outline-none transition-all placeholder:text-[#8A8F99] shadow-inner"
                />
                <Mail className="w-5 h-5 text-[#D4D7DE] absolute right-3.5 pointer-events-none" />

                <button
                  type="submit"
                  disabled={status === 'loading'}
                  className="absolute left-1.5 py-2.5 px-3 sm:px-4 bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {status === 'loading' ? (
                    <div className="w-4 h-4 border-2 border-[#050506] border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>اشترك الآن</span>
                      <Send className="w-3.5 h-3.5 rotate-180" />
                    </>
                  )}
                </button>
              </div>

              {status === 'error' && (
                <div className="flex items-center gap-1.5 text-[#D4D7DE] text-[11px] font-bold px-2 pt-1">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#B0B5BF]" />
                  <span>{message}</span>
                </div>
              )}

              <div className="flex items-center justify-between text-[10px] text-[#8A8F99] font-medium px-2">
                <span className="flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#D4D7DE]" /> لا توجد إعلانات عشوائية، يمكنك إلغاء الاشتراك بنقرة واحدة.
                </span>
              </div>
            </form>
          )}
        </div>

      </div>
    </div>
  );
};
