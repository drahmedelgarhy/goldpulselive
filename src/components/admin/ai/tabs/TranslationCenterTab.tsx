import React, { useState } from'react';
import {
  Languages,
  Crosshair,
  Send,
  Zap,
  Copy,
  Check,
  ArrowRightLeft,
  FileText
} from'lucide-react';
import { aiService } from'../../../../services/aiService';

interface TranslationCenterTabProps {
  onSuccessToast: (msg: string) => void;
}

export const TranslationCenterTab: React.FC<TranslationCenterTabProps> = ({ onSuccessToast }) => {
  const [sourceLang, setSourceLang] = useState<'en' |'ar'>('en');
  const [targetLang, setTargetLang] = useState<'ar' |'en'>('ar');
  const [sourceText, setSourceText] = useState(
'Spot gold prices rallied to new all-time highs above $2,740 per ounce, supported by safe-haven demand and growing expectations of Federal Reserve interest rate cuts.'
  );
  
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedText, setTranslatedText] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSwapLangs = () => {
    const prevSrc = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSrc);
  };

  const handleTranslate = async () => {
    if (!sourceText.trim()) {
      alert('يرجى ادخال النص المراد ترجمته');
      return;
    }

    setIsTranslating(true);
    setTranslatedText('');

    const prompt =`أنت مترجم مالي واقتصادي صحفي خبير بأسواق الذهب والمعادن والبورصات العالمية في GoldPulse Live.
قم بترحمة النص التالي من اللغة ${sourceLang ==='en' ?'الإنكليزية' :'العربية'} إلى اللغة ${targetLang ==='ar' ?'العربية' :'الإنكليزية'} بدقة فائقة مع الحفاظ الكامل على المصطلحات المالية والمصطلحات الاقتصادية التخصصية:

النص الأصلي:
${sourceText}

ملاحظة: أعد النص المترجم مباشرة بدون أي نصوص تمهيدية أو ملاحظات.`;

    try {
      const response = await aiService.generateContent({
        prompt,
        systemInstruction:'أنت مترجم مالي صحفي تخصصي. أعد النص المترجم فقط.',
        promptName:'ترجمة مالية صحفية',
        category:'الترجمة',
      });

      setTranslatedText(response.text);
      onSuccessToast('تمت الترجمة المالية بنجاح');
    } catch (err: any) {
      alert('خطأ أثناء الترجمة:' + err.message);
    } finally {
      setIsTranslating(false);
    }
  };

  const handleCopyTranslated = () => {
    if (!translatedText) return;
    navigator.clipboard.writeText(translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onSuccessToast('تم نسخ النص المترجم');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-white flex items-center gap-2">
            <Languages className="w-5 h-5 text-[#F5F6F8]" />
            <span>مركز الترجمة المالية والصحفية</span>
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            ترجمة فورية متخصصة في مصطلحات أسعار الذهب، التقارير الفنية، السياسات النقدية، وبيانات الفيدرالي
          </p>
        </div>

        {/* Language Switcher Bar */}
        <div className="flex items-center gap-3 bg-[#111115] p-2 rounded-2xl border border-white/15">
          <span className="text-xs font-bold text-[#F5F6F8] px-3">
            {sourceLang ==='en' ?'English (الإنجليزية)' :'العربية (Arabic)'}
          </span>
          <button
            onClick={handleSwapLangs}
            className="p-2 rounded-xl bg-[#111115] text-gray-300 hover:text-white transition cursor-pointer"
            title="تبديل لغة المباشر"
          >
            <ArrowRightLeft className="w-4 h-4" />
          </button>
          <span className="text-xs font-bold text-[#F5F6F8] px-3">
            {targetLang ==='ar' ?'العربية (Arabic)' :'English (الإنجليزية)'}
          </span>
        </div>
      </div>

      {/* Grid Text Areas */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source Box */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <span className="text-xs font-bold text-gray-300">النص الأصلي المراد ترجمته</span>
            <span className="text-[10px] text-gray-500 font-mono">{sourceText.length} حرف</span>
          </div>

          <textarea
            rows={10}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            placeholder="أدخل الخبر أو التقرير المالي هنا..."
            className="w-full p-4 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs leading-relaxed focus:outline-none focus:border-[#C9A24B]"
          />

          <button
            onClick={handleTranslate}
            disabled={isTranslating}
            className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
          >
            {isTranslating ? (
              <>
                <Zap className="w-5 h-5 animate-spin" />
                <span>جاري إجراء الترجمة التخصصية...</span>
              </>
            ) : (
              <>
                <Languages className="w-5 h-5" />
                <span>ترجمة النص بالذكاء الاصطناعي</span>
              </>
            )}
          </button>
        </div>

        {/* Translation Output Box */}
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-white/15 pb-3">
              <span className="text-xs font-bold text-[#F5F6F8]">النتيجة المترجمة المعتمدة</span>
              {translatedText && (
                <button
                  onClick={handleCopyTranslated}
                  className="px-3 py-1 rounded-xl bg-[#111115] text-[#F5F6F8] text-xs font-bold flex items-center gap-1 border border-white/15"
                >
                  {copied ?<Check className="w-3.5 h-3.5 text-[#F5F6F8]" /> :<Copy className="w-3.5 h-3.5" />}
                  <span>{copied ?'تم النسخ' :'نسخ الترجمة'}</span>
                </button>
              )}
            </div>

            {isTranslating ? (
              <div className="p-12 text-center space-y-3 animate-pulse">
                <div className="w-10 h-10 rounded-2xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center mx-auto">
                  <Languages className="w-5 h-5 animate-spin" />
                </div>
                <p className="text-xs font-bold text-white">جاري الترجمة الفورية...</p>
              </div>
            ) : translatedText ? (
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs leading-relaxed font-sans whitespace-pre-wrap min-h-[220px]">
                {translatedText}
              </div>
            ) : (
              <div className="p-12 text-center text-gray-500 text-xs space-y-2">
                <FileText className="w-8 h-8 mx-auto opacity-30 text-[#F5F6F8]" />
                <p>ستظهر ترجمة التقارير المالية والتحليلات هنا بشكل منسق.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
