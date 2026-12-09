import { ToolDefinition, UserRole } from '../types';
import { newsService } from '../../services/newsService';
import { academyService } from '../../services/academyService';
import { signalsService } from '../../services/signalsService';
import { subscriptionService } from '../../services/subscriptionService';
import { adminService, HomepageSection, MenuItem } from '../../services/adminService';
import { pushNotificationService } from '../../services/pushNotificationService';
import { aiService } from '../../services/aiService';

export class ToolRegistry {
  private registry: Map<string, ToolDefinition> = new Map();

  constructor() {
    this.registerBuiltInTools();
  }

  public registerTool(tool: ToolDefinition) {
    this.registry.set(tool.name, tool);
  }

  public getTool(name: string): ToolDefinition | undefined {
    return this.registry.get(name);
  }

  public getAllTools(): ToolDefinition[] {
    return Array.from(this.registry.values());
  }

  private registerBuiltInTools() {
    // 1. News CMS Tool
    this.registerTool({
      name: 'createArticle',
      descriptionAr: 'إنشاء خبر أو مقال مالي متكامل بدعم اللغتين مع الصور ومعايير الـ SEO وسجل التعديلات والـ Preview',
      descriptionEn: 'Create dual-language financial news or market analysis article with image, SEO, version history & preview',
      category: 'content',
      sensitivity: 'medium',
      requiredRole: 'editor',
      execute: async (params) => {
        const titleAr = params.titleAr || 'خبر عاجل من أسواق الذهب والمعادن';
        const titleEn = params.titleEn || 'Breaking Gold Market & Economic News';
        const summaryAr = params.summaryAr || 'تحليل ومتابعة حية لأسعار الذهب، البنك الفيدرالي وبورصة الصاغة العالمية.';
        const summaryEn = params.summaryEn || 'Real-time analysis and live coverage of global spot gold movements.';
        const contentAr = params.contentAr || `<p>${summaryAr}</p><p>أظهرت أحدث البيانات المباشرة الصادرة عن بورصة الذهب والمعادن تحركات ملحوظة في أسعار الأونصة بالدولار والجنيه.</p>`;
        const contentEn = params.contentEn || `<p>${summaryEn}</p><p>Latest market data reveals significant price action across global gold spot benchmarks.</p>`;

        const item = newsService.addNews({
          titleAr,
          titleEn,
          summaryAr,
          summaryEn,
          contentAr,
          contentEn,
          source: params.source || 'GoldPulse AI OS',
          sourceType: 'ai_generated',
          status: 'ai_generated',
          category: params.category || 'gold',
          imageUrl: params.imageUrl || 'https://images.unsplash.com/photo-1610375461246-83df859d849d?auto=format&fit=crop&w=800&q=80',
          readTimeMinutes: params.readTimeMinutes || 3,
          author: 'GoldPulse AI OS Engine',
          authorRole: 'AI Financial Editor'
        }, 'GoldPulse AI OS');

        return {
          success: true,
          data: {
            ...item,
            cmsId: item.id,
            previewUrl: `/preview/news/${item.slugAr}`,
            liveUrl: `/news/${item.slugAr}`
          },
          message: `تم إنشاء وتحليل المقال بنجاح مع القوالب المزدوجة المعربة والمترجمة (ID: ${item.id})`
        };
      }
    });

    // 2. Landing Page Builder Tool
    this.registerTool({
      name: 'createLandingPage',
      descriptionAr: 'إنشاء وتصميم قسم جديد أو صفحة هبوط ترويجية مخصصة',
      descriptionEn: 'Create custom landing page section or marketing block',
      category: 'pages',
      sensitivity: 'high',
      requiredRole: 'publisher',
      execute: async (params) => {
        const section: HomepageSection = {
          id: 'sec_os_' + Date.now(),
          key: 'section_' + Date.now(),
          titleAr: params.titleAr || 'صفحة ترويجية جديدة',
          titleEn: params.titleEn || 'New Landing Section',
          subtitleAr: params.subtitleAr || 'خدمات ومميزات منصة GoldPulse',
          subtitleEn: 'GoldPulse Services & Features',
          descriptionAr: params.descriptionAr || 'استكشف التحليلات والأدوات المتاحة.',
          descriptionEn: 'Explore real-time analysis and tools.',
          isVisible: true,
          order: 99,
          badgeAr: params.badgeAr || 'قسم جديد',
          primaryButtonTextAr: params.primaryButtonTextAr || 'الانضمام الآن',
          primaryButtonLink: params.primaryButtonLink || '/#vip-signals'
        };
        adminService.addHomepageSection(section);
        return { success: true, data: section, message: `تم بإنشاء وتفعيل قسم صفحة الهبوط بنجاح (${section.titleAr})` };
      }
    });

    // 3. Academy Tool
    this.registerTool({
      name: 'createAcademyLesson',
      descriptionAr: 'إضافة درس تعليمي احترافي لأكاديمية GoldPulse',
      descriptionEn: 'Add new educational lesson to GoldPulse Academy',
      category: 'academy',
      sensitivity: 'medium',
      requiredRole: 'editor',
      execute: async (params) => {
        const lesson = {
          id: 'lesson_' + Date.now(),
          titleAr: params.titleAr || 'درس جديد في تداول الذهب',
          summaryAr: params.summaryAr || 'شرح التداول وإدارة المخاطر.',
          level: params.level || 'intermediate',
          category: params.category || 'trading_basics',
          readTimeMinutes: 5,
          createdAt: new Date().toISOString(),
          contentHtml: params.contentHtml || '<p>محتوى تعليمي بواسطة GoldPulse AI OS</p>'
        };
        academyService.createPage(lesson as any);
        return { success: true, data: lesson, message: 'تمت إضافة الدرس إلى الأكاديمية بنجاح' };
      }
    });

    // 4. VIP Signal Tool
    this.registerTool({
      name: 'createSignal',
      descriptionAr: 'نشر إشارة تداول حية (VIP Signal) مع نقاط الدخول والأهداف',
      descriptionEn: 'Publish live trading signal with entry, TP, and SL',
      category: 'signals',
      sensitivity: 'high',
      requiredRole: 'publisher',
      execute: async (params) => {
        const signal = {
          id: 'sig_' + Date.now(),
          symbol: params.symbol || 'XAUUSD',
          type: params.type || 'BUY',
          entryPrice: params.entryPrice || 2750.00,
          target1: params.target1 || 2765.00,
          target2: params.target2 || 2780.00,
          stopLoss: params.stopLoss || 2738.00,
          status: 'ACTIVE' as const,
          timeAr: 'منذ لحظات',
          notesAr: params.notesAr || 'توصية صادرة عن محرك AI OS',
          createdAt: new Date().toISOString()
        };
        signalsService.addSignal(signal as any);
        return { success: true, data: signal, message: `تم نشر التوصية (${signal.symbol} ${signal.type}) بنجاح` };
      }
    });

    // 5. Menu Tool
    this.registerTool({
      name: 'createMenu',
      descriptionAr: 'إضافة رابط أو قائمة تنقل جديدة للهيدر أو الفوتر',
      descriptionEn: 'Add menu link to header or footer navigation',
      category: 'pages',
      sensitivity: 'medium',
      requiredRole: 'editor',
      execute: async (params) => {
        const item: MenuItem = {
          id: 'menu_' + Date.now(),
          titleAr: params.titleAr || 'رابط جديد',
          url: params.url || '/#new-link',
          menuLocation: params.menuLocation || 'header',
          order: 99,
          badge: params.badge || 'جديد'
        };
        adminService.addMenuItem(item);
        return { success: true, data: item, message: `تم إضافة الرابط (${item.titleAr}) للقائمة` };
      }
    });

    // 6. Push Notification Tool
    this.registerTool({
      name: 'sendNotification',
      descriptionAr: 'بث إشعار فوري (In-App Push Notification) لكافة المستخدمين',
      descriptionEn: 'Broadcast in-app push notification to all users',
      category: 'marketing',
      sensitivity: 'medium',
      requiredRole: 'publisher',
      execute: async (params) => {
        await pushNotificationService.broadcastWebPushNotification(
          params.titleAr || 'تنبيه عاجل من GoldPulse',
          params.messageAr || 'تحديث جديد في الأسعار والتوصيات.'
        );
        return { success: true, message: 'تم بث الإشعار الفوري بنجاح' };
      }
    });

    // 7. Coupon Generator Tool
    this.registerTool({
      name: 'createCoupon',
      descriptionAr: 'إنشاء وتفعيل كود خصم جديد لخطط العضويات والاشتراكات',
      descriptionEn: 'Generate discount coupon code for subscriptions',
      category: 'memberships',
      sensitivity: 'medium',
      requiredRole: 'editor',
      execute: async (params) => {
        const coupon = {
          code: (params.code || 'GOLD_OFFER_' + Math.floor(Math.random() * 1000)).toUpperCase(),
          discountPercent: params.discountPercent || 25,
          expiresAt: new Date(Date.now() + (params.expiresDays || 30) * 86400000).toISOString(),
          active: true
        };
        subscriptionService.saveCoupon(coupon);
        return { success: true, data: coupon, message: `تم إنشاء كود الخصم (${coupon.code}) بنجاح` };
      }
    });

    // 8. SEO Generator Tool
    this.registerTool({
      name: 'generateSEO',
      descriptionAr: 'توليد العناوين والـ Schema وبطاقات المشاركة المتوافقة مع Google',
      descriptionEn: 'Generate SEO Meta, Schema JSON-LD and OpenGraph tags',
      category: 'seo',
      sensitivity: 'low',
      requiredRole: 'editor',
      execute: async (params) => {
        const text = await aiService.generateContent({
          prompt: `Generate JSON-LD Schema & OpenGraph Meta tags for topic: ${params.topic}`,
          promptName: 'SEO Tool',
          category: 'SEO'
        });
        return { success: true, data: text.text, message: 'تم توليد حزمة الـ SEO والـ Schema بنجاح' };
      }
    });

    // 9. Database Backup Tool
    this.registerTool({
      name: 'backupDatabase',
      descriptionAr: 'تصدير نسخة احتياطية كاملة (JSON Snapshot) لجميع إعدادات ومحتويات الموقع',
      descriptionEn: 'Full JSON backup export of all CMS and site configuration',
      category: 'system',
      sensitivity: 'critical',
      requiredRole: 'administrator',
      execute: async () => {
        const backup = adminService.exportFullBackupJson();
        return { success: true, data: backup, message: 'تم إنشاء نسخة احتياطية وتأمين البيانات بنجاح' };
      }
    });
  }
}

export const toolRegistry = new ToolRegistry();
