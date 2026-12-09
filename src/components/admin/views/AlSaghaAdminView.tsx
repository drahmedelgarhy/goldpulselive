import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Activity,
  Building2,
  CheckCircle2,
  Coins,
  CreditCard,
  DatabaseBackup,
  Edit3,
  Eye,
  FileCheck2,
  Flag,
  History,
  Layers,
  PlayCircle,
  PauseCircle,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { MASTER_UI } from '../master/masterApiClient';
import { saghaService } from '../../../services/saghaService';

interface AlSaghaAdminViewProps {
  onSuccessToast?: (msg: string) => void;
}

type AdminSaghaTab =
  | 'dashboard'
  | 'listings'
  | 'shops'
  | 'stores'
  | 'subscriptions'
  | 'products'
  | 'reports'
  | 'audit'
  | 'settings';

const DEFAULT_ADMIN_SETTINGS: Record<string, any> = {
  // 1. Platform Settings
  enableUsedGold: true,
  enableShopsDirectory: true,
  enableMerchantStores: true,
  requireProductModeration: false,
  maintenanceBannerAr: '',
  maintenanceBannerEn: '',
  // 2. Privacy Settings
  defaultShowPhone: true,
  defaultShowWhatsapp: true,
  requireAuthToViewPhone: false,
  hideExactMapPinByDefault: false,
  // 3. Contact Settings
  supportPhone: '',
  supportWhatsapp: '',
  supportEmail: 'support@goldpulselive.com',
  allowPhoneContact: true,
  allowWhatsappContact: true,
  // 4. Image Limits, Expiry & Renewal Windows
  maxImagesPerListing: 8,
  maxImageSizeMb: 5,
  maxShopGalleryImages: 10,
  maxKycDocs: 5,
  listingExpiryDays: 45,
  listingRenewalDays: 45,
  maxListingRenewals: 5,
  listingExpiryWarningDays: 5,
  storeExpiryWarningDays: 5,
};

