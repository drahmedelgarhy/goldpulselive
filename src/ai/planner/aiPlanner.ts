import { AgentTask, SensitivityLevel, UserRole } from '../types';
import { conversationContext } from '../conversation/conversationContext';

export class AiPlanner {
  public planTasks(userPrompt: string): {
    intentSummaryAr: string;
    intentSummaryEn: string;
    tasks: AgentTask[];
  } {
    const { resolvedPrompt, isFollowUp, targetEntityId } = conversationContext.resolvePromptContext(userPrompt);
    const promptLower = resolvedPrompt.toLowerCase();
    const tasks: AgentTask[] = [];

    let intentSummaryAr = '';
    let intentSummaryEn = '';

    if (promptLower.includes('خبر') || promptLower.includes('مقال') || promptLower.includes('أخبار') || promptLower.includes('news')) {
      intentSummaryAr = 'إنشاء ونشر خبر مالي جديد وتوليد SEO مع إرسال إشعار للمتابعين';
      intentSummaryEn = 'Create and publish market news, generate SEO, and broadcast push notification';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. توليد معايير الـ SEO والكلمات المفتاحيّة والـ Schema',
        taskTitleEn: '1. Generate SEO meta tags & Schema JSON-LD',
        toolName: 'generateSEO',
        status: 'pending',
        parameters: { topic: resolvedPrompt },
        sensitivity: 'low',
        requiredRole: 'editor'
      });

      tasks.push({
        id: 'task_' + Date.now() + '_2',
        taskTitleAr: '2. صياغة المقال الصحفي وإضافته لقسم الأخبار',
        taskTitleEn: '2. Draft news article and push to News CMS',
        toolName: 'createArticle',
        status: 'pending',
        parameters: {
          titleAr: resolvedPrompt.replace(/(أنشئ|أضف|انشئ|اكتب)\s*(خبر|مقال|عاجل)?/gi, '').trim() || 'تقرير مالي عاجل عن حركة الذهب والأسواق',
          summaryAr: 'متابعة مباشرة لتحركات بورصة الذهب والمعادن الثمينة.',
          category: 'gold'
        },
        sensitivity: 'medium',
        requiredRole: 'editor'
      });

