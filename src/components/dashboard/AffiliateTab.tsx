import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Copy,
  CheckCircle2,
  QrCode,
  TrendingUp,
  Users,
  DollarSign,
  ArrowDownToLine,
  Clock,
  Share2,
  Building2,
  CreditCard,
  Phone,
  User,
  FileText,
  AlertCircle,
  RefreshCw
} from 'lucide-react';
import { UserProfile, AffiliateMetrics, CommissionRecord, WithdrawalRecord, AffiliateBreakdown } from '../../types/dashboard';
import { affiliateService } from '../../services/affiliateService';
import { UsdtLogoSVG, PaypalLogoSVG, InstapayLogoSVG, VodafoneCashLogoSVG } from '../common/PayoutLogos';

interface AffiliateTabProps {
  user: UserProfile;
  affiliate?: AffiliateMetrics;
}

export type PayoutMethodType = 'USDT (TRC20)' | 'PayPal' | 'InstaPay' | 'Vodafone Cash';

export const AffiliateTab: React.FC<AffiliateTabProps> = ({ user, affiliate: propAffiliate }) => {
  const [breakdown, setBreakdown] = useState<AffiliateBreakdown>(() =>
    affiliateService.getAffiliateBreakdown(user.id)
  );
  const [affiliateMetrics, setAffiliateMetrics] = useState<AffiliateMetrics>(() =>
    affiliateService.getMetrics(user.id, user.referralCode)
  );
  const [commissions, setCommissions] = useState<CommissionRecord[]>(() =>
    affiliateService.getCommissionsHistory(user.id)
  );
  const [withdrawalsHistory, setWithdrawalsHistory] = useState<WithdrawalRecord[]>(() =>
    affiliateService.getWithdrawalHistory(user.id)
  );

  useEffect(() => {
    const syncData = () => {
      setBreakdown(affiliateService.getAffiliateBreakdown(user.id));
      setAffiliateMetrics(affiliateService.getMetrics(user.id, user.referralCode));
      setCommissions(affiliateService.getCommissionsHistory(user.id));
      setWithdrawalsHistory(affiliateService.getWithdrawalHistory(user.id));
    };

    syncData();
    const unsubscribe = affiliateService.subscribe(syncData);
    return unsubscribe;
  }, [user.id, user.referralCode]);

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [withdrawalAmount, setWithdrawalAmount] = useState('100');
  const [payoutMethod, setPayoutMethod] = useState<PayoutMethodType>('USDT (TRC20)');
  
  // Method-specific input fields
  const [walletAddress, setWalletAddress] = useState('');
  const [paypalEmail, setPaypalEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');

  const [phoneError, setPhoneError] = useState('');
  const [withdrawMessage, setWithdrawMessage] = useState<{ success: boolean; msg: string } | null>(null);

  const handleCopy = (text: string, isLink: boolean) => {
    navigator.clipboard.writeText(text);
    if (isLink) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } else {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const validateEgyptianPhone = (num: string): boolean => {
    const cleaned = num.replace(/[\s\-\+]/g, '');
    return /^01[0125][0-9]{8}$/.test(cleaned);
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setPhoneError('');
    setWithdrawMessage(null);

    const amount = parseFloat(withdrawalAmount);
    if (isNaN(amount) || amount < 30) {
      setWithdrawMessage({ success: false, msg: 'الحد أدنى لسحب العمولات هو $30.' });
      return;
    }

    if (amount > breakdown.availableBalanceUsd) {
      setWithdrawMessage({ success: false, msg: 'رصيد العمولات المتاح للسحب غير كافٍ.' });
      return;
    }

    let finalDetails = '';

    if (payoutMethod === 'USDT (TRC20)') {
      if (!walletAddress.trim()) {
        setWithdrawMessage({ success: false, msg: 'يرجى إدخال عنوان محفظة USDT TRC20 الخاصة بك.' });
        return;
      }
      finalDetails = `عنوان المحفظة: ${walletAddress.trim()}${notes ? ' | ملاحظات: ' + notes.trim() : ''}`;
    } else if (payoutMethod === 'PayPal') {
      if (!paypalEmail.trim() || !paypalEmail.includes('@')) {
        setWithdrawMessage({ success: false, msg: 'يرجى إدخال بريد إلكتروني صحيح لحساب PayPal.' });
        return;
      }
      finalDetails = `البريد: ${paypalEmail.trim()}${notes ? ' | ملاحظات: ' + notes.trim() : ''}`;
    } else if (payoutMethod === 'InstaPay') {
      if (!fullName.trim()) {
        setWithdrawMessage({ success: false, msg: 'يرجى إدخال الاسم بالكامل المسجل في InstaPay.' });
        return;
      }
      if (!validateEgyptianPhone(phone)) {
        setPhoneError('يرجى إدخال رقم هاتف مصري صحيح يتكون من 11 رقماً ويبدأ بـ 01 (مثال: 01012345678)');
        setWithdrawMessage({ success: false, msg: 'يرجى تصحيح رقم هاتف InstaPay.' });
        return;
      }
      finalDetails = `الاسم: ${fullName.trim()} | الهاتف: ${phone.trim()}${notes ? ' | ملاحظات: ' + notes.trim() : ''}`;
    } else if (payoutMethod === 'Vodafone Cash') {
      if (!fullName.trim()) {
        setWithdrawMessage({ success: false, msg: 'يرجى إدخال الاسم بالكامل لصاحب المحفظة.' });
        return;
      }
      if (!validateEgyptianPhone(phone)) {
        setPhoneError('يرجى إدخال رقم هاتف فودافون كاش مصري صحيح يتكون من 11 رقماً ويبدأ بـ 01 (مثال: 01012345678)');
        setWithdrawMessage({ success: false, msg: 'يرجى تصحيح رقم هاتف Vodafone Cash.' });
        return;
      }
      finalDetails = `الاسم: ${fullName.trim()} | الرقم: ${phone.trim()}${notes ? ' | ملاحظات: ' + notes.trim() : ''}`;
    }

    const res = await affiliateService.requestWithdrawal(user.id, amount, payoutMethod, finalDetails);
    setWithdrawMessage({ success: res.success, msg: res.message });
    
    if (res.success) {
      setWithdrawalsHistory(affiliateService.getWithdrawalHistory(user.id));
      // Reset inputs
      setWalletAddress('');
      setPaypalEmail('');
      setFullName('');
      setPhone('');
      setNotes('');
    }

    setTimeout(() => setWithdrawMessage(null), 6000);
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      
      {/* Top Banner with Commission Rules */}
      <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-l from-[#111115] via-[#0B0B0F] to-[#070709] border border-white/15 relative overflow-hidden shadow-2xl">
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <span className="px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-black inline-flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />
              <span>نظام عمولات التسويق بالعمولة المتقدم</span>
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-[#F5F6F8]">ربح مستمر مع برنامج شركاء GoldPulse Live</h2>
            <p className="text-xs sm:text-sm text-[#B0B5BF] max-w-2xl">
              احصل على <strong className="text-[#F5F6F8]">20% عمولة فورية</strong> عند أول شراء لكل عميل، و <strong className="text-[#F5F6F8]">10% عمولة تجديد متكررة</strong> طوال فترة اشتراك العميل المرتبط بحسابك!
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#070709] border border-white/15 text-center w-full lg:w-auto">
            <span className="text-xs text-[#8A8F99] block mb-1">الرصيد المتاح للسحب الآن</span>
            <span className="text-3xl font-black text-[#F5F6F8] font-mono dir-ltr">${breakdown.availableBalanceUsd.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {/* Primary Affiliate Breakdown Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        
        {/* Card 1: Total Earned */}
        <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/15 relative overflow-hidden space-y-3 hover:border-[#C9A24B]/45 transition shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#8A8F99]">إجمالي الأرباح الكلي المحقق</span>
            <div className="w-10 h-10 rounded-xl bg-[#C9A24B] flex items-center justify-center text-[#050506] font-black shadow-md">
              <TrendingUp className="w-5 h-5" />
            </div>
          </div>
          <div className="text-3xl font-black text-[#F5F6F8] font-mono dir-ltr">
            ${breakdown.totalEarnedUsd.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#8A8F99]">مجموع عمولات الاشتراك الأول + التجديدات المتكررة</p>
        </div>

        {/* Card 2: New PRO Subscribers */}
        <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/15 relative overflow-hidden space-y-3 hover:border-[#C9A24B]/40 transition shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#F5F6F8] block">مشتركون PRO الجدد</span>
              <span className="text-[11px] font-bold text-[#D4D7DE]">
                {breakdown.newProSubscribersCount} مشترك جديد
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center border border-white/15">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr">
            +${breakdown.firstPurchaseCommissionsUsd.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#8A8F99]">عمولات فورية 20% من أول اشتراك لأعضائك المباشرين</p>
        </div>

        {/* Card 3: Recurring Renewals */}
        <div className="p-6 rounded-3xl bg-[#0B0B0F] border border-white/15 relative overflow-hidden space-y-3 hover:border-[#C9A24B]/45 transition shadow-xl">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-[#F5F6F8] block">التجديدات الشهرية المتكررة</span>
              <span className="text-[11px] font-bold text-[#D4D7DE]">
                {breakdown.recurringRenewalsCount} تجديدات
              </span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#111115] text-[#D4D7DE] flex items-center justify-center border border-white/15">
              <RefreshCw className="w-5 h-5" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#D4D7DE] font-mono dir-ltr">
            +${breakdown.recurringRenewalsCommissionsUsd.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#8A8F99]">عمولات متكررة 10% عند تجديد الاشتراكات الشهري</p>
        </div>

      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-[#22222A] space-y-2">
          <span className="text-xs font-bold text-[#8A8F99]">الزيارات الفرعية</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{breakdown.totalClicks}</div>
          <span className="text-[10px] text-[#8A8F99]">من إجمالي الضغطات</span>
        </div>

        <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-[#22222A] space-y-2">
          <span className="text-xs font-bold text-[#8A8F99]">المسجلون</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">{breakdown.totalRegistrations}</div>
          <span className="text-[10px] text-[#8A8F99]">معدل تحويل {breakdown.conversionRate}%</span>
        </div>

        <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-[#22222A] space-y-2">
          <span className="text-xs font-bold text-[#8A8F99]">إجمالي الأرباح التاريخية</span>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr">${breakdown.totalEarnedUsd.toFixed(2)}</div>
          <span className="text-[10px] text-[#8A8F99]">عمولات معتمدة ومسحوبة</span>
        </div>

        <div className="p-5 rounded-2xl bg-[#0B0B0F] border border-white/15 space-y-2">
          <span className="text-xs font-bold text-[#8A8F99]">العمولات القادمة</span>
          <div className="text-2xl font-black text-[#D4D7DE] font-mono dir-ltr">${breakdown.pendingCommissionUsd.toFixed(2)}</div>
          <span className="text-[10px] text-[#8A8F99]">قيد التأكيد والمعالجة</span>
        </div>
      </div>

      {/* Link & QR Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Link Generator */}
        <div className="lg:col-span-8 bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-[#22222A] space-y-6">
          <h3 className="text-base font-black text-[#F5F6F8] border-b border-[#22222A] pb-3">رابط الإحالة وكود الترويج الخاص بك</h3>

          <div className="space-y-4">
            <div className="space-y-2">
              <label className="text-xs font-bold text-[#D4D7DE] block">رابط الإحالة المباشر:</label>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#070709] border border-[#22222A]">
                <input
                  type="text"
                  readOnly
                  value={affiliateMetrics.referralLink}
                  className="w-full bg-transparent text-xs font-mono text-[#D4D7DE] outline-none px-2"
                />
                <button
                  onClick={() => handleCopy(affiliateMetrics.referralLink, true)}
                  className="px-4 py-2 rounded-lg bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs cursor-pointer flex items-center gap-1 shrink-0 transition"
                >
                  {copiedLink ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedLink ? 'تم النسخ!' : 'نسخ الرابط'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-bold text-[#D4D7DE] block">كود الإحالة الترويجي:</label>
              <div className="flex items-center gap-2 p-2 rounded-xl bg-[#070709] border border-[#22222A]">
                <input
                  type="text"
                  readOnly
                  value={affiliateMetrics.referralCode}
                  className="w-full bg-transparent text-xs font-mono font-black text-[#F5F6F8] outline-none px-2"
                />
                <button
                  onClick={() => handleCopy(affiliateMetrics.referralCode, false)}
                  className="px-4 py-2 rounded-lg bg-[#17171D] border border-white/10 text-[#F5F6F8] font-bold text-xs hover:bg-[#22222A] cursor-pointer flex items-center gap-1 shrink-0"
                >
                  {copiedCode ? <CheckCircle2 className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedCode ? 'تم النسخ!' : 'نسخ الكود'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* QR Code */}
        <div className="lg:col-span-4 bg-[#0B0B0F] rounded-3xl p-6 border border-[#22222A] flex flex-col items-center justify-center text-center space-y-4">
          <QrCode className="w-6 h-6 text-[#D4D7DE]" />
          <h4 className="text-xs font-black text-[#F5F6F8]">رمز QR المخصص للترويج</h4>
          <div className="p-3 bg-white rounded-2xl shadow-xl">
            <img src={affiliateMetrics.qrCodeUrl} alt="QR Referral Code" className="w-32 h-32" />
          </div>
          <p className="text-[11px] text-[#8A8F99]">امسح الكود ضوئياً للتوجيه الفوري لصفحة التسجيل عبر رابطك.</p>
        </div>

      </div>

      {/* Withdrawal Form */}
      <div className="bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-[#22222A] space-y-6">
        <div className="flex items-center justify-between border-b border-[#22222A] pb-3">
          <h3 className="text-base font-black text-[#F5F6F8] flex items-center gap-2">
            <Wallet className="w-5 h-5 text-[#D4D7DE]" />
            <span>طلب سحب العمولات والأرباح</span>
          </h3>
          <span className="text-xs text-[#8A8F99] font-bold">
            الحد الأدنى: <strong className="text-[#F5F6F8]">$30</strong>
          </span>
        </div>

        {withdrawMessage && (
          <div className={`p-4 rounded-2xl border text-xs font-bold flex items-center gap-2 animate-fadeIn ${
            withdrawMessage.success ? 'bg-[#111115] border-[#C9A24B]/45 text-[#F5F6F8]' : 'bg-[#141418] border-white/20 text-[#B0B5BF]'
          }`}>
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{withdrawMessage.msg}</span>
          </div>
        )}

        <form onSubmit={handleWithdraw} className="space-y-6 text-xs">
          
          {/* Method Selection Cards */}
          <div className="space-y-2">
            <label className="text-[#D4D7DE] font-bold block">اختر طريقة السحب المناسبة:</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              
              {/* 1. USDT (TRC20) */}
              <button
                type="button"
                onClick={() => {
                  setPayoutMethod('USDT (TRC20)');
                  setPhoneError('');
                }}
                className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center relative ${
                  payoutMethod === 'USDT (TRC20)'
                    ? 'bg-[#17171D] border-[#C9A24B] text-[#F5F6F8] ring-1 ring-[#C9A24B]/45 shadow-lg'
                    : 'bg-[#070709] border-[#22222A] text-[#8A8F99] hover:border-white/25 hover:text-[#D4D7DE]'
                }`}
              >
                <UsdtLogoSVG className="h-6 w-auto" />
                <span className="font-extrabold text-xs">USDT (TRC20)</span>
                {payoutMethod === 'USDT (TRC20)' && (
                  <span className="w-2 h-2 rounded-full bg-[#C9A24B] absolute top-2 right-2" />
                )}
              </button>

              {/* 2. PayPal */}
              <button
                type="button"
                onClick={() => {
                  setPayoutMethod('PayPal');
                  setPhoneError('');
                }}
                className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center relative ${
                  payoutMethod === 'PayPal'
                    ? 'bg-[#17171D] border-[#C9A24B] text-[#F5F6F8] ring-1 ring-[#C9A24B]/45 shadow-lg'
                    : 'bg-[#070709] border-[#22222A] text-[#8A8F99] hover:border-white/25 hover:text-[#D4D7DE]'
                }`}
              >
                <PaypalLogoSVG className="h-6 w-auto" />
                <span className="font-extrabold text-xs">PayPal</span>
                {payoutMethod === 'PayPal' && (
                  <span className="w-2 h-2 rounded-full bg-[#C9A24B] absolute top-2 right-2" />
                )}
              </button>

              {/* 3. InstaPay */}
              <button
                type="button"
                onClick={() => {
                  setPayoutMethod('InstaPay');
                  setPhoneError('');
                }}
                className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center relative ${
                  payoutMethod === 'InstaPay'
                    ? 'bg-[#17171D] border-[#C9A24B] text-[#F5F6F8] ring-1 ring-[#C9A24B]/45 shadow-lg'
                    : 'bg-[#070709] border-[#22222A] text-[#8A8F99] hover:border-white/25 hover:text-[#D4D7DE]'
                }`}
              >
                <InstapayLogoSVG className="h-6 w-auto" />
                <span className="font-extrabold text-xs">InstaPay</span>
                {payoutMethod === 'InstaPay' && (
                  <span className="w-2 h-2 rounded-full bg-[#C9A24B] absolute top-2 right-2" />
                )}
              </button>

              {/* 4. Vodafone Cash */}
              <button
                type="button"
                onClick={() => {
                  setPayoutMethod('Vodafone Cash');
                  setPhoneError('');
                }}
                className={`p-3.5 rounded-2xl border flex flex-col items-center justify-center gap-2 transition cursor-pointer text-center relative ${
                  payoutMethod === 'Vodafone Cash'
                    ? 'bg-[#17171D] border-[#C9A24B] text-[#F5F6F8] ring-1 ring-[#C9A24B]/45 shadow-lg'
                    : 'bg-[#070709] border-[#22222A] text-[#8A8F99] hover:border-white/25 hover:text-[#D4D7DE]'
                }`}
              >
                <VodafoneCashLogoSVG className="h-6 w-auto" />
                <span className="font-extrabold text-xs">Vodafone Cash</span>
                {payoutMethod === 'Vodafone Cash' && (
                  <span className="w-2 h-2 rounded-full bg-[#C9A24B] absolute top-2 right-2" />
                )}
              </button>

            </div>
          </div>

          {/* Dynamic Input Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#070709] p-5 rounded-2xl border border-[#22222A]">
            
            {/* Amount Field (Always present) */}
            <div className="space-y-1.5 sm:col-span-2">
              <label className="text-[#D4D7DE] font-bold flex items-center justify-between">
                <span>المبلغ المراد سحبه ($):</span>
                <span className="text-[11px] text-[#8A8F99]">
                  الرصيد المتاح: <span className="text-[#F5F6F8] font-mono font-bold">${breakdown.availableBalanceUsd.toFixed(2)}</span>
                </span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="30"
                  step="any"
                  max={breakdown.availableBalanceUsd}
                  value={withdrawalAmount}
                  onChange={(e) => setWithdrawalAmount(e.target.value)}
                  placeholder="30"
                  className="w-full p-3 pl-8 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
                <DollarSign className="w-4 h-4 text-[#8A8F99] absolute left-2.5 top-3.5" />
              </div>
            </div>

            {/* Conditional Fields based on payoutMethod */}

            {/* 1. USDT (TRC20) Fields */}
            {payoutMethod === 'USDT (TRC20)' && (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#D4D7DE] font-bold block">عنوان محفظة USDT (شبكة TRC20):</label>
                <input
                  type="text"
                  value={walletAddress}
                  onChange={(e) => setWalletAddress(e.target.value)}
                  placeholder="مثال: T9xZ83kV..."
                  className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>
            )}

            {/* 2. PayPal Fields */}
            {payoutMethod === 'PayPal' && (
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-[#D4D7DE] font-bold block">البريد الإلكتروني لحساب PayPal:</label>
                <input
                  type="email"
                  value={paypalEmail}
                  onChange={(e) => setPaypalEmail(e.target.value)}
                  placeholder="example@paypal.com"
                  className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>
            )}

            {/* 3. InstaPay Fields */}
            {payoutMethod === 'InstaPay' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">الاسم بالكامل (كما في InstaPay):</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أدخل الاسم الثلاثي/الرباعي"
                      className="w-full p-3 pr-9 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                    />
                    <User className="w-4 h-4 text-[#8A8F99] absolute right-3 top-3.5" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">رقم الهاتف المسجل في InstaPay:</label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (phoneError) setPhoneError('');
                      }}
                      placeholder="01012345678"
                      className={`w-full p-3 pr-9 rounded-xl bg-[#0B0B0F] border text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none ${
                        phoneError ? 'border-white/25' : 'border-[#22222A]'
                      }`}
                    />
                    <Phone className="w-4 h-4 text-[#8A8F99] absolute right-3 top-3.5" />
                  </div>
                  {phoneError ? (
                    <span className="text-[11px] text-[#B0B5BF] font-bold block">{phoneError}</span>
                  ) : (
                    <span className="text-[10px] text-[#8A8F99] block">رقم هاتف مصري يتكون من 11 رقماً ويبدأ بـ 01</span>
                  )}
                </div>
              </>
            )}

            {/* 4. Vodafone Cash Fields */}
            {payoutMethod === 'Vodafone Cash' && (
              <>
                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">الاسم بالكامل (صاحب المحفظة):</label>
                  <div className="relative">
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="أدخل الاسم الثلاثي/الرباعي"
                      className="w-full p-3 pr-9 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] focus:border-[#C9A24B] outline-none"
                    />
                    <User className="w-4 h-4 text-[#8A8F99] absolute right-3 top-3.5" />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[#D4D7DE] font-bold block">رقم هاتف Vodafone Cash:</label>
                  <div className="relative">
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (phoneError) setPhoneError('');
                      }}
                      placeholder="01012345678"
                      className={`w-full p-3 pr-9 rounded-xl bg-[#0B0B0F] border text-[#F5F6F8] font-mono focus:border-[#C9A24B] outline-none ${
                        phoneError ? 'border-white/25' : 'border-[#22222A]'
                      }`}
                    />
                    <Phone className="w-4 h-4 text-[#8A8F99] absolute right-3 top-3.5" />
                  </div>
                  {phoneError ? (
                    <span className="text-[11px] text-[#B0B5BF] font-bold block">{phoneError}</span>
                  ) : (
                    <span className="text-[10px] text-[#8A8F99] block">رقم هاتف مصري يتكون من 11 رقماً ويبدأ بـ 01</span>
                  )}
                </div>
              </>
            )}

            {/* Optional Notes Field (For all methods) */}
            <div className="space-y-1.5 sm:col-span-2 pt-1">
              <label className="text-[#D4D7DE] font-bold flex items-center gap-1">
                <span>ملاحظات إضافية</span>
                <span className="text-[#8A8F99] font-normal">(اختياري):</span>
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="أضف أي ملاحظات أو تعليمات خاصة بالتحويل إن وجدت..."
                className="w-full p-3 rounded-xl bg-[#0B0B0F] border border-[#22222A] text-[#F5F6F8] outline-none focus:border-[#C9A24B]"
              />
            </div>

          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs shadow-lg active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowDownToLine className="w-4 h-4" />
            <span>تأكيد تقديم طلب السحب بـ ${withdrawalAmount || '30'} عبر {payoutMethod}</span>
          </button>
        </form>

        {/* Withdrawal History Table */}
        {withdrawalsHistory.length > 0 && (
          <div className="pt-6 border-t border-[#22222A] space-y-3">
            <h4 className="text-xs font-black text-[#F5F6F8] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#8A8F99]" />
              <span>سجل طلبات السحب الخاصة بك</span>
            </h4>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-right">
                <thead>
                  <tr className="border-b border-[#22222A] text-[#8A8F99] font-bold">
                    <th className="py-2.5 px-3">المبلغ</th>
                    <th className="py-2.5 px-3">وسيلة السحب</th>
                    <th className="py-2.5 px-3">البيانات / التفاصيل</th>
                    <th className="py-2.5 px-3">التاريخ</th>
                    <th className="py-2.5 px-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#22222A]/60 text-[#D4D7DE]">
                  {withdrawalsHistory.map((wth) => (
                    <tr key={wth.id} className="hover:bg-[#070709]/50 transition">
                      <td className="py-3 px-3 font-mono font-black text-[#F5F6F8] dir-ltr">${wth.amountUsd.toFixed(2)}</td>
                      <td className="py-3 px-3 font-bold">
                        {wth.paymentMethod === 'InstaPay' && (
                          <span className="inline-flex items-center gap-1 text-[#D4D7DE] bg-[#111115] px-2 py-0.5 rounded border border-[#C9A24B]/35">
                            InstaPay
                          </span>
                        )}
                        {wth.paymentMethod === 'Vodafone Cash' && (
                          <span className="inline-flex items-center gap-1 text-[#D4D7DE] bg-[#111115] px-2 py-0.5 rounded border border-white/15">
                            Vodafone Cash
                          </span>
                        )}
                        {wth.paymentMethod === 'PayPal' && (
                          <span className="inline-flex items-center gap-1 text-[#D4D7DE] bg-[#111115] px-2 py-0.5 rounded border border-white/15">
                            PayPal
                          </span>
                        )}
                        {wth.paymentMethod === 'USDT (TRC20)' && (
                          <span className="inline-flex items-center gap-1 text-[#D4D7DE] bg-[#111115] px-2 py-0.5 rounded border border-[#C9A24B]/35">
                            USDT (TRC20)
                          </span>
                        )}
                        {wth.paymentMethod !== 'InstaPay' && wth.paymentMethod !== 'Vodafone Cash' && wth.paymentMethod !== 'PayPal' && wth.paymentMethod !== 'USDT (TRC20)' && (
                          <span>{wth.paymentMethod}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-[#8A8F99] max-w-[220px] truncate" title={wth.walletOrBankDetails}>
                        {wth.walletOrBankDetails}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-[#8A8F99]">
                        {new Date(wth.requestedAt).toLocaleDateString('ar-EG')}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`px-2 py-0.5 rounded-full font-bold text-[10px] ${
                          wth.status === 'completed'
                            ? 'bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/40'
                            : wth.status === 'rejected'
                            ? 'bg-[#111115] text-[#8A8F99] border border-white/15'
                            : 'bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/35'
                        }`}>
                          {wth.status === 'completed' ? 'مكتمل' : wth.status === 'rejected' ? 'مرفوض' : 'قيد المراجعة'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>

    </div>
  );
};
