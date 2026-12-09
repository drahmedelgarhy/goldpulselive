import React, { useState, useEffect } from'react';
import {
  Crosshair,
  Play,
  Copy,
  Check,
  RotateCcw,
  Sliders,
  Send,
  Zap,
  Cpu,
  FileText,
  Share2,
  Code2
} from'lucide-react';
import { PromptTemplate, AiConfig } from'../../../../types/aiStudio';
import { aiService } from'../../../../services/aiService';

interface ContentGeneratorTabProps {
  prompts: PromptTemplate[];
  initialPrompt?: PromptTemplate | null;
  config: AiConfig;
  onSuccessToast: (msg: string) => void;
}

export const ContentGeneratorTab: React.FC<ContentGeneratorTabProps> = ({
  prompts,
  initialPrompt,
  config,
  onSuccessToast,
}) => {
  const [selectedPromptId, setSelectedPromptId] = useState<string>(initialPrompt?.id || prompts[0]?.id ||'');
  const [customPromptText, setCustomPromptText] = useState<string>('');
  const [systemInstructionOverride, setSystemInstructionOverride] = useState<string>('');
  const [variablesState, setVariablesState] = useState<Record<string, string>>({});
  
  // Model overrides
  const [model, setModel] = useState<string>(config.model ||'gemini-2.5-flash');
  const [temperature, setTemperature] = useState<number>(config.temperature || 0.7);
  const [maxTokens, setMaxTokens] = useState<number>(config.maxTokens || 4096);

  // Output
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedOutput, setGeneratedOutput] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [lastUsage, setLastUsage] = useState<any>(null);

  // Sync when selected prompt changes
  useEffect(() => {
    if (initialPrompt) {
      setSelectedPromptId(initialPrompt.id);
    }
  }, [initialPrompt]);

  const activePromptTemplate = prompts.find((p) => p.id === selectedPromptId);

  useEffect(() => {
    if (activePromptTemplate) {
      setCustomPromptText(activePromptTemplate.promptText);
      setSystemInstructionOverride(activePromptTemplate.systemInstruction || config.systemPrompt);
      const initialVars: Record<string, string> = {};
      activePromptTemplate.variables.forEach((v) => {
        initialVars[v.key] = v.defaultValue ||'';
      });
      setVariablesState(initialVars);
    }
  }, [selectedPromptId]);

  // Compute final compiled prompt with variables replaced
  const getCompiledPrompt = (): string => {
    let result = customPromptText;
    Object.entries(variablesState).forEach(([key, val]) => {
      const regex = new RegExp(`{{\\s*${key}\\s*}}`,'g');
      result = result.replace(regex, val ||'');
    });
    return result;
  };

  const handleGenerate = async () => {
    const finalPrompt = getCompiledPrompt();
    if (!finalPrompt.trim()) {
      alert('يرجى كتابة نص الأمر أو اختيار قالب محدد');
      return;
    }

    setIsGenerating(true);
    setGeneratedOutput('');
    try {
      const res = await aiService.generateContent({
        prompt: finalPrompt,
        systemInstruction: systemInstructionOverride,
        model,
        temperature,
        maxTokens,
        promptName: activePromptTemplate?.titleAr ||'توليد حُر',
        category: activePromptTemplate?.category ||'عام',
      });

      setGeneratedOutput(res.text);
      setLastUsage(res.usage);
      onSuccessToast('تم توليد المحتوى بنجاح بواسطة Google Gemini');
    } catch (err: any) {
      alert('خطأ أثناء التوليد:' + (err.message ||'فشل الاتصال'));
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyOutput = () => {
    if (!generatedOutput) return;
    navigator.clipboard.writeText(generatedOutput);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onSuccessToast('تم نسخ المحتوى المولد');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Input / Control Panel (7 cols) */}
      <div className="lg:col-span-6 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
              <span>محرر وقوالب التوليد المباشر</span>
            </h2>

            <span className="px-2.5 py-1 rounded-full bg-[#17171D] text-[#F5F6F8] text-[11px] font-bold border border-[#C9A24B]/35">
              Gemini 3.6 Ready
            </span>
          </div>

          {/* Prompt Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">اختر القالب من المكتبة</label>
            <select
              value={selectedPromptId}
              onChange={(e) => setSelectedPromptId(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            >
              {prompts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.titleAr} ({p.title})
                </option>
              ))}
            </select>
          </div>

          {/* Variables Inputs */}
          {activePromptTemplate && activePromptTemplate.variables.length > 0 && (
            <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-3">
              <span className="text-xs font-extrabold text-[#F5F6F8] block">
                متغيرات القالب (Template Variables)
              </span>

              <div className="space-y-3">
                {activePromptTemplate.variables.map((v) => (
                  <div key={v.key} className="space-y-1">
                    <label className="text-[11px] font-bold text-gray-400">
                      {v.labelAr}<span className="text-gray-600 font-mono">({"{{" + v.key +"}}"})</span>
                    </label>
                    {v.type ==='textarea' ? (
                      <textarea
                        rows={2}
                        value={variablesState[v.key] ||''}
                        onChange={(e) => setVariablesState({ ...variablesState, [v.key]: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                      />
                    ) : (
                      <input
                        type="text"
                        value={variablesState[v.key] ||''}
                        onChange={(e) => setVariablesState({ ...variablesState, [v.key]: e.target.value })}
                        className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Editable Prompt Body */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-300">نص الأمر النهائي للذكاء الاصطناعي</label>
              <button
                onClick={() => {
                  if (activePromptTemplate) setCustomPromptText(activePromptTemplate.promptText);
                }}
                className="text-[10px] text-[#F5F6F8] hover:underline"
              >
                إعادة ضبط النص
              </button>
            </div>
            <textarea
              rows={5}
              value={customPromptText}
              onChange={(e) => setCustomPromptText(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white font-mono text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>

          {/* System Instruction Override */}
          <div className="space-y-1">
            <label className="text-xs font-bold text-gray-300">توجيه النظام (System Instruction)</label>
            <input
              type="text"
              value={systemInstructionOverride}
              onChange={(e) => setSystemInstructionOverride(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          {/* Model Params Controls */}
          <div className="grid grid-cols-2 gap-3 pt-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-gray-400">النموذج (Model)</label>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full p-2.5 rounded-xl bg-[#111115] border border-white/15 text-white text-xs"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (موصى به - رؤية وسرعة)</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-1.5-flash">gemini-1.5-flash</option>
              </select>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[11px] font-bold text-gray-400">
                <span>الحرارة (Temperature)</span>
                <span className="text-[#F5F6F8] font-mono">{temperature}</span>
              </div>
              <input
                type="range"
                min="0"
                max="2"
                step="0.1"
                value={temperature}
                onChange={(e) => setTemperature(parseFloat(e.target.value))}
                className="w-full accent-[#C9A24B]"
              />
            </div>
          </div>

          {/* Generate Action Button */}
          <button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Zap className="w-5 h-5 animate-spin" />
                <span>جاري توليد المحتوى من Gemini API...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>توليد المحتوى الآن</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Output / Preview Panel (6 cols) */}
      <div className="lg:col-span-6 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4 min-h-[500px] flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-4">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <Cpu className="w-5 h-5 text-[#F5F6F8]" />
                <span>معاينة المحتوى المولد (Output Response)</span>
              </h3>

              {generatedOutput && (
                <button
                  onClick={handleCopyOutput}
                  className="px-3 py-1.5 rounded-xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] font-bold text-xs flex items-center gap-1.5 border border-white/15 transition cursor-pointer"
                >
                  {copied ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                  <span>{copied ?'تم النسخ' :'نسخ النص'}</span>
                </button>
              )}
            </div>

            {isGenerating ? (
              <div className="p-12 text-center space-y-4 animate-pulse">
                <div className="w-12 h-12 rounded-2xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center mx-auto">
                  <Crosshair className="w-6 h-6 animate-spin" />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-bold text-white">جاري معالجة الأمر وتوليد النصوص الفائقة...</p>
                  <p className="text-xs text-gray-400">يتم الاتصال بخادم Google Gemini المباشر</p>
                </div>
              </div>
            ) : generatedOutput ? (
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs leading-relaxed whitespace-pre-wrap font-sans max-h-[550px] overflow-y-auto">
                {generatedOutput}
              </div>
            ) : (
              <div className="p-16 text-center space-y-3 text-gray-500">
                <FileText className="w-10 h-10 mx-auto opacity-40 text-[#F5F6F8]" />
                <p className="text-sm font-bold">جاهز للتوليد</p>
                <p className="text-xs max-w-sm mx-auto">
                  اختر أحد القوالب أو قم بتعبئة المتغيرات ثم انقر على زر"توليد المحتوى الآن" لعرض المخرجات هنا.
                </p>
              </div>
            )}
          </div>

          {/* Execution Metrics Footer */}
          {lastUsage && (
            <div className="pt-4 border-t border-white/15 grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="p-2 rounded-xl bg-[#111115]">
                <span className="text-gray-400 block">التوكنات</span>
                <span className="font-mono text-white font-bold">{lastUsage.totalTokens} Tokens</span>
              </div>
              <div className="p-2 rounded-xl bg-[#111115]">
                <span className="text-gray-400 block">السرعة</span>
                <span className="font-mono text-[#F5F6F8] font-bold">{lastUsage.responseTimeMs} ms</span>
              </div>
              <div className="p-2 rounded-xl bg-[#111115]">
                <span className="text-gray-400 block">الكلفة</span>
                <span className="font-mono text-[#F5F6F8] font-bold">${lastUsage.estimatedCostUsd}</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
