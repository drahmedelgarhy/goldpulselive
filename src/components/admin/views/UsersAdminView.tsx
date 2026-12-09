import React, { useState, useEffect } from'react';
import {
  Users as UsersIcon, Shield, Search, Check, Edit3, Trash2, RefreshCw, Key,
  MailCheck, Clock, CheckCircle2, UserPlus, Bell, Calendar, DollarSign, Signal,
  X, AlertTriangle, Lock, Unlock, Zap, Coins
} from'lucide-react';
import { UserProfile, UserRole } from'../../../types/dashboard';
import { UserAvatar } from'../../UserAvatar';
import { authService } from'../../../services/authService';
import { paymentService } from'../../../services/paymentService';
import { adminService } from'../../../services/adminService';
import { signalsService } from'../../../services/signalsService';
import { TransactionRecord } from'../../../types/payment';

interface UsersAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const UsersAdminView: React.FC<UsersAdminViewProps> = ({ onSuccessToast }) => {
  const [usersList, setUsersList] = useState<UserProfile[]>(() => authService.getAllUsers());
  const [transactions, setTransactions] = useState<TransactionRecord[]>(() => paymentService.getAllTransactions());
  const [search, setSearch] = useState('');

  // Modals state
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [notifUser, setNotifUser] = useState<UserProfile | null>(null);
  const [paymentsUser, setPaymentsUser] = useState<UserProfile | null>(null);
  const [signalsUser, setSignalsUser] = useState<UserProfile | null>(null);
  const [tokensUser, setTokensUser] = useState<UserProfile | null>(null);
  const [tokenAmountInput, setTokenAmountInput] = useState<number>(50);
  const [tokenReasonInput, setTokenReasonInput] = useState<string>('تعديل توكنز إداري');

  const isProtectedOwnerUser = (u?: UserProfile | null) =>
    Boolean((u as any)?.isOwner === true);

  const handleAdminTokenAction = async (type:'add' |'remove') => {
    if (!tokensUser) return;
    const adminName = authService.getCurrentUser()?.fullName ||'أدمن النظام';
    let serverOk = false;
    try {
      const apiRes = await fetch('/api/tokens/admin-adjust', {
        method:'POST',
        headers: {'Content-Type':'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({
          userId: tokensUser.id,
          email: tokensUser.email,
          actionType: type,
          amount: tokenAmountInput,
          reason: tokenReasonInput,
        }),
      });
      const apiData = await apiRes.json();
      if (apiRes.ok && apiData?.success) {
        serverOk = true;
      }
    } catch {
      // fallback to local sync below
    }

