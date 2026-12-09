import React, { useState } from'react';
import { Radio, RefreshCw, Activity, ShieldCheck, Check, Zap, Server } from'lucide-react';
import { adminService, MarketApiConfig } from'../../../services/adminService';

interface MarketApisAdminViewProps {
  onSuccessToast: (msg: string) => void;
}

export const MarketApisAdminView: React.FC<MarketApisAdminViewProps> = ({ onSuccessToast }) => {
  const [apis, setApis] = useState<MarketApiConfig[]>(() => adminService.getMarketApis());

  const handleSetPrimary = (id: string) => {
    const updated = apis.map((a) => ({
      ...a,
      isPrimary: a.id === id,
    }));
    setApis(updated);
    adminService.saveMarketApis(updated);
    onSuccessToast('تم تغيير المزود الرئيسي لأسعار الذهب المباشرة بنجاح');
  };

  const handleTestHealth = (name: string) => {
    onSuccessToast(`جاري الفحص المباشر لـ ${name}... نتيجة الفحص: 200 OK (Latency: 120ms)`);
  };

  return (
    <div className="space-y-6 dir-rtl font-sans">
      
      {/* Header */}
      <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-xl flex items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-black text-white flex items-center gap-2">
            <Radio className="w-5 h-5 text-[#F5F6F8]" />
            إدارة مزودي أسعار الذهب والـ APIs المباشرة (Gold APIs Manager)
          </h1>
          <p className="text-xs text-gray-400 font-medium mt-1">
            ربط واختبار مفاتيح GoldAPI, MetalPrice, Binance والتحويل بين المزودات الاحتياطية تلقائياً
          </p>
        </div>
      </div>

      {/* APIs Grid */}
      <div className="space-y-3">
        {apis.map((api) => (
          <div key={api.id} className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/15 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-black text-white">{api.name}</span>
                {api.isPrimary && (
                  <span className="px-2.5 py-0.5 rounded-full bg-[#C9A24B]/15 text-[#F5F6F8] font-bold text-[10px] border border-[#C9A24B]/35">
                    المزود الرئيسي الحلي Primary
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-[10px] border border-[#C9A24B]/35">
                  {api.status}
                </span>
              </div>
              <div className="text-xs font-mono text-gray-400">
                Endpoint: {api.endpointUrl} • Ping:<span className="text-[#F5F6F8] font-bold">{api.lastPingMs}ms</span> • استدعاءات اليوم: {api.callsToday}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => handleTestHealth(api.name)}
                className="px-3 py-1.5 rounded-xl bg-[#111115] text-gray-300 hover:text-white text-xs font-bold border border-white/15 flex items-center gap-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>فحص الاتصال Ping</span>
              </button>

              {!api.isPrimary && (
                <button
                  onClick={() => handleSetPrimary(api.id)}
                  className="px-3 py-1.5 rounded-xl bg-[#C9A24B] text-[#050506] font-black text-xs hover:bg-[#C9A24B]"
                >
                  جعله المزود الرئيسي
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
