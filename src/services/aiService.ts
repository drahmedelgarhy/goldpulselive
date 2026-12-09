import {
  AiConfig,
  AiProviderInfo,
  PromptTemplate,
  AiUsageLog,
  AiGenerationRequest,
  AiGenerationResponse,
} from '../types/aiStudio';
import { safeSetLocalStorage, safeGetLocalStorage, safeRemoveLocalStorage } from '../utils/safeStorage';
import { authService } from './authService';

export const DEFAULT_AI_PROVIDERS: AiProviderInfo[] = [
  {
    id: 'google_gemini',
    name: 'Google Gemini AI',
    nameAr: 'جوجل جيميناي (المزود الرئيسي النشط)',
    icon: 'BarChart2',
    descriptionAr: 'محرك الذكاء الاصطناعي الأحدث والأسرع عالمياً المعتمد رسمياً في منصة GoldPulse والمعزز بنماذج Gemini 2.5 Flash',
    status: 'active',
    defaultModel: 'gemini-2.5-flash',
    isConfigured: true,
    availableModels: [
      { id: 'gemini-2.5-flash', name: 'Gemini 2.5 Flash', descriptionAr: 'النموذج القياسي الفائق السرعة والكفاءة للتحليلات المالية وقراءة الشارتات (موصى به)', isRecommended: true },
      { id: 'gemini-2.0-flash', name: 'Gemini 2.0 Flash', descriptionAr: 'نموذج مستقر فائق السرعة متعدد الوسائط لرؤية الشارتات والبيانات' },
      { id: 'gemini-2.5-pro', name: 'Gemini 2.5 Pro', descriptionAr: 'نموذج التفكير والمنطق العميق للتحليلات المؤسسية والتقارير المالية المعقدة' },
      { id: 'gemini-1.5-flash', name: 'Gemini 1.5 Flash', descriptionAr: 'نموذج الجيل السابق متعدد الوسائط' },
    ],
  },
  {
    id: 'openai',
    name: 'OpenAI GPT Series',
    nameAr: 'أوبن أي آي (جاهز للتفعيل)',
    icon: 'Cpu',
    descriptionAr: 'معمارية شبكية جاهزة لربط مفاتيح GPT-4o و O3-mini مستقبلاً دون تعديل كود CMS',
    status: 'available',
    defaultModel: 'gpt-4o',
    isConfigured: false,
    availableModels: [
      { id: 'gpt-4o', name: 'GPT-4o Omnimodal', descriptionAr: 'نموذج متكامل ذكي للنصوص والأبعاد المتعددة' },
      { id: 'o3-mini', name: 'O3 Mini Reasoning', descriptionAr: 'نموذج استدلال رياضي واقتصادي دقيق' },
    ],
  },
  {
    id: 'claude',
    name: 'Anthropic Claude',
    nameAr: 'أنثروبيك كلود (جاهز للتفعيل)',
    icon: 'Brain',
    descriptionAr: 'مزود ثانوي جاهز للتكامل مع نماذج Claude 3.5 Sonnet المخصصة للصياغة الأدبية والتحليل المالي',
    status: 'available',
    defaultModel: 'claude-3-5-sonnet-20241022',
    isConfigured: false,
    availableModels: [
      { id: 'claude-3-5-sonnet-20241022', name: 'Claude 3.5 Sonnet', descriptionAr: 'أفضل نموذج للصياغة العربية البليغة والتحليل المالي' },
    ],
  },
  {
    id: 'deepseek',
    name: 'DeepSeek AI',
    nameAr: 'ديب سيك (جاهز للتفعيل)',
    icon: 'Zap',
    descriptionAr: 'مزود عالي الكفاءة جاهز للربط مع DeepSeek V3 و R1 المخصص للاستدلال المالي',
    status: 'available',
    defaultModel: 'deepseek-chat',
    isConfigured: false,
    availableModels: [
      { id: 'deepseek-chat', name: 'DeepSeek V3', descriptionAr: 'نموذج عالي السرعة وبكلفة منخفضة جداً' },
      { id: 'deepseek-reasoner', name: 'DeepSeek R1', descriptionAr: 'نموذج التفكير المنطقي والمعادلات المالية' },
    ],
  },
  {
    id: 'local_ollama',
    name: 'Local Ollama Engine',
    nameAr: 'محرك أولاما المحلي (معزول)',
    icon: 'Server',
    descriptionAr: 'تشغيل نماذج خادمة محلياً (Llama 3 / Mistral) للخصوصية المطلقة داخل الحاوية',
    status: 'coming_soon',
    defaultModel: 'llama3.3:70b',
    isConfigured: false,
    availableModels: [
      { id: 'llama3.3:70b', name: 'Llama 3.3 70B Local', descriptionAr: 'نموذج محلي مفتوح المصدر يعمل بدون انترنت' },
    ],
  },
];

