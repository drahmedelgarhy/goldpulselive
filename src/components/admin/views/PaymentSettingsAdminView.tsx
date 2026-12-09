import React, { useState } from'react';
import {
  Settings,
  CreditCard,
  Wallet,
  DollarSign,
  Save,
  CheckCircle2,
  Key,
  ShieldCheck,
  AlertCircle,
  Crosshair,
  RefreshCw
} from'lucide-react';
import { paymentService } from'../../../services/paymentService';
import { PaymentGatewaySettings } from'../../../types/payment';

interface PaymentSettingsAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const PaymentSettingsAdminView: React.FC<PaymentSettingsAdminViewProps> = ({
  onSuccessToast,
}) => {
  const [settings, setSettings] = useState<PaymentGatewaySettings>(() =>
    paymentService.getSettings()
  );
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    setIsSaving(true);
    await paymentService.saveSettings(settings);
    setSettings(paymentService.getSettings());
    setIsSaving(false);
    onSuccessToast('تم حفظ وتزامن إعدادات بوابات الدفع والمحفظة مع السيرفر بنجاح �');
  };

  return (
    <div className="space-y-8 font-['Cairo',sans-serif] dir-rtl">
      
      {/* Header */}
      <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 shadow-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Settings className="w-6 h-6 text-[#F5F6F8]" />
            إعدادات مفاتيح بوابات الدفع والمحفظة الرسمية
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            إدارة مفاتيح API لـ PayPal, Kashier, وعنوان محفظة USDT TRC20 وأسعار توكنز AI
          </p>
        </div>

        <button
          onClick={handleSave}
          disabled={isSaving}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] font-black text-xs shadow-xl hover:brightness-110 transition flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          <span>{isSaving ?'جاري الحفظ...' :'حفظ جميع الإعدادات'}</span>
        </button>
      </div>

      {/* Grid of Gateway Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* 1. USDT TRC20 Wallet Settings */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-5 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#17171D] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
                <Wallet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">إعدادات محفظة USDT TRC20</h3>
                <span className="text-[10px] text-gray-400">الدفع اليدوي المباشر مع رفع الإيصال</span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.usdt.enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    usdt: { ...settings.usdt, enabled: e.target.checked },
                  })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[#17171D] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#17171D]" />
            </label>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1.5">
              <label className="font-bold text-gray-300 block">عنوان المحفظة الرسمي (USDT TRC20 Wallet Address):*</label>
              <input
                type="text"
                value={settings.usdt.walletAddress}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    usdt: { ...settings.usdt, walletAddress: e.target.value },
                  })
                }
                className="w-full px-4 py-3 rounded-xl bg-[#050506] border border-white/15 text-[#F5F6F8] font-mono font-bold text-xs focus:border-[#C9A24B] outline-none"
                placeholder="TLVDbP2sYuE3KU1aixcQzDDsa5Fm4EygP7"
              />
            </div>

            <div className="space-y-1.5">
              <label className="font-bold text-gray-300 block">تعليمات التحويل للعملاء (بالعربية):</label>
              <textarea
                rows={2}
                value={settings.usdt.instructionsAr}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    usdt: { ...settings.usdt, instructionsAr: e.target.value },
                  })
                }
                className="w-full p-3 rounded-xl bg-[#050506] border border-white/15 text-white text-xs focus:border-[#C9A24B] outline-none"
              />
            </div>
          </div>
        </div>

        {/* 2. Kashier Gateway Settings */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-5 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#111115] border border-white/15 flex items-center justify-center text-[#F5F6F8]">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">إعدادات بوابة Kashier</h3>
                <span className="text-[10px] text-gray-400">فيزا، ماستركارد، ميزة، وفودافون كاش</span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.kashier.enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    kashier: { ...settings.kashier, enabled: e.target.checked },
                  })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[#17171D] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#17171D]" />
            </label>
          </div>

          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between bg-[#050506] p-3 rounded-xl border border-white/15">
              <span className="font-bold text-gray-300">وضع التشغيل (Mode):</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      kashier: { ...settings.kashier, mode:'test' },
                    })
                  }
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] ${
                    settings.kashier.mode ==='test'
                      ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                      :'text-gray-500'
                  }`}
                >
                  Test Mode
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      kashier: { ...settings.kashier, mode:'live' },
                    })
                  }
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] ${
                    settings.kashier.mode ==='live'
                      ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                      :'text-gray-500'
                  }`}
                >
                  Production Live
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="font-bold text-gray-300 block">Merchant ID:*</label>
                <input
                  type="text"
                  value={settings.kashier.merchantId}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      kashier: { ...settings.kashier, merchantId: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono text-xs focus:border-[#C9A24B] outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="font-bold text-gray-300 block">API Key:*</label>
                <input
                  type="text"
                  value={settings.kashier.apiKey}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      kashier: { ...settings.kashier, apiKey: e.target.value },
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono text-xs focus:border-[#C9A24B] outline-none"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-300 block">Secret Key:*</label>
              <input
                type="password"
                value={settings.kashier.secretKey}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    kashier: { ...settings.kashier, secretKey: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono text-xs focus:border-[#C9A24B] outline-none"
              />
            </div>
          </div>
        </div>

        {/* 3. PayPal Gateway Settings */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-5 shadow-xl">
          <div className="flex items-center justify-between pb-3 border-b border-white/15">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#17171D] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
                <DollarSign className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white">إعدادات بوابة PayPal</h3>
                <span className="text-[10px] text-gray-400">الدفع الإلكتروني الدولي السريع</span>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={settings.paypal.enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    paypal: { ...settings.paypal, enabled: e.target.checked },
                  })
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-[#17171D] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#C9A24B]" />
            </label>
          </div>

          <div className="space-y-4 text-xs">
            <div className="flex items-center justify-between bg-[#050506] p-3 rounded-xl border border-white/15">
              <span className="font-bold text-gray-300">الوضع (Environment):</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      paypal: { ...settings.paypal, mode:'sandbox' },
                    })
                  }
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] ${
                    settings.paypal.mode ==='sandbox'
                      ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                      :'text-gray-500'
                  }`}
                >
                  Sandbox
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      paypal: { ...settings.paypal, mode:'live' },
                    })
                  }
                  className={`px-3 py-1 rounded-lg font-bold text-[11px] ${
                    settings.paypal.mode ==='live'
                      ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                      :'text-gray-500'
                  }`}
                >
                  Live Production
                </button>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-300 block">PayPal Client ID:*</label>
              <input
                type="text"
                value={settings.paypal.clientId}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    paypal: { ...settings.paypal, clientId: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono text-xs focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="font-bold text-gray-300 block">PayPal Secret Key:*</label>
              <input
                type="password"
                value={settings.paypal.secretKey}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    paypal: { ...settings.paypal, secretKey: e.target.value },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono text-xs focus:border-[#C9A24B] outline-none"
              />
            </div>
          </div>
        </div>

        {/* 4. AI Tokens Cost & Pricing Settings */}
        <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/15 space-y-5 shadow-xl">
          <div className="flex items-center gap-2.5 pb-3 border-b border-white/15">
            <div className="w-9 h-9 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#F5F6F8]">
              <Crosshair className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white">إعدادات توكنز الذكاء الاصطناعي (AI Tokens)</h3>
              <span className="text-[10px] text-gray-400">تحديد استهلاك العملية وأسعار الباقات</span>
            </div>
          </div>

          <div className="space-y-4 text-xs">
            <div className="space-y-1">
              <label className="font-bold text-gray-300 block">تكلفة تحليل الشارت الواحد (Tokens per Analysis):</label>
              <input
                type="number"
                value={settings.tokensPricing?.costPerAnalysisTokens ?? 10}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    tokensPricing: {
                      ...(settings.tokensPricing || { packages: [] }),
                      costPerAnalysisTokens: parseInt(e.target.value) || 10,
                    },
                  })
                }
                className="w-full px-3 py-2 rounded-xl bg-[#050506] border border-white/15 text-white font-mono font-bold text-xs focus:border-[#C9A24B] outline-none"
              />
            </div>

            <div className="space-y-2">
              <label className="font-bold text-gray-300 block">باقات الشراء المسعرة:</label>
              
              <div className="grid grid-cols-2 gap-2">
                {(settings.tokensPricing?.packages || []).map((pkg, idx) => (
                  <div key={pkg.id} className="p-3 bg-[#050506] rounded-xl border border-white/15 space-y-1">
                    <span className="font-black text-white block">{pkg.tokens} Tokens</span>
                    <span className="text-[#F5F6F8] font-mono font-bold">${pkg.priceUsd} USD</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};
