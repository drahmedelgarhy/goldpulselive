import React, { useState, useEffect } from'react';
import {
  Crosshair,
  Cpu,
  FileText,
  Newspaper,
  Layers,
  Search,
  Languages,
  Sliders,
  History,
  Zap,
  CheckCircle2,
  Info
} from'lucide-react';
import { aiService } from'../../../services/aiService';
import { AiConfig, PromptTemplate, AiUsageLog } from'../../../types/aiStudio';

import { AiDashboardTab } from'./tabs/AiDashboardTab';
import { PromptLibraryTab } from'./tabs/PromptLibraryTab';
import { ContentGeneratorTab } from'./tabs/ContentGeneratorTab';
import { ArticleGeneratorTab } from'./tabs/ArticleGeneratorTab';
import { PageGeneratorTab } from'./tabs/PageGeneratorTab';
import { SeoGeneratorTab } from'./tabs/SeoGeneratorTab';
import { TranslationCenterTab } from'./tabs/TranslationCenterTab';
import { AiSettingsTab } from'./tabs/AiSettingsTab';
import { AiUsageLogsTab } from'./tabs/AiUsageLogsTab';

export const AiStudioAdminView: React.FC = () => {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [config, setConfig] = useState<AiConfig>(aiService.getConfig());
  const [prompts, setPrompts] = useState<PromptTemplate[]>(aiService.getPrompts());
  const [logs, setLogs] = useState<AiUsageLog[]>(aiService.getLogs());
  const [selectedPromptForGenerator, setSelectedPromptForGenerator] = useState<PromptTemplate | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  // Fetch initial config and logs from backend
  const refreshData = async () => {
    try {
      const serverConfig = await aiService.fetchConfigFromServer();
      setConfig(serverConfig);
    } catch (e) {
      console.error(e);
    }

    try {
      const serverLogs = await aiService.fetchLogsFromServer();
      setLogs(serverLogs);
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    refreshData();
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4000);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    try {
      const res = await aiService.testConnection();
      showToast(`نجح فحص المزود (${res.provider})! سرعة الاستجابة: ${res.latencyMs}ms`);
      const updatedLogs = await aiService.fetchLogsFromServer();
      setLogs(updatedLogs);
    } catch (err: any) {
      showToast(
        `المزود الخارجي معطّل بموجب سياسة المحرك المحلي المجاني (HTTP 501): ${err?.message || 'Zero-Cost Local Engine'}`
      );
    } finally {
      setIsTesting(false);
    }
  };

  const handleRunPromptInGenerator = (prompt: PromptTemplate) => {
    setSelectedPromptForGenerator(prompt);
    setActiveTab('generator');
  };

  const navItems = [
    { id:'dashboard', labelAr:'لوحة تحكم الذكاء الاصطناعي', icon: Cpu },
    { id:'prompts', labelAr:'مكتبة الأوامر (Prompts)', icon: Crosshair },
    { id:'generator', labelAr:'المولد العام المباشر', icon: Zap },
    { id:'articles', labelAr:'منشئ المقالات والأخبار', icon: Newspaper },
    { id:'pages', labelAr:'منشئ أقسام الصفحة', icon: Layers },
    { id:'seo', labelAr:'مولد الميتا و SEO', icon: Search },
    { id:'translation', labelAr:'مركز الترجمة المالية', icon: Languages },
    { id:'settings', labelAr:'إعدادات المزود والمعالج', icon: Sliders },
    { id:'logs', labelAr:'سجلات الاستهلاك (Logs)', icon: History },
  ];

  return (
    <div className="space-y-6 dir-rtl text-right min-h-screen pb-12">
      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 px-5 py-3 rounded-2xl bg-[#0A0A0D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold text-xs shadow-2xl flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Zero-Cost Local Engine Policy Banner */}
      <div className="rounded-3xl bg-[#0A0A0D] border border-[#C9A24B]/35 p-4 sm:p-5 flex items-start gap-3.5 shadow-lg">
        <div className="w-9 h-9 rounded-2xl bg-[#C9A24B]/15 border border-[#C9A24B]/35 text-[#F5F6F8] flex items-center justify-center shrink-0">
          <Info className="w-4 h-4" />
        </div>
        <div className="space-y-1 text-xs leading-relaxed">
          <p className="font-black text-[#F5F6F8]">
            سياسة المحرك المحلي المجاني (Zero-Cost Local Engine Policy) — توليد النصوص بالذكاء الاصطناعي الخارجي معطّل (HTTP 501)
          </p>
          <p className="text-zinc-300">
            تم تعطيل طلبات توليد النصوص الخارجية المدفوعة (<code className="text-[#F5F6F8] font-mono">POST /api/ai/generate</code>) عمداً ضمن سياسة المنصة بدون اشتراكات ذكاء اصطناعي مدفوعة. جميع التحليلات التداولية والفنية تعمل محلياً ومجاناً بالكامل عبر المحرك المحلي بدون تكلفة.
          </p>
          <p className="text-zinc-400 text-[11px]" dir="ltr">
            External paid AI text generation (<code className="text-zinc-200 font-mono">POST /api/ai/generate</code>) is intentionally disabled (<code className="text-zinc-200 font-mono">HTTP 501</code>) under GoldPulse Live&apos;s Zero-Cost Local Engine policy. All quantitative &amp; technical market analytics run locally with zero external API cost.
          </p>
        </div>
      </div>

      {/* Navigation Sub-Header Bar */}
      <div className="bg-[#0A0A0D] border border-white/10 rounded-3xl p-3 overflow-x-auto no-scrollbar shadow-lg">
        <div className="flex items-center gap-2 min-w-max">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  isActive
                    ?'bg-gradient-to-r from-[#C9A24B] to-[#C9A24B] text-[#050506] shadow-md shadow-black/40'
                    :'text-zinc-400 hover:text-white hover:bg-[#111115]'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ?'text-[#050506]' :'text-zinc-400'}`} />
                <span>{item.labelAr}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tab Views */}
      {activeTab ==='dashboard' && (
        <AiDashboardTab
          config={config}
          logs={logs}
          onNavigateTab={setActiveTab}
          onSuccessToast={showToast}
          onTestConnection={handleTestConnection}
          isTesting={isTesting}
        />
      )}

      {activeTab ==='prompts' && (
        <PromptLibraryTab
          prompts={prompts}
          onPromptsChange={setPrompts}
          onRunPromptInGenerator={handleRunPromptInGenerator}
          onSuccessToast={showToast}
        />
      )}

      {activeTab ==='generator' && (
        <ContentGeneratorTab
          prompts={prompts}
          initialPrompt={selectedPromptForGenerator}
          config={config}
          onSuccessToast={showToast}
        />
      )}

      {activeTab ==='articles' && (
        <ArticleGeneratorTab onSuccessToast={showToast} />
      )}

      {activeTab ==='pages' && (
        <PageGeneratorTab onSuccessToast={showToast} />
      )}

      {activeTab ==='seo' && (
        <SeoGeneratorTab onSuccessToast={showToast} />
      )}

      {activeTab ==='translation' && (
        <TranslationCenterTab onSuccessToast={showToast} />
      )}

      {activeTab ==='settings' && (
        <AiSettingsTab
          config={config}
          onConfigChange={setConfig}
          onSuccessToast={showToast}
          onTestConnection={handleTestConnection}
          isTesting={isTesting}
        />
      )}

      {activeTab ==='logs' && (
        <AiUsageLogsTab
          logs={logs}
          onLogsChange={setLogs}
          onSuccessToast={showToast}
          onRefreshLogs={refreshData}
        />
      )}
    </div>
  );
};