export const INITIAL_PROMPT_TEMPLATES: PromptTemplate[] = [
  {
    id: 'prompt_gold_analysis',
    title: 'Generate Gold Analysis',
    titleAr: 'تحليل أسعار الذهب الفني والأساسي',
    category: 'financial_analysis',
    descriptionAr: 'توليد تقرير تحليلي شامل لأسعار الذهب (الأونصة والأعيرة) استناداً لمعطيات الفيدرالي والدولار',
    systemInstruction: 'أنت المحلل الاقتصادي الأول لمنصة GoldPulse. اكتب بلغة عربية مالية دقيقة ومحترفة تشمل المستويات الفنية والمقاومات والدعوم.',
    promptText: 'قم بإعداد تحليل مالي وفني مفصل لأسعار الذهب اليوم بناءً على المعطيات التالية:\n- سعر أونصة الذهب عالمياً: {{gold_price_usd}} $\n- التغير اليومي: {{daily_change}}%\n- سعر جرام الذهب عيار 21 بمصر: {{gold_k21_egp}} جنيه\n- أحداث السوق الحالية: {{market_news}}\n\nالمطلوب:\n1. عنوان رئيسي جذاب ومحترف.\n2. ملخص تنفيذي (Executive Summary) في 3 أسطر.\n3. النظرة الأساسية (تأثير الفيدرالي والبيانات الاقتصادية).\n4. التحليل الفني (مستويات الدعم المقترحة ومستويات المقاومة).\n5. نصيحة واستراتيجية تداول قصيرة للمستثمرين والمتداولين.',
    variables: [
      { key: 'gold_price_usd', labelAr: 'سعر أونصة الذهب ($)', defaultValue: '2745.80', type: 'text' },
      { key: 'daily_change', labelAr: 'التغير اليومي (%)', defaultValue: '+0.85', type: 'text' },
      { key: 'gold_k21_egp', labelAr: 'سعر عيار 21 (جنيه)', defaultValue: '3820', type: 'text' },
      { key: 'market_news', labelAr: 'الأخبار والمؤثرات اليومية', defaultValue: 'ارتفاع توقعات خفض الفائدة الأمريكية وتزايد الطلب على الملاذات الآمنة', type: 'textarea' },
    ],
    tags: ['ذهب', 'تحليل فني', 'أسواق عالمية', 'الفيدرالي'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_silver_analysis',
    title: 'Generate Silver Analysis',
    titleAr: 'تحليل الفضة والسبائك الاستثمارية',
    category: 'financial_analysis',
    descriptionAr: 'تقرير عن اتجاهات الفضة والصناعة والنسبة بين الذهب والفضة (Gold/Silver Ratio)',
    systemInstruction: 'أنت خبير المعادن النفيسة والصناعية في GoldPulse. قدم تحليلاً موثقاً بالأرقام والفرص الاستثمارية.',
    promptText: 'اكتب تحليلاً سوقياً لأسعار الفضة والسبائك الاستثمارية:\n- سعر أونصة الفضة: {{silver_price_usd}} $\n- نسبة الذهب إلى الفضة: {{gold_silver_ratio}}\n- الطلب الصناعي: {{industrial_demand_notes}}\n\nيتضمن التقرير:\n- مقارنة أداء الفضة مقابل الذهب.\n- القطاعات الصناعية المؤثرة (الطاقة الشمسية والسيارات الكهربائية).\n- التوقعات السعرية للفترة القادمة.',
    variables: [
      { key: 'silver_price_usd', labelAr: 'سعر أونصة الفضة ($)', defaultValue: '31.85', type: 'text' },
      { key: 'gold_silver_ratio', labelAr: 'نسبة الذهب/الفضة', defaultValue: '86.2', type: 'text' },
      { key: 'industrial_demand_notes', labelAr: 'ملاحظات الطلب الصناعي', defaultValue: 'نمو قوي في قطاع الألواح الشمسية ومصانع الإلكترونيات', type: 'textarea' },
    ],
    tags: ['فضة', 'سبائك', 'معادن صناعية'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_seo_article',
    title: 'Generate SEO Article',
    titleAr: 'إنشاء مقال مالي متكامل ومتوافق مع SEO',
    category: 'news_articles',
    descriptionAr: 'توليد مقال صحفي مالي طويل مع عناوين H2 و H3 وكلمات مفتاحية متوافقة مع محركات البحث',
    systemInstruction: 'اكتب مقالاً إخبارياً تحليلياً متوافقاً مع المعايير الصحفية العالمية ومتطلبات Google Helpful Content.',
    promptText: 'قم بكتابة مقال مالي متكامل عن الموضوع التالي:\n- عنوان/موضوع المقال: {{article_topic}}\n- الكلمة المفتاحية الرئيسية: {{focus_keyword}}\n- الكلمات المفتاحية الثانوية: {{secondary_keywords}}\n- نبرة المقال: {{tone}}\n\nشروط المقال:\n1. هيكل شامل مع مقدمة جذابة وعناوين فرعية H2 و H3.\n2. استخدام الكلمة المفتاحية في أول 100 كلمة وفي العناوين الفرعية بشكل طبيعي.\n3. خاتمة تلخص النقاط وتطرح سؤالاً لمشاركة القراء.\n4. جدول مقارنة أو نقاط رئيسية مبسطة.',
    variables: [
      { key: 'article_topic', labelAr: 'موضوع المقال', defaultValue: 'توقعات أسعار الذهب في النصف الثاني من عام 2026', type: 'text' },
      { key: 'focus_keyword', labelAr: 'الكلمة المفتاحية الرئيسية', defaultValue: 'توقعات أسعار الذهب', type: 'text' },
      { key: 'secondary_keywords', labelAr: 'الكلمات المفتاحية الثانوية', defaultValue: 'شراء الذهب، سعر جرام 21، الفيدرالي الأمريكي', type: 'text' },
      { key: 'tone', labelAr: 'نبرة المقال', defaultValue: 'تحليلي محترف وموثوق', type: 'text' },
    ],
    tags: ['مقال', 'SEO', 'أخبار', 'جوجل'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_translate_article',
    title: 'Translate Article',
    titleAr: 'ترجمة التقرير والنشرة المالية مع حفظ المصطلحات',
    category: 'translation',
    descriptionAr: 'ترجمة فورية بين العربية والإنجليزية مع الحفاظ الدقيق على المصطلحات الاقتصادية وتعبيرات الأسواق',
    systemInstruction: 'أنت مترجم مالي متخصص لدى GoldPulse. حافظ على المصطلحات المالية مثل Bullish, Bearish, Fed Rate, Inflation, Spot Gold.',
    promptText: 'قم بترجمة النص المالي التالي من اللغة ({{source_lang}}) إلى اللغة ({{target_lang}}):\n\nالنص الأصلي:\n{{original_text}}\n\nتنبيهات الترجمة:\n- ترجم المصطلحات المالية بدقة متناهية دون الإخلال بالسياق.\n- صياغة سلسة ومناسبة لنشرها في النشرات المالية الرسمية.',
    variables: [
      { key: 'source_lang', labelAr: 'اللغة المصدر', defaultValue: 'الإنجليزية', type: 'text' },
      { key: 'target_lang', labelAr: 'اللغة الهدف', defaultValue: 'العربية', type: 'text' },
      { key: 'original_text', labelAr: 'النص الأصلي المراد ترجمته', defaultValue: 'Gold prices surged to near record highs as Federal Reserve rate cut expectations intensified amidst geopolitical uncertainties and central bank buying.', type: 'textarea' },
    ],
    tags: ['ترجمة', 'ترجمة مالية', 'لغات'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_rewrite_content',
    title: 'Rewrite Content',
    titleAr: 'إعادة صياغة المحتوى وتطوير الأسلوب',
    category: 'general',
    descriptionAr: 'تحديث النص وإعادة كتابته بأسلوب جديد واحترافي يمنع التكرار ويزيد التفاعل',
    systemInstruction: 'أنت محرر محتوى مالي محترف. أعد صيغة النص لتكون أكثر قوة ووضوحاً وسلاسة مع توخّي الدقة الصحفية.',
    promptText: 'أعد صياغة النص التالي بالكامل بأسلوب {{rewrite_style}}:\n\nالنص الحاضر:\n{{raw_content}}\n\nالهدف:\n- التخلص من الحشو وتوضيح المعنى.\n- تحسين التدفق الجملي والصياغة الأسلوبية.',
    variables: [
      { key: 'rewrite_style', labelAr: 'أسلوب الصياغة', defaultValue: 'صحفي مالي موجز وجذاب', type: 'text' },
      { key: 'raw_content', labelAr: 'النص الأصلي', defaultValue: 'الذهب ارتفع النهاردة عشان فيه بيانات صادت الاقتصاد وشجع الناس انهم يشتروا ذهب كتير.', type: 'textarea' },
    ],
    tags: ['صياغة', 'تحسين', 'تعديل'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_landing_page',
    title: 'Generate Landing Page',
    titleAr: 'إنشاء محتوى صفحة هبوط ترويجية',
    category: 'landing_pages',
    descriptionAr: 'توليد نصوص وأقسام صفحة هبوط تسويقية لاشتراكات GoldPulse VIP أو خدمات التوصيات',
    systemInstruction: 'أنت خبير كاتب نصوص تسويقية (Copywriter) متقدم. صمم محتوى صفحة هبوط تحول الزوار إلى مشتركون فعليون.',
    promptText: 'قم بكتابة محتوى صفحة هبوط ترويجية للمنتج/الخدمة التالية:\n- اسم الخدمة: {{product_name}}\n- المزايا الرئيسية: {{key_benefits}}\n- الجمهور المستهدف: {{target_audience}}\n- عرض القيمة (Value Proposition): {{value_proposition}}\n\nالهيكل المطلوب:\n1. عنوان رئيسي قاطع (Main Headline) + عنوان فرعي مشجع.\n2. قسم المميزات الرئيسية (3 بطاقات مع أيقونات مقترحة).\n3. قسم "لماذا نختلف عن غيرنا".\n4. دعوة لاتخاذ إجراء قوية (Call To Action - CTA).\n5. شهادات وآراء العملاء المقترحة.',
    variables: [
      { key: 'product_name', labelAr: 'اسم الخدمة/المنتج', defaultValue: 'GoldPulse VIP Trading Signals', type: 'text' },
      { key: 'key_benefits', labelAr: 'المزايا الرئيسية', defaultValue: 'إشارات لحظية، نسب نجاح 92.5%، تحليل مباشر على التليجرام', type: 'textarea' },
      { key: 'target_audience', labelAr: 'الجمهور المستهدف', defaultValue: 'المتداولون والمستثمرون في الذهب والأسواق في العالم العربي', type: 'text' },
      { key: 'value_proposition', labelAr: 'عرض القيمة', defaultValue: 'تداول الذهب بثقة وحقق أرباحاً استثمارية مستقرة مع خبراء الأسواق', type: 'text' },
    ],
    tags: ['صفحة هبوط', 'تسويق', 'مبيعات', 'VIP'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_faq',
    title: 'Generate FAQ',
    titleAr: 'توليد الأسئلة الشائعة والإجابات النموذجية',
    category: 'general',
    descriptionAr: 'توليد قائمة أسئلة وأجوبة شائعة متوافق مع Schema.org FAQPage',
    systemInstruction: 'صغ أسئلة شائعة يجيب عليها العملاء بشكل دقيق وموجز.',
    promptText: 'قم بتوليد قائمة أسئلة شائعة (FAQ) حول الموضوع التالي:\n- موضوع الأسئلة: {{faq_topic}}\n- عدد الأسئلة المطلوب: {{num_questions}}\n\nالمطلوب:\n- أسئلة واضحة وشائعة يبحث عنها الزوار دائماً.\n- إجابات مباشرة ودقيقة تشرح الأمر بشكل واضح وسهل.',
    variables: [
      { key: 'faq_topic', labelAr: 'موضوع الأسئلة الشائعة', defaultValue: 'كيفية الاستثمار في سبائك الذهب والفرق بين الأعيرة 24 و 21', type: 'text' },
      { key: 'num_questions', labelAr: 'عدد الأسئلة', defaultValue: '5', type: 'text' },
    ],
    tags: ['أسئلة شائعة', 'FAQ', 'دعم'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_meta_description',
    title: 'Generate Meta Description',
    titleAr: 'توليد العناوين وأوصاف الميتا لمحركات البحث',
    category: 'seo_meta',
    descriptionAr: 'توليد عناوين SEO واضحة بحد أقصى 60 حرفاً، وأوصاف ميتا بحد أقصى 155 حرفاً لزيادة CTR',
    systemInstruction: 'صمم ميتا داتا تحسّن نسبة النقر CTR وتتوافق مع قيود الحروف لجوجل.',
    promptText: 'قم بتوليد عناوين وأوصاف ميتا محتسين للمشروع أو المقال التالي:\n- العنوان الأصلي/الموضوع: {{page_title}}\n- الكلمة المفتاحية: {{target_keyword}}\n\nالمطلوب:\n1. 3 مقترحات لعناوين SEO (Title Tag) بطول بين 50 إلى 60 حرفاً.\n2. 3 مقترحات لوصف الميتا (Meta Description) بطول بين 140 إلى 155 حرفاً تتضمن حثاً على النقر (CTA).\n3. الكلمات المفتاحية المقترحة لوسم OG Tags.',
    variables: [
      { key: 'page_title', labelAr: 'عنوان الصفحة/المقال', defaultValue: 'أسعار الذهب مباشر في مصر والوطن العربي', type: 'text' },
      { key: 'target_keyword', labelAr: 'الكلمة المفتاحية المستهدفة', defaultValue: 'سعر الذهب اليوم', type: 'text' },
    ],
    tags: ['SEO', 'Meta', 'جوجل', 'CTR'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_social_post',
    title: 'Generate Social Media Post',
    titleAr: 'توليد منشورات وسائل التواصل الاجتماعي',
    category: 'social_marketing',
    descriptionAr: 'إنشاء منشورات متناسبة مع X (تويتر)، تليجرام، وإنستغرام مع الهاشتاجات المناسبة',
    systemInstruction: 'أنت مدير منصات التواصل الاجتماعي لمنصة GoldPulse. صغ تغريدات وبوستات جذابة ومحفزة على التفاعل.',
    promptText: 'قم بإنشاء منشورات لوسائل التواصل الاجتماعي حول الحدث المالي التالي:\n- الحدث/الخبر: {{social_news_item}}\n- المنصة المستهدفة: {{platform_name}}\n\nالمطلوب:\n- صيغة قصيرة ومباشرة تلفت الانتباه فوراً.\n- استخدام رموز تعبيرية (Emojis) بشكل مناسب.\n- استخدام هاشتاجات مالية ذكية (#الذهب #GoldPulse #اقتصاد #تداول).',
    variables: [
      { key: 'social_news_item', labelAr: 'تفاصيل الخبر/الحدث', defaultValue: 'كسر أونصة الذهب حاجز 2750 دولار لأول مرة هذا الشهر مع ارتفاع جرام 21 إلى 3830 جنيه', type: 'textarea' },
      { key: 'platform_name', labelAr: 'المنصة', defaultValue: 'X (تويتر) وقناة التليجرام', type: 'text' },
    ],
    tags: ['تواصل اجتماعي', 'تويتر', 'تليجرام', 'سوشيال'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
  {
    id: 'prompt_email_campaign',
    title: 'Generate Email Campaign',
    titleAr: 'إنشاء حملة بريد إلكتروني للمشتركين',
    category: 'social_marketing',
    descriptionAr: 'كتابة رسالة نشرة بريدية أسبوعية أو تنبيه أسواق عاجل للمشتركين في النشرة المباشرة',
    systemInstruction: 'أنت مدير التسويق بالبريد لمنصة GoldPulse. اكتب رسالة بريدية تزيد نسبة الفتح (Open Rate) والتفاعل.',
    promptText: 'صمم رسالة بريد إلكتروني للنشرة المالية الإخبارية:\n- عنوان الحملة: {{email_subject}}\n- النقاط الرئيسية للنشرة: {{email_highlights}}\n- رابط الدعوة لاتخاذ إجراء: {{cta_link}}\n\nالمطلوب:\n1. 3 خيارات لعنوان الرسالة (Subject Lines) فائقة التفاعل.\n2. نص الرسالة بلغة ودودة واحترافية.\n3. أزرار واضحة للانتقال لتفاصيل الأسعار والأخبار.',
    variables: [
      { key: 'email_subject', labelAr: 'موضوع الحملة', defaultValue: 'تنبيه أسواق الذهب: هل حان وقت الشراء أم الانتظار؟', type: 'text' },
      { key: 'email_highlights', labelAr: 'النقاط الرئيسية', defaultValue: 'تحليل قرار الفيدرالي، مستويات الذهب الجديدة، فرصة شراء في عيار 21', type: 'textarea' },
      { key: 'cta_link', labelAr: 'رابط الزر', defaultValue: 'https://goldpulselive.com/analysis/gold-today', type: 'text' },
    ],
    tags: ['بريد إلكتروني', 'نشرة بريدية', 'تخاطب'],
    createdAt: '2026-07-01T10:00:00Z',
    updatedAt: '2026-07-25T12:00:00Z',
  },
];

const CONFIG_STORAGE_KEY = 'goldpulse_ai_config';
const PROMPTS_STORAGE_KEY = 'goldpulse_ai_prompts';
const LOGS_STORAGE_KEY = 'goldpulse_ai_logs';

export const DEFAULT_AI_CONFIG: AiConfig = {
  activeProvider: 'google_gemini',
  apiKey: 'CONNECTED_FROM_SERVER_ENV',
  model: 'gemini-2.5-flash',
  temperature: 0.7,
  maxTokens: 4096,
  topP: 0.95,
  topK: 64,
  systemPrompt: 'أنت المساعد المالي الخبير والذكاء الاصطناعي الرئيسي لمنصة GoldPulse المتخصصة في أسعار الذهب والمعادن النفيسة والتحليل الاقتصادي والأسواق المالية.',
  safetySettings: {
    hateSpeech: 'BLOCK_MEDIUM',
    harassment: 'BLOCK_MEDIUM',
    sexualContent: 'BLOCK_MEDIUM',
    dangerousContent: 'BLOCK_MEDIUM',
  },
  testStatus: 'untested',
};

class AiService {
  private config: AiConfig;
  private prompts: PromptTemplate[];
  private logs: AiUsageLog[];

  constructor() {
    this.config = this.loadConfig();
    this.prompts = this.loadPrompts();
    this.logs = this.loadLogs();
  }

  private loadConfig(): AiConfig {
    try {
      const saved = localStorage.getItem(CONFIG_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.model === 'gemini-3.6-flash' || parsed.model?.startsWith('gemini-3.')) {
          parsed.model = 'gemini-2.5-flash';
        }
        return { ...DEFAULT_AI_CONFIG, ...parsed };
      }
    } catch (e) {
      console.error('Error loading AI config:', e);
    }
    return DEFAULT_AI_CONFIG;
  }

  public getConfig(): AiConfig {
    return { ...this.config };
  }

  public async fetchConfigFromServer(): Promise<AiConfig> {
    try {
      const res = await fetch('/api/ai/config', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        this.config = { ...this.config, ...data };
      }
    } catch (e) {
      console.warn('Failed to fetch AI config from server', e);
    }
    return this.config;
  }

  public async fetchLogsFromServer(): Promise<AiUsageLog[]> {
    try {
      const res = await fetch('/api/ai/logs', {
        headers: { ...authService.getAuthHeaders() },
      });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.logs)) {
          this.logs = data.logs.slice(0, 100);
          safeSetLocalStorage(LOGS_STORAGE_KEY, JSON.stringify(this.logs));
        }
      }
    } catch (e) {
      console.warn('Failed to fetch AI logs from server', e);
    }
    return this.getLogs();
  }

  public async saveConfig(newConfig: Partial<AiConfig>): Promise<AiConfig> {
    this.config = { ...this.config, ...newConfig };
    safeSetLocalStorage(CONFIG_STORAGE_KEY, JSON.stringify(this.config));

    // Also push to server backend sync endpoint
    try {
      await fetch('/api/ai/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify(this.config),
      });
    } catch (e) {
      console.warn('Backend sync for AI config failed, using local persistence', e);
    }

    return this.config;
  }

  public async testConnection(): Promise<{ success: boolean; latencyMs: number; message: string; provider?: string }> {
    const startTime = Date.now();
    try {
      const res = await fetch('/api/ai/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({ config: this.config }),
      });
      const data = await res.json();
      const latencyMs = Date.now() - startTime;

      if (data.success) {
        this.config.testStatus = 'success';
        this.config.testLatencyMs = data.latencyMs || latencyMs;
        this.config.lastTestedAt = new Date().toISOString();
        this.saveConfig(this.config);

        return {
          success: true,
          latencyMs: data.latencyMs || latencyMs,
          message: data.message || 'تم فحص اتصال محرك GoldPulse Live الكمي الأصلي بنجاح ($0.00 تكلفة)!',
          provider: data.provider || 'GoldPulse Live Native Quant Engine',
        };
      } else {
        throw new Error(data.error || 'فشل فحص الاتصال بالمحرك الكمي وتغذية السوق');
      }
    } catch (err: any) {
      const latencyMs = Date.now() - startTime;
      this.config.testStatus = 'failed';
      this.config.lastTestedAt = new Date().toISOString();
      this.saveConfig(this.config);

      return {
        success: false,
        latencyMs,
        message: err.message || 'تعذر التحقق من اتصال المحرك الكمي وتغذية السوق',
        provider: 'GoldPulse Live Native Quant Engine',
      };
    }
  }

  // Prompt Templates CRUD
  private loadPrompts(): PromptTemplate[] {
    try {
      const saved = localStorage.getItem(PROMPTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.error('Error loading prompts:', e);
    }
    return INITIAL_PROMPT_TEMPLATES;
  }

  public getPrompts(): PromptTemplate[] {
    return [...this.prompts];
  }

  public savePrompt(prompt: PromptTemplate): PromptTemplate {
    const existingIndex = this.prompts.findIndex((p) => p.id === prompt.id);
    const updated = { ...prompt, updatedAt: new Date().toISOString() };
    if (existingIndex >= 0) {
      this.prompts[existingIndex] = updated;
    } else {
      this.prompts.unshift(updated);
    }
    safeSetLocalStorage(PROMPTS_STORAGE_KEY, JSON.stringify(this.prompts));
    return updated;
  }

  public deletePrompt(id: string): boolean {
    this.prompts = this.prompts.filter((p) => p.id !== id);
    safeSetLocalStorage(PROMPTS_STORAGE_KEY, JSON.stringify(this.prompts));
    return true;
  }

  public resetPromptsToDefault(): PromptTemplate[] {
    this.prompts = [...INITIAL_PROMPT_TEMPLATES];
    safeSetLocalStorage(PROMPTS_STORAGE_KEY, JSON.stringify(this.prompts));
    return this.prompts;
  }

  // Usage Logs
  private loadLogs(): AiUsageLog[] {
    try {
      const saved = localStorage.getItem(LOGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {
      console.error('Error loading logs:', e);
    }
    return [];
  }

  public getLogs(): AiUsageLog[] {
    return [...this.logs];
  }

  public addUsageLog(log: AiUsageLog): void {
    this.logs.unshift(log);
    if (this.logs.length > 50) this.logs = this.logs.slice(0, 50); // cap to 50
    safeSetLocalStorage(LOGS_STORAGE_KEY, JSON.stringify(this.logs));
  }

  public clearLogs(): void {
    this.logs = [];
    localStorage.removeItem(LOGS_STORAGE_KEY);
  }

  // Real Backend Generation Engine
  public async generateContent(request: AiGenerationRequest): Promise<AiGenerationResponse> {
    const startTime = Date.now();
    try {
      const res = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authService.getAuthHeaders(),
        },
        body: JSON.stringify({
          prompt: request.prompt,
          systemInstruction: request.systemInstruction || this.config.systemPrompt,
          model: request.model || this.config.model,
          temperature: request.temperature ?? this.config.temperature,
          maxTokens: request.maxTokens ?? this.config.maxTokens,
          topP: request.topP ?? this.config.topP,
          topK: request.topK ?? this.config.topK,
          responseMimeType: request.responseMimeType || 'text/plain',
          promptName: request.promptName || 'توليد حُر',
          category: request.category || 'عام',
        }),
      });

      const data = await res.json();
      const responseTimeMs = Date.now() - startTime;

      if (data.success) {
        // Record log locally as well
        this.addUsageLog({
          id: 'log_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
          timestamp: new Date().toISOString(),
          user: 'مدير النظام (Admin)',
          promptName: request.promptName || 'توليد محتوى',
          category: request.category || 'عام',
          provider: this.config.activeProvider as any,
          providerName: 'Google Gemini',
          model: data.model || this.config.model,
          promptText: request.prompt.slice(0, 200) + '...',
          responseTextPreview: data.text.slice(0, 300) + '...',
          inputTokens: data.usage?.inputTokens || 250,
          outputTokens: data.usage?.outputTokens || 450,
          totalTokens: data.usage?.totalTokens || 700,
          responseTimeMs: data.usage?.responseTimeMs || responseTimeMs,
          status: 'success',
          estimatedCostUsd: data.usage?.estimatedCostUsd || 0.0001,
        });

        return data;
      } else {
        throw new Error(data.error || 'فشل التوليد من الخادم');
      }
    } catch (err: any) {
      const responseTimeMs = Date.now() - startTime;
      this.addUsageLog({
        id: 'log_err_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        timestamp: new Date().toISOString(),
        user: 'مدير النظام (Admin)',
        promptName: request.promptName || 'توليد محتوى',
        category: request.category || 'عام',
        provider: this.config.activeProvider as any,
        providerName: 'Google Gemini',
        model: request.model || this.config.model,
        promptText: request.prompt.slice(0, 200) + '...',
        responseTextPreview: 'خطأ: ' + err.message,
        inputTokens: 0,
        outputTokens: 0,
        totalTokens: 0,
        responseTimeMs,
        status: 'error',
        errorMessage: err.message,
        estimatedCostUsd: 0,
      });

      throw err;
    }
  }
}

export const aiService = new AiService();
