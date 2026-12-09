import { TechnicalAnalysis } from '../types';

export class AnalysisService {
  private analyses: TechnicalAnalysis[] = [
    {
      id: 'ta-1',
      titleAr: 'تحليل الذهب اليومي: استهداف القمة التاريخية 2750$ بشرط الثبات فوق الدعم 2700$',
      asset: 'XAU/USD',
      author: 'د. طارق المالكي',
      authorRole: 'كبير محللي أسواق المعادن',
      authorAvatar: '',
      direction: 'BULLISH',
      confidenceScore: 94,
      currentPrice: 2724.85,
      target1: 2740.00,
      target2: 2755.00,
      supportLevel: 2700.00,
      resistanceLevel: 2735.00,
      timeframe: '4H / Daily',
      createdAt: 'اليوم، 10:30 ص',
      notesAr: 'ما يزال الاتجاه العام للذهب صاعداً بامتياز بفضل المتوسطات المتحركة EMA 50 و EMA 200. أي هبوط لمستويات 2710 يُعد فرصة شراء ممتازة.',
      chartImageUrl: 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?auto=format&fit=crop&w=800&q=80',
    },
    {
      id: 'ta-2',
      titleAr: 'تحليل الفضة XAG/USD: نموذج الماسة الشرائي يفتح الطريق لنحو 33.50 دولار',
      asset: 'XAG/USD',
      author: 'مهندس أحمد مصطفى',
      authorRole: 'محلل فني أول',
      authorAvatar: '',
      direction: 'BULLISH',
      confidenceScore: 89,
      currentPrice: 31.85,
      target1: 32.50,
      target2: 33.20,
      supportLevel: 31.20,
      resistanceLevel: 32.30,
      timeframe: 'Daily',
      createdAt: 'اليوم، 09:15 ص',
      notesAr: 'الفضة تستفيد من عودة الزخم للقطاع الصناعي العالمي وانخفاض المخزونات بأسواق لندن.',
      chartImageUrl: 'https://images.unsplash.com/photo-1642543492481-44e81e3914a7?auto=format&fit=crop&w=800&q=80',
    },
  ];

  public getAnalyses(): TechnicalAnalysis[] {
    return this.analyses;
  }
}

export const analysisService = new AnalysisService();
