import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  Coins,
  Globe,
  TrendingUp,
  Cpu,
  Newspaper,
  Calculator,
  GraduationCap,
  FileText,
  Download,
  BarChart2,
  Calendar,
  Activity,
  Award,
  Layers,
  Bookmark,
  Briefcase,
  Store,
} from 'lucide-react';

interface DesktopNavDropdownsProps {
  activeTab?: string;
  isAr: boolean;
  onNavigateTab?: (tabId: string, slug?: string) => void;
}

type NavGroupId =
  | 'gold'
  | 'metals'
  | 'currencies'
  | 'reports'
  | 'analysis'
  | 'academy'
  | 'tools';

interface DropdownLink {
  labelAr: string;
  labelEn: string;
  descAr?: string;
  descEn?: string;
  tab: string;
  slug?: string;
  icon: React.ReactNode;
}

export const DesktopNavDropdowns: React.FC<DesktopNavDropdownsProps> = ({
  activeTab,
  isAr,
  onNavigateTab,
}) => {
  const [openMenu, setOpenMenu] = useState<NavGroupId | null>(null);
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncPath = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', syncPath);
    window.addEventListener('goldprice:route', syncPath);
    return () => {
      window.removeEventListener('popstate', syncPath);
      window.removeEventListener('goldprice:route', syncPath);
    };
  }, []);

  const cleanPathname = currentPath
    .replace(/^\//, '')
    .replace(/^(ar|en|fr|de|es|pt|it|tr|ru|zh|ja|ko|hi|id)(\/|$)/, '');
  const resolvedTab =
    activeTab ||
    (cleanPathname === ''
      ? 'home'
      : cleanPathname.startsWith('gold-prices/egypt')
      ? 'egypt-gold'
      : cleanPathname.startsWith('silver-prices/egypt')
      ? 'egypt-silver'
      : cleanPathname.split('/')[0]);
  const isStoresActive =
    cleanPathname === 'al-sagha/stores' ||
    cleanPathname.startsWith('al-sagha/stores/') ||
    cleanPathname === 'al-sagha/products' ||
    cleanPathname.startsWith('al-sagha/products/');

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const navigate = (tab: string, slug?: string) => {
    setOpenMenu(null);
    onNavigateTab?.(tab, slug);
  };

  const groups: {
    id: NavGroupId;
    labelAr: string;
    labelEn: string;
    activeMatch: string[];
    links: DropdownLink[];
  }[] = [
    {
      id: 'gold',
      labelAr: 'الذهب',
      labelEn: 'Gold',
      activeMatch: ['egypt-gold', 'gold', 'gold-prices', 'bullion', 'compare-gold', 'al-sagha'],
      links: [
        {
          labelAr: 'الصاغة — سوق الذهب في مصر',
          labelEn: "Al-Sagha — Egypt's Gold Market",
          descAr: 'بيع وشراء الذهب المستعمل، دليل المحلات، المتاجر والسبائك',
          descEn: 'Used gold classifieds, verified shops, online stores & bullion',
          tab: 'al-sagha',
          icon: <Coins className="w-4 h-4 text-[#C9A24B]" />,
        },
        {
          labelAr: 'أسعار الذهب في مصر اليوم',
          labelEn: 'Egypt Gold Prices Today',
          descAr: 'عيار 24، 22، 21، 18، 14، 12، 9 والجنيه الذهب',
          descEn: '24K, 22K, 21K, 18K, 14K, 12K, 9K & Gold Pound',
          tab: 'egypt-gold',
          icon: <Coins className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'أسعار الذهب عالمياً والدول العربية',
          labelEn: 'Global & Arab Gold Prices',
          descAr: 'السعودية، الإمارات، الكويت، قطر، الأردن والمغرب',
          descEn: 'KSA, UAE, Kuwait, Qatar, Jordan & World',
          tab: 'prices',
          slug: 'worldwide',
          icon: <Globe className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'أوقية الذهب XAU/USD المباشرة',
          labelEn: 'Live Gold Spot XAU/USD',
          descAr: 'حركة الأوقية العالمية لحظياً والرسوم البيانية',
          descEn: 'Live spot ounce movements & interactive chart',
          tab: 'prices',
          icon: <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'مركز السبائك والمسكوكات الذهبية',
          labelEn: 'Gold Bullion & Coins Center',
          descAr: 'سبائك 1 جرام حتى 1 كيلو، الجنيه الذهب والمصنعية',
          descEn: '1g to 1kg bars, sovereign pound & cashback',
          tab: 'bullion',
          icon: <Coins className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'مقارنة أسعار الذهب بين الدول',
          labelEn: 'Multi-Country Gold Comparison',
          descAr: 'مصر، السعودية، الإمارات، الكويت والعالم بعملة واحدة',
          descEn: 'Compare Egypt, KSA, UAE & global gold prices',
          tab: 'compare-gold',
          icon: <Globe className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
    {
      id: 'metals',
      labelAr: 'المعادن',
      labelEn: 'Metals',
      activeMatch: ['egypt-silver', 'silver', 'prices'],
      links: [
        {
          labelAr: 'أسعار الفضة في مصر',
          labelEn: 'Egypt Silver Prices',
          descAr: 'عيار 999، 925، 900، 800 وسبائك الفضة',
          descEn: '999, 925, 900, 800 purity & silver bullion',
          tab: 'egypt-silver',
          icon: <Layers className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'المعادن الثمينة والسلع',
          labelEn: 'Precious Metals & Commodities',
          descAr: 'الذهب، الفضة، البلاتين، البلاديوم والنحاس',
          descEn: 'Gold, Silver, Platinum, Palladium & Oil',
          tab: 'prices',
          slug: 'worldwide',
          icon: <BarChart2 className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
    {
      id: 'currencies',
      labelAr: 'العملات',
      labelEn: 'Markets',
      activeMatch: ['crypto', 'cryptocurrencies', 'stocks', 'crypto-hub', 'crypto-coin'],
      links: [
        {
          labelAr: 'العملات الرقمية المشفرة',
          labelEn: 'Cryptocurrencies',
          descAr: 'بيتكوين، إيثيريوم، سولانا وكافة الأصول الرقمية المباشرة',
          descEn: 'Bitcoin, Ethereum, Solana & live digital assets',
          tab: 'crypto-hub',
          icon: <Coins className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'العملات العالمية والأسهم',
          labelEn: 'Forex & Global Indices',
          descAr: 'الدولار، اليورو، ناسداك والأسهم القيادية',
          descEn: 'USD/EGP, EUR/USD, NAS100 & Global Stocks',
          tab: 'prices',
          slug: 'stocks',
          icon: <Globe className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
    {
      id: 'reports',
      labelAr: 'التقارير',
      labelEn: 'Reports',
      activeMatch: ['calendar', 'affiliate'],
      links: [
        {
          labelAr: 'المقالات والأخبار الاقتصادية',
          labelEn: 'Articles & Economic News',
          descAr: 'التقارير اليومية، قرارات الفيدرالي وأخبار الذهب',
          descEn: 'Daily digests, Fed updates & market reports',
          tab: 'news',
          icon: <Newspaper className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'التقويم الاقتصادي العالمي',
          labelEn: 'Economic Calendar',
          descAr: 'أهم البيانات والتضخم ومؤشرات الفائدة',
          descEn: 'High-impact macro releases & rate events',
          tab: 'calendar',
          icon: <Calendar className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'برنامج التسويق بالعمولة',
          labelEn: 'Affiliate Partner Reports',
          descAr: 'تقارير الإحالات والعمولات للمسوقين',
          descEn: 'Partner referrals & commission tracking',
          tab: 'affiliate',
          icon: <Award className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
    {
      id: 'analysis',
      labelAr: 'التحليلات والبيتكوين',
      labelEn: 'Analysis & Bitcoin',
      activeMatch: ['technical', 'crypto-hub'],
      links: [
        {
          labelAr: 'البيتكوين والعملات الرقمية المباشرة',
          labelEn: 'Live Bitcoin & Crypto Hub',
          descAr: 'أسعار وتحرك البيتكوين والإيثيريوم وسولانا لحظة بلحظة',
          descEn: 'Real-time Bitcoin, Ethereum & major crypto movements',
          tab: 'crypto-hub',
          icon: <Cpu className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'التحليل الفني ومؤشرات السوق',
          labelEn: 'Technical Market Intelligence',
          descAr: 'مستويات الدعم والمقاومة والنبض الفني',
          descEn: 'Support/resistance & multi-timeframe consensus',
          tab: 'technical',
          icon: <TrendingUp className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
    {
      id: 'tools',
      labelAr: 'الأدوات',
      labelEn: 'Tools',
      activeMatch: ['tools', 'downloads', 'watchlist', 'portfolio'],
      links: [
        {
          labelAr: 'حاسبات الذهب والمصنعية والأرباح',
          labelEn: 'Gold, Profit & Lot Calculators',
          descAr: 'حاسبة العيارات، المصنعية، اللوت وتحويل العملات',
          descEn: 'Carat value, making fee, lot size & FX converter',
          tab: 'tools',
          icon: <Calculator className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'قائمة المتابعة الشخصية',
          labelEn: 'Personal Watchlist',
          descAr: 'تتبع الأصول والعملات والعيارات المفضلة وتنبيهات الأسعار',
          descEn: 'Track saved metals, karats & price alerts',
          tab: 'watchlist',
          icon: <Bookmark className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'محفظة الذهب الافتراضية',
          labelEn: 'Virtual Gold Portfolio',
          descAr: 'محاكاة مقتنياتك من السبائك والعيارات وحساب الأرباح الافتراضية',
          descEn: 'Hypothetical gold & bullion holdings simulator',
          tab: 'portfolio',
          icon: <Briefcase className="w-4 h-4 text-[#D4D7DE]" />,
        },
        {
          labelAr: 'مركز التحميل وتطبيقات سطح المكتب',
          labelEn: 'Download Center & Apps',
          descAr: 'تطبيقات الهاتف، سطح المكتب والتقارير القابلة للتحميل',
          descEn: 'Mobile app, desktop terminal & resources',
          tab: 'downloads',
          icon: <Download className="w-4 h-4 text-[#D4D7DE]" />,
        },
      ],
    },
  ];

  const isHomeActive = resolvedTab === 'home' || resolvedTab === '';
  const isNewsActive = resolvedTab === 'news';
  const isSaghaActive = resolvedTab === 'al-sagha' && !isStoresActive;

  return (
    <nav
      ref={navRef}
      dir={isAr ? 'rtl' : 'ltr'}
      aria-label={isAr ? 'التنقل الرئيسي' : 'Main navigation'}
      className="hidden lg:flex flex-wrap xl:flex-nowrap items-center justify-center gap-0.5"
    >
      {/* Active Home Metallic Gold Pill */}
      <button
        type="button"
        onClick={() => navigate('home')}
        className={`px-2.5 xl:px-3 py-1.5 rounded-full text-[12px] font-black transition-all cursor-pointer whitespace-nowrap ${
          isHomeActive
            ? 'goldprice-pill-active'
            : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-white/5'
        }`}
      >
        {isAr ? 'الرئيسية' : 'Home'}
      </button>

      {/* Direct Gold Online Stores Button right beside Home */}
      <button
        type="button"
        onClick={() => navigate('al-sagha', 'stores')}
        className={`inline-flex items-center gap-1 px-2 xl:px-2.5 py-1.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap ${
          isStoresActive
            ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/55'
            : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-white/[0.04] border border-transparent'
        }`}
      >
        <Store className="w-3.5 h-3.5 text-[#C9A24B] shrink-0" />
        <span>{isAr ? 'المتاجر' : 'Stores'}</span>
      </button>

      {/* Direct Al-Sagha Marketplace Entry (2xl wide desktop; inside Gold dropdown & Drawer on lg/xl to prevent header crowding) */}
      <button
        type="button"
        onClick={() => navigate('al-sagha')}
        className={`hidden 2xl:inline-flex px-2.5 py-1.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap ${
          isSaghaActive
            ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/45'
            : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-white/[0.04]'
        }`}
      >
        {isAr ? 'الصاغة' : 'Al-Sagha'}
      </button>

      {/* Direct Articles / News Entry */}
      <button
        type="button"
        onClick={() => navigate('news')}
        className={`px-2 py-1.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap ${
          isNewsActive
            ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/45'
            : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-white/[0.04]'
        }`}
      >
        {isAr ? 'المقالات' : 'Articles'}
      </button>

      {/* 7 Executive Dropdown Categories */}
      {groups.map((grp) => {
        const isOpen = openMenu === grp.id;
        const isCurrent = grp.activeMatch.includes(resolvedTab) && !isStoresActive;

        return (
          <div
            key={grp.id}
            className="relative"
            onMouseEnter={() => setOpenMenu(grp.id)}
            onMouseLeave={() => setOpenMenu((prev) => (prev === grp.id ? null : prev))}
          >
            <button
              type="button"
              onClick={() => setOpenMenu(isOpen ? null : grp.id)}
              aria-expanded={isOpen}
              className={`flex items-center gap-0.5 px-1.5 xl:px-2 py-1.5 rounded-xl text-[12px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                isCurrent
                  ? 'bg-[#17171D] text-[#F5F6F8] border border-[#C9A24B]/40'
                  : isOpen
                  ? 'bg-white/[0.06] text-[#F5F6F8]'
                  : 'text-[#D4D7DE] hover:text-[#F5F6F8] hover:bg-white/[0.04]'
              }`}
            >
              <span>{isAr ? grp.labelAr : grp.labelEn}</span>
              <ChevronDown
                className={`w-3 h-3 text-[#8A8F99] transition-transform duration-150 ${
                  isOpen ? 'rotate-180 text-[#F5F6F8]' : ''
                }`}
              />
            </button>

            {isOpen && (
              <div
                className={`absolute top-full pt-2 z-50 ${isAr ? 'right-0' : 'left-0'} w-80`}
              >
                <div className="bg-[#0B0B0E]/98 backdrop-blur-xl border border-white/12 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.9)] p-2 space-y-1">
                  {grp.links.map((lnk, idx) => (
                    <button
                      key={`${grp.id}_${idx}`}
                      type="button"
                      onClick={() => navigate(lnk.tab, lnk.slug)}
                      className={`w-full flex items-start gap-3 p-2.5 rounded-xl transition-all hover:bg-[#17171D] border border-transparent hover:border-[#C9A24B]/35 cursor-pointer group ${
                        isAr ? 'text-right' : 'text-left'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-[#111115] border border-white/10 group-hover:border-[#C9A24B]/50 shrink-0 mt-0.5">
                        {lnk.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#F5F6F8] group-hover:text-[#F5F6F8] transition-colors truncate">
                            {isAr ? lnk.labelAr : lnk.labelEn}
                          </span>
                        </div>
                        {(lnk.descAr || lnk.descEn) && (
                          <p className="text-[11px] text-[#8A8F99] mt-0.5 line-clamp-1">
                            {isAr ? lnk.descAr : lnk.descEn}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
};
