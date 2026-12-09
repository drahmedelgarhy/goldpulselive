import React, { useState, useEffect } from'react';
import {
  Coins,
  Zap,
  Search,
  Plus,
  Minus,
  Sliders,
  History,
  User,
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  DollarSign,
  CreditCard,
  FileText,
  Clock,
  Crosshair,
  ArrowUpRight,
  ArrowDownRight
} from'lucide-react';
import { authService } from'../../../services/authService';
import { adminService } from'../../../services/adminService';
import { paymentService } from'../../../services/paymentService';
import { chartAnalystService } from'../../../services/chartAnalystService';
import { UserProfile } from'../../../types/dashboard';
import { UserTokenBalance, TokenUsageRecord, TransactionRecord, AuditLogRecord } from'../../../types/payment';

interface TokensAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const TokensAdminView: React.FC<TokensAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<'users' |'history' |'purchases' |'audit'>('users');
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<UserProfile[]>(() => authService.getAllUsers());
  const [serverTokensMap, setServerTokensMap] = useState<Record<string, {
    userId: string;
    email: string;
    balance: number;
    hasUnlimited: boolean;
    totalPurchased: number;
    totalUsed: number;
  }>>({});
  const [tokenLogs, setTokenLogs] = useState<TokenUsageRecord[]>(() => paymentService.getAllTokenLogs());
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() => paymentService.getAllTransactions());
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>(() => paymentService.getAuditLogs());

  // Modal State for Token Adjustment
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [actionType, setActionType] = useState<'add' |'remove' |'set'>('add');
  const [tokenAmount, setTokenAmount] = useState<number>(50);
  const [reason, setReason] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const reloadServerTokens = async () => {
    try {
      const res = await fetch('/api/tokens/all', {
        headers: { ...adminService.getAuthHeaders() },
      });
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const map: Record<string, any> = {};
          json.data.forEach((item: any) => {
            if (item.userId) map[item.userId] = item;
            if (item.email) map[item.email] = item;
          });
          setServerTokensMap(map);
          if (json.logs && Array.isArray(json.logs) && json.logs.length > 0) {
            setTokenLogs(json.logs);
          }
        }
      }
    } catch (e) {
      console.warn('Failed to load server tokens:', e);
    }
  };

  const reloadData = () => {
    setUsers([...authService.getAllUsers()]);
    setTokenLogs([...paymentService.getAllTokenLogs()]);
    setTransactions([...paymentService.getAllTransactions()]);
    setAuditLogs([...paymentService.getAuditLogs()]);
    reloadServerTokens();
  };

  useEffect(() => {
    reloadData();
    const unsub = paymentService.subscribe(reloadData);
    return () => unsub();
  }, []);

  const filteredUsers = users.filter((u) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      (u.fullName ||'').toLowerCase().includes(q) ||
      (u.email ||'').toLowerCase().includes(q) ||
      (u.username ||'').toLowerCase().includes(q) ||
      (u.id ||'').toLowerCase().includes(q)
    );
  });

  const handleOpenAdjustmentModal = (user: UserProfile, type:'add' |'remove' |'set') => {
    setSelectedUser(user);
    setActionType(type);
    const serverData = serverTokensMap[user.id] || serverTokensMap[user.email];
    const currentBalance = serverData ? serverData.balance : paymentService.getUserTokenBalance(user.id).balance;
    if (type ==='add') setTokenAmount(50);
    else if (type ==='remove') setTokenAmount(Math.min(20, currentBalance));
    else setTokenAmount(currentBalance);
    setReason('');
  };

  const handleToggleUnlimited = async (user: UserProfile, currentVal: boolean) => {
    const newVal = !currentVal;
    const adminName = authService.getCurrentUser()?.fullName ||'إدارة النظام';
    try {
      const res = await fetch('/api/tokens/admin-adjust', {
        method:'POST',
        headers: {'Content-Type':'application/json', ...adminService.getAuthHeaders() },
        body: JSON.stringify({
          action:'toggle-unlimited',
          userId: user.id,
          email: user.email,
          hasUnlimited: newVal,
          adminName,
        }),
      });
      if (res.ok) {
        if (onSuccessToast) {
          onSuccessToast(newVal ?'تم تفعيل التوكنز غير المحدودة للمستخدم' :'تم إلغاء التوكنز غير المحدودة للمستخدم');
        }
        reloadServerTokens();
      }
    } catch (e) {
      alert('تعذر تغيير وضع التوكنز غير المحدودة');
    }
  };

  const handleExecuteAdjustment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    if (tokenAmount< 0) {
      alert('يرجى إدخال قيمة صحيحة للتوكنز');
      return;
    }

    setIsSubmitting(true);
    try {
      const currentAdmin = authService.getCurrentUser()?.fullName ||'مدير النظام';
      const res = await fetch('/api/tokens/admin-adjust', {
        method:'POST',
        headers: {'Content-Type':'application/json', ...adminService.getAuthHeaders() },
        body: JSON.stringify({
          action: actionType,
          userId: selectedUser.id,
          email: selectedUser.email,
          amount: tokenAmount,
          reason: reason ||'تعديل إداري مباشر',
          adminName: currentAdmin,
        }),
      });

      const json = await res.json();
      if (json.success) {
        if (onSuccessToast) onSuccessToast(`تم تعديل رصيد التوكنز بنجاح. الرصيد الجديد: ${json.record?.balance ?? tokenAmount}`);
        setSelectedUser(null);
        reloadData();
      } else {
        alert(json.error ||'حدث خطأ أثناء تنفيذ عملية التعديل');
      }
    } catch (err) {
      alert('تعذر الاتصال بخادم التوكنز لتعديل الرصيد');
    } finally {
      setIsSubmitting(false);
    }
  };

  const serverTokenRecords = React.useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      userId: string;
      email: string;
      balance: number;
      hasUnlimited: boolean;
      totalPurchased: number;
      totalUsed: number;
    }> = [];
    Object.values(serverTokensMap).forEach((rec) => {
      const key = rec?.userId || rec?.email;
      if (!key || seen.has(key)) return;
      seen.add(key);
      list.push(rec);
    });
    return list;
  }, [serverTokensMap]);

  const totalTokensInCirculation =
    serverTokenRecords.length > 0
      ? serverTokenRecords.reduce((sum, rec) => sum + (Number(rec.balance) || 0), 0)
      : users.reduce((sum, u) => {
          return sum + (paymentService.getUserTokenBalance(u.id)?.balance || 0);
        }, 0);

  const totalTokenPurchasesUsd = transactions.reduce((sum, tx) => {
    return sum + (tx.amountUsd || 0);
  }, 0);

  return (
    <div className="space-y-6 text-right dir-rtl font-sans animate-fadeIn">
      {/* Header Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#0A0A0D] via-[#111115] to-[#050506] border border-white/15 relative overflow-hidden shadow-xl">
        <div className="absolute top-0 right-0 w-72 h-72 bg-[#111115] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-black">
              <Coins className="w-3.5 h-3.5" />
              <span>نظام إدارة توكنز الذكاء الاصطناعي (AI Tokens Engine)</span>
            </div>
            <h1 className="text-2xl font-black text-white">إدارة توكنز الأعضاء والعمليات الشراء</h1>
            <p className="text-xs text-[#B0B5BF] max-w-xl">
              إضافة وخصم وتعديل توكنز التحليل المالي للأعضاء مع تسجيل كافة العمليات بسجل تدقيق شامل (Audit Log).
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 w-full md:w-auto shrink-0">
            <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
              <span className="text-[10px] font-bold text-[#B0B5BF] block">إجمالي التوكنز المتداولة</span>
              <span className="text-lg font-black text-[#F5F6F8]">
                {totalTokensInCirculation.toLocaleString('ar-SA')} 
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 space-y-1">
              <span className="text-[10px] font-bold text-[#B0B5BF] block">إجمالي مبيعات الباقات</span>
              <span className="text-lg font-black text-[#F5F6F8]">
                ${totalTokenPurchasesUsd.toFixed(2)}
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 space-y-1 col-span-2 sm:col-span-1">
              <span className="text-[10px] font-bold text-[#B0B5BF] block">عدد الأعضاء النشطين</span>
              <span className="text-lg font-black text-white">
                {users.length} عضو
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex items-center gap-2 border-b border-white/15 pb-3 overflow-x-auto">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab ==='users'
              ?'bg-[#C9A24B] text-[#050506] shadow-md'
              :'bg-[#0A0A0D] text-[#B0B5BF] hover:text-white border border-white/15'
          }`}
        >
          <User className="w-4 h-4" />
          <span>أرصدة الأعضاء والتعديل المباشر</span>
        </button>

        <button
          onClick={() => setActiveTab('history')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab ==='history'
              ?'bg-[#C9A24B] text-[#050506] shadow-md'
              :'bg-[#0A0A0D] text-[#B0B5BF] hover:text-white border border-white/15'
          }`}
        >
          <History className="w-4 h-4" />
          <span>سجل الشحن والخصم ({tokenLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('purchases')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab ==='purchases'
              ?'bg-[#C9A24B] text-[#050506] shadow-md'
              :'bg-[#0A0A0D] text-[#B0B5BF] hover:text-white border border-white/15'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          <span>سجل عمليات الشراء والأنظمة ({transactions.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('audit')}
          className={`px-4 py-2.5 rounded-2xl text-xs font-black transition flex items-center gap-2 cursor-pointer shrink-0 ${
            activeTab ==='audit'
              ?'bg-[#C9A24B] text-[#050506] shadow-md'
              :'bg-[#0A0A0D] text-[#B0B5BF] hover:text-white border border-white/15'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>سجل الرقابة الإدارية Audit Log ({auditLogs.length})</span>
        </button>
      </div>

      {/* TAB 1: USERS TOKEN BALANCES */}
      {activeTab ==='users' && (
        <div className="space-y-4">
          {/* Search Box */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-[#B0B5BF] absolute right-3 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث بالاسم أو البريد الإلكتروني أو اسم المستخدم..."
                className="w-full bg-[#0A0A0D] border border-white/15 rounded-2xl pr-9 pl-4 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <button
              onClick={reloadData}
              className="px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/15 text-xs font-bold text-[#D4D7DE] hover:text-white flex items-center gap-2 cursor-pointer shrink-0"
            >
              <RefreshCw className="w-4 h-4 text-[#F5F6F8]" />
              <span>تحديث البيانات</span>
            </button>
          </div>

          {/* Users Table */}
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl overflow-hidden shadow-lg">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#050506] text-[#B0B5BF] font-bold border-b border-white/15">
                  <tr>
                    <th className="p-4">العضو</th>
                    <th className="p-4">الخطة</th>
                    <th className="p-4 text-center">AI Tokens الحالي</th>
                    <th className="p-4 text-center">إجمالي المشتريات</th>
                    <th className="p-4 text-center">إجمالي المستهلك</th>
                    <th className="p-4 text-center">المتبقي</th>
                    <th className="p-4 text-center">توكنز غير محدودة</th>
                    <th className="p-4 text-center">إجراءات التعديل</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10 text-[#D4D7DE]">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[#8A8F99]">
                        لا يوجد أعضاء يطابقون بحثك
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const serverData = serverTokensMap[u.id] || serverTokensMap[u.email];
                      const balance = serverData ? serverData.balance : (paymentService.getUserTokenBalance(u.id)?.balance ?? 5);
                      const totalPurchased = serverData ? serverData.totalPurchased : (paymentService.getUserTokenBalance(u.id)?.totalEarned ?? 0);
                      const totalUsed = serverData ? serverData.totalUsed : (paymentService.getUserTokenBalance(u.id)?.totalSpent ?? 0);
                      const hasUnlimited = serverData ? serverData.hasUnlimited : false;

                      return (
                        <tr key={u.id} className="hover:bg-[#111115]/50 transition">
                          <td className="p-4">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-[#111115] text-[#F5F6F8] font-black flex items-center justify-center text-xs shrink-0">
                                {u.fullName ? u.fullName.charAt(0).toUpperCase() :'U'}
                              </div>
                              <div>
                                <span className="font-bold text-white block">{u.fullName}</span>
                                <span className="text-[11px] text-[#8A8F99] font-mono">{u.email}</span>
                              </div>
                            </div>
                          </td>

                          <td className="p-4">
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#17171D] text-[#D4D7DE] border border-white/15 inline-block">
                              {u.membershipPlan ||'Free'}
                            </span>
                          </td>

                          <td className="p-4 text-center">
                            <span className={`text-sm font-black font-mono px-3 py-1 rounded-xl border inline-block ${
                              hasUnlimited 
                                ?'bg-[#111115] text-[#F5F6F8] border-[#C9A24B]/35' 
                                : balance > 0 
                                ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35' 
                                :'bg-[#111115] text-[#D4D7DE] border-white/15'
                            }`}>
                              {hasUnlimited ?'غير محدود ∞' :`${balance} توكن`}
                            </span>
                          </td>

                          <td className="p-4 text-center font-mono text-[#F5F6F8] font-bold">
                            +{totalPurchased.toLocaleString('ar-SA')}
                          </td>

                          <td className="p-4 text-center font-mono text-[#F5F6F8] font-bold">
                            {totalUsed.toLocaleString('ar-SA')}
                          </td>

                          <td className="p-4 text-center font-mono text-white font-bold">
                            {hasUnlimited ?'∞' : balance.toLocaleString('ar-SA')}
                          </td>

                          <td className="p-4 text-center">
                            <button
                              type="button"
                              onClick={() => handleToggleUnlimited(u, hasUnlimited)}
                              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all duration-200 border cursor-pointer inline-flex items-center gap-1.5 ${
                                hasUnlimited
                                  ?'bg-[#C9A24B] text-[#050506] border-[#C9A24B]/35 shadow-lg shadow-black/40 font-black'
                                  :'bg-[#050506] text-[#B0B5BF] border-white/15 hover:text-white hover:border-slate-600'
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${hasUnlimited ?'bg-[#0A0A0D]' :'bg-slate-600'}`} />
                              <span>{hasUnlimited ?'مفعل (On)' :'معطل (Off)'}</span>
                            </button>
                          </td>

                          <td className="p-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => handleOpenAdjustmentModal(u,'add')}
                                className="px-2.5 py-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition border border-[#C9A24B]/35"
                                title="إضافة توكنز"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>إضافة</span>
                              </button>

                              <button
                                onClick={() => handleOpenAdjustmentModal(u,'remove')}
                                className="px-2.5 py-1.5 rounded-xl bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition border border-white/15"
                                title="خصم توكنز"
                              >
                                <Minus className="w-3.5 h-3.5" />
                                <span>خصم</span>
                              </button>

                              <button
                                onClick={() => handleOpenAdjustmentModal(u,'set')}
                                className="px-2.5 py-1.5 rounded-xl bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-[11px] font-bold flex items-center gap-1 cursor-pointer transition border border-[#C9A24B]/35"
                                title="ضبط الرصيد مباشرة"
                              >
                                <Sliders className="w-3.5 h-3.5" />
                                <span>تعيين</span>
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: TOKEN CHARGE & DEDUCTION LOGS */}
      {activeTab ==='history' && (
        <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-white/15 pb-3">
            <History className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل حركة التوكنز التفصيلية</span>
          </h3>

          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {tokenLogs.length === 0 ? (
              <p className="text-xs text-[#8A8F99] text-center py-8">لا توجد عمليات مسجلة</p>
            ) : (
              tokenLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`p-2 rounded-xl ${
                        log.amount >= 0 ?'bg-[#17171D] text-[#F5F6F8]' :'bg-[#111115] text-[#D4D7DE]'
                      }`}
                    >
                      {log.amount >= 0 ?<ArrowUpRight className="w-4 h-4" /> :<ArrowDownRight className="w-4 h-4" />}
                    </div>
                    <div>
                      <span className="font-bold text-white block">{log.descriptionAr}</span>
                      <span className="text-[10px] text-[#8A8F99] font-mono">
                        المستخدم: {log.userId} — {new Date(log.createdAt).toLocaleString('ar-SA')}
                      </span>
                    </div>
                  </div>

                  <div className="text-left font-mono font-bold">
                    {log.amount >= 0 ? (
                      <span className="text-[#F5F6F8] text-sm">+{log.amount} Tokens</span>
                    ) : (
                      <span className="text-[#D4D7DE] text-sm">{log.amount} Tokens</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: PURCHASES & TRANSACTIONS */}
      {activeTab ==='purchases' && (
        <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-white/15 pb-3">
            <CreditCard className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل مبيعات الباقات والعمليات المترتبة</span>
          </h3>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-[#050506] text-[#B0B5BF] font-bold border-b border-white/15">
                <tr>
                  <th className="p-3">رقم العملية</th>
                  <th className="p-3">المستخدم</th>
                  <th className="p-3">الباقة / العنصر</th>
                  <th className="p-3">المبلغ</th>
                  <th className="p-3">طريقة الدفع</th>
                  <th className="p-3">الحالة</th>
                  <th className="p-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10 text-[#D4D7DE]">
                {transactions.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-[#8A8F99]">
                      لا توجد عمليات شراء مسجلة حتى الآن
                    </td>
                  </tr>
                ) : (
                  transactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[#111115]/50 transition">
                      <td className="p-3 font-mono text-[11px] text-[#B0B5BF]">{tx.id}</td>
                      <td className="p-3">
                        <span className="font-bold text-white block">{tx.userEmail}</span>
                      </td>
                      <td className="p-3">
                        <span className="font-bold text-[#F5F6F8]">{tx.item?.nameAr ||'شراء توكنز'}</span>
                      </td>
                      <td className="p-3 font-mono font-bold text-[#F5F6F8]">${tx.amountUsd}</td>
                      <td className="p-3">{tx.gateway ||'كاشير / بطاقة'}</td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
                          {tx.status}
                        </span>
                      </td>
                      <td className="p-3 font-mono text-[10px] text-[#8A8F99]">
                        {new Date(tx.createdAt).toLocaleString('ar-SA')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: AUDIT LOGS */}
      {activeTab ==='audit' && (
        <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-black text-white flex items-center gap-2 border-b border-white/15 pb-3">
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
            <span>سجل الرقابة والأمان وتتبع التعديلات (Audit Trail)</span>
          </h3>

          <div className="space-y-2 max-h-[600px] overflow-y-auto">
            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#8A8F99] text-center py-8">لا يوجد سجلات تدقيق سابقة</p>
            ) : (
              auditLogs.map((al) => (
                <div
                  key={al.id}
                  className="p-3.5 rounded-2xl bg-[#050506] border border-white/15 flex items-start justify-between text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#111115] text-[#F5F6F8] border border-[#C9A24B]/35">
                        {al.action}
                      </span>
                      <span className="font-bold text-white">{al.userName}</span>
                    </div>
                    <p className="text-[#D4D7DE] text-[11px]">
                      {typeof (al as any).details === 'object' && (al as any).details !== null
                        ? (al as any).details.message || JSON.stringify((al as any).details)
                        : String(al.details ?? '')}
                    </p>
                  </div>
                  <span className="text-[10px] text-[#8A8F99] font-mono shrink-0">
                    {new Date(al.timestamp).toLocaleString('ar-SA')}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ADJUSTMENT MODAL */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl max-w-md w-full p-6 space-y-5 shadow-2xl relative animate-scaleUp">
            <div className="flex justify-between items-center border-b border-white/15 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-[#111115] text-[#F5F6F8]">
                  <Coins className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-white">
                    {actionType ==='add'
                      ?'إضافة توكنز للمستخدم'
                      : actionType ==='remove'
                      ?'خصم توكنز من المستخدم'
                      :'ضبط رصيد التوكنز المباشر'}
                  </h3>
                  <p className="text-xs text-[#B0B5BF]">{selectedUser.fullName} ({selectedUser.email})</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedUser(null)}
                className="p-1 rounded-xl bg-[#050506] text-[#B0B5BF] hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Current Balance Display */}
            <div className="bg-[#050506] border border-white/15 rounded-2xl p-4 flex items-center justify-between">
              <span className="text-xs font-bold text-[#B0B5BF]">الرصيد الحالي:</span>
              <span className="text-lg font-black text-[#F5F6F8] font-mono">
                {(paymentService.getUserTokenBalance(selectedUser.id)?.balance ?? 0).toLocaleString('ar-SA')} 
              </span>
            </div>

            <form onSubmit={handleExecuteAdjustment} className="space-y-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#D4D7DE] block">
                  {actionType ==='set' ?'الرصيد المستهدف الجديد (New Target Balance):' :'عدد التوكنز:'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={tokenAmount}
                  onChange={(e) => setTokenAmount(parseInt(e.target.value) || 0)}
                  className="w-full bg-[#050506] border border-white/15 rounded-2xl px-4 py-3 text-sm font-mono text-white focus:outline-none focus:border-[#C9A24B]"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-[#D4D7DE] block">
                  سبب التعديل (يُحفظ في السجل الإداري):
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="مثال: تعويض عن مشكلة تقنية / جائزة مسابقة / تعديل إداري"
                  className="w-full bg-[#050506] border border-white/15 rounded-2xl px-4 py-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#C9A24B]"
                  required
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-3.5 rounded-2xl bg-[#C9A24B] text-[#050506] font-black text-sm hover:brightness-110 transition shadow-lg shadow-black/40 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isSubmitting ? (
                    <span>جاري تنفيذ العملية...</span>
                  ) : (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      <span>حفظ التعديل وإرسال إشعار للعضو</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
