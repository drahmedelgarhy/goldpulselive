import React, { useState, useEffect } from 'react';
import {
  Building2,
  TrendingUp,
  TrendingDown,
  Search,
  ChevronLeft,
  RefreshCw,
  BarChart2,
  Cpu,
  Zap,
  Car,
  Landmark,
  Activity,
  ShoppingBag,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { DetailedMarketAsset } from '../../data/marketsData';
import { marketDataService, StocksDataResponse } from '../../services/marketDataService';
import { useMarketData } from '../../providers/MarketDataProvider';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';
import { InContentNativeAd } from '../ads/InContentNativeAd';

interface StocksLandingPageProps {
  assets?: DetailedMarketAsset[];
  onSelectAsset: (assetId: string) => void;
  onNavigateHome?: () => void;
  onNavigateTab?: (tabId: string, slug?: string) => void;
}

export interface StockCompany {
  id: string;
  ticker: string;
  nameAr: string;
  nameEn: string;
  categoryKey: 'tech' | 'ai' | 'ev' | 'banking' | 'energy' | 'health' | 'retail';
  categoryAr: string;
  logo: string;
  price: number;
  changePercent: number;
  marketCap: string;
  exchange: string;
  tvSymbol: string;
  foundedYear: number;
  founder: string;
  ceo: string;
  employees: string;
  sector: string;
  industry: string;
  peRatio: string;
  dividendYield: string;
  week52High: string;
  week52Low: string;
  desc: string;
}

export const STOCKS_CATEGORIES = [
  { key: 'all', nameAr: 'كل القطاعات', icon: Building2 },
  { key: 'tech', nameAr: 'التكنولوجيا', icon: Cpu },
  { key: 'ai', nameAr: 'الذكاء الاصطناعي', icon: Zap },
  { key: 'ev', nameAr: 'السيارات الكهربائية', icon: Car },
  { key: 'banking', nameAr: 'البنوك والمالية', icon: Landmark },
  { key: 'energy', nameAr: 'الطاقة', icon: FlameIcon },
  { key: 'health', nameAr: 'الرعاية الصحية', icon: Activity },
  { key: 'retail', nameAr: 'التجزئة والمستهلكين', icon: ShoppingBag },
] as const;

function FlameIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg {...props} fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343A7.975 7.975 0 0120 13a7.975 7.975 0 01-2.343 5.657z" />
    </svg>
  );
}

