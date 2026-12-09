import React, { useState, useEffect } from'react';
import { Mail, Send, CheckCircle2, AlertTriangle, ShieldCheck, RefreshCw, Key, FileText, Check } from'lucide-react';

interface EmailAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const EmailAdminView: React.FC<EmailAdminViewProps> = ({ onSuccessToast }) => {
  const [status, setStatus] = useState<any>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  
  // Test Email State
  const [testEmail, setTestEmail] = useState('');
  const [recipientName, setRecipientName] = useState('أحمد علي');
  const [selectedTemplate, setSelectedTemplate] = useState('otp_verification');
  const [isSending, setIsSending] = useState(false);
  const [lastResult, setLastResult] = useState<any>(null);

  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const res = await fetch('/api/email/status');
      const data = await res.json();
      setStatus(data);
    } catch (e) {
      console.error('Failed to fetch email status', e);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleTestSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail || !testEmail.includes('@')) {
      alert('يرجى إدخال بريد إلكتروني صحيح لإجراء الاختبار');
      return;
    }

    setIsSending(true);
    setLastResult(null);

    try {
      const res = await fetch('/api/email/test-send', {
        method:'POST',
        headers: {'Content-Type':'application/json' },
        body: JSON.stringify({
          templateType: selectedTemplate,
          to: testEmail,
          name: recipientName,
        }),
      });

      const data = await res.json();
      setLastResult(data);

      if (data.success) {
        onSuccessToast(`تم إرسال بريد الاختبار بنجاح عبر Resend إلى (${testEmail})! ✉️`);
      } else {
        alert(`نتيجة الاختبار: ${data.message || data.error}`);
      }
    } catch (err: any) {
      setLastResult({ success: false, error: err.message ||'حدث خطأ في الاتصال بسيرفر الإرسال' });
    } finally {
      setIsSending(false);
    }
  };

  const templatesList = [
    { id:'otp_verification', name:'رمز التحقق OTP Verification', sender:'no-reply@goldpulselive.com', icon:'�' },
    { id:'welcome', name:'رسالة الترحب بالمنضمين الجدد Welcome', sender:'hello@goldpulselive.com', icon:'' },
    { id:'email_verification', name:'تأكيد البريد الإلكتروني Email Verification', sender:'no-reply@goldpulselive.com', icon:'�' },
    { id:'password_reset', name:'إعادة تعيين كلمة المرور Password Reset', sender:'no-reply@goldpulselive.com', icon:'�' },
    { id:'payment_success', name:'تأكيد نجاح عملية الدفع Payment Success', sender:'payment@goldpulselive.com', icon:'�' },
    { id:'membership_activated', name:'تفعيل العضوية الملكية Membership Activated', sender:'payment@goldpulselive.com', icon:'�' },
    { id:'membership_expiring', name:'تنبيه قرب انتهاء الاشتراك Membership Expiring', sender:'payment@goldpulselive.com', icon:'⏰' },
    { id:'invoice', name:'الفاتورة الضريبية Invoice', sender:'payment@goldpulselive.com', icon:'�' },
    { id:'support', name:'تأكيد تذكرة الدعم الفني Contact Support', sender:'support@goldpulselive.com', icon:'🎧' },
  ];

  return (
    <div className="space-y-6 dir-rtl font-sans">
      
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#F5F6F8]" />
            إدارة خادم البريد والقوالب الإلكترونية (Resend Email Service)
          </h1>
          <p className="text-xs text-gray-400 font-medium mt-1">
            ربط دومين goldpulselive.com، اختبار إرسال جميع القوالب والرسائل، والتحقق من مفاتيح RESEND_API_KEY
          </p>
        </div>

        <button
          onClick={fetchStatus}
          className="px-3.5 py-2 rounded-2xl bg-[#111115] border border-white/15 text-gray-300 hover:text-white transition flex items-center gap-2 text-xs font-bold"
        >
          <RefreshCw className={`w-4 h-4 ${loadingStatus ?'animate-spin' :''}`} />
          <span>تحديث حالة الخدمة</span>
        </button>
      </div>

      {/* Resend Domain & API Key Status Card */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <div className="flex items-center justify-between border-b border-white/15 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#C9A24B] flex items-center justify-center text-[#050506] font-black">
              R
            </div>
            <div>
              <h2 className="text-sm font-black text-white">حالة الربط مع Resend (goldpulselive.com)</h2>
              <span className="text-[10px] text-gray-400 font-mono">Domain: goldpulselive.com</span>
            </div>
          </div>

          {status?.hasApiKey ? (
            <span className="px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4" />
              <span>مفتاح RESEND_API_KEY مفعّل ومضبوط ✓</span>
            </span>
          ) : (
            <span className="px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>مفتاح RESEND_API_KEY غير موجود في البيئة</span>
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-gray-400 text-[10px] block mb-1">البريد الإلكتروني العام والتفعيل:</span>
            <span className="font-mono text-[#F5F6F8] font-bold">no-reply@goldpulselive.com</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-gray-400 text-[10px] block mb-1">مرسل الفواتير والدفعات:</span>
            <span className="font-mono text-[#F5F6F8] font-bold">payment@goldpulselive.com</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-gray-400 text-[10px] block mb-1">مرسل رسائل الدعم الفني:</span>
            <span className="font-mono text-[#F5F6F8] font-bold">support@goldpulselive.com</span>
          </div>

          <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15">
            <span className="text-gray-400 text-[10px] block mb-1">مرسل الترحيب والإشعارات:</span>
            <span className="font-mono text-[#F5F6F8] font-bold">hello@goldpulselive.com</span>
          </div>
        </div>

        {!status?.hasApiKey && (
          <div className="p-4 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs leading-relaxed">
            <p className="font-bold mb-1 flex items-center gap-1.5">
              <Key className="w-4 h-4" />
              كيفية تفعيل إرسال البريد الإلكتروني الحقيقي عبر Resend:
            </p>
            <ol className="list-decimal list-inside space-y-1 text-[11px] text-gray-300">
              <li>قم بفتح لوحة تحكم حسابك في<a href="https://resend.com" target="_blank" rel="noreferrer" className="underline text-[#F5F6F8]">Resend.com</a>.</li>
              <li>قم بإنشاء API Key جديد مع منح الصلاحيات الكاملة لجميع النطاقات.</li>
              <li>أضف المفتاح في إعدادات البيئة بالرمز:<code className="bg-[#050506] px-1.5 py-0.5 rounded text-[#F5F6F8] font-mono">RESEND_API_KEY</code>.</li>
            </ol>
          </div>
        )}
      </div>

      {/* Live Email Testing Console */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl space-y-5">
        <div className="flex items-center gap-2 border-b border-white/15 pb-3">
          <Send className="w-5 h-5 text-[#F5F6F8]" />
          <h2 className="text-sm font-black text-white">منصة الاختبار الحقيقي لإرسال الرسائل والقوالب عبر Resend</h2>
        </div>

        <form onSubmit={handleTestSend} className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            
            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">البريد الإلكتروني المستهدف (To):</label>
              <input
                required
                type="email"
                placeholder="your-email@domain.com"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:border-[#C9A24B] outline-none font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">اسم المستلم في القالب (Name):</label>
              <input
                type="text"
                placeholder="أحمد علي"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-white focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-300 mb-1.5">اختر قالب البريد للاختبار:</label>
              <select
                value={selectedTemplate}
                onChange={(e) => setSelectedTemplate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-[#F5F6F8] font-bold focus:border-[#C9A24B] outline-none cursor-pointer"
              >
                {templatesList.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.icon} {t.name}
                  </option>
                ))}
              </select>
            </div>

          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={isSending}
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 transition cursor-pointer flex items-center gap-2 shadow-lg disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{isSending ?'جاري الإرسال عبر Resend...' :'إرسال البريد الإلكتروني للاختبار الآن'}</span>
            </button>
          </div>
        </form>

        {/* Dispatch Logs Result */}
        {lastResult && (
          <div className={`p-4 rounded-2xl border text-xs space-y-2 animate-fadeIn ${
            lastResult.success ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]' :'bg-[#111115] border-white/15 text-[#D4D7DE]'
          }`}>
            <div className="font-bold flex items-center justify-between">
              <span>{lastResult.success ?'✅ تم تنفيذ طلب الإرسال بنجاح' :'❌ فشل إرسال البريد الإلكتروني'}</span>
              {lastResult.resendId && (
                <span className="font-mono text-[10px] bg-[#050506] px-2 py-0.5 rounded border border-[#C9A24B]/35">
                  Resend ID: {lastResult.resendId}
                </span>
              )}
            </div>
            <p className="text-[11px] leading-relaxed">{lastResult.message || lastResult.error}</p>
            {lastResult.from && (
              <div className="text-[10px] font-mono text-gray-400">
                From: {lastResult.from} &rarr; To: {lastResult.to}
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
};
