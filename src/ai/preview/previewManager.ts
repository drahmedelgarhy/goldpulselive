import { PreviewResult, AgentTask } from '../types';

export class PreviewManager {
  public generatePreview(prompt: string, tasks: AgentTask[]): PreviewResult {
    const databaseChanges: PreviewResult['databaseChanges'] = [];
    const affectedSections: string[] = [];
    const notificationsToBroadCast: PreviewResult['notificationsToBroadCast'] = [];

    tasks.forEach(t => {
      if (t.toolName.includes('Article') || t.toolName.includes('News')) {
        affectedSections.push('قسم الأخبار والتقارير المالية (News CMS)');
        databaseChanges.push({
          entity: 'NewsItem',
          action: 'CREATE',
          details: t.parameters
        });
      } else if (t.toolName.includes('LandingPage') || t.toolName.includes('Section')) {
        affectedSections.push('تصميم وتخطيط الصفحة الرئيسية (Homepage Sections)');
        databaseChanges.push({
          entity: 'HomepageSection',
          action: 'CREATE',
          details: t.parameters
        });
      } else if (t.toolName.includes('Signal')) {
        affectedSections.push('لوحة إشارات وتوصيات التداول');
        databaseChanges.push({
          entity: 'TradingSignal',
          action: 'CREATE',
          details: t.parameters
        });
        notificationsToBroadCast.push({
          channel: 'push',
          recipient: 'VIP Members',
          title: 'توصية تداول جديدة',
          body: `إشارة شراء/بيع جديدة لمعدن الذهب (${t.parameters.symbol || 'XAUUSD'})`
        });
      } else if (t.toolName.includes('Notification')) {
        notificationsToBroadCast.push({
          channel: 'in_app',
          recipient: 'All Users',
          title: t.parameters.titleAr || 'تنبيه عاجل',
          body: t.parameters.messageAr || 'تحديث جديد من GoldPulse Live'
        });
      }
    });

    return {
      summaryAr: `سيقوم النظام بتنفيذ ${tasks.length} مهام رئيسية تؤثر على: ${affectedSections.join(', ') || 'مكونات النظام المباشرة'}.`,
      affectedSections,
      databaseChanges,
      notificationsToBroadCast,
      seoMetaPreview: {
        title: prompt,
        canonicalUrl: 'https://goldpulselive.com/#preview',
        ogImage: 'https://images.unsplash.com/photo-1610375461246-83df859d849d'
      }
    };
  }
}

export const previewManager = new PreviewManager();
