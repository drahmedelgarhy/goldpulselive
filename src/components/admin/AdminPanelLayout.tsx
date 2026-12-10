import React, { useState, useEffect } from 'react';
import {
  Activity,
  Archive,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  Coins,
  Cpu,
  Crosshair,
  DollarSign,
  FileText,
  Globe,
  GraduationCap,
  Headphones,
  HelpCircle,
  History,
  Image as ImageIcon,
  Languages,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Megaphone,
  Menu as MenuIcon,
  Newspaper,
  Palette,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Store,
  Trash2,
  TrendingUp,
  User,
  Users,
  X,
  Zap,
  Sparkles,
} from 'lucide-react';
import { GoldPriceLogo } from '../brand/GoldPriceLogo';
import { adminService, AdminNotification } from '../../services/adminService';
import { UsersAdminView } from './views/UsersAdminView';
import { MembershipsAdminView } from './views/MembershipsAdminView';
import { AffiliateAdminView } from './views/AffiliateAdminView';
import { PaymentsAdminView } from './views/PaymentsAdminView';
import { SupportTicketsAdminView } from './views/SupportTicketsAdminView';
import { EmailCenterAdminView } from './views/EmailCenterAdminView';
import { NotificationsAdminView } from './views/NotificationsAdminView';
import { LocalGoldSourcesAdminView } from './views/LocalGoldSourcesAdminView';
import { TokensAdminView } from './views/TokensAdminView';
// Academy & Trading Signals views intentionally excluded on GoldPulse Live
import { AiChartAnalystAdmin } from './sections/AiChartAnalystAdmin';
import { LegalPagesAdminView } from './views/LegalPagesAdminView';
import { SocialMediaAdminView } from './views/SocialMediaAdminView';
import { AuthProvidersAdminView } from './views/AuthProvidersAdminView';
import { GoogleServicesAdminView } from './views/GoogleServicesAdminView';
import { HeroManagerAdminView } from './views/HeroManagerAdminView';
import { FooterAdminView } from './views/FooterAdminView';
import { AiStudioAdminView } from './ai/AiStudioAdminView';
import { PlatformOversightAdminView } from './views/PlatformOversightAdminView';
import { WebBundlesAdminView } from './views/WebBundlesAdminView';

import { AdminCredentialsModal } from './AdminCredentialsModal';
import { AdminGlobalSearchModal } from './AdminGlobalSearchModal';
import {
  AdminModuleId,
  AdminRoleName,
  MASTER_MODULES_26,
  masterApiFetch,
} from './master/masterApiClient';
import { MasterExecutiveOverview } from './master/MasterExecutiveOverview';
import { PlatformAnalyticsAdminView } from './views/PlatformAnalyticsAdminView';
import { MasterCmsWorkspace } from './master/MasterCmsWorkspace';
import { MasterPageBuilderView } from './master/MasterPageBuilderView';
import { MasterDesignAndNavView } from './master/MasterDesignAndNavView';
import { MasterNewsroomAndGoldView } from './master/MasterNewsroomAndGoldView';
import { MasterSeoAndTranslationsView } from './master/MasterSeoAndTranslationsView';
import { MasterGovernanceAndSecurityView } from './master/MasterGovernanceAndSecurityView';
import { MasterEncyclopediaView } from './master/MasterEncyclopediaView';

const AlSaghaAdminView = React.lazy(() => import('./views/AlSaghaAdminView'));
const CommunityAdminView = React.lazy(() => import('./views/CommunityAdminView'));
const ArticleAnalyticsAdminView = React.lazy(() => import('./views/ArticleAnalyticsAdminView'));
const AiExpertAdminView = React.lazy(() => import('./views/AiExpertAdminView'));

interface AdminPanelLayoutProps {
  onLogout: () => void;
  onNavigateHome?: () => void;
  initialPermissions?: {
    actor?: { email?: string; role?: AdminRoleName };
    role?: AdminRoleName;
    accessibleModules?: AdminModuleId[];
  } | null;
}

interface SidebarNavItem {
  key: string;
  moduleId: AdminModuleId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeNum?: number;
}

interface SidebarCategory {
  id: string;
  titleAr: string;
  items: SidebarNavItem[];
}