      tasks.push({
        id: 'task_' + Date.now() + '_3',
        taskTitleAr: '3. بث إشعار فوري لجميع المتابعين بالمقال الجديد',
        taskTitleEn: '3. Broadcast push notification to all subscribers',
        toolName: 'sendNotification',
        status: 'pending',
        parameters: {
          titleAr: 'خبر عاجل من GoldPulse Live',
          messageAr: 'تقرير مالي وتوقع جديد لحركة الذهب والأسواق العالمية.'
        },
        sensitivity: 'medium',
        requiredRole: 'publisher'
      });
    } else if (promptLower.includes('صفحة') || promptLower.includes('هبوط') || promptLower.includes('landing') || promptLower.includes('قسم')) {
      intentSummaryAr = 'تصميم وبناء قسم/صفحة هبوط جديدة وربطها بالتنقل والقوائم';
      intentSummaryEn = 'Design & build new landing page section and bind to navigation menu';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. تصميم الهيكل والتخطيط المرئي وكتابة عناوين الـ Hero',
        taskTitleEn: '1. Design visual layout, hero typography, and CTA',
        toolName: 'createLandingPage',
        status: 'pending',
        parameters: {
          titleAr: resolvedPrompt.replace(/(أنشئ|أضف|انشئ|صمم)\s*(صفحة|هبوط|قسم)?/gi, '').trim() || 'صفحة هبوط مخصصة',
          subtitleAr: 'استكشف المميزات والخدمات عبر منصة GoldPulse',
          badgeAr: 'صفحة جديدة',
          primaryButtonTextAr: 'استكشف الخدمات'
        },
        sensitivity: 'high',
        requiredRole: 'publisher'
      });

      tasks.push({
        id: 'task_' + Date.now() + '_2',
        taskTitleAr: '2. إضافة رابط الصفحة الجديدة لقائمة الهيدر الرئيسية',
        taskTitleEn: '2. Add new page URL to primary header menu',
        toolName: 'createMenu',
        status: 'pending',
        parameters: {
          titleAr: 'اشتراك Gold VIP',
          url: '/#vip-landing-page',
          badge: 'جديد'
        },
        sensitivity: 'medium',
        requiredRole: 'editor'
      });
    } else if (promptLower.includes('درس') || promptLower.includes('أكاديمية') || promptLower.includes('تعليم') || promptLower.includes('academy')) {
      intentSummaryAr = 'إنشاء درس تعليمي جديد ونشره داخل أكاديمية GoldPulse';
      intentSummaryEn = 'Create and publish educational lesson in GoldPulse Academy';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. كتابة النص الشارح وإضافة الدرس لأكاديمية الذهب',
        taskTitleEn: '1. Draft lesson explanation and publish to Academy',
        toolName: 'createAcademyLesson',
        status: 'pending',
        parameters: {
          titleAr: resolvedPrompt.replace(/(أنشئ|أضف|انشئ)\s*(درس|أكاديمية)?/gi, '').trim() || 'أساسيات قراءة الشموع اليابانية وتداول الذهب',
          summaryAr: 'شرح احترافي ومبسط لقواعد التحليل الفني وقياس الاتجاه.'
        },
        sensitivity: 'medium',
        requiredRole: 'editor'
      });
    } else if (promptLower.includes('توصية') || promptLower.includes('إشارة') || promptLower.includes('signal')) {
      intentSummaryAr = 'توليد ونشر إشارة تداول حية وتنبيه أعضاء VIP';
      intentSummaryEn = 'Generate & publish live trading signal and alert VIP members';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. استخراج الأهداف والاستوب لوز ونشر التوصية الحية',
        taskTitleEn: '1. Calculate TP/SL targets & publish live signal',
        toolName: 'createSignal',
        status: 'pending',
        parameters: {
          symbol: 'XAUUSD',
          type: 'BUY',
          entryPrice: 2752.50,
          target1: 2768.00,
          target2: 2785.00,
          stopLoss: 2739.00
        },
        sensitivity: 'high',
        requiredRole: 'publisher'
      });

      tasks.push({
        id: 'task_' + Date.now() + '_2',
        taskTitleAr: '2. إرسال تنبيه فوري لأعضاء VIP المشتركين',
        taskTitleEn: '2. Send instant push alert to active VIP members',
        toolName: 'sendNotification',
        status: 'pending',
        parameters: {
          titleAr: 'توصية تداول جديدة (BUY XAUUSD)',
          messageAr: 'إشارة شراء جديدة لمعدن الذهب من مستويات 2752$'
        },
        sensitivity: 'medium',
        requiredRole: 'publisher'
      });
    } else if (promptLower.includes('كوبون') || promptLower.includes('خصم') || promptLower.includes('coupon')) {
      intentSummaryAr = 'إنشاء وتفعيل كود خصم جديد للاشتراكات والعضويات';
      intentSummaryEn = 'Create & activate discount promo coupon for memberships';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. إنشاء رمز الكوبون وتحديد النسبة ومدة الفعالية',
        taskTitleEn: '1. Generate promo coupon code and discount terms',
        toolName: 'createCoupon',
        status: 'pending',
        parameters: {
          code: 'GOLD_VIP_30',
          discountPercent: 30,
          expiresDays: 14
        },
        sensitivity: 'medium',
        requiredRole: 'editor'
      });
    } else {
      // General Task Execution
      intentSummaryAr = 'تنفيذ واستدعاء الأدوات البرمجية المناسبة للأمر';
      intentSummaryEn = 'Execute appropriate AI OS tools for given command';

      tasks.push({
        id: 'task_' + Date.now() + '_1',
        taskTitleAr: '1. معالجة الطلب وتوليد المحتوى والـ SEO',
        taskTitleEn: '1. Process request, draft content & SEO tags',
        toolName: 'generateSEO',
        status: 'pending',
        parameters: { topic: resolvedPrompt },
        sensitivity: 'low',
        requiredRole: 'editor'
      });
    }

    return {
      intentSummaryAr,
      intentSummaryEn,
      tasks
    };
  }
}

export const aiPlanner = new AiPlanner();
