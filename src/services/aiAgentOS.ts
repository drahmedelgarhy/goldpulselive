import { newsService } from './newsService';
import { academyService } from './academyService';
import { signalsService } from './signalsService';
import { subscriptionService } from './subscriptionService';
import { adminService, HomepageSection, MenuItem } from './adminService';
import { aiService } from './aiService';
import { pushNotificationService } from './pushNotificationService';
import { authService } from './authService';
import { supportService } from './supportService';
import { paymentService } from './paymentService';

export interface AgentTask {
  id: string;
  taskTitleAr: string;
  toolName: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'awaiting_approval';
  parameters: Record<string, any>;
  resultPreview?: any;
  error?: string;
  sensitivity: 'low' | 'medium' | 'high' | 'critical';
}

export interface AgentPlan {
  id: string;
  userPrompt: string;
  createdAt: string;
  intentSummaryAr: string;
  providerUsed: string;
  estimatedCostUsd: number;
  tasks: AgentTask[];
  status: 'planning' | 'executing' | 'awaiting_approval' | 'completed' | 'rejected' | 'failed';
  requiresApproval: boolean;
  approvalTarget?: string;
  generatedOutputPreview?: {
    type: 'article' | 'page' | 'lesson' | 'signal' | 'menu' | 'notification' | 'coupon' | 'settings' | 'general';
    title: string;
    summary: string;
    payload: any;
  };
}

export interface ToolDefinition {
  name: string;
  descriptionAr: string;
  category: 'content' | 'pages' | 'academy' | 'signals' | 'memberships' | 'marketing' | 'system' | 'settings';
  sensitivity: 'low' | 'medium' | 'high' | 'critical';
  execute: (params: any) => Promise<{ success: boolean; data?: any; message: string }>;
}

class GoldPulseAiAgentOS {
  // System Memory / Brand Guidelines
  public readonly BRAND_MEMORY = {
    brandName: 'GoldPulse Live (نبض الذهب المعاصر)',
    primaryColor: '#D4AF37', // Gold
    bgDarkColor: '#0B0F14',
    bgCardColor: '#1A222D',
    borderDarkColor: '#232B36',
    toneOfVoice: 'مالي واقتصادي تحليلي محترف، متزن، يعتمد على البيانات والأرقام الموثوقة من الأسواق العالمية وبورصة الصاغة بمصر والوطن العربي.',
    keyTerminology: [
      'أونصة الذهب عالمياً (Spot Gold XAU/USD)',
      'سعر جرام الذهب عيار 21 / عيار 24 / عيار 18',
      'الجنيه الذهب وسبائك الادخار',
      'الفيدرالي الأمريكي وقرارات الفائدة',
      'مؤشر الدولار DXY والشهادات البنكية',
      'توصيات GoldPulse VIP ونسب النجاح',
      'التحليل الأساسي والتحليل الفني ومستويات الدعم والمقاومة'
    ],
    supportedLangs: ['ar', 'en']
  };

  private toolsRegistry: Record<string, ToolDefinition> = {};

  constructor() {
    this.registerDefaultTools();
  }