export const ALL_STOCKS_FULL: StockCompany[] = [
  // 1. TECHNOLOGY (التكنولوجيا)
  {
    id: 'aapl',
    ticker: 'AAPL',
    nameAr: 'أبل',
    nameEn: 'Apple Inc.',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/apple.com',
    price: 232.50,
    changePercent: 0.85,
    marketCap: '$3.55T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:AAPL',
    foundedYear: 1976,
    founder: 'ستيف جوبز، ستيف فوزنياك',
    ceo: 'تيم كوك (Tim Cook)',
    employees: '164,000+',
    sector: 'التكنولوجيا الاستهلاكية',
    industry: 'الأجهزة الإلكترونية والبرمجيات',
    peRatio: '33.8',
    dividendYield: '0.42%',
    week52High: '$237.23',
    week52Low: '$164.08',
    desc: 'الشركة الرائدة عالمياً في صناعة الآيفون، أجهزة الماك، منظومة الخدمات والاشتراكات البرمجية.'
  },
  {
    id: 'msft',
    ticker: 'MSFT',
    nameAr: 'مايكروسوفت',
    nameEn: 'Microsoft Corporation',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/microsoft.com',
    price: 428.10,
    changePercent: 1.42,
    marketCap: '$3.18T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:MSFT',
    foundedYear: 1975,
    founder: 'بيل جيتس، بول ألين',
    ceo: 'ساتيا ناديللا (Satya Nadella)',
    employees: '221,000+',
    sector: 'البرمجيات والحوسبة السحابية',
    industry: 'الأنظمة والذكاء الاصطناعي Azure',
    peRatio: '34.2',
    dividendYield: '0.72%',
    week52High: '$468.35',
    week52Low: '$309.45',
    desc: 'عملاق البرمجيات والحوسبة السحابية والشريك الاستراتيجي الأول لـ OpenAI.'
  },
  {
    id: 'googl',
    ticker: 'GOOGL',
    nameAr: 'ألفابت (جوجل)',
    nameEn: 'Alphabet Inc. (Google)',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/google.com',
    price: 182.40,
    changePercent: 2.15,
    marketCap: '$2.25T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:GOOGL',
    foundedYear: 1998,
    founder: 'لاري بيج، سيرجي برين',
    ceo: 'سوندار بيتشاي (Sundar Pichai)',
    employees: '182,000+',
    sector: 'الإعلام الرقمي والتكنولوجيا',
    industry: 'محركات البحث والإعلانات الذكية',
    peRatio: '24.5',
    dividendYield: '0.44%',
    week52High: '$193.31',
    week52Low: '$120.21',
    desc: 'المالكة لمحرك البحث الأول عالمياً جوجل، يوتيوب، ونماذج الذكاء الاصطناعي Gemini.'
  },
  {
    id: 'meta',
    ticker: 'META',
    nameAr: 'ميتا (فيسبوك)',
    nameEn: 'Meta Platforms Inc.',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/meta.com',
    price: 585.30,
    changePercent: 3.20,
    marketCap: '$1.48T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:META',
    foundedYear: 2004,
    founder: 'مارك زوكربيرج',
    ceo: 'مارك زوكربيرج (Mark Zuckerberg)',
    employees: '67,000+',
    sector: 'شبكات التواصل الاجتماعي والذكاء الاصطناعي',
    industry: 'منصات التواصل والإعلانات',
    peRatio: '28.1',
    dividendYield: '0.34%',
    week52High: '$602.95',
    week52Low: '$279.40',
    desc: 'عملاق التواصل الاجتماعي المالك لإنستغرام، واتساب، فيسبوك، ونماذج Llama الذكية.'
  },
  {
    id: 'intc',
    ticker: 'INTC',
    nameAr: 'إنتل',
    nameEn: 'Intel Corporation',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/intel.com',
    price: 24.80,
    changePercent: -1.20,
    marketCap: '$106B',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:INTC',
    foundedYear: 1968,
    founder: 'روبرت نويس، جوردون مور',
    ceo: 'بات جيلسينجر (Pat Gelsinger)',
    employees: '124,000+',
    sector: 'أشباه الموصلات',
    industry: 'تصنيع معالجات الكمبيوتر',
    peRatio: '22.4',
    dividendYield: '0.00%',
    week52High: '$51.28',
    week52Low: '$18.51',
    desc: 'إحدى أعرق شركات أشباه الموصلات وتصنيع معالجات أجهزة الكمبيوتر والمسبوكات.'
  },
  {
    id: 'nflx',
    ticker: 'NFLX',
    nameAr: 'نتفليكس',
    nameEn: 'Netflix Inc.',
    categoryKey: 'tech',
    categoryAr: 'التكنولوجيا',
    logo: 'https://logo.clearbit.com/netflix.com',
    price: 760.50,
    changePercent: 1.80,
    marketCap: '$328B',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:NFLX',
    foundedYear: 1997,
    founder: 'ريد هاستينغز، مارك راندولف',
    ceo: 'تيد ساراندوس وجريج بيترز',
    employees: '13,000+',
    sector: 'الترفيه والإعلام الرقمي',
    industry: 'خدمات البث التلفزيوني عبر الإنترنت',
    peRatio: '41.5',
    dividendYield: '0.00%',
    week52High: '$773.00',
    week52Low: '$378.00',
    desc: 'منصة البث الترفيهي التلفزيوني الرائدة عالمياً بأكثر من 280 مليون مشترك.'
  },

  // 2. ARTIFICIAL INTELLIGENCE (الذكاء الاصطناعي)
  {
    id: 'nvda',
    ticker: 'NVDA',
    nameAr: 'نيفيديا',
    nameEn: 'Nvidia Corporation',
    categoryKey: 'ai',
    categoryAr: 'الذكاء الاصطناعي',
    logo: 'https://logo.clearbit.com/nvidia.com',
    price: 142.80,
    changePercent: 2.99,
    marketCap: '$3.52T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:NVDA',
    foundedYear: 1993,
    founder: 'جينسن هوانغ، كريس مالاتشوفسكي',
    ceo: 'جينسن هوانغ (Jensen Huang)',
    employees: '29,600+',
    sector: 'أشباه الموصلات والذكاء الاصطناعي',
    industry: 'معالجات الجرافيك ومراكز البيانات',
    peRatio: '58.4',
    dividendYield: '0.03%',
    week52High: '$149.77',
    week52Low: '$39.23',
    desc: 'الملك المتوج لشركات رقائق الذكاء الاصطناعي الحاضن لمعالجات H100 و Blackwell.'
  },
  {
    id: 'amd',
    ticker: 'AMD',
    nameAr: 'أي إم دي',
    nameEn: 'Advanced Micro Devices',
    categoryKey: 'ai',
    categoryAr: 'الذكاء الاصطناعي',
    logo: 'https://logo.clearbit.com/amd.com',
    price: 138.20,
    changePercent: 1.95,
    marketCap: '$223B',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:AMD',
    foundedYear: 1969,
    founder: 'جيري ساندرز',
    ceo: 'د. ليزا سو (Dr. Lisa Su)',
    employees: '26,000+',
    sector: 'أشباه الموصلات',
    industry: 'معالجات الذكاء الاصطناعي MI300',
    peRatio: '112.0',
    dividendYield: '0.00%',
    week52High: '$227.30',
    week52Low: '$93.11',
    desc: 'المنافس المباشر الأقوى لرقائق الذكاء الاصطناعي ومعالجات الكمبيوتر الخارقة.'
  },
  {
    id: 'pltr',
    ticker: 'PLTR',
    nameAr: 'بالانتير',
    nameEn: 'Palantir Technologies Inc.',
    categoryKey: 'ai',
    categoryAr: 'الذكاء الاصطناعي',
    logo: 'https://logo.clearbit.com/palantir.com',
    price: 61.40,
    changePercent: 5.80,
    marketCap: '$138B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:PLTR',
    foundedYear: 2003,
    founder: 'بيتر ثيل، أليكس كارب',
    ceo: 'أليكس كارب (Alex Karp)',
    employees: '3,800+',
    sector: 'تحليل البيانات والبرمجيات العسكرية',
    industry: 'منصات AIP للذكاء الاصطناعي للمؤسسات',
    peRatio: '118.2',
    dividendYield: '0.00%',
    week52High: '$66.00',
    week52Low: '$15.57',
    desc: 'منصة البرمجيات الأمنية والذكاء الاصطناعي للمؤسسات الحكومية والشركات الكبرى.'
  },
  {
    id: 'smci',
    ticker: 'SMCI',
    nameAr: 'سوبر مايكرو',
    nameEn: 'Super Micro Computer Inc.',
    categoryKey: 'ai',
    categoryAr: 'الذكاء الاصطناعي',
    logo: 'https://logo.clearbit.com/supermicro.com',
    price: 32.50,
    changePercent: 8.40,
    marketCap: '$19.2B',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:SMCI',
    foundedYear: 1993,
    founder: 'شارل ليانغ',
    ceo: 'شارل ليانغ (Charles Liang)',
    employees: '5,000+',
    sector: 'خوادم مراكز البيانات',
    industry: 'بنية التبريد السائل لمراكز الذكاء الاصطناعي',
    peRatio: '14.2',
    dividendYield: '0.00%',
    week52High: '$122.90',
    week52Low: '$17.25',
    desc: 'مزود حلول التبريد والخوادم فائقة الأداء لمراكز بيانات الذكاء الاصطناعي.'
  },

  // 3. ELECTRIC VEHICLES (السيارات الكهربائية)
  {
    id: 'tsla',
    ticker: 'TSLA',
    nameAr: 'تسلا',
    nameEn: 'Tesla Inc.',
    categoryKey: 'ev',
    categoryAr: 'السيارات الكهربائية',
    logo: 'https://logo.clearbit.com/tesla.com',
    price: 342.10,
    changePercent: 4.85,
    marketCap: '$1.09T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:TSLA',
    foundedYear: 2003,
    founder: 'إيلون ماسك، مارتن إيبرهارد',
    ceo: 'إيلون ماسك (Elon Musk)',
    employees: '140,000+',
    sector: 'السيارات والطاقة النظيفة',
    industry: 'السيارات الكهربائية والروبوتات FSD',
    peRatio: '92.4',
    dividendYield: '0.00%',
    week52High: '$358.64',
    week52Low: '$138.80',
    desc: 'الأيقونة العالمية في صناعة السيارات الكهربائية، القيادة الذاتية FSD، والروبوتات.'
  },
  {
    id: 'rivn',
    ticker: 'RIVN',
    nameAr: 'ريفيان',
    nameEn: 'Rivian Automotive Inc.',
    categoryKey: 'ev',
    categoryAr: 'السيارات الكهربائية',
    logo: 'https://logo.clearbit.com/rivian.com',
    price: 11.80,
    changePercent: -2.10,
    marketCap: '$11.8B',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:RIVN',
    foundedYear: 2009,
    founder: 'آر جاي سكارينج',
    ceo: 'RJ Scaringe',
    employees: '16,000+',
    sector: 'السيارات الكهربائية',
    industry: 'شاحنات ومغامرات R1T و R2',
    peRatio: 'N/A',
    dividendYield: '0.00%',
    week52High: '$24.60',
    week52Low: '$8.26',
    desc: 'صانعة شاحنات ومغامرات دفع رباعي كهربائية مدعومة من فولكس فاجن وأمازون.'
  },

  // 4. BANKING & FINANCE (البنوك والمالية)
  {
    id: 'jpm',
    ticker: 'JPM',
    nameAr: 'جي بي مورجان',
    nameEn: 'JPMorgan Chase & Co.',
    categoryKey: 'banking',
    categoryAr: 'البنوك والمالية',
    logo: 'https://logo.clearbit.com/jpmorganchase.com',
    price: 242.80,
    changePercent: 1.12,
    marketCap: '$688B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:JPM',
    foundedYear: 1799,
    founder: 'جون بيربونت مورجان',
    ceo: 'جيمي ديمون (Jamie Dimon)',
    employees: '309,000+',
    sector: 'الخدمات المصرفية والاستثمارية',
    industry: 'إدارة الثروات والتمويل المالي',
    peRatio: '12.8',
    dividendYield: '2.05%',
    week52High: '$248.10',
    week52Low: '$165.20',
    desc: 'أكبر بنك تجاري واستثماري في الولايات المتحدة الأمريكية والأكثر استقراراً.'
  },
  {
    id: 'v',
    ticker: 'V',
    nameAr: 'فيزا',
    nameEn: 'Visa Inc.',
    categoryKey: 'banking',
    categoryAr: 'البنوك والمالية',
    logo: 'https://logo.clearbit.com/visa.com',
    price: 312.40,
    changePercent: 0.65,
    marketCap: '$615B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:V',
    foundedYear: 1958,
    founder: 'دي هوك',
    ceo: 'رايان ماكينيرني',
    employees: '28,800+',
    sector: 'مدفوعات ومدفوعات إلكترونية',
    industry: 'شبكة بطاقات الائتمان العالمية',
    peRatio: '31.2',
    dividendYield: '0.75%',
    week52High: '$318.00',
    week52Low: '$252.00',
    desc: 'الشبكة الأولى في العالم لمعالجة مدفوعات المعاملات اليومية والبطاقات الائتمانية.'
  },
  {
    id: 'ma',
    ticker: 'MA',
    nameAr: 'ماستركارد',
    nameEn: 'Mastercard Incorporated',
    categoryKey: 'banking',
    categoryAr: 'البنوك والمالية',
    logo: 'https://logo.clearbit.com/mastercard.com',
    price: 520.10,
    changePercent: 0.92,
    marketCap: '$482B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:MA',
    foundedYear: 1966,
    founder: 'ائتلاف بنكي',
    ceo: 'ميكائيل ميباخ',
    employees: '33,000+',
    sector: 'المدفوعات الرقمية',
    industry: 'شبكة البطاقات والتكنولوجيا المالية',
    peRatio: '36.8',
    dividendYield: '0.52%',
    week52High: '$532.00',
    week52Low: '$388.00',
    desc: 'العملاق المالي العالمي لمعالجة المعاملات المصرفية والدفع الإلكتروني المباشر.'
  },

  // 5. ENERGY (الطاقة)
  {
    id: 'xom',
    ticker: 'XOM',
    nameAr: 'إكسون موبيل',
    nameEn: 'Exxon Mobil Corporation',
    categoryKey: 'energy',
    categoryAr: 'الطاقة',
    logo: 'https://logo.clearbit.com/exxonmobil.com',
    price: 118.50,
    changePercent: -0.45,
    marketCap: '$472B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:XOM',
    foundedYear: 1870,
    founder: 'جون روكفلر (Standard Oil)',
    ceo: 'دارين وودز (Darren Woods)',
    employees: '62,000+',
    sector: 'النفط والغاز الطبيعي',
    industry: 'استكشاف وتكرير مصادر الطاقة',
    peRatio: '14.5',
    dividendYield: '3.25%',
    week52High: '$126.34',
    week52Low: '$97.50',
    desc: 'أكبر شركة نفط وغاز متكاملة غير سيادية في العالم وتتميز بتوزيعات أرباح سخية.'
  },

  // 6. HEALTHCARE (الرعاية الصحية)
  {
    id: 'lly',
    ticker: 'LLY',
    nameAr: 'إيلي ليلي',
    nameEn: 'Eli Lilly and Company',
    categoryKey: 'health',
    categoryAr: 'الرعاية الصحية',
    logo: 'https://logo.clearbit.com/lilly.com',
    price: 820.40,
    changePercent: 2.10,
    marketCap: '$780B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:LLY',
    foundedYear: 1876,
    founder: 'إيلي ليلي',
    ceo: 'ديفيد ريكس (David Ricks)',
    employees: '43,000+',
    sector: 'الأدوية والتكنولوجيا الحيوية',
    industry: 'علاجات السمنة Zepbound والسكر',
    peRatio: '52.1',
    dividendYield: '0.64%',
    week52High: '$972.53',
    week52Low: '$545.00',
    desc: 'أكبر شركة أدوية عالمية قائدة لثورة أدوية إنقاص الوزن والسكر المبتكرة.'
  },

  // 7. RETAIL & CONSUMER (التجزئة والمستهلكين)
  {
    id: 'amzn',
    ticker: 'AMZN',
    nameAr: 'أمازون',
    nameEn: 'Amazon.com Inc.',
    categoryKey: 'retail',
    categoryAr: 'التجزئة والمستهلكين',
    logo: 'https://logo.clearbit.com/amazon.com',
    price: 208.60,
    changePercent: 1.75,
    marketCap: '$2.18T',
    exchange: 'NASDAQ',
    tvSymbol: 'NASDAQ:AMZN',
    foundedYear: 1994,
    founder: 'جيف بيزوس (Jeff Bezos)',
    ceo: 'أندي جاسي (Andy Jassy)',
    employees: '1,520,000+',
    sector: 'التجارة الإلكترونية والسحابة',
    industry: 'منصة التجارة الإلكترونية و AWS',
    peRatio: '43.2',
    dividendYield: '0.00%',
    week52High: '$215.90',
    week52Low: '$142.00',
    desc: 'المنصة القيادية للتجارة الإلكترونية والحوسبة السحابية AWS عالمياً.'
  },
  {
    id: 'ko',
    ticker: 'KO',
    nameAr: 'كوكاكولا',
    nameEn: 'The Coca-Cola Company',
    categoryKey: 'retail',
    categoryAr: 'التجزئة والمستهلكين',
    logo: 'https://logo.clearbit.com/coca-colacompany.com',
    price: 66.80,
    changePercent: 0.25,
    marketCap: '$288B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:KO',
    foundedYear: 1886,
    founder: 'جون بيمبرتون',
    ceo: 'جيمس كوينسي (James Quincey)',
    employees: '79,000+',
    sector: 'المشروبات والأغذية',
    industry: 'مشروبات غازية ومياه ومشروبات طاقة',
    peRatio: '26.4',
    dividendYield: '2.90%',
    week52High: '$73.50',
    week52Low: '$52.20',
    desc: 'العلامة التجارية الأكثر شهرة للمشروبات الاستهلاكية في كل دولة حول العالم.'
  },
  {
    id: 'mcd',
    ticker: 'MCD',
    nameAr: 'ماكدونالدز',
    nameEn: "McDonald's Corporation",
    categoryKey: 'retail',
    categoryAr: 'التجزئة والمستهلكين',
    logo: 'https://logo.clearbit.com/mcdonalds.com',
    price: 295.40,
    changePercent: 0.80,
    marketCap: '$212B',
    exchange: 'NYSE',
    tvSymbol: 'NYSE:MCD',
    foundedYear: 1940,
    founder: 'ريتشارد وموريس ماكدونالد، راي كروك',
    ceo: 'كريس كيمبتشينسكي',
    employees: '150,000+',
    sector: 'المطاعم والوجبات السريعة',
    industry: 'سلسلة مطاعم امتياز وعقارات',
    peRatio: '25.1',
    dividendYield: '2.32%',
    week52High: '$317.00',
    week52Low: '$243.00',
    desc: 'أكبر سلسلة مطاعم وجبات سريعة وعقارات تجارية في مختلف القارات.'
  }
];