    let res;
    if (type ==='add') {
      res = paymentService.adminAddTokens(tokensUser.id, tokenAmountInput, tokenReasonInput, adminName);
    } else {
      res = paymentService.adminRemoveTokens(tokensUser.id, tokenAmountInput, tokenReasonInput, adminName);
    }
    if (res.success || serverOk) {
      onSuccessToast(res.message ||'تم تحديث رصيد التوكنز ومزامنته مع الخادم.');
      setTokensUser(null);
      reloadUsers();
    } else {
      alert(res.message);
    }
  };

  // Form states for Add User
  const [addFullName, setAddFullName] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addUsername, setAddUsername] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addRole, setAddRole] = useState<UserRole>('Member');
  const [addPlan, setAddPlan] = useState('Free');
  const [addDays, setAddDays] = useState(30);

  // Form states for Edit User
  const [editFullName, setEditFullName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('Member');
  const [editPlan, setEditPlan] = useState('Free');
  const [editDays, setEditDays] = useState(30);
  const [editStatus, setEditStatus] = useState<'active' |'pending_verification' |'suspended' |'banned'>('active');

  // Private notification form
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMessage, setNotifMessage] = useState('');

  const reloadUsers = async () => {
    setTransactions([...paymentService.getAllTransactions()]);
    const localUsers = [...authService.getAllUsers()];
    try {
      const res = await fetch('/api/users', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.success && Array.isArray(data.users) && data.users.length > 0) {
          const merged = new Map<string, UserProfile>();
          for (const lu of localUsers) {
            merged.set(lu.id, lu);
          }
          for (const su of data.users) {
            const existing = merged.get(su.id);
            merged.set(su.id, existing ? { ...existing, ...su } : su);
          }
          setUsersList(Array.from(merged.values()));
          return;
        }
      }
    } catch {
      // keep localUsers fallback
    }
    setUsersList(localUsers);
  };

  useEffect(() => {
    reloadUsers();
    const unsub = paymentService.subscribe(reloadUsers);
    return () => unsub();
  }, []);

  const filtered = usersList.filter(
    (u) =>
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.username.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateUserSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFullName.trim() || !addEmail.trim() || !addUsername.trim() || addPassword.trim().length < 8) {
      alert('يرجى ملء جميع الحقول المطلوبة وإدخال كلمة مرور لا تقل عن 8 خانات.');
      return;
    }
    const res = await authService.createUserByAdmin({
      fullName: addFullName.trim(),
      email: addEmail.trim(),
      username: addUsername.trim(),
      password: addPassword,
      role: addRole,
      membershipPlan: addPlan,
      daysRemainingInSubscription: addDays,
      status:'active',
    });
    if (!res.success) {
      alert(res.error || 'تعذر إنشاء العضو.');
      return;
    }
    setShowAddModal(false);
    setAddFullName('');
    setAddEmail('');
    setAddUsername('');
    setAddPassword('');
    await reloadUsers();
    onSuccessToast('تم إضافة العضو الجديد وتنشيط حسابه بنجاح ✨');
  };

  const handleOpenEditModal = (u: UserProfile) => {
    setEditingUser(u);
    setEditFullName(u.fullName);
    setEditEmail(u.email);
    setEditUsername(u.username);
    setEditRole(u.role);
    setEditPlan(u.membershipPlan ||'Free');
    setEditDays(u.daysRemainingInSubscription || 30);
    setEditStatus((u.status as any) ||'active');
  };

  const handleUpdateUserSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    const targetIsOwner = isProtectedOwnerUser(editingUser);
    authService.updateUserFullData(editingUser.id, {
      fullName: editFullName,
      email: editEmail,
      username: editUsername,
      role: targetIsOwner ?'Super Admin' : editRole,
      membershipPlan: targetIsOwner ? editingUser.membershipPlan ||'Royal Membership' : editPlan,
      daysRemainingInSubscription: targetIsOwner ? editingUser.daysRemainingInSubscription : editDays,
      status: targetIsOwner ?'active' : (editStatus as any),
    });
    setEditingUser(null);
    reloadUsers();
    onSuccessToast(
      targetIsOwner
        ?'تم تحديث البيانات الشخصية مع الإبقاء على حماية صلاحيات مالك المنصة.'
        :'تم تحديث بيانات العضو واشتراكه بنجاح.'
    );
  };

  const handleQuickPlanChange = (userId: string, newPlan: string) => {
    const target = usersList.find((u) => u.id === userId);
    if (isProtectedOwnerUser(target)) {
      onSuccessToast('حساب مالك المنصة محمي ولا يمكن تغيير صلاحياته أو خطته الإدارية.');
      return;
    }
    let role: UserRole ='Member';
    if (newPlan.toLowerCase().includes('royal')) role ='Royal Member';
    else if (newPlan.toLowerCase().includes('gold') || newPlan.toLowerCase().includes('pro')) role ='Gold Member';

    authService.updateUserRoleAndPlan(userId, role, newPlan);
    reloadUsers();
    onSuccessToast(`تم تغيير عضوية المستخدم إلى (${newPlan}) بنجاح.`);
  };

  const handleExtendSubscription = (userId: string, days: number) => {
    authService.extendUserSubscription(userId, days);
    reloadUsers();
    onSuccessToast(`تم تمديد اشتراك العضو بـ +${days} يوم بنجاح.`);
  };

  const handleSendNotificationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifUser || !notifTitle || !notifMessage) return;
    adminService.addAdminNotification({
      title: notifTitle,
      message: notifMessage,
      type:'system',
    });
    setNotifUser(null);
    setNotifTitle('');
    setNotifMessage('');
    onSuccessToast(`تم إرسال الإشعار الخاص للعضو @${notifUser.username} بنجاح.`);
  };

  const handleActivateManual = (userId: string) => {
    authService.activateUserManually(userId);
    reloadUsers();
    onSuccessToast('تم تفعيل حساب العضو يدوياً وتجاوز التحقق من البريد الإلكتروني.');
  };

  const handleResendOTP = (userId: string) => {
    const res = authService.resendVerificationOTP(userId);
    onSuccessToast(res.message);
  };

  const handleResetPassword = async (userId: string) => {
    const user = usersList.find((u) => u.id === userId);
    if (user) {
      await authService.requestPasswordReset(user.email);
      onSuccessToast(`تم إرسال رابط إعادة تعيين كلمة المرور عبر البريد الإلكتروني (${user.email}).`);
    }
  };

  const handleSuspend = (userId: string, username: string) => {
    const target = usersList.find((u) => u.id === userId);
    if (isProtectedOwnerUser(target)) {
      onSuccessToast('حساب مالك المنصة محمي ولا يمكن إيقافه.');
      return;
    }
    authService.suspendUser(userId);
    reloadUsers();
    onSuccessToast(`تم إيقاف حساب العضو @${username} مؤقتاً.`);
  };

  const handleUnsuspend = (userId: string, username: string) => {
    authService.unsuspendUser(userId);
    reloadUsers();
    onSuccessToast(`تم إعادة تفعيل حساب العضو @${username} بنجاح.`);
  };

  const handleBan = (userId: string, username: string) => {
    const target = usersList.find((u) => u.id === userId);
    if (isProtectedOwnerUser(target)) {
      onSuccessToast('حساب مالك المنصة محمي ولا يمكن حظره.');
      return;
    }
    authService.banUser(userId);
    reloadUsers();
    onSuccessToast(`تم حظر حساب العضو @${username} نهائياً.`);
  };

  const handleDelete = (userId: string, username: string) => {
    const target = usersList.find((u) => u.id === userId);
    if (isProtectedOwnerUser(target)) {
      onSuccessToast('حساب مالك المنصة محمي ولا يمكن حذفه نهائياً.');
      return;
    }
    if (window.confirm(`هل أنت متأكد من حذف العضو @${username} نهائياً من قاعدة البيانات؟`)) {
      authService.deleteUser(userId);
      reloadUsers();
      onSuccessToast('تم حذف العضو نهائياً من النظام.');
    }
  };

  return (
    <div className="space-y-6 dir-rtl font-sans">
      
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <UsersIcon className="w-5 h-5 text-[#F5F6F8]" />
            إدارة الأعضاء والعضويات والصلاحيات (Users & Memberships Control)
          </h1>
          <p className="text-xs text-gray-400 font-medium mt-1">
            إضافة أعضاء جدد، تغيير العضويات فورياً، تمديد الاشتراكات، الإيقاف، الحظر، وتتبع المدفوعات
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-gray-400 absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="البحث بالاسم، البريد، اسم المستخدم..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pr-9 pl-3 py-2 rounded-2xl bg-[#050506] border border-white/15 text-xs text-white focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <button
            onClick={() => setShowAddModal(true)}
            className="px-4 py-2 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-black font-black text-xs transition flex items-center gap-1.5 cursor-pointer shadow-lg shadow-black/40 shrink-0"
          >
            <UserPlus className="w-4 h-4" />
            <span>إضافة عضو جديد</span>
          </button>

          <button
            onClick={reloadUsers}
            className="p-2.5 rounded-2xl bg-[#111115] border border-white/15 text-gray-300 hover:text-white transition cursor-pointer"
            title="تحديث البيانات"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 shadow-xl overflow-x-auto">
        <table className="w-full text-right text-xs text-gray-300">
          <thead className="bg-[#111115] text-gray-400 font-bold border-b border-white/15">
            <tr>
              <th className="p-3.5">المستخدم</th>
              <th className="p-3.5">العضوية والخطة الحالية</th>
              <th className="p-3.5">مدة الاشتراك المتبقية</th>
              <th className="p-3.5">الحالة والتفعيل</th>
              <th className="p-3.5 text-center">الإجراءات والتحكم الأدمن</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/10">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="p-8 text-center text-gray-400 font-bold">
                  لا يوجد مستخدمون مطابقون لشروط البحث.
                </td>
              </tr>
            ) : (
              filtered.map((u) => {
                const planStr = u.membershipPlan ||'Free';
                const rowIsOwner = isProtectedOwnerUser(u);
                return (
                  <tr key={u.id} className="hover:bg-[#111115]/50 transition-colors">
                    <td className="p-3.5">
                      <div className="flex items-center gap-2.5">
                        <UserAvatar
                          user={u}
                          className="w-8 h-8 rounded-full border border-[#C9A24B]"
                          textClassName="text-[10px] font-black text-[#F5F6F8]"
                        />
                        <div>
                          <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span>{u.fullName}</span>
                            {(u.role ==='Super Admin' || u.role ==='Admin') &&<Shield className="w-3.5 h-3.5 text-[#F5F6F8]" />}
                            {rowIsOwner && (
                              <span className="px-2 py-0.5 rounded-full bg-[#C9A24B]/20 text-[#F5F6F8] border border-[#C9A24B]/40 text-[10px] font-black">
                                مالك المنصة (محمي)
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[#B0B5BF] font-mono">@{u.username} • {u.email}</div>
                        </div>
                      </div>
                    </td>

                    {/* Membership selector */}
                    <td className="p-3.5">
                      <select
                        value={planStr}
                        disabled={rowIsOwner}
                        title={rowIsOwner ?'حساب مالك المنصة محمي ولا يمكن تخفيض صلاحياته' : undefined}
                        onChange={(e) => handleQuickPlanChange(u.id, e.target.value)}
                        className="p-1.5 rounded-xl bg-[#050506] border border-white/15 text-[11px] text-[#F5F6F8] font-bold focus:outline-none cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        <option value="Free">Free Membership (مجاني)</option>
                        <option value="Gold Membership">Gold Membership (ذهبي)</option>
                        <option value="VIP Membership">VIP Membership (ملكي)</option>
                        <option value="Royal Membership">Royal VIP Membership (ملكي خاص)</option>
                      </select>
                    </td>

                    {/* Days remaining & extension */}
                    <td className="p-3.5 font-mono text-[11px]">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{u.daysRemainingInSubscription || 0} يوم</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => handleExtendSubscription(u.id, 30)}
                            className="px-1.5 py-0.5 rounded bg-[#17171D] hover:bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[9px] font-bold cursor-pointer"
                            title="تمديد 30 يوماً"
                          >
                            +30د
                          </button>
                          <button
                            onClick={() => handleExtendSubscription(u.id, 365)}
                            className="px-1.5 py-0.5 rounded bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 text-[9px] font-bold cursor-pointer"
                            title="تمديد سنة كامة"
                          >
                            +سنة
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* Status badge */}
                    <td className="p-3.5 font-bold">
                      {(() => {
                        if (u.status ==='suspended') {
                          return (
                            <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] inline-flex items-center gap-1">
                              <Lock className="w-3 h-3" /> موقوف (Suspended)
                            </span>
                          );
                        }
                        if (u.status ==='banned') {
                          return (
                            <span className="px-2.5 py-1 rounded-full bg-[#111115] text-[#D4D7DE] border border-white/15 text-[10px] inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3" /> محظور (Banned)
                            </span>
                          );
                        }
                        if (planStr.toLowerCase().includes('royal')) {
                          return (
                            <span className="px-2.5 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-white/15 text-[10px] font-black inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-[#F5F6F8]" /> Royal VIP
                            </span>
                          );
                        }
                        if (planStr.toLowerCase().includes('vip')) {
                          return (
                            <span className="px-2.5 py-1 rounded-full bg-[#111115] text-[#F5F6F8] border border-white/15 text-[10px] font-black inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-[#F5F6F8]" /> VIP
                            </span>
                          );
                        }
                        if (planStr.toLowerCase().includes('gold') || planStr.toLowerCase().includes('pro')) {
                          return (
                            <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px] font-black inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-[#F5F6F8]" /> Gold
                            </span>
                          );
                        }
                        if (u.isEmailVerified) {
                          return (
                            <span className="px-2 py-0.5 rounded-full bg-gray-500/20 text-gray-300 border border-gray-500/30 text-[10px]">
                              Free Active
                            </span>
                          );
                        }
                        return (
                          <span className="px-2 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35 text-[10px]">
                            Pending Verification
                          </span>
                        );
                      })()}
                    </td>

                    {/* Actions */}
                    <td className="p-3.5">
                      <div className="flex items-center justify-center gap-1.5 flex-wrap">
                        {/* Edit Full */}
                        <button
                          onClick={() => handleOpenEditModal(u)}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#F5F6F8] hover:bg-[#17171D] border border-white/15 cursor-pointer"
                          title="تعديل كافة البيانات"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        {/* Send Notification */}
                        <button
                          onClick={() => setNotifUser(u)}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#F5F6F8] hover:bg-[#17171D] border border-white/15 cursor-pointer"
                          title="إرسال إشعار خاص"
                        >
                          <Bell className="w-3.5 h-3.5" />
                        </button>

                        {/* Payment history */}
                        <button
                          onClick={() => setPaymentsUser(u)}
                          className="p-1.5 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] border border-[#C9A24B]/35 cursor-pointer"
                          title="سجل مدفوعات العضو"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                        </button>

                        {/* Tokens Management */}
                        <button
                          onClick={() => {
                            setTokensUser(u);
                            setTokenAmountInput(50);
                            setTokenReasonInput('تعديل توكنز إداري');
                          }}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#F5F6F8] hover:bg-[#C9A24B]/15 border border-[#C9A24B]/35 cursor-pointer flex items-center gap-1 font-bold text-[10px]"
                          title="إدارة توكنز الذكاء الاصطناعي"
                        >
                          <Coins className="w-3.5 h-3.5" />
                          <span>توكنز</span>
                        </button>

                        {/* Accessible Signals */}
                        <button
                          onClick={() => setSignalsUser(u)}
                          className="p-1.5 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] border border-[#C9A24B]/35 cursor-pointer"
                          title="توصيات مصرح بها لهذا العضو"
                        >
                          <Signal className="w-3.5 h-3.5" />
                        </button>

                        {/* Activate manual */}
                        {(!u.isEmailVerified || u.status ==='pending_verification') && (
                          <button
                            onClick={() => handleActivateManual(u.id)}
                            className="px-2 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-[10px] font-bold border border-[#C9A24B]/35 cursor-pointer"
                            title="تفعيل يدوي"
                          >
                            <MailCheck className="w-3 h-3" />
                          </button>
                        )}

                        {/* Reset password */}
                        <button
                          onClick={() => handleResetPassword(u.id)}
                          className="p-1.5 rounded-lg bg-gray-800 text-gray-300 hover:text-white hover:bg-gray-700 cursor-pointer"
                          title="إعادة تعيين كلمة المرور"
                        >
                          <Key className="w-3.5 h-3.5" />
                        </button>

                        {/* Suspend / Unsuspend */}
                        {u.status ==='suspended' ? (
                          <button
                            disabled={rowIsOwner}
                            title={rowIsOwner ?'حساب مالك المنصة محمي' : undefined}
                            onClick={() => handleUnsuspend(u.id, u.username)}
                            className="px-2 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-[10px] font-bold border border-[#C9A24B]/35 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            تفعيل
                          </button>
                        ) : (
                          <button
                            disabled={rowIsOwner}
                            title={rowIsOwner ?'حساب مالك المنصة محمي' : undefined}
                            onClick={() => handleSuspend(u.id, u.username)}
                            className="px-2 py-1 rounded-lg bg-[#17171D] text-[#F5F6F8] hover:bg-[#17171D] text-[10px] font-bold border border-[#C9A24B]/35 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            إيقاف
                          </button>
                        )}

                        {/* Ban */}
                        <button
                          disabled={rowIsOwner}
                          title={rowIsOwner ?'حساب مالك المنصة محمي' : undefined}
                          onClick={() => handleBan(u.id, u.username)}
                          className="px-2 py-1 rounded-lg bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] text-[10px] font-bold border border-white/15 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        >
                          حظر
                        </button>

                        {/* Delete */}
                        <button
                          disabled={rowIsOwner}
                          onClick={() => handleDelete(u.id, u.username)}
                          className="p-1.5 rounded-lg bg-[#111115] text-[#D4D7DE] hover:bg-[#17171D] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          title={rowIsOwner ?'حساب مالك المنصة محمي ولا يمكن حذفه' :'حذف المستخدم'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* MODAL 1: ADD USER */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#F5F6F8]" />
                إضافة عضو جديد
              </h3>
              <button onClick={() => { setShowAddModal(false); setAddPassword(''); }} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUserSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-300 font-bold mb-1">الاسم بالكامل:</label>
                <input
                  type="text"
                  required
                  value={addFullName}
                  onChange={(e) => setAddFullName(e.target.value)}
                  placeholder="محمد أحمد"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">البريد الإلكتروني:</label>
                <input
                  type="email"
                  required
                  value={addEmail}
                  onChange={(e) => setAddEmail(e.target.value)}
                  placeholder="user@example.com"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">اسم المستخدم (Username):</label>
                <input
                  type="text"
                  required
                  value={addUsername}
                  onChange={(e) => setAddUsername(e.target.value)}
                  placeholder="m_ahmed"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">كلمة المرور الابتدائية (8 خانات على الأقل):</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={addPassword}
                  onChange={(e) => setAddPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-bold mb-1">خطة العضوية:</label>
                  <select
                    value={addPlan}
                    onChange={(e) => {
                      setAddPlan(e.target.value);
                      if (e.target.value.toLowerCase().includes('royal')) setAddRole('Royal Member');
                      else if (e.target.value.toLowerCase().includes('gold')) setAddRole('Gold Member');
                      else setAddRole('Member');
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-bold focus:outline-none"
                  >
                    <option value="Free">Free Membership</option>
                    <option value="Gold Membership">Gold Membership</option>
                    <option value="VIP Membership">VIP Membership</option>
                    <option value="Royal Membership">Royal VIP Membership</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">مدة الاشتراك (أيام):</label>
                  <input
                    type="number"
                    value={addDays}
                    onChange={(e) => setAddDays(parseInt(e.target.value) || 30)}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => { setShowAddModal(false); setAddPassword(''); }}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#C9A24B] text-black font-black hover:bg-[#C9A24B] transition cursor-pointer"
                >
                  حفظ وإنشاء العضو
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: EDIT USER FULL */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Edit3 className="w-5 h-5 text-[#F5F6F8]" />
                تعديل كافة بيانات العضو
              </h3>
              <button onClick={() => setEditingUser(null)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleUpdateUserSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-300 font-bold mb-1">الاسم بالكامل:</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">البريد الإلكتروني:</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">اسم المستخدم:</label>
                <input
                  type="text"
                  required
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-300 font-bold mb-1">خطة العضوية:</label>
                  <select
                    value={editPlan}
                    onChange={(e) => {
                      setEditPlan(e.target.value);
                      if (e.target.value.toLowerCase().includes('royal')) setEditRole('Royal Member');
                      else if (e.target.value.toLowerCase().includes('gold')) setEditRole('Gold Member');
                      else setEditRole('Member');
                    }}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-bold focus:outline-none"
                  >
                    <option value="Free">Free Membership</option>
                    <option value="Gold Membership">Gold Membership</option>
                    <option value="VIP Membership">VIP Membership</option>
                    <option value="Royal Membership">Royal VIP Membership</option>
                  </select>
                </div>

                <div>
                  <label className="block text-gray-300 font-bold mb-1">الأيام المتبقية:</label>
                  <input
                    type="number"
                    value={editDays}
                    onChange={(e) => setEditDays(parseInt(e.target.value) || 0)}
                    className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white font-mono focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">حالة الحساب:</label>
                <select
                  value={editStatus}
                  onChange={(e) => setEditStatus(e.target.value as any)}
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white font-bold focus:outline-none"
                >
                  <option value="active">نشط (Active)</option>
                  <option value="pending_verification">بانتظار التحقق (Pending Verification)</option>
                  <option value="suspended">موقوف مؤقتاً (Suspended)</option>
                  <option value="banned">محظور نهائياً (Banned)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#17171D] text-white font-black hover:bg-[#1E1E26] transition cursor-pointer"
                >
                  حفظ التعديلات
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: PRIVATE NOTIFICATION */}
      {notifUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-4 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Bell className="w-5 h-5 text-[#F5F6F8]" />
                إرسال إشعار خاص إلى @{notifUser.username}
              </h3>
              <button onClick={() => setNotifUser(null)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSendNotificationSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block text-gray-300 font-bold mb-1">عنوان الإشعار:</label>
                <input
                  type="text"
                  required
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="مثال: تنبيه بخصوص حالة اشتراكك"
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-gray-300 font-bold mb-1">نص الرسالة والإشعار:</label>
                <textarea
                  required
                  rows={3}
                  value={notifMessage}
                  onChange={(e) => setNotifMessage(e.target.value)}
                  placeholder="مرحباً، تم تحديث حسابك بنجاح..."
                  className="w-full p-2.5 rounded-xl bg-[#050506] border border-white/15 text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNotifUser(null)}
                  className="px-4 py-2 rounded-xl bg-[#111115] text-gray-300 font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#17171D] text-white font-black hover:bg-[#1E1E26] transition cursor-pointer"
                >
                  إرسال الإشعار الآن
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: PAYMENT HISTORY */}
      {paymentsUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-xl w-full space-y-4 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-[#F5F6F8]" />
                سجل مدفوعات العضو: {paymentsUser.fullName}
              </h3>
              <button onClick={() => setPaymentsUser(null)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(() => {
                const userTxs = transactions.filter(
                  (t) => t.userId === paymentsUser.id || (t.userEmail && t.userEmail.toLowerCase() === paymentsUser.email.toLowerCase())
                );
                if (userTxs.length === 0) {
                  return (
                    <div className="p-6 text-center text-gray-400 text-xs font-bold bg-[#050506] rounded-2xl border border-white/15">
                      لا توجد عمليات دفع مسجلة لهذا العضو حتى الآن.
                    </div>
                  );
                }
                return userTxs.map((tx) => (
                  <div key={tx.id} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-white">${tx.amountUsd || tx.item?.amountUsd || 0} USD • {tx.gateway.toUpperCase()}</div>
                      <div className="text-[10px] text-gray-400 font-mono">{tx.txid || tx.gatewayTransactionId || tx.id} • {new Date(tx.createdAt).toLocaleDateString('ar-SA')}</div>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${tx.status ==='completed' ?'bg-[#17171D] text-[#F5F6F8]' :'bg-[#17171D] text-[#F5F6F8]'}`}>
                      {tx.status}
                    </span>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 5: ACCESSIBLE SIGNALS */}
      {signalsUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-xl w-full space-y-4 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Signal className="w-5 h-5 text-[#F5F6F8]" />
                سجل التوصيات المصرحة للعضو: {signalsUser.fullName} ({authService.isAdminUser(signalsUser) ?'حساب إدارة (وصول شامل)' : (signalsUser.membershipPlan ||'Free')})
              </h3>
              <button onClick={() => setSignalsUser(null)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(() => {
                const userTier = authService.isAdminUser(signalsUser) ?'admin' : (signalsUser.membershipPlan ||'Free');
                const accessible = signalsService.getSignals(userTier);
                if (accessible.length === 0) {
                  return (
                    <div className="p-6 text-center text-gray-400 text-xs font-bold bg-[#050506] rounded-2xl border border-white/15">
                      لا توجد توصيات متاحة لهذه العضوية حالياً.
                    </div>
                  );
                }
                return accessible.map((sig) => (
                  <div key={sig.id} className="p-3 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-bold text-white">{sig.asset} ({sig.type})</div>
                      <div className="text-[10px] text-gray-400">سعر الدخول: {sig.entryPrice} • وقف الخسارة: {sig.stopLoss}</div>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-[#111115] text-[#F5F6F8] text-[10px] font-bold border border-white/15">
                      الصلاحية: {sig.allowedMemberships?.join(',') ||'الجميع'}
                    </span>
                  </div>
                ));
              })()}
            </div>
          </div>
        </div>
      )}

      {/* MODAL 6: TOKEN ADJUSTMENT */}
      {tokensUser && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl dir-rtl">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <h3 className="text-base font-black text-white flex items-center gap-2">
                <Coins className="w-5 h-5 text-[#F5F6F8]" />
                إدارة توكنز الذكاء الاصطناعي للعضو
              </h3>
              <button onClick={() => setTokensUser(null)} className="text-gray-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#050506] p-3.5 rounded-2xl border border-white/15 space-y-1">
              <span className="text-[10px] text-[#B0B5BF] block font-bold">العضو المستهدف:</span>
              <div className="text-xs font-black text-white">{tokensUser.fullName} ({tokensUser.email})</div>
              <div className="flex justify-between items-center pt-2 border-t border-white/15 mt-2 text-xs">
                <span className="text-[#B0B5BF] font-bold">الرصيد الحالي:</span>
                <span className="font-black text-[#F5F6F8] font-mono text-base">
                  {(paymentService.getUserTokenBalance(tokensUser.id)?.balance ?? 0).toLocaleString('ar-SA')} 
                </span>
              </div>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[#D4D7DE] font-bold block mb-1">عدد التوكنز المراد تعديلها:</label>
                <input
                  type="number"
                  min={1}
                  value={tokenAmountInput}
                  onChange={(e) => setTokenAmountInput(parseInt(e.target.value) || 0)}
                  className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-white font-mono text-sm focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="text-[#D4D7DE] font-bold block mb-1">سبب التعديل (يُسجل في الأرشيف والإشعار):</label>
                <input
                  type="text"
                  value={tokenReasonInput}
                  onChange={(e) => setTokenReasonInput(e.target.value)}
                  className="w-full bg-[#050506] border border-white/15 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                onClick={() => handleAdminTokenAction('add')}
                className="py-3 rounded-2xl bg-[#17171D] text-[#050506] font-black text-xs hover:brightness-110 cursor-pointer shadow-lg shadow-black/40"
              >
                + إضافة توكنز (Add)
              </button>
              <button
                onClick={() => handleAdminTokenAction('remove')}
                className="py-3 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-white/15 font-black text-xs hover:bg-[#17171D] cursor-pointer"
              >
                - خصم توكنز (Remove)
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