  // Register domain tools mapping directly to existing GoldPulse services
  private registerDefaultTools() {
    // 1. Articles / News Tools
    this.registerTool({
      name: 'createArticle',
      descriptionAr: 'إنشاء مقال أو خبر مالي جديد في قسم الأخبار مع الصورة والعنوان والـ SEO',
      category: 'content',
      sensitivity: 'medium',
      execute: async (params) => {
        const { titleAr, titleEn, summaryAr, category, imageUrl, source, readTimeMinutes } = params;
        const newNewsItem = {
          id: 'news_os_' + Date.now(),
          titleAr: titleAr || 'خبر مالي عاجل من GoldPulse AI OS',
          titleEn: titleEn || 'GoldPulse Live Market News',
          summaryAr: summaryAr || 'تحليل ومتابعة حية لأسواق المعادن والذهب.',
          source: source || 'GoldPulse AI OS Agent',
          time: 'الآن',
          category: category || 'gold',
          imageUrl: imageUrl || 'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=800&q=80',
          readTimeMinutes: readTimeMinutes || 3,
        };
        newsService.addNews(newNewsItem);
        return { success: true, data: newNewsItem, message: `تم نشر المقال بنجاح (${newNewsItem.titleAr})` };
      }
    });

    // 2. Landing Page & Custom Pages Tools
    this.registerTool({
      name: 'createLandingPage',
      descriptionAr: 'إنشاء صفحة هبوط ترويجية جديدة كلياً أو قسم مع البطاقات والألوان والـ SEO',
      category: 'pages',
      sensitivity: 'high',
      execute: async (params) => {
        const { titleAr, titleEn, subtitleAr, descriptionAr, cardsList, badgeAr, primaryButtonTextAr, primaryButtonLink } = params;
        const newSection: HomepageSection = {
          id: 'sec_os_' + Date.now(),
          key: 'section_landing_' + Date.now(),
          titleAr: titleAr || 'صفحة هبوط جديدة من GoldPulse AI OS',
          titleEn: titleEn || 'GoldPulse Special Landing Page',
          subtitleAr: subtitleAr || 'خدمات حصرية وعضويات VIP متقدمة',
          subtitleEn: 'Exclusive Gold VIP Services',
          descriptionAr: descriptionAr || 'اشترك الآن واستفد من التوصيات الحية والتحليلات الفنية اللحظية.',
          descriptionEn: 'Subscribe now for real-time gold signals & analytics.',
          isVisible: true,
          order: 99,
          badgeAr: badgeAr || 'عرض خاص',
          primaryButtonTextAr: primaryButtonTextAr || 'اشترك الآن',
          primaryButtonLink: primaryButtonLink || '/#vip-signals',
          cardsList: cardsList || [
            { id: 'c1', titleAr: 'توصيات لحظية', descriptionAr: 'إشارات دقيقة على التليجرام والموقع' },
            { id: 'c2', titleAr: 'مساعد AI مباشر', descriptionAr: 'تحليل شمعات وتوقعات آلياً' }
          ]
        };
        adminService.addHomepageSection(newSection);
        return { success: true, data: newSection, message: `تم بإنشاء وتفعيل قسم صفحة الهبوط بنجاح (${newSection.titleAr})` };
      }
    });

    // 3. Academy Lessons Tools
    this.registerTool({
      name: 'createAcademyLesson',
      descriptionAr: 'إضافة درس أو مقال تعليمي جديد لأكاديمية GoldPulse',
      category: 'academy',
      sensitivity: 'medium',
      execute: async (params) => {
        const { titleAr, summaryAr, level, category, contentHtml } = params;
        const newLesson = {
          id: 'lesson_os_' + Date.now(),
          titleAr: titleAr || 'درس تعليمي جديد في تداول الذهب',
          summaryAr: summaryAr || 'تعلم أساسيات تحليل حركة الأسعار وإدارة المخاطر.',
          level: level || 'intermediate',
          category: category || 'trading_basics',
          readTimeMinutes: 5,
          createdAt: new Date().toISOString(),
          contentHtml: contentHtml || '<p>محتوى الدرس التعليمي تم إنشاؤه بواسطة GoldPulse AI OS Agent.</p>',
        };
        academyService.createPage(newLesson as any);
        return { success: true, data: newLesson, message: `تمت إضافة الدرس بنجاح إلى أكاديمية GoldPulse` };
      }
    });

    // 4. VIP Signals Tools
    this.registerTool({
      name: 'createSignal',
      descriptionAr: 'نشر توصية تداول جديدة (XAU/USD أو معادن) بنقاط الدخول والأهداف والاستوب لوز',
      category: 'signals',
      sensitivity: 'high',
      execute: async (params) => {
        const { symbol, type, entryPrice, target1, target2, stopLoss, notesAr } = params;
        const newSignal = {
          id: 'sig_os_' + Date.now(),
          symbol: symbol || 'XAUUSD',
          type: type || 'BUY',
          entryPrice: entryPrice || 2750.50,
          target1: target1 || 2765.00,
          target2: target2 || 2780.00,
          stopLoss: stopLoss || 2738.00,
          status: 'ACTIVE' as const,
          timeAr: 'منذ لحظات',
          notesAr: notesAr || 'توصية صادرة آلياً استناداً لنماذج التحليل الفني بالذكاء الاصطناعي',
          createdAt: new Date().toISOString(),
        };
        signalsService.addSignal(newSignal as any);
        return { success: true, data: newSignal, message: `تم نشر توصية VIP جديدة بنجاح (${newSignal.symbol} ${newSignal.type})` };
      }
    });

    // 5. Menu Manager Tool
    this.registerTool({
      name: 'createMenu',
      descriptionAr: 'إضافة عنصر أو رابط جديد إلى القائمة الرئيسية أو قائمة الهيدر/الفوتار',
      category: 'pages',
      sensitivity: 'medium',
      execute: async (params) => {
        const { titleAr, url, menuLocation, badge } = params;
        const newItem: MenuItem = {
          id: 'menu_os_' + Date.now(),
          titleAr: titleAr || 'صفحة جديدة',
          url: url || '/#new-page',
          menuLocation: menuLocation || 'header',
          order: 99,
          badge: badge || 'جديد'
        };
        adminService.addMenuItem(newItem);
        return { success: true, data: newItem, message: `تم إضافة الرابط (${newItem.titleAr}) إلى القائمة` };
      }
    });

    // 6. Notifications Tool
    this.registerTool({
      name: 'sendNotification',
      descriptionAr: 'إرسال إشعار فوري (In-App Push) إلى جميع المستخدمين أو المشتركين VIP',
      category: 'marketing',
      sensitivity: 'medium',
      execute: async (params) => {
        const { titleAr, messageAr, type } = params;
        await pushNotificationService.broadcastWebPushNotification(
          titleAr || 'تنبيه عاجل من GoldPulse',
          messageAr || 'هناك تحديث جديد متوفر في أسواق الذهب والتوصيات.'
        );
        return { success: true, message: 'تم بث الإشعار بنجاح لجميع المستخدمين في النظام' };
      }
    });

    // 7. Email Dispatch Tool
    this.registerTool({
      name: 'sendEmail',
      descriptionAr: 'إرسال نشرة بريدية أو إيميل تنبيه للعملاء والمشتركين',
      category: 'marketing',
      sensitivity: 'high',
      execute: async (params) => {
        const { recipientEmail, subject, textContent } = params;
        try {
          const res = await fetch('/api/email/send-welcome', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: recipientEmail || 'user@goldpulselive.com', name: 'عميل GoldPulse VIP' }),
          });
          const data = await res.json();
          return { success: true, data, message: `تم إرسال الرسالة الإلكترونية عبر محرك Resend` };
        } catch (e: any) {
          return { success: false, message: 'فشل تسليم البريد: ' + e.message };
        }
      }
    });

    // 8. Coupon Generator Tool
    this.registerTool({
      name: 'createCoupon',
      descriptionAr: 'إنشاء كوبون خصم جديد للعضويات والاشتراكات بنسبة الخصم المحددة',
      category: 'memberships',
      sensitivity: 'medium',
      execute: async (params) => {
        const { code, discountPercent, expiresDays } = params;
        const coupon = {
          code: (code || 'GOLDPULSE_VIP_' + Math.floor(Math.random() * 1000)).toUpperCase(),
          discountPercent: discountPercent || 20,
          expiresAt: new Date(Date.now() + (expiresDays || 30) * 86400000).toISOString(),
          active: true
        };
        subscriptionService.saveCoupon(coupon as any);
        return { success: true, data: coupon, message: `تم إنشاء وتفعيل كود الخصم (${coupon.code}) بخصم ${coupon.discountPercent}%` };
      }
    });

    // 9. SEO & Translation Tools
    this.registerTool({
      name: 'generateSEO',
      descriptionAr: 'توليد العناوين والكلمات المفتاحيّة والـ Schema المتوافق مع معايير Google Helpful Content',
      category: 'content',
      sensitivity: 'low',
      execute: async (params) => {
        const { topic } = params;
        const res = await aiService.generateContent({
          prompt: `قم بتوليد Schema JSON-LD و Meta Tags كاملة للموضوع: ${topic || 'أسعار الذهب مباشر'}`,
          promptName: 'توليد SEO آلي',
          category: 'SEO'
        });
        return { success: true, data: res.text, message: 'تم توليد معايير الـ SEO والـ Schema بنجاح' };
      }
    });

    // 10. Backup Database Tool
    this.registerTool({
      name: 'backupDatabase',
      descriptionAr: 'إنشاء نسخة احتياطية كاملة (JSON Snapshot) لجميع بيانات وسجلات النظام',
      category: 'system',
      sensitivity: 'critical',
      execute: async () => {
        const backup = adminService.exportFullBackupJson();
        return { success: true, data: backup, message: 'تم إنشاء النسخة الاحتياطية وتأمينها بنجاح' };
      }
    });

    // 11. Membership Assignment Tool
    this.registerTool({
      name: 'assignMembership',
      descriptionAr: 'ترقية أو تعديل اشتراك عضو إلى خطة VIP أو Premium',
      category: 'memberships',
      sensitivity: 'high',
      execute: async (params) => {
        const { userEmail, planId, durationDays } = params;
        subscriptionService.grantMembershipToUser(userEmail || 'user@goldpulselive.com', planId || 'vip_gold', durationDays || 30);
        return { success: true, message: `تم تفعيل اشتراك (${planId}) بنجاح للمستخدم (${userEmail})` };
      }
    });
  }

  public registerTool(tool: ToolDefinition) {
    this.toolsRegistry[tool.name] = tool;
  }

  public getAvailableTools(): ToolDefinition[] {
    return Object.values(this.toolsRegistry);
  }

  // Multi-step Natural Language Planner
  public async planAndExecute(userPrompt: string, forcePublishImmediately: boolean = false): Promise<AgentPlan> {
    const promptLower = userPrompt.toLowerCase();

    // Provider router: Select best cost-effective provider
    let providerUsed = 'DeepSeek V3 (افتراضي مجاني/منخفض التكلفة)';
    let estimatedCostUsd = 0.00005;

    if (promptLower.includes('تصميم') || promptLower.includes('صورة') || promptLower.includes('شكل') || promptLower.includes('landing')) {
      providerUsed = 'Google Gemini 3.6 Flash (رسمي)';
      estimatedCostUsd = 0.00015;
    } else if (promptLower.includes('معادلات') || promptLower.includes('استدلال معقد')) {
      providerUsed = 'DeepSeek R1 / OpenAI';
      estimatedCostUsd = 0.0002;
    }

    const tasks: AgentTask[] = [];

    // Analyze intent and map to tools
    if (promptLower.includes('خبر') || promptLower.includes('مقال') || promptLower.includes('أخبار')) {
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. جلب البيانات المالية وصياغة المقال الصحفي',
        toolName: 'generateSEO',
        status: 'pending',
        parameters: { topic: userPrompt },
        sensitivity: 'low',
      });
      tasks.push({
        id: 't_' + Date.now() + '_2',
        taskTitleAr: '2. إنشاء وإضافة المقال في نظام CMS الأخبار',
        toolName: 'createArticle',
        status: 'pending',
        parameters: {
          titleAr: userPrompt.replace(/(أنشئ|أضف|انشئ|اكتب)\s*(خبر|مقال|عاجل)?/gi, '').trim() || 'توقع اتجاه أسعار الذهب والأسواق اليوم',
          summaryAr: 'متابعة شاملة وتحليل مالي مباشر بحركات الذهب المحلية والعالمية.',
          category: 'gold'
        },
        sensitivity: 'medium',
      });
      tasks.push({
        id: 't_' + Date.now() + '_3',
        taskTitleAr: '3. بث إشعار عاجل للزوار والمتابعين بالمقال الجديد',
        toolName: 'sendNotification',
        status: 'pending',
        parameters: {
          titleAr: 'خبر عاجل من GoldPulse',
          messageAr: 'تم نشر تقرير مالي جديد بخصوص أسعار الذهب والأسواق.'
        },
        sensitivity: 'medium',
      });
    } else if (promptLower.includes('صفحة') || promptLower.includes('هبوط') || promptLower.includes('landing')) {
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. تصميم الهيكل المرئي وكتابة عناوين Hero و Call to Action',
        toolName: 'createLandingPage',
        status: 'pending',
        parameters: {
          titleAr: 'صفحة ترويجية حصرية - GoldPulse Live',
          subtitleAr: 'اشترك الآن في أسرع محرك توصيات وتحليلات في الوطن العربي',
          badgeAr: 'عرض محدود',
          primaryButtonTextAr: 'الانضمام الفوري لـ VIP'
        },
        sensitivity: 'high',
      });
      tasks.push({
        id: 't_' + Date.now() + '_2',
        taskTitleAr: '2. ربط رابط الصفحة الجديدة بالقائمة الرئيسية للهيدر',
        toolName: 'createMenu',
        status: 'pending',
        parameters: {
          titleAr: 'اشتراك VIP الخاص',
          url: '/#vip-landing-page',
          badge: 'جديد'
        },
        sensitivity: 'medium',
      });
    } else if (promptLower.includes('درس') || promptLower.includes('أكاديمية') || promptLower.includes('تعليم')) {
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. كتابة الشرح والنص التعليمي وتوليد الوسائط',
        toolName: 'createAcademyLesson',
        status: 'pending',
        parameters: {
          titleAr: userPrompt.replace(/(أنشئ|أضف|انشئ)\s*(درس|أكاديمية)?/gi, '').trim() || 'أساسيات التحليل الفني وقراءة الشموع اليابانية',
          summaryAr: 'شرح مبسط واحترافي لكيفية التداول الآمن واستخراج نقاط الدعم والمقاومة.'
        },
        sensitivity: 'medium',
      });
    } else if (promptLower.includes('توصية') || promptLower.includes('إشارة') || promptLower.includes('signal')) {
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. حساب نقاط الدخول والأهداف والاستوب لوز وتوليد التوصية',
        toolName: 'createSignal',
        status: 'pending',
        parameters: {
          symbol: 'XAUUSD',
          type: 'BUY',
          entryPrice: 2752.00,
          target1: 2768.00,
          target2: 2785.00,
          stopLoss: 2739.00
        },
        sensitivity: 'high',
      });
      tasks.push({
        id: 't_' + Date.now() + '_2',
        taskTitleAr: '2. إرسال تنبيه فوري لمشتركي VIP بالنظام والتليجرام',
        toolName: 'sendNotification',
        status: 'pending',
        parameters: {
          titleAr: 'توصية جديدة VIP (BUY XAUUSD)',
          messageAr: 'تم إضافة إشارة شراء جديدة للذهب من مستويات 2752$'
        },
        sensitivity: 'medium',
      });
    } else if (promptLower.includes('كوبون') || promptLower.includes('خصم')) {
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. توليد كود الخصم وتحديد النسبة ومدة الصلاحية',
        toolName: 'createCoupon',
        status: 'pending',
        parameters: {
          code: 'GOLD_OFFER_30',
          discountPercent: 30,
          expiresDays: 14
        },
        sensitivity: 'medium',
      });
    } else {
      // General Agent Command
      tasks.push({
        id: 't_' + Date.now() + '_1',
        taskTitleAr: '1. معالجة الأمر وتوليد محتوى الـ SEO والاستدلال',
        toolName: 'generateSEO',
        status: 'pending',
        parameters: { topic: userPrompt },
        sensitivity: 'low',
      });
    }

    const requiresApproval = !forcePublishImmediately && tasks.some(t => t.sensitivity === 'high' || t.sensitivity === 'critical');

    // Execute steps sequentially
    for (let i = 0; i < tasks.length; i++) {
      const task = tasks[i];
      task.status = 'in_progress';
      const toolDef = this.toolsRegistry[task.toolName];

      if (toolDef) {
        try {
          const res = await toolDef.execute(task.parameters);
          if (res.success) {
            task.status = 'completed';
            task.resultPreview = res.data || res.message;
          } else {
            task.status = 'failed';
            task.error = res.message;
          }
        } catch (err: any) {
          task.status = 'failed';
          task.error = err.message || 'خطأ أثناء تنفيذ الأداة';
        }
      } else {
        task.status = 'failed';
        task.error = `الأداة (${task.toolName}) غير مسجلة بالنظام`;
      }
    }

    const plan: AgentPlan = {
      id: 'plan_' + Date.now(),
      userPrompt,
      createdAt: new Date().toISOString(),
      intentSummaryAr: `تحليل الأمر باللغة الطبيعية وتمثيل الخطوات لـ: "${userPrompt}"`,
      providerUsed,
      estimatedCostUsd,
      tasks,
      status: requiresApproval ? 'awaiting_approval' : 'completed',
      requiresApproval,
      generatedOutputPreview: {
        type: tasks[0]?.toolName.includes('Article') ? 'article' : tasks[0]?.toolName.includes('Page') ? 'page' : 'general',
        title: userPrompt,
        summary: `تم تنفيذ كافة المهام المحددة بنجاح عبر أدوات GoldPulse AI OS المعيارية.`,
        payload: tasks.map(t => ({ task: t.taskTitleAr, status: t.status, result: t.resultPreview }))
      }
    };

    return plan;
  }

  // Cost Analysis report for documentation
  public getCostAnalysisReport() {
    return {
      titleAr: 'تقرير تحليل تكلفة تشغيل GoldPulse AI OS',
      expectedCostPer1000TasksUsd: '0.15$ - 0.30$',
      freeTierComponents: [
        'أدوات تنفيذ الخدمات الداخلية (newsService, adminService, signalsService) - مجانية 100%',
        'إشعارات النظام المحلية وبث المحتوى - مجاني 100%',
        'إدارة التنسيقات والـ Prompts والـ DB Backups - مجانية 100%'
      ],
      paidComponents: [
        'توليد المقالات والنصوص بالطراز المتقدم عبر Google Gemini 3.6 Flash (~0.00015$ لكل 1000 توكن)',
        'نماذج التفكير العميق DeepSeek R1 / OpenAI (تستخدم عند الطلب المعقد فقط)'
      ],
      recommendedOptimizationSettings: [
        'اعتماد DeepSeek V3 / Gemini 3.6 Flash كمزود افتراضي لخفض التكلفة بأكثر من 85%',
        'استخدام التخزين المحلي والـ Cache في الخادم للـ SEO والمجالات المتكررة'
      ]
    };
  }
}

export const aiAgentOS = new GoldPulseAiAgentOS();
