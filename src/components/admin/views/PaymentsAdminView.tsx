import React, { useState, useEffect } from'react';
import {
  DollarSign,
  ShieldCheck,
  CreditCard,
  Wallet,
  CheckCircle2,
  XCircle,
  Eye,
  Clock,
  Settings,
  Filter,
  Search,
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  Sliders,
  Copy,
  Check,
  User,
  Mail,
  FileText,
  Crosshair,
  Maximize2
} from'lucide-react';
import { paymentService } from'../../../services/paymentService';
import { TransactionRecord, PaymentStatus } from'../../../types/payment';
import { PaymentSettingsAdminView } from'./PaymentSettingsAdminView';
import { PaymentProvidersAdminView } from'./PaymentProvidersAdminView';
import { PaymentWebhooksAdminView } from'./PaymentWebhooksAdminView';

interface PaymentsAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const PaymentsAdminView: React.FC<PaymentsAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<'providers' |'usdt' |'paypal' |'kashier' |'webhooks' |'settings'>('usdt');
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    paymentService.getAllTransactions()
  );
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals & Rejection/Info state
  const [previewScreenshotUrl, setPreviewScreenshotUrl] = useState<string | null>(null);
  const [rejectionModalTx, setRejectionModalTx] = useState<TransactionRecord | null>(null);
  const [rejectionReason, setRejectionReason] = useState<string>('');
  
  const [requestInfoModalTx, setRequestInfoModalTx] = useState<TransactionRecord | null>(null);
  const [adminNotes, setAdminNotes] = useState<string>('');

  const [selectedDetailTx, setSelectedDetailTx] = useState<TransactionRecord | null>(null);
  const [copiedTxid, setCopiedTxid] = useState<boolean>(false);

  const [isProcessing, setIsProcessing] = useState<boolean>(false);

  useEffect(() => {
    const reload = () => setTransactions(paymentService.getAllTransactions());
    reload();
    const unsub = paymentService.subscribe(reload);
    return () => unsub();
  }, []);

  const handleApprove = async (tx: TransactionRecord) => {
    if (window.confirm(`هل أنت تأكد من الموافقة على تحويل USDT بمبلغ $${tx.amountUsd} والتفعيل الفوري لـ (${tx.item.nameAr})؟`)) {
      setIsProcessing(true);
      try {
        const res = await paymentService.approveUSDTSubmission(tx.id,'الإدارة الحالية');
        if (res.success) {
          onSuccessToast(res.message);
        } else {
          alert(res.message);
        }
      } finally {
        setIsProcessing(false);
      }
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectionModalTx || !rejectionReason.trim()) return;

    setIsProcessing(true);
    try {
      const res = await paymentService.rejectUSDTSubmission(
        rejectionModalTx.id,
        rejectionReason.trim(),
'الإدارة الحالية'
      );
      if (res.success) {
        onSuccessToast(res.message);
        setRejectionModalTx(null);
        setRejectionReason('');
      } else {
        alert(res.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRequestInfoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestInfoModalTx || !adminNotes.trim()) return;

    setIsProcessing(true);
    try {
      const res = await paymentService.requestMoreInfoUSDTSubmission(
        requestInfoModalTx.id,
        adminNotes.trim(),
'الإدارة الحالية'
      );
      if (res.success) {
        onSuccessToast(res.message);
        setRequestInfoModalTx(null);
        setAdminNotes('');
      } else {
        alert(res.message);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  // Filter logic
  const filteredUSDT = transactions.filter((t) => {
    if (t.gateway !=='usdt') return false;
    if (statusFilter !=='all' && t.status !== statusFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        t.userName.toLowerCase().includes(q) ||
        t.userEmail.toLowerCase().includes(q) ||
        t.item.nameAr.toLowerCase().includes(q) ||
        (t.txid && t.txid.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const paypalTxList = transactions.filter((t) => t.gateway ==='paypal');
  const kashierTxList = transactions.filter((t) => t.gateway ==='kashier');

  const pendingCount = transactions.filter(
    (t) => t.gateway ==='usdt' && t.status ==='pending_verification'
  ).length;

  return (
    <div className="space-y-6 font-['Cairo',sans-serif] dir-rtl">
      
      {/* Top Header Navigation */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-black text-white flex items-center gap-2">
            <DollarSign className="w-6 h-6 text-[#F5F6F8]" />
            لوحة الإدارة المالية وبوابات الدفع (Financial & Payments Dashboard)
          </h1>
          <p className="text-xs text-gray-400 font-medium mt-1">
            إدارة طلبات التحقق من USDT، مدفوعات Kashier و PayPal وإعدادات المفاتيح والمحفظة
          </p>
        </div>

        {/* View Tabs */}
        <div className="flex items-center gap-1.5 bg-[#050506] p-1.5 rounded-2xl border border-white/15 overflow-x-auto">
          <button
            onClick={() => setActiveTab('providers')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab ==='providers'
                ?'bg-[#C9A24B] text-[#050506] shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            <span>بوابات الدفع (Payment Gateways)</span>
          </button>

          <button
            onClick={() => setActiveTab('usdt')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition relative cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
              activeTab ==='usdt'
                ?'bg-[#17171D] text-[#050506] shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            <span>طلبات USDT</span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-white text-[10px] font-black animate-pulse">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('kashier')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab ==='kashier'
                ?'bg-[#17171D] text-white shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            معاملات Kashier
          </button>

          <button
            onClick={() => setActiveTab('paypal')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab ==='paypal'
                ?'bg-[#C9A24B] text-[#050506] shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            معاملات PayPal
          </button>

          <button
            onClick={() => setActiveTab('webhooks')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
              activeTab ==='webhooks'
                ?'bg-[#17171D] text-white shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            � سجلات Webhooks
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-xl text-xs font-black transition cursor-pointer whitespace-nowrap ${
              activeTab ==='settings'
                ?'bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35 shadow-md'
                :'text-gray-400 hover:text-white'
            }`}
          >
            إعدادات التوكنز
          </button>
        </div>
      </div>

      {/* TAB 0: PAYMENT PROVIDERS MANAGEMENT */}
      {activeTab ==='providers' && (
        <PaymentProvidersAdminView onSuccessToast={onSuccessToast} />
      )}

      {/* TAB WEBHOOKS: WEBHOOKS LOGS & URLS */}
      {activeTab ==='webhooks' && (
        <PaymentWebhooksAdminView onSuccessToast={onSuccessToast} />
      )}

      {/* TAB 1: USDT VERIFICATION */}
      {activeTab ==='usdt' && (
        <div className="space-y-6">
          
          {/* Filters Bar */}
          <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Filter className="w-4 h-4 text-gray-400 shrink-0" />
              <span className="text-xs font-bold text-gray-300">حالة الطلب:</span>
              
              <div className="flex items-center gap-1.5">
                {[
                  { key:'all', label:'الكل' },
                  { key:'pending_verification', label:'قيد التحقق (Pending)', badge: pendingCount },
                  { key:'completed', label:'المقبولة' },
                  { key:'rejected', label:'المرفوضة' },
                ].map((f) => (
                  <button
                    key={f.key}
                    onClick={() => setStatusFilter(f.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      statusFilter === f.key
                        ?'bg-[#C9A24B]/15 text-[#F5F6F8] border border-[#C9A24B]/35'
                        :'bg-[#050506] text-gray-400 border border-white/15'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Search Input */}
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 text-gray-500 absolute top-1/2 -translate-y-1/2 right-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم أو البريد أو TXID..."
                className="w-full pl-3 pr-9 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none focus:border-[#C9A24B]"
              />
            </div>
          </div>

          {/* Table of USDT Requests */}
          <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#050506] text-gray-400 font-bold border-b border-white/15">
                  <tr>
                    <th className="py-4 px-3">رقم الطلب</th>
                    <th className="py-4 px-3">اسم العضو</th>
                    <th className="py-4 px-3">اسم المستخدم</th>
                    <th className="py-4 px-3">البريد الإلكتروني</th>
                    <th className="py-4 px-3">الباقة المطلوبة</th>
                    <th className="py-4 px-3">قيمة الاشتراك</th>
                    <th className="py-4 px-3">طريقة الدفع</th>
                    <th className="py-4 px-3 text-center">الإيصال</th>
                    <th className="py-4 px-3">TXID / هاش التحويل</th>
                    <th className="py-4 px-3">وقت الإرسال</th>
                    <th className="py-4 px-3">الحالة</th>
                    <th className="py-4 px-3 text-center">التفاصيل والقرار</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {filteredUSDT.length === 0 ? (
                    <tr>
                      <td colSpan={12} className="py-12 text-center text-gray-500 font-bold">
                        لا توجد طلبات تحويل USDT مطابقة للفلاتر حالياً.
                      </td>
                    </tr>
                  ) : (
                    filteredUSDT.map((tx) => (
                      <tr key={tx.id} className="hover:bg-[#050506]/70 transition group">
                        
                        {/* Request ID */}
                        <td className="py-4 px-3 font-mono font-bold text-[#F5F6F8]">
                          #{tx.id}
                        </td>

                        {/* Name */}
                        <td className="py-4 px-3 font-black text-white">
                          {tx.userName}
                        </td>

                        {/* Username */}
                        <td className="py-4 px-3 font-mono text-gray-400 text-[11px]">
                          @{tx.userName.toLowerCase().replace(/\s+/g,'_')}
                        </td>

                        {/* Email */}
                        <td className="py-4 px-3 font-mono text-gray-300 text-[11px]">
                          {tx.userEmail}
                        </td>

                        {/* Package */}
                        <td className="py-4 px-3 font-bold text-[#F5F6F8]">
                          {tx.item.nameAr}
                        </td>

                        {/* Amount */}
                        <td className="py-4 px-3 font-mono font-black text-[#F5F6F8]">
                          ${tx.amountUsd} USDT
                        </td>

                        {/* Method */}
                        <td className="py-4 px-3 font-bold text-gray-300">
                          <span className="px-2 py-0.5 rounded-md bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px]">
                            USDT (TRC20)
                          </span>
                        </td>

                        {/* Screenshot */}
                        <td className="py-4 px-3 text-center">
                          {tx.screenshotUrl ? (
                            <button
                              onClick={() => setPreviewScreenshotUrl(tx.screenshotUrl!)}
                              className="px-2 py-1 rounded-lg bg-[#050506] border border-white/15 text-gray-300 hover:text-[#F5F6F8] hover:border-[#C9A24B]/45 transition text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                              title="معاينة الصورة"
                            >
                              <Eye className="w-3 h-3" /> صورة
                            </button>
                          ) : (
                            <span className="text-gray-600 text-[10px]">بدون صورة</span>
                          )}
                        </td>

                        {/* TXID */}
                        <td className="py-4 px-3 font-mono text-gray-300 text-[11px] max-w-[120px] truncate" title={tx.txid}>
                          {tx.txid ? tx.txid :<span className="text-gray-600">غير مدخل</span>}
                        </td>

                        {/* Time */}
                        <td className="py-4 px-3 font-mono text-gray-400 text-[10px]">
                          {new Date(tx.createdAt).toLocaleString('ar-EG')}
                        </td>

                        {/* Status */}
                        <td className="py-4 px-3">
                          {(tx.status ==='pending_verification' || tx.status ==='pending') && (
                            <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black inline-flex items-center gap-1 whitespace-nowrap">
                              <Clock className="w-3 h-3" /> قيد التحقق (Pending)
                            </span>
                          )}
                          {tx.status ==='completed' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black inline-flex items-center gap-1 whitespace-nowrap">
                              <CheckCircle2 className="w-3 h-3" /> مقبول ومفعل
                            </span>
                          )}
                          {tx.status ==='rejected' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-[10px] font-black inline-flex items-center gap-1 whitespace-nowrap" title={tx.rejectionReason}>
                              <XCircle className="w-3 h-3" /> مرفوض
                            </span>
                          )}
                          {tx.status ==='need_more_info' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] border border-white/15 text-[10px] font-black inline-flex items-center gap-1 whitespace-nowrap" title={tx.adminNotes}>
                              <MessageSquare className="w-3 h-3" /> طلب توضيح
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-3 text-center">
                          <div className="flex items-center justify-center gap-1.5 flex-wrap">
                            <button
                              onClick={() => setSelectedDetailTx(tx)}
                              className="px-2.5 py-1 rounded-xl bg-[#050506] text-[#F5F6F8] border border-[#C9A24B]/35 hover:bg-[#C9A24B] hover:text-[#050506] font-black text-[11px] transition cursor-pointer flex items-center gap-1"
                            >
                              <Eye className="w-3 h-3" /> التفاصيل
                            </button>

                            {(tx.status ==='pending_verification' || tx.status ==='pending' || tx.status ==='need_more_info') && (
                              <>
                                <button
                                  onClick={() => handleApprove(tx)}
                                  disabled={isProcessing}
                                  className="px-2 py-1 rounded-xl bg-[#17171D] text-[#050506] font-black text-[10px] hover:bg-[#1E1E26] transition shadow-md cursor-pointer"
                                  title="تفعيل العضوية فوراً"
                                >
                                  موافقة
                                </button>

                                <button
                                  onClick={() => setRequestInfoModalTx(tx)}
                                  disabled={isProcessing}
                                  className="px-2 py-1 rounded-xl bg-[#111115] text-[#F5F6F8] border border-white/15 font-bold text-[10px] hover:bg-[#1E1E26] hover:text-white transition cursor-pointer"
                                  title="طلب توضيح"
                                >
                                  توضيح
                                </button>

                                <button
                                  onClick={() => setRejectionModalTx(tx)}
                                  disabled={isProcessing}
                                  className="px-2 py-1 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 font-bold text-[10px] hover:bg-[#1E1E26] hover:text-white transition cursor-pointer"
                                  title="رفض الطلب"
                                >
                                  رفض
                                </button>
                              </>
                            )}
                          </div>
                        </td>

                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

        </div>
      )}

      {/* TAB 2: KASHIER TRANSACTIONS */}
      {activeTab ==='kashier' && (
        <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/15 space-y-4 shadow-2xl">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#F5F6F8]" />
            سجل معاملات بوابة Kashier (بطاقات فيزا / ميزة / فودافون كاش)
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#050506] text-gray-400 font-bold border-b border-white/15">
                <tr>
                  <th className="py-3 px-4">رقم المعاملة (Order ID)</th>
                  <th className="py-3 px-4">المستخدم</th>
                  <th className="py-3 px-4">وسيلة الدفع</th>
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-4">المبلغ</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {kashierTxList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-gray-500 font-bold">
                      لا توجد معاملات Kashier مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  kashierTxList.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#050506]/50 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#F5F6F8]">{tx.gatewayTransactionId}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{tx.userName}</td>
                      <td className="py-3.5 px-4 font-bold text-gray-300">{tx.kashierChannel ||'Visa/Mastercard'}</td>
                      <td className="py-3.5 px-4 font-bold text-[#F5F6F8]">{tx.item.nameAr}</td>
                      <td className="py-3.5 px-4 font-mono font-black text-[#F5F6F8]">${tx.amountUsd}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-400">{new Date(tx.createdAt).toLocaleString('ar-EG')}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black">
                          ناجحة (Success)
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: PAYPAL TRANSACTIONS */}
      {activeTab ==='paypal' && (
        <div className="bg-[#0A0A0D] rounded-3xl p-6 border border-white/15 space-y-4 shadow-2xl">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#F5F6F8]" />
            سجل معاملات بوابة PayPal المباشرة
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#050506] text-gray-400 font-bold border-b border-white/15">
                <tr>
                  <th className="py-3 px-4">PayPal Transaction ID</th>
                  <th className="py-3 px-4">المستخدم</th>
                  <th className="py-3 px-4">المنتج</th>
                  <th className="py-3 px-4">المبلغ</th>
                  <th className="py-3 px-4">التاريخ</th>
                  <th className="py-3 px-4">الحالة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {paypalTxList.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-gray-500 font-bold">
                      لا توجد معاملات PayPal مسجلة بعد.
                    </td>
                  </tr>
                ) : (
                  paypalTxList.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#050506]/50 transition">
                      <td className="py-3.5 px-4 font-mono font-bold text-[#F5F6F8]">{tx.gatewayTransactionId}</td>
                      <td className="py-3.5 px-4 font-bold text-white">{tx.userName}</td>
                      <td className="py-3.5 px-4 font-bold text-[#F5F6F8]">{tx.item.nameAr}</td>
                      <td className="py-3.5 px-4 font-mono font-black text-[#F5F6F8]">${tx.amountUsd}</td>
                      <td className="py-3.5 px-4 font-mono text-gray-400">{new Date(tx.createdAt).toLocaleString('ar-EG')}</td>
                      <td className="py-3.5 px-4">
                        <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black">
                          مكتمالة (Completed)
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: SETTINGS */}
      {activeTab ==='settings' && (
        <PaymentSettingsAdminView onSuccessToast={onSuccessToast} />
      )}

      {/* MODAL 1: SCREENSHOT PREVIEW */}
      {previewScreenshotUrl && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-2xl w-full space-y-4 text-center">
            <h3 className="text-sm font-black text-white">إيصال تحويل USDT المرفق</h3>
            <div className="max-h-[70vh] overflow-y-auto rounded-2xl border border-white/15">
              <img src={previewScreenshotUrl} alt="USDT Screenshot" className="w-full h-auto" />
            </div>
            <button
              onClick={() => setPreviewScreenshotUrl(null)}
              className="px-6 py-2.5 rounded-xl bg-[#050506] text-white font-bold text-xs border border-white/15 hover:bg-[#17171D]"
            >
              إغلاق النافذة
            </button>
          </div>
        </div>
      )}

      {/* MODAL 2: REJECTION REASON PROMPT */}
      {rejectionModalTx && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4">
            <h3 className="text-base font-black text-white flex items-center gap-2">
              <XCircle className="w-5 h-5 text-[#D4D7DE]" />
              رفض طلب تحويل USDT
            </h3>

            <p className="text-xs text-gray-300">
              أنت على وشك رفض طلب<strong className="text-white">{rejectionModalTx.userName}</strong> لـ{''}
              <strong className="text-[#F5F6F8]">{rejectionModalTx.item.nameAr}</strong> ($
              {rejectionModalTx.amountUsd}). يرجى توضيح سبب الرفض ليظهر للمستخدم:
            </p>

            <form onSubmit={handleRejectSubmit} className="space-y-4">
              <textarea
                rows={3}
                required
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                placeholder="مثال: الصورة غير واضحة / لم يصل أي تحويل على المحفظة بنفس الـ TXID..."
                className="w-full p-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none focus:border-[#C9A24B]"
              />

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectionModalTx(null)}
                  className="px-4 py-2 rounded-xl bg-[#050506] text-gray-400 text-xs font-bold"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2 rounded-xl bg-[#17171D] text-white font-black text-xs hover:bg-[#1E1E26] transition"
                >
                  تأكيد الرفض وإرسال السبب
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: FULL REQUEST DETAILS VIEW */}
      {selectedDetailTx && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/90 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-2xl w-full space-y-6 text-right my-8 shadow-2xl relative">
            
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="space-y-1">
                <span className="text-[10px] font-bold text-[#F5F6F8] uppercase tracking-wider block">
                  تفاصيل طلب الدفع #{selectedDetailTx.id}
                </span>
                <h3 className="text-base font-black text-white flex items-center gap-2">
                  <FileText className="w-5 h-5 text-[#F5F6F8]" />
                  طلب اشتراك USDT ({selectedDetailTx.item.nameAr})
                </h3>
              </div>
              <button
                onClick={() => setSelectedDetailTx(null)}
                className="p-2 rounded-xl bg-[#050506] text-gray-400 hover:text-white border border-white/15 transition cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Status Badge & Time Banner */}
            <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between flex-wrap gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs text-gray-400 font-bold">حالة الطلب:</span>
                {(selectedDetailTx.status ==='pending_verification' || selectedDetailTx.status ==='pending') && (
                  <span className="px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-black inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5" /> قيد التحقق (Pending Verification)
                  </span>
                )}
                {selectedDetailTx.status ==='completed' && (
                  <span className="px-3 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-black inline-flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" /> مقبول ومفعل (Active PRO/VIP)
                  </span>
                )}
                {selectedDetailTx.status ==='rejected' && (
                  <span className="px-3 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-xs font-black inline-flex items-center gap-1.5">
                    <XCircle className="w-3.5 h-3.5" /> مرفوض (Rejected)
                  </span>
                )}
                {selectedDetailTx.status ==='need_more_info' && (
                  <span className="px-3 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-white/15 text-xs font-black inline-flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5" /> مطلوب توضيح (Need Info)
                  </span>
                )}
              </div>
              <div className="text-xs text-gray-400 font-mono">
                تاريخ الطلب: {new Date(selectedDetailTx.createdAt).toLocaleString('ar-EG')}
              </div>
            </div>

            {/* Member Details */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <User className="w-4 h-4" /> بيانات العضو المقدم للطلب
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#050506] border border-white/15 text-xs">
                <div>
                  <span className="text-gray-400 block text-[11px]">اسم العضو:</span>
                  <span className="font-bold text-white block mt-0.5">{selectedDetailTx.userName}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">اسم المستخدم:</span>
                  <span className="font-mono font-bold text-gray-300 block mt-0.5">
                    @{selectedDetailTx.userName.toLowerCase().replace(/\s+/g,'_')}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">البريد الإلكتروني:</span>
                  <span className="font-mono font-bold text-gray-300 block mt-0.5">{selectedDetailTx.userEmail}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">معرف العضو (User ID):</span>
                  <span className="font-mono text-gray-400 block mt-0.5">{selectedDetailTx.userId}</span>
                </div>
              </div>
            </div>

            {/* Subscription & Order Info */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <DollarSign className="w-4 h-4" /> تفاصيل الاشتراك والدفع
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#050506] border border-white/15 text-xs">
                <div>
                  <span className="text-gray-400 block text-[11px]">الباقة المطلوبة:</span>
                  <span className="font-bold text-[#F5F6F8] block mt-0.5">{selectedDetailTx.item.nameAr}</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">قيمة الاشتراك:</span>
                  <span className="font-mono font-black text-[#F5F6F8] block mt-0.5">${selectedDetailTx.amountUsd} USDT</span>
                </div>
                <div>
                  <span className="text-gray-400 block text-[11px]">طريقة الدفع:</span>
                  <span className="font-bold text-[#F5F6F8] block mt-0.5">شبكة USDT TRC-20</span>
                </div>
              </div>
            </div>

            {/* TXID / Hash */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" /> هاش عملية التحويل (TXID / Hash)
              </h4>
              <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-xs text-[#F5F6F8] break-all select-all font-bold">
                  {selectedDetailTx.txid ||'لم يتم إدخال الهاش'}
                </span>
                {selectedDetailTx.txid && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(selectedDetailTx.txid!);
                        setCopiedTxid(true);
                        setTimeout(() => setCopiedTxid(false), 2000);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-gray-300 hover:text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedTxid ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                      <span>{copiedTxid ?'تم النسخ!' :'نسخ TXID'}</span>
                    </button>
                    <a
                      href={`https://tronscan.org/#/transaction/${selectedDetailTx.txid}`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-3 py-1.5 rounded-xl bg-[#0A0A0D] border border-white/15 text-xs text-[#F5F6F8] hover:underline flex items-center gap-1"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> TronScan
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Receipt Screenshot */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-[#F5F6F8] flex items-center gap-1.5">
                <Eye className="w-4 h-4" /> صورة إيصال التحويل المرفقة
              </h4>
              {selectedDetailTx.screenshotUrl ? (
                <div className="space-y-2">
                  <div className="max-h-80 overflow-y-auto rounded-2xl border border-white/15 bg-black/50 p-2 text-center">
                    <img
                      src={selectedDetailTx.screenshotUrl}
                      alt="Transfer Screenshot"
                      className="max-h-72 w-auto mx-auto rounded-xl object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={() => setPreviewScreenshotUrl(selectedDetailTx.screenshotUrl!)}
                      className="px-3 py-1.5 rounded-xl bg-[#050506] border border-white/15 text-xs text-gray-300 hover:text-[#F5F6F8] flex items-center gap-1 cursor-pointer"
                    >
                      <Maximize2 className="w-3.5 h-3.5" /> تكبير الصورة بالكامل
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 text-center text-xs text-gray-500 font-bold">
                  لم يتم إرفاق صورة إيصال لهذا الطلب.
                </div>
              )}
            </div>

            {/* Notes / Reason */}
            {(selectedDetailTx.rejectionReason || selectedDetailTx.adminNotes || selectedDetailTx.processedBy) && (
              <div className="p-4 rounded-2xl bg-[#050506] border border-white/15 space-y-1 text-xs">
                {selectedDetailTx.rejectionReason && (
                  <p className="text-[#D4D7DE]">
                    <strong>سبب الرفض:</strong> {selectedDetailTx.rejectionReason}
                  </p>
                )}
                {selectedDetailTx.adminNotes && (
                  <p className="text-[#F5F6F8]">
                    <strong>ملاحظات الأدمن:</strong> {selectedDetailTx.adminNotes}
                  </p>
                )}
                {selectedDetailTx.processedBy && (
                  <p className="text-gray-400 text-[11px]">
                    المسؤول المعالج: {selectedDetailTx.processedBy} ({selectedDetailTx.processedAt ? new Date(selectedDetailTx.processedAt).toLocaleString('ar-EG') :''})
                  </p>
                )}
              </div>
            )}

            {/* Decision Controls */}
            <div className="pt-4 border-t border-white/15 flex items-center justify-between gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => setSelectedDetailTx(null)}
                className="px-5 py-2.5 rounded-xl bg-[#050506] text-gray-400 text-xs font-bold border border-white/15"
              >
                إغلاق النافذة
              </button>

              <div className="flex items-center gap-2 flex-wrap">
                {(selectedDetailTx.status ==='pending_verification' || selectedDetailTx.status ==='pending' || selectedDetailTx.status ==='need_more_info') && (
                  <>
                    <button
                      onClick={() => {
                        const tx = selectedDetailTx;
                        setSelectedDetailTx(null);
                        handleApprove(tx);
                      }}
                      disabled={isProcessing}
                      className="px-5 py-2.5 rounded-xl bg-[#17171D] text-[#050506] font-black text-xs hover:bg-[#1E1E26] transition shadow-lg cursor-pointer flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" /> موافقة وتفعيل العضوية
                    </button>

                    <button
                      onClick={() => {
                        const tx = selectedDetailTx;
                        setSelectedDetailTx(null);
                        setRequestInfoModalTx(tx);
                      }}
                      disabled={isProcessing}
                      className="px-4 py-2.5 rounded-xl bg-[#111115] text-[#F5F6F8] border border-white/15 text-xs font-bold hover:bg-[#1E1E26] hover:text-white transition cursor-pointer flex items-center gap-1.5"
                    >
                      <MessageSquare className="w-4 h-4" /> طلب توضيح
                    </button>

                    <button
                      onClick={() => {
                        const tx = selectedDetailTx;
                        setSelectedDetailTx(null);
                        setRejectionModalTx(tx);
                      }}
                      disabled={isProcessing}
                      className="px-4 py-2.5 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 text-xs font-bold hover:bg-[#1E1E26] hover:text-white transition cursor-pointer flex items-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" /> رفض الطلب
                    </button>
                  </>
                )}
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