export const StocksLandingPage: React.FC<StocksLandingPageProps> = ({
  onSelectAsset,
  onNavigateHome,
  onNavigateTab,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [stocksResponse, setStocksResponse] = useState<StocksDataResponse | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const { language } = useAppConfig();
  const isAr = language === 'ar';

  useEffect(() => {
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const canonicalUrl = `${base}${buildLocalizedPath('/stocks', language)}`;
    updateHeadMetaData({
      title: isAr
        ? 'أسعار الأسهم العالمية والأمريكية اليوم — تحديث مباشر'
        : 'Global & US Stock Prices Today — Live Market Quotes',
      description: isAr
        ? 'تابع أسعار الأسهم الأمريكية والعالمية القيادية (أبل، نيفيديا، مايكروسوفت، تسلا، أرامكو) مقسمة حسب القطاعات مع التحليل والبيانات المباشرة.'
        : 'Track live US and global leading stock prices across technology, AI, EVs, banking, energy, and healthcare.',
      canonicalUrl,
      lang: language,
      keywords: [
        'أسعار الأسهم الأمريكية اليوم',
        'أسعار الأسهم العالمية',
        'سهم أبل',
        'سهم نيفيديا',
        'سهم تسلا',
        'US stocks live prices',
        'NASDAQ stocks today',
      ],
      schemas: [
        {
          '@type': 'BreadcrumbList',
          itemListElement: [
            { '@type': 'ListItem', position: 1, name: isAr ? 'الرئيسية' : 'Home', item: `${base}${buildLocalizedPath('/', language)}` },
            { '@type': 'ListItem', position: 2, name: isAr ? 'الأسهم العالمية' : 'Global Stocks', item: canonicalUrl },
          ],
        },
      ],
    });
  }, [language, isAr]);

  const fetchStocks = async (force = false) => {
    setIsUpdating(true);
    try {
      const data = await marketDataService.getStocksData(force);
      setStocksResponse(data);
    } catch (e) {
      console.warn('Stocks service warning:', e);
    } finally {
      setIsUpdating(false);
    }
  };

  useEffect(() => {
    fetchStocks();

    const unsubscribe = marketDataService.subscribe((category, data) => {
      if (category === 'stocks') {
        setStocksResponse(data);
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const { getLiveAssets } = useMarketData();

  const rawStockItems = stocksResponse?.items && stocksResponse.items.length > 0 ? stocksResponse.items : ALL_STOCKS_FULL;
  const stockItems = getLiveAssets(rawStockItems);

  const filteredStocks = stockItems.filter((s: any) => {
    const matchCat = selectedCategory === 'all' || s.categoryKey === selectedCategory;
    const term = searchTerm.toLowerCase().trim();
    const matchSearch =
      !term ||
      s.nameAr?.includes(term) ||
      s.nameEn?.toLowerCase().includes(term) ||
      (s.ticker && s.ticker.toLowerCase().includes(term));
    return matchCat && matchSearch;
  });

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-8 pb-16">
      {/* Breadcrumb Navigation */}
      <nav className="flex items-center gap-2 text-xs text-[#8A8F99] font-medium pt-2">
        <button onClick={() => onNavigateTab ? onNavigateTab('prices') : onNavigateHome?.()} className="hover:text-white transition cursor-pointer">
          {isAr ? 'الرئيسية' : 'Home'}
        </button>
        <span>/</span>
        <span className="text-white font-bold">{isAr ? 'الأسهم العالمية' : 'Global Stocks'}</span>
      </nav>

      {/* Offline Fallback Banner if Active */}
      {stocksResponse?.isFallback && (
        <div className="bg-[#111115] border border-[#C9A24B]/30 p-4 rounded-2xl flex items-center justify-between text-[#D4D7DE] text-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 shrink-0 text-[#D4D7DE]" />
            <span className="font-bold">يتم عرض آخر تحديث متاح لأسعار الأسهم العالمية. الخادم يستمر بالتحديث المباشر.</span>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-[#17171D] text-[#D4D7DE] border border-[#C9A24B]/30 font-mono text-[10px] font-bold">
            Provider: {stocksResponse.activeProvider}
          </span>
        </div>
      )}

      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B0B0F] via-[#050506] to-[#111115] text-white p-6 sm:p-10 border border-white/10 shadow-2xl">
        <div className="relative z-10 space-y-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <Building2 className="w-4 h-4 text-[#D4D7DE]" />
              <span>الأسهم الأمريكية والعالمية المباشرة (Market Data Service)</span>
            </div>

            <div className="flex items-center gap-2 text-xs font-mono text-[#D4D7DE] bg-[#111115] px-3 py-1.5 rounded-full border border-[#C9A24B]/35">
              <span className="w-2 h-2 rounded-full bg-[#C9A24B] animate-pulse" />
              <span>{stocksResponse ? new Date(stocksResponse.lastUpdated).toLocaleTimeString(isAr ? 'ar-EG-u-nu-latn' : 'en-US') : 'تحديث حي'}</span>
              <button onClick={() => fetchStocks(true)} className="hover:rotate-180 transition-transform p-0.5 cursor-pointer" title="تحديث حقيقي الآن">
                <RefreshCw className={`w-3.5 h-3.5 ${isUpdating ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <h1 className="text-2xl sm:text-4xl font-black text-white leading-tight">
            أسعار الأسهم العالمية والمؤشرات الأمريكية المباشرة
          </h1>

          <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed max-w-3xl">
            صفحة الهبوط الخاصة بالأسهم العالمية القيادية مقسمة حسب القطاعات الحيوية: التكنولوجيا، الذكاء الاصطناعي، السيارات الكهربائية، البنوك، الطاقة، والرعاية الصحية. اختر أي سهم لعرض التحليل والبيانات التفصيلية المباشرة.
          </p>

          {/* Search Bar */}
          <div className="relative max-w-md pt-2">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[#8A8F99]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="ابحث عن شركة أو رمز السهم (مثلاً Apple, NVDA, Tesla)..."
              className="w-full pl-4 pr-11 py-3 bg-[#111115] border border-white/15 rounded-2xl text-xs sm:text-sm text-white placeholder-[#8A8F99] focus:outline-none focus:border-[#C9A24B]/60 transition shadow-inner"
            />
          </div>
        </div>
      </div>

      {/* Sector Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {STOCKS_CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const isSelected = selectedCategory === cat.key;
          return (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all duration-200 border cursor-pointer ${
                isSelected
                  ? 'bg-[#C9A24B] text-[#050506] border-[#C9A24B] shadow-md font-extrabold scale-[1.02]'
                  : 'bg-[#0B0B0F] text-[#D4D7DE] border-white/10 hover:border-[#C9A24B]/40'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{cat.nameAr}</span>
            </button>
          );
        })}
      </div>

      <InContentNativeAd
        slotKey="page:stocks:slot-1"
        placement="content-slot-1"
        variant="compact-native"
        nativeVariant="native_banner"
        priority={8}
      />

      {/* Stocks Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
        {filteredStocks.map((stock) => {
          const isPositive = stock.changePercent >= 0;

          return (
            <div
              key={stock.id}
              className="group relative bg-[#0B0B0F] rounded-3xl p-5 border border-white/10 hover:border-[#C9A24B]/50 transition-all duration-300 hover:shadow-xl flex flex-col justify-between overflow-hidden"
            >
              <div>
                {/* Header: Logo, Name & Exchange */}
                <div className="flex items-center justify-between gap-2 mb-4">
                  <div className="flex items-center gap-3">
                    <img
                      src={stock.logo}
                      alt={stock.nameAr}
                      className="w-10 h-10 rounded-2xl object-contain bg-[#111115] p-1.5 border border-white/10 shrink-0"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1611974789855-9c2a0a7236a3?w=100&auto=format&fit=crop';
                      }}
                    />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm text-white transition">
                          {stock.nameAr}
                        </span>
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#111115] text-[#D4D7DE] border border-white/10">
                          {stock.ticker}
                        </span>
                      </div>
                      <span className="text-[11px] text-[#8A8F99]">
                        {stock.nameEn}
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30">
                    {stock.exchange}
                  </span>
                </div>

                {/* Price Display */}
                <div className="mb-4 bg-[#111115] p-3 rounded-2xl border border-white/10">
                  <div className="text-xs text-[#8A8F99] mb-1">السعر المباشر الحقيقي</div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-black font-mono text-white">
                      ${stock.price.toFixed(2)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold font-mono border ${
                        isPositive
                          ? 'bg-[#17171D] text-[#D4D7DE] border-[#C9A24B]/35'
                          : 'bg-[#0B0B0F] text-[#8A8F99] border-white/15'
                      }`}
                    >
                      {isPositive ? <TrendingUp className="w-3.5 h-3.5" /> : <TrendingDown className="w-3.5 h-3.5" />}
                      {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
                    </span>
                  </div>
                </div>

                {/* Key Stock Metrics */}
                <div className="grid grid-cols-2 gap-2 text-xs mb-4">
                  <div className="bg-[#111115] p-2 rounded-xl border border-white/10">
                    <span className="text-[10px] text-[#8A8F99] block">القيمة السوقية</span>
                    <span className="font-bold font-mono text-[#D4D7DE]">{stock.marketCap}</span>
                  </div>
                  <div className="bg-[#111115] p-2 rounded-xl border border-white/10">
                    <span className="text-[10px] text-[#8A8F99] block">مكرر الربحية P/E</span>
                    <span className="font-bold font-mono text-[#D4D7DE]">{stock.peRatio}</span>
                  </div>
                </div>

                <p className="text-[11px] text-[#8A8F99] leading-relaxed line-clamp-2 mb-4">
                  {stock.desc}
                </p>
              </div>

              {/* Detail Navigation Button */}
              <button
                onClick={() => onSelectAsset(stock.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#111115] hover:bg-[#C9A24B] text-white hover:text-[#050506] border border-white/10 hover:border-[#C9A24B] text-xs font-bold transition duration-200 flex items-center justify-center gap-2 group-hover:shadow-md cursor-pointer"
              >
                <span>عرض ملف الشركة والتفاصيل</span>
                <ChevronLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
              </button>
            </div>
          );
        })}
      </div>

      <InContentNativeAd
        slotKey="page:stocks:slot-2"
        placement="content-slot-2"
        variant="native-card"
        nativeVariant="native_banner"
        priority={6}
      />

      {/* Stock Educational / Investment Insights Section */}
      <div className="bg-[#0B0B0F] rounded-3xl p-6 sm:p-8 border border-white/10 space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-[#111115] text-[#D4D7DE] border border-[#C9A24B]/30">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-white">
              أساسيات الاستثمار في الأسهم الأمريكية والعالمية
            </h2>
            <p className="text-xs text-[#8A8F99]">
              معايير تقييم الشركات والتحليل الأساسي والفني لبناء محفظة مالية متوازنة
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#D4D7DE]" />
              <span>التحليل الأساسي والنتائج</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              قم بمتابعة تقارير نتائج الأرباح الربع سنوية (Earnings Reports)، مكرر الربحية (P/E Ratio)، ونمو الإيرادات للشركة قبل الشراء.
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />
              <span>التنوع القطاعي للمحفظة</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              وزّع استثماراتك بين قطاعات النمو (مثل التكنولوجيا والذكاء الاصطناعي) والقطاعات الدفاعية (مثل الرعاية الصحية والبنوك والسلع).
            </p>
          </div>

          <div className="p-4 rounded-2xl bg-[#111115] border border-white/10 space-y-2">
            <div className="font-bold text-white flex items-center gap-2">
              <Zap className="w-4 h-4 text-[#D4D7DE]" />
              <span>الرسم البياني المباشر</span>
            </div>
            <p className="text-[#8A8F99] leading-relaxed">
              استفد من الرسم البياني المباشر المتاح داخل كل صفحة سهم لمراقبة مستويات الدعم والمقاومة الفنية بدقة.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
