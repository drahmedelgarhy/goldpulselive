import React, { useState } from'react';
import {
  Search,
  Crosshair,
  Send,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  Globe,
  Tag,
  Code
} from'lucide-react';
import { aiService } from'../../../../services/aiService';

interface SeoGeneratorTabProps {
  onSuccessToast: (msg: string) => void;
}

export const SeoGeneratorTab: React.FC<SeoGeneratorTabProps> = ({ onSuccessToast }) => {
  const [pageTitle, setPageTitle] = useState('أسعار الذهب اليوم في مصر والأسواق العربية بجميع العيارات');
  const [pageSummary, setPageSummary] = useState('صفحة متابعة حية ومباشرة لأسعار أونصة الذهب وتحديثات عيار 21، 24، 18، والجنيه الذهب وحاسبة أسعار المصنعية.');
  const [targetMarket, setTargetMarket] = useState('مصر، السعودية، الإمارات، والدول العربية');

  const [isGenerating, setIsGenerating] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [seoResult, setSeoResult] = useState<{
    metaTitleAr: string;
    metaDescriptionAr: string;
    primaryKeyword: string;
    secondaryKeywords: string[];
    ogTitleAr: string;
    ogDescriptionAr: string;
    schemaJsonLd: string;
  } | null>(null);

  const handleGenerateSeo = async () => {
    if (!pageTitle.trim()) {
      alert('يرجى كتابة عنوان الصفحة أو موضوعها الرئيسي');
      return;
    }

    setIsGenerating(true);
    setSeoResult(null);

    const prompt =`أنت أخصائي تحسين محركات البحث (SEO Expert) الأول لمنصة نبض الذهب مباشر المتخصصة في أسعار الذهب والأسواق المالية.
قم بتوليد حزمة تحسين محركات البحث كاملة للصفحة التالية:
- عنوان الصفحة الحالي: ${pageTitle}
- ملخص محتوى الصفحة: ${pageSummary}
- السوق والجمهور المستهدف: ${targetMarket}

أعد الإجابة بتنسيق JSON حصرياً بالهيكل التالي بدون أي نصوص زائدة خارج الـ JSON:
{
"metaTitleAr":"عنوان الميتا المحسن لمحركات البحث مع الكلمة المفتاحية (حتى 60 حرف)",
"metaDescriptionAr":"وصف الميتا الجذاب والمحفز للنقر CTR (بين 140 إلى 155 حرف)",
"primaryKeyword":"الكلمة المفتاحية الرئيسية",
"secondaryKeywords": ["كلمة ثانوية 1","كلمة ثانوية 2","كلمة ثانوية 3","كلمة ثانوية 4"],
"ogTitleAr":"عنوان OpenGraph المخصص للفيسبوك وتويتر",
"ogDescriptionAr":"وصف OpenGraph المخصص لمواقع التواصل الاجتماعي",
"schemaJsonLd":"{\\"@context\\": \\"https://schema.org\\", \\"@type\\": \\"WebPage\\", \\"name\\": \\"اسم الصفحة\\", \\"description\\": \\"الوصف\\"}"
}`;

    try {
      const response = await aiService.generateContent({
        prompt,
        systemInstruction:'أنت خبير SEO واقتناء الكلمات المفتاحية. أخرج الإجابة بتنسيق JSON فقط.',
        responseMimeType:'application/json',
        promptName:'توليد SEO والميتا داتا',
        category:'SEO',
      });

      let parsed: any;
      try {
        parsed = JSON.parse(response.text);
      } catch (e) {
        const match = response.text.match(/\{[\s\S]*\}/);
        if (match) parsed = JSON.parse(match[0]);
      }

      if (parsed && parsed.metaTitleAr) {
        setSeoResult(parsed);
        onSuccessToast('تم توليد بيانات SEO والميتا داتا بنجاح ✨');
      } else {
        throw new Error('تعذر معالجة بيانات الـ SEO');
      }
    } catch (err: any) {
      alert('خطأ أثناء توليد بيانات SEO:' + err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyText = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
    onSuccessToast('تم نسخ النص للحافظة');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Controls (5 cols) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-[#F5F6F8]" />
              <span>مولد الميتا داتا و SEO المحسن</span>
            </h2>
            <span className="text-xs text-gray-400">Search Engine Magic</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">عنوان الصفحة أو الخبر الحالي *</label>
            <input
              type="text"
              value={pageTitle}
              onChange={(e) => setPageTitle(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">مضمون وملخص محتوى الصفحة</label>
            <textarea
              rows={3}
              value={pageSummary}
              onChange={(e) => setPageSummary(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">السوق والجمهور المستهدف</label>
            <input
              type="text"
              value={targetMarket}
              onChange={(e) => setTargetMarket(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <button
            onClick={handleGenerateSeo}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Zap className="w-5 h-5 animate-spin" />
                <span>جاري تحليل الكلمات المفتاحية...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>توليد بيانات SEO والميتا</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Output SEO Panel (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5 min-h-[500px]">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-[#F5F6F8]" />
              <span>بيانات SEO المولدة ومعاينة نتائج البحث</span>
            </h3>
          </div>

          {isGenerating ? (
            <div className="p-12 text-center space-y-4 animate-pulse">
              <div className="w-12 h-12 rounded-2xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center mx-auto">
                <Search className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-bold text-white">جاري تحسين الكلمات المفتاحية وإعداد الميتا داتا...</p>
            </div>
          ) : seoResult ? (
            <div className="space-y-4">
              {/* Google Search Snippet Preview Box */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-1 font-sans dir-rtl">
                <span className="text-[10px] text-gray-500 block">معاينة نتيجة البحث في Google:</span>
                <span className="text-xs text-[#F5F6F8] block font-mono">https://goldpulselive.com › news › gold-prices</span>
                <h3 className="text-base font-bold text-[#F5F6F8] hover:underline cursor-pointer">{seoResult.metaTitleAr}</h3>
                <p className="text-xs text-gray-300 leading-relaxed">{seoResult.metaDescriptionAr}</p>
              </div>

              {/* Meta Title */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-[#F5F6F8]">عنوان الصفحة (Meta Title - {seoResult.metaTitleAr.length} حرف):</span>
                  <p className="text-xs font-bold text-white">{seoResult.metaTitleAr}</p>
                </div>
                <button
                  onClick={() => handleCopyText(seoResult.metaTitleAr,'mtitle')}
                  className="p-2 rounded-xl bg-[#111115] text-gray-400 hover:text-white shrink-0 cursor-pointer"
                >
                  {copiedKey ==='mtitle' ?<Check className="w-4 h-4 text-[#F5F6F8]" /> :<Copy className="w-4 h-4" />}
                </button>
              </div>

              {/* Meta Description */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 flex items-center justify-between gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-[#F5F6F8]">وصف الميتا (Meta Description - {seoResult.metaDescriptionAr.length} حرف):</span>
                  <p className="text-xs text-gray-300">{seoResult.metaDescriptionAr}</p>
                </div>
                <button
                  onClick={() => handleCopyText(seoResult.metaDescriptionAr,'mdesc')}
                  className="p-2 rounded-xl bg-[#111115] text-gray-400 hover:text-white shrink-0 cursor-pointer"
                >
                  {copiedKey ==='mdesc' ?<Check className="w-4 h-4 text-[#F5F6F8]" /> :<Copy className="w-4 h-4" />}
                </button>
              </div>

              {/* Keywords */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-2">
                <span className="text-[10px] font-bold text-[#F5F6F8]">الكلمات المفتاحية المستهدفة (Primary & Secondary Keywords):</span>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2.5 py-1 rounded-lg bg-[#C9A24B]/15 text-[#F5F6F8] text-xs font-bold border border-[#C9A24B]/35">
                    الأساسية: {seoResult.primaryKeyword}
                  </span>
                  {seoResult.secondaryKeywords.map((kw, i) => (
                    <span key={i} className="px-2 py-0.5 rounded-lg bg-[#111115] text-gray-300 text-xs border border-white/15">
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              {/* Structured Data JSON-LD */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-[#F5F6F8] flex items-center gap-1">
                    <Code className="w-3.5 h-3.5" />
                    <span>Schema.org JSON-LD Structured Data:</span>
                  </span>
                  <button
                    onClick={() => handleCopyText(seoResult.schemaJsonLd,'schema')}
                    className="text-[10px] text-[#F5F6F8] hover:underline"
                  >
                    {copiedKey ==='schema' ?'تم النسخ' :'نسخ الكود'}
                  </button>
                </div>
                <pre className="p-2 rounded-xl bg-[#111115] text-[10px] font-mono text-gray-400 max-h-24 overflow-y-auto">
                  {seoResult.schemaJsonLd}
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-16 text-center space-y-3 text-gray-500">
              <Search className="w-10 h-10 mx-auto opacity-40 text-[#F5F6F8]" />
              <p className="text-sm font-bold">جاهز لبدء تحسين الميتا والـ SEO</p>
              <p className="text-xs max-w-sm mx-auto">
                أدخل عنوان وسياق الصفحة لتوليد العناوين والكلمات المفتاحية والأكواد المنظمة لمحركات البحث.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
