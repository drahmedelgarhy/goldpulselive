import React, { useState } from'react';
import {
  Sliders,
  Crosshair,
  ShieldCheck,
  Key,
  Save,
  Zap,
  CheckCircle2,
  Lock,
  Cpu,
  RefreshCw,
  Info
} from'lucide-react';
import { AiConfig } from'../../../../types/aiStudio';
import { aiService } from'../../../../services/aiService';

interface AiSettingsTabProps {
  config: AiConfig;
  onConfigChange: (newConfig: AiConfig) => void;
  onSuccessToast: (msg: string) => void;
  onTestConnection: () => void;
  isTesting: boolean;
}

export const AiSettingsTab: React.FC<AiSettingsTabProps> = ({
  config,
  onConfigChange,
  onSuccessToast,
  onTestConnection,
  isTesting,
}) => {
  const [formData, setFormData] = useState<AiConfig>({ ...config });
  const [customApiKeyInput, setCustomApiKeyInput] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSaveConfig = async () => {
    setIsSaving(true);
    try {
      const payloadToSave: Partial<AiConfig> = { ...formData };
      if (customApiKeyInput.trim()) {
        payloadToSave.apiKey = customApiKeyInput.trim();
      }

      const updated = await aiService.saveConfig(payloadToSave);
      onConfigChange(updated);
      setCustomApiKeyInput('');
      onSuccessToast('تم حفظ إعدادات معالج الذكاء الاصطناعي بنجاح �');
    } catch (err: any) {
      alert('خطأ أثناء حفظ الإعدادات:' + err.message);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-[#F5F6F8]" />
            <span>إعدادات المزود والمعالج (AI Settings & Provider Config)</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            التحكم الدقيق بمفاتيح API، خيارات الأمان، ونماذج Google Gemini المربوطة
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onTestConnection}
            disabled={isTesting}
            className="px-4 py-2.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-bold text-xs flex items-center gap-2 border border-white/15 transition cursor-pointer disabled:opacity-50"
          >
            <Zap className={`w-4 h-4 ${isTesting ?'animate-spin' :''}`} />
            <span>فحص الاتصال بالمزود</span>
          </button>

          <button
            onClick={handleSaveConfig}
            disabled={isSaving}
            className="px-5 py-2.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-xs flex items-center gap-2 transition shadow-md cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{isSaving ?'جاري الحفظ...' :'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      {/* Security & Key Banner */}
      <div className="p-5 rounded-3xl bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs flex items-start gap-3">
        <Lock className="w-5 h-5 shrink-0 mt-0.5 text-[#F5F6F8]" />
        <div className="space-y-1">
          <p className="font-bold text-white">حماية أمنية مشددة لمفاتيح API Server-Side Only</p>
          <p className="text-gray-300 leading-relaxed">
            مفتاح Google Gemini API مُشفر ومحفوظ آمنًا في البيئة الخلفية للخادم (Server Environment). لا يتم استعراضه أو تمريره إطلاقاً إلى المتصفح أو واجهة المستخدم Frontend لحماية حسابك واستخدامك.
          </p>
        </div>
      </div>

      {/* Form Settings Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Provider & API Key Box */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-white/15 pb-3 flex items-center gap-2">
            <Key className="w-4 h-4 text-[#F5F6F8]" />
            <span>المزود ومفتاح API (API Key Management)</span>
          </h3>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">المزود النشط (Active AI Provider)</label>
            <select
              value={formData.activeProvider}
              onChange={(e) => setFormData({ ...formData, activeProvider: e.target.value })}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="google_gemini">Google Gemini API (نشط وقيد الخدمة)</option>
              <option value="openai" disabled>OpenAI GPT-4o (قادم بسلسلة المزودين)</option>
              <option value="claude" disabled>Anthropic Claude 3.5 (قادم بسلسلة المزودين)</option>
              <option value="deepseek" disabled>DeepSeek R1 (قادم بسلسلة المزودين)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">حالة مفتاح API الخادم الحالي</label>
            <div className="p-3 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between text-xs">
              <span className="font-mono text-gray-300">{config.apiKeyMasked ||'••••••••••••ENV'}</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#17171D] text-[#F5F6F8] font-bold text-[10px]">
                {config.hasEnvKey ?'مربوط آمن بـ Environment Key' :'غير متصل'}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <label className="text-xs font-bold text-gray-300">تحديث مفتاح API مخصص (اختياري)</label>
            <input
              type="password"
              value={customApiKeyInput}
              onChange={(e) => setCustomApiKeyInput(e.target.value)}
              placeholder="أدخل مفتاح AIzaSy... لتعديل المفتاح المحفوظ"
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
            />
            <span className="text-[10px] text-gray-500 block">
              اتركه فارغاً للاستمرار في استخدام مفتاح البيئة القياسي المفعل على الخادم.
            </span>
          </div>
        </div>

        {/* Model Selection Box */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
          <h3 className="text-sm font-bold text-white border-b border-white/15 pb-3 flex items-center gap-2">
            <Cpu className="w-4 h-4 text-[#F5F6F8]" />
            <span>اختيار النموذج الافتراضي (Model Selection)</span>
          </h3>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">نموذج التوليد المعتمد</label>
            <select
              value={formData.model}
              onChange={(e) => setFormData({ ...formData, model: e.target.value })}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs font-mono focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="gemini-2.5-flash">gemini-2.5-flash (الموصى به - فائق السرعة مع دعم الرؤية الحاسوبية)</option>
              <option value="gemini-2.0-flash">gemini-2.0-flash (مستقر وسريع للتحليل والرؤية)</option>
              <option value="gemini-2.5-pro">gemini-2.5-pro (استدلال متقدم وعميق للتحليلات المعقدة)</option>
              <option value="gemini-1.5-flash">gemini-1.5-flash (كلاسيكي خفيف وسريع)</option>
            </select>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-2 text-xs text-gray-400 leading-relaxed">
            <div className="flex items-center gap-1.5 text-white font-bold">
              <Info className="w-4 h-4 text-[#F5F6F8]" />
              <span>مواصفات Gemini 2.5 Flash:</span>
            </div>
            <p>
              أحدث نموذج رسمي عالي السرعة والكفاءة يدعم الرؤية الحاسوبية بدقة لتحليل الشارتات وتوليد مخرجات JSON المهيكلة للمنصة.
            </p>
          </div>
        </div>

        {/* Hyperparameters Controls */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5 md:col-span-2">
          <h3 className="text-sm font-bold text-white border-b border-white/15 pb-3 flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#F5F6F8]" />
            <span>معاملات التوليد والأداء (Generation Hyperparameters)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {/* Temperature */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-gray-300">الحرارة (Temperature)</span>
                <span className="text-[#F5F6F8] font-mono">{formData.temperature}</span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.05"
                value={formData.temperature}
                onChange={(e) => setFormData({ ...formData, temperature: parseFloat(e.target.value) })}
                className="w-full accent-[#C9A24B]"
              />
              <span className="text-[10px] text-gray-500 block">
                0: دقيق وقار، 1: متوازن، 2: إبداعي جداً.
              </span>
            </div>

            {/* Max Tokens */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-gray-300">أقصى توكنز (Max Tokens)</span>
                <span className="text-[#F5F6F8] font-mono">{formData.maxTokens}</span>
              </div>
              <input
                type="range"
                min="256"
                max="8192"
                step="256"
                value={formData.maxTokens}
                onChange={(e) => setFormData({ ...formData, maxTokens: parseInt(e.target.value) })}
                className="w-full accent-[#C9A24B]"
              />
              <span className="text-[10px] text-gray-500 block">
                الحد الأقصى لطول المخرجات بالنشرة.
              </span>
            </div>

            {/* Top P */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-gray-300">Top P</span>
                <span className="text-[#F5F6F8] font-mono">{formData.topP}</span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={formData.topP}
                onChange={(e) => setFormData({ ...formData, topP: parseFloat(e.target.value) })}
                className="w-full accent-[#C9A24B]"
              />
            </div>

            {/* Top K */}
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-bold">
                <span className="text-gray-300">Top K</span>
                <span className="text-[#F5F6F8] font-mono">{formData.topK}</span>
              </div>
              <input
                type="range"
                min="1"
                max="100"
                step="1"
                value={formData.topK}
                onChange={(e) => setFormData({ ...formData, topK: parseInt(e.target.value) })}
                className="w-full accent-[#C9A24B]"
              />
            </div>
          </div>

          {/* System Prompt Input */}
          <div className="space-y-2 pt-2 border-t border-white/15">
            <label className="text-xs font-bold text-gray-300">توجيه النظام الافتراضي (Global System Prompt)</label>
            <textarea
              rows={3}
              value={formData.systemPrompt}
              onChange={(e) => setFormData({ ...formData, systemPrompt: e.target.value })}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>
        </div>

        {/* Safety Settings Box */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4 md:col-span-2">
          <h3 className="text-sm font-bold text-white border-b border-white/15 pb-3 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#F5F6F8]" />
            <span>إعدادات حماية الأمان والفلترة (Safety Thresholds)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-400">خطاب الكراهية (Hate Speech)</label>
              <select
                value={formData.safetySettings.hateSpeech}
                onChange={(e) => setFormData({
                  ...formData,
                  safetySettings: { ...formData.safetySettings, hateSpeech: e.target.value as any }
                })}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs"
              >
                <option value="BLOCK_LOW_AND_ABOVE">حظر منخفض وأعلى (صارم)</option>
                <option value="BLOCK_MEDIUM">حظر متوسط (متوازن)</option>
                <option value="BLOCK_NONE">بدون حظر</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-400">المحتوى الخطير (Dangerous Content)</label>
              <select
                value={formData.safetySettings.dangerousContent}
                onChange={(e) => setFormData({
                  ...formData,
                  safetySettings: { ...formData.safetySettings, dangerousContent: e.target.value as any }
                })}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs"
              >
                <option value="BLOCK_LOW_AND_ABOVE">حظر منخفض وأعلى (صارم)</option>
                <option value="BLOCK_MEDIUM">حظر متوسط (متوازن)</option>
                <option value="BLOCK_NONE">بدون حظر</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-400">المضايقة (Harassment)</label>
              <select
                value={formData.safetySettings.harassment}
                onChange={(e) => setFormData({
                  ...formData,
                  safetySettings: { ...formData.safetySettings, harassment: e.target.value as any }
                })}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs"
              >
                <option value="BLOCK_LOW_AND_ABOVE">حظر منخفض وأعلى (صارم)</option>
                <option value="BLOCK_MEDIUM">حظر متوسط (متوازن)</option>
                <option value="BLOCK_NONE">بدون حظر</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-gray-400">المحتوى الجنسي (Sexual Content)</label>
              <select
                value={formData.safetySettings.sexualContent}
                onChange={(e) => setFormData({
                  ...formData,
                  safetySettings: { ...formData.safetySettings, sexualContent: e.target.value as any }
                })}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs"
              >
                <option value="BLOCK_LOW_AND_ABOVE">حظر منخفض وأعلى (صارم)</option>
                <option value="BLOCK_MEDIUM">حظر متوسط (متوازن)</option>
                <option value="BLOCK_NONE">بدون حظر</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