export const AlSaghaAdminView: React.FC<AlSaghaAdminViewProps> = ({ onSuccessToast }) => {
  const [activeTab, setActiveTab] = useState<AdminSaghaTab>('dashboard');
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const notify = useCallback(
    (msg: string) => {
      if (onSuccessToast) onSuccessToast(msg);
    },
    [onSuccessToast]
  );

  // 1. Dashboard State
  const [dashData, setDashData] = useState<any>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [runningLifecycle, setRunningLifecycle] = useState(false);

  // 2. Listings Moderation State
  const [listings, setListings] = useState<any[]>([]);
  const [listingStatus, setListingStatus] = useState<string>('pending_review');
  const [listingQuery, setListingQuery] = useState('');
  const [loadingListings, setLoadingListings] = useState(false);
  const [inspectListing, setInspectListing] = useState<any | null>(null);
  const [listingActionModal, setListingActionModal] = useState<{
    id: string;
    title: string;
    action: 'changes_requested' | 'reject' | 'suspend' | 'delete';
  } | null>(null);
  const [listingActionReason, setListingActionReason] = useState('');

  // 3. Shops & Private KYC State
  const [shops, setShops] = useState<any[]>([]);
  const [shopVerifFilter, setShopVerifFilter] = useState<string>('all');
  const [shopStatusFilter, setShopStatusFilter] = useState<string>('all');
  const [shopQuery, setShopQuery] = useState('');
  const [loadingShops, setLoadingShops] = useState(false);

  // Secure KYC Blob Preview Modal
  const [kycPreview, setKycPreview] = useState<{
    objectUrl: string;
    contentType: string;
    fileName: string;
  } | null>(null);
  const [loadingKycDoc, setLoadingKycDoc] = useState(false);

  // Shop Verify / Edit Modals
  const [shopVerifyModal, setShopVerifyModal] = useState<{
    shopId: string;
    shopName: string;
    action: 'verify' | 'reject' | 'suspend';
  } | null>(null);
  const [shopVerifyReason, setShopVerifyReason] = useState('');

  const [shopEditModal, setShopEditModal] = useState<any | null>(null);
  const [shopEditReason, setShopEditReason] = useState('');

  // 4. Dedicated Merchant Stores Tab State
  const [stores, setStores] = useState<any[]>([]);
  const [storeStatusFilter, setStoreStatusFilter] = useState<string>('all');
  const [storeQuery, setStoreQuery] = useState('');
  const [loadingStores, setLoadingStores] = useState(false);
  const [storeModerateModal, setStoreModerateModal] = useState<{
    shopId: string;
    storeName: string;
    action: 'activate' | 'suspend';
  } | null>(null);
  const [storeModerateReason, setStoreModerateReason] = useState('');

  // 5. Subscriptions & Store Plans State
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [subStatusFilter, setSubStatusFilter] = useState<string>('all');
  const [plans, setPlans] = useState<any[]>([]);
  const [planForm, setPlanForm] = useState<{
    id: string;
    nameAr: string;
    nameEn: string;
    monthlyPriceEgp: number;
    annualPriceEgp: number;
    launchDiscountPct: number;
    trialDays: number;
    maxProducts: number;
    maxImagesPerProduct: number;
    isActive: boolean;
  }>({
    id: 'plan_sagha_standard',
    nameAr: 'باقة المتجر الإلكتروني للصاغة',
    nameEn: 'Al-Sagha Online Store Plan',
    monthlyPriceEgp: 99,
    annualPriceEgp: 990,
    launchDiscountPct: 0,
    trialDays: 0,
    maxProducts: 200,
    maxImagesPerProduct: 8,
    isActive: true,
  });
  const [subManageForm, setSubManageForm] = useState({
    shopId: '',
    subscriptionId: '',
    action: 'activate',
    billingPeriod: 'monthly' as 'monthly' | 'annual' | 'trial',
    extendDays: 30,
    reason: '',
  });
  const [loadingSubs, setLoadingSubs] = useState(false);

  // 6. Products & Categories State
  const [products, setProducts] = useState<any[]>([]);
  const [productStatus, setProductStatus] = useState('all');
  const [productQuery, setProductQuery] = useState('');
  const [productActionModal, setProductActionModal] = useState<{
    id: string;
    nameAr: string;
    action: 'reject' | 'suspend' | 'delete';
  } | null>(null);
  const [productActionReason, setProductActionReason] = useState('');
  const [categories, setCategories] = useState<any[]>([]);
  const [catForm, setCatForm] = useState({
    id: '',
    isNew: true,
    nameAr: '',
    nameEn: '',
    scope: 'both',
    icon: 'Gem',
    sortOrder: 50,
    isActive: true,
  });
  const [loadingProducts, setLoadingProducts] = useState(false);

  // 7. Reports State
  const [reports, setReports] = useState<any[]>([]);
  const [reportStatus, setReportStatus] = useState('open');
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportResolveModal, setReportResolveModal] = useState<{
    report: any;
    targetStatus: 'resolved' | 'dismissed';
  } | null>(null);
  const [reportResolveNote, setReportResolveNote] = useState('');
  const [reportSuspendTarget, setReportSuspendTarget] = useState(false);

  // 8. Audit Logs State
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [auditQuery, setAuditQuery] = useState('');
  const [auditEntityFilter, setAuditEntityFilter] = useState('all');
  const [loadingAudit, setLoadingAudit] = useState(false);

  // 9. Comprehensive Settings State (4 Groups)
  const [settings, setSettings] = useState<Record<string, any>>({ ...DEFAULT_ADMIN_SETTINGS });
  const [settingsReason, setSettingsReason] = useState('');
  const [loadingSettings, setLoadingSettings] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);

  // Cleanup private KYC blob URL on close or unmount
  const closeKycPreview = useCallback(() => {
    setKycPreview((prev) => {
      if (prev?.objectUrl) {
        URL.revokeObjectURL(prev.objectUrl);
      }
      return null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (kycPreview?.objectUrl) {
        URL.revokeObjectURL(kycPreview.objectUrl);
      }
    };
  }, [kycPreview]);

  const hydratePlanIntoForm = (p: any) => {
    if (!p) return;
    setPlanForm({
      id: p.id || 'plan_sagha_standard',
      nameAr: p.nameAr || p.name_ar || '',
      nameEn: p.nameEn || p.name_en || '',
      monthlyPriceEgp: Number(p.monthlyPriceEgp ?? p.monthly_price_egp ?? 99),
      annualPriceEgp: Number(p.annualPriceEgp ?? p.annual_price_egp ?? 990),
      launchDiscountPct: Number(p.launchDiscountPct ?? p.launch_discount_pct ?? 0),
      trialDays: Number(p.trialDays ?? p.trial_days ?? 0),
      maxProducts: Number(p.maxProducts ?? p.max_products ?? 200),
      maxImagesPerProduct: Number(p.maxImagesPerProduct ?? p.max_images_per_product ?? 8),
      isActive: p.isActive !== undefined ? Boolean(p.isActive) : p.is_active !== undefined ? Boolean(p.is_active) : true,
    });
  };

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    setErrorBanner(null);
    try {
      const data = await saghaService.adminGetDashboard();
      setDashData(data);
      if (data?.settings) {
        setSettings((prev) => ({ ...prev, ...data.settings }));
      }
      if (Array.isArray(data?.plans) && data.plans[0]) {
        setPlans(data.plans);
        hydratePlanIntoForm(data.plans[0]);
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل مؤشرات وحدة الصاغة');
    } finally {
      setLoadingDash(false);
    }
  }, []);

  const loadListings = useCallback(async () => {
    setLoadingListings(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetListings({
        status: listingStatus,
        q: listingQuery.trim() || undefined,
        limit: 50,
      });
      setListings(Array.isArray(res?.listings) ? res.listings : []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل الإعلانات');
    } finally {
      setLoadingListings(false);
    }
  }, [listingStatus, listingQuery]);

  const loadShops = useCallback(async () => {
    setLoadingShops(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetShops({
        verificationStatus: shopVerifFilter,
        shopStatus: shopStatusFilter,
        q: shopQuery.trim() || undefined,
        limit: 50,
      });
      setShops(Array.isArray(res?.shops) ? res.shops : []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل قائمة المحلات');
    } finally {
      setLoadingShops(false);
    }
  }, [shopVerifFilter, shopStatusFilter, shopQuery]);

  const loadStores = useCallback(async () => {
    setLoadingStores(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetStores({
        status: storeStatusFilter,
        q: storeQuery.trim() || undefined,
        limit: 60,
      });
      const list = Array.isArray(res?.stores)
        ? res.stores
        : Array.isArray(res?.shops)
        ? res.shops
        : [];
      setStores(list);
    } catch (err: any) {
      if (err?.status === 404) {
        try {
          const fallback = await saghaService.adminGetShops({
            q: storeQuery.trim() || undefined,
            limit: 100,
          });
          const mapped = (Array.isArray(fallback?.shops) ? fallback.shops : []).filter((sh: any) => {
            if (storeStatusFilter === 'all') return Boolean(sh.hasActiveStore || sh.latestSubscription);
            const subSt = sh.storeStatus || sh.latestSubscription?.status || 'unsubscribed';
            if (storeStatusFilter === 'pending') return subSt === 'pending' || subSt === 'pending_payment';
            return subSt === storeStatusFilter;
          });
          setStores(mapped);
          return;
        } catch {
          // ignore
        }
      }
      setErrorBanner(err?.message || 'تعذر تحميل المتاجر الإلكترونية');
    } finally {
      setLoadingStores(false);
    }
  }, [storeStatusFilter, storeQuery]);

  const loadSubscriptionsAndPlans = useCallback(async () => {
    setLoadingSubs(true);
    setErrorBanner(null);
    try {
      const [subsRes, plansRes, shopsRes] = await Promise.all([
        saghaService.adminGetSubscriptions({ status: subStatusFilter }),
        saghaService.adminGetPlans(),
        saghaService.adminGetShops({ limit: 100 }),
      ]);
      setSubscriptions(Array.isArray(subsRes?.subscriptions) ? subsRes.subscriptions : []);
      if (Array.isArray(shopsRes?.shops)) setShops(shopsRes.shops);
      if (Array.isArray(plansRes?.plans) && plansRes.plans.length > 0) {
        setPlans(plansRes.plans);
        hydratePlanIntoForm(plansRes.plans[0]);
      }
      if (plansRes?.settings) {
        setSettings((prev) => ({ ...prev, ...plansRes.settings }));
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل الاشتراكات والباقات');
    } finally {
      setLoadingSubs(false);
    }
  }, [subStatusFilter]);

  const loadProductsAndCategories = useCallback(async () => {
    setLoadingProducts(true);
    setErrorBanner(null);
    try {
      const [prodRes, catRes] = await Promise.all([
        saghaService.adminGetProducts({
          status: productStatus,
          q: productQuery.trim() || undefined,
          limit: 60,
        }),
        saghaService.adminGetCategories(),
      ]);
      setProducts(Array.isArray(prodRes?.products) ? prodRes.products : []);
      setCategories(Array.isArray(catRes?.categories) ? catRes.categories : []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل المنتجات والتصنيفات');
    } finally {
      setLoadingProducts(false);
    }
  }, [productStatus, productQuery]);

  const loadReports = useCallback(async () => {
    setLoadingReports(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetReports({ status: reportStatus });
      setReports(Array.isArray(res?.reports) ? res.reports : []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل البلاغات');
    } finally {
      setLoadingReports(false);
    }
  }, [reportStatus]);

  const loadAuditLogs = useCallback(async () => {
    setLoadingAudit(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetAuditLogs({
        q: auditQuery.trim() || undefined,
        entityType: auditEntityFilter === 'all' ? undefined : auditEntityFilter,
        limit: 200,
      });
      setAuditLogs(Array.isArray(res?.logs) ? res.logs : []);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل سجل التدقيق');
    } finally {
      setLoadingAudit(false);
    }
  }, [auditQuery, auditEntityFilter]);

  const loadSettingsTab = useCallback(async () => {
    setLoadingSettings(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminGetSettings();
      if (res?.settings) {
        setSettings((prev) => ({ ...prev, ...res.settings }));
      }
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحميل إعدادات الصاغة');
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'dashboard') void loadDashboard();
    else if (activeTab === 'listings') void loadListings();
    else if (activeTab === 'shops') void loadShops();
    else if (activeTab === 'stores') void loadStores();
    else if (activeTab === 'subscriptions') void loadSubscriptionsAndPlans();
    else if (activeTab === 'products') void loadProductsAndCategories();
    else if (activeTab === 'reports') void loadReports();
    else if (activeTab === 'audit') void loadAuditLogs();
    else if (activeTab === 'settings') void loadSettingsTab();
  }, [
    activeTab,
    loadDashboard,
    loadListings,
    loadShops,
    loadStores,
    loadSubscriptionsAndPlans,
    loadProductsAndCategories,
    loadReports,
    loadAuditLogs,
    loadSettingsTab,
  ]);

  const filteredAuditLogs = useMemo(() => {
    return auditLogs.filter((lg) => {
      if (auditEntityFilter !== 'all' && lg.entityType !== auditEntityFilter) return false;
      if (auditQuery.trim()) {
        const needle = auditQuery.trim().toLowerCase();
        const hay = `${lg.action || ''} ${lg.entityType || ''} ${lg.entityId || ''} ${lg.moderatorEmail || ''} ${lg.reason || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [auditLogs, auditEntityFilter, auditQuery]);

  // Handlers
  const handleRunLifecycleSweep = async () => {
    setRunningLifecycle(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminRunLifecycleSweep();
      const expiredL = res?.expiredListings ?? res?.expiredListingsCount ?? 0;
      const expiredS =
        res?.expiredSubscriptions ?? res?.expiredSubscriptionsCount ?? res?.expiredStoresCount ?? 0;
      const warned =
        res?.warningsSent ??
        ((res?.warnedListingsCount ?? 0) + (res?.warnedSubscriptionsCount ?? 0)) ??
        res?.notifiedCount ??
        0;
      notify(
        `اكتمل فحص الصلاحية والتنبيهات بنجاح (إعلانات منتهية: ${expiredL}، اشتراكات منتهية: ${expiredS}، تنبيهات: ${warned})`
      );
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تشغيل فحص الصلاحية والتنبيهات');
    } finally {
      setRunningLifecycle(false);
    }
  };

  const handleCreateBackup = async () => {
    try {
      const res = await saghaService.adminCreateBackup();
      notify(`تم إنشاء نسخة احتياطية لقاعدة الصاغة (${res?.backupFileName || 'SQLite'})`);
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر إنشاء نسخة احتياطية');
    }
  };

  const handleApproveListing = async (id: string) => {
    try {
      await saghaService.adminModerateListing(id, { action: 'approve' });
      notify('تم اعتماد الإعلان ونشره في الصاغة');
      void loadListings();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر اعتماد الإعلان');
    }
  };

  const handleConfirmListingAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!listingActionModal) return;
    if (
      (listingActionModal.action === 'reject' ||
        listingActionModal.action === 'changes_requested') &&
      !listingActionReason.trim()
    ) {
      setErrorBanner(
        listingActionModal.action === 'changes_requested'
          ? 'يجب كتابة تعليمات التعديل بوضوح لإرسالها إلى المعلن.'
          : 'يجب إدخال سبب الرفض ليظهر للمعلن.'
      );
      return;
    }
    try {
      await saghaService.adminModerateListing(listingActionModal.id, {
        action: listingActionModal.action,
        reason: listingActionReason.trim(),
      });
      notify(
        listingActionModal.action === 'changes_requested'
          ? 'تم إرسال طلب التعديل والملاحظات إلى صاحب الإعلان'
          : 'تم تحديث حالة الإعلان وتوثيق الإجراء'
      );
      setListingActionModal(null);
      setListingActionReason('');
      void loadListings();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تنفيذ الإجراء');
    }
  };

  const handleOpenPrivateKycDoc = async (
    verificationId: string,
    docIndex: number,
    fileName: string
  ) => {
    setLoadingKycDoc(true);
    setErrorBanner(null);
    try {
      const { objectUrl, contentType } = await saghaService.adminFetchVerificationDocumentBlob(
        verificationId,
        docIndex
      );
      setKycPreview({ objectUrl, contentType, fileName });
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر فتح مستند التوثيق الخاص');
    } finally {
      setLoadingKycDoc(false);
    }
  };

  const handleConfirmShopVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopVerifyModal) return;
    if (
      (shopVerifyModal.action === 'reject' || shopVerifyModal.action === 'suspend') &&
      !shopVerifyReason.trim()
    ) {
      setErrorBanner('سبب الرفض أو التعليق إلزامي.');
      return;
    }
    try {
      await saghaService.adminVerifyShop(shopVerifyModal.shopId, {
        action: shopVerifyModal.action,
        reason: shopVerifyReason.trim(),
      });
      notify('تم تحديث حالة توثيق المحل بنجاح');
      setShopVerifyModal(null);
      setShopVerifyReason('');
      void loadShops();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحديث التوثيق');
    }
  };

  const handleConfirmShopEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shopEditModal) return;
    if (!shopEditReason.trim()) {
      setErrorBanner('يرجى إدخال سبب التعديل الإداري الإلزامي لسجل التدقيق.');
      return;
    }
    try {
      await saghaService.adminUpdateShop(shopEditModal.id, {
        nameAr: shopEditModal.nameAr,
        nameEn: shopEditModal.nameEn,
        phone: shopEditModal.phone,
        whatsapp: shopEditModal.whatsapp,
        shopStatus: shopEditModal.shopStatus || shopEditModal.status,
        isFeatured: Boolean(shopEditModal.isFeatured),
        adminReason: shopEditReason.trim(),
      });
      notify('تم حفظ تعديلات المحل وتوثيقها في سجل التدقيق');
      setShopEditModal(null);
      setShopEditReason('');
      void loadShops();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تعديل بيانات المحل');
    }
  };

  const handleConfirmStoreModerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!storeModerateModal) return;
    if (!storeModerateReason.trim()) {
      setErrorBanner('سبب التفعيل أو الإيقاف إلزامي لتوثيقه في سجل المراجعة.');
      return;
    }
    try {
      await saghaService.adminModerateStore(storeModerateModal.shopId, {
        action: storeModerateModal.action,
        reason: storeModerateReason.trim(),
      });
      notify(
        storeModerateModal.action === 'activate'
          ? 'تم تفعيل المتجر الإلكتروني وتوثيق الإجراء'
          : 'تم إيقاف المتجر الإلكتروني وتوثيق الإجراء'
      );
      setStoreModerateModal(null);
      setStoreModerateReason('');
      void loadStores();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تنفيذ إجراء المتجر');
    }
  };

  const handleManageSubscriptionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subManageForm.shopId) {
      setErrorBanner('يرجى اختيار المحل المستهدف أولاً.');
      return;
    }
    if (!subManageForm.reason.trim()) {
      setErrorBanner('سبب الإجراء الإداري إلزامي لسجل التدقيق.');
      return;
    }
    try {
      await saghaService.adminManageSubscription({
        shopId: subManageForm.shopId,
        subscriptionId: subManageForm.subscriptionId || undefined,
        action: subManageForm.action,
        planId: planForm.id,
        billingPeriod: subManageForm.billingPeriod,
        extendDays: Number(subManageForm.extendDays) || 30,
        reason: subManageForm.reason.trim(),
      });
      notify('تم تحديث اشتراك المتجر بنجاح');
      setSubManageForm((prev) => ({ ...prev, reason: '' }));
      void loadSubscriptionsAndPlans();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تنفيذ إجراء الاشتراك');
    }
  };

  const handleSavePlanConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await saghaService.adminUpdatePlan(planForm.id, {
        nameAr: planForm.nameAr.trim(),
        nameEn: planForm.nameEn.trim(),
        monthlyPriceEgp: Number(planForm.monthlyPriceEgp),
        annualPriceEgp: Number(planForm.annualPriceEgp),
        launchDiscountPct: Number(planForm.launchDiscountPct),
        trialDays: Number(planForm.trialDays),
        maxProducts: Number(planForm.maxProducts),
        maxImagesPerProduct: Number(planForm.maxImagesPerProduct),
        isActive: Boolean(planForm.isActive),
        reason: 'تحديث تسعير وحدود باقة متجر الصاغة من لوحة التحكم',
      });
      notify('تم حفظ إعدادات باقة المتجر بنجاح');
      void loadSubscriptionsAndPlans();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحديث الباقة');
    }
  };

  const handleConfirmProductAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productActionModal) return;
    if (productActionModal.action === 'reject' && !productActionReason.trim()) {
      setErrorBanner('يجب كتابة سبب رفض المنتج ليظهر للتاجر.');
      return;
    }
    try {
      await saghaService.adminModerateProduct(productActionModal.id, {
        action: productActionModal.action,
        reason: productActionReason.trim() || `${productActionModal.action} by admin`,
      });
      notify('تم تحديث حالة المنتج وتوثيق الإجراء');
      setProductActionModal(null);
      setProductActionReason('');
      void loadProductsAndCategories();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر تحديث حالة المنتج');
    }
  };

  const handleConfirmReportResolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportResolveModal) return;
    try {
      await saghaService.adminResolveReport(reportResolveModal.report.id, {
        status: reportResolveModal.targetStatus,
        resolutionNote:
          reportResolveNote.trim() ||
          (reportResolveModal.targetStatus === 'resolved' ? 'تمت المعالجة' : 'تم الحفظ / التجاهل'),
        suspendTarget: Boolean(reportSuspendTarget),
      });
      notify(
        reportSuspendTarget
          ? 'تم معالجة البلاغ وإيقاف العنصر المُبلَّغ عنه فوراً'
          : 'تم تحديث حالة البلاغ بنجاح'
      );
      setReportResolveModal(null);
      setReportResolveNote('');
      setReportSuspendTarget(false);
      void loadReports();
      void loadDashboard();
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر معالجة البلاغ');
    }
  };

  const handleSaveAllSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setErrorBanner(null);
    try {
      const res = await saghaService.adminUpdateSettings({
        ...settings,
        reason: settingsReason.trim() || 'تحديث إعدادات الصاغة الشاملة من لوحة التحكم',
      });
      if (res?.settings) {
        setSettings((prev) => ({ ...prev, ...res.settings }));
      }
      setSettingsReason('');
      notify('تم حفظ جميع مجموعات إعدادات الصاغة بنجاح');
    } catch (err: any) {
      setErrorBanner(err?.message || 'تعذر حفظ إعدادات الصاغة');
    } finally {
      setSavingSettings(false);
    }
  };

  const kpis = dashData?.kpis || dashData || {};

  const TABS: Array<{ id: AdminSaghaTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: 'لوحة المؤشرات (12)', icon: Activity },
    { id: 'listings', label: 'مراجعة الإعلانات', icon: Coins },
    { id: 'shops', label: 'المحلات والتوثيق (KYC)', icon: Building2 },
    { id: 'stores', label: 'المتاجر الإلكترونية', icon: Store },
    { id: 'subscriptions', label: 'الاشتراكات والباقات', icon: CreditCard },
    { id: 'products', label: 'المنتجات والتصنيفات', icon: Layers },
    { id: 'reports', label: 'البلاغات', icon: Flag },
    { id: 'audit', label: 'سجل التدقيق', icon: History },
    { id: 'settings', label: 'إعدادات الصاغة', icon: Settings },
  ];

  return (
    <div className="space-y-5 font-['Cairo',sans-serif] dir-rtl text-right">
      {/* Top Executive Header */}
      <div className={`${MASTER_UI.cardGoldBorder} p-5 flex flex-wrap items-center justify-between gap-4`}>
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Store className="w-5 h-5 text-[#C9A24B]" />
            <h1 className="text-lg font-black text-[#F5F6F8]">
              مركز التحكم الشامل في سوق الصاغة (Al-Sagha Control Center)
            </h1>
          </div>
          <p className="text-xs text-[#B0B5BF]">
            إدارة إعلانات الذهب المستعمل، توثيق المحلات، المتاجر الإلكترونية (99 ج.م/شهر)، المنتجات، البلاغات، والإعدادات الشاملة
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={runningLifecycle}
            onClick={handleRunLifecycleSweep}
            className={MASTER_UI.btnSecondary}
            title="فحص صلاحية الإعلانات واشتراكات المتاجر وإرسال التنبيهات الآن"
          >
            <PlayCircle className="w-4 h-4 text-[#C9A24B]" />
            <span>
              {runningLifecycle ? 'جارٍ الفحص...' : 'فحص الصلاحية والتنبيهات الآن'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCreateBackup}
            className={MASTER_UI.btnSecondary}
            title="إنشاء نسخة احتياطية فورية لقاعدة بيانات الصاغة SQLite"
          >
            <DatabaseBackup className="w-4 h-4 text-[#C9A24B]" />
            <span>نسخة احتياطية SQLite</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (activeTab === 'dashboard') void loadDashboard();
              else if (activeTab === 'listings') void loadListings();
              else if (activeTab === 'shops') void loadShops();
              else if (activeTab === 'stores') void loadStores();
              else if (activeTab === 'subscriptions') void loadSubscriptionsAndPlans();
              else if (activeTab === 'products') void loadProductsAndCategories();
              else if (activeTab === 'reports') void loadReports();
              else if (activeTab === 'settings') void loadSettingsTab();
              else void loadAuditLogs();
            }}
            className={MASTER_UI.btnGold}
          >
            <RefreshCw className="w-4 h-4" />
            <span>تحديث البيانات</span>
          </button>
        </div>
      </div>

      {/* 9 Internal Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-all ${
                active ? MASTER_UI.pillActive : MASTER_UI.pillInactive
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {errorBanner && (
        <div className="p-3.5 rounded-2xl bg-[#1A1214] border border-white/20 text-xs font-bold text-[#F5F6F8] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#C9A24B]" />
            <span>{errorBanner}</span>
          </div>
          <button onClick={() => setErrorBanner(null)} className="text-[#8A8F99] hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================
          TAB 1: DASHBOARD (12 KPIs + Lifecycle + Backup + Recent Feed)
         ========================================================= */}
      {activeTab === 'dashboard' && (
        <div className="space-y-5">
          {loadingDash && !dashData ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل مؤشرات الصاغة...
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {[
                  { label: 'إجمالي الإعلانات', val: kpis.totalListings ?? 0, sub: 'جميع الحالات' },
                  { label: 'إعلانات قيد المراجعة', val: kpis.pendingListings ?? 0, sub: 'تنتظر الاعتماد', highlight: true },
                  { label: 'الإعلانات المنشورة', val: kpis.publishedListings ?? 0, sub: 'ظاهرة للجمهور' },
                  { label: 'الإعلانات المرفوضة', val: kpis.rejectedListings ?? 0, sub: 'مرفوضة بسبب' },
                  { label: 'إجمالي المحلات المسجلة', val: kpis.totalShops ?? 0, sub: 'دليل المحلات المجاني' },
                  { label: 'المحلات الموثقة', val: kpis.verifiedShops ?? 0, sub: 'مكتملة الفحص التجاري' },
                  { label: 'طلبات توثيق معلقة', val: kpis.pendingVerificationShops ?? 0, sub: 'تنتظر فحص المستندات', highlight: true },
                  { label: 'المتاجر المدفوعة النشطة', val: kpis.paidStoresCount ?? 0, sub: 'متاجر مفعلة' },
                  { label: 'الاشتراكات النشطة', val: kpis.activeSubscriptionsCount ?? 0, sub: 'سارية الصلاحية' },
                  { label: 'الاشتراكات المنتهية', val: kpis.expiredSubscriptionsCount ?? 0, sub: 'تحتاج تجديد' },
                  { label: 'إجمالي منتجات المتاجر', val: kpis.totalProducts ?? 0, sub: 'سبائك ومشغولات' },
                  { label: 'البلاغات المفتوحة', val: kpis.openReportsCount ?? 0, sub: 'تحتاج معالجة', highlight: (kpis.openReportsCount ?? 0) > 0 },
                ].map((card, i) => (
                  <div
                    key={i}
                    className={`${
                      card.highlight ? MASTER_UI.cardGoldBorder : MASTER_UI.card
                    } p-4 space-y-1.5`}
                  >
                    <div className="text-[11px] font-bold text-[#B0B5BF]">{card.label}</div>
                    <div className="text-2xl font-black text-[#F5F6F8] font-mono">
                      {Number(card.val).toLocaleString('en-US')}
                    </div>
                    <div className="text-[10px] text-[#8A8F99]">{card.sub}</div>
                  </div>
                ))}
              </div>

              {/* Recent Moderation Logs Preview */}
              <div className={`${MASTER_UI.card} p-5 space-y-3`}>
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-[#F5F6F8]">أحدث عمليات الإشراف والتدقيق</h3>
                  <button
                    type="button"
                    onClick={() => setActiveTab('audit')}
                    className={MASTER_UI.btnSubtle}
                  >
                    عرض السجل الكامل
                  </button>
                </div>
                {Array.isArray(dashData?.recentModerationLogs) &&
                dashData.recentModerationLogs.length > 0 ? (
                  <div className="space-y-2">
                    {dashData.recentModerationLogs.slice(0, 8).map((lg: any) => (
                      <div
                        key={lg.id}
                        className={`${MASTER_UI.surface} px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-[#C9A24B] font-bold">
                            {lg.action}
                          </span>
                          <span className="text-[#D4D7DE]">
                            ({lg.entityType}: {lg.entityId})
                          </span>
                          {lg.reason && <span className="text-[#8A8F99]">— {lg.reason}</span>}
                        </div>
                        <div className="text-[10px] font-mono text-[#8A8F99]">
                          {lg.moderatorEmail} • {new Date(lg.createdAt).toLocaleString('ar-EG')}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#8A8F99] py-4 text-center">
                    لا توجد سجلات مراجعة مسجلة حتى الآن.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 2: LISTINGS MODERATION (incl. changes_requested & expired)
         ========================================================= */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'pending_review', label: 'قيد المراجعة' },
                { id: 'changes_requested', label: 'طلب تعديل' },
                { id: 'published', label: 'منشورة' },
                { id: 'expired', label: 'منتهية الصلاحية' },
                { id: 'rejected', label: 'مرفوضة' },
                { id: 'suspended', label: 'معلقة' },
                { id: 'sold', label: 'مباعة' },
                { id: 'all', label: 'الكل' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setListingStatus(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    listingStatus === st.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadListings();
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <input
                type="search"
                value={listingQuery}
                onChange={(e) => setListingQuery(e.target.value)}
                placeholder="بحث بالعنوان أو الهاتف..."
                className={`${MASTER_UI.input} sm:w-64`}
              />
              <button type="submit" className={MASTER_UI.btnSecondary}>
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>

          {loadingListings ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل الإعلانات...
            </div>
          ) : listings.length === 0 ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              لا توجد إعلانات مطابقة للفلتر المحدد.
            </div>
          ) : (
            <div className="space-y-3">
              {listings.map((item) => (
                <div key={item.id} className={`${MASTER_UI.card} p-4 space-y-3`}>
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div className="w-20 h-20 rounded-xl bg-[#111115] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                        {item.primaryImageUrl ? (
                          <img
                            src={item.primaryImageUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Coins className="w-6 h-6 text-[#C9A24B]" />
                        )}
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded bg-[#17171D] border border-[#C9A24B]/35 text-[#F5F6F8] font-bold">
                            {item.status}
                          </span>
                          <span className="font-mono text-[#C9A24B] font-bold">
                            عيار {item.karat} • {item.weightGrams} جم •{' '}
                            {Number(item.askingPriceEgp || 0).toLocaleString('en-US')} ج.م
                          </span>
                          <span className="text-[#8A8F99]">
                            {item.governorateNameAr} - {item.cityNameAr}
                          </span>
                        </div>

                        <h3 className="text-sm font-black text-[#F5F6F8]">{item.title}</h3>

                        <div className="text-[11px] text-[#B0B5BF]">
                          المعلن:{' '}
                          <strong className="text-[#F5F6F8]">
                            {item.advertiser?.fullName || item.sellerName}
                          </strong>{' '}
                          {item.advertiser?.email && `(${item.advertiser.email})`} • هاتف:{' '}
                          <span className="font-mono">
                            {item.contactPhone || item.advertiser?.phone || '—'}
                          </span>
                        </div>

                        {item.rejectionReason && (
                          <div className="text-[11px] text-[#C9A24B]">
                            ملاحظة المراجعة: {item.rejectionReason}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setInspectListing(item)}
                        className={MASTER_UI.btnSecondary}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>فحص الصور</span>
                      </button>

                      {item.status !== 'published' && (
                        <button
                          type="button"
                          onClick={() => handleApproveListing(item.id)}
                          className={MASTER_UI.btnGold}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>اعتماد ونشر</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setListingActionReason('');
                          setListingActionModal({
                            id: item.id,
                            title: item.title,
                            action: 'changes_requested',
                          });
                        }}
                        className={MASTER_UI.btnSecondary}
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#C9A24B]" />
                        <span>طلب تعديل</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setListingActionReason('');
                          setListingActionModal({ id: item.id, title: item.title, action: 'reject' });
                        }}
                        className={MASTER_UI.btnSecondary}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>رفض بسبب</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setListingActionReason('');
                          setListingActionModal({
                            id: item.id,
                            title: item.title,
                            action: 'suspend',
                          });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        <span>تعليق</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setListingActionReason('');
                          setListingActionModal({ id: item.id, title: item.title, action: 'delete' });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 3: SHOPS & PRIVATE KYC VERIFICATION
         ========================================================= */}
      {activeTab === 'shops' && (
        <div className="space-y-4">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={shopVerifFilter}
                onChange={(e) => setShopVerifFilter(e.target.value)}
                className={`${MASTER_UI.input} w-44`}
              >
                <option value="all">كل حالات التوثيق</option>
                <option value="pending">بانتظار مراجعة المستندات</option>
                <option value="verified">موثقة تجاريًا</option>
                <option value="rejected">مرفوضة التوثيق</option>
                <option value="suspended">معلقة التوثيق</option>
                <option value="not_submitted">لم يقدم مستندات</option>
              </select>

              <select
                value={shopStatusFilter}
                onChange={(e) => setShopStatusFilter(e.target.value)}
                className={`${MASTER_UI.input} w-40`}
              >
                <option value="all">كل حالات المحل</option>
                <option value="active">نشط</option>
                <option value="suspended">موقوف</option>
              </select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadShops();
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <input
                type="search"
                value={shopQuery}
                onChange={(e) => setShopQuery(e.target.value)}
                placeholder="بحث باسم المحل أو الهاتف..."
                className={`${MASTER_UI.input} sm:w-64`}
              />
              <button type="submit" className={MASTER_UI.btnSecondary}>
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>

          {loadingShops ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل المحلات وطلبات التوثيق...
            </div>
          ) : shops.length === 0 ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              لا توجد محلات مطابقة.
            </div>
          ) : (
            <div className="space-y-3">
              {shops.map((sh) => {
                const verif = sh.latestVerification;
                const docs: any[] = Array.isArray(verif?.documents) ? verif.documents : [];
                return (
                  <div key={sh.id} className={`${MASTER_UI.card} p-4 space-y-3`}>
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-black text-[#F5F6F8]">{sh.nameAr}</h3>
                          {sh.isFeatured && (
                            <span className="px-2 py-0.5 rounded bg-[#C9A24B]/20 border border-[#C9A24B]/50 text-[#F5F6F8] text-[10px] font-bold">
                              مميز ★
                            </span>
                          )}
                          <span className="px-2 py-0.5 rounded bg-[#17171D] border border-white/15 text-[#D4D7DE] text-[10px] font-mono">
                            التوثيق: {sh.verificationStatus}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#111115] border border-white/10 text-[#8A8F99] text-[10px] font-mono">
                            الحالة: {sh.shopStatus}
                          </span>
                        </div>

                        <div className="text-xs text-[#B0B5BF]">
                          {sh.governorateNameAr} - {sh.cityNameAr} - {sh.districtNameAr} • هاتف:{' '}
                          <span className="font-mono text-[#F5F6F8]">{sh.phone}</span>
                        </div>

                        {sh.owner && (
                          <div className="text-[11px] text-[#8A8F99]">
                            المالك: {sh.owner.fullName} ({sh.owner.email})
                          </div>
                        )}

                        {verif && docs.length > 0 && (
                          <div className="pt-2 space-y-1.5">
                            <div className="text-[11px] font-bold text-[#C9A24B]">
                              مستندات التوثيق الخاصة المرفقة ({docs.length}):
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {docs.map((doc: any, idx: number) => (
                                <button
                                  key={idx}
                                  type="button"
                                  disabled={loadingKycDoc}
                                  onClick={() =>
                                    handleOpenPrivateKycDoc(
                                      verif.id,
                                      doc.index ?? idx,
                                      doc.fileName || `doc-${idx + 1}`
                                    )
                                  }
                                  className={MASTER_UI.btnSubtle}
                                >
                                  <FileCheck2 className="w-3.5 h-3.5 text-[#C9A24B]" />
                                  <span>
                                    معاينة آمنة: {doc.docType || 'مستند'} ({doc.fileName || `#${idx + 1}`})
                                  </span>
                                </button>
                              ))}
                            </div>
                            {verif.notes && (
                              <p className="text-[11px] text-[#D4D7DE]">
                                ملاحظات صاحب المحل: {verif.notes}
                              </p>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {sh.verificationStatus !== 'verified' && (
                          <button
                            type="button"
                            onClick={() =>
                              setShopVerifyModal({
                                shopId: sh.id,
                                shopName: sh.nameAr,
                                action: 'verify',
                              })
                            }
                            className={MASTER_UI.btnGold}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>توثيق المحل</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            setShopVerifyModal({
                              shopId: sh.id,
                              shopName: sh.nameAr,
                              action: 'reject',
                            })
                          }
                          className={MASTER_UI.btnSecondary}
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>رفض التوثيق</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setShopVerifyModal({
                              shopId: sh.id,
                              shopName: sh.nameAr,
                              action: 'suspend',
                            })
                          }
                          className={MASTER_UI.btnSubtle}
                        >
                          <span>تعليق التوثيق</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setShopEditModal({ ...sh });
                            setShopEditReason('');
                          }}
                          className={MASTER_UI.btnSecondary}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>تعديل / تمييز</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 4: DEDICATED MERCHANT E-STORES (`stores`)
         ========================================================= */}
      {activeTab === 'stores' && (
        <div className="space-y-4">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 'all', label: 'الكل' },
                { id: 'active', label: 'نشط' },
                { id: 'pending', label: 'بانتظار الدفع' },
                { id: 'expired', label: 'منتهي' },
                { id: 'suspended', label: 'موقوف' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStoreStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    storeStatusFilter === st.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadStores();
              }}
              className="flex items-center gap-2 w-full sm:w-auto"
            >
              <input
                type="search"
                value={storeQuery}
                onChange={(e) => setStoreQuery(e.target.value)}
                placeholder="بحث باسم المتجر أو الرابط المختصر..."
                className={`${MASTER_UI.input} sm:w-64`}
              />
              <button type="submit" className={MASTER_UI.btnSecondary}>
                <Search className="w-4 h-4" />
              </button>
            </form>
          </div>

          {loadingStores ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل المتاجر الإلكترونية...
            </div>
          ) : stores.length === 0 ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              لا توجد متاجر إلكترونية مطابقة للفلتر المحدد.
            </div>
          ) : (
            <div className="space-y-3">
              {stores.map((st) => {
                const shopId = st.shopId || st.id;
                const displayStoreName = st.storeNameAr || st.nameAr || st.shopNameAr || shopId;
                const slug = st.storeSlug || st.store_slug || st.slug || '';
                const subStatus =
                  st.storeStatus ||
                  st.subscriptionStatus ||
                  st.latestSubscription?.status ||
                  (st.hasActiveStore ? 'active' : 'unsubscribed');
                const expDate =
                  st.expiresAt ||
                  st.subscriptionExpiresAt ||
                  st.latestSubscription?.expiresAt ||
                  null;
                const productsCnt =
                  st.productsCount ?? st.activeProductsCount ?? st.active_products_count ?? 0;
                const storeViews =
                  st.storeViewsCount ?? st.storeViews ?? st.viewsCount ?? st.views_count ?? 0;

                return (
                  <div
                    key={shopId}
                    className={`${MASTER_UI.card} p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Store className="w-4 h-4 text-[#C9A24B]" />
                        <h3 className="text-sm font-black text-[#F5F6F8]">{displayStoreName}</h3>
                        <span className="px-2 py-0.5 rounded bg-[#17171D] border border-[#C9A24B]/35 text-[#C9A24B] text-[10px] font-mono font-bold">
                          {subStatus}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs text-[#B0B5BF] font-mono">
                        <span>/al-sagha/stores/{slug}</span>
                        <span>
                          انتهاء الاشتراك:{' '}
                          <strong className="text-[#F5F6F8]">
                            {expDate ? new Date(expDate).toLocaleDateString('ar-EG') : '—'}
                          </strong>
                        </span>
                        <span>
                          المنتجات: <strong className="text-[#F5F6F8]">{productsCnt}</strong>
                        </span>
                        <span>
                          الزيارات: <strong className="text-[#F5F6F8]">{storeViews}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setStoreModerateReason('');
                          setStoreModerateModal({
                            shopId,
                            storeName: displayStoreName,
                            action: 'activate',
                          });
                        }}
                        className={MASTER_UI.btnGold}
                      >
                        <PlayCircle className="w-3.5 h-3.5" />
                        <span>تفعيل المتجر</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setStoreModerateReason('');
                          setStoreModerateModal({
                            shopId,
                            storeName: displayStoreName,
                            action: 'suspend',
                          });
                        }}
                        className={MASTER_UI.btnSecondary}
                      >
                        <PauseCircle className="w-3.5 h-3.5" />
                        <span>إيقاف المتجر</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 5: SUBSCRIPTIONS & STORE PLANS
         ========================================================= */}
      {activeTab === 'subscriptions' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left Column: Full Plans & Prices Editor (5 cols) */}
          <div className="xl:col-span-5 space-y-5">
            <form onSubmit={handleSavePlanConfig} className={`${MASTER_UI.cardGoldBorder} p-5 space-y-4`}>
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#C9A24B]" />
                <span>محرر الباقات والتسعير (sagha_store_plans)</span>
              </h3>

              {plans.length > 1 && (
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">اختر الباقة للتعديل</label>
                  <select
                    value={planForm.id}
                    onChange={(e) => {
                      const found = plans.find((p) => p.id === e.target.value);
                      if (found) hydratePlanIntoForm(found);
                    }}
                    className={MASTER_UI.input}
                  >
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nameAr} ({p.id})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">اسم الباقة بالعربية (nameAr)</label>
                  <input
                    type="text"
                    value={planForm.nameAr}
                    onChange={(e) => setPlanForm({ ...planForm, nameAr: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">اسم الباقة بالإنجليزية (nameEn)</label>
                  <input
                    type="text"
                    value={planForm.nameEn}
                    onChange={(e) => setPlanForm({ ...planForm, nameEn: e.target.value })}
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">
                    السعر الشهري (ج.م)
                  </label>
                  <input
                    type="number"
                    value={planForm.monthlyPriceEgp}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, monthlyPriceEgp: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">
                    السعر السنوي (ج.م)
                  </label>
                  <input
                    type="number"
                    value={planForm.annualPriceEgp}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, annualPriceEgp: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">
                    خصم الإطلاق (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={95}
                    value={planForm.launchDiscountPct}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, launchDiscountPct: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">أيام الفترة التجريبية</label>
                  <input
                    type="number"
                    min={0}
                    max={90}
                    value={planForm.trialDays}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, trialDays: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">الحد الأقصى للمنتجات</label>
                  <input
                    type="number"
                    value={planForm.maxProducts}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, maxProducts: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[#B0B5BF] mb-1">صور لكل منتج</label>
                  <input
                    type="number"
                    value={planForm.maxImagesPerProduct}
                    onChange={(e) =>
                      setPlanForm({ ...planForm, maxImagesPerProduct: Number(e.target.value) })
                    }
                    className={MASTER_UI.input}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8] px-3 py-2.5 rounded-xl bg-[#111115] border border-white/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(planForm.isActive)}
                  onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                />
                <span>تفعيل الباقة لإتاحتها للاشتراك العام (isActive)</span>
              </label>

              <button type="submit" className={`${MASTER_UI.btnGold} w-full`}>
                حفظ تسعير وحدود الباقة
              </button>
            </form>
          </div>

          {/* Right Column: Subscription Management & Filtered Subscriptions List (7 cols) */}
          <div className="xl:col-span-7 space-y-5">
            <form onSubmit={handleManageSubscriptionSubmit} className={`${MASTER_UI.card} p-5 space-y-4`}>
              <h3 className="text-sm font-black text-[#F5F6F8]">
                إدارة الاشتراك يدوياً (تفعيل / تمديد / تعليق / تغيير باقة مع سبب تدقيق إلزامي)
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={subManageForm.shopId}
                  onChange={(e) => setSubManageForm({ ...subManageForm, shopId: e.target.value })}
                  className={MASTER_UI.input}
                >
                  <option value="">اختر المحل...</option>
                  {shops.map((sh) => (
                    <option key={sh.id} value={sh.id}>
                      {sh.nameAr} ({sh.slug})
                    </option>
                  ))}
                </select>

                <select
                  value={subManageForm.action}
                  onChange={(e) => setSubManageForm({ ...subManageForm, action: e.target.value })}
                  className={MASTER_UI.input}
                >
                  <option value="activate">تفعيل اشتراك (activate)</option>
                  <option value="extend">تمديد أيام (extend)</option>
                  <option value="suspend">تعليق اشتراك (suspend)</option>
                  <option value="change_plan">تغيير الباقة (change_plan)</option>
                </select>

                {subManageForm.action === 'activate' ? (
                  <select
                    value={subManageForm.billingPeriod}
                    onChange={(e) =>
                      setSubManageForm({
                        ...subManageForm,
                        billingPeriod: e.target.value as 'monthly' | 'annual' | 'trial',
                      })
                    }
                    className={MASTER_UI.input}
                  >
                    <option value="monthly">شهري (30 يوم)</option>
                    <option value="annual">سنوي (365 يوم)</option>
                    <option value="trial">تجريبي</option>
                  </select>
                ) : (
                  <input
                    type="number"
                    min={1}
                    max={730}
                    value={subManageForm.extendDays}
                    onChange={(e) =>
                      setSubManageForm({ ...subManageForm, extendDays: Number(e.target.value) })
                    }
                    placeholder="عدد الأيام"
                    className={MASTER_UI.input}
                  />
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  type="text"
                  value={subManageForm.reason}
                  onChange={(e) => setSubManageForm({ ...subManageForm, reason: e.target.value })}
                  placeholder="سبب الإجراء الإداري الإلزامي..."
                  className={`${MASTER_UI.input} flex-1`}
                />
                <button type="submit" className={MASTER_UI.btnGold}>
                  تنفيذ وتوثيق
                </button>
              </div>
            </form>

            <div className={`${MASTER_UI.card} p-5 space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black text-[#F5F6F8]">
                  سجل اشتراكات المتاجر ({subscriptions.length})
                </h3>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { id: 'all', label: 'الكل' },
                    { id: 'active', label: 'نشط' },
                    { id: 'pending_payment', label: 'بانتظار الدفع' },
                    { id: 'expired', label: 'منتهي' },
                    { id: 'suspended', label: 'موقوف' },
                    { id: 'cancelled', label: 'ملغى' },
                  ].map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => setSubStatusFilter(pill.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                        subStatusFilter === pill.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                      }`}
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingSubs ? (
                <p className="text-xs text-[#8A8F99] py-6 text-center">جارٍ التحميل...</p>
              ) : subscriptions.length === 0 ? (
                <p className="text-xs text-[#8A8F99] py-6 text-center">
                  لا توجد اشتراكات مطابقة للفلتر المحدد.
                </p>
              ) : (
                <div className="space-y-2 max-h-[440px] overflow-y-auto">
                  {subscriptions.map((sub) => (
                    <div
                      key={sub.id}
                      className={`${MASTER_UI.surface} p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs`}
                    >
                      <div className="space-y-0.5">
                        <div className="font-black text-[#F5F6F8]">
                          {sub.shopNameAr || sub.shopId} •{' '}
                          <span className="text-[#C9A24B]">{sub.status}</span>
                        </div>
                        <div className="text-[11px] text-[#8A8F99] font-mono">
                          {sub.billingPeriod} • {sub.amountEgp} EGP • ينتهي:{' '}
                          {sub.expiresAt ? new Date(sub.expiresAt).toLocaleDateString('ar-EG') : '—'}
                        </div>
                        {sub.adminReason && (
                          <div className="text-[10px] text-[#B0B5BF]">السبب: {sub.adminReason}</div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setSubManageForm((prev) => ({
                            ...prev,
                            shopId: sub.shopId,
                            subscriptionId: sub.id,
                          }))
                        }
                        className={MASTER_UI.btnSubtle}
                      >
                        اختيار للإدارة
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 6: PRODUCTS & CATEGORIES (with search, thumb, reject reason, cat icon & isActive)
         ========================================================= */}
      {activeTab === 'products' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Categories Manager (5 cols) */}
          <div className="xl:col-span-5 space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await saghaService.adminSaveCategory(catForm);
                  notify('تم حفظ التصنيف بنجاح');
                  setCatForm({
                    id: '',
                    isNew: true,
                    nameAr: '',
                    nameEn: '',
                    scope: 'both',
                    icon: 'Gem',
                    sortOrder: 50,
                    isActive: true,
                  });
                  void loadProductsAndCategories();
                } catch (err: any) {
                  setErrorBanner(err?.message || 'تعذر حفظ التصنيف');
                }
              }}
              className={`${MASTER_UI.card} p-5 space-y-3`}
            >
              <h3 className="text-sm font-black text-[#F5F6F8] flex items-center gap-2">
                <Plus className="w-4 h-4 text-[#C9A24B]" />
                <span>{catForm.isNew ? 'إضافة تصنيف جديد للصاغة' : `تعديل التصنيف (${catForm.id})`}</span>
              </h3>
              <input
                type="text"
                value={catForm.nameAr}
                onChange={(e) => setCatForm({ ...catForm, nameAr: e.target.value })}
                placeholder="اسم التصنيف بالعربية"
                className={MASTER_UI.input}
              />
              <input
                type="text"
                value={catForm.nameEn}
                onChange={(e) => setCatForm({ ...catForm, nameEn: e.target.value })}
                placeholder="Category Name (English)"
                className={MASTER_UI.input}
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={catForm.scope}
                  onChange={(e) => setCatForm({ ...catForm, scope: e.target.value })}
                  className={MASTER_UI.input}
                >
                  <option value="both">مستعمل ومتاجر</option>
                  <option value="used">ذهب مستعمل</option>
                  <option value="store">متاجر فقط</option>
                  <option value="bullion">سبائك وجنيهات</option>
                </select>
                <input
                  type="text"
                  value={catForm.icon}
                  onChange={(e) => setCatForm({ ...catForm, icon: e.target.value })}
                  placeholder="Icon (Gem)"
                  className={MASTER_UI.input}
                />
                <input
                  type="number"
                  value={catForm.sortOrder}
                  onChange={(e) => setCatForm({ ...catForm, sortOrder: Number(e.target.value) })}
                  placeholder="الترتيب"
                  className={MASTER_UI.input}
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8] px-3 py-2 rounded-xl bg-[#111115] border border-white/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(catForm.isActive)}
                  onChange={(e) => setCatForm({ ...catForm, isActive: e.target.checked })}
                />
                <span>تفعيل التصنيف للجمهور (isActive)</span>
              </label>

              <div className="flex items-center gap-2">
                <button type="submit" className={`${MASTER_UI.btnGold} flex-1`}>
                  حفظ التصنيف
                </button>
                {!catForm.isNew && (
                  <button
                    type="button"
                    onClick={() =>
                      setCatForm({
                        id: '',
                        isNew: true,
                        nameAr: '',
                        nameEn: '',
                        scope: 'both',
                        icon: 'Gem',
                        sortOrder: 50,
                        isActive: true,
                      })
                    }
                    className={MASTER_UI.btnSecondary}
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className={`${MASTER_UI.card} p-4 space-y-2 max-h-96 overflow-y-auto`}>
              {categories.map((c) => (
                <div
                  key={c.id}
                  className={`${MASTER_UI.surface} p-3 flex items-center justify-between text-xs`}
                >
                  <div>
                    <div className="font-bold text-[#F5F6F8]">
                      {c.nameAr} <span className="text-[#8A8F99]">({c.nameEn})</span>
                    </div>
                    <div className="text-[10px] text-[#8A8F99] font-mono">
                      {c.id} • {c.scope} • icon:{c.icon || 'Gem'} • {c.isActive ? 'مفعل' : 'معطل'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setCatForm({
                        id: c.id,
                        isNew: false,
                        nameAr: c.nameAr,
                        nameEn: c.nameEn,
                        scope: c.scope || 'both',
                        icon: c.icon || 'Gem',
                        sortOrder: c.sortOrder || 0,
                        isActive: Boolean(c.isActive),
                      })
                    }
                    className={MASTER_UI.btnSubtle}
                  >
                    تعديل
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Store Products Moderation (7 cols) */}
          <div className="xl:col-span-7 space-y-4">
            <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-2`}>
              <select
                value={productStatus}
                onChange={(e) => setProductStatus(e.target.value)}
                className={`${MASTER_UI.input} w-44`}
              >
                <option value="all">كل المنتجات</option>
                <option value="approved">معتمدة</option>
                <option value="pending_review">قيد المراجعة</option>
                <option value="rejected">مرفوضة</option>
                <option value="suspended">معلقة</option>
              </select>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void loadProductsAndCategories();
                }}
                className="flex items-center gap-2 flex-1 sm:flex-initial"
              >
                <input
                  type="search"
                  value={productQuery}
                  onChange={(e) => setProductQuery(e.target.value)}
                  placeholder="بحث باسم المنتج أو المتجر..."
                  className={`${MASTER_UI.input} sm:w-60`}
                />
                <button type="submit" className={MASTER_UI.btnSecondary}>
                  <Search className="w-4 h-4" />
                </button>
              </form>
            </div>

            {loadingProducts ? (
              <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
                جارٍ التحميل...
              </div>
            ) : products.length === 0 ? (
              <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
                لا توجد منتجات متاجر مطابقة.
              </div>
            ) : (
              <div className="space-y-2.5">
                {products.map((pr) => (
                  <div
                    key={pr.id}
                    className={`${MASTER_UI.card} p-4 flex flex-wrap items-center justify-between gap-3 text-xs`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-[#111115] border border-white/10 overflow-hidden shrink-0 flex items-center justify-center">
                        {pr.primaryImageUrl ? (
                          <img
                            src={pr.primaryImageUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <Coins className="w-5 h-5 text-[#C9A24B]" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="font-black text-[#F5F6F8] truncate">
                          {pr.nameAr} • عيار {pr.karat} ({pr.weightGrams} جم)
                        </div>
                        <div className="text-[#8A8F99]">
                          المتجر: {pr.shopNameAr} • السعر: {pr.finalPriceEgp} ج.م • الحالة:{' '}
                          {pr.moderationStatus}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {pr.moderationStatus !== 'approved' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await saghaService.adminModerateProduct(pr.id, { action: 'approve' });
                            notify('تم اعتماد المنتج');
                            void loadProductsAndCategories();
                          }}
                          className={MASTER_UI.btnGold}
                        >
                          اعتماد
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setProductActionReason('');
                          setProductActionModal({ id: pr.id, nameAr: pr.nameAr, action: 'reject' });
                        }}
                        className={MASTER_UI.btnSecondary}
                      >
                        رفض بسبب
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProductActionReason('');
                          setProductActionModal({ id: pr.id, nameAr: pr.nameAr, action: 'suspend' });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        تعليق
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setProductActionReason('');
                          setProductActionModal({ id: pr.id, nameAr: pr.nameAr, action: 'delete' });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          TAB 7: REPORTS (with investigating button + suspendTarget modal)
         ========================================================= */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <div className={`${MASTER_UI.card} p-4 flex flex-wrap items-center gap-2`}>
            {[
              { id: 'open', label: 'مفتوحة (open)' },
              { id: 'investigating', label: 'قيد الفحص (investigating)' },
              { id: 'resolved', label: 'تم الحل (resolved)' },
              { id: 'dismissed', label: 'محفوظة / مرفوضة (dismissed)' },
              { id: 'all', label: 'الكل' },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => setReportStatus(st.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                  reportStatus === st.id ? MASTER_UI.pillActive : MASTER_UI.pillInactive
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {loadingReports ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل البلاغات...
            </div>
          ) : reports.length === 0 ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              لا توجد بلاغات في هذا القسم.
            </div>
          ) : (
            <div className="space-y-3">
              {reports.map((rp) => (
                <div key={rp.id} className={`${MASTER_UI.card} p-4 space-y-3 text-xs`}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-[#C9A24B]/20 border border-[#C9A24B]/40 text-[#F5F6F8] font-bold">
                          {rp.entityType}: {rp.entityId}
                        </span>
                        <span className="font-mono text-[#8A8F99]">{rp.status}</span>
                      </div>
                      <div className="font-bold text-[#F5F6F8]">السبب: {rp.reason}</div>
                      {rp.details && <p className="text-[#D4D7DE]">{rp.details}</p>}
                      {rp.resolutionNote && (
                        <p className="text-[#C9A24B]">ملاحظة المعالجة: {rp.resolutionNote}</p>
                      )}
                    </div>

                    <span className="font-mono text-[10px] text-[#8A8F99]">
                      {new Date(rp.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>

                  {rp.status !== 'resolved' && rp.status !== 'dismissed' && (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-white/10">
                      {rp.status !== 'investigating' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await saghaService.adminResolveReport(rp.id, {
                              status: 'investigating',
                              resolutionNote: 'قيد الفحص والمراجعة الإدارية',
                            });
                            notify('تم تحويل البلاغ إلى (قيد الفحص)');
                            void loadReports();
                          }}
                          className={MASTER_UI.btnSecondary}
                        >
                          قيد الفحص
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setReportResolveNote('');
                          setReportSuspendTarget(false);
                          setReportResolveModal({ report: rp, targetStatus: 'resolved' });
                        }}
                        className={MASTER_UI.btnGold}
                      >
                        معالجة وإغلاق (تم الحل)
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setReportResolveNote('');
                          setReportSuspendTarget(false);
                          setReportResolveModal({ report: rp, targetStatus: 'dismissed' });
                        }}
                        className={MASTER_UI.btnSubtle}
                      >
                        حفظ / تجاهل البلاغ
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 8: SEARCHABLE & FILTERABLE AUDIT LOGS (`audit`)
         ========================================================= */}
      {activeTab === 'audit' && (
        <div className={`${MASTER_UI.card} p-5 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-black text-[#F5F6F8]">
              سجل التدقيق والمراجعة الكامل لوحدة الصاغة ({filteredAuditLogs.length})
            </h3>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={auditEntityFilter}
                onChange={(e) => setAuditEntityFilter(e.target.value)}
                className={`${MASTER_UI.input} w-40`}
              >
                <option value="all">كل الكيانات</option>
                <option value="listing">إعلانات (listing)</option>
                <option value="shop">محلات (shop)</option>
                <option value="store">متاجر (store)</option>
                <option value="subscription">اشتراكات (subscription)</option>
                <option value="product">منتجات (product)</option>
                <option value="report">بلاغات (report)</option>
                <option value="plan">باقات (plan)</option>
                <option value="settings">إعدادات (settings)</option>
              </select>

              <input
                type="search"
                value={auditQuery}
                onChange={(e) => setAuditQuery(e.target.value)}
                placeholder="بحث في السجل (إجراء، بريد، سبب)..."
                className={`${MASTER_UI.input} sm:w-64`}
              />
            </div>
          </div>

          {loadingAudit ? (
            <p className="text-xs text-[#8A8F99] py-8 text-center">جارٍ تحميل السجل...</p>
          ) : filteredAuditLogs.length === 0 ? (
            <p className="text-xs text-[#8A8F99] py-8 text-center">لا توجد سجلات مطابقة.</p>
          ) : (
            <div className="space-y-2 max-h-[600px] overflow-y-auto">
              {filteredAuditLogs.map((lg) => (
                <div key={lg.id} className={`${MASTER_UI.surface} p-3.5 space-y-1 text-xs`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-black text-[#C9A24B]">{lg.action}</span>
                      <span className="text-[#F5F6F8]">
                        [{lg.entityType}: {lg.entityId}]
                      </span>
                    </div>
                    <span className="font-mono text-[10px] text-[#8A8F99]">
                      {lg.moderatorEmail} ({lg.moderatorRole}) •{' '}
                      {new Date(lg.createdAt).toLocaleString('ar-EG')}
                    </span>
                  </div>
                  {lg.reason && <div className="text-[#D4D7DE]">السبب: {lg.reason}</div>}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          TAB 9: DEDICATED SAGHA SETTINGS (`settings` — 4 Groups)
         ========================================================= */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveAllSettings} className="space-y-5">
          {loadingSettings ? (
            <div className={`${MASTER_UI.card} p-8 text-center text-xs text-[#8A8F99]`}>
              جارٍ تحميل إعدادات الصاغة...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Group 1: Platform Settings */}
              <div className={`${MASTER_UI.cardGoldBorder} p-5 space-y-4`}>
                <h3 className="text-sm font-black text-[#F5F6F8]">1. إعدادات المنصة العامة</h3>
                <div className="space-y-2.5 text-xs">
                  {[
                    { key: 'enableUsedGold', label: 'تفعيل قسم الذهب المستعمل (enableUsedGold)' },
                    { key: 'enableShopsDirectory', label: 'تفعيل دليل محلات الذهب (enableShopsDirectory)' },
                    { key: 'enableMerchantStores', label: 'تفعيل المتاجر الإلكترونية المدفوعة (enableMerchantStores)' },
                    { key: 'requireProductModeration', label: 'مراجعة منتجات المتاجر يدويًا قبل النشر (requireProductModeration)' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-[#F5F6F8] font-bold cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(settings[item.key])}
                        onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}

                  <div className="pt-1">
                    <label className="block text-[11px] text-[#B0B5BF] mb-1">
                      بانر تنبيه الصيانة بالعربية (maintenanceBannerAr)
                    </label>
                    <input
                      type="text"
                      value={settings.maintenanceBannerAr || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, maintenanceBannerAr: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#B0B5BF] mb-1">
                      بانر تنبيه الصيانة بالإنجليزية (maintenanceBannerEn)
                    </label>
                    <input
                      type="text"
                      value={settings.maintenanceBannerEn || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, maintenanceBannerEn: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                  </div>
                </div>
              </div>

              {/* Group 2: Privacy Settings */}
              <div className={`${MASTER_UI.card} p-5 space-y-4`}>
                <h3 className="text-sm font-black text-[#F5F6F8]">2. إعدادات الخصوصية والأمان</h3>
                <div className="space-y-2.5 text-xs">
                  {[
                    { key: 'defaultShowPhone', label: 'إظهار رقم الهاتف افتراضيًا في الإعلانات الجديدة (defaultShowPhone)' },
                    { key: 'defaultShowWhatsapp', label: 'إتاحة واتساب افتراضيًا في الإعلانات الجديدة (defaultShowWhatsapp)' },
                    { key: 'requireAuthToViewPhone', label: 'اشتراط تسجيل الدخول لعرض أرقام الهواتف (requireAuthToViewPhone)' },
                    { key: 'hideExactMapPinByDefault', label: 'إخفاء الدبوس الدقيق للخريطة افتراضيًا للأفراد (hideExactMapPinByDefault)' },
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-[#F5F6F8] font-bold cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(settings[item.key])}
                        onChange={(e) => setSettings({ ...settings, [item.key]: e.target.checked })}
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Group 3: Contact Settings */}
              <div className={`${MASTER_UI.card} p-5 space-y-4`}>
                <h3 className="text-sm font-black text-[#F5F6F8]">3. إعدادات التواصل والدعم</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-[#B0B5BF] mb-1">هاتف الدعم (supportPhone)</label>
                    <input
                      type="text"
                      value={settings.supportPhone || ''}
                      onChange={(e) => setSettings({ ...settings, supportPhone: e.target.value })}
                      className={MASTER_UI.input}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[#B0B5BF] mb-1">واتساب الدعم (supportWhatsapp)</label>
                    <input
                      type="text"
                      value={settings.supportWhatsapp || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, supportWhatsapp: e.target.value })
                      }
                      className={MASTER_UI.input}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#B0B5BF] mb-1">بريد الدعم (supportEmail)</label>
                    <input
                      type="email"
                      value={settings.supportEmail || ''}
                      onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                      className={MASTER_UI.input}
                    />
                  </div>

                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-[#F5F6F8] font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.allowPhoneContact ?? true)}
                      onChange={(e) =>
                        setSettings({ ...settings, allowPhoneContact: e.target.checked })
                      }
                    />
                    <span>السماح بالاتصال الهاتفي (allowPhoneContact)</span>
                  </label>

                  <label className="flex items-center gap-2 px-3 py-2 rounded-xl bg-[#111115] border border-white/10 text-[#F5F6F8] font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(settings.allowWhatsappContact ?? true)}
                      onChange={(e) =>
                        setSettings({ ...settings, allowWhatsappContact: e.target.checked })
                      }
                    />
                    <span>السماح بالتواصل عبر واتساب (allowWhatsappContact)</span>
                  </label>
                </div>
              </div>

              {/* Group 4: Image Limits, Expiry & Renewal Windows */}
              <div className={`${MASTER_UI.card} p-5 space-y-4`}>
                <h3 className="text-sm font-black text-[#F5F6F8]">
                  4. حدود الصور والمدد والتجديد والتنبيهات
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {[
                    { key: 'maxImagesPerListing', label: 'أقصى صور للإعلان' },
                    { key: 'maxImageSizeMb', label: 'أقصى حجم صورة (MB)' },
                    { key: 'maxShopGalleryImages', label: 'صور معرض المحل' },
                    { key: 'maxKycDocs', label: 'أقصى مستندات KYC' },
                    { key: 'listingExpiryDays', label: 'صلاحية الإعلان (يوم)' },
                    { key: 'listingRenewalDays', label: 'مدة تجديد الإعلان (يوم)' },
                    { key: 'maxListingRenewals', label: 'أقصى مرات التجديد' },
                    { key: 'listingExpiryWarningDays', label: 'تنبيه انتهاء الإعلان (يوم)' },
                    { key: 'storeExpiryWarningDays', label: 'تنبيه انتهاء المتجر (يوم)' },
                  ].map((numField) => (
                    <div key={numField.key}>
                      <label className="block text-[11px] text-[#B0B5BF] mb-1">
                        {numField.label}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={settings[numField.key] ?? DEFAULT_ADMIN_SETTINGS[numField.key] ?? 5}
                        onChange={(e) =>
                          setSettings({ ...settings, [numField.key]: Number(e.target.value) })
                        }
                        className={MASTER_UI.input}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className={`${MASTER_UI.card} p-4 flex flex-col sm:flex-row items-center gap-3`}>
            <input
              type="text"
              value={settingsReason}
              onChange={(e) => setSettingsReason(e.target.value)}
              placeholder="ملاحظة سبب التعديل الإداري لتوثيقه في سجل المراجعة (اختياري)..."
              className={`${MASTER_UI.input} flex-1`}
            />
            <button
              type="submit"
              disabled={savingSettings}
              className={`${MASTER_UI.btnGold} px-8 shrink-0`}
            >
              {savingSettings ? 'جارٍ الحفظ...' : 'حفظ جميع إعدادات الصاغة'}
            </button>
          </div>
        </form>
      )}

      {/* =========================================================
          MODALS
         ========================================================= */}
      {inspectListing && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${MASTER_UI.cardGoldBorder} w-full max-w-2xl p-6 space-y-4 max-h-[88vh] overflow-y-auto`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-sm font-black text-[#F5F6F8]">{inspectListing.title}</h3>
              <button onClick={() => setInspectListing(null)} className={MASTER_UI.btnSubtle}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#D4D7DE] whitespace-pre-line leading-relaxed">
              {inspectListing.description}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {(inspectListing.images || []).map((im: any, idx: number) => (
                <a
                  key={idx}
                  href={im.imageUrl || im.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl overflow-hidden border border-white/15 bg-[#111115] aspect-[4/3]"
                >
                  <img
                    src={im.imageUrl || im.url}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {listingActionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmListingAction}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-md p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {listingActionModal.action === 'changes_requested'
                ? 'إرسال طلب تعديل على الإعلان للمعلن'
                : `تأكيد إجراء (${listingActionModal.action}) على الإعلان`}
            </h3>
            <p className="text-xs text-[#B0B5BF]">{listingActionModal.title}</p>
            <textarea
              value={listingActionReason}
              onChange={(e) => setListingActionReason(e.target.value)}
              placeholder={
                listingActionModal.action === 'changes_requested'
                  ? 'اكتب التعديلات المطلوبة بوضوح (مثال: يرجى إرفاق صورة أوضح للدمغة وتصحيح الوزن)...'
                  : listingActionModal.action === 'reject'
                  ? 'اكتب سبب الرفض الإلزامي ليظهر لصاحب الإعلان...'
                  : 'اكتب سبب التعليق / الحذف لتوثيقه في سجل التدقيق...'
              }
              rows={3}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setListingActionModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد الإجراء
              </button>
            </div>
          </form>
        </div>
      )}

      {storeModerateModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmStoreModerate}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-md p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {storeModerateModal.action === 'activate'
                ? 'تفعيل المتجر الإلكتروني'
                : 'إيقاف المتجر الإلكتروني'}
            </h3>
            <p className="text-xs text-[#B0B5BF]">{storeModerateModal.storeName}</p>
            <textarea
              value={storeModerateReason}
              onChange={(e) => setStoreModerateReason(e.target.value)}
              placeholder="سبب التفعيل / الإيقاف الإلزامي لتوثيقه في سجل التدقيق..."
              rows={3}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setStoreModerateModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد وتوثيق
              </button>
            </div>
          </form>
        </div>
      )}

      {productActionModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmProductAction}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-md p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {productActionModal.action === 'reject'
                ? 'رفض منتج المتجر مع توضيح السبب'
                : productActionModal.action === 'suspend'
                ? 'تعليق منتج المتجر'
                : 'حذف منتج المتجر'}
            </h3>
            <p className="text-xs text-[#B0B5BF]">{productActionModal.nameAr}</p>
            <textarea
              value={productActionReason}
              onChange={(e) => setProductActionReason(e.target.value)}
              placeholder={
                productActionModal.action === 'reject'
                  ? 'سبب رفض المنتج الإلزامي ليظهر لصاحب المتجر...'
                  : 'سبب الإجراء الإداري لتوثيقه في السجل...'
              }
              rows={3}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setProductActionModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد
              </button>
            </div>
          </form>
        </div>
      )}

      {reportResolveModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmReportResolve}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-md p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {reportResolveModal.targetStatus === 'resolved'
                ? 'إغلاق البلاغ كـ (تم الحل)'
                : 'حفظ / تجاهل البلاغ'}
            </h3>
            <p className="text-xs text-[#B0B5BF]">
              العنصر المُبلَّغ عنه: {reportResolveModal.report.entityType} (
              {reportResolveModal.report.entityId})
            </p>
            <textarea
              value={reportResolveNote}
              onChange={(e) => setReportResolveNote(e.target.value)}
              placeholder="ملاحظات المعالجة الإدارية..."
              rows={3}
              className={MASTER_UI.input}
            />

            {reportResolveModal.targetStatus === 'resolved' && (
              <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl bg-[#1A1214] border border-[#C9A24B]/40 text-xs font-bold text-[#F5F6F8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={reportSuspendTarget}
                  onChange={(e) => setReportSuspendTarget(e.target.checked)}
                />
                <span>إيقاف العنصر المُبلَّغ عنه فوراً (suspendTarget)</span>
              </label>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportResolveModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد القرار
              </button>
            </div>
          </form>
        </div>
      )}

      {kycPreview && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className={`${MASTER_UI.cardGoldBorder} w-full max-w-3xl p-5 space-y-4 max-h-[90vh] flex flex-col`}>
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="text-xs font-black text-[#F5F6F8]">
                معاينة آمنة لمستند التوثيق الخاص: {kycPreview.fileName}
              </div>
              <button type="button" onClick={closeKycPreview} className={MASTER_UI.btnSubtle}>
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#050506] rounded-xl p-2 flex items-center justify-center min-h-[360px]">
              {kycPreview.contentType.includes('pdf') ? (
                <iframe
                  title={kycPreview.fileName}
                  src={kycPreview.objectUrl}
                  className="w-full h-[65vh] border-0 rounded-lg"
                />
              ) : (
                <img
                  src={kycPreview.objectUrl}
                  alt={kycPreview.fileName}
                  className="max-h-[65vh] object-contain rounded-lg"
                />
              )}
            </div>
          </div>
        </div>
      )}

      {shopVerifyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmShopVerify}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-md p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              {shopVerifyModal.action === 'verify'
                ? 'منح شارة التوثيق التجاري للمحل'
                : shopVerifyModal.action === 'reject'
                ? 'رفض طلب توثيق المحل'
                : 'تعليق توثيق المحل'}
            </h3>
            <p className="text-xs text-[#B0B5BF]">{shopVerifyModal.shopName}</p>
            <textarea
              value={shopVerifyReason}
              onChange={(e) => setShopVerifyReason(e.target.value)}
              placeholder={
                shopVerifyModal.action === 'verify'
                  ? 'ملاحظات المراجعة (اختياري)...'
                  : 'اكتب سبب الرفض أو التعليق الإلزامي...'
              }
              rows={3}
              className={MASTER_UI.input}
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShopVerifyModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                تأكيد
              </button>
            </div>
          </form>
        </div>
      )}

      {shopEditModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmShopEdit}
            className={`${MASTER_UI.cardGoldBorder} w-full max-w-lg p-6 space-y-4`}
          >
            <h3 className="text-sm font-black text-[#F5F6F8]">
              تعديل بيانات وحالة المحل ({shopEditModal.nameAr})
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={shopEditModal.nameAr || ''}
                onChange={(e) => setShopEditModal({ ...shopEditModal, nameAr: e.target.value })}
                placeholder="اسم المحل بالعربية"
                className={MASTER_UI.input}
              />
              <input
                type="text"
                value={shopEditModal.phone || ''}
                onChange={(e) => setShopEditModal({ ...shopEditModal, phone: e.target.value })}
                placeholder="رقم الهاتف"
                className={MASTER_UI.input}
              />
              <select
                value={shopEditModal.shopStatus || 'active'}
                onChange={(e) => setShopEditModal({ ...shopEditModal, shopStatus: e.target.value })}
                className={MASTER_UI.input}
              >
                <option value="active">نشط (Active)</option>
                <option value="suspended">موقوف (Suspended)</option>
                <option value="deleted">محذوف (Deleted)</option>
              </select>

              <label className="flex items-center gap-2 text-xs font-bold text-[#F5F6F8] px-3 rounded-xl bg-[#111115] border border-white/15 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(shopEditModal.isFeatured)}
                  onChange={(e) =>
                    setShopEditModal({ ...shopEditModal, isFeatured: e.target.checked })
                  }
                />
                <Star className="w-3.5 h-3.5 text-[#C9A24B]" />
                <span>تمييز المحل في الصدارة</span>
              </label>
            </div>

            <textarea
              value={shopEditReason}
              onChange={(e) => setShopEditReason(e.target.value)}
              placeholder="سبب التعديل الإداري (إلزامي لتوثيقه في سجل المراجعة)..."
              rows={2}
              className={MASTER_UI.input}
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShopEditModal(null)}
                className={MASTER_UI.btnSecondary}
              >
                إلغاء
              </button>
              <button type="submit" className={MASTER_UI.btnGold}>
                حفظ التعديلات
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AlSaghaAdminView;
