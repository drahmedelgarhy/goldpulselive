import React, { useState } from'react';
import {
  Newspaper,
  Crosshair,
  Send,
  Zap,
  CheckCircle2,
  Copy,
  Check,
  SendHorizontal,
  RefreshCw,
  FileText,
  Image as ImageIcon
} from'lucide-react';
import { aiService } from'../../../../services/aiService';
import { newsService } from'../../../../services/newsService';
import { NewsItem } from'../../../../types';

interface ArticleGeneratorTabProps {
  onSuccessToast: (msg: string) => void;
}

export const ArticleGeneratorTab: React.FC<ArticleGeneratorTabProps> = ({ onSuccessToast }) => {
  const [topic, setTopic] = useState('توقعات أونصة الذهب وتأثير بيانات الفيدرالي بعد قفزة عيار 21');
  const [categoryKey, setCategoryKey] = useState('gold_news');
  const [tone, setTone] = useState('صحفي تحليلي محترف وموثوق');
  const [marketContext, setMarketContext] = useState(
'سعر أونصة الذهب اليوم: 2745.80 دولار (+0.85%). جرام عيار 21 بمصر: 3820 جنيه. جرام عيار 24: 4365 جنيه. سعر الفضة: 31.85 دولار.'
  );

  const [isGenerating, setIsGenerating] = useState(false);
  const [isLoadingMarket, setIsLoadingMarket] = useState(false);
  const [isPublishedToCms, setIsPublishedToCms] = useState(false);

  // Generated Article Fields
  const [generatedArticle, setGeneratedArticle] = useState<{
    titleAr: string;
    excerptAr: string;
    contentAr: string;
    focusKeyword: string;
    metaDescriptionAr: string;
    imagePrompt: string;
  } | null>(null);

  const handleFetchMarketData = async () => {
    setIsLoadingMarket(true);
    try {
      const res = await fetch('/api/markets/metals');
      if (res.ok) {
        const data = await res.json();
        const ctx =`سعر أونصة الذهب عالمياً: $${data.goldOunceUsd || 2745}. جرام عيار 21 بمصر: ${data.gramsEgp?.k21 || 3820} جنيه. جرام عيار 24: ${data.gramsEgp?.k24 || 4365} جنيه. سعر أونصة الفضة: $${data.silverOunceUsd || 31.85}. سعر الدولار: ${data.currencies?.EGP || 48.95} جنيه.`;
        setMarketContext(ctx);
        onSuccessToast('تم جلب أسعار الذهب والمعادن المباشرة بنجاح �');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoadingMarket(false);
    }
  };

  const handleGenerateArticle = async () => {
    if (!topic.trim()) {
      alert('يرجى تحديد موضوع المقال المراد توليده');
      return;
    }

    setIsGenerating(true);
    setGeneratedArticle(null);
    setIsPublishedToCms(false);

    const prompt =`أنت المحرر الصحفي الأول بقسم الاقتصاد والتحليل المالي بمنصة نبض الذهب مباشر.
قم بكتابة مقال صحفي مالي مكتمل الأركان حول الموضوع التالي:
- موضوع المقال: ${topic}
- معطيات السوق المباشرة: ${marketContext}
- نبرة واسلوب المقال: ${tone}

يرجى إخراج النتيجة بتنسيق JSON حصرياً بالهيكل التالي بدون أي نصوص زائدة خارج الـ JSON:
{
"titleAr":"عنوان صحفي مالي قاطع وجذاب للمقال",
"excerptAr":"ملخص تنفيذي موجز ومحفز للزيارة في حدود 30 كلمة",
"contentAr":"المقال الصحفي الكامل منسق بتقنية Markdown يتضمن مقدمة جذابة، وعناوين فرعية H2 و H3، وتحليل فني وأساسي للمستثمرين، وجدول نقاط، وخاتمة قوية.",
"focusKeyword":"الكلمة المفتاحية الرئيسية الموصى بها",
"metaDescriptionAr":"وصف ميتا احترافي محفز للنقر CTR لا يتجاوز 150 حرفاً",
"imagePrompt":"وصف دقيق باللغة الإنجليزية لتوليد صورة بارزة رقمية احترافية للمقال عبر AI"
}`;

    try {
      const response = await aiService.generateContent({
        prompt,
        systemInstruction:'أنت محرّر صحفي مالي خبير. قم بإخراج إجابتك بتنسيق JSON فقط مطابق للهيكل المكتوب.',
        responseMimeType:'application/json',
        promptName:'توليد مقال صحفي مالي',
        category:'أخبار ومقالات',
      });

      let parsed: any;
      try {
        parsed = JSON.parse(response.text);
      } catch (e) {
        // Fallback clean regex match JSON
        const match = response.text.match(/\{[\s\S]*\}/);
        if (match) parsed = JSON.parse(match[0]);
      }

      if (parsed && parsed.titleAr) {
        setGeneratedArticle(parsed);
        onSuccessToast('تم توليد المقال الصحفي المالي بنجاح ✨');
      } else {
        throw new Error('تعذر معالجة تنسيق البيانات الموردة من Gemini');
      }
    } catch (err: any) {
      alert('خطأ أثناء توليد المقال:' + err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handlePublishToNewsCms = () => {
    if (!generatedArticle) return;

    newsService.addNews(
      {
        titleAr: generatedArticle.titleAr,
        titleEn: generatedArticle.titleAr, // Fallback title
        summaryAr: generatedArticle.excerptAr,
        summaryEn: generatedArticle.excerptAr,
        contentAr: generatedArticle.contentAr,
        contentEn: generatedArticle.contentAr,
        source:'GoldPulse Live AI Studio',
        sourceType:'ai_generated',
        status:'published',
        category: categoryKey ==='gold_news' ?'gold' : categoryKey ==='silver_metals' ?'central_banks' :'economy',
        imageUrl:'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=1200&q=80',
        readTimeMinutes: 3,
        author:'GoldPulse Live AI Engine',
        authorRole:'AI Financial Editor'
      },
'GoldPulse Live AI Generator'
    );
    setIsPublishedToCms(true);
    onSuccessToast('تم نشر المقال المولد بنجاح إلى قسم الأخبار والتحليلات (News CMS)');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Controls (5 cols) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Newspaper className="w-5 h-5 text-[#F5F6F8]" />
              <span>منشئ المقالات والتحليلات المالية</span>
            </h2>
            <span className="text-xs text-gray-400">News CMS Engine</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">موضوع أو عنوان المقال المراد توليده *</label>
            <textarea
              rows={3}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="مثال: قفزة تاريخية في أسعار الذهب عيار 21 بمصر وتأثير بيانات الفيدرالي"
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">قسم المقال في CMS الأخبار</label>
            <select
              value={categoryKey}
              onChange={(e) => setCategoryKey(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="gold_news">أخبار الذهب المحلية والعالمية</option>
              <option value="technical_analysis">التقرير والتحليل الفني اليومي</option>
              <option value="global_markets">الأسواق المالية والعملات</option>
              <option value="silver_metals">أسعار الفضة والمعادن النفيسة</option>
              <option value="fed_economy">الاقتصاد والفيدرالي الأمريكي</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-300">معطيات الأسعار والسوق المباشرة</label>
              <button
                type="button"
                onClick={handleFetchMarketData}
                disabled={isLoadingMarket}
                className="text-[11px] text-[#F5F6F8] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${isLoadingMarket ?'animate-spin' :''}`} />
                <span>جلب الأسعار المباشرة �</span>
              </button>
            </div>
            <textarea
              rows={3}
              value={marketContext}
              onChange={(e) => setMarketContext(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">نبرة وأسلوب المقال</label>
            <input
              type="text"
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <button
            onClick={handleGenerateArticle}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Zap className="w-5 h-5 animate-spin" />
                <span>جاري صياغة المقال الصحفي...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>توليد المقال بالذكاء الاصطناعي</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Result Display & Direct CMS Publish (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5 min-h-[500px]">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Crosshair className="w-5 h-5 text-[#F5F6F8]" />
              <span>معاينة المقال الصحفي المولد</span>
            </h3>

            {generatedArticle && (
              <button
                onClick={handlePublishToNewsCms}
                disabled={isPublishedToCms}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  isPublishedToCms
                    ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                    :'bg-[#17171D] hover:bg-[#1E1E26] text-white shadow-lg shadow-black/40'
                }`}
              >
                <SendHorizontal className="w-4 h-4" />
                <span>{isPublishedToCms ?'تم النشر بـ CMS الأخبار ✓' :'نشر مباشر كخبر جديد'}</span>
              </button>
            )}
          </div>

          {isGenerating ? (
            <div className="p-12 text-center space-y-4 animate-pulse">
              <div className="w-12 h-12 rounded-2xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center mx-auto">
                <Newspaper className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-bold text-white">جاري تحرير المقال الصحفي والهيكل المالي...</p>
            </div>
          ) : generatedArticle ? (
            <div className="space-y-4">
              {/* Title & Summary */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-2">
                <span className="text-[10px] text-[#F5F6F8] font-bold">العنوان الرئيسي المولد:</span>
                <h2 className="text-lg font-black text-white leading-snug">{generatedArticle.titleAr}</h2>
                <p className="text-xs text-gray-400 leading-relaxed pt-2 border-t border-white/15">
                  <strong className="text-gray-300">الملخص التنفيذي:</strong> {generatedArticle.excerptAr}
                </p>
              </div>

              {/* Body */}
              <div className="p-4 rounded-2xl bg-[#111115] border border-white/15 space-y-2 max-h-[350px] overflow-y-auto">
                <span className="text-[10px] text-gray-400 font-bold block">محتوى المقال الكامل (Markdown):</span>
                <div className="text-xs text-gray-300 leading-relaxed whitespace-pre-wrap font-sans">
                  {generatedArticle.contentAr}
                </div>
              </div>

              {/* SEO & Image Prompt Metadata */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-[#111115] border border-white/15 space-y-1">
                  <span className="text-[10px] font-bold text-[#F5F6F8]">وصف الميتا (Meta Description):</span>
                  <p className="text-[11px] text-gray-300">{generatedArticle.metaDescriptionAr}</p>
                </div>

                <div className="p-3 rounded-xl bg-[#111115] border border-white/15 space-y-1">
                  <span className="text-[10px] font-bold text-[#F5F6F8]">وصف الصورة البارزة (AI Image Prompt):</span>
                  <p className="text-[11px] font-mono text-gray-400 line-clamp-2">{generatedArticle.imagePrompt}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-16 text-center space-y-3 text-gray-500">
              <FileText className="w-10 h-10 mx-auto opacity-40 text-[#F5F6F8]" />
              <p className="text-sm font-bold">جاهز لبدء توليد المقال الصحفي</p>
              <p className="text-xs max-w-sm mx-auto">
                حدد الموضوع واضغط على"توليد المقال بالذكاء الاصطناعي" للحصول على تقرير مالي صحفي كامل جاهز للنشر بضغطة زر.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
