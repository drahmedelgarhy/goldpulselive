import React, { useState, useEffect, useMemo } from 'react';
import Markdown from 'react-markdown';
import {
  Shield,
  ShieldCheck,
  FileText,
  Lock,
  AlertTriangle,
  HelpCircle,
  BookOpen,
  Info,
  Trash2,
  RefreshCw,
  Search,
  ChevronDown,
  ChevronUp,
  Printer,
  Share2,
  CheckCircle,
  Copy,
  ExternalLink,
  ArrowRight,
  ArrowLeft,
  Zap,
  BarChart2,
  User,
  Calculator,
  Mail,
  ShieldAlert,
  Globe,
  Smartphone,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { legalPagesService, LegalPageData, FaqItem, HelpGuideSection } from '../../services/legalPagesService';
import { InContentNativeAd } from '../ads/InContentNativeAd';
import { useAppConfig } from '../../providers/AppConfigProvider';
import { authService } from '../../services/authService';
import { firebaseAuthService } from '../../services/firebaseAuthService';
import { updateHeadMetaData } from '../../utils/seo';
import { buildLocalizedPath } from '../../utils/localeUrl';
import { APP_CONFIG } from '../../config/appConfig';

interface LegalPageViewProps {
  slug: string; // 'privacy' | 'terms' | 'cookies' | 'disclaimer' | 'risk-disclosure' | 'refund-policy' | 'delete-account' | 'about' | 'faq' | 'help-center'
  onNavigateTab: (tabId: string, subSlug?: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

export const LegalPageView: React.FC<LegalPageViewProps> = ({ slug, onNavigateTab, onOpenAuth }) => {
  const { language, t } = useAppConfig();
  const [pageData, setPageData] = useState<LegalPageData | undefined>(() => legalPagesService.getPageBySlug(slug));

  // Search filter for FAQ and Help Center
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFaqCategory, setSelectedFaqCategory] = useState<string>('all');
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});

  // Account Deletion State (Authenticated & Public Email-OTP Web Flow)
  const currentUser = authService.getCurrentUser();
  const activeProviders = authService.getActiveAuthProviders();
  const isGoogleOnlyUser =
    activeProviders.includes('google.com') && !activeProviders.includes('password');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteReason, setDeleteReason] = useState('');
  const [deleteAcknowledged, setDeleteAcknowledged] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteSuccess, setDeleteSuccess] = useState(false);
  const [deleteRequestId, setDeleteRequestId] = useState<string | null>(null);
  const [deleteCompletionNote, setDeleteCompletionNote] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Public Web Deletion (Firebase Authentication Only: Email Link / Password / Google)
  const [publicVerifyTab, setPublicVerifyTab] = useState<'email_link' | 'credentials'>('email_link');
  const [publicEmail, setPublicEmail] = useState('');
  const [publicPassword, setPublicPassword] = useState('');
  const [publicLinkSent, setPublicLinkSent] = useState(false);
  const [publicNotice, setPublicNotice] = useState<string | null>(null);
  const [isVerifyingFirebase, setIsVerifyingFirebase] = useState(false);
  const [needsEmailForLinkConfirm, setNeedsEmailForLinkConfirm] = useState(false);
  const [verifiedFbToken, setVerifiedFbToken] = useState<string | null>(null);
  const [verifiedFbEmail, setVerifiedFbEmail] = useState<string | null>(null);

  // Copy link toast state
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    const updated = legalPagesService.getPageBySlug(slug);
    setPageData(updated);
    setSearchQuery('');
    setDeleteSuccess(false);
    setDeleteError(null);
  }, [slug]);

  // Auto-complete incoming Firebase Email Link on /delete-account (Web & Android App Links)
  useEffect(() => {
    if (slug !== 'delete-account' || currentUser || typeof window === 'undefined') return;
    let cancelled = false;

    const tryProcessEmailLink = () => {
      if (!firebaseAuthService.isDeletionEmailLink(window.location.href)) return;

      const savedEmail = firebaseAuthService.getSavedDeletionEmail();
      if (!savedEmail) {
        setNeedsEmailForLinkConfirm(true);
        setPublicNotice(
          language === 'ar'
            ? 'تم التحقق من رابط Firebase. يرجى إدخال بريدك الإلكتروني لتأكيد الملكية وإتمام الحذف.'
            : 'Firebase email link detected. Please enter your email address to confirm ownership.'
        );
        return;
      }

      (async () => {
        setIsVerifyingFirebase(true);
        setDeleteError(null);
        const res = await authService.completeFirebaseDeletionEmailLink(savedEmail, window.location.href);
        if (cancelled) return;
        setIsVerifyingFirebase(false);
        if (!res.success || !res.idToken) {
          setDeleteError(res.message || 'تعذر التحقق من رابط Firebase Authentication.');
          return;
        }
        setPublicEmail(res.email || savedEmail);
        setVerifiedFbEmail(res.email || savedEmail);
        setVerifiedFbToken(res.idToken);
        setPublicNotice(res.message || null);
        try {
          window.history.replaceState({}, '', window.location.pathname);
        } catch {}
      })();
    };

    tryProcessEmailLink();
    window.addEventListener('goldprice:route', tryProcessEmailLink);
    return () => {
      cancelled = true;
      window.removeEventListener('goldprice:route', tryProcessEmailLink);
    };
  }, [slug, currentUser, language]);

  // Subscribe to service updates
  useEffect(() => {
    const unsub = legalPagesService.subscribe(() => {
      setPageData(legalPagesService.getPageBySlug(slug));
    });
    return () => unsub();
  }, [slug]);

  // SEO Update
  useEffect(() => {
    if (!pageData) return;

    const isAr = language === 'ar';
    const base = APP_CONFIG.PRODUCTION_BASE_URL.replace(/\/$/, '');
    const title = isAr ? pageData.metaTitleAr : pageData.metaTitleEn;
    const description = isAr ? pageData.metaDescriptionAr : pageData.metaDescriptionEn;
    const canonicalUrl = `${base}${buildLocalizedPath(`/${pageData.slug}`, language)}`;

    // Generate Schema.org JSON-LD structured data
    const schemas: object[] = [
      {
        '@type': 'WebPage',
        '@id': canonicalUrl,
        url: canonicalUrl,
        name: title,
        description: description,
        isPartOf: {
          '@type': 'WebSite',
          name: 'GoldPulse Live',
          url: base
        }
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: isAr ? 'الرئيسية' : 'Home',
            item: `${base}${buildLocalizedPath('/', language)}`
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: isAr ? pageData.titleAr : pageData.titleEn,
            item: canonicalUrl
          }
        ]
      }
    ];

    if (pageData.slug === 'faq' && pageData.faqItems) {
      schemas.push({
        '@type': 'FAQPage',
        mainEntity: pageData.faqItems.map((item) => ({
          '@type': 'Question',
          name: isAr ? item.questionAr : item.questionEn,
          acceptedAnswer: {
            '@type': 'Answer',
            text: isAr ? item.answerAr : item.answerEn
          }
        }))
      });
    }

    updateHeadMetaData({
      title,
      description,
      canonicalUrl,
      ogImage: pageData.ogImage,
      ogType: 'website',
      lang: language,
      noIndex: pageData.slug === 'delete-account',
      keywords: ['GoldPulse Live', pageData.titleAr, 'أسعار الذهب', 'التحليل الفني', 'goldpulselive.com'],
      schemas
    });
  }, [pageData, language]);

  // Extract Table of Contents for legal Markdown pages
  const headings = useMemo(() => {
    if (!pageData?.contentAr) return [];
    const content = language === 'ar' ? pageData.contentAr : pageData.contentEn;
    const matches = content.match(/^##\s+(.+)$/gm);
    if (!matches) return [];
    return matches.map((m) => m.replace(/^##\s+/, '').trim());
  }, [pageData, language]);

  const handleCopyLink = () => {
    if (typeof window !== 'undefined') {
      const url = `${legalPagesService.getBaseDomain()}/${slug}`;
      navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 3000);
    }
  };

  const handlePrint = () => {
    if (typeof window !== 'undefined') {
      window.print();
    }
  };

  const toggleFaq = (id: string) => {
    setOpenFaqIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Handle Authenticated Account Deletion Submission
  const handleDeleteAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      setDeleteError(
        language === 'ar'
          ? 'يرجى تسجيل الدخول أو استخدام نموذج التحقق بالبريد الإلكتروني أدناه.'
          : 'Please log in or use the email verification form below.'
      );
      return;
    }
    if (!deleteAcknowledged) {
      setDeleteError(
        language === 'ar'
          ? 'يرجى تأكيد فهمك بأن عملية الحذف نهائية ولا يمكن التراجع عنها.'
          : 'Please confirm that you understand account deletion is permanent.'
      );
      return;
    }
    if (!isGoogleOnlyUser && !deletePassword.trim()) {
      setDeleteError(
        language === 'ar'
          ? 'يرجى إدخال كلمة المرور الحالية لتأكيد هويتك قبل حذف الحساب.'
          : 'Please enter your current password to verify your identity.'
      );
      return;
    }
    if (deleteConfirmText.trim().toLowerCase() !== 'delete' && deleteConfirmText.trim() !== 'حذف') {
      setDeleteError(
        language === 'ar'
          ? 'يرجى كتابة كلمة "حذف" أو "DELETE" في الحقل المخصص لتأكيد طلبك.'
          : 'Please type "DELETE" in the confirmation box.'
      );
      return;
    }

    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await authService.deleteOwnAccount({
        password: deletePassword || undefined,
        confirmationText: deleteConfirmText,
        reason: deleteReason || undefined,
        source: 'web',
        reauthMethod: isGoogleOnlyUser ? 'google' : 'password',
      });
      setIsDeleting(false);
      if (!res.success) {
        setDeleteError(res.message);
        return;
      }
      setDeleteRequestId(res.requestId || null);
      setDeleteCompletionNote(
        language === 'ar'
          ? 'تم حذف حسابك في Firebase وبياناتك الشخصية النشطة فوراً وإغلاق جميع جلساتك. تكتمل إزالة أي نسخ احتياطية خلال 48 ساعة كحد أقصى.'
          : 'Your Firebase account, active personal data, and sessions have been permanently deleted immediately. Backup purge completes within 48 hours.'
      );
      setDeleteSuccess(true);
    } catch {
      setIsDeleting(false);
      setDeleteError(
        language === 'ar'
          ? 'حدث خطأ أثناء تنفيذ الحذف، يرجى المحاولة لاحقاً.'
          : 'An error occurred during account deletion.'
      );
    }
  };

  // Handle Public Web Deletion — Step 1A: Send Firebase Email Link
  const handleSendFirebaseDeletionLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setPublicNotice(null);
    if (!publicEmail.trim() || !publicEmail.includes('@')) {
      setDeleteError(
        language === 'ar' ? 'يرجى إدخال عنوان بريد إلكتروني صحيح.' : 'Please enter a valid email address.'
      );
      return;
    }
    setIsVerifyingFirebase(true);
    if (needsEmailForLinkConfirm && typeof window !== 'undefined') {
      const done = await authService.completeFirebaseDeletionEmailLink(publicEmail, window.location.href);
      setIsVerifyingFirebase(false);
      if (!done.success || !done.idToken) {
        setDeleteError(done.message || 'تعذر التحقق من رابط Firebase Authentication.');
        return;
      }
      setNeedsEmailForLinkConfirm(false);
      setVerifiedFbEmail(done.email || publicEmail.trim().toLowerCase());
      setVerifiedFbToken(done.idToken);
      setPublicNotice(done.message || null);
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {}
      return;
    }

    const res = await authService.sendFirebaseDeletionEmailLink(publicEmail);
    setIsVerifyingFirebase(false);
    if (!res.success) {
      setDeleteError(res.message);
      return;
    }
    setPublicLinkSent(true);
    setPublicNotice(res.message);
  };

  // Handle Public Web Deletion — Step 1B: Verify with Firebase Email & Password
  const handleVerifyDeletionWithPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    setPublicNotice(null);
    setIsVerifyingFirebase(true);
    const res = await firebaseAuthService.verifyForDeletionWithEmailPassword(publicEmail, publicPassword);
    setIsVerifyingFirebase(false);
    if (!res.success || !res.idToken) {
      setDeleteError(res.message || 'تعذر التحقق من بيانات الحساب عبر Firebase Authentication.');
      return;
    }
    setVerifiedFbEmail(res.email || publicEmail.trim().toLowerCase());
    setVerifiedFbToken(res.idToken);
    setPublicNotice(
      language === 'ar'
        ? 'تم التحقق من هويتك عبر Firebase Authentication بنجاح. يمكنك الآن تأكيد الحذف النهائي.'
        : 'Verified via Firebase Authentication. You can now confirm permanent deletion.'
    );
  };

  // Handle Public Web Deletion — Step 1C: Verify with Firebase Google Sign-In
  const handleVerifyDeletionWithGoogle = async () => {
    setDeleteError(null);
    setPublicNotice(null);
    setIsVerifyingFirebase(true);
    const res = await firebaseAuthService.verifyForDeletionWithGoogle();
    setIsVerifyingFirebase(false);
    if (!res.success || !res.idToken) {
      setDeleteError(res.message || 'تعذر التحقق عبر Google (Firebase).');
      return;
    }
    setVerifiedFbEmail(res.email || null);
    setVerifiedFbToken(res.idToken);
    setPublicNotice(
      language === 'ar'
        ? 'تم التحقق من هويتك عبر Google (Firebase) بنجاح. يمكنك الآن تأكيد الحذف النهائي.'
        : 'Verified with Google (Firebase). You can now confirm permanent deletion.'
    );
  };

  // Handle Public Web Deletion — Step 2: Execute Deletion using Verified Firebase ID Token
  const handleExecuteFirebaseVerifiedDeletion = async (e: React.FormEvent) => {
    e.preventDefault();
    setDeleteError(null);
    if (!verifiedFbToken) {
      setDeleteError(
        language === 'ar'
          ? 'يرجى تأكيد هويتك عبر Firebase Authentication أولاً.'
          : 'Please verify your identity with Firebase Authentication first.'
      );
      return;
    }
    if (!deleteAcknowledged) {
      setDeleteError(
        language === 'ar'
          ? 'يرجى تأكيد فهمك بأن عملية الحذف نهائية.'
          : 'Please confirm that deletion is permanent.'
      );
      return;
    }
    if (deleteConfirmText.trim().toLowerCase() !== 'delete' && deleteConfirmText.trim() !== 'حذف') {
      setDeleteError(
        language === 'ar'
          ? 'يرجى كتابة كلمة "حذف" أو "DELETE" لتأكيد الطلب.'
          : 'Please type "DELETE" to confirm.'
      );
      return;
    }

    setIsDeleting(true);
    const res = await authService.deleteAccountWithFirebaseToken({
      firebaseIdToken: verifiedFbToken,
      confirmationText: deleteConfirmText,
      reason: deleteReason || undefined,
      source: 'web',
    });
    setIsDeleting(false);

    if (!res.success) {
      setDeleteError(res.message);
      return;
    }

    setDeleteRequestId(res.requestId || null);
    setDeleteCompletionNote(
      res.estimatedCompletion ||
        (language === 'ar'
          ? 'تم التحقق عبر Firebase Authentication وحذف الحساب وبيانات Firestore نهائياً.'
          : 'Verified via Firebase Authentication and account + Firestore data permanently deleted.')
    );
    setDeleteSuccess(true);
  };

  if (!pageData) {
    return (
      <div dir={language === 'ar' ? 'rtl' : 'ltr'} className="py-20 text-center space-y-4 max-w-lg mx-auto">
        <AlertTriangle className="w-12 h-12 text-[#D4D7DE] mx-auto" />
        <h2 className="text-xl font-bold text-[#F5F6F8]">الصفحة غير موجودة</h2>
        <p className="text-xs text-[#8A8F99]">
          الصفحة المطلوبة غير متاحة حالياً أو تم نقلها.
        </p>
        <button
          onClick={() => onNavigateTab('home')}
          className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs transition cursor-pointer"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  const isAr = language === 'ar';
  const title = isAr ? pageData.titleAr : pageData.titleEn;
  const subtitle = isAr ? pageData.subtitleAr : pageData.subtitleEn;
  const mainContent = isAr ? pageData.contentAr : pageData.contentEn;

  const getPageIcon = () => {
    switch (slug) {
      case 'privacy':
        return Lock;
      case 'terms':
        return FileText;
      case 'cookies':
        return Shield;
      case 'disclaimer':
        return AlertTriangle;
      case 'risk-disclosure':
        return ShieldAlert;
      case 'refund-policy':
        return RefreshCw;
      case 'delete-account':
        return Trash2;
      case 'about':
        return Info;
      case 'faq':
        return HelpCircle;
      case 'help-center':
        return BookOpen;
      default:
        return FileText;
    }
  };

  const PageIcon = getPageIcon();

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} className="space-y-8 animate-in fade-in duration-300">
      
      {/* Top Header Hero Banner */}
      <div className="bg-gradient-to-br from-[#0A0A0D] via-[#050506] to-[#111115] rounded-3xl p-6 sm:p-10 border border-white/10 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-80 bg-[#C9A24B]/5 rounded-full blur-3xl pointer-events-none" />
        
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-[#8A8F99] mb-4 font-medium flex-wrap">
          <button onClick={() => onNavigateTab('home')} className="hover:text-[#F5F6F8] transition-colors cursor-pointer">
            {isAr ? 'الرئيسية' : 'Home'}
          </button>
          <span>/</span>
          <span className="text-[#8A8F99]">
            {pageData.category === 'legal' ? (isAr ? 'المعلومات القانونية' : 'Legal Information') : (isAr ? 'الدعم والخدمات' : 'Support')}
          </span>
          <span>/</span>
          <span className="text-[#F5F6F8] font-bold">{title}</span>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#111115] border border-[#C9A24B]/35 text-[#D4D7DE] text-xs font-bold">
              <PageIcon className="w-4 h-4 text-[#D4D7DE]" />
              <span>{pageData.category === 'legal' ? (isAr ? 'وثيقة قانونية رسمية' : 'Official Legal Document') : (isAr ? 'دعم ومعلومات' : 'Support & Information')}</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-black text-[#F5F6F8] leading-tight">
              {title}
            </h1>
            
            <p className="text-xs sm:text-sm text-[#B0B5BF] leading-relaxed font-normal">
              {subtitle}
            </p>

            <div className="pt-2 flex items-center gap-4 text-[11px] text-[#8A8F99] font-mono">
              <span>{isAr ? 'الموقع الرسمي:' : 'Domain:'} <strong className="text-[#F5F6F8]">goldpulselive.com</strong></span>
              <span>•</span>
              <span>{isAr ? 'آخر تحديث:' : 'Updated:'} {pageData.updatedAt}</span>
            </div>
          </div>

          {/* Action Tools */}
          <div className="flex items-center gap-2.5 shrink-0 self-end sm:self-center">
            <button
              onClick={handleCopyLink}
              className="p-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] hover:text-[#F5F6F8] transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title={isAr ? 'نسخ رابط الصفحة' : 'Copy Page Link'}
            >
              {copiedLink ? <CheckCircle className="w-4 h-4 text-[#F5F6F8]" /> : <Copy className="w-4 h-4" />}
              <span className="hidden sm:inline">{copiedLink ? (isAr ? 'تم النسخ!' : 'Copied!') : (isAr ? 'مشاركة' : 'Share')}</span>
            </button>

            <button
              onClick={handlePrint}
              className="p-2.5 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/10 text-[#D4D7DE] hover:text-[#F5F6F8] transition-all flex items-center gap-1.5 text-xs font-bold cursor-pointer"
              title={isAr ? 'طباعة الوثيقة' : 'Print Document'}
            >
              <Printer className="w-4 h-4" />
              <span className="hidden sm:inline">{isAr ? 'طباعة' : 'Print'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* In-Content Ad Slot #1 (Informational/Readable Legal Pages ONLY — NEVER on delete-account or contact forms) */}
      {slug !== 'delete-account' && slug !== 'contact' && (
        <InContentNativeAd
          slotKey={`page:legal:${slug}:slot-1`}
          placement="content-slot-1"
          variant="compact-native"
          nativeVariant="native_banner"
          priority={7}
        />
      )}

      {/* Main Content Layout */}
      {slug === 'faq' ? (
        /* FAQ Custom Page View */
        <div className="space-y-6">
          {/* FAQ Search & Category Filter */}
          <div className="bg-[#0A0A0D] p-5 rounded-3xl border border-white/10 shadow-lg space-y-4">
            <div className="relative">
              <Search className="w-5 h-5 text-[#8A8F99] absolute top-3.5 right-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAr ? 'ابحث في الأسئلة الشائعة (مثال: العضويات، التوكنز، الموبايل)...' : 'Search FAQ (e.g. memberships, tokens, mobile)...'}
                className="w-full pr-11 pl-4 py-3 rounded-2xl bg-[#111115] border border-white/10 text-xs font-medium text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none text-xs font-bold">
              {[
                { id: 'all', labelAr: 'الكل', labelEn: 'All' },
                { id: 'registration', labelAr: 'التسجيل والحساب', labelEn: 'Account' },
                { id: 'memberships', labelAr: 'العضويات والاشتراكات', labelEn: 'Memberships' },
                { id: 'tokens', labelAr: 'توكنز الذكاء الاصطناعي', labelEn: 'AI Tokens' },
                { id: 'payments', labelAr: 'الدفع والفواتير', labelEn: 'Payments' },
                { id: 'apps', labelAr: 'التطبيقات والموبايل', labelEn: 'Apps' }
              ].map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedFaqCategory(cat.id)}
                  className={`px-4 py-2 rounded-xl shrink-0 transition-all cursor-pointer ${
                    selectedFaqCategory === cat.id
                      ? 'bg-[#C9A24B] text-[#050506] font-black'
                      : 'bg-[#111115] text-[#D4D7DE] hover:text-[#F5F6F8] border border-white/10'
                  }`}
                >
                  {isAr ? cat.labelAr : cat.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* FAQ Items List */}
          <div className="space-y-3">
            {(() => {
              const items = pageData.faqItems || [];
              const filtered = items.filter((item) => {
                const matchesCat = selectedFaqCategory === 'all' || item.category === selectedFaqCategory;
                const q = isAr ? item.questionAr : item.questionEn;
                const a = isAr ? item.answerAr : item.answerEn;
                const matchesQuery = !searchQuery.trim() || q.toLowerCase().includes(searchQuery.toLowerCase()) || a.toLowerCase().includes(searchQuery.toLowerCase());
                return matchesCat && matchesQuery;
              });

              if (filtered.length === 0) {
                return (
                  <div className="text-center py-12 bg-[#0A0A0D] rounded-3xl border border-white/10 p-6 space-y-2">
                    <HelpCircle className="w-10 h-10 text-[#8A8F99] mx-auto" />
                    <h3 className="font-bold text-sm text-[#F5F6F8]">لم يتم العثور على سؤال يطابق البحث</h3>
                    <p className="text-xs text-[#8A8F99]">جرب كتابة الكلمات الدالة بشكل مختلف أو جرب اختيار قسم آخر.</p>
                  </div>
                );
              }

              return filtered.map((item) => {
                const isOpen = !!openFaqIds[item.id];
                return (
                  <div
                    key={item.id}
                    className="bg-[#0A0A0D] rounded-2xl border border-white/10 overflow-hidden transition-all shadow-sm hover:border-[#C9A24B]/45"
                  >
                    <button
                      onClick={() => toggleFaq(item.id)}
                      className="w-full text-right px-5 py-4 flex items-center justify-between gap-4 cursor-pointer font-bold text-sm text-[#F5F6F8]"
                    >
                      <span className="flex items-center gap-3">
                        <HelpCircle className="w-5 h-5 text-[#D4D7DE] shrink-0" />
                        <span>{isAr ? item.questionAr : item.questionEn}</span>
                      </span>
                      {isOpen ? <ChevronUp className="w-5 h-5 text-[#8A8F99] shrink-0" /> : <ChevronDown className="w-5 h-5 text-[#8A8F99] shrink-0" />}
                    </button>

                    {isOpen && (
                      <div className="px-5 pb-5 pt-1 text-xs sm:text-sm text-[#B0B5BF] leading-relaxed border-t border-white/10 bg-[#111115]">
                        {isAr ? item.answerAr : item.answerEn}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      ) : slug === 'help-center' ? (
        /* Help Center Custom View */
        <div className="space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {(pageData.helpGuideSections || []).map((section) => (
              <div
                key={section.id}
                className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/10 shadow-xl space-y-3 hover:border-[#C9A24B]/45 transition-all"
              >
                <div className="w-10 h-10 rounded-2xl bg-[#111115] border border-[#C9A24B]/35 flex items-center justify-center text-[#D4D7DE]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <h3 className="font-extrabold text-base text-[#F5F6F8]">
                  {isAr ? section.titleAr : section.titleEn}
                </h3>
                <p className="text-xs text-[#B0B5BF] leading-relaxed">
                  {isAr ? section.contentAr : section.contentEn}
                </p>
              </div>
            ))}
          </div>

          {/* Additional Help Center CTAs */}
          <div className="bg-[#0A0A0D] p-8 rounded-3xl border border-white/10 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2 text-center md:text-right">
              <h3 className="font-extrabold text-lg text-[#F5F6F8]">هل تحتاج إلى مساعدة إضافية أو لديك استفسار محدد؟</h3>
              <p className="text-xs text-[#8A8F99]">فريق خدمة العملاء متواجد على مدار الساعة لمساعدتك في أي وقت.</p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => onNavigateTab('contact')}
                className="px-6 py-3 rounded-2xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer"
              >
                تواصل مع الدعم الفني
              </button>
            </div>
          </div>
        </div>
      ) : slug === 'delete-account' ? (
        /* Delete Account Portal View */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form Column */}
          <div className="lg:col-span-2 bg-[#0A0A0D] p-6 sm:p-8 rounded-3xl border border-white/10 shadow-xl space-y-6">
            <div className="border-b border-white/10 pb-4">
              <h2 className="text-lg font-bold text-[#F5F6F8] flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-[#D4D7DE]" />
                <span>تنفيذ طلب حذف الحساب نهائياً</span>
              </h2>
              <p className="text-xs text-[#8A8F99] mt-1">
                امتثالاً لسياسات Google Play وApple App Store لحماية خصوصية المستخدمين.
              </p>
            </div>

            {deleteSuccess ? (
              <div className="p-6 rounded-2xl bg-[#111115] border border-emerald-500/35 text-center space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
                <h3 className="font-bold text-base text-[#F5F6F8]">
                  {isAr ? 'تم تأكيد وتنفيذ طلب حذف الحساب بنجاح' : 'Account Deletion Confirmed'}
                </h3>
                {deleteRequestId && (
                  <div className="inline-block px-4 py-1.5 rounded-xl bg-[#050506] border border-[#C9A24B]/35 font-mono text-xs text-[#F5C443] font-bold">
                    {isAr ? `رقم الطلب المرجعي: ${deleteRequestId}` : `Request ID: ${deleteRequestId}`}
                  </div>
                )}
                <p className="text-xs text-[#B0B5BF] leading-relaxed">
                  {deleteCompletionNote ||
                    (isAr
                      ? 'تم مسح بيانات ملفك الشخصي وإغلاق الجلسة. تكتمل إزالة أي نسخ احتياطية خلال 48 ساعة كحد أقصى.'
                      : 'Your personal profile data has been purged and your session closed. Backup removal completes within 48 hours.')}
                </p>
                <button
                  onClick={() => onNavigateTab('home')}
                  className="px-6 py-2.5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-bold text-xs cursor-pointer"
                >
                  {isAr ? 'العودة للرئيسية' : 'Return Home'}
                </button>
              </div>
            ) : currentUser ? (
              <form onSubmit={handleDeleteAccountSubmit} className="space-y-4">
                <div className="p-4 rounded-2xl bg-red-500/10 border border-red-500/30 text-red-200 text-xs leading-relaxed flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
                  <div>
                    <strong className="text-red-300">{isAr ? 'تحذير هام:' : 'Warning:'}</strong>{' '}
                    {isAr
                      ? 'حذف الحساب عملية نهائية لا يمكن التراجع عنها. سيتم حذف حسابك في Firebase Authentication، وبيانات ملفك الشخصي، ومحافظك، وتنبيهاتك، وجلساتك نهائياً. تُفصل السجلات المالية المطلوبة قانونياً عن هويتك الشخصية ولا تُربط بك.'
                      : 'Account deletion is permanent and irreversible. Your Firebase Authentication account, profile, portfolios, alerts, and sessions will be permanently erased. Legally required billing records are detached and anonymized.'}
                  </div>
                </div>

                {deleteError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-red-200 text-xs font-bold">
                    {deleteError}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                    {isAr ? 'البريد الإلكتروني المسجل للحساب:' : 'Registered Account Email:'}
                  </label>
                  <input
                    type="email"
                    disabled
                    value={currentUser.email}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-mono text-[#8A8F99]"
                  />
                </div>

                {!isGoogleOnlyUser ? (
                  <div>
                    <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                      {isAr ? 'أدخل كلمة المرور الحالية لتأكيد هويتك:' : 'Enter your current password to verify identity:'}
                    </label>
                    <input
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder={isAr ? 'كلمة المرور الحالية' : 'Current password'}
                      className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8] focus:outline-none focus:border-red-400"
                    />
                  </div>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#B0B5BF]">
                    {isAr
                      ? 'حسابك مرتبط بـ Google — عند الضغط على زر التأكيد سيُطلب منك إعادة التحقق عبر Google لحماية حسابك.'
                      : 'Your account uses Google Sign-In — clicking delete will prompt you to re-authenticate with Google.'}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                    {isAr ? 'سبب الحذف (اختياري):' : 'Reason for deletion (optional):'}
                  </label>
                  <select
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8]"
                  >
                    <option value="">{isAr ? 'اختر السبب...' : 'Select a reason...'}</option>
                    <option value="privacy">{isAr ? 'مخاوف تتعلق بالخصوصية' : 'Privacy concerns'}</option>
                    <option value="not_needed">{isAr ? 'لم أعد بحاجة للخدمة' : 'No longer need the service'}</option>
                    <option value="duplicate">{isAr ? 'لدي حساب آخر' : 'Have another account'}</option>
                    <option value="other">{isAr ? 'أسباب أخرى' : 'Other'}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                    {isAr ? (
                      <>
                        لتأكيد الطلب، اكتب كلمة "<span className="text-[#F5F6F8] font-black">حذف</span>" أو "<span className="text-[#F5F6F8] font-black">DELETE</span>" أدناه:
                      </>
                    ) : (
                      <>
                        Type "<span className="text-[#F5F6F8] font-black">DELETE</span>" below to confirm:
                      </>
                    )}
                  </label>
                  <input
                    type="text"
                    required
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder={isAr ? 'حذف' : 'DELETE'}
                    className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-[#F5F6F8] focus:outline-none focus:border-red-400"
                  />
                </div>

                <label className="flex items-start gap-2.5 text-xs text-[#B0B5BF] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={deleteAcknowledged}
                    onChange={(e) => setDeleteAcknowledged(e.target.checked)}
                    className="mt-0.5 accent-red-500"
                  />
                  <span>
                    {isAr
                      ? 'أفهم أن حذف الحساب نهائي وغير قابل للاسترجاع.'
                      : 'I understand that deleting my account is permanent and irreversible.'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={isDeleting}
                  className="w-full py-3 rounded-2xl bg-red-600 hover:bg-red-500 text-white font-extrabold text-xs transition cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>{isAr ? 'جارٍ التحقق وحذف الحساب نهائياً...' : 'Verifying and deleting account...'}</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      <span>
                        {isAr
                          ? isGoogleOnlyUser
                            ? 'إعادة التحقق عبر Google وحذف الحساب نهائياً'
                            : 'حذف الحساب والبيانات نهائياً'
                          : 'Permanently Delete Account & Data'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <div className="space-y-5">
                <div className="p-4 rounded-2xl bg-[#111115] border border-[#C9A24B]/30 text-xs text-[#D4D7DE] leading-relaxed">
                  {isAr
                    ? 'يتم التحقق من ملكية الحساب وتنفيذ الحذف حصرياً عبر Firebase Authentication وFirebase Admin SDK. اختر طريقة التحقق المناسبة أدناه:'
                    : 'Account ownership verification and deletion are handled exclusively via Firebase Authentication and Firebase Admin SDK:'}
                </div>

                {deleteError && (
                  <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/35 text-red-200 text-xs font-bold">
                    {deleteError}
                  </div>
                )}

                {publicNotice && (
                  <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/35 text-emerald-200 text-xs font-bold">
                    {publicNotice}
                  </div>
                )}

                {!verifiedFbToken ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold">
                      <button
                        type="button"
                        onClick={() => {
                          setPublicVerifyTab('email_link');
                          setDeleteError(null);
                        }}
                        className={`py-2.5 px-3 rounded-lg transition cursor-pointer ${
                          publicVerifyTab === 'email_link'
                            ? 'bg-[#C9A24B] text-[#050506] font-black'
                            : 'text-[#B0B5BF] hover:text-[#F5F6F8]'
                        }`}
                      >
                        {isAr ? 'رابط تحقق عبر Firebase' : 'Firebase Email Link'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPublicVerifyTab('credentials');
                          setDeleteError(null);
                        }}
                        className={`py-2.5 px-3 rounded-lg transition cursor-pointer ${
                          publicVerifyTab === 'credentials'
                            ? 'bg-[#C9A24B] text-[#050506] font-black'
                            : 'text-[#B0B5BF] hover:text-[#F5F6F8]'
                        }`}
                      >
                        {isAr ? 'كلمة المرور أو Google' : 'Password or Google'}
                      </button>
                    </div>

                    {publicVerifyTab === 'email_link' ? (
                      <form onSubmit={handleSendFirebaseDeletionLink} className="space-y-4">
                        <div>
                          <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                            {isAr ? 'البريد الإلكتروني المرتبط بحسابك:' : 'Email address associated with your account:'}
                          </label>
                          <input
                            type="email"
                            required
                            value={publicEmail}
                            onChange={(e) => setPublicEmail(e.target.value)}
                            placeholder="name@example.com"
                            className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-mono text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
                          />
                        </div>

                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                          <button
                            type="submit"
                            disabled={isVerifyingFirebase}
                            className="flex-1 py-3 px-5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            <Mail className="w-4 h-4" />
                            <span>
                              {isVerifyingFirebase
                                ? isAr
                                  ? 'جارٍ المعالجة عبر Firebase...'
                                  : 'Processing via Firebase...'
                                : needsEmailForLinkConfirm
                                ? isAr
                                  ? 'تأكيد البريد وإكمال رابط Firebase'
                                  : 'Confirm Email & Complete Link'
                                : publicLinkSent
                                ? isAr
                                  ? 'إعادة إرسال رابط Firebase إلى بريدي'
                                  : 'Resend Firebase Verification Link'
                                : isAr
                                ? 'إرسال رابط التحقق عبر Firebase إلى بريدي'
                                : 'Send Firebase Verification Link'}
                            </span>
                          </button>

                          {onOpenAuth && (
                            <button
                              type="button"
                              onClick={() => onOpenAuth('login')}
                              className="py-3 px-5 rounded-xl bg-[#111115] hover:bg-white/5 border border-white/15 text-[#F5F6F8] font-bold text-xs cursor-pointer transition"
                            >
                              {isAr ? 'أو تسجيل الدخول للحذف الفوري' : 'Or Sign In to Delete'}
                            </button>
                          )}
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-4">
                        <button
                          type="button"
                          disabled={isVerifyingFirebase}
                          onClick={handleVerifyDeletionWithGoogle}
                          className="w-full py-3 px-4 rounded-xl bg-[#111115] hover:bg-[#17171D] border border-white/15 hover:border-[#C9A24B]/60 text-[#F5F6F8] font-bold text-xs flex items-center justify-center gap-2.5 transition cursor-pointer disabled:opacity-50"
                        >
                          <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
                          <span>
                            {isAr ? 'تأكيد الهوية عبر Google (Firebase)' : 'Verify Identity with Google (Firebase)'}
                          </span>
                        </button>

                        <div className="flex items-center gap-3">
                          <div className="flex-1 h-px bg-white/10" />
                          <span className="text-[10px] text-[#8A8F99] font-bold">
                            {isAr ? 'أو بالبريد وكلمة المرور (Firebase)' : 'Or Email & Password (Firebase)'}
                          </span>
                          <div className="flex-1 h-px bg-white/10" />
                        </div>

                        <form onSubmit={handleVerifyDeletionWithPassword} className="space-y-3">
                          <div>
                            <label className="block text-xs font-bold text-[#D4D7DE] mb-1">
                              {isAr ? 'البريد الإلكتروني:' : 'Email:'}
                            </label>
                            <input
                              type="email"
                              required
                              value={publicEmail}
                              onChange={(e) => setPublicEmail(e.target.value)}
                              placeholder="name@example.com"
                              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-mono text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-bold text-[#D4D7DE] mb-1">
                              {isAr ? 'كلمة المرور:' : 'Password:'}
                            </label>
                            <input
                              type="password"
                              required
                              value={publicPassword}
                              onChange={(e) => setPublicPassword(e.target.value)}
                              placeholder="••••••••"
                              className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8] focus:outline-none focus:border-[#C9A24B]"
                            />
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <button
                              type="submit"
                              disabled={isVerifyingFirebase}
                              className="flex-1 py-3 px-5 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] font-black text-xs transition cursor-pointer disabled:opacity-50"
                            >
                              {isVerifyingFirebase
                                ? isAr
                                  ? 'جارٍ التحقق عبر Firebase...'
                                  : 'Verifying via Firebase...'
                                : isAr
                                ? 'تحقق من الهوية عبر Firebase'
                                : 'Verify via Firebase'}
                            </button>

                            <button
                              type="button"
                              disabled={isVerifyingFirebase || !publicEmail.includes('@')}
                              onClick={async () => {
                                setDeleteError(null);
                                setPublicNotice(null);
                                const r = await authService.requestPasswordReset(publicEmail);
                                if (r.success) setPublicNotice(r.message);
                                else setDeleteError(r.message);
                              }}
                              className="py-3 px-4 rounded-xl bg-[#111115] border border-white/15 text-[#B0B5BF] hover:text-[#F5F6F8] text-xs font-bold cursor-pointer disabled:opacity-50"
                            >
                              {isAr ? 'نسيت كلمة المرور؟ (Firebase)' : 'Reset Password (Firebase)'}
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleExecuteFirebaseVerifiedDeletion} className="space-y-4">
                    <div>
                      <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                        {isAr ? 'الحساب الموثّق عبر Firebase Authentication:' : 'Verified Firebase Account:'}
                      </label>
                      <input
                        type="email"
                        disabled
                        value={verifiedFbEmail || publicEmail}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-emerald-500/35 text-xs font-mono text-emerald-300"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                        {isAr ? 'سبب الحذف (اختياري):' : 'Reason for deletion (optional):'}
                      </label>
                      <select
                        value={deleteReason}
                        onChange={(e) => setDeleteReason(e.target.value)}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs text-[#F5F6F8]"
                      >
                        <option value="">{isAr ? 'اختر السبب...' : 'Select a reason...'}</option>
                        <option value="privacy">{isAr ? 'مخاوف تتعلق بالخصوصية' : 'Privacy concerns'}</option>
                        <option value="not_needed">{isAr ? 'لم أعد بحاجة للخدمة' : 'No longer need the service'}</option>
                        <option value="duplicate">{isAr ? 'لدي حساب آخر' : 'Have another account'}</option>
                        <option value="other">{isAr ? 'أسباب أخرى' : 'Other'}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#D4D7DE] mb-1.5">
                        {isAr ? (
                          <>
                            اكتب كلمة "<span className="text-[#F5F6F8] font-black">حذف</span>" أو "<span className="text-[#F5F6F8] font-black">DELETE</span>" للتأكيد:
                          </>
                        ) : (
                          <>
                            Type "<span className="text-[#F5F6F8] font-black">DELETE</span>" to confirm:
                          </>
                        )}
                      </label>
                      <input
                        type="text"
                        required
                        value={deleteConfirmText}
                        onChange={(e) => setDeleteConfirmText(e.target.value)}
                        placeholder={isAr ? 'حذف' : 'DELETE'}
                        className="w-full px-4 py-2.5 rounded-xl bg-[#111115] border border-white/10 text-xs font-bold text-[#F5F6F8] focus:outline-none focus:border-red-400"
                      />
                    </div>

                    <label className="flex items-start gap-2.5 text-xs text-[#B0B5BF] cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={deleteAcknowledged}
                        onChange={(e) => setDeleteAcknowledged(e.target.checked)}
                        className="mt-0.5 accent-red-500"
                      />
                      <span>
                        {isAr
                          ? 'أفهم أن حذف الحساب نهائي وسيتم مسح حسابي في Firebase وبياناتي الشخصية دون إمكانية التراجع.'
                          : 'I understand that account deletion is permanent and my Firebase account and personal data cannot be recovered.'}
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={isDeleting}
                        className="flex-1 py-3 px-5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-black text-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>
                          {isDeleting
                            ? isAr
                              ? 'جارٍ تنفيذ الحذف عبر Firebase Admin...'
                              : 'Deleting via Firebase Admin...'
                            : isAr
                            ? 'تأكيد حذف الحساب والبيانات نهائياً'
                            : 'Permanently Delete Account & Data'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVerifiedFbToken(null);
                          setVerifiedFbEmail(null);
                          setDeleteError(null);
                          setPublicNotice(null);
                        }}
                        className="py-3 px-4 rounded-xl bg-[#111115] border border-white/15 text-[#B0B5BF] text-xs font-bold cursor-pointer"
                      >
                        {isAr ? 'تغيير الحساب' : 'Switch Account'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}

            {/* Email Alternative Instructions */}
            <div className="pt-4 border-t border-white/10 text-xs text-[#8A8F99] space-y-2">
              <h4 className="font-bold text-[#F5F6F8]">
                {isAr ? 'طريقة الحذف داخل التطبيق أو عبر البريد:' : 'Delete In-App or via Email:'}
              </h4>
              <p>
                {isAr
                  ? 'داخل تطبيق Android: افتح الملف الشخصي / الإعدادات > "حذف الحساب". كما يمكنك التواصل من بريدك المسجل على:'
                  : 'Inside the Android app: Open Profile / Settings > "Delete Account". You may also contact our privacy team from your registered email:'}
              </p>
              <div className="p-3 rounded-xl bg-[#111115] border border-white/10 font-mono text-[#F5F6F8] font-bold">
                privacy@goldpulselive.com
              </div>
            </div>
          </div>

          {/* Info Side Column */}
          <div className="space-y-4">
            <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/10 shadow-xl space-y-3">
              <h3 className="font-extrabold text-sm text-[#F5F6F8] flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C9A24B]" />
                <span>{isAr ? 'البيانات التي يتم حذفها نهائياً' : 'Permanently Deleted Data'}</span>
              </h3>
              <ul className="space-y-2 text-xs text-[#B0B5BF] leading-relaxed list-disc pr-4">
                <li>{isAr ? 'حساب المصادقة في Firebase Authentication وجميع الجلسات والرموز النشطة.' : 'Firebase Authentication credentials and all active sessions/tokens.'}</li>
                <li>{isAr ? 'الملف الشخصي (الاسم، البريد، الصورة، الهاتف، الروابط والإعدادات).' : 'Profile details (name, email, avatar, phone, links, preferences).'}</li>
                <li>{isAr ? 'المحافظ، قوائم المتابعة، تنبيهات الأسعار، الإشعارات، ورصيد التوكنز.' : 'Portfolios, watchlists, price alerts, notifications, and AI token balances.'}</li>
              </ul>
            </div>

            <div className="bg-[#0A0A0D] p-6 rounded-3xl border border-white/10 shadow-xl space-y-3">
              <h3 className="font-extrabold text-sm text-[#F5F6F8] flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#D4D7DE]" />
                <span>{isAr ? 'البيانات المحتفظ بها لأسباب قانونية والمدة' : 'Legally Retained Data & Timeline'}</span>
              </h3>
              <ul className="space-y-2 text-xs text-[#B0B5BF] leading-relaxed list-disc pr-4">
                <li>
                  {isAr
                    ? 'السجلات المالية والفواتير وسجلات المدفوعات المطلوبة قانونياً للضرائب ومكافحة الاحتيال تُفصل عن هويتك الشخصية (إخفاء الهوية) وتُحفظ لمدة تصل إلى 5 سنوات دون ربطها باسمك أو بريدك.'
                    : 'Legally required billing/invoice records for tax & anti-fraud compliance are anonymized and detached from your personal identity for up to 5 years.'}
                </li>
                <li>
                  {isAr
                    ? 'المدة المتوقعة: فوري للبيانات النشطة، وبحد أقصى 48 ساعة للنسخ الاحتياطية والسجلات الموزعة.'
                    : 'Expected timeline: immediate for active data, up to 48 hours for distributed backups.'}
                </li>
              </ul>
            </div>
          </div>
        </div>
      ) : (
        /* Standard Legal Document View (Privacy, Terms, Cookies, Disclaimer, Risk Disclosure, Refund, About) */
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Table of Contents Sticky Sidebar */}
          {headings.length > 0 && (
            <div className="hidden lg:block lg:col-span-1 space-y-4">
              <div className="sticky top-24 bg-[#0A0A0D] p-5 rounded-3xl border border-white/10 shadow-xl space-y-3">
                <h3 className="font-extrabold text-xs uppercase tracking-wider text-[#D4D7DE] flex items-center gap-1.5">
                  <FileText className="w-4 h-4" />
                  <span>{isAr ? 'محتويات الوثيقة' : 'Table of Contents'}</span>
                </h3>
                
                <nav className="space-y-1.5 text-xs font-medium">
                  {headings.map((heading, idx) => (
                    <a
                      key={idx}
                      href={`#section-${idx}`}
                      className="block px-3 py-1.5 rounded-xl text-[#B0B5BF] hover:text-[#F5F6F8] hover:bg-[#111115] transition-all truncate"
                    >
                      {heading}
                    </a>
                  ))}
                </nav>
              </div>
            </div>
          )}

          {/* Main Markdown Legal Document Body */}
          <div className={`${headings.length > 0 ? 'lg:col-span-3' : 'lg:col-span-4'} bg-[#0A0A0D] p-6 sm:p-10 rounded-3xl border border-white/10 shadow-2xl`}>
            <div className="prose prose-invert max-w-none prose-headings:font-black prose-headings:text-[#F5F6F8] prose-p:text-xs sm:prose-p:text-sm prose-p:leading-relaxed prose-p:text-[#D4D7DE] prose-li:text-xs sm:prose-li:text-sm prose-a:text-[#F5F6F8] prose-strong:text-[#F5F6F8]">
              <Markdown>{mainContent}</Markdown>
            </div>
          </div>

        </div>
      )}

      {/* In-Content Ad Slot #2 (Informational/Readable Legal Pages ONLY) */}
      {slug !== 'delete-account' && slug !== 'contact' && (
        <InContentNativeAd
          slotKey={`page:legal:${slug}:slot-2`}
          placement="content-slot-2"
          variant="native-card"
          nativeVariant="native_banner"
          priority={5}
        />
      )}

    </div>
  );
};
