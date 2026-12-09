import React, { useState, useEffect } from'react';
import {
  authProvidersService,
  AuthProviderConfig,
} from'../../../services/authProvidersService';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Plus,
  Trash2,
  ExternalLink,
  Eye,
  EyeOff,
  Key,
  Lock,
  Globe,
  Sliders,
  Crosshair,
  Info,
  Server} from'lucide-react';

export const AuthProvidersAdminView: React.FC = () => {
  const [providers, setProviders] = useState<AuthProviderConfig[]>(authProvidersService.getProviders());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [showSecretMap, setShowSecretMap] = useState<Record<string, boolean>>({});

  // Modal for adding a new OAuth Provider
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newProvName, setNewProvName] = useState('');
  const [newProvNameAr, setNewProvNameAr] = useState('');
  const [newProvFields, setNewProvFields] = useState('clientId, clientSecret');

  useEffect(() => {
    const unsubscribe = authProvidersService.subscribe(() => {
      setProviders(authProvidersService.getProviders());
    });
    return () => unsubscribe();
  }, []);

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3000);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleSecretVisibility = (key: string) => {
    setShowSecretMap((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleToggleEnabled = (id: string, currentVal: boolean) => {
    authProvidersService.updateProvider(id, { enabled: !currentVal });
    triggerToast(`تم ${!currentVal ?'تفعيل' :'تعطيل'} المزود بنجاح`);
  };

  const handleToggleShowInLogin = (id: string, currentVal: boolean) => {
    authProvidersService.updateProvider(id, { showInLogin: !currentVal });
    triggerToast(`تم ${!currentVal ?'إظهار' :'إخفاء'} المزود في صفحة التسجيل`);
  };

  const handleFieldChange = (providerId: string, fieldKey: string, val: string) => {
    authProvidersService.updateProviderField(providerId, fieldKey, val);
  };

  const handleTestConnection = (id: string) => {
    const res = authProvidersService.testConnection(id);
    triggerToast(res.message);
  };

  const handleCreateCustomProvider = () => {
    if (!newProvName.trim()) return;
    const fieldList = newProvFields.split(',').map((f) => f.trim()).filter(Boolean);
    authProvidersService.addCustomProvider({
      name: newProvName,
      nameAr: newProvNameAr || newProvName,
      fields: fieldList.length > 0 ? fieldList : ['clientId','clientSecret'],
    });
    setNewProvName('');
    setNewProvNameAr('');
    setNewProvFields('clientId, clientSecret');
    setIsAddModalOpen(false);
    triggerToast('تمت إضافة مزود تسجيل الدخول الجديد بنجاح');
  };

  const handleDeleteCustomProvider = (id: string) => {
    if (window.confirm('هل أنت تأكد من إزالة هذا المزود المخصص؟')) {
      authProvidersService.deleteCustomProvider(id);
      triggerToast('تم حذف المزود المخصص');
    }
  };

  const renderStatusBadge = (provider: AuthProviderConfig) => {
    if (!provider.enabled) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#111115] text-[#D4D7DE] border border-white/15">
          <XCircle className="w-3.5 h-3.5" />
          <span>� Not Connected (معطل)</span>
        </span>
      );
    }

    const isComplete = authProvidersService.isConfigComplete(provider);
    if (!isComplete) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>� Missing Configuration</span>
        </span>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35">
        <CheckCircle2 className="w-3.5 h-3.5" />
        <span>� Connected</span>
      </span>
    );
  };

  const activeCount = providers.filter((p) => p.enabled && authProvidersService.isConfigComplete(p) && p.showInLogin).length;

  return (
    <div className="space-y-6 dir-rtl text-gray-900 dark:text-gray-100 font-['Cairo',sans-serif]">
      
      {/* Toast Notification */}
      {toastMsg && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#17171D] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-in fade-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5" />
          <span className="font-bold text-sm">{toastMsg}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#0A0A0D] via-gray-900 to-slate-950 p-6 sm:p-8 rounded-3xl border border-gray-800 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#111115] rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-[#17171D] rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-[#F5F6F8] text-xs font-black">
              <Lock className="w-4 h-4 text-[#F5F6F8]" />
              <span>Authentication Providers Control Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              إدارة مزودي تسجيل الدخول (Authentication Providers)
            </h1>
            <p className="text-gray-400 text-xs sm:text-sm leading-relaxed">
              جميع وسائل تسجيل الدخول الاجتماعية المتاحة في التطبيق (Google, Apple, Facebook, Microsoft...) قابلة للإدارة الفورية من هنا بدون الحاجة للتكوين البرمجي.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
            <div className="px-4 py-2.5 rounded-2xl bg-white/5 border border-white/10 flex items-center gap-3">
              <div className="w-3 h-3 rounded-full bg-[#17171D] animate-pulse" />
              <div className="text-right">
                <p className="text-[10px] text-gray-400">المزودات النشطة في التسجيل</p>
                <p className="text-sm font-black text-white">{activeCount} من إجمالي {providers.length}</p>
              </div>
            </div>

            <button
              onClick={() => setIsAddModalOpen(true)}
              className="px-4 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#050506] font-bold text-xs flex items-center justify-center gap-2 shadow-lg transition cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة مزود تسجيل جديد (Custom OAuth)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Primary Recommended Providers Notice */}
      <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-[#F5F6F8] text-xs flex items-center gap-3">
        <Info className="w-5 h-5 text-[#F5F6F8] shrink-0" />
        <p className="leading-relaxed">
          <strong>ملاحظة هامة:</strong> أي مزود يتم تفعيله واكتمال بياناته وسيتم تفعيل خيار<strong className="text-white">«إظهار في صفحة التسجيل»</strong> سيظهر تلقائياً للمستخدمين في نافذة تسجيل الدخول. أي مزود يتم تعطيله يختفي فوراً من الواجهة.
        </p>
      </div>

      {/* Providers Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {providers.map((provider) => {
          const callbackUrl = authProvidersService.getCallbackUrl(provider.id);

          return (
            <div
              key={provider.id}
              className={`bg-white dark:bg-[#0A0A0D] p-6 rounded-3xl border transition-all duration-300 shadow-md space-y-5 ${
                provider.enabled
                  ?'border-gray-200 dark:border-white/15'
                  :'border-gray-200 dark:border-[#17171D] opacity-75 dark:opacity-60'
              }`}
            >
              {/* Card Header */}
              <div className="flex items-center justify-between pb-4 border-b border-gray-100 dark:border-white/15">
                <div className="flex items-center gap-3.5">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center font-bold text-lg shadow-sm ${
                      provider.id ==='google'
                        ?'bg-[#111115] text-[#D4D7DE]'
                        : provider.id ==='apple'
                        ?'bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-white'
                        : provider.id ==='facebook'
                        ?'bg-[#111115] text-[#F5F6F8]'
                        : provider.id ==='microsoft'
                        ?'bg-[#111115] text-[#F5F6F8]'
                        : provider.id ==='x'
                        ?'bg-gray-800 text-white'
                        : provider.id ==='github'
                        ?'bg-gray-900 text-white'
                        :'bg-[#111115] text-[#F5F6F8]'
                    }`}
                  >
                    {provider.id ==='google' ? (
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path fill="#EA4335" d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.3l3.7 2.9C6.5 7.2 9 5 12 5z"/>
                        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"/>
                        <path fill="#FBBC05" d="M5.6 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.9 7.3C.7 9.7 0 12 0 14.8s.7 5.1 1.9 7.5l3.7-2.9c-.2-.7-.4-1.5-.4-2.3z"/>
                        <path fill="#34A853" d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.2-6.4-5.2L1.9 16C3.7 19.7 7.5 23 12 23z"/>
                      </svg>
                    ) : (
                      provider.name.charAt(0)
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-black text-sm text-gray-900 dark:text-white">
                        {provider.nameAr}
                      </h3>
                      {provider.isCustom && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[#17171D] text-[#F5F6F8]">
                          مخصص (Custom)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                      Provider ID: {provider.id}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  {/* Enable Switch */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-gray-500 dark:text-gray-400">
                      {provider.enabled ?'مفعل' :'معطل'}
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={provider.enabled}
                        onChange={() => handleToggleEnabled(provider.id, provider.enabled)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-[#17171D]"></div>
                    </label>
                  </div>

                  {provider.isCustom && (
                    <button
                      onClick={() => handleDeleteCustomProvider(provider.id)}
                      className="p-1.5 text-[#D4D7DE] hover:bg-[#17171D] rounded-lg transition cursor-pointer"
                      title="حذف المزود"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* Controls & Configuration Fields */}
              <div className="space-y-4">
                
                {/* Show in Login Toggle */}
                <div className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 dark:bg-[#050506] border border-gray-200 dark:border-[#17171D]">
                  <span className="text-xs font-bold text-gray-700 dark:text-gray-300">
                    إظهار الزر في نافذة تسجيل الدخول (Show / Hide Button)
                  </span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={provider.showInLogin}
                      onChange={() => handleToggleShowInLogin(provider.id, provider.showInLogin)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-[#C9A24B]"></div>
                  </label>
                </div>

                {/* Fields List */}
                <div className="space-y-3">
                  {Object.entries(provider.fields).map(([fieldKey, fieldValue]) => {
                    const isSecret = fieldKey.toLowerCase().includes('secret') || fieldKey.toLowerCase().includes('private');
                    const fieldId =`${provider.id}_${fieldKey}`;
                    const showSecret = showSecretMap[fieldId] || false;

                    return (
                      <div key={fieldKey} className="space-y-1">
                        <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                          {fieldKey}
                        </label>
                        <div className="relative">
                          {fieldKey ==='privateKey' ? (
                            <textarea
                              rows={3}
                              placeholder="-----BEGIN PRIVATE KEY----- ..."
                              value={fieldValue}
                              onChange={(e) => handleFieldChange(provider.id, fieldKey, e.target.value)}
                              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
                            />
                          ) : (
                            <input
                              type={isSecret && !showSecret ?'password' :'text'}
                              placeholder={`أدخل ${fieldKey}...`}
                              value={fieldValue}
                              onChange={(e) => handleFieldChange(provider.id, fieldKey, e.target.value)}
                              className="w-full px-4 py-2.5 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-50 dark:bg-[#050506] text-xs font-mono focus:outline-none focus:border-[#C9A24B] pl-10"
                            />
                          )}

                          {isSecret && fieldKey !=='privateKey' && (
                            <button
                              type="button"
                              onClick={() => toggleSecretVisibility(fieldId)}
                              className="absolute left-3 top-2.5 text-gray-400 hover:text-white cursor-pointer"
                            >
                              {showSecret ?<EyeOff className="w-4 h-4" /> :<Eye className="w-4 h-4" />}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Auto Generated Callback URL */}
                <div className="space-y-1 pt-1">
                  <label className="block text-xs font-bold text-gray-700 dark:text-gray-300">
                    Redirect / Callback URL (توليد تلقائي)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={callbackUrl}
                      className="flex-1 px-4 py-2 rounded-xl border border-gray-200 dark:border-white/15 bg-gray-100 dark:bg-gray-900 text-xs font-mono text-gray-400"
                    />
                    <button
                      type="button"
                      onClick={() => handleCopy(callbackUrl, provider.id)}
                      className="px-3.5 py-2 rounded-xl bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 text-xs font-bold cursor-pointer flex items-center gap-1.5 transition-colors"
                    >
                      {copiedId === provider.id ? (
                        <Check className="w-4 h-4 text-[#F5F6F8]" />
                      ) : (
                        <Copy className="w-4 h-4" />
                      )}
                      <span>نسخ</span>
                    </button>
                  </div>
                </div>

                {/* Card Footer Status & Test Button */}
                <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-white/15">
                  {renderStatusBadge(provider)}

                  <button
                    onClick={() => handleTestConnection(provider.id)}
                    className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 dark:bg-gray-800 dark:hover:bg-gray-700 text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-[#F5F6F8]" />
                    <span>Test Connection</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal for adding custom provider */}
      {isAddModalOpen && (
        <div className="fixed inset-0 bg-[#0A0A0D]/80 backdrop-blur-md z-50 flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] rounded-3xl max-w-md w-full p-6 border border-white/15 shadow-2xl space-y-5 text-right">
            <h3 className="text-lg font-black text-white">إضافة مزود تسجيل دخول مخصص (Custom OAuth)</h3>
            <p className="text-xs text-gray-400 leading-relaxed">
              يمكنك إضافة أي منصة مستقبلاً (مثل LinkedIn, TikTok, Amazon...) مع تحديد الحقول المطلوبة للتوصيل.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">اسم المزود بالإنجليزية (Name)</label>
                <input
                  type="text"
                  placeholder="e.g. LinkedIn"
                  value={newProvName}
                  onChange={(e) => setNewProvName(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-white/15 bg-[#050506] text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">اسم المزود بالعربية (Arabic Name)</label>
                <input
                  type="text"
                  placeholder="مثال: تسجيل الدخول عبر LinkedIn"
                  value={newProvNameAr}
                  onChange={(e) => setNewProvNameAr(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-white/15 bg-[#050506] text-xs text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-300 mb-1">الحقول المطلوبة (مفصولة بفاصلة)</label>
                <input
                  type="text"
                  placeholder="clientId, clientSecret, tenantId"
                  value={newProvFields}
                  onChange={(e) => setNewProvFields(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-white/15 bg-[#050506] text-xs font-mono text-white focus:outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/15">
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2.5 rounded-xl bg-gray-800 text-gray-300 font-bold text-xs hover:bg-gray-700 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                onClick={handleCreateCustomProvider}
                className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:brightness-110 cursor-pointer"
              >
                إضافة المزود
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
