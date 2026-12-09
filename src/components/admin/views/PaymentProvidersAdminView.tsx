import React, { useState, useEffect } from'react';
import {
  CreditCard,
  Wallet,
  DollarSign,
  Smartphone,
  QrCode,
  CheckCircle2,
  XCircle,
  Clock,
  Eye,
  EyeOff,
  Power,
  RefreshCw,
  Copy,
  Check,
  Plus,
  Trash2,
  Edit3,
  Globe,
  Lock,
  ExternalLink,
  ShieldCheck,
  AlertTriangle,
  Radio,
  Sliders,
  Settings,
  Crosshair,
  Info
} from'lucide-react';
import { paymentService } from'../../../services/paymentService';
import { PaymentProviderConfig, ProviderCategory, ProviderMode } from'../../../types/payment';

interface PaymentProvidersAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

export const PaymentProvidersAdminView: React.FC<PaymentProvidersAdminViewProps> = ({
  onSuccessToast,
}) => {
  const [providers, setProviders] = useState<PaymentProviderConfig[]>(() =>
    paymentService.getProviders()
  );
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  // Edit Drawer/Modal state
  const [editingProvider, setEditingProvider] = useState<PaymentProviderConfig | null>(null);
  const [editFields, setEditFields] = useState<Record<string, string>>({});
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [isTesting, setIsTesting] = useState<Record<string, boolean>>({});
  const [copiedWebhookId, setCopiedWebhookId] = useState<string | null>(null);

  // Add Custom Provider Modal
  const [isAddCustomOpen, setIsAddCustomOpen] = useState<boolean>(false);
  const [customNameAr, setCustomNameAr] = useState<string>('');
  const [customNameEn, setCustomNameEn] = useState<string>('');
  const [customCategory, setCustomCategory] = useState<ProviderCategory>('card');
  const [customMode, setCustomMode] = useState<ProviderMode>('test');

  useEffect(() => {
    const reload = () => setProviders(paymentService.getProviders());
    reload();
    const unsub = paymentService.subscribe(reload);
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    if (onSuccessToast) onSuccessToast(msg);
  };

  const handleCopyWebhook = (p: PaymentProviderConfig) => {
    navigator.clipboard.writeText(p.webhookUrl);
    setCopiedWebhookId(p.id);
    setTimeout(() => setCopiedWebhookId(null), 2000);
    notify(`تم نسخ رابط Webhook الخاص بـ ${p.nameAr}`);
  };

  const handleToggleEnable = (p: PaymentProviderConfig) => {
    paymentService.toggleProviderEnabled(p.id);
    notify(`تم ${!p.enabled ?'تفعيل' :'تعطيل'} بوابة ${p.nameAr}`);
  };

  const handleToggleVisible = (p: PaymentProviderConfig) => {
    paymentService.toggleProviderVisible(p.id);
    notify(`تم ${!p.visible ?'إظهار' :'إخفاء'} بوابة ${p.nameAr} في صفحة الـ Checkout`);
  };

  const handleTestConnection = async (p: PaymentProviderConfig) => {
    setIsTesting((prev) => ({ ...prev, [p.id]: true }));
    try {
      const res = await paymentService.testProviderConnection(p.id);
      if (res.success) {
        notify(`✅ ${res.message}`);
      } else {
        alert(`⚠️ ${res.message}`);
      }
    } finally {
      setIsTesting((prev) => ({ ...prev, [p.id]: false }));
    }
  };

  const handleOpenEdit = (p: PaymentProviderConfig) => {
    setEditingProvider({ ...p });
    setEditFields({ ...p.fields });
  };

  const handleSaveEditing = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProvider) return;

    const updated: PaymentProviderConfig = {
      ...editingProvider,
      fields: { ...editFields },
    };

    paymentService.updateProvider(updated);
    notify(`تم حفظ إعدادات ${updated.nameAr} بنجاح ✨`);
    setEditingProvider(null);
  };

  const handleDeleteCustom = (p: PaymentProviderConfig) => {
    if (window.confirm(`هل أنت تأكد من حذف بوابة الدفع المخصصة (${p.nameAr}) نهائياً؟`)) {
      paymentService.deleteCustomProvider(p.id);
      notify(`تم حذف بوابة الدفع ${p.nameAr}`);
    }
  };

  const handleAddCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNameAr.trim() || !customNameEn.trim()) return;

    const created = paymentService.addCustomProvider({
      nameAr: customNameAr.trim(),
      nameEn: customNameEn.trim(),
      category: customCategory,
      mode: customMode,
    });

    notify(`تم إنشاء بوابة الدفع المخصصة (${created.nameAr}) بنجاح 🎉`);
    setIsAddCustomOpen(false);
    setCustomNameAr('');
    setCustomNameEn('');
  };

  const getCategoryIcon = (cat: ProviderCategory) => {
    switch (cat) {
      case'card':
        return<CreditCard className="w-4 h-4 text-[#F5F6F8]" />;
      case'crypto':
        return<Wallet className="w-4 h-4 text-[#F5F6F8]" />;
      case'digital_pay':
        return<Smartphone className="w-4 h-4 text-[#F5F6F8]" />;
      case'local_apm':
        return<QrCode className="w-4 h-4 text-[#F5F6F8]" />;
      default:
        return<DollarSign className="w-4 h-4 text-gray-400" />;
    }
  };

  const getCategoryLabelAr = (cat: ProviderCategory) => {
    switch (cat) {
      case'card':
        return'بطاقات ائتمان Card';
      case'crypto':
        return'عملات مشفرة Crypto';
      case'digital_pay':
        return'دفع رقمي Digital Pay';
      case'local_apm':
        return'محافظ محلية APM';
      default:
        return'وسيلة دفع';
    }
  };

  // Filtered providers
  const filteredProviders = providers.filter((p) => {
    if (selectedCategory !=='all' && p.category !== selectedCategory) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.id.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const activeCount = providers.filter((p) => p.enabled).length;
  const visibleCount = providers.filter((p) => p.visible && p.enabled).length;
  const liveCount = providers.filter((p) => p.mode ==='production').length;

  return (
    <div className="space-y-6 font-['Cairo',sans-serif] dir-rtl">
      
      {/* Top Banner Header */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-2xl flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <span className="p-2.5 rounded-2xl bg-[#C9A24B] text-[#050506] font-black shadow-lg">
              <ShieldCheck className="w-6 h-6" />
            </span>
            <div>
              <h1 className="text-xl font-black text-white flex items-center gap-2">
                نظام إدارة بوابات الدفع (Payment Providers Management)
              </h1>
              <p className="text-xs text-gray-400">
                لوحة التحكم الموحدة لربط، تفعيل، وإظهار بوابات الدفع العالمية والمحلية والمشفرة في منصة نبض الذهب مباشر
              </p>
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="flex items-center gap-3 w-full lg:w-auto">
          <button
            onClick={() => setIsAddCustomOpen(true)}
            className="px-5 py-3 rounded-2xl bg-gradient-to-r from-[#C9A24B] via-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 transition shadow-xl flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة بوابة دفع مخصصة جديدة (+ Custom Provider)</span>
          </button>
        </div>
      </div>

      {/* Overview Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-[#0A0A0D] p-5 rounded-2xl border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">إجمالي البوابات المدعومة</span>
            <span className="text-2xl font-black text-white font-mono mt-1 block">{providers.length} بوابة</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-center text-[#F5F6F8]">
            <Settings className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-2xl border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">البوابات المفعلة (Active)</span>
            <span className="text-2xl font-black text-[#F5F6F8] font-mono mt-1 block">{activeCount} مفعلة</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#17171D] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-2xl border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">تظهر للمستخدم (In Checkout)</span>
            <span className="text-2xl font-black text-[#F5F6F8] font-mono mt-1 block">{visibleCount} ظاهرة</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
            <Eye className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-[#0A0A0D] p-5 rounded-2xl border border-white/15 flex items-center justify-between">
          <div>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">البيئة الحية (Live Production)</span>
            <span className="text-2xl font-black text-[#F5F6F8] font-mono mt-1 block">{liveCount} حية</span>
          </div>
          <div className="w-12 h-12 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8]">
            <Globe className="w-6 h-6" />
          </div>
        </div>

      </div>

      {/* Filter and Search Bar */}
      <div className="bg-[#0A0A0D] p-4 rounded-2xl border border-white/15 flex flex-col sm:flex-row items-center justify-between gap-4">
        
        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
          {[
            { key:'all', label:'الكل' },
            { key:'card', label:'بطاقات ائتمان (Cards)' },
            { key:'digital_pay', label:'دفع رقمي (Digital Pay)' },
            { key:'crypto', label:'عملات مشفرة (Crypto)' },
            { key:'local_apm', label:'محافظ محلية (APM)' },
          ].map((cat) => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                selectedCategory === cat.key
                  ?'bg-[#C9A24B] text-[#050506] font-black shadow-md'
                  :'bg-[#050506] text-gray-400 hover:text-white border border-white/15'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative w-full sm:w-72">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="بحث باسم البوابة e.g. Stripe, Paymob..."
            className="w-full px-4 py-2 rounded-xl bg-[#050506] border border-white/15 text-white text-xs outline-none focus:border-[#C9A24B]"
          />
        </div>

      </div>

      {/* MAIN TABLE OF PAYMENT PROVIDERS */}
      <div className="bg-[#0A0A0D] rounded-3xl border border-white/15 overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-xs">
            <thead className="bg-[#050506] text-gray-400 font-bold border-b border-white/15">
              <tr>
                <th className="py-4 px-4">اسم البوابة والمعرف</th>
                <th className="py-4 px-4">الفئة النوعية</th>
                <th className="py-4 px-4 text-center">حالة التفعيل</th>
                <th className="py-4 px-4 text-center">الظهور بالـ Checkout</th>
                <th className="py-4 px-4 text-center">بيئة التشغيل</th>
                <th className="py-4 px-4">آخر اختبار اتصال</th>
                <th className="py-4 px-4">رابط Webhook</th>
                <th className="py-4 px-4 text-center">إجراءات التحكم</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10">
              {filteredProviders.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-gray-500 font-bold">
                    لا توجد بوابات دفع مطابقة للفلترة والبحث.
                  </td>
                </tr>
              ) : (
                filteredProviders.map((p) => (
                  <tr key={p.id} className="hover:bg-[#050506]/50 transition">
                    
                    {/* Provider Name & ID */}
                    <td className="py-4 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-2xl bg-[#050506] border border-white/15 flex items-center justify-center text-[#F5F6F8] shrink-0 font-bold shadow-inner">
                          {getCategoryIcon(p.category)}
                        </div>
                        <div>
                          <span className="font-black text-white text-sm block">{p.nameAr}</span>
                          <span className="text-[11px] text-gray-400 block font-mono">{p.nameEn} ({p.id})</span>
                        </div>
                      </div>
                    </td>

                    {/* Category */}
                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 rounded-xl bg-[#050506] border border-white/15 text-gray-300 font-bold text-[10px] inline-flex items-center gap-1.5">
                        {getCategoryIcon(p.category)}
                        <span>{getCategoryLabelAr(p.category)}</span>
                      </span>
                    </td>

                    {/* Enabled Toggle */}
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => handleToggleEnable(p)}
                        className={`px-3 py-1.5 rounded-2xl text-[11px] font-black transition cursor-pointer border flex items-center gap-1.5 mx-auto ${
                          p.enabled
                            ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                            :'bg-[#111115] text-[#D4D7DE] border-white/15'
                        }`}
                      >
                        <Power className="w-3.5 h-3.5" />
                        <span>{p.enabled ?'مفعلة (Active)' :'معطلة (Disabled)'}</span>
                      </button>
                    </td>

                    {/* Visibility Toggle */}
                    <td className="py-4 px-4 text-center">
                      <button
                        onClick={() => handleToggleVisible(p)}
                        className={`px-3 py-1.5 rounded-2xl text-[11px] font-black transition cursor-pointer border flex items-center gap-1.5 mx-auto ${
                          p.visible && p.enabled
                            ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
                            :'bg-gray-800/40 text-gray-400 border-gray-700'
                        }`}
                        title="إظهار أو إخفاء الوسيلة في صفحة الدفع"
                      >
                        {p.visible && p.enabled ?<Eye className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<EyeOff className="w-3.5 h-3.5" />}
                        <span>{p.visible && p.enabled ?'ظاهرة بالصفحة' :'مخفية'}</span>
                      </button>
                    </td>

                    {/* Mode (Production / Sandbox / Test) */}
                    <td className="py-4 px-4 text-center">
                      <span className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase font-mono ${
                        p.mode ==='production'
                          ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                          :'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                      }`}>
                        {p.mode ==='production' ?'● Production Live' :`� ${p.mode}`}
                      </span>
                    </td>

                    {/* Last Tested Status */}
                    <td className="py-4 px-4">
                      <div className="space-y-1">
                        {p.testStatus ==='success' && (
                          <span className="text-[#F5F6F8] font-bold text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" /> متصل وجاهز
                          </span>
                        )}
                        {p.testStatus ==='failed' && (
                          <span className="text-[#D4D7DE] font-bold text-[11px] flex items-center gap-1">
                            <XCircle className="w-3.5 h-3.5" /> فشل الاختبار
                          </span>
                        )}
                        {(!p.testStatus || p.testStatus ==='idle') && (
                          <span className="text-gray-500 font-bold text-[11px]">لم يتم الاختيار</span>
                        )}
                        <span className="text-[10px] text-gray-500 font-mono block">
                          {p.lastTestedAt ? new Date(p.lastTestedAt).toLocaleTimeString('ar-EG') :'لم يختبر'}
                        </span>
                      </div>
                    </td>

                    {/* Webhook Copy */}
                    <td className="py-4 px-4">
                      <button
                        onClick={() => handleCopyWebhook(p)}
                        className="px-2.5 py-1.5 rounded-xl bg-[#050506] border border-white/15 text-gray-300 hover:text-[#F5F6F8] hover:border-[#C9A24B]/45 transition text-[11px] font-mono flex items-center gap-1.5 cursor-pointer"
                        title={p.webhookUrl}
                      >
                        {copiedWebhookId === p.id ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                        <span>نسخ Webhook</span>
                      </button>
                    </td>

                    {/* Actions Buttons */}
                    <td className="py-4 px-4 text-center">
                      <div className="flex items-center justify-center gap-1.5">
                        
                        {/* Edit Settings */}
                        <button
                          onClick={() => handleOpenEdit(p)}
                          className="p-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 hover:bg-[#C9A24B] hover:text-[#050506] transition cursor-pointer"
                          title="تعديل المفاتيح والإعدادات"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>

                        {/* Test Connection Button */}
                        <button
                          onClick={() => handleTestConnection(p)}
                          disabled={isTesting[p.id]}
                          className="p-2 rounded-xl bg-[#050506] text-[#F5F6F8] border border-white/15 hover:bg-[#1E1E26] hover:text-white transition cursor-pointer disabled:opacity-50"
                          title="اختبار فوري للاتصال"
                        >
                          <RefreshCw className={`w-4 h-4 ${isTesting[p.id] ?'animate-spin' :''}`} />
                        </button>

                        {/* Delete (If Custom) */}
                        {p.isCustom && (
                          <button
                            onClick={() => handleDeleteCustom(p)}
                            className="p-2 rounded-xl bg-[#111115] text-[#D4D7DE] border border-white/15 hover:bg-[#1E1E26] hover:text-white transition cursor-pointer"
                            title="حذف البوابة المخصصة"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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

      {/* EDIT PROVIDER DRAWER / MODAL */}
      {editingProvider && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto font-['Cairo',sans-serif] dir-rtl">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative my-8 animate-scaleIn">
            
            {/* Modal Header */}
            <div className="bg-[#111115] px-6 py-5 border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
                  {getCategoryIcon(editingProvider.category)}
                </div>
                <div>
                  <h3 className="text-base font-black text-white">تعديل إعدادات ومفاتيح ({editingProvider.nameAr})</h3>
                  <p className="text-xs text-gray-400 font-mono">ID: {editingProvider.id}</p>
                </div>
              </div>

              <button
                onClick={() => setEditingProvider(null)}
                className="p-2 rounded-xl bg-[#050506] text-gray-400 hover:text-white border border-white/15"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSaveEditing} className="p-6 space-y-6">
              
              {/* Toggles and Environment Selection */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#111115] p-4 rounded-2xl border border-white/15">
                
                {/* Enabled Toggle */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400 block">حالة البوابة:</label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProvider({ ...editingProvider, enabled: !editingProvider.enabled })
                    }
                    className={`w-full py-2 px-3 rounded-xl text-xs font-black transition border flex items-center justify-center gap-2 ${
                      editingProvider.enabled
                        ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                        :'bg-[#111115] text-[#D4D7DE] border-white/15'
                    }`}
                  >
                    <Power className="w-4 h-4" />
                    <span>{editingProvider.enabled ?'مفعلة (ON)' :'معطلة (OFF)'}</span>
                  </button>
                </div>

                {/* Visible in Checkout Toggle */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400 block">الظهور بصفحة الدفع:</label>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingProvider({ ...editingProvider, visible: !editingProvider.visible })
                    }
                    className={`w-full py-2 px-3 rounded-xl text-xs font-black transition border flex items-center justify-center gap-2 ${
                      editingProvider.visible
                        ?'bg-[#C9A24B]/15 text-[#F5F6F8] border-[#C9A24B]/35'
                        :'bg-gray-800 text-gray-400 border-gray-700'
                    }`}
                  >
                    {editingProvider.visible ?<Eye className="w-4 h-4" /> :<EyeOff className="w-4 h-4" />}
                    <span>{editingProvider.visible ?'ظاهرة للمستخدم' :'مخفية'}</span>
                  </button>
                </div>

                {/* Mode Selector */}
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-gray-400 block">بيئة العمل Mode:</label>
                  <select
                    value={editingProvider.mode ||'test'}
                    onChange={(e) =>
                      setEditingProvider({ ...editingProvider, mode: e.target.value as ProviderMode })
                    }
                    className="w-full py-2 px-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono font-bold focus:border-[#C9A24B] outline-none"
                  >
                    <option value="test">� Test Mode</option>
                    <option value="sandbox">🏖️ Sandbox Mode</option>
                    <option value="production"> Production Live</option>
                  </select>
                </div>

              </div>

              {/* Dynamic Field Inputs based on Field Schemas */}
              <div className="space-y-4">
                <h4 className="text-xs font-black text-[#F5F6F8] uppercase tracking-wider flex items-center gap-1.5 border-b border-white/15 pb-2">
                  <Lock className="w-4 h-4" />
                  مفاتيح الاعتماد والحساب الرسمي (API Credentials)
                </h4>

                {editingProvider.fieldSchemas.map((f) => (
                  <div key={f.key} className="space-y-1.5">
                    <label className="text-xs font-bold text-gray-200 block">
                      {f.labelAr}<span className="text-gray-400 font-mono">({f.labelEn})</span>:
                      {f.required &&<span className="text-[#D4D7DE] mr-1">*</span>}
                    </label>

                    <div className="relative">
                      {f.type ==='textarea' ? (
                        <textarea
                          rows={3}
                          value={editFields[f.key] ||''}
                          onChange={(e) =>
                            setEditFields({ ...editFields, [f.key]: e.target.value })
                          }
                          placeholder={f.placeholder}
                          className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] outline-none"
                        />
                      ) : (
                        <input
                          type={
                            f.type ==='password'
                              ? showPasswordMap[f.key]
                                ?'text'
                                :'password'
                              :'text'
                          }
                          value={editFields[f.key] ||''}
                          onChange={(e) =>
                            setEditFields({ ...editFields, [f.key]: e.target.value })
                          }
                          placeholder={f.placeholder}
                          className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] outline-none pl-10"
                        />
                      )}

                      {f.type ==='password' && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowPasswordMap((prev) => ({
                              ...prev,
                              [f.key]: !prev[f.key],
                            }))
                          }
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                        >
                          {showPasswordMap[f.key] ?<EyeOff className="w-4 h-4" /> :<Eye className="w-4 h-4" />}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Webhook Info Section */}
              <div className="bg-[#050506] p-4 rounded-2xl border border-white/15 space-y-2">
                <span className="text-[11px] font-bold text-gray-400 block">رابط الويب هوك Webhook Endpoint الخاص بالبوابة:</span>
                <div className="flex items-center gap-2">
                  <code className="text-xs font-mono text-[#F5F6F8] flex-1 break-all bg-[#0A0A0D] p-2 rounded-xl border border-white/15">
                    {editingProvider.webhookUrl}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyWebhook(editingProvider)}
                    className="px-3 py-2 rounded-xl bg-[#111115] text-white text-xs font-bold border border-white/15 hover:bg-[#C9A24B] hover:text-[#050506] transition"
                  >
                    نسخ
                  </button>
                </div>
              </div>

              {/* Instructions */}
              {editingProvider.instructionsAr && (
                <div className="p-3.5 rounded-2xl bg-[#111115] border border-white/15 text-[#F5F6F8] text-xs flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>{editingProvider.instructionsAr}</span>
                </div>
              )}

              {/* Save & Test Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setEditingProvider(null)}
                  className="px-5 py-3 rounded-2xl bg-[#050506] text-gray-400 text-xs font-bold border border-white/15"
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className="px-8 py-3 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 transition shadow-xl cursor-pointer"
                >
                  حفظ إعدادات البوابة
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

      {/* ADD CUSTOM PROVIDER MODAL */}
      {isAddCustomOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/85 backdrop-blur-md flex items-center justify-center p-4 font-['Cairo',sans-serif] dir-rtl">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl relative p-6 space-y-6">
            
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <div className="flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#F5F6F8]" />
                <h3 className="text-base font-black text-white">إضافة بوابة دفع جديدة مستقبلياً</h3>
              </div>
              <button
                onClick={() => setIsAddCustomOpen(false)}
                className="p-1.5 rounded-xl bg-[#050506] text-gray-400 hover:text-white"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddCustomSubmit} className="space-y-4">
              
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-300 block">اسم البوابة بالعربية:*</label>
                <input
                  type="text"
                  required
                  value={customNameAr}
                  onChange={(e) => setCustomNameAr(e.target.value)}
                  placeholder="مثال: Tap Payments / Fawry"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-gray-300 block">اسم البوابة بالإنجليزية (English Name):*</label>
                <input
                  type="text"
                  required
                  value={customNameEn}
                  onChange={(e) => setCustomNameEn(e.target.value)}
                  placeholder="e.g. Tap Payments"
                  className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-300 block">نوع الفئة (Category):</label>
                  <select
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value as ProviderCategory)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] outline-none"
                  >
                    <option value="card">� بطاقات ائتمان Card</option>
                    <option value="digital_pay">� دفع رقمي Digital Pay</option>
                    <option value="crypto">� عملات مشفرة Crypto</option>
                    <option value="local_apm">🏦 طريقة محلية APM</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-gray-300 block">البيئة الابتدائية Mode:</label>
                  <select
                    value={customMode}
                    onChange={(e) => setCustomMode(e.target.value as ProviderMode)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#050506] border border-white/15 text-white text-xs font-mono focus:border-[#C9A24B] outline-none"
                  >
                    <option value="test">� Test Mode</option>
                    <option value="production"> Production Live</option>
                  </select>
                </div>
              </div>

              <div className="p-3 bg-[#050506] rounded-2xl border border-white/15 text-xs text-gray-400 space-y-1">
                <span>سيتم إنشاء حقول الـ API Key و Secret Key ورابط الويب هوك تلقائياً بعد الإضافة.</span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCustomOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-[#050506] text-gray-400 text-xs font-bold"
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B] transition cursor-pointer"
                >
                  إنشاء وإضافة البوابة
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};
