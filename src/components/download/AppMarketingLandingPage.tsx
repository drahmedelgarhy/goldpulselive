import React, { useEffect, useState } from 'react';
import {
  Smartphone,
  Monitor,
  ShieldCheck,
  TrendingUp,
  Bell,
  Calculator,
  Cpu,
  CheckCircle2,
  Share,
  PlusSquare,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Coins,
  Globe,
} from 'lucide-react';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { AppStoreBadge, GooglePlayBadge } from '../common/StoreBadges';
import { APP_CONFIG } from '../../config/appConfig';
import { getAppLandingFaqs } from '../../data/appLandingFaqs';
import { buildLocalizedPath } from '../../utils/localeUrl';
import {
  getPwaInstallSnapshot,
  subscribePwaInstallState,
  triggerPwaInstall,
  type PwaInstallSnapshot,
} from '../../services/pwaInstallService';
import { ga4Service } from '../../services/ga4Service';
import { aiVisibilityAnalytics } from '../../services/aiVisibilityAnalyticsService';

const PLAY_STORE_URL = APP_CONFIG.GOOGLE_PLAY_URL;
const APP_STORE_URL = APP_CONFIG.APPLE_APP_STORE_URL;

interface AppMarketingLandingPageProps {
  onNavigatePath: (path: string) => void;
  onNavigateTab: (tabId: string, slug?: string) => void;
}