const LEGACY_VIEW_ALIASES: Record<string, string> = {
  dashboard: 'overview',
  builder: 'page-builder',
  menu: 'navigation',
  media: 'media-library',
  news: 'cms-articles',
  seo: 'seo-manager',
  'seo-social': 'seo-manager',
  'ads-manager': 'ads-center',
  'app-links': 'app-downloads',
  'download-center': 'app-downloads',
  'web-bundles': 'ota-bundles',
  ota: 'ota-bundles',
  analytics: 'master-analytics',
  'article-analytics': 'article-analytics',
  'articles-analytics': 'article-analytics',
  system: 'backup-restore',
  notifications: 'notifications-center',
  'market-apis': 'market-providers',
  'email-service': 'email-center',
  alsagha: 'al-sagha',
  al_sagha: 'al-sagha',
  community: 'community-admin',
  'community-moderation': 'community-admin',
  'ai-expert': 'ai-expert-admin',
  'ai-expert-admin': 'ai-expert-admin',
};

const SIDEBAR_CATEGORIES: SidebarCategory[] = [
  {
    id: 'command',
    titleAr: 'القيادة والتقارير',
    items: [
      { key: 'overview', moduleId: 'overview', label: 'النظرة التنفيذية الشاملة', icon: Activity, badgeNum: 1 },
      { key: 'master-analytics', moduleId: 'analytics', label: 'التحليلات والتقارير الصادقة', icon: BarChart3, badgeNum: 22 },
      { key: 'article-analytics', moduleId: 'analytics', label: 'تحليلات المقالات المتقدمة', icon: FileText, badgeNum: 29 },
    ],
  },
  {
    id: 'editorial',
    titleAr: 'المحتوى وغرفة الأخبار',
    items: [
      { key: 'cms-articles', moduleId: 'cms_articles', label: 'المقالات والأخبار (CMS)', icon: FileText, badgeNum: 7 },
      { key: 'automated-newsroom', moduleId: 'automated_newsroom', label: 'غرفة الأخبار الآلية', icon: Newspaper, badgeNum: 8 },
      { key: 'gold-publishing', moduleId: 'gold_publishing', label: 'محرك نشر أسعار الذهب', icon: Coins, badgeNum: 9 },
      { key: 'editorial-scheduler', moduleId: 'gold_publishing', label: 'المجدول التحريري الدائم', icon: CalendarClock },
      { key: 'encyclopedia', moduleId: 'cms_articles', label: 'الموسوعة المالية الدائمة', icon: BookOpen },
    ],
  },
  {
    id: 'design_seo',
    titleAr: 'الصفحات، التصميم، السيو والترجمة',
    items: [
      { key: 'website-content', moduleId: 'website_content', label: 'محتوى صفحات الموقع (17)', icon: Layers, badgeNum: 2 },
      { key: 'page-builder', moduleId: 'page_builder', label: 'منشئ الصفحات المرئي', icon: Layers, badgeNum: 3 },
      { key: 'design-theme', moduleId: 'design_theme', label: 'مدير التصميم والسمات', icon: Palette, badgeNum: 4 },
      { key: 'navigation', moduleId: 'navigation', label: 'مدير القوائم والتنقل', icon: MenuIcon, badgeNum: 5 },
      { key: 'media-library', moduleId: 'media_library', label: 'مكتبة الوسائط والأصول', icon: ImageIcon, badgeNum: 6 },
      { key: 'seo-manager', moduleId: 'seo', label: 'إدارة السيو (SEO)', icon: Globe, badgeNum: 10 },
      { key: 'translations', moduleId: 'translations', label: 'إدارة الترجمة (14 لغة)', icon: Languages, badgeNum: 11 },
    ],
  },
  {
    id: 'commerce',
    titleAr: 'الأعضاء، الاشتراكات والدعم',
    items: [
      { key: 'al-sagha', moduleId: 'al_sagha', label: 'سوق الصاغة ودليل المحلات', icon: Store, badgeNum: 27 },
      { key: 'community-admin', moduleId: 'users', label: 'إدارة مجتمع نبض الذهب', icon: Users, badgeNum: 28 },
      { key: 'users', moduleId: 'users', label: 'الأعضاء والمستخدمون', icon: Users, badgeNum: 12 },
      { key: 'memberships', moduleId: 'memberships', label: 'العضويات والاشتراكات', icon: Award, badgeNum: 13 },
      { key: 'payments', moduleId: 'payments', label: 'مدفوعات اشتراكات USDT', icon: DollarSign, badgeNum: 14 },
      { key: 'tokens-admin', moduleId: 'payments', label: 'إدارة توكنز الأعضاء', icon: Coins },
      { key: 'affiliate', moduleId: 'affiliate', label: 'التسويق بالعمولة', icon: TrendingUp, badgeNum: 15 },
      { key: 'support-tickets', moduleId: 'users', label: 'الدعم الفني والتذاكر', icon: Headphones },
    ],
  },
  {
    id: 'markets',
    titleAr: 'التداول، الشارت ومزودو السوق',
    items: [
      { key: 'ai-chart-analyst', moduleId: 'chart_analyst', label: 'تحليل الشارت الفني بالذكاء الاصطناعي', icon: Cpu, badgeNum: 17 },
      { key: 'ai-expert-admin', moduleId: 'chart_analyst', label: 'خبير نبض الذهب الذكي (AI)', icon: Sparkles, badgeNum: 30 },
      { key: 'market-providers', moduleId: 'market_providers', label: 'مزودو السوق والأسعار الحية', icon: Radio, badgeNum: 18 },
      { key: 'egypt-local-gold', moduleId: 'market_providers', label: 'تسعير الذهب المحلي (مصر)', icon: Coins },
    ],
  },
  {
    id: 'governance',
    titleAr: 'القنوات، الحوكمة والأمان',
    items: [
      { key: 'notifications-center', moduleId: 'notifications', label: 'مركز الإشعارات | Notifications Center', icon: Bell, badgeNum: 19 },
      { key: 'email-center', moduleId: 'notifications', label: 'مركز البريد الإلكتروني', icon: Mail },
      { key: 'app-downloads', moduleId: 'app_downloads', label: 'مركز تحميل التطبيقات', icon: Smartphone, badgeNum: 20 },
      { key: 'ota-bundles', moduleId: 'app_downloads', label: 'تحديثات التطبيق الفورية (OTA)', icon: Smartphone },
      { key: 'ads-center', moduleId: 'ads', label: 'إدارة الإعلانات والبنرات', icon: Megaphone, badgeNum: 21 },
      { key: 'system-config', moduleId: 'system_config', label: 'إعدادات النظام والمفاتيح', icon: Settings, badgeNum: 23 },
      { key: 'local-ai', moduleId: 'system_config', label: 'نماذج الذكاء المحلي (Local AI)', icon: Cpu },
      { key: 'audit-logs', moduleId: 'audit_logs', label: 'سجل التدقيق والإصدارات', icon: History, badgeNum: 24 },
      { key: 'backup-restore', moduleId: 'backup_restore', label: 'النسخ الاحتياطي المشفر', icon: Archive, badgeNum: 25 },
      { key: 'roles-permissions', moduleId: 'roles_permissions', label: 'الأدوار والصلاحيات (11 دور)', icon: ShieldCheck, badgeNum: 26 },
    ],
  },
];

