import React, { useState, useEffect } from'react';
import {
  Mail,
  Server,
  FileText,
  History,
  Settings2,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Plus,
  Edit3,
  Copy,
  Trash2,
  RefreshCw,
  Send,
  Eye,
  Sliders,
  Smartphone,
  Monitor,
  Code,
  ShieldAlert,
  Search,
  Download,
  Key,
  ExternalLink,
  Power,
  Crosshair,
  ChevronRight,
  Inbox,
  UserCheck
} from'lucide-react';
import {
  emailCenterClient,
  EmailProviderConfig,
  EmailTemplate,
  EmailLogItem,
  EmailCenterSettings,
} from'../../../services/emailCenterService';

export const EmailCenterAdminView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'providers' |'templates' |'editor' |'logs' |'settings'>('providers');

  // Data States
  const [providers, setProviders] = useState<EmailProviderConfig[]>([]);
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [settings, setSettings] = useState<EmailCenterSettings | null>(null);
  const [activeProviderId, setActiveProviderId] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [toast, setToast] = useState<{ type:'success' |'error'; message: string } | null>(null);

  // Modals / Selection States
  const [editingProvider, setEditingProvider] = useState<Partial<EmailProviderConfig> | null>(null);
  const [testingProvider, setTestingProvider] = useState<EmailProviderConfig | null>(null);
  const [testEmailInput, setTestEmailInput] = useState<string>('support@goldpulselive.com');
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testLoading, setTestLoading] = useState<boolean>(false);

  // Template Editor State
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplate | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' |'mobile'>('desktop');
  const [previewTab, setPreviewTab] = useState<'visual' |'code'>('visual');

  // Logs Filter State
  const [logsSearch, setLogsSearch] = useState<string>('');
  const [logsStatusFilter, setLogsStatusFilter] = useState<string>('ALL');
  const [inspectingLog, setInspectingLog] = useState<EmailLogItem | null>(null);

  // Load Data on Mount
  useEffect(() => {
    fetchInitialData();
  }, []);

  const showToast = (type:'success' |'error', message: string) => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const [provRes, tplRes, logRes, setRes] = await Promise.all([
        emailCenterClient.getProviders(),
        emailCenterClient.getTemplates(),
        emailCenterClient.getLogs(),
        emailCenterClient.getSettings(),
      ]);

      if (provRes.providers) {
        setProviders(provRes.providers);
        setActiveProviderId(provRes.activeProviderId || provRes.providers.find((p) => p.isDefault)?.id ||'');
      }
      if (tplRes.templates) {
        setTemplates(tplRes.templates);
        if (tplRes.templates.length > 0 && !selectedTemplate) {
          setSelectedTemplate(tplRes.templates[0]);
        }
      }
      if (logRes.logs) setLogs(logRes.logs);
      if (setRes.settings) setSettings(setRes.settings);
    } catch (e: any) {
      showToast('error','حدث خطأ عند تحميل بيانات مركز البريد');
    } finally {
      setLoading(false);
    }
  };

  // Provider Actions
  const handleSaveProvider = async () => {
    if (!editingProvider?.name || !editingProvider?.type) {
      showToast('error','يرجى كتابة اسم المزود ونوعه');
      return;
    }
    setSaving(true);
    const res = await emailCenterClient.saveProvider(editingProvider);
    setSaving(false);
    if (res.success) {
      showToast('success', res.message ||'تم حفظ مزود البريد بنجاح');
      setEditingProvider(null);
      fetchInitialData();
    } else {
      showToast('error', res.error ||'فشل حفظ المزود');
    }
  };

  const handleSetActiveProvider = async (id: string) => {
    setSaving(true);
    const res = await emailCenterClient.setActiveProvider(id);
    setSaving(false);
    if (res.success) {
      setActiveProviderId(id);
      showToast('success','تم تعيين المزود المختار كمزود أساسي نَشِط بنجاح');
      fetchInitialData();
    } else {
      showToast('error', res.error ||'فشل تعيين المزود');
    }
  };

  const handleDeleteProvider = async (id: string) => {
    if (!window.confirm('هل أنت تأكد من رغبتك في حذف هذا المزود؟')) return;
    const res = await emailCenterClient.deleteProvider(id);
    if (res.success) {
      showToast('success','تم حذف المزود بنجاح');
      fetchInitialData();
    } else {
      showToast('error','تعذر حذف المزود');
    }
  };

  const handleRunTestEmail = async () => {
    if (!testEmailInput || !testEmailInput.includes('@')) {
      showToast('error','يرجى إدخال بريد إلكتروني صحيح للاختبار');
      return;
    }
    setTestLoading(true);
    setTestResult(null);
    const res = await emailCenterClient.testProvider({
      providerId: testingProvider?.id,
      testEmail: testEmailInput,
      recipientName:'مختبر الإرسال',
    });
    setTestLoading(false);
    setTestResult(res);
    fetchInitialData();
  };

  // Template Actions
  const handleSaveTemplate = async () => {
    if (!selectedTemplate) return;
    setSaving(true);
    const res = await emailCenterClient.saveTemplate(selectedTemplate);
    setSaving(false);
    if (res.success && res.template) {
      showToast('success','تم حفظ وتحديث قالب البريد الإلكتروني بنجاح');
      setSelectedTemplate(res.template);
      fetchInitialData();
    } else {
      showToast('error', res.error ||'فشل حفظ القالب');
    }
  };

  const handleToggleTemplate = async (id: string, currentStatus: boolean) => {
    const res = await emailCenterClient.toggleTemplate(id, !currentStatus);
    if (res.success) {
      showToast('success',`تم ${!currentStatus ?'تفعيل' :'تعطيل'} القالب بنجاح`);
      fetchInitialData();
    }
  };

  const handleCloneTemplate = async (id: string) => {
    const res = await emailCenterClient.cloneTemplate(id);
    if (res.success && res.template) {
      showToast('success','تم استنساخ القالب بنجاح');
      fetchInitialData();
      setSelectedTemplate(res.template);
      setActiveTab('editor');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا القالب؟')) return;
    const res = await emailCenterClient.deleteTemplate(id);
    if (res.success) {
      showToast('success','تم حذف القالب المخصص');
      fetchInitialData();
    }
  };

  // Settings Action
  const handleSaveSettings = async () => {
    if (!settings) return;
    setSaving(true);
    const res = await emailCenterClient.saveSettings(settings);
    setSaving(false);
    if (res.success) {
      showToast('success','تم حفظ إعدادات البريد العامة ونموذج اتصل بنا بنجاح');
      fetchInitialData();
    } else {
      showToast('error','فشل حفظ الإعدادات');
    }
  };

  // Dynamic Variable Injection Chip Click
  const insertVariableChip = (variableKey: string) => {
    if (!selectedTemplate) return;
    const placeholder =`{{${variableKey}}}`;
    setSelectedTemplate({
      ...selectedTemplate,
      bodyContent: selectedTemplate.bodyContent +'' + placeholder,
    });
  };

  // Calculate live preview HTML for Template Editor
  const getRenderedPreviewHtml = () => {
    if (!selectedTemplate) return'';
    const sampleVars: Record<string, string> = {
      user_name:'عبدالله السعيد',
      username:'abdullah_trade',
      email:'abdullah@example.com',
      otp:'930184',
      verification_link:'https://goldpulselive.com/#verify',
      reset_link:'https://goldpulselive.com/#reset',
      membership:'Royal Membership VIP',
      tokens:'250',
      payment_amount:'$149.00 USD',
      order_number:'ORD-98402',
      date: new Date().toLocaleString('ar-EG'),
      website: settings?.websiteUrl ||'https://goldpulselive.com',
      support_email: settings?.supportEmail ||'support@goldpulselive.com',
      custom_message:'هذا نص معاينة تجريبي يوضح شكل ومحتوى الرسالة كما ستظهر للمستخدم في صندوق الوارد.',
    };

    let subject = selectedTemplate.subject;
    let body = selectedTemplate.bodyContent;

    Object.keys(sampleVars).forEach((k) => {
      const reg = new RegExp(`\\{\\{\\s*${k}\\s*\\}\\}`,'gi');
      subject = subject.replace(reg, sampleVars[k]);
      body = body.replace(reg, sampleVars[k]);
    });

    const headerTitle = selectedTemplate.headerTitle || settings?.globalHeaderTitle ||'GoldPulse Live Live';
    const headerSubtitle = selectedTemplate.headerSubtitle || settings?.globalHeaderSubtitle ||'منصة تحليلات وإشارات الذهب العالمية';
    const logoUrl = selectedTemplate.logoUrl || settings?.globalLogoUrl ||'https://goldpulselive.com/goldpulse_logo_gold.png';
    const footerText = selectedTemplate.footerText || settings?.globalFooterText ||'هذه الرسالة مرسلة من منصة نبض الذهب مباشر Live';

    return`
<!DOCTYPE html>
<html dir="rtl" lang="ar">
<head>
  <meta charset="UTF-8">
  <style>
    body {
      margin: 0; padding: 0; background-color: #050506;
      font-family: ${selectedTemplate.fontFamily ||"-apple-system, BlinkMacSystemFont,'Segoe UI', Roboto, sans-serif"};
      color: ${selectedTemplate.textColor ||'#E2E8F0'}; direction: rtl; text-align: right;
    }
    .wrapper { padding: 20px 10px; background-color: #050506; }
    .container {
      max-width: 600px; margin: 0 auto;
      background-color: ${selectedTemplate.brandColor ||'#0A0A0D'};
      border: 1px solid ${selectedTemplate.goldColor ||'#C9A24B'};
      border-radius: 16px; overflow: hidden;
      box-shadow: 0 10px 30px rgba(0,0,0,0.5);
    }
    .header {
      background: linear-gradient(135deg, #050506 0%, #111115 100%);
      padding: 20px; text-align: center;
      border-bottom: 2px solid ${selectedTemplate.goldColor ||'#C9A24B'};
    }
    .brand-logo-img { max-height: 44px; margin-bottom: 6px; }
    .brand-title { color: #FFFFFF; font-size: 18px; font-weight: 800; margin: 0; }
    .brand-subtitle { color: ${selectedTemplate.goldColor ||'#C9A24B'}; font-size: 11px; margin-top: 4px; }
    .content { padding: 24px 20px; }
    .footer {
      background-color: #050506; padding: 16px; text-align: center;
      border-top: 1px solid #17171D; font-size: 11px; color: #64748B;
    }
    .footer a { color: ${selectedTemplate.goldColor ||'#C9A24B'}; text-decoration: none; }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header">
        ${logoUrl ?`<img src="${logoUrl}" alt="GoldPulse Live Logo" class="brand-logo-img" />` :''}
        <div class="brand-title">${headerTitle}</div>
        <div class="brand-subtitle">${headerSubtitle}</div>
      </div>
      <div class="content">${body}</div>
      <div class="footer">
        <p>${footerText}</p>
        <p><a href="${settings?.websiteUrl}" target="_blank">الموقع الرسمي</a> |<a href="mailto:${settings?.supportEmail}">الدعم الفني</a></p>
        ${selectedTemplate.signature ?`<p style="color: #C9A24B;">${selectedTemplate.signature}</p>` :''}
        <p>&copy; ${new Date().getFullYear()} GoldPulse Live Live. جميع الحقوق محفوظة.</p>
      </div>
    </div>
  </div>
</body>
</html>`;
  };

  const activeProvider = providers.find((p) => p.id === activeProviderId) || providers[0];

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-5 left-5 z-50 flex items-center gap-3 px-5 py-3 rounded-xl border shadow-2xl backdrop-blur-md transition-all animate-bounce ${
            toast.type ==='success'
              ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
              :'bg-[#111115] border-white/15 text-[#D4D7DE]'
          }`}
        >
          {toast.type ==='success' ?<CheckCircle2 className="w-5 h-5 text-[#F5F6F8]" /> :<XCircle className="w-5 h-5 text-[#D4D7DE]" />}
          <span className="text-sm font-bold">{toast.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#111115] via-[#0A0A0D] to-[#0A0A0D] border border-[#C9A24B]/35 rounded-2xl p-6 relative overflow-hidden shadow-2xl">
        <div className="absolute top-0 left-0 w-64 h-64 bg-[#17171D] rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 bg-[#17171D] border border-[#C9A24B]/35 rounded-xl text-[#F5F6F8]">
                <Mail className="w-6 h-6" />
              </div>
              <h1 className="text-2xl font-black text-white tracking-wide">مركز البريد الإلكتروني (Email Center)</h1>
              <span className="bg-[#17171D] text-[#F5F6F8] text-xs font-bold px-3 py-1 rounded-full border border-[#C9A24B]/35">
                Production Ready
              </span>
            </div>
            <p className="text-[#B0B5BF] text-sm max-w-2xl">
              إدارة شامِلة ومركزيّة لجميع الرسائل والنشرات والخوادم (SMTP/Resend) ونماذج اتصل بنا ورمز التحقق OTP الخاص بقاعدة بيانات GoldPulse Live.
            </p>
          </div>

          {/* Quick Metrics */}
          <div className="flex items-center gap-3 bg-[#0A0A0D]/80 border border-white/15 p-3 rounded-xl">
            <div className="text-left pl-3 border-l border-white/15">
              <span className="text-xs text-[#B0B5BF] block">المزود النَشِط:</span>
              <span className="text-sm font-extrabold text-[#F5F6F8] flex items-center gap-1.5">
                <Server className="w-3.5 h-3.5 text-[#F5F6F8]" />
                {activeProvider ? activeProvider.name :'لا يوجد'}
              </span>
            </div>
            <div className="text-left">
              <span className="text-xs text-[#B0B5BF] block">إجمالي الرسائل:</span>
              <span className="text-sm font-extrabold text-white">{logs.length} رسالة</span>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 mt-6 pt-4 border-t border-white/15/80 overflow-x-auto pb-1">
          <button
            onClick={() => setActiveTab('providers')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              activeTab ==='providers'
                ?'bg-[#C9A24B] text-[#050506] shadow-lg shadow-black/40'
                :'bg-[#0A0A0D]/60 text-[#D4D7DE] hover:bg-[#0A0A0D] hover:text-white'
            }`}
          >
            <Server className="w-4 h-4" />
            مزودو الخدمة و SMTP ({providers.length})
          </button>

          <button
            onClick={() => setActiveTab('templates')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              activeTab ==='templates'
                ?'bg-[#C9A24B] text-[#050506] shadow-lg shadow-black/40'
                :'bg-[#0A0A0D]/60 text-[#D4D7DE] hover:bg-[#0A0A0D] hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            قوالب البريد ({templates.length})
          </button>

          <button
            onClick={() => setActiveTab('editor')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              activeTab ==='editor'
                ?'bg-[#C9A24B] text-[#050506] shadow-lg shadow-black/40'
                :'bg-[#0A0A0D]/60 text-[#D4D7DE] hover:bg-[#0A0A0D] hover:text-white'
            }`}
          >
            <Edit3 className="w-4 h-4" />
            المحرر الحي والمعاينة المباشرة
          </button>

          <button
            onClick={() => setActiveTab('logs')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              activeTab ==='logs'
                ?'bg-[#C9A24B] text-[#050506] shadow-lg shadow-black/40'
                :'bg-[#0A0A0D]/60 text-[#D4D7DE] hover:bg-[#0A0A0D] hover:text-white'
            }`}
          >
            <History className="w-4 h-4" />
            سجل الإرسال الكامل ({logs.length})
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap ${
              activeTab ==='settings'
                ?'bg-[#C9A24B] text-[#050506] shadow-lg shadow-black/40'
                :'bg-[#0A0A0D]/60 text-[#D4D7DE] hover:bg-[#0A0A0D] hover:text-white'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            إعدادات OTP ونموذج اتصل بنا
          </button>
        </div>
      </div>

      {/* ==========================================
          TAB 1: PROVIDERS & SMTP CONFIGURATION
      =========================================== */}
      {activeTab ==='providers' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white">خوادم ومزودو البريد الإلكتروني (SMTP / API)</h2>
              <p className="text-xs text-[#B0B5BF]">يمكنك التبديل بضغطة زر واحدة بين Google Workspace وZoho وResend وسيرفرات SMTP الخاصة.</p>
            </div>
            <button
              onClick={() =>
                setEditingProvider({
                  id:`prov_${Date.now()}`,
                  name:'مزود SMTP جديد',
                  type:'smtp',
                  host:'smtp.domain.com',
                  port: 587,
                  encryption:'TLS',
                  fromName:'GoldPulse Live Live',
                  fromEmail:'info@goldpulselive.com',
                  isDefault: false,
                  status:'active',
                })
              }
              className="flex items-center gap-2 bg-[#C9A24B] text-[#050506] font-bold px-4 py-2.5 rounded-xl text-xs shadow-lg hover:brightness-110 transition-all"
            >
              <Plus className="w-4 h-4" />
              إضافة مزود SMTP جديد
            </button>
          </div>

          {/* Providers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map((prov) => {
              const isCurrentActive = prov.id === activeProviderId || prov.isDefault;
              return (
                <div
                  key={prov.id}
                  className={`bg-[#0A0A0D]/90 border rounded-2xl p-5 relative transition-all ${
                    isCurrentActive ?'border-[#C9A24B]/35 shadow-xl shadow-black/40 ring-1 ring-[#C9A24B]/35' :'border-white/15 hover:border-white/15'
                  }`}
                >
                  {isCurrentActive && (
                    <div className="absolute top-4 left-4 bg-[#C9A24B] text-[#050506] font-black text-[10px] px-3 py-1 rounded-full flex items-center gap-1 shadow-md">
                      <CheckCircle2 className="w-3 h-3" />
                      المزود الافتراضي الأساسي
                    </div>
                  )}

                  <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 bg-[#0A0A0D] border border-white/15 rounded-xl text-[#F5F6F8]">
                      <Server className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-white">{prov.name}</h3>
                      <span className="text-xs text-[#B0B5BF] font-mono">
                        {prov.type ==='resend'
                          ?'Resend API Transport'
                          :`${prov.host}:${prov.port} (${prov.encryption})`}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 bg-[#0A0A0D]/70 p-3 rounded-xl border border-white/15/80 text-xs mb-4">
                    <div className="flex justify-between">
                      <span className="text-[#8A8F99]">اسم المرسل:</span>
                      <span className="text-[#F5F6F8] font-bold">{prov.fromName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#8A8F99]">بريد المرسل:</span>
                      <span className="text-[#F5F6F8] font-mono font-bold">{prov.fromEmail}</span>
                    </div>
                    {prov.username && (
                      <div className="flex justify-between">
                        <span className="text-[#8A8F99]">اسم المستخدم:</span>
                        <span className="text-[#D4D7DE] font-mono">{prov.username}</span>
                      </div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 pt-2 border-t border-white/15">
                    {!isCurrentActive && (
                      <button
                        onClick={() => handleSetActiveProvider(prov.id)}
                        className="flex-1 bg-[#17171D] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold py-2 rounded-xl transition-all"
                      >
                        تعيين كمزود نشط
                      </button>
                    )}

                    <button
                      onClick={() => setTestingProvider(prov)}
                      className="flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0A0A0D] hover:bg-[#17171D] text-[#F5F6F8] text-xs font-bold rounded-xl transition-all"
                    >
                      <Send className="w-3.5 h-3.5 text-[#F5F6F8]" />
                      اختبار
                    </button>

                    <button
                      onClick={() => setEditingProvider(prov)}
                      className="p-2 bg-[#0A0A0D] hover:bg-[#17171D] text-[#D4D7DE] rounded-xl transition-all"
                      title="تعديل الإعدادات"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>

                    {providers.length > 1 && (
                      <button
                        onClick={() => handleDeleteProvider(prov.id)}
                        className="p-2 bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] rounded-xl transition-all"
                        title="حذف"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 2: EMAIL TEMPLATES MANAGER
      =========================================== */}
      {activeTab ==='templates' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white">قوالب البريد الإلكتروني والنظام (Email Templates)</h2>
              <p className="text-xs text-[#B0B5BF]">يمكنك التعديل الكامل، تعطيل/تفعيل الإرسال، أو استنساخ أي قالب بسهولة.</p>
            </div>
            <button
              onClick={() => {
                const newTpl: EmailTemplate = {
                  id:`tpl_custom_${Date.now()}`,
                  key:`custom_${Date.now()}`,
                  nameAr:'قالب مخصص جديد',
                  nameEn:'Custom Template',
                  category:'custom',
                  subject:'موضوع الرسالة المخصصة',
                  bodyContent:'<p>اكتب محتوى الرسالة هنا...</p>',
                  enabled: true,
                  isCustom: true,
                  updatedAt: new Date().toISOString(),
                };
                setSelectedTemplate(newTpl);
                setActiveTab('editor');
              }}
              className="flex items-center gap-2 bg-[#C9A24B] text-[#050506] font-bold px-4 py-2.5 rounded-xl text-xs shadow-lg hover:brightness-110 transition-all"
            >
              <Plus className="w-4 h-4" />
              إنشاء قالب مخصص جديد
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className={`bg-[#0A0A0D] border rounded-2xl p-5 flex flex-col justify-between transition-all ${
                  tpl.enabled ?'border-white/15 hover:border-[#C9A24B]/45' :'border-white/15/50 opacity-60 bg-[#0A0A0D]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="bg-[#0A0A0D] text-[#F5F6F8] text-[10px] font-extrabold px-2.5 py-1 rounded-lg border border-white/15">
                      {tpl.category.toUpperCase()}
                    </span>
                    <button
                      onClick={() => handleToggleTemplate(tpl.id, tpl.enabled)}
                      className={`flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border transition-all ${
                        tpl.enabled ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35' :'bg-[#0A0A0D] text-[#B0B5BF] border-white/15'
                      }`}
                    >
                      <Power className="w-3 h-3" />
                      {tpl.enabled ?'مفعل للإرسال' :'معطل'}
                    </button>
                  </div>

                  <h3 className="text-base font-bold text-white mb-1">{tpl.nameAr}</h3>
                  <p className="text-xs text-[#F5F6F8] font-semibold mb-3 truncate">{tpl.subject}</p>
                </div>

                <div className="pt-3 border-t border-white/15 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setSelectedTemplate(tpl);
                        setActiveTab('editor');
                      }}
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#17171D] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold rounded-xl transition-all"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      المحرر والعميل
                    </button>

                    <button
                      onClick={() => handleCloneTemplate(tpl.id)}
                      className="p-1.5 bg-[#0A0A0D] hover:bg-[#17171D] text-[#D4D7DE] rounded-xl"
                      title="استنساخ القالب"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {tpl.isCustom && (
                    <button
                      onClick={() => handleDeleteTemplate(tpl.id)}
                      className="p-1.5 bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] rounded-xl"
                      title="حذف"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 3: LIVE SPLIT-SCREEN VISUAL EDITOR
      =========================================== */}
      {activeTab ==='editor' && selectedTemplate && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#0A0A0D] border border-white/15 p-4 rounded-2xl">
            <div className="flex items-center gap-3">
              <span className="text-xs text-[#B0B5BF]">القالب المختار للتعديل:</span>
              <select
                value={selectedTemplate.id}
                onChange={(e) => {
                  const found = templates.find((t) => t.id === e.target.value);
                  if (found) setSelectedTemplate(found);
                }}
                className="bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold text-xs rounded-xl px-3 py-2 outline-none"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nameAr} ({t.key})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleSaveTemplate}
                disabled={saving}
                className="flex items-center gap-2 bg-[#C9A24B] text-[#050506] font-black px-6 py-2.5 rounded-xl text-xs shadow-lg hover:brightness-110 transition-all"
              >
                {saving ?<RefreshCw className="w-4 h-4 animate-spin" /> :<Crosshair className="w-4 h-4" />}
                حفظ القالب نهائياً
              </button>
            </div>
          </div>

          {/* Editor & Live Preview Split Screen */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: Form Controls (7 cols) */}
            <div className="lg:col-span-6 space-y-4 bg-[#0A0A0D]/90 border border-white/15 rounded-2xl p-5">
              <h3 className="text-base font-extrabold text-white flex items-center gap-2 border-b border-white/15 pb-3">
                <Sliders className="w-4 h-4 text-[#F5F6F8]" />
                خصائص القالب والمحتوى
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">اسم القالب (بالعربية):</label>
                  <input
                    type="text"
                    value={selectedTemplate.nameAr}
                    onChange={(e) => setSelectedTemplate({ ...selectedTemplate, nameAr: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none focus:border-[#C9A24B]"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">عنوان الرسالة (Subject Line):</label>
                  <input
                    type="text"
                    value={selectedTemplate.subject}
                    onChange={(e) => setSelectedTemplate({ ...selectedTemplate, subject: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold rounded-xl p-2.5 text-xs outline-none focus:border-[#C9A24B]"
                  />
                </div>

                {/* Variable Insertion Chips */}
                <div>
                  <label className="text-[11px] text-[#B0B5BF] block mb-1.5">المتغيرات الديناميكية (اضغط للإدراج في النص):</label>
                  <div className="flex flex-wrap gap-1.5">
                    {['user_name','otp','verification_link','reset_link','membership','tokens','payment_amount','order_number','date','support_email','website'].map((v) => (
                      <button
                        key={v}
                        onClick={() => insertVariableChip(v)}
                        className="bg-[#17171D] hover:bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-mono text-[10px] font-bold px-2 py-1 rounded-lg transition-all"
                      >
                        +{`{{${v}}}`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">محتوى الرسالة (HTML / Text):</label>
                  <textarea
                    rows={12}
                    value={selectedTemplate.bodyContent}
                    onChange={(e) => setSelectedTemplate({ ...selectedTemplate, bodyContent: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-mono text-xs rounded-xl p-3 outline-none focus:border-[#C9A24B] leading-relaxed"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="text-xs text-[#B0B5BF] block mb-1">لون الهيدر والخلفية:</label>
                    <input
                      type="color"
                      value={selectedTemplate.brandColor ||'#0A0A0D'}
                      onChange={(e) => setSelectedTemplate({ ...selectedTemplate, brandColor: e.target.value })}
                      className="w-full h-10 bg-[#0A0A0D] border border-white/15 rounded-xl cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#B0B5BF] block mb-1">اللون الذهبي والحدود:</label>
                    <input
                      type="color"
                      value={selectedTemplate.goldColor ||'#C9A24B'}
                      onChange={(e) => setSelectedTemplate({ ...selectedTemplate, goldColor: e.target.value })}
                      className="w-full h-10 bg-[#0A0A0D] border border-white/15 rounded-xl cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">توقيع ختامي مخصص:</label>
                  <input
                    type="text"
                    placeholder="مع تحيات فريق عمل GoldPulse Live Live VIP"
                    value={selectedTemplate.signature ||''}
                    onChange={(e) => setSelectedTemplate({ ...selectedTemplate, signature: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#D4D7DE] rounded-xl p-2.5 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Right Column: Live Interactive Preview (5 cols) */}
            <div className="lg:col-span-6 bg-[#0A0A0D] border border-white/15 rounded-2xl p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-4">
                  <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                    <Eye className="w-4 h-4 text-[#F5F6F8]" />
                    المعاينة الحية التفاعلية
                  </h3>

                  <div className="flex items-center gap-2 bg-[#0A0A0D] border border-white/15 p-1 rounded-xl">
                    <button
                      onClick={() => setPreviewDevice('desktop')}
                      className={`p-1.5 rounded-lg text-xs transition-all ${
                        previewDevice ==='desktop' ?'bg-[#C9A24B] text-[#050506] font-bold' :'text-[#B0B5BF]'
                      }`}
                      title="شاشة كمبيوتر"
                    >
                      <Monitor className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setPreviewDevice('mobile')}
                      className={`p-1.5 rounded-lg text-xs transition-all ${
                        previewDevice ==='mobile' ?'bg-[#C9A24B] text-[#050506] font-bold' :'text-[#B0B5BF]'
                      }`}
                      title="شاشة جوال"
                    >
                      <Smartphone className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Render Frame */}
                <div
                  className={`mx-auto transition-all duration-300 border border-white/15 rounded-2xl overflow-hidden bg-[#0A0A0D] shadow-2xl ${
                    previewDevice ==='mobile' ?'max-w-sm border-2 border-white/15' :'w-full'
                  }`}
                  style={{ minHeight:'520px' }}
                >
                  <iframe
                    title="Email Preview"
                    srcDoc={getRenderedPreviewHtml()}
                    className="w-full h-full min-h-[520px] border-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 4: EMAIL LOGS
      =========================================== */}
      {activeTab ==='logs' && (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-white">سجل جميع الرسائل الصادرة (Email Dispatch Logs)</h2>
              <p className="text-xs text-[#B0B5BF]">تتبع دقيق لجميع رسائل OTP والدفع والترحيب وتأكيد البريد مع إمكانية إعادة الإرسال.</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={async () => {
                  if (!window.confirm('هل أنت تأكد من تفريغ كافة سجلات البريد؟')) return;
                  await emailCenterClient.clearLogs();
                  fetchInitialData();
                  showToast('success','تم مسح السجلات بنجاح');
                }}
                className="flex items-center gap-1.5 px-3 py-2 bg-[#111115] hover:bg-[#17171D] border border-white/15 text-[#D4D7DE] text-xs font-bold rounded-xl"
              >
                <Trash2 className="w-3.5 h-3.5" />
                مسح السجل
              </button>
            </div>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col md:flex-row gap-3 bg-[#0A0A0D] border border-white/15 p-4 rounded-2xl">
            <div className="flex-1 relative">
              <Search className="w-4 h-4 text-[#8A8F99] absolute top-3 right-3" />
              <input
                type="text"
                placeholder="ابحث بالبريد الإلكتروني، الاسم، أو العنوان..."
                value={logsSearch}
                onChange={(e) => setLogsSearch(e.target.value)}
                className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl pr-9 pl-4 py-2 text-xs outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div className="flex items-center gap-2">
              {['ALL','SUCCESS','FAILED','DISABLED'].map((st) => (
                <button
                  key={st}
                  onClick={() => setLogsStatusFilter(st)}
                  className={`px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    logsStatusFilter === st
                      ?'bg-[#C9A24B] text-[#050506]'
                      :'bg-[#0A0A0D] border border-white/15 text-[#B0B5BF] hover:text-white'
                  }`}
                >
                  {st ==='ALL' ?'الكل' : st ==='SUCCESS' ?'ناجح ✅' : st ==='FAILED' ?'فاشل ❌' :'معطل �'}
                </button>
              ))}
            </div>
          </div>

          {/* Logs Table */}
          <div className="bg-[#0A0A0D] border border-white/15 rounded-2xl overflow-hidden shadow-2xl">
            <div className="overflow-x-auto">
              <table className="w-full text-right text-xs">
                <thead className="bg-[#0A0A0D] text-[#B0B5BF] font-bold border-b border-white/15">
                  <tr>
                    <th className="p-3.5">الوقت والتاريخ</th>
                    <th className="p-3.5">المستلم</th>
                    <th className="p-3.5">عنوان الرسالة / القالب</th>
                    <th className="p-3.5">المزود المستخدَم</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-[#F5F6F8]">
                  {logs
                    .filter((l) => {
                      if (logsStatusFilter !=='ALL' && l.status !== logsStatusFilter) return false;
                      if (logsSearch.trim()) {
                        const q = logsSearch.toLowerCase();
                        return (
                          l.recipientEmail.toLowerCase().includes(q) ||
                          l.subject.toLowerCase().includes(q) ||
                          l.templateKey.toLowerCase().includes(q)
                        );
                      }
                      return true;
                    })
                    .map((log) => (
                      <tr key={log.id} className="hover:bg-[#0A0A0D]/40 transition-all">
                        <td className="p-3.5 font-mono text-[#B0B5BF]">
                          {new Date(log.timestamp).toLocaleString('ar-EG')}
                        </td>
                        <td className="p-3.5">
                          <div className="font-bold text-white">{log.recipientEmail}</div>
                          {log.recipientName &&<span className="text-[10px] text-[#B0B5BF]">{log.recipientName}</span>}
                        </td>
                        <td className="p-3.5">
                          <div className="font-bold text-[#F5F6F8]">{log.subject}</div>
                          <span className="text-[10px] text-[#8A8F99] font-mono">key: {log.templateKey}</span>
                        </td>
                        <td className="p-3.5 font-mono text-[#D4D7DE]">{log.providerName}</td>
                        <td className="p-3.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-black border ${
                              log.status ==='SUCCESS'
                                ?'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                                : log.status ==='FAILED'
                                ?'bg-[#111115] text-[#D4D7DE] border-white/15'
                                :'bg-[#17171D] text-[#F5F6F8] border-[#C9A24B]/35'
                            }`}
                          >
                            {log.status}
                          </span>
                        </td>
                        <td className="p-3.5 text-center">
                          <div className="flex items-center justify-center gap-1.5">
                            {log.renderedHtml && (
                              <button
                                onClick={() => setInspectingLog(log)}
                                className="p-1.5 bg-[#0A0A0D] hover:bg-[#17171D] text-[#F5F6F8] rounded-lg"
                                title="معاينة محتوى البريد"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                            )}

                            <button
                              onClick={async () => {
                                const res = await emailCenterClient.resendLog(log);
                                if (res.success) {
                                  showToast('success','تم إعادة إرسال البريد بنجاح');
                                  fetchInitialData();
                                } else {
                                  showToast('error', res.message);
                                }
                              }}
                              className="p-1.5 bg-[#17171D] hover:bg-[#17171D] text-[#F5F6F8] rounded-lg"
                              title="إعادة الإرسال"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==========================================
          TAB 5: OTP & CONTACT US SETTINGS
      =========================================== */}
      {activeTab ==='settings' && settings && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold text-white">إعدادات OTP وتوجيه نموذج اتصل بنا</h2>
              <p className="text-xs text-[#B0B5BF]">تحديد بريد استلام الرسائل ومدد صلاحية رموز الأمان والمظهر العام للرسائل.</p>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={saving}
              className="flex items-center gap-2 bg-[#C9A24B] text-[#050506] font-black px-6 py-2.5 rounded-xl text-xs shadow-lg hover:brightness-110 transition-all"
            >
              {saving ?<RefreshCw className="w-4 h-4 animate-spin" /> :<Crosshair className="w-4 h-4" />}
              حفظ الإعدادات
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Contact Form Config */}
            <div className="bg-[#0A0A0D] border border-white/15 p-5 rounded-2xl space-y-4">
              <h3 className="text-base font-bold text-[#F5F6F8] flex items-center gap-2 border-b border-white/15 pb-2">
                <Inbox className="w-5 h-5" />
                توجيه نموذج (اتصل بنا)
              </h3>

              <div>
                <label className="text-xs text-[#B0B5BF] block mb-1">بريد استلام استفسارات اتصل بنا:</label>
                <input
                  type="email"
                  value={settings.contactFormRecipientEmail}
                  onChange={(e) => setSettings({ ...settings, contactFormRecipientEmail: e.target.value })}
                  className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-3 text-xs outline-none focus:border-[#C9A24B]"
                />
                <span className="text-[10px] text-[#8A8F99] mt-1 block">أي رسالة يرسلها الزائر عبر نموذج اتصل بنا بالموقع ستصل فوراً لهذا البريد.</span>
              </div>

              <div>
                <label className="text-xs text-[#B0B5BF] block mb-1">بريد تنبيهات نظام الإدارة:</label>
                <input
                  type="email"
                  value={settings.adminAlertsEmail}
                  onChange={(e) => setSettings({ ...settings, adminAlertsEmail: e.target.value })}
                  className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-3 text-xs outline-none focus:border-[#C9A24B]"
                />
              </div>
            </div>

            {/* OTP Security Config */}
            <div className="bg-[#0A0A0D] border border-white/15 p-5 rounded-2xl space-y-4">
              <h3 className="text-base font-bold text-[#F5F6F8] flex items-center gap-2 border-b border-white/15 pb-2">
                <ShieldAlert className="w-5 h-5" />
                قواعد أمان نظام التحقق (OTP Rules)
              </h3>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">مدة صلاحية الرمز (بالدقائق):</label>
                  <input
                    type="number"
                    value={settings.otpValidityMinutes}
                    onChange={(e) => setSettings({ ...settings, otpValidityMinutes: parseInt(e.target.value, 10) || 10 })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold rounded-xl p-3 text-xs outline-none"
                  />
                </div>

                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">أقصى محاولات خاطئة مسموحة:</label>
                  <input
                    type="number"
                    value={settings.otpMaxAttempts}
                    onChange={(e) => setSettings({ ...settings, otpMaxAttempts: parseInt(e.target.value, 10) || 5 })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold rounded-xl p-3 text-xs outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-[#B0B5BF] block mb-1">رابط الشعار الرسمي للمنصة (Logo URL):</label>
                <input
                  type="text"
                  value={settings.globalLogoUrl}
                  onChange={(e) => setSettings({ ...settings, globalLogoUrl: e.target.value })}
                  className="w-full bg-[#0A0A0D] border border-white/15 text-[#D4D7DE] rounded-xl p-3 text-xs outline-none"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EDIT PROVIDER MODAL */}
      {editingProvider && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl relative text-right" dir="rtl">
            <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Server className="w-5 h-5 text-[#F5F6F8]" />
              تعديل إعدادات مزود البريد
            </h3>

            <div className="space-y-3">
              <div>
                <label className="text-xs text-[#B0B5BF] block mb-1">اسم المزود:</label>
                <input
                  type="text"
                  value={editingProvider.name ||''}
                  onChange={(e) => setEditingProvider({ ...editingProvider, name: e.target.value })}
                  className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">نوع المزود:</label>
                  <select
                    value={editingProvider.type ||'smtp'}
                    onChange={(e) => setEditingProvider({ ...editingProvider, type: e.target.value as any })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold rounded-xl p-2.5 text-xs outline-none"
                  >
                    <option value="resend">Resend API</option>
                    <option value="google_workspace">Google Workspace (Gmail)</option>
                    <option value="zoho">Zoho Mail SMTP</option>
                    <option value="smtp">خادم SMTP خاص</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">التشفير (Encryption):</label>
                  <select
                    value={editingProvider.encryption ||'TLS'}
                    onChange={(e) => setEditingProvider({ ...editingProvider, encryption: e.target.value as any })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none"
                  >
                    <option value="TLS">STARTTLS / TLS (587)</option>
                    <option value="SSL">SSL / TLS (465)</option>
                    <option value="NONE">بدون تشفير (25)</option>
                  </select>
                </div>
              </div>

              {editingProvider.type !=='resend' && (
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="text-xs text-[#B0B5BF] block mb-1">Host الخادم:</label>
                    <input
                      type="text"
                      placeholder="smtp.gmail.com"
                      value={editingProvider.host ||''}
                      onChange={(e) => setEditingProvider({ ...editingProvider, host: e.target.value })}
                      className="w-full bg-[#0A0A0D] border border-white/15 text-white font-mono rounded-xl p-2.5 text-xs outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#B0B5BF] block mb-1">Port:</label>
                    <input
                      type="number"
                      placeholder="587"
                      value={editingProvider.port || 587}
                      onChange={(e) => setEditingProvider({ ...editingProvider, port: parseInt(e.target.value, 10) || 587 })}
                      className="w-full bg-[#0A0A0D] border border-white/15 text-white font-mono rounded-xl p-2.5 text-xs outline-none"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">اسم المستخدم / البريد:</label>
                  <input
                    type="text"
                    value={editingProvider.username ||''}
                    onChange={(e) => setEditingProvider({ ...editingProvider, username: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">كلمة المرور / App Password:</label>
                  <input
                    type="password"
                    value={editingProvider.password ||''}
                    onChange={(e) => setEditingProvider({ ...editingProvider, password: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">اسم المرسل الرسمى:</label>
                  <input
                    type="text"
                    value={editingProvider.fromName ||''}
                    onChange={(e) => setEditingProvider({ ...editingProvider, fromName: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-2.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#B0B5BF] block mb-1">عنوان بريد المرسل:</label>
                  <input
                    type="email"
                    value={editingProvider.fromEmail ||''}
                    onChange={(e) => setEditingProvider({ ...editingProvider, fromEmail: e.target.value })}
                    className="w-full bg-[#0A0A0D] border border-white/15 text-[#F5F6F8] font-bold rounded-xl p-2.5 text-xs outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-white/15">
              <button
                onClick={() => setEditingProvider(null)}
                className="px-4 py-2 bg-[#0A0A0D] text-[#D4D7DE] text-xs font-bold rounded-xl"
              >
                إلغاء
              </button>
              <button
                onClick={handleSaveProvider}
                disabled={saving}
                className="px-5 py-2 bg-[#C9A24B] text-[#050506] text-xs font-black rounded-xl shadow-lg hover:brightness-110"
              >
                حفظ البيانات
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TEST PROVIDER MODAL */}
      {testingProvider && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl relative text-right" dir="rtl">
            <h3 className="text-base font-extrabold text-white flex items-center gap-2">
              <Send className="w-5 h-5 text-[#F5F6F8]" />
              اختبار الإرسال عبر ({testingProvider.name})
            </h3>

            <div>
              <label className="text-xs text-[#B0B5BF] block mb-1">البريد الإلكتروني المستهدف للاختبار:</label>
              <input
                type="email"
                value={testEmailInput}
                onChange={(e) => setTestEmailInput(e.target.value)}
                className="w-full bg-[#0A0A0D] border border-white/15 text-white rounded-xl p-3 text-xs outline-none focus:border-[#C9A24B]"
              />
            </div>

            {testResult && (
              <div
                className={`p-3 rounded-xl border text-xs font-bold ${
                  testResult.success
                    ?'bg-[#17171D] border-[#C9A24B]/35 text-[#F5F6F8]'
                    :'bg-[#111115] border-white/15 text-[#D4D7DE]'
                }`}
              >
                {testResult.message}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/15">
              <button
                onClick={() => {
                  setTestingProvider(null);
                  setTestResult(null);
                }}
                className="px-4 py-2 bg-[#0A0A0D] text-[#D4D7DE] text-xs font-bold rounded-xl"
              >
                إغلاق
              </button>
              <button
                onClick={handleRunTestEmail}
                disabled={testLoading}
                className="px-5 py-2 bg-[#C9A24B] text-[#050506] text-xs font-black rounded-xl shadow-lg hover:brightness-110 flex items-center gap-1.5"
              >
                {testLoading ?<RefreshCw className="w-3.5 h-3.5 animate-spin" /> :<Send className="w-3.5 h-3.5" />}
                إرسال الرسالة الاختبارية
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INSPECT EMAIL LOG MODAL */}
      {inspectingLog && (
        <div className="fixed inset-0 z-50 bg-[#0A0A0D]/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-[#0A0A0D] border border-white/15 rounded-2xl max-w-2xl w-full p-6 space-y-4 shadow-2xl relative text-right max-h-[85vh] flex flex-col justify-between" dir="rtl">
            <div>
              <div className="flex items-center justify-between border-b border-white/15 pb-3 mb-3">
                <h3 className="text-base font-extrabold text-white">تفاصيل البريد المرسل</h3>
                <span className="text-xs font-mono text-[#B0B5BF]">{inspectingLog.recipientEmail}</span>
              </div>

              <div className="border border-white/15 rounded-xl overflow-hidden min-h-[380px] bg-[#0A0A0D]">
                <iframe
                  title="Rendered Log Email"
                  srcDoc={inspectingLog.renderedHtml ||'<p>لا توجد نسخة هتميل محفوظة</p>'}
                  className="w-full h-[380px] border-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-white/15">
              <button
                onClick={() => setInspectingLog(null)}
                className="px-5 py-2 bg-[#0A0A0D] text-white font-bold text-xs rounded-xl"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
