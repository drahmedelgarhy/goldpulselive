import React, { useState } from'react';
import {
  Layers,
  Crosshair,
  Send,
  Zap,
  CheckCircle2,
  Plus,
  Layout,
  FileCode,
  Eye
} from'lucide-react';
import { aiService } from'../../../../services/aiService';
import { adminService, HomepageSection } from'../../../../services/adminService';

interface PageGeneratorTabProps {
  onSuccessToast: (msg: string) => void;
}

export const PageGeneratorTab: React.FC<PageGeneratorTabProps> = ({ onSuccessToast }) => {
  const [sectionType, setSectionType] = useState<'hero' |'features' |'faq' |'pricing' |'cta'>('hero');
  const [promptGoal, setPromptGoal] = useState('قسم ترويجي رئيسي جديد لعرض تحليلات الذهب اليومية مع زر اشتراك باقة VIP');
  const [badgeText, setBadgeText] = useState('جديد GoldPulse Live VIP');
  
  const [isGenerating, setIsGenerating] = useState(false);
  const [isAddedToBuilder, setIsAddedToBuilder] = useState(false);

  // Generated HomepageSection JSON object
  const [generatedSection, setGeneratedSection] = useState<HomepageSection | null>(null);

  const handleGenerateSection = async () => {
    if (!promptGoal.trim()) {
      alert('يرجى كتابة الهدف من هذا القسم');
      return;
    }

    setIsGenerating(true);
    setGeneratedSection(null);
    setIsAddedToBuilder(false);

    const prompt =`أنت مصمم واجهات مستخدم وخبير نصوص تسويقية لمنصة نبض الذهب مباشر.
قم بإنشاء بيانات قسم جديد لمُنشئ الموقع بالهيكل المطلوب بناءً على المعطيات التالية:
- نوع القسم: ${sectionType}
- الهدف والغرض: ${promptGoal}
- نص الشارة العلوي: ${badgeText}

يرجى إرجاع نتيجة التوليد بتنسيق JSON حصرية طردية تطابق الهيكل التالي دون أي نصوص إضافية خارج الـ JSON:
{
"key":"sec_ai_${sectionType}_${Date.now()}",
"titleAr":"عنوان رئيسي جذاب باللغة العربية",
"titleEn":"Main English Title",
"subtitleAr":"عنوان فرعي مبسط ومحفز باللغة العربية",
"subtitleEn":"Subtitle in English",
"descriptionAr":"شرح تفصيلي للقسم والمميزات لا يتجاوز 30 كلمة",
"descriptionEn":"Description in English",
"badgeAr":"${badgeText}",
"primaryButtonTextAr":"نص الزر الرئيسي (مثلاً: اشترك الآن)",
"primaryButtonLink":"/vip",
"cardsList": [
    {
"id":"card_1",
"titleAr":"عنوان الميزة الأولى",
"descriptionAr":"وصف الميزة الأولى بشكل موجز"
    },
    {
"id":"card_2",
"titleAr":"عنوان الميزة الثانية",
"descriptionAr":"وصف الميزة الثانية"
    },
    {
"id":"card_3",
"titleAr":"عنوان الميزة الثالثة",
"descriptionAr":"وصف الميزة الثالثة"
    }
  ]
}`;

    try {
      const response = await aiService.generateContent({
        prompt,
        systemInstruction:'أنت خبير بناء صفحات ويب. أعد نتيجة الإجابة بتنسيق JSON فقط.',
        responseMimeType:'application/json',
        promptName:`توليد قسم ${sectionType}`,
        category:'صفحات الهبوط',
      });

      let parsed: any;
      try {
        parsed = JSON.parse(response.text);
      } catch (e) {
        const match = response.text.match(/\{[\s\S]*\}/);
        if (match) parsed = JSON.parse(match[0]);
      }

      if (parsed && parsed.titleAr) {
        const fullSection: HomepageSection = {
          id:'sec_ai_' + Date.now(),
          key: parsed.key ||'sec_' + Date.now(),
          titleAr: parsed.titleAr,
          titleEn: parsed.titleEn ||'GoldPulse Live Section',
          subtitleAr: parsed.subtitleAr ||'',
          subtitleEn: parsed.subtitleEn ||'',
          descriptionAr: parsed.descriptionAr ||'',
          descriptionEn: parsed.descriptionEn ||'',
          badgeAr: parsed.badgeAr || badgeText,
          badgeEn:'VIP',
          primaryButtonTextAr: parsed.primaryButtonTextAr ||'اشترك الآن',
          primaryButtonLink: parsed.primaryButtonLink ||'#',
          primaryButtonStyle:'primary',
          primaryButtonShow: true,
          isVisible: true,
          order: 99,
          cardsList: parsed.cardsList || [],
        };

        setGeneratedSection(fullSection);
        onSuccessToast('تم توليد هيكل القسم المرئي بنجاح ✨');
      } else {
        throw new Error('تعذر معالجة استجابة JSON للقسم');
      }
    } catch (err: any) {
      alert('خطأ أثناء توليد القسم:' + err.message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleAddToWebsiteBuilder = () => {
    if (!generatedSection) return;

    const currentSections = adminService.getDraftHomepageSections();
    const updatedSections = [...currentSections, generatedSection];
    adminService.saveHomepageSections(updatedSections);

    setIsAddedToBuilder(true);
    onSuccessToast('تمت إضافة القسم الجديد لمُنشئ الموقع (Website Builder) بنجاح');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Controls (5 cols) */}
      <div className="lg:col-span-5 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#F5F6F8]" />
              <span>منشئ أقسام وصفحات الموقع</span>
            </h2>
            <span className="text-xs text-gray-400">Website Builder Engine</span>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">نوع القسم المراد إنشاؤه *</label>
            <select
              value={sectionType}
              onChange={(e) => setSectionType(e.target.value as any)}
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            >
              <option value="hero">Hero Banner (القسم الرئيسي العلوي)</option>
              <option value="features">Features Grid (شبكة المزايا والخدمات)</option>
              <option value="faq">FAQ Accordion (الأسئلة الشائعة والأجوبة)</option>
              <option value="pricing">Pricing Cards (بطاقات العضويات والأسعار)</option>
              <option value="cta">Call To Action (قسم الدعوة للاشتراك)</option>
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">نص الشارة العلوية (Badge)</label>
            <input
              type="text"
              value={badgeText}
              onChange={(e) => setBadgeText(e.target.value)}
              placeholder="مثال: جديد GoldPulse Live VIP"
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B]"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-gray-300">وصف ومضمون القسم المطلوب *</label>
            <textarea
              rows={4}
              value={promptGoal}
              onChange={(e) => setPromptGoal(e.target.value)}
              placeholder="صف بالتفصيل ما تريد عرضه داخل هذا القسم والنصوص المرغوبة..."
              className="w-full p-3 rounded-2xl bg-[#111115] border border-white/15 text-white text-xs focus:outline-none focus:border-[#C9A24B] leading-relaxed"
            />
          </div>

          <button
            onClick={handleGenerateSection}
            disabled={isGenerating}
            className="w-full py-3.5 rounded-2xl bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] font-black text-sm flex items-center justify-center gap-2 shadow-lg shadow-black/40 transition cursor-pointer disabled:opacity-50"
          >
            {isGenerating ? (
              <>
                <Zap className="w-5 h-5 animate-spin" />
                <span>جاري توليد كتل الواجهة...</span>
              </>
            ) : (
              <>
                <Send className="w-5 h-5" />
                <span>توليد القسم بالذكاء الاصطناعي</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Live Section Preview & Website Builder Integration (7 cols) */}
      <div className="lg:col-span-7 space-y-6">
        <div className="p-6 rounded-3xl bg-[#111115] border border-white/15 space-y-5 min-h-[500px]">
          <div className="flex items-center justify-between border-b border-white/15 pb-4">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layout className="w-5 h-5 text-[#F5F6F8]" />
              <span>معاينة القسم المولد في المظهر المرئي</span>
            </h3>

            {generatedSection && (
              <button
                onClick={handleAddToWebsiteBuilder}
                disabled={isAddedToBuilder}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  isAddedToBuilder
                    ?'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/35'
                    :'bg-[#C9A24B] hover:bg-[#C9A24B] text-[#111115] shadow-lg shadow-black/40'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>{isAddedToBuilder ?'تمت الإضافة لمُنشئ الموقع ✓' :'إضافة فورية لمُنشئ الموقع'}</span>
              </button>
            )}
          </div>

          {isGenerating ? (
            <div className="p-12 text-center space-y-4 animate-pulse">
              <div className="w-12 h-12 rounded-2xl bg-[#C9A24B]/15 text-[#F5F6F8] flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6 animate-spin" />
              </div>
              <p className="text-sm font-bold text-white">جاري تصميم وتوليد كتل القسم المرئية...</p>
            </div>
          ) : generatedSection ? (
            <div className="space-y-4">
              {/* Visual Mock Card of the Section */}
              <div className="p-6 rounded-2xl bg-[#111115] border border-white/15 space-y-4 text-center relative overflow-hidden">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#F5F6F8] text-xs font-bold mx-auto">
                  <span>{generatedSection.badgeAr}</span>
                </div>

                <h2 className="text-2xl font-black text-white">{generatedSection.titleAr}</h2>
                {generatedSection.subtitleAr && (
                  <p className="text-sm font-bold text-[#F5F6F8]">{generatedSection.subtitleAr}</p>
                )}
                <p className="text-xs text-gray-400 max-w-lg mx-auto leading-relaxed">
                  {generatedSection.descriptionAr}
                </p>

                {generatedSection.primaryButtonTextAr && (
                  <div className="pt-2">
                    <span className="px-5 py-2.5 rounded-xl bg-[#C9A24B] text-[#111115] text-xs font-black inline-block">
                      {generatedSection.primaryButtonTextAr}
                    </span>
                  </div>
                )}

                {/* Cards List Preview */}
                {generatedSection.cardsList && generatedSection.cardsList.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-white/15 text-right">
                    {generatedSection.cardsList.map((card, idx) => (
                      <div key={idx} className="p-3 rounded-xl bg-[#111115] border border-white/15 space-y-1">
                        <h4 className="text-xs font-bold text-white">{card.titleAr}</h4>
                        <p className="text-[11px] text-gray-400">{card.descriptionAr}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Raw JSON Structure Toggle */}
              <div className="p-3 rounded-xl bg-[#111115] border border-white/15">
                <span className="text-[10px] font-mono text-gray-400 block mb-1">بيانات الهيكل (HomepageSection JSON):</span>
                <pre className="text-[10px] font-mono text-gray-300 max-h-36 overflow-y-auto">
                  {JSON.stringify(generatedSection, null, 2)}
                </pre>
              </div>
            </div>
          ) : (
            <div className="p-16 text-center space-y-3 text-gray-500">
              <Layout className="w-10 h-10 mx-auto opacity-40 text-[#F5F6F8]" />
              <p className="text-sm font-bold">جاهز لبدء تصميم أقسام الواجهة</p>
              <p className="text-xs max-w-sm mx-auto">
                اختر نوع القسم واكتب الأهداف ليقوم الذكاء الاصطناعي بتصميم وإضافة القسم مباشرة إلى مُنشئ الموقع المباشر.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