export const AdminPanelLayout: React.FC<AdminPanelLayoutProps> = ({
  onLogout,
  onNavigateHome,
  initialPermissions,
}) => {
  const [activeView, setActiveView] = useState<string>('overview');
  const [isSidebarMobileOpen, setIsSidebarMobileOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // RBAC Actor & Permissions hydrated directly from unified /api/auth/session or /my-permissions
  const [actorEmail, setActorEmail] = useState<string>(initialPermissions?.actor?.email || '');
  const [actorRole, setActorRole] = useState<AdminRoleName | string>(
    initialPermissions?.role || initialPermissions?.actor?.role || 'Admin'
  );
  const [accessibleModules, setAccessibleModules] = useState<AdminModuleId[] | null>(
    Array.isArray(initialPermissions?.accessibleModules) ? initialPermissions.accessibleModules : null
  );

  // Modals & Dropdowns
  const [isCredentialsModalOpen, setIsCredentialsModalOpen] = useState<boolean>(false);
  const [isSearchModalOpen, setIsSearchModalOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState<boolean>(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);

  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const adminCreds = adminService.getAdminCredentials();

  const navigateToView = (rawKey: string) => {
    const mapped = LEGACY_VIEW_ALIASES[rawKey] || rawKey;
    setActiveView(mapped);
  };

  useEffect(() => {
    if (Array.isArray(initialPermissions?.accessibleModules) && initialPermissions.accessibleModules.length > 0) {
      if (initialPermissions.actor?.email) setActorEmail(initialPermissions.actor.email);
      if (initialPermissions.role || initialPermissions.actor?.role) {
        setActorRole(initialPermissions.role || initialPermissions.actor?.role || 'Admin');
      }
      setAccessibleModules(initialPermissions.accessibleModules);
      if (!initialPermissions.accessibleModules.includes('overview')) {
        const firstMatch = MASTER_MODULES_26.find((m) =>
          initialPermissions.accessibleModules!.includes(m.moduleId)
        );
        if (firstMatch) setActiveView(firstMatch.viewKey);
      }
      return;
    }

    let mounted = true;
    const fetchPermissions = async () => {
      try {
        const res = await masterApiFetch<{
          actor?: { email?: string; role?: AdminRoleName };
          role?: AdminRoleName;
          accessibleModules?: AdminModuleId[];
        }>('/my-permissions');
        if (!mounted) return;
        if (res.actor?.email) setActorEmail(res.actor.email);
        if (res.role || res.actor?.role) setActorRole(res.role || res.actor?.role || 'Admin');
        if (Array.isArray(res.accessibleModules)) {
          setAccessibleModules(res.accessibleModules);
          if (
            res.accessibleModules.length > 0 &&
            !res.accessibleModules.includes('overview')
          ) {
            const firstMatch = MASTER_MODULES_26.find((m) =>
              res.accessibleModules!.includes(m.moduleId)
            );
            if (firstMatch) setActiveView(firstMatch.viewKey);
          }
        }
      } catch {
        // Keep default fallback list if offline
      }
    };
    void fetchPermissions();
    return () => {
      mounted = false;
    };
  }, [initialPermissions]);

  useEffect(() => {
    const loadNotifs = () => {
      setNotifications(adminService.getAdminNotifications());
    };
    loadNotifs();
    const unsub = adminService.subscribe(loadNotifs);
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchModalOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  const handleReturnToSite = () => {
    if (onNavigateHome) {
      onNavigateHome();
    } else {
      window.history.pushState(null, '', '/');
      window.dispatchEvent(new Event('popstate'));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoToMemberDashboard = () => {
    window.history.pushState(null, '', '/dashboard');
    window.dispatchEvent(new Event('popstate'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const unreadCount = (notifications || []).filter((n) => n && !n.isRead).length;
  const allowedSet = accessibleModules ? new Set<AdminModuleId>(accessibleModules) : null;

  const visibleCategories = SIDEBAR_CATEGORIES.map((cat) => ({
    ...cat,
    items: allowedSet ? cat.items.filter((i) => allowedSet.has(i.moduleId)) : cat.items,
  })).filter((cat) => cat.items.length > 0);

  const activeModuleMeta =
    MASTER_MODULES_26.find((m) => m.viewKey === activeView) || MASTER_MODULES_26[0];

  const renderActiveView = () => {
    switch (activeView) {
      case 'overview':
        return (
          <MasterExecutiveOverview
            mode="overview"
            onNavigateView={navigateToView}
            onSuccessToast={showToast}
          />
        );
      case 'master-analytics':
        return (
          <PlatformAnalyticsAdminView
            onNavigateView={navigateToView}
            onSuccessToast={showToast}
          />
        );
      case 'article-analytics':
        return (
          <React.Suspense
            fallback={
              <div className="p-8 text-center text-xs text-[#9EA4B0]">
                جارٍ تحميل لوحة تحليلات المقالات المتقدمة...
              </div>
            }
          >
            <ArticleAnalyticsAdminView onSuccessToast={showToast} />
          </React.Suspense>
        );
      case 'website-content':
        return <MasterPageBuilderView mode="content" onSuccessToast={showToast} />;
      case 'page-builder':
        return <MasterPageBuilderView mode="builder" onSuccessToast={showToast} />;
      case 'design-theme':
        return <MasterDesignAndNavView initialTab="design" onSuccessToast={showToast} />;
      case 'navigation':
        return <MasterDesignAndNavView initialTab="navigation" onSuccessToast={showToast} />;
      case 'media-library':
        return <MasterDesignAndNavView initialTab="media" onSuccessToast={showToast} />;
      case 'cms-articles':
        return <MasterCmsWorkspace onSuccessToast={showToast} />;
      case 'automated-newsroom':
        return <MasterNewsroomAndGoldView initialTab="newsroom" onSuccessToast={showToast} />;
      case 'gold-publishing':
        return <MasterNewsroomAndGoldView initialTab="gold" onSuccessToast={showToast} />;
      case 'editorial-scheduler':
        return <MasterNewsroomAndGoldView initialTab="scheduler" onSuccessToast={showToast} />;
      case 'encyclopedia':
        return <MasterEncyclopediaView onSuccessToast={showToast} />;
      case 'local-ai':
        return <MasterNewsroomAndGoldView initialTab="local-ai" onSuccessToast={showToast} />;
      case 'seo-manager':
        return <MasterSeoAndTranslationsView initialTab="seo" onSuccessToast={showToast} />;
      case 'translations':
        return <MasterSeoAndTranslationsView initialTab="translations" onSuccessToast={showToast} />;
      case 'al-sagha':
        return (
          <React.Suspense
            fallback={
              <div className="p-8 rounded-2xl bg-[#0A0A0D] border border-white/10 text-center text-xs text-[#8A8F99]">
                جارٍ تحميل مركز التحكم في سوق الصاغة...
              </div>
            }
          >
            <AlSaghaAdminView onSuccessToast={showToast} />
          </React.Suspense>
        );
      case 'users':
        return <UsersAdminView onSuccessToast={showToast} />;
      case 'memberships':
        return <MembershipsAdminView onSuccessToast={showToast} />;
      case 'payments':
        return <PaymentsAdminView onSuccessToast={showToast} />;
      case 'tokens-admin':
        return <TokensAdminView onSuccessToast={showToast} />;
      case 'affiliate':
        return <AffiliateAdminView onSuccessToast={showToast} />;
      case 'support-tickets':
        return <SupportTicketsAdminView onSuccessToast={showToast} />;
      case 'ai-chart-analyst':
        return <AiChartAnalystAdmin />;
      case 'market-providers':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="market-providers"
            onSuccessToast={showToast}
          />
        );
      case 'egypt-local-gold':
        return <LocalGoldSourcesAdminView onSuccessToast={showToast} />;
      case 'notifications-center':
        return <NotificationsAdminView onSuccessToast={showToast} />;
      case 'email-center':
        return <EmailCenterAdminView />;
      case 'app-downloads':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="app-downloads"
            onSuccessToast={showToast}
          />
        );
      case 'ota-bundles':
        return <WebBundlesAdminView onSuccessToast={showToast} />;
      case 'ads-center':
        return (
          <MasterGovernanceAndSecurityView initialTab="ads" onSuccessToast={showToast} />
        );
      case 'system-config':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="system-config"
            onSuccessToast={showToast}
          />
        );
      case 'audit-logs':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="audit-logs"
            onSuccessToast={showToast}
          />
        );
      case 'backup-restore':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="backup-restore"
            onSuccessToast={showToast}
          />
        );
      case 'roles-permissions':
        return (
          <MasterGovernanceAndSecurityView
            initialTab="roles-permissions"
            onSuccessToast={showToast}
          />
        );
      // Secondary legacy specialist routes kept intact
      case 'hero-manager':
        return <HeroManagerAdminView onSuccessToast={showToast} />;
      case 'footer-manager':
        return <FooterAdminView onSuccessToast={showToast} />;
      case 'legal-pages':
        return <LegalPagesAdminView />;
      case 'social-media':
        return <SocialMediaAdminView onSuccessToast={showToast} />;
      case 'auth-providers':
        return <AuthProvidersAdminView />;
      case 'google-services':
        return <GoogleServicesAdminView />;
      case 'ai-studio':
        return <AiStudioAdminView />;
      case 'oversight':
        return (
          <PlatformOversightAdminView
            onSuccessToast={showToast}
            onNavigateView={(v) => navigateToView(String(v))}
          />
        );
      case 'community-admin':
        return (
          <React.Suspense
            fallback={
              <div className="p-8 rounded-2xl bg-[#0A0A0D] border border-white/10 text-center text-xs text-[#8A8F99]">
                جارٍ تحميل إدارة مجتمع نبض الذهب مباشر...
              </div>
            }
          >
            <CommunityAdminView onSuccessToast={showToast} />
          </React.Suspense>
        );
      case 'ai-expert-admin':
        return (
          <React.Suspense
            fallback={
              <div className="p-8 rounded-2xl bg-[#0A0A0D] border border-white/10 text-center text-xs text-[#8A8F99]">
                جارٍ تحميل مركز قيادة خبير نبض الذهب الذكي...
              </div>
            }
          >
            <AiExpertAdminView onSuccessToast={showToast} />
          </React.Suspense>
        );
      default:
        return (
          <MasterExecutiveOverview
            mode="overview"
            onNavigateView={navigateToView}
            onSuccessToast={showToast}
          />
        );
    }
  };

  const displayEmail = actorEmail || adminCreds.email;

  return (
    <div className="min-h-screen bg-[#050506] text-[#F5F6F8] flex flex-col font-['Cairo',sans-serif] dir-rtl antialiased">
      {/* Top Navbar */}
      <header className="fixed top-0 left-0 right-0 z-40 h-16 bg-[#0A0A0D]/95 backdrop-blur-xl border-b border-white/10 px-3 sm:px-4 shadow-2xl flex items-center">
        <div className="max-w-[1700px] w-full mx-auto flex items-center justify-between gap-2 sm:gap-4 min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 min-w-0">
            <button
              onClick={() => setIsSidebarMobileOpen(!isSidebarMobileOpen)}
              aria-label="Toggle Sidebar"
              className="lg:hidden p-2 rounded-xl bg-[#111115] text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 shrink-0 cursor-pointer"
            >
              <MenuIcon className="w-5 h-5" />
            </button>

            <div
              className="flex items-center gap-2.5 cursor-pointer shrink-0"
              onClick={() => setActiveView('overview')}
            >
              <span className="hidden lg:inline-flex shrink-0">
                <GoldPriceLogo variant="full" hideSubtext className="h-8 lg:h-9 w-auto" />
              </span>
              <span className="inline-flex lg:hidden shrink-0">
                <GoldPriceLogo variant="icon" className="w-8 h-8 sm:w-9 sm:h-9" />
              </span>
              <span className="hidden xl:inline-block text-[10px] font-mono text-[#F5F6F8] bg-[#111115] px-2.5 py-0.5 rounded-full border border-[#C9A24B]/35 shrink-0 whitespace-nowrap">
                {actorRole}
              </span>
            </div>
          </div>

          {/* Ctrl+K Search Trigger */}
          <button
            onClick={() => setIsSearchModalOpen(true)}
            className="hidden xl:flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#111115] border border-white/10 text-xs text-[#B0B5BF] hover:border-[#C9A24B]/40 hover:text-[#F5F6F8] transition-all w-64 2xl:w-80 justify-between cursor-pointer shrink-0 whitespace-nowrap"
          >
            <span className="flex items-center gap-2 truncate">
              <Search className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span className="truncate">البحث الشامل في 26 وحدة...</span>
            </span>
            <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-[#050506] text-[#B0B5BF] rounded border border-white/10 shrink-0">
              Ctrl+K
            </kbd>
          </button>

          {/* Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 relative shrink-0">
            <button
              onClick={() => setIsSearchModalOpen(true)}
              aria-label="البحث الشامل"
              title="البحث الشامل في 26 وحدة (Ctrl+K)"
              className="xl:hidden p-2 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 transition-all cursor-pointer shrink-0"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              onClick={handleGoToMemberDashboard}
              className="hidden md:flex px-3.5 py-2 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#F5F6F8] border border-white/15 hover:border-[#C9A24B]/35 font-bold text-xs transition-all items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              title="الانتقال إلى لوحة العضو بنفس الجلسة"
            >
              <LayoutDashboard className="w-4 h-4 text-[#D4D7DE] shrink-0" />
              <span>لوحة العضو</span>
            </button>

            <button
              onClick={handleReturnToSite}
              className="px-2.5 sm:px-3.5 py-2 rounded-2xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs transition-all shadow-xl flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
              title="الرجوع إلى الموقع الرئيسي بدون تسجيل خروج"
            >
              <Globe className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">← الموقع الرئيسي</span>
            </button>

            {/* Notifications Bell */}
            <div className="relative shrink-0">
              <button
                onClick={() => {
                  setIsNotificationOpen(!isNotificationOpen);
                  setIsProfileMenuOpen(false);
                }}
                aria-label="مركز الإشعارات الإدارية"
                className="p-2 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10 transition-all relative cursor-pointer shrink-0"
                title="مركز الإشعارات الإدارية"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 bg-[#C9A24B] text-[#050506] text-[9px] font-mono font-black rounded-full flex items-center justify-center border border-[#0A0A0D]">
                    {unreadCount}
                  </span>
                )}
              </button>

              {isNotificationOpen && (
                <div className="fixed inset-x-3 top-[4.25rem] sm:inset-x-auto sm:top-auto sm:absolute sm:left-0 sm:mt-2 sm:w-96 max-h-[calc(100vh-5.5rem)] overflow-y-auto bg-[#0A0A0D] border border-[#C9A24B]/35 rounded-3xl shadow-2xl z-50 p-4 text-right">
                  <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-3">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-[#D4D7DE]" />
                      <span className="text-xs font-black text-[#F5F6F8]">مركز الإشعارات والتنبيهات</span>
                    </div>
                    {unreadCount > 0 && (
                      <button
                        onClick={() => {
                          adminService.markAllNotificationsRead();
                          showToast('تم تعليم جميع الإشعارات كمقروءة');
                        }}
                        className="text-[10px] font-bold text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1"
                      >
                        <CheckCheck className="w-3 h-3" />
                        <span>قراءة الكل</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pl-1">
                    {notifications.length === 0 ? (
                      <div className="py-8 text-center text-xs text-[#8A8F99] font-bold">
                        لا توجد إشعارات حالية
                      </div>
                    ) : (
                      notifications.map((notif) => (
                        <div
                          key={notif.id}
                          className={`p-3 rounded-2xl border transition-all text-xs relative ${
                            notif.isRead
                              ? 'bg-[#111115]/60 border-white/10 text-[#8A8F99]'
                              : 'bg-[#111115] border-[#C9A24B]/35 text-[#F5F6F8]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-bold flex items-center gap-1.5">
                              {!notif.isRead && <span className="w-2 h-2 rounded-full bg-[#C9A24B] shrink-0" />}
                              <span>{notif.title}</span>
                            </div>
                            <span className="text-[9px] text-[#8A8F99] font-mono shrink-0">{notif.createdAt}</span>
                          </div>
                          <p className="text-[11px] text-[#D4D7DE] mt-1 line-clamp-2 leading-relaxed">
                            {notif.message}
                          </p>
                          <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10">
                            {notif.relatedLink ? (
                              <button
                                onClick={() => {
                                  adminService.markNotificationRead(notif.id);
                                  navigateToView(notif.relatedLink!);
                                  setIsNotificationOpen(false);
                                }}
                                className="text-[10px] font-bold text-[#D4D7DE] hover:text-[#F5F6F8] hover:underline flex items-center gap-1"
                              >
                                <span>الانتقال للصفحة</span>
                                <ChevronRight className="w-3 h-3 rotate-180" />
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              onClick={() => adminService.deleteNotification(notif.id)}
                              className="text-[#8A8F99] hover:text-[#F5F6F8] p-1"
                              title="حذف الإشعار"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative shrink-0">
              <button
                onClick={() => {
                  setIsProfileMenuOpen(!isProfileMenuOpen);
                  setIsNotificationOpen(false);
                }}
                className="flex items-center gap-2 p-1.5 rounded-2xl bg-[#111115] hover:bg-[#17171D] text-[#D4D7DE] border border-white/10 transition-all cursor-pointer shrink-0"
              >
                <div className="w-7 h-7 rounded-xl bg-[#C9A24B] flex items-center justify-center text-[#050506] font-black text-xs shrink-0">
                  {displayEmail.charAt(0).toUpperCase()}
                </div>
                <span className="hidden md:inline text-xs font-bold text-[#F5F6F8] max-w-[130px] truncate">
                  {displayEmail.split('@')[0]}
                </span>
              </button>

              {isProfileMenuOpen && (
                <div className="fixed inset-x-3 top-[4.25rem] sm:inset-x-auto sm:top-auto sm:absolute sm:left-0 sm:mt-2 sm:w-64 max-h-[calc(100vh-5.5rem)] overflow-y-auto bg-[#0A0A0D] border border-white/15 rounded-3xl shadow-2xl z-50 p-2 text-right space-y-1">
                  <div className="p-3 border-b border-white/10 bg-[#111115] rounded-2xl mb-1">
                    <div className="text-xs font-black text-[#F5F6F8] truncate">{displayEmail}</div>
                    <div className="text-[10px] text-[#D4D7DE] font-bold mt-0.5 font-mono">
                      {actorRole} • Master Control
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setIsProfileModalOpen(true);
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#D4D7DE] hover:bg-[#111115] hover:text-[#F5F6F8] flex items-center gap-2.5 transition-all"
                  >
                    <User className="w-4 h-4" />
                    <span>الملف الشخصي وصلاحياتي</span>
                  </button>

                  <button
                    onClick={() => {
                      setIsCredentialsModalOpen(true);
                      setIsProfileMenuOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#D4D7DE] hover:bg-[#111115] hover:text-[#F5F6F8] flex items-center gap-2.5 transition-all"
                  >
                    <Lock className="w-4 h-4" />
                    <span>تغيير البريد وكلمة المرور</span>
                  </button>

                  <div className="border-t border-white/10 pt-1 mt-1">
                    <button
                      onClick={() => {
                        adminService.adminLogout();
                        onLogout();
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs font-bold text-[#B0B5BF] hover:bg-[#111115] hover:text-[#F5F6F8] flex items-center gap-2.5 transition-all"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Layout */}
      <div className="pt-16 max-w-[1700px] w-full mx-auto flex-1 flex min-h-screen">
        {/* Sidebar */}
        <aside
          className={`fixed lg:sticky top-16 right-0 h-[calc(100vh-64px)] w-68 bg-[#0A0A0D] border-l border-white/10 p-3 space-y-3 overflow-y-auto z-30 transition-transform duration-300 shrink-0 ${
            isSidebarMobileOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
          }`}
        >
          <div className="pb-2 border-b border-white/10 space-y-2">
            <div className="px-3 py-2 rounded-xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-between text-[11px]">
              <span className="text-[#B0B5BF] font-bold">الدور الحالي:</span>
              <span className="font-mono font-black text-[#F5F6F8]">{actorRole}</span>
            </div>
          </div>

          {visibleCategories.map((category) => (
            <div key={category.id} className="space-y-1">
              <div className="text-[10px] font-black text-[#8A8F99] px-2.5 pt-1 pb-0.5">
                {category.titleAr}
              </div>
              {category.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeView === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveView(item.key);
                      setIsSidebarMobileOpen(false);
                    }}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-between gap-2 cursor-pointer border ${
                      isActive
                        ? 'bg-[#C9A24B]/15 border-[#C9A24B]/45 text-[#F5F6F8]'
                        : 'border-transparent text-[#B0B5BF] hover:bg-[#111115] hover:text-[#F5F6F8]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <Icon className="w-3.5 h-3.5 shrink-0 text-[#D4D7DE]" />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {item.badgeNum !== undefined && (
                      <span className="text-[9px] font-mono text-[#8A8F99] shrink-0">
                        #{item.badgeNum}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Main View Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 overflow-y-auto space-y-4">
          {/* Contextual Help Tip Banner */}
          <div className="px-4 py-2.5 rounded-2xl bg-[#0A0A0D] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-2 text-[#D4D7DE]">
              <HelpCircle className="w-3.5 h-3.5 text-[#D4D7DE] shrink-0" />
              <span>{activeModuleMeta.tipAr}</span>
            </div>
            <span className="font-mono text-[10px] text-[#8A8F99]">
              Module #{activeModuleMeta.num} • {activeModuleMeta.moduleId}
            </span>
          </div>

          {renderActiveView()}
        </main>
      </div>

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 left-6 z-50 bg-[#0A0A0D] border border-[#C9A24B]/45 px-4 py-3 rounded-2xl shadow-2xl text-[#F5F6F8] text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#D4D7DE] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Profile Modal */}
      {isProfileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md dir-rtl">
          <div className="bg-[#0A0A0D] w-full max-w-md rounded-3xl border border-[#C9A24B]/35 shadow-2xl overflow-hidden relative text-right p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#D4D7DE]" />
                <h3 className="text-sm font-black text-[#F5F6F8]">الملف الشخصي وصلاحيات المسؤول</h3>
              </div>
              <button
                onClick={() => setIsProfileModalOpen(false)}
                className="p-1.5 rounded-xl bg-[#111115] text-[#B0B5BF] hover:text-[#F5F6F8]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#111115] rounded-2xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">البريد الإلكتروني المعتمد:</span>
                <span className="font-bold text-[#F5F6F8] font-mono text-sm">{displayEmail}</span>
              </div>

              <div className="p-3 bg-[#111115] rounded-2xl border border-white/10">
                <span className="text-[#8A8F99] block text-[10px]">الدور وصلاحية الوصول:</span>
                <span className="font-bold text-[#F5F6F8] font-mono">
                  {actorRole} ({accessibleModules ? `${accessibleModules.length}/26 وحدة` : 'كامل'})
                </span>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setIsProfileModalOpen(false);
                  setIsCredentialsModalOpen(true);
                }}
                className="w-full py-2.5 rounded-2xl bg-[#C9A24B] hover:brightness-110 text-[#050506] font-black text-xs transition-all cursor-pointer"
              >
                تعديل البريد أو كلمة المرور
              </button>
            </div>
          </div>
        </div>
      )}

      <AdminCredentialsModal
        isOpen={isCredentialsModalOpen}
        onClose={() => setIsCredentialsModalOpen(false)}
        onSuccessToast={showToast}
      />

      <AdminGlobalSearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        onSelectResult={(viewKey) => navigateToView(viewKey)}
        accessibleModules={accessibleModules || undefined}
      />
    </div>
  );
};
