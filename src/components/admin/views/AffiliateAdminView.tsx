import React, { useState, useEffect, useCallback } from'react';
import { TrendingUp, Check, X, DollarSign, Users, Clock, AlertCircle, RefreshCw, MousePointerClick } from'lucide-react';
import { UsdtLogoSVG, PaypalLogoSVG, InstapayLogoSVG, VodafoneCashLogoSVG } from'../../common/PayoutLogos';
import { authService } from'../../../services/authService';

interface AffiliateAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

interface AdminWithdrawalReq {
  id: string;
  userId: string;
  fullName: string;
  username: string;
  email: string;
  amountUsd: number;
  paymentMethod: string;
  walletOrBankDetails: string;
  status:'pending' |'completed' |'rejected';
  requestedAt: string;
  processedAt?: string;
}

interface AffiliateSummary {
  totalClicks: number;
  totalCommissionsUsd: number;
  pendingWithdrawalsCount: number;
  pendingWithdrawalsUsd: number;
  completedWithdrawalsUsd: number;
}

export const AffiliateAdminView: React.FC<AffiliateAdminViewProps> = ({ onSuccessToast }) => {
  const [requests, setRequests] = useState<AdminWithdrawalReq[]>([]);
  const [summary, setSummary] = useState<AffiliateSummary>({
    totalClicks: 0,
    totalCommissionsUsd: 0,
    pendingWithdrawalsCount: 0,
    pendingWithdrawalsUsd: 0,
    completedWithdrawalsUsd: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadAffiliateData = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/affiliate/admin/all', {
        headers: { ...authService.getAuthHeaders() },
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error ||'تعذر تحميل بيانات التسويق بالعمولة');
      }
      setRequests(Array.isArray(data.withdrawals) ? data.withdrawals : []);
      if (data.summary) {
        setSummary(data.summary);
      }
    } catch (err: any) {
      setErrorMsg(err?.message ||'حدث خطأ أثناء تحميل بيانات الإحالة');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAffiliateData();
  }, [loadAffiliateData]);

  const handleUpdateStatus = async (id: string, status:'completed' |'rejected') => {
    setProcessingId(id);
    try {
      const res = await fetch(`/api/affiliate/admin/withdrawals/${encodeURIComponent(id)}/status`, {
        method:'POST',
        headers: {'Content-Type':'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({
          status,
          adminNote: status ==='completed' ?'تم التحويل والموافقة من لوحة الإدارة' :'تم الرفض من الإدارة',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error ||'فشل تحديث حالة الطلب');
      }
      onSuccessToast(
        status ==='completed'
          ?'تمت الموافقة على طلب سحب العمولات وتحديث السجل بنجاح.'
          :'تم رفض طلب السحب وتحديث حالته في الخادم.'
      );
      await loadAffiliateData();
    } catch (err: any) {
      setErrorMsg(err?.message ||'تعذر تحديث حالة طلب السحب');
    } finally {
      setProcessingId(null);
    }
  };

  const renderMethodBadge = (method: string) => {
    switch (method) {
      case'InstaPay':
        return (
          <span className="inline-flex items-center gap-1.5 text-[#F5F6F8] bg-[#17171D] px-2.5 py-1 rounded-lg border border-[#C9A24B]/35 font-bold text-xs">
            <InstapayLogoSVG className="h-4 w-auto" />
          </span>
        );
      case'Vodafone Cash':
        return (
          <span className="inline-flex items-center gap-1.5 text-[#8A8F99] bg-[#8A8F99]/10 px-2.5 py-1 rounded-lg border border-[#8A8F99]/30 font-bold text-xs">
            <VodafoneCashLogoSVG className="h-4 w-auto" />
          </span>
        );
      case'PayPal':
        return (
          <span className="inline-flex items-center gap-1.5 text-[#F5F6F8] bg-[#111115] px-2.5 py-1 rounded-lg border border-white/15 font-bold text-xs">
            <PaypalLogoSVG className="h-4 w-auto" />
            <span>PayPal</span>
          </span>
        );
      case'USDT (TRC20)':
      case'USDT TRC20':
      case'Crypto (USDT TRC20)':
        return (
          <span className="inline-flex items-center gap-1.5 text-[#D4D7DE] bg-[#111115] px-2.5 py-1 rounded-lg border border-white/15 font-bold text-xs">
            <UsdtLogoSVG className="h-4 w-auto" />
            <span>USDT TRC20</span>
          </span>
        );
      default:
        return (
          <span className="text-[#D4D7DE] bg-[#050506] px-2.5 py-1 rounded-lg border border-white/15 font-bold text-xs">
            {method}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 dir-rtl font-['Cairo',sans-serif]">
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[#F5F6F8]" />
            <span>إدارة التسويق بالعمولة والطلبات المالية (Affiliate Admin)</span>
          </h1>
          <p className="text-xs text-[#B0B5BF] font-medium mt-1">
            متابعة ومراجعة طلبات السحب الحقيقية عبر USDT، PayPal، إنستا باي، وفودافون كاش.
          </p>
        </div>

        <button
          type="button"
          onClick={loadAffiliateData}
          disabled={isLoading}
          className="px-4 py-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 font-bold text-xs hover:bg-[#111115] flex items-center gap-2 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ?'animate-spin' :''}`} />
          <span>تحديث السجلات</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-[#D4D7DE] text-xs font-bold flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF] text-xs font-bold">
            <span>إجمالي النقرات</span>
            <MousePointerClick className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-xl font-black text-white font-mono">{summary.totalClicks}</div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF] text-xs font-bold">
            <span>إجمالي العمولات المسجلة</span>
            <DollarSign className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-xl font-black text-[#F5F6F8] font-mono">${summary.totalCommissionsUsd.toFixed(2)}</div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF] text-xs font-bold">
            <span>طلبات السحب المعلقة</span>
            <Clock className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-xl font-black text-[#F5F6F8] font-mono">
            {summary.pendingWithdrawalsCount} (${summary.pendingWithdrawalsUsd.toFixed(2)})
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 space-y-1">
          <div className="flex items-center justify-between text-[#B0B5BF] text-xs font-bold">
            <span>مدفوعات السحب المكتملة</span>
            <Users className="w-4 h-4 text-[#F5F6F8]" />
          </div>
          <div className="text-xl font-black text-[#F5F6F8] font-mono">${summary.completedWithdrawalsUsd.toFixed(2)}</div>
        </div>
      </div>

      {/* Withdrawals Queue */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#F5F6F8]" />
            <span>قائمة طلبات سحب العمولات ({requests.length})</span>
          </h3>
        </div>

        {isLoading ? (
          <div className="p-8 text-center text-xs font-bold text-[#B0B5BF]">
            جاري تحميل طلبات السحب من الخادم...
          </div>
        ) : requests.length === 0 ? (
          <div className="p-10 text-center text-xs font-bold text-[#8A8F99] bg-[#050506] rounded-2xl border border-white/15">
            لا توجد طلبات سحب عمولات مسجلة حالياً. ستظهر الطلبات الحقيقية للأعضاء هنا فور إرسالها.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((r) => (
              <div key={r.id} className="p-4 rounded-2xl bg-[#050506] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#C9A24B]/40 transition">
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-white text-sm">{r.fullName}</span>
                    <span className="text-xs font-mono text-[#B0B5BF]">@{r.username}</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-xs font-black font-mono">
                      ${Number(r.amountUsd || 0).toFixed(2)}
                    </span>
                    {renderMethodBadge(r.paymentMethod)}
                  </div>
                  <div className="text-xs text-[#B0B5BF] font-medium bg-[#0A0A0D] p-2.5 rounded-xl border border-white/15 inline-block max-w-full break-all">
                    <span className="text-[#8A8F99]">تفاصيل الاستلام:</span>
                    <span className="text-[#F5F6F8] font-mono">{r.walletOrBankDetails}</span>
                  </div>
                </div>

                <div className="shrink-0 flex items-center gap-2">
                  {r.status ==='pending' ? (
                    <>
                      <button
                        type="button"
                        disabled={processingId === r.id}
                        onClick={() => handleUpdateStatus(r.id,'completed')}
                        className="px-3.5 py-2 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] transition flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        <Check className="w-4 h-4" />
                        <span>تأكيد التحويل</span>
                      </button>
                      <button
                        type="button"
                        disabled={processingId === r.id}
                        onClick={() => handleUpdateStatus(r.id,'rejected')}
                        className="px-3 py-2 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 font-bold text-xs hover:bg-[#17171D] transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <X className="w-4 h-4" />
                        <span>رفض</span>
                      </button>
                    </>
                  ) : r.status ==='completed' ? (
                    <span className="text-xs font-bold text-[#F5F6F8] bg-[#17171D] px-3.5 py-1.5 rounded-xl border border-[#C9A24B]/35 flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      <span>تم التحويل بنجاح</span>
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-[#D4D7DE] bg-[#111115] px-3.5 py-1.5 rounded-xl border border-white/15 flex items-center gap-1">
                      <X className="w-3.5 h-3.5" />
                      <span>مرفوض</span>
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
