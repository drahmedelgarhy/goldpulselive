import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Wallet,
  Coins,
  CreditCard,
  Receipt,
  RefreshCw,
  ArrowUpRight,
  ArrowDownLeft,
  CheckCircle2,
  Clock,
  XCircle,
  AlertCircle,
  FileText,
  ExternalLink,
  ShieldCheck,
  Infinity as InfinityIcon,
  TrendingUp,
  PlusCircle,
  Award,
} from 'lucide-react';
import { UserProfile } from '../../types/dashboard';
import {
  TransactionRecord,
  USDTSubmission,
  TokenUsageRecord,
  InvoiceRecord,
} from '../../types/payment';
import { paymentService } from '../../services/paymentService';
import { authService } from '../../services/authService';
import { affiliateService } from '../../services/affiliateService';
import { chartAnalystService } from '../../services/chartAnalystService';

interface WalletTransactionsTabProps {
  user: UserProfile;
  onNavigateTab: (tabId: string) => void;
}

interface ServerTokenAuditLog {
  id: string;
  timestamp: string;
  userId: string;
  action: 'add' | 'deduct' | 'set' | 'toggle_unlimited';
  amount: number;
  balanceBefore: number;
  balanceAfter: number;
  performedBy?: string;
  reason?: string;
}

type WalletFilterTab = 'all' | 'payments' | 'tokens' | 'usdt';