export const AppMarketingLandingPage: React.FC<AppMarketingLandingPageProps> = ({
  onNavigatePath,
  onNavigateTab,
}) => {
  const { language, dir } = useAppConfig();
  const isAr = language === 'ar';
  const Chevron = dir === 'rtl' ? ChevronLeft : ChevronRight;

  const [pwaState, setPwaState] = useState<PwaInstallSnapshot>(() => getPwaInstallSnapshot());
  const [installNotice, setInstallNotice] = useState<{
    mode: 'success' | 'dismissed' | 'ios' | 'manual' | 'installed';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsub = subscribePwaInstallState((snap) => setPwaState(snap));
    return unsub;
  }, []);

  const handleGooglePlayClick = () => {
    ga4Service.trackGooglePlayClick('app_landing_hero', isAr ? '/app' : '/en/app');
    aiVisibilityAnalytics.trackStoreClick('google_play', PLAY_STORE_URL, 'app_landing_hero');
  };

  const handleAppStoreClick = () => {
    ga4Service.trackEvent('app_store_click', { placement: 'app_landing_hero', path: isAr ? '/app' : '/en/app' });
    aiVisibilityAnalytics.trackStoreClick('app_store', APP_STORE_URL, 'app_landing_hero');
  };

  const handleInstallPwaClick = async () => {
    ga4Service.trackPwaInstallEvent('prompt_opened', pwaState.platform);
    const outcome = await triggerPwaInstall();

    if (outcome === 'accepted') {
      ga4Service.trackPwaInstallEvent('accepted', pwaState.platform);
      setInstallNotice({
        mode: 'success',
        text: isAr
          ? 'تم تثبيت تطبيق نبض الذهب مباشر بنجاح كتطبيق مستقل على جهازك!'
          : 'GoldPulse Live has been installed as a standalone app on your device!',
      });
    } else if (outcome === 'already-installed') {
      ga4Service.trackPwaInstallEvent('already_installed', pwaState.platform);
      setInstallNotice({
        mode: 'installed',
        text: isAr
          ? 'تطبيق نبض الذهب مباشر مثبّت ويعمل بالفعل في نافذة مستقلة على هذا الجهاز.'
          : 'GoldPulse Live is already installed and running in standalone mode on this device.',
      });
    } else if (outcome === 'ios-instructions') {
      ga4Service.trackPwaInstallEvent('ios_instructions', pwaState.platform);
      setInstallNotice({
        mode: 'ios',
        text: isAr
          ? 'على iPhone وiPad: افتح الموقع في Safari، اضغط زر المشاركة (Share) بالأسفل، ثم اختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
          : 'On iPhone / iPad: open in Safari, tap the Share button, then choose "Add to Home Screen".',
      });
    } else if (outcome === 'dismissed') {
      ga4Service.trackPwaInstallEvent('dismissed', pwaState.platform);
      setInstallNotice({
        mode: 'dismissed',
        text: isAr
          ? 'تم إلغاء نافذة التثبيت. يمكنك تثبيت GoldPulse Live في أي وقت من قائمة المتصفح (التثبيت كتطبيق).'
          : 'Installation prompt was dismissed. You can install GoldPulse Live anytime from your browser menu.',
      });
    } else {
      ga4Service.trackPwaInstallEvent('manual_instructions', pwaState.platform);
      setInstallNotice({
        mode: 'manual',
        text:
          pwaState.platform === 'windows'
            ? isAr
              ? 'لتثبيت GoldPulse Live على Windows عبر Chrome أو Edge: اضغط على أيقونة "تثبيت التطبيق" في شريط العنوان أعلى اليمين، أو افتح القائمة (⋮ / …) ← التطبيقات (Apps) ← تثبيت GoldPulse Live.'
              : 'On Windows Chrome or Edge: click the "Install app" icon in the address bar, or open the browser menu ← Apps ← Install GoldPulse Live.'
            : isAr
            ? 'افتح قائمة المتصفح (⋮) واختر "تثبيت التطبيق" أو "إضافة إلى الشاشة الرئيسية" لتثبيت GoldPulse Live.'
            : 'Open your browser menu (⋮) and choose "Install app" or "Add to Home Screen" to install GoldPulse Live.',
      });
    }
  };

  const features = isAr
    ? [
        {
          icon: Coins,
          title: 'أسعار الذهب في مصر و64 سوقًا عالميًا',
          desc: 'تحديثات فورية لأعيرة 24 و22 و21 و18 والجنيه الذهب والسبائك مع الفصل الواضح عن المصنعية.',
        },
        {
          icon: TrendingUp,
          title: 'أسعار الفوركس والعملات الحية',
          desc: 'متابعة USD/EGP وEUR/USD وGBP/USD وUSD/SAR وUSD/AED وUSD/KWD لحظة بلحظة.',
        },
        {
          icon: Cpu,
          title: 'تحليل الشارت والذكاء الاصطناعي',
          desc: 'قراءة مستويات السيولة والدعوم والمقاومات للأونصة والعملات مع تنبيهات الأسعار الذكية.',
        },
        {
          icon: Calculator,
          title: '15 حاسبة ذهب وزكاة ومصنعية',
          desc: 'حاسبة المصنعية والدمغة، زكاة الذهب (نصاب 85 جم عيار 24)، وحاسبات السبائك والفوركس.',
        },
      ]
    : [
        {
          icon: Coins,
          title: 'Egypt & 64 Global Gold Markets',
          desc: 'Live 24K, 22K, 21K, and 18K gram prices, bullion bars, and sovereign coins separated from retail workmanship.',
        },
        {
          icon: TrendingUp,
          title: 'Live Forex & Currency Pairs',
          desc: 'Real-time tracking of USD/EGP, EUR/USD, GBP/USD, USD/SAR, USD/AED, and USD/KWD.',
        },
        {
          icon: Cpu,
          title: 'AI Technical Chart Analyst',
          desc: 'Automated candlestick structure analysis, key support/resistance zones, and live market alerts.',
        },
        {
          icon: Calculator,
          title: '15 Gold, Making-Fee & Zakat Calculators',
          desc: 'Instant workmanship calculator, Islamic Zakat (85g 24K nisab), bullion valuation, and pip calculators.',
        },
      ];

  const faqs = getAppLandingFaqs(!isAr);

  const navLink = (path: string, label: string) => (
    <a
      href={buildLocalizedPath(path, language)}
      onClick={(e) => {
        e.preventDefault();
        ga4Service.trackInternalNavigation(path, 'app_landing');
        onNavigatePath(path);
      }}
      className="inline-flex items-center gap-1.5 rounded-xl border border-white/12 bg-[#111115] px-3.5 py-2 text-xs font-bold text-[#D4D7DE] hover:border-[#C9A24B]/50 hover:text-[#F5F6F8] transition"
    >
      <span>{label}</span>
      <Chevron className="w-3.5 h-3.5 text-[#C9A24B]" />
    </a>
  );

  return (
    <div dir={dir} className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-8 animate-fadeIn">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-[#8A8F99]">
        <a
          href={buildLocalizedPath('/', language)}
          onClick={(e) => {
            e.preventDefault();
            onNavigateTab('home');
          }}
          className="hover:text-[#F5F6F8] transition"
        >
          {isAr ? 'الرئيسية' : 'Home'}
        </a>
        <Chevron className="w-3.5 h-3.5" />
        <span className="text-[#DFBE6F] font-bold">
          {isAr ? 'تطبيق نبض الذهب مباشر' : 'GoldPulse Live App'}
        </span>
      </nav>

      {/* Hero Section */}
      <section className="goldprice-panel rounded-3xl p-6 sm:p-10 border-[#C9A24B]/30 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 w-72 h-72 rounded-full bg-[#C9A24B]/12 blur-3xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2.5 px-3.5 py-1.5 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-xs font-black text-[#DFBE6F]">
              <ShieldCheck className="w-4 h-4" />
              <span>{isAr ? 'التطبيق الرسمي • App Store & Google Play' : 'Official App • App Store & Google Play'}</span>
            </div>

            <div className="flex items-center gap-3">
              <GoldPriceLogo variant="full" className="h-11 sm:h-12 w-auto" />
            </div>

            <h1 className="text-2xl sm:text-4xl font-black text-[#F5F6F8] leading-[1.3]">
              {isAr
                ? 'تطبيق نبض الذهب مباشر لمتابعة أسعار الذهب والفوركس والعملات لحظة بلحظة'
                : 'Official GoldPulse Live App for Live Gold, Forex & Currency Prices'}
            </h1>

            <p className="text-sm sm:text-base text-[#C8CBD2] leading-relaxed">
              {isAr
                ? 'منصتك المتكاملة في مصر والعالم العربي والأسواق العالمية لمتابعة أسعار الذهب عيار 24 و21 و18، دولار الصاغة والفجوة السعرية، أسعار الفوركس والبيتكوين، وحاسبات المصنعية والزكاة مع ودجت الشاشة الرئيسية ومحفظة Face ID وتنبيهات فورية على iPhone وiPad وAndroid وWindows.'
                : 'Your unified market hub for Egypt, MENA, and global markets — tracking live 24K/21K/18K gold, Egypt Sagha Gap, Forex pairs, Bitcoin, Home Screen Widgets, Face ID Gold Portfolio, and 17 smart calculators across iPhone, iPad, Android, and Windows.'}
            </p>

            {/* Primary Store CTAs */}
            <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3.5 pt-2">
              <a
                href={APP_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleAppStoreClick}
                className="goldprice-btn-gold px-6 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 shadow-xl transition"
              >
                <Smartphone className="w-5 h-5 text-[#050506]" />
                <span>{isAr ? 'تحميل للآيفون من App Store' : 'Download on the App Store'}</span>
                <ExternalLink className="w-4 h-4 text-[#050506]/80" />
              </a>

              <a
                href={PLAY_STORE_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={handleGooglePlayClick}
                className="goldprice-btn-gold px-6 py-3.5 rounded-2xl font-black text-sm flex items-center justify-center gap-2.5 shadow-xl transition"
              >
                <Smartphone className="w-5 h-5 text-[#050506]" />
                <span>{isAr ? 'تحميل للأندرويد من Google Play' : 'Get on Google Play'}</span>
                <ExternalLink className="w-4 h-4 text-[#050506]/80" />
              </a>

              <button
                type="button"
                onClick={() => void handleInstallPwaClick()}
                className="goldprice-btn-dark px-5 py-3.5 rounded-2xl font-black text-sm border border-[#C9A24B]/50 flex items-center justify-center gap-2.5 cursor-pointer hover:border-[#DFBE6F] transition"
              >
                <Download className="w-5 h-5 text-[#DFBE6F]" />
                <span>
                  {pwaState.isStandalone
                    ? isAr
                      ? 'مثبّت على جهازك بالفعل'
                      : 'Installed on Device'
                    : isAr
                    ? 'تثبيت نسخة الكمبيوتر (PWA)'
                    : 'Install Desktop Web App'}
                </span>
              </button>
            </div>

            {installNotice && (
              <div
                role="status"
                className="rounded-2xl border border-[#C9A24B]/45 bg-[#111115] p-4 text-xs sm:text-sm text-[#F5F6F8] leading-relaxed flex items-start gap-3"
              >
                <CheckCircle2 className="w-5 h-5 text-[#DFBE6F] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">{installNotice.text}</p>
                  {installNotice.mode === 'ios' && (
                    <div className="flex items-center gap-3 pt-1 text-xs text-[#B0B5BF]">
                      <span className="inline-flex items-center gap-1">
                        <Share className="w-3.5 h-3.5 text-[#DFBE6F]" /> Share
                      </span>
                      <span>→</span>
                      <span className="inline-flex items-center gap-1">
                        <PlusSquare className="w-3.5 h-3.5 text-[#DFBE6F]" /> Add to Home Screen
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <AppStoreBadge
                href={APP_STORE_URL}
                onClick={handleAppStoreClick}
              />
              <GooglePlayBadge
                href={PLAY_STORE_URL}
                onClick={handleGooglePlayClick}
              />
              <span className="text-xs text-[#8A8F99] font-mono">
                Bundle / Package ID: <strong className="text-[#D4D7DE]">com.goldpulselive.live</strong>
              </span>
            </div>
          </div>

          {/* Right Card: Cross-Device PWA & Native Matrix */}
          <div className="lg:col-span-5 space-y-3.5">
            <div className="rounded-2xl bg-[#111115] border border-white/12 p-5 space-y-4">
              <div className="flex items-center gap-3 pb-3 border-b border-white/10">
                <img
                  src="/assets/goldprice/goldprice-gp-icon-sm.webp?v=gp3"
                  alt="GoldPulse Live"
                  className="w-12 h-12 rounded-xl object-contain bg-[#050506] p-1 border border-[#C9A24B]/40"
                />
                <div>
                  <h2 className="text-base font-black text-[#F5F6F8]">GoldPulse Live App &amp; PWA</h2>
                  <p className="text-xs text-[#8A8F99]">
                    {isAr ? 'تجربة مستقلة سريعة على جميع الأنظمة' : 'Fast standalone experience across devices'}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div className="rounded-xl bg-[#0A0A0D] border border-white/10 p-3 flex items-start gap-2.5">
                  <Monitor className="w-4 h-4 text-[#DFBE6F] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-black text-[#F5F6F8]">
                      {isAr ? 'Windows (Chrome & Edge — تطبيق مستقل)' : 'Windows (Chrome & Edge — Standalone Window)'}
                    </div>
                    <p className="text-[#8A8F99] mt-0.5">
                      {isAr
                        ? 'اضغط "تثبيت GoldPulse Live على جهازك" أو أيقونة التثبيت بشريط العنوان لتشغيل المنصة بأيقونة GoldPulse Live على سطح المكتب وقائمة ابدأ.'
                        : 'Click "Install GoldPulse Live on Your Device" to launch GoldPulse Live in its own desktop window with taskbar shortcut.'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0A0A0D] border border-white/10 p-3 flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="font-black text-[#F5F6F8]">
                      {isAr ? 'Android (Google Play الرسمي)' : 'Android (Official Google Play)'}
                    </div>
                    <p className="text-[#8A8F99] mt-0.5">
                      {isAr
                        ? 'تنبيهات لحظية للأسعار والتوصيات وتحليل الشارت مباشرة من متجر Google Play.'
                        : 'Native Android experience with real-time price alerts, signals, and chart analysis.'}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#0A0A0D] border border-[#C9A24B]/35 p-3 flex items-start gap-2.5">
                  <Smartphone className="w-4 h-4 text-[#DFBE6F] shrink-0 mt-0.5" />
                  <div>
                    <div className="font-black text-[#F5F6F8]">
                      {isAr ? 'iPhone & iPad (Apple App Store الرسمي)' : 'iPhone & iPad (Official Apple App Store)'}
                    </div>
                    <p className="text-[#8A8F99] mt-0.5">
                      {isAr
                        ? 'متاح رسمياً على متجر أبل مع ودجت الشاشة الرئيسية الحية، محفظة الذهب بـ Face ID، وإشعارات الأسعار الفورية.'
                        : 'Officially live on the Apple App Store with Home Screen Widgets, Face ID Gold Portfolio, and instant push price alerts.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Highlights */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {features.map((f, idx) => {
          const Icon = f.icon;
          return (
            <div key={idx} className="goldprice-card rounded-2xl p-5 space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-[#16130C] border border-[#C9A24B]/35 flex items-center justify-center text-[#DFBE6F]">
                <Icon className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-black text-[#F5F6F8]">{f.title}</h2>
              <p className="text-xs text-[#B0B5BF] leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </section>

      {/* FAQs */}
      <section className="goldprice-panel rounded-3xl p-6 sm:p-8 space-y-4">
        <h2 className="text-xl font-black text-[#F5F6F8]">
          {isAr ? 'الأسئلة الشائعة حول تثبيت تطبيق نبض الذهب مباشر' : 'GoldPulse Live App & PWA Installation FAQ'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {faqs.map((item, i) => (
            <div key={i} className="rounded-2xl bg-[#111115] border border-white/10 p-4 space-y-2">
              <h3 className="text-sm font-black text-[#DFBE6F]">{item.q}</h3>
              <p className="text-xs text-[#C8CBD2] leading-relaxed">{item.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Internal Discovery */}
      <div className="flex flex-wrap gap-2.5">
        {navLink('/gold-prices/egypt', isAr ? 'أسعار الذهب في مصر' : 'Gold Price Egypt')}
        {navLink('/forex', isAr ? 'أسعار الفوركس والعملات' : 'Live Forex Rates')}
        {navLink('/gold-index', isAr ? 'مؤشر الذهب' : 'Gold Index')}
        {navLink('/cryptocurrencies', isAr ? 'العملات الرقمية' : 'Cryptocurrencies')}
        {navLink('/articles', isAr ? 'مكتبة المقالات المالية' : 'Financial Articles')}
        {navLink('/tools', isAr ? 'حاسبة الذهب والأدوات' : 'Gold Calculators')}
      </div>
    </div>
  );
};
