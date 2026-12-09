import { ProviderConfig } from '../types';

export const AI_OS_CONFIG = {
  systemName: 'GoldPulse AI OS',
  version: '2.0.0-PROD',
  defaultUserRole: 'administrator' as const,
  autoApproveLowSensitivity: true,
  requireApprovalForHighSensitivity: true,
  brand: {
    nameAr: 'GoldPulse Live (نبض الذهب)',
    nameEn: 'GoldPulse Live',
    primaryColor: '#D4AF37',
    secondaryColor: '#AA7C11',
    darkBg: '#0B0F14',
    cardBg: '#1A222D',
    border: '#232B36',
    toneAr: 'مالي واقتصادي تحليلي محترف، متزن، يعتمد على البيانات الموثوقة من بورصات الذهب العالمية وبورصة الصاغة بمصر والخليج.',
    toneEn: 'Professional financial and economic analytical tone, accurate and data-driven based on global gold spot prices & regional bullion markets.',
    keyTermsAr: [
      'أونصة الذهب عالمياً (XAU/USD)',
      'عيار 24 / عيار 21 / عيار 18',
      'الجنيه الذهب والسبائك',
      'الفيدرالي الأمريكي وسعر الفائدة',
      'توصيات GoldPulse VIP الحية',
      'التحليل الأساسي والفني'
    ]
  }
};

export const DEFAULT_PROVIDERS: ProviderConfig[] = [
  {
    id: 'deepseek_v3',
    name: 'DeepSeek V3 (Fast & Low Cost)',
    costPer1000TokensUsd: 0.00005,
    isAvailable: true,
    priority: 1
  },
  {
    id: 'gemini_flash',
    name: 'Google Gemini 3.6 Flash (Official Native)',
    costPer1000TokensUsd: 0.00015,
    isAvailable: true,
    priority: 2
  },
  {
    id: 'deepseek_r1',
    name: 'DeepSeek R1 (Reasoning)',
    costPer1000TokensUsd: 0.0002,
    isAvailable: true,
    priority: 3
  },
  {
    id: 'gemini_pro',
    name: 'Google Gemini 1.5 Pro',
    costPer1000TokensUsd: 0.0005,
    isAvailable: true,
    priority: 4
  }
];