export const WalletTransactionsTab: React.FC<WalletTransactionsTabProps> = ({
  user,
  onNavigateTab,
}) => {
  const [filterTab, setFilterTab] = useState<WalletFilterTab>('all');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [serverTokenBalance, setServerTokenBalance] = useState<{
    balance: number;
    totalPurchased: number;
    totalUsed: number;
    hasUnlimited: boolean;
    lastUpdated?: string;
  } | null>(null);
  const [serverTokenLogs, setServerTokenLogs] = useState<ServerTokenAuditLog[]>([]);
  const [usdtRequests, setUsdtRequests] = useState<USDTSubmission[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() =>
    paymentService.getUserTransactions(user.id)
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(() =>
    paymentService.getUserInvoices(user.id)
  );
  const [localTokenLogs, setLocalTokenLogs] = useState<TokenUsageRecord[]>(() =>
    paymentService.getUserTokenLogs(user.id)
  );
  const [affiliateBalanceUsd, setAffiliateBalanceUsd] = useState<number>(() => {
    const m = affiliateService.getMetrics(user.id, user.referralCode);
    return Number(m?.availablePayoutUsd ?? m?.availableBalance ?? 0);
  });
  const [invoiceError, setInvoiceError] = useState<string | null>(null);
  const [openingInvoiceId, setOpeningInvoiceId] = useState<string | null>(null);

  const handleOpenInvoice = async (txId: string) => {
    setInvoiceError(null);
    setOpeningInvoiceId(txId);
    try {
      const url = paymentService.getInvoiceUrl(txId, 'html');
      const res = await fetch(url, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (!res.ok) {
        throw new Error(`تعذر فتح الفاتورة (${res.status})`);
      }
      const html = await res.text();
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      const blobUrl = URL.createObjectURL(blob);
      const win = window.open(blobUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = `invoice-${txId}.html`;
        a.click();
      }
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch (err: any) {
      setInvoiceError(err?.message || 'تعذر تحميل الفاتورة حالياً.');
    } finally {
      setOpeningInvoiceId(null);
    }
  };

  const loadWalletData = useCallback(async () => {
    setIsLoading(true);
    try {
      const headers = { ...authService.getAuthHeaders() };

      const [tokRes, usdtRes, ordersRes] = await Promise.allSettled([
        fetch(`/api/tokens/balance?userId=${encodeURIComponent(user.id)}`, { headers }),
        fetch(`/api/payments/usdt/requests/user/${encodeURIComponent(user.id)}`, { headers }),
        fetch('/api/payments/orders/me', { headers }),
      ]);

      if (tokRes.status === 'fulfilled' && tokRes.value.ok) {
        const tokJson = await tokRes.value.json();
        if (tokJson.success && tokJson.tokenData) {
          setServerTokenBalance({
            balance: Number(tokJson.tokenData.balance ?? 0),
            totalPurchased: Number(tokJson.tokenData.totalPurchased ?? 0),
            totalUsed: Number(tokJson.tokenData.totalUsed ?? 0),
            hasUnlimited: Boolean(tokJson.tokenData.hasUnlimited),
            lastUpdated: tokJson.tokenData.lastUpdated,
          });
        }
        if (Array.isArray(tokJson.logs)) {
          setServerTokenLogs(tokJson.logs);
        }
      }

      if (usdtRes.status === 'fulfilled' && usdtRes.value.ok) {
        const usdtJson = await usdtRes.value.json();
        if (usdtJson.success && Array.isArray(usdtJson.requests)) {
          setUsdtRequests(usdtJson.requests);
        } else if (Array.isArray(usdtJson.data)) {
          setUsdtRequests(usdtJson.data);
        }
      }

      await paymentService.fetchServerUsdtRequests();
      const localTxs = [...paymentService.getUserTransactions(user.id)];
      const localInvs = [...paymentService.getUserInvoices(user.id)];

      if (ordersRes.status === 'fulfilled' && ordersRes.value.ok) {
        const ordJson = await ordersRes.value.json().catch(() => null);
        if (ordJson?.success && Array.isArray(ordJson.orders)) {
          const seenTxIds = new Set(localTxs.map((t) => t.id));
          const seenInvIds = new Set(localInvs.map((inv) => inv.id));
          for (const ord of ordJson.orders) {
            const ordId = String(ord.orderId || ord.id || '');
            if (!ordId) continue;
            const itemNameAr = String(ord.itemName || 'GoldPulse Live Order');
            const itemNameEn = String(ord.itemNameEn || ord.itemName || 'GoldPulse Live Order');
            const amountUsd = Number(ord.amountUsd || ord.amount || 0);
            const currency = String(ord.currency || 'USD').toUpperCase();
            const gateway = String(ord.gateway || 'online');
            const createdAt = String(ord.createdAt || new Date().toISOString());
            if (!seenTxIds.has(ordId)) {
              seenTxIds.add(ordId);
              localTxs.push({
                id: ordId,
                userId: user.id,
                userEmail: user.email || '',
                userName: user.fullName || user.email || '',
                gateway,
                item: {
                  id: ordId,
                  type: 'membership',
                  nameAr: itemNameAr,
                  nameEn: itemNameEn,
                  amountUsd,
                },
                amountUsd,
                currency,
                status: (ord.status || 'completed') as TransactionRecord['status'],
                createdAt,
                processedAt: ord.completedAt || undefined,
              });
            }
            const invId = `inv_${ordId}`;
            if (!seenInvIds.has(invId) && !seenInvIds.has(ordId)) {
              seenInvIds.add(invId);
              localInvs.push({
                id: invId,
                invoiceNumber: String(ord.invoiceNumber || `GP-${ordId.toUpperCase()}`),
                userId: user.id,
                userEmail: user.email || '',
                userName: user.fullName || user.email || '',
                itemName: itemNameAr,
                amountUsd,
                paymentMethod: gateway,
                status: ord.status === 'completed' ? 'paid' : String(ord.status || 'pending'),
                createdAt: String(ord.completedAt || createdAt),
              });
            }
          }
          localTxs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          localInvs.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
        }
      }

      setTransactions(localTxs);
      setInvoices(localInvs);
      setLocalTokenLogs([...paymentService.getUserTokenLogs(user.id)]);
      const m = affiliateService.getMetrics(user.id, user.referralCode);
      setAffiliateBalanceUsd(Number(m?.availablePayoutUsd ?? m?.availableBalance ?? 0));
    } catch (err) {
      console.warn('Failed to refresh wallet ledger:', err);
    } finally {
      setIsLoading(false);
    }
  }, [user.id, user.referralCode]);

  useEffect(() => {
    loadWalletData();
    const unsubPay = paymentService.subscribe(() => {
      setTransactions([...paymentService.getUserTransactions(user.id)]);
      setInvoices([...paymentService.getUserInvoices(user.id)]);
      setLocalTokenLogs([...paymentService.getUserTokenLogs(user.id)]);
    });
    const unsubAff = affiliateService.subscribe(() => {
      const m = affiliateService.getMetrics(user.id, user.referralCode);
      setAffiliateBalanceUsd(Number(m?.availablePayoutUsd ?? m?.availableBalance ?? 0));
    });
    return () => {
      unsubPay();
      unsubAff();
    };
  }, [loadWalletData, user.id, user.referralCode]);

  const localUsage = useMemo(() => {
    try {
      return chartAnalystService.getUserUsage();
    } catch {
      return null;
    }
  }, [transactions]);

  const fallbackBalance = paymentService.getUserTokenBalance(user.id);
  const currentTokens =
    serverTokenBalance?.balance ?? localUsage?.coinsBalance ?? fallbackBalance.balance ?? 0;
  const totalPurchasedTokens =
    serverTokenBalance?.totalPurchased ??
    localUsage?.totalCreditsPurchased ??
    fallbackBalance.totalEarned ??
    0;
  const totalUsedTokens =
    serverTokenBalance?.totalUsed ?? localUsage?.totalCreditsUsed ?? fallbackBalance.totalSpent ?? 0;
  const hasUnlimited = Boolean(serverTokenBalance?.hasUnlimited || localUsage?.hasUnlimitedCoins);

  const completedRevenueUsd = useMemo(() => {
    const txTotal = transactions
      .filter((t) => t.status === 'completed')
      .reduce((acc, t) => acc + Number(t.amountUsd || 0), 0);
    const usdtTotal = usdtRequests
      .filter((r) => r.status === 'completed')
      .reduce((acc, r) => acc + Number(r.amountUsd || 0), 0);
    return txTotal + usdtTotal;
  }, [transactions, usdtRequests]);

  const mergedTokenLogs = useMemo(() => {
    if (serverTokenLogs.length > 0) {
      return serverTokenLogs.map((l) => ({
        id: l.id,
        timestamp: l.timestamp || (l as any).createdAt || '',
        action: l.action,
        amount: l.amount,
        balanceAfter: l.balanceAfter,
        description: l.reason || (l.action === 'deduct' ? 'استخدام رصيد التوكنز' : 'تحديث رصيد التوكنز'),
        performedBy: l.performedBy || 'النظام',
      }));
    }
    return localTokenLogs.map((l) => {
      const logType = String(l.type || '').toLowerCase();
      const isAdd = logType === 'charge' || logType === 'earn' || logType === 'purchase';
      return {
        id: l.id,
        timestamp: l.createdAt || (l as any).timestamp || '',
        action: isAdd ? 'add' : 'deduct',
        amount: l.amount,
        balanceAfter: currentTokens,
        description: l.descriptionAr || l.descriptionEn || 'حركة توكنز',
        performedBy: 'GoldPulse Live',
      };
    });
  }, [serverTokenLogs, localTokenLogs, currentTokens]);

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/40 text-[11px] font-bold">
            <CheckCircle2 className="w-3 h-3 text-[#D4D7DE]" />
            مكتملة
          </span>
        );
      case 'pending':
      case 'pending_verification':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-dashed border-white/25 text-[11px] font-bold">
            <Clock className="w-3 h-3" />
            قيد المراجعة
          </span>
        );
      case 'need_more_info':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/35 text-[11px] font-bold">
            <AlertCircle className="w-3 h-3" />
            يتطلب بيانات إضافية
          </span>
        );
      case 'rejected':
      case 'failed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#141418] text-[#B0B5BF] border border-white/20 text-[11px] font-bold">
            <XCircle className="w-3 h-3" />
            مرفوضة
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-[11px] font-bold">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6 dir-rtl font-sans">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-l from-[#111115] via-[#0A0A0D] to-[#050506] border border-white/10 p-6 shadow-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE] shrink-0">
            <Wallet className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-black text-[#F5F6F8]">
                المحفظة المالية وسجل المعاملات والفواتير
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-[11px] font-bold">
                مزامنة مباشرة
              </span>
            </div>
            <p className="text-xs text-[#8A8F99] mt-1 leading-relaxed">
              تتبع رصيد التوكنز الذكية، سجل الشحن والاستهلاك، فواتير الاشتراكات، وطلبات التحويل عبر USDT TRC20 بشكل لحظي وموثق.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={loadWalletData}
            disabled={isLoading}
            className="px-3.5 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/15 text-xs font-bold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#D4D7DE] ${isLoading ? 'animate-spin' : ''}`} />
            <span>تحديث السجل</span>
          </button>
          <button
            onClick={() => onNavigateTab('buy-tokens')}
            className="px-4 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs flex items-center gap-1.5 transition shadow-lg cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>شحن توكنز</span>
          </button>
          <button
            onClick={() => onNavigateTab('subscription')}
            className="px-4 py-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Award className="w-4 h-4 text-[#D4D7DE]" />
            <span>إدارة العضوية</span>
          </button>
        </div>
      </div>

      {invoiceError && (
        <div className="p-3.5 rounded-2xl bg-[#141418] border border-white/25 text-[#D4D7DE] text-xs font-bold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-[#D4D7DE]" />
            {invoiceError}
          </span>
          <button onClick={() => setInvoiceError(null)} className="text-[#8A8F99] hover:text-[#F5F6F8] cursor-pointer">
            ✕
          </button>
        </div>
      )}

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#8A8F99]">رصيد التوكنز المتاح</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
              {hasUnlimited ? <InfinityIcon className="w-5 h-5" /> : <Coins className="w-4 h-4" />}
            </div>
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {hasUnlimited ? 'غير محدود' : currentTokens.toLocaleString('en-US')}
          </div>
          <p className="text-[11px] text-[#8A8F99] mt-1">
            مستخدم حتى الآن: <span className="text-[#D4D7DE] font-mono font-bold">{totalUsedTokens}</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#8A8F99]">إجمالي التوكنز المضافة</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#D4D7DE]">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono">
            {totalPurchasedTokens.toLocaleString('en-US')}
          </div>
          <p className="text-[11px] text-[#8A8F99] mt-1">
            عمليات موثقة: <span className="text-[#F5F6F8] font-mono font-bold">{mergedTokenLogs.length}</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#8A8F99]">المدفوعات المكتملة</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr text-right">
            ${completedRevenueUsd.toFixed(2)}
          </div>
          <p className="text-[11px] text-[#8A8F99] mt-1">
            فواتير صادرة: <span className="text-[#F5F6F8] font-mono font-bold">{invoices.length}</span>
          </p>
        </div>

        <div className="rounded-2xl bg-[#0A0A0D] border border-white/10 p-5 shadow-lg">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-bold text-[#8A8F99]">أرباح الإحالات القابلة للسحب</span>
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#D4D7DE]">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-[#F5F6F8] font-mono dir-ltr text-right">
            ${affiliateBalanceUsd.toFixed(2)}
          </div>
          <button
            onClick={() => onNavigateTab('affiliate')}
            className="text-[11px] text-[#D4D7DE] hover:text-[#F5F6F8] font-bold mt-1 inline-flex items-center gap-1 cursor-pointer"
          >
            <span>طلب سحب أو استعراض الإحالات</span>
            <ExternalLink className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Filter Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-[#0A0A0D] p-2 rounded-2xl border border-white/10">
        {[
          { id: 'all', label: 'السجل الشامل' },
          { id: 'payments', label: `المدفوعات والفواتير (${transactions.length})` },
          { id: 'tokens', label: `حركة التوكنز (${mergedTokenLogs.length})` },
          { id: 'usdt', label: `طلبات USDT اليدوية (${usdtRequests.length})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilterTab(tab.id as WalletFilterTab)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              filterTab === tab.id
                ? 'bg-[#C9A24B] text-[#050506] shadow-sm font-black'
                : 'text-[#8A8F99] hover:text-[#F5F6F8] hover:bg-[#111115]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section 1: Payment Transactions & Invoices */}
      {(filterTab === 'all' || filterTab === 'payments') && (
        <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Receipt className="w-4 h-4 text-[#D4D7DE]" />
              <span>سجل المدفوعات والفواتير الإلكترونية</span>
            </h3>
            <span className="text-[11px] font-mono text-[#8A8F99]">
              {transactions.length} معاملة
            </span>
          </div>

          {transactions.length === 0 ? (
            <div className="p-8 rounded-2xl bg-[#050506] border border-white/10 text-center space-y-2">
              <Receipt className="w-8 h-8 text-[#8A8F99] mx-auto" />
              <p className="text-xs font-bold text-[#D4D7DE]">لا توجد معاملات دفع مسجلة حتى الآن.</p>
              <p className="text-[11px] text-[#8A8F99]">
                عند ترقية باقتك أو شراء باقة توكنز ستظهر تفاصيل المعاملة والفاتورة القابلة للطباعة هنا.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[#8A8F99] font-bold">
                    <th className="pb-3 px-2">رقم الطلب</th>
                    <th className="pb-3 px-2">المنتج / الباقة</th>
                    <th className="pb-3 px-2">بوابة الدفع</th>
                    <th className="pb-3 px-2">القيمة</th>
                    <th className="pb-3 px-2">الحالة</th>
                    <th className="pb-3 px-2">التاريخ</th>
                    <th className="pb-3 px-2">الفاتورة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#111115] transition">
                      <td className="py-3 px-2 font-mono text-[#D4D7DE] font-bold">{tx.id}</td>
                      <td className="py-3 px-2 font-bold text-[#F5F6F8]">
                        {tx.item?.nameAr || tx.item?.nameEn || 'طلب دفع'}
                      </td>
                      <td className="py-3 px-2 text-[#B0B5BF] font-mono uppercase">{tx.gateway}</td>
                      <td className="py-3 px-2 font-mono font-black text-[#F5F6F8]">
                        ${Number(tx.amountUsd || 0).toFixed(2)}
                      </td>
                      <td className="py-3 px-2">{renderStatusBadge(tx.status)}</td>
                      <td className="py-3 px-2 font-mono text-[#8A8F99]">
                        {tx.createdAt ? new Date(tx.createdAt).toLocaleDateString('ar-EG') : '—'}
                      </td>
                      <td className="py-3 px-2">
                        <button
                          type="button"
                          onClick={() => handleOpenInvoice(tx.id)}
                          disabled={openingInvoiceId === tx.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#111115] hover:bg-[#C9A24B] text-[#F5F6F8] hover:text-[#050506] border border-[#C9A24B]/35 font-bold text-[11px] transition cursor-pointer disabled:opacity-60"
                        >
                          <FileText className="w-3 h-3" />
                          <span>{openingInvoiceId === tx.id ? 'جاري الفتح...' : 'عرض الفاتورة'}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Section 2: USDT Manual Submissions */}
      {(filterTab === 'all' || filterTab === 'usdt') && (
        <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#D4D7DE]" />
              <span>طلبات التحويل اليدوي (USDT TRC20)</span>
            </h3>
            <span className="text-[11px] font-mono text-[#8A8F99]">
              {usdtRequests.length} طلب
            </span>
          </div>

          {usdtRequests.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#050506] border border-white/10 text-center text-xs text-[#8A8F99]">
              لا توجد طلبات تحويل USDT مسجلة لحسابك.
            </div>
          ) : (
            <div className="space-y-3">
              {usdtRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-4 rounded-2xl bg-[#050506] border border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-black text-[#F5F6F8]">
                        {req.item?.nameAr || 'تحويل USDT TRC20'}
                      </span>
                      {renderStatusBadge(req.status)}
                    </div>
                    <div className="text-[11px] font-mono text-[#8A8F99]">
                      TXID: <span className="text-[#D4D7DE]">{req.txid || 'غير مرفق'}</span> •{' '}
                      {req.createdAt ? new Date(req.createdAt).toLocaleString('ar-EG') : '—'}
                    </div>
                    {req.rejectionReason && (
                      <p className="text-[11px] text-[#C8CBD2] font-bold">
                        ملاحظة الإدارة: {req.rejectionReason}
                      </p>
                    )}
                    {req.adminNotes && (
                      <p className="text-[11px] text-[#D4D7DE] font-bold">
                        توجيه الإدارة: {req.adminNotes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-black font-mono text-[#F5F6F8]">
                      ${Number(req.amountUsd || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section 3: AI Tokens Audit Ledger */}
      {(filterTab === 'all' || filterTab === 'tokens') && (
        <div className="rounded-3xl bg-[#0A0A0D] border border-white/10 p-5 sm:p-6 shadow-xl space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#D4D7DE]" />
              <span>سجل حركات رصيد التوكنز (شحن واستهلاك)</span>
            </h3>
            <span className="text-[11px] font-mono text-[#8A8F99]">
              {mergedTokenLogs.length} حركة
            </span>
          </div>

          {mergedTokenLogs.length === 0 ? (
            <div className="p-6 rounded-2xl bg-[#050506] border border-white/10 text-center text-xs text-[#8A8F99]">
              لا توجد حركات مسجلة في سجل التوكنز حتى الآن.
            </div>
          ) : (
            <div className="space-y-2.5">
              {mergedTokenLogs.map((log) => {
                const isCredit = log.action === 'add' || log.action === 'set';
                const tsValid = log.timestamp && !Number.isNaN(new Date(log.timestamp).getTime());
                return (
                  <div
                    key={log.id}
                    className="p-4 rounded-2xl bg-[#050506] border border-white/10 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                          isCredit
                            ? 'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35'
                            : 'bg-[#141418] text-[#B0B5BF] border-white/15'
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft className="w-4 h-4" />
                        ) : (
                          <ArrowUpRight className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#F5F6F8] truncate">{log.description}</p>
                        <p className="text-[11px] text-[#8A8F99] font-mono">
                          {tsValid ? new Date(log.timestamp).toLocaleString('ar-EG') : '—'} • بواسطة {log.performedBy}
                        </p>
                      </div>
                    </div>

                    <div className="text-left shrink-0">
                      <div
                        className={`text-sm font-black font-mono ${
                          isCredit ? 'text-[#F5F6F8]' : 'text-[#B0B5BF]'
                        }`}
                      >
                        {isCredit ? '+' : '-'}
                        {log.amount}
                      </div>
                      <div className="text-[10px] text-[#8A8F99] font-mono">
                        الرصيد بعد العملية: {log.balanceAfter}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
