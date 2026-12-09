import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Coins,
  Heart,
  ShieldCheck,
  Upload,
  FileText,
  Trash2,
  Edit3,
  CheckCircle2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  Send,
  Eye,
  PhoneCall,
  LogIn,
  Plus,
  AlertCircle,
  Store,
  Layers,
  BarChart3,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { authService } from '../../../services/authService';
import { PaymentItem } from '../../../types/payment';
import {
  SaghaBootstrapData,
  SaghaEntityType,
  SaghaListing,
  SaghaListingAction,
  SaghaProduct,
  SaghaShop,
  SaghaSubscription,
  saghaService,
  compressImageFileToDataUrl,
  readFileAsDataUrl,
} from '../../../services/saghaService';
import {
  SaghaOptionalMapPicker,
  SaghaListingCard,
  SaghaShopCard,
  SaghaProductCard,
  SaghaLegalBanner,
  formatSaghaPrice,
  formatSaghaWeight,
  formatSaghaKarat,
  syncSaghaUrlQuery,
} from '../SaghaSharedComponents';
import {
  SaghaMerchantStoreSubscriptionPanel,
  SaghaMerchantProductsPanel,
  SaghaMerchantAnalyticsPanel,
} from './SaghaMerchantStoreTab';
import { updateHeadMetaData } from '../../../utils/seo';

type WorkspaceTab = 'listings' | 'shop' | 'store' | 'products' | 'analytics' | 'favorites';

interface SaghaWorkspaceViewProps {
  initialMode: 'register-shop' | 'my-account';
  queryString?: string;
  bootstrap: SaghaBootstrapData | null;
  isLoggedIn: boolean;
  favoriteKeys: Set<string>;
  onToggleFavorite: (entityType: SaghaEntityType, id: string) => void;
  onRefreshFavorites: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onOpenCheckout: (item: PaymentItem, onPaid?: () => void) => void;
  onNavigatePath: (path: string) => void;
}

export const SaghaWorkspaceView: React.FC<SaghaWorkspaceViewProps> = ({
  initialMode,
  queryString,
  bootstrap,
  isLoggedIn,
  favoriteKeys,
  onToggleFavorite,
  onRefreshFavorites,
  onOpenAuth,
  onOpenCheckout,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const currentUser = authService.getCurrentUser();

  const resolveInitialTab = (): WorkspaceTab => {
    const usp = new URLSearchParams(queryString || (typeof window !== 'undefined' ? window.location.search : ''));
    const tabFromUrl = usp.get('tab') as WorkspaceTab | null;
    if (
      tabFromUrl &&
      ['listings', 'shop', 'store', 'products', 'analytics', 'favorites'].includes(tabFromUrl)
    ) {
      return tabFromUrl;
    }
    return initialMode === 'register-shop' ? 'shop' : 'listings';
  };

  const [activeTab, setActiveTab] = useState<WorkspaceTab>(resolveInitialTab);
  const [subscriptions, setSubscriptions] = useState<SaghaSubscription[]>([]);

  const handleSelectTab = (next: WorkspaceTab) => {
    setActiveTab(next);
    syncSaghaUrlQuery({ tab: next === 'listings' && initialMode !== 'register-shop' ? undefined : next });
  };

  useEffect(() => {
    if (initialMode === 'register-shop') {
      setActiveTab('shop');
    }
  }, [initialMode]);

  useEffect(() => {
    updateHeadMetaData({
      title:
        initialMode === 'register-shop'
          ? t('alsagha.shop.registerTitle')
          : t('alsagha.workspace.title'),
      description: t('alsagha.workspace.subtitle'),
      noIndex: true,
      lang: language,
    });
  }, [initialMode, language, t]);

  // My Listings State
  const [myListings, setMyListings] = useState<SaghaListing[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  // My Shop & KYC State
  const [myShop, setMyShop] = useState<SaghaShop | null>(null);
  const [loadingShop, setLoadingShop] = useState(false);
  const [shopNameAr, setShopNameAr] = useState('');
  const [shopNameEn, setShopNameEn] = useState('');
  const [shopDescAr, setShopDescAr] = useState('');
  const [activityType, setActivityType] = useState('jewelry');
  const [managerName, setManagerName] = useState(currentUser?.fullName || '');
  const [logoUrl, setLogoUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [gallery, setGallery] = useState<string[]>([]);
  const [govId, setGovId] = useState('');
  const [cityId, setCityId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [whatsapp, setWhatsapp] = useState(currentUser?.phone || '');
  const [workingHours, setWorkingHours] = useState('');
  const [facebook, setFacebook] = useState('');
  const [instagram, setInstagram] = useState('');
  const [website, setWebsite] = useState('');
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [savingShop, setSavingShop] = useState(false);
  const [shopMsg, setShopMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // KYC Verification State
  const [kycDocs, setKycDocs] = useState<
    Array<{ dataUrl: string; fileName: string; docType: string }>
  >([]);
  const [kycDocType, setKycDocType] = useState('commercial_register');
  const [kycNotes, setKycNotes] = useState('');
  const [submittingKyc, setSubmittingKyc] = useState(false);
  const [kycMsg, setKycMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Favorites State
  const [favItems, setFavItems] = useState<{
    listings: SaghaListing[];
    shops: SaghaShop[];
    stores: SaghaShop[];
    products: SaghaProduct[];
  }>({ listings: [], shops: [], stores: [], products: [] });
  const [loadingFavs, setLoadingFavs] = useState(false);

  const hydrateShopForm = (s: SaghaShop) => {
    setMyShop(s);
    setShopNameAr(s.nameAr || '');
    setShopNameEn(s.nameEn || '');
    setShopDescAr(s.descriptionAr || '');
    setActivityType(s.activityType || 'jewelry');
    setManagerName(s.managerName || '');
    setLogoUrl(s.logoUrl || '');
    setCoverUrl(s.coverUrl || '');
    setGallery(s.gallery || []);
    setGovId(s.governorateId || '');
    setCityId(s.cityId || '');
    setDistrictId(s.districtId || '');
    setAddress(s.address || '');
    setLatitude(s.latitude ?? null);
    setLongitude(s.longitude ?? null);
    setPhone(s.phone || '');
    setWhatsapp(s.whatsapp || '');
    setWorkingHours(s.workingHours || '');
    setFacebook(s.socialLinks?.facebook || '');
    setInstagram(s.socialLinks?.instagram || '');
    setWebsite(s.socialLinks?.website || '');
  };

  const loadMyListings = async () => {
    if (!isLoggedIn) return;
    setLoadingListings(true);
    try {
      const list = await saghaService.getMyListings();
      setMyListings(list);
    } catch {
      setMyListings([]);
    } finally {
      setLoadingListings(false);
    }
  };

  const loadMyShop = async () => {
    if (!isLoggedIn) return;
    setLoadingShop(true);
    try {
      const detailed = await saghaService.getMyShopsDetailed();
      setSubscriptions(detailed.subscriptions || []);
      if (detailed.shops.length > 0) {
        hydrateShopForm(detailed.shops[0]);
      }
    } catch {
      // ignore
    } finally {
      setLoadingShop(false);
    }
  };

  const loadMyFavorites = async () => {
    if (!isLoggedIn) return;
    setLoadingFavs(true);
    try {
      const data = await saghaService.getFavorites();
      setFavItems({
        listings: data.listings,
        shops: data.shops,
        stores: data.stores,
        products: data.products,
      });
    } finally {
      setLoadingFavs(false);
    }
  };

  useEffect(() => {
    if (!isLoggedIn) return;
    void loadMyListings();
    void loadMyShop();
    void loadMyFavorites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoggedIn]);

  const selectedGov = useMemo(
    () => bootstrap?.governorates.find((g) => g.id === govId || g.slug === govId) || null,
    [bootstrap, govId]
  );

  const selectedCity = useMemo(
    () => selectedGov?.cities.find((c) => c.id === cityId || c.slug === cityId) || null,
    [selectedGov, cityId]
  );

  if (!isLoggedIn) {
    return (
      <div className="al-sagha-card p-8 sm:p-12 max-w-xl mx-auto text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] flex items-center justify-center text-[#1E40AF] mx-auto">
          <LogIn className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black text-[#111827]">
          {initialMode === 'register-shop'
            ? t('alsagha.shop.registerTitle')
            : t('alsagha.workspace.title')}
        </h1>
        <p className="text-sm text-[#4B5563] leading-relaxed">
          {initialMode === 'register-shop'
            ? isAr
              ? 'يرجى تسجيل الدخول بحسابك الموحد في GoldPulse Live لإنشاء صفحة محلك المجانية في دليل الصاغة وإدارة التوثيق والمتجر.'
              : 'Sign in with your unified GoldPulse Live account to create your free shop profile, submit verification, and manage your store.'
            : t('alsagha.sellForm.loginRequiredDesc')}
        </p>
        <div className="pt-2">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="al-sagha-btn-primary text-sm px-6"
          >
            <LogIn className="w-4 h-4" />
            <span>{t('alsagha.sellForm.loginBtn')}</span>
          </button>
        </div>
      </div>
    );
  }

  const handleListingAction = async (id: string, action: SaghaListingAction) => {
    setActionBusyId(id);
    try {
      await saghaService.performListingAction(id, action);
      await loadMyListings();
    } catch (err: any) {
      alert(err?.message || 'تعذر تنفيذ الإجراء');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleDeleteListing = async (id: string) => {
    if (!window.confirm(t('alsagha.workspace.confirmDelete'))) return;
    setActionBusyId(id);
    try {
      await saghaService.deleteListing(id);
      setMyListings((prev) => prev.filter((item) => item.id !== id));
    } catch (err: any) {
      alert(err?.message || 'تعذر الحذف');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleUploadShopAsset = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'logo' | 'cover' | 'gallery'
  ) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingMedia(true);
    setShopMsg(null);
    try {
      if (target === 'gallery') {
        const list = Array.from(files).slice(0, Math.max(0, 8 - gallery.length));
        const urls: string[] = [];
        for (const f of list) {
          const dataUrl = await compressImageFileToDataUrl(f);
          const uploaded = await saghaService.uploadImage(dataUrl, 'shops');
          if (uploaded?.url) urls.push(uploaded.url);
        }
        setGallery((prev) => [...prev, ...urls]);
      } else {
        const dataUrl = await compressImageFileToDataUrl(files[0]);
        const uploaded = await saghaService.uploadImage(dataUrl, 'shops');
        if (uploaded?.url) {
          if (target === 'logo') setLogoUrl(uploaded.url);
          else setCoverUrl(uploaded.url);
        }
      }
    } catch (err: any) {
      setShopMsg({ type: 'err', text: err?.message || 'تعذر رفع الصورة' });
    } finally {
      setUploadingMedia(false);
      e.target.value = '';
    }
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setShopMsg(null);
    if (!shopNameAr.trim()) {
      setShopMsg({
        type: 'err',
        text: isAr ? 'يرجى إدخال الاسم التجاري للمحل بالعربية.' : 'Arabic shop name is required.',
      });
      return;
    }
    if (!govId || !cityId || !districtId) {
      setShopMsg({
        type: 'err',
        text: isAr
          ? 'يرجى اختيار المحافظة والمدينة والحي / المنطقة.'
          : 'Governorate, city, and district are mandatory.',
      });
      return;
    }

    const payload = {
      nameAr: shopNameAr.trim(),
      name_ar: shopNameAr.trim(),
      commercial_name_ar: shopNameAr.trim(),
      nameEn: shopNameEn.trim(),
      name_en: shopNameEn.trim(),
      commercial_name_en: shopNameEn.trim(),
      descriptionAr: shopDescAr.trim(),
      description_ar: shopDescAr.trim(),
      activityType,
      activity_type: activityType,
      managerName: managerName.trim(),
      manager_name: managerName.trim(),
      logoUrl,
      logo_url: logoUrl,
      coverUrl,
      cover_url: coverUrl,
      gallery,
      governorateId: govId,
      governorate_id: govId,
      cityId,
      city_id: cityId,
      districtId,
      district_id: districtId,
      address: address.trim(),
      addressDetail: address.trim(),
      latitude,
      longitude,
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      workingHours: workingHours.trim(),
      working_hours: workingHours.trim(),
      businessHours: workingHours.trim() ? { summary: workingHours.trim() } : null,
      socialLinks: {
        facebook: facebook.trim(),
        instagram: instagram.trim(),
        website: website.trim(),
      },
    };

    setSavingShop(true);
    try {
      const saved = myShop?.id
        ? await saghaService.updateShop(myShop.id, payload)
        : await saghaService.createShop(payload);
      hydrateShopForm(saved);
      setShopMsg({
        type: 'ok',
        text: isAr
          ? 'تم حفظ بيانات المحل بنجاح! يمكنك الآن إرفاق مستندات التوثيق بالأسفل.'
          : 'Shop profile saved successfully!',
      });
    } catch (err: any) {
      setShopMsg({ type: 'err', text: err?.message || 'تعذر حفظ بيانات المحل' });
    } finally {
      setSavingShop(false);
    }
  };

  const handleAttachKycFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setKycMsg(null);
    try {
      const dataUrl = file.type.startsWith('image/')
        ? await compressImageFileToDataUrl(file, 1600, 0.86)
        : await readFileAsDataUrl(file);
      setKycDocs((prev) => [
        ...prev,
        {
          dataUrl,
          fileName: file.name,
          docType: kycDocType,
        },
      ]);
    } catch (err: any) {
      setKycMsg({ type: 'err', text: err?.message || 'تعذر قراءة المستند' });
    } finally {
      e.target.value = '';
    }
  };

  const handleSubmitKyc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!myShop?.id) return;
    if (kycDocs.length === 0) {
      setKycMsg({
        type: 'err',
        text: isAr ? 'يرجى إرفاق مستند رسمي واحد على الأقل.' : 'Please attach at least one document.',
      });
      return;
    }
    setSubmittingKyc(true);
    setKycMsg(null);
    try {
      await saghaService.submitShopVerification(myShop.id, {
        documents: kycDocs,
        notes: kycNotes.trim(),
      });
      setKycDocs([]);
      setKycNotes('');
      await loadMyShop();
      setKycMsg({
        type: 'ok',
        text: isAr
          ? 'تم إرسال طلب توثيق المحل بنجاح وهو قيد المراجعة الإدارية.'
          : 'Verification documents submitted for admin review.',
      });
    } catch (err: any) {
      setKycMsg({ type: 'err', text: err?.message || 'تعذر إرسال طلب التوثيق' });
    } finally {
      setSubmittingKyc(false);
    }
  };

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'published':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-extrabold">
            {t('alsagha.workspace.statusPublished')}
          </span>
        );
      case 'pending_review':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-extrabold">
            {t('alsagha.workspace.statusPending')}
          </span>
        );
      case 'changes_requested':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#FFFBEB] border border-[#F59E0B] text-[#B45309] text-xs font-extrabold">
            {isAr ? 'مطلوب تعديل' : 'Changes Requested'}
          </span>
        );
      case 'expired':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
            {isAr ? 'منتهي الصلاحية' : 'Expired'}
          </span>
        );
      case 'rejected':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
            {t('alsagha.workspace.statusRejected')}
          </span>
        );
      case 'sold':
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E40AF] text-xs font-extrabold">
            {t('alsagha.workspace.statusSold')}
          </span>
        );
                      case 'paused':
                        return (
                          <span className="px-2.5 py-0.5 rounded-md bg-[#FAF8F4] border border-[#D8CEBA] text-[#4B5563] text-xs font-extrabold">
                            {t('alsagha.workspace.statusPaused')}
                          </span>
                        );
                      case 'suspended':
                        return (
                          <span className="px-2.5 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
                            {t('alsagha.workspace.statusSuspended')}
                          </span>
                        );
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-md bg-[#FAF8F4] border border-[#E8E2D5] text-[#6B7280] text-xs font-extrabold">
            {t('alsagha.workspace.statusDraft')}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Workspace Header & Internal Tabs */}
      <div className="al-sagha-card p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
              {t('alsagha.workspace.title')}
            </h1>
            <p className="text-xs sm:text-sm text-[#6B7280] mt-0.5">
              {t('alsagha.workspace.subtitle')}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigatePath('/al-sagha/sell')}
            className="al-sagha-btn-primary text-xs sm:text-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{t('alsagha.nav.addListing')}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F2EDE2]">
          <button
            type="button"
            onClick={() => handleSelectTab('listings')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'listings'
                ? 'bg-[#FDF8EC] text-[#B8860B] border-[#E6D3A3]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <Coins className="w-4 h-4" />
            <span>{t('alsagha.workspace.tabMyListings')}</span>
            <span className="al-sagha-num">({myListings.length})</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('shop')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'shop'
                ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>{isAr ? 'صفحة المحل والتوثيق' : 'Shop & Verification'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('store')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'store'
                ? 'bg-[#FDF8EC] text-[#B8860B] border-[#E6D3A3]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <Store className="w-4 h-4" />
            <span>{isAr ? 'المتجر الإلكتروني والاشتراك' : 'Online Store & Plan'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('products')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'products'
                ? 'bg-[#EFF6FF] text-[#1E40AF] border-[#BFDBFE]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>{isAr ? 'إدارة المنتجات والمخزون' : 'Products & Inventory'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleSelectTab('analytics')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'analytics'
                ? 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>{isAr ? 'إحصائيات التاجر' : 'Merchant Analytics'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              handleSelectTab('favorites');
              void loadMyFavorites();
            }}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border inline-flex items-center gap-2 cursor-pointer ${
              activeTab === 'favorites'
                ? 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]'
                : 'bg-[#FAF8F4] text-[#4B5563] border-[#E8E2D5]'
            }`}
          >
            <Heart className="w-4 h-4" />
            <span>{t('alsagha.workspace.tabFavorites')}</span>
            <span className="al-sagha-num">({favoriteKeys.size})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: My Listings Manager */}
      {activeTab === 'listings' && (
        <div className="space-y-4">
          {loadingListings ? (
            <div className="al-sagha-card h-56 al-sagha-skeleton" />
          ) : myListings.length === 0 ? (
            <div className="al-sagha-card p-10 text-center space-y-3">
              <Coins className="w-10 h-10 text-[#B8860B] mx-auto" />
              <p className="text-base font-extrabold text-[#111827]">
                {isAr ? 'لم تضف أي إعلانات ذهب بعد' : 'You have not posted any gold listings yet'}
              </p>
              <button
                type="button"
                onClick={() => onNavigatePath('/al-sagha/sell')}
                className="al-sagha-btn-primary text-xs sm:text-sm"
              >
                <Plus className="w-4 h-4" />
                <span>{t('alsagha.nav.addListing')}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {myListings.map((item) => {
                const busy = actionBusyId === item.id;
                const isOwnerPaused =
                  item.status === 'paused' ||
                  (item.status === 'suspended' && item.moderationStatus !== 'suspended');
                return (
                  <div key={item.id} className="al-sagha-card p-4 sm:p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-20 h-20 rounded-xl bg-[#F4F0E8] border border-[#E8E2D5] overflow-hidden shrink-0 flex items-center justify-center">
                          {item.primaryImageUrl ? (
                            <img
                              src={item.primaryImageUrl}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Coins className="w-6 h-6 text-[#B8860B]" />
                          )}
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            {renderStatusBadge(isOwnerPaused ? 'paused' : item.status)}
                            <span className="text-xs font-bold text-[#B8860B] al-sagha-num">
                              {formatSaghaKarat(item.karat, isAr)} •{' '}
                              {formatSaghaWeight(item.weightGrams, isAr)}
                            </span>
                          </div>

                          <h3
                            onClick={() => onNavigatePath(`/al-sagha/used-gold/${item.slug}`)}
                            className="text-sm sm:text-base font-extrabold text-[#111827] hover:text-[#1E40AF] cursor-pointer truncate"
                          >
                            {item.title}
                          </h3>

                          <div className="flex flex-wrap items-center gap-4 text-xs text-[#6B7280] al-sagha-num">
                            <span className="font-black text-[#111827]">
                              {formatSaghaPrice(item.askingPriceEgp, isAr)}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              <span>{item.viewsCount}</span>
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>{item.contactClicksCount}</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex flex-wrap items-center gap-2">
                        {item.status === 'changes_requested' ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onNavigatePath(`/al-sagha/edit-listing/${item.slug}`)}
                            className="al-sagha-btn-primary text-xs py-2"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{isAr ? 'تعديل وإعادة إرسال' : 'Edit & Resubmit'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onNavigatePath(`/al-sagha/edit-listing/${item.slug}`)}
                            className="al-sagha-btn-secondary text-xs py-2"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>{t('alsagha.workspace.actionEdit')}</span>
                          </button>
                        )}

                        {item.status === 'draft' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleListingAction(item.id, 'submit_review')}
                            className="al-sagha-btn-primary text-xs py-2"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>{t('alsagha.workspace.actionSubmitReview')}</span>
                          </button>
                        )}

                        {item.status === 'published' && (
                          <>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleListingAction(item.id, 'mark_sold')}
                              className="al-sagha-btn-blue text-xs py-2"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>{t('alsagha.workspace.actionMarkSold')}</span>
                            </button>
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleListingAction(item.id, 'pause')}
                              className="al-sagha-btn-secondary text-xs py-2"
                            >
                              <PauseCircle className="w-3.5 h-3.5" />
                              <span>{t('alsagha.workspace.actionPause')}</span>
                            </button>
                          </>
                        )}

                        {isOwnerPaused && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleListingAction(item.id, 'resume')}
                            className="al-sagha-btn-primary text-xs py-2"
                          >
                            <PlayCircle className="w-3.5 h-3.5" />
                            <span>{t('alsagha.workspace.actionResume')}</span>
                          </button>
                        )}

                        {(item.status === 'published' ||
                          isOwnerPaused ||
                          item.status === 'expired') && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleListingAction(item.id, 'renew')}
                            className={
                              item.status === 'expired'
                                ? 'al-sagha-btn-primary text-xs py-2'
                                : 'al-sagha-btn-secondary text-xs py-2'
                            }
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>{t('alsagha.workspace.actionRenew')}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteListing(item.id)}
                          className="al-sagha-btn-secondary text-xs py-2 text-[#B91C1C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{t('alsagha.workspace.actionDelete')}</span>
                        </button>
                      </div>
                    </div>

                    {item.status === 'changes_requested' && (item.changesRequestedNote || item.rejectionReason) ? (
                      <div className="p-3.5 rounded-xl bg-[#FFFBEB] border-2 border-[#F59E0B] text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-extrabold block mb-0.5">
                            {isAr
                              ? 'ملاحظات الإدارة المطلوبة قبل النشر:'
                              : 'Admin Requested Modifications:'}
                          </span>
                          <span>{item.changesRequestedNote || item.rejectionReason}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigatePath(`/al-sagha/edit-listing/${item.slug}`)}
                          className="al-sagha-btn-primary text-xs py-1.5"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>{isAr ? 'تعديل وإعادة إرسال' : 'Edit & Resubmit'}</span>
                        </button>
                      </div>
                    ) : item.rejectionReason ? (
                      <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                        <span className="font-extrabold">
                          {t('alsagha.workspace.rejectionReason')}:{' '}
                        </span>
                        <span>{item.rejectionReason}</span>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Shop Registration / Editing & Commercial Verification */}
      {activeTab === 'shop' && (
        <div className="space-y-6">
          {loadingShop ? (
            <div className="al-sagha-card h-80 al-sagha-skeleton" />
          ) : (
            <>
              <form onSubmit={handleSaveShop} className="al-sagha-card p-6 sm:p-8 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E2D5] pb-4">
                  <div>
                    <h2 className="text-lg sm:text-xl font-black text-[#111827]">
                      {myShop?.id
                        ? t('alsagha.shop.editShopTitle')
                        : t('alsagha.shop.registerTitle')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#4B5563] mt-0.5">
                      {t('alsagha.shop.registerSubtitle')}
                    </p>
                  </div>

                  {myShop?.slug && (
                    <button
                      type="button"
                      onClick={() => onNavigatePath(`/al-sagha/shops/${myShop.slug}`)}
                      className="al-sagha-btn-secondary text-xs"
                    >
                      <span>{isAr ? 'معاينة صفحة المحل العامة ←' : 'View Public Profile →'}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#111827] mb-1.5">
                      {t('alsagha.shop.commercialNameAr')} *
                    </label>
                    <input
                      type="text"
                      value={shopNameAr}
                      onChange={(e) => setShopNameAr(e.target.value)}
                      className="al-sagha-input"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#111827] mb-1.5">
                      {t('alsagha.shop.commercialNameEn')}
                    </label>
                    <input
                      type="text"
                      value={shopNameEn}
                      onChange={(e) => setShopNameEn(e.target.value)}
                      className="al-sagha-input"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#111827] mb-1.5">
                      {t('alsagha.shop.activityType')}
                    </label>
                    <select
                      value={activityType}
                      onChange={(e) => setActivityType(e.target.value)}
                      className="al-sagha-select"
                    >
                      <option value="jewelry">{t('alsagha.shop.activityJewelry')}</option>
                      <option value="bullion">{t('alsagha.shop.activityBullion')}</option>
                      <option value="both">{t('alsagha.shop.activityBoth')}</option>
                      <option value="workshop">{t('alsagha.shop.activityWorkshop')}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#111827] mb-1.5">
                      {t('alsagha.shop.managerName')}
                    </label>
                    <input
                      type="text"
                      value={managerName}
                      onChange={(e) => setManagerName(e.target.value)}
                      className="al-sagha-input"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#111827] mb-1.5">
                    {t('alsagha.shop.descriptionAr')}
                  </label>
                  <textarea
                    value={shopDescAr}
                    onChange={(e) => setShopDescAr(e.target.value)}
                    className="al-sagha-textarea"
                  />
                </div>

                {/* Logo, Cover & Gallery Uploads */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-[#F2EDE2]">
                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#111827] block">
                      {t('alsagha.shop.uploadLogo')}
                    </span>
                    {logoUrl && (
                      <img
                        src={logoUrl}
                        alt="Logo"
                        className="w-20 h-20 rounded-xl object-cover border border-[#E8E2D5]"
                      />
                    )}
                    <label className="al-sagha-btn-secondary text-xs cursor-pointer w-full">
                      <Upload className="w-4 h-4 text-[#B8860B]" />
                      <span>{uploadingMedia ? t('common.loading') : t('alsagha.shop.uploadLogo')}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleUploadShopAsset(e, 'logo')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#111827] block">
                      {t('alsagha.shop.uploadCover')}
                    </span>
                    {coverUrl && (
                      <img
                        src={coverUrl}
                        alt="Cover"
                        className="w-full h-20 rounded-xl object-cover border border-[#E8E2D5]"
                      />
                    )}
                    <label className="al-sagha-btn-secondary text-xs cursor-pointer w-full">
                      <Upload className="w-4 h-4 text-[#1E40AF]" />
                      <span>
                        {uploadingMedia ? t('common.loading') : t('alsagha.shop.uploadCover')}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={(e) => handleUploadShopAsset(e, 'cover')}
                        className="hidden"
                      />
                    </label>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-[#111827] block">
                      {t('alsagha.shop.uploadGallery')} ({gallery.length}/8)
                    </span>
                    <label className="al-sagha-btn-secondary text-xs cursor-pointer w-full">
                      <Upload className="w-4 h-4 text-[#047857]" />
                      <span>{t('alsagha.shop.uploadGallery')}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        multiple
                        onChange={(e) => handleUploadShopAsset(e, 'gallery')}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {gallery.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {gallery.map((gUrl, idx) => (
                      <div
                        key={idx}
                        className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#E8E2D5]"
                      >
                        <img src={gUrl} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setGallery((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 end-1 w-6 h-6 rounded-full bg-[#FEF2F2] text-[#B91C1C] flex items-center justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Location */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F2EDE2]">
                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.filters.governorate')} *
                    </label>
                    <select
                      value={govId}
                      onChange={(e) => {
                        setGovId(e.target.value);
                        setCityId('');
                        setDistrictId('');
                      }}
                      className="al-sagha-select"
                    >
                      <option value="">{t('alsagha.filters.allGovernorates')}</option>
                      {(bootstrap?.governorates || []).map((g) => (
                        <option key={g.id} value={g.id}>
                          {isAr ? g.nameAr : g.nameEn || g.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.filters.city')} *
                    </label>
                    <select
                      value={cityId}
                      disabled={!selectedGov}
                      onChange={(e) => {
                        setCityId(e.target.value);
                        setDistrictId('');
                      }}
                      className="al-sagha-select disabled:opacity-55"
                    >
                      <option value="">{t('alsagha.filters.allCities')}</option>
                      {(selectedGov?.cities || []).map((c) => (
                        <option key={c.id} value={c.id}>
                          {isAr ? c.nameAr : c.nameEn || c.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.filters.district')} *
                    </label>
                    <select
                      value={districtId}
                      disabled={!selectedCity}
                      onChange={(e) => setDistrictId(e.target.value)}
                      className="al-sagha-select disabled:opacity-55"
                    >
                      <option value="">{t('alsagha.filters.allDistricts')}</option>
                      {(selectedCity?.districts || []).map((d) => (
                        <option key={d.id} value={d.id}>
                          {isAr ? d.nameAr : d.nameEn || d.nameAr}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#4B5563] mb-1">
                    {t('alsagha.shop.address')}
                  </label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="al-sagha-input"
                  />
                </div>

                <SaghaOptionalMapPicker
                  latitude={latitude}
                  longitude={longitude}
                  onChange={(lat, lng) => {
                    setLatitude(lat);
                    setLongitude(lng);
                  }}
                />

                {/* Contact & Working Hours */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#F2EDE2]">
                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.sellForm.phoneLabel')}
                    </label>
                    <input
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="al-sagha-input al-sagha-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.sellForm.whatsappLabel')}
                    </label>
                    <input
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className="al-sagha-input al-sagha-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#4B5563] mb-1">
                      {t('alsagha.shop.workingHours')}
                    </label>
                    <input
                      type="text"
                      value={workingHours}
                      onChange={(e) => setWorkingHours(e.target.value)}
                      placeholder={isAr ? 'يوميًا من 12 ظهرًا إلى 10 مساءً' : '12 PM - 10 PM'}
                      className="al-sagha-input"
                    />
                  </div>
                </div>

                {/* Social Links */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    type="url"
                    value={facebook}
                    onChange={(e) => setFacebook(e.target.value)}
                    placeholder={t('alsagha.shop.socialFacebook')}
                    className="al-sagha-input text-xs"
                  />
                  <input
                    type="url"
                    value={instagram}
                    onChange={(e) => setInstagram(e.target.value)}
                    placeholder={t('alsagha.shop.socialInstagram')}
                    className="al-sagha-input text-xs"
                  />
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder={t('alsagha.shop.socialWebsite')}
                    className="al-sagha-input text-xs"
                  />
                </div>

                {shopMsg && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs sm:text-sm font-bold ${
                      shopMsg.type === 'ok'
                        ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                        : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                    }`}
                  >
                    {shopMsg.text}
                  </div>
                )}

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingShop}
                    className="al-sagha-btn-primary text-sm px-8"
                  >
                    <span>
                      {savingShop ? t('alsagha.sellForm.saving') : t('alsagha.shop.saveShopBtn')}
                    </span>
                  </button>
                </div>
              </form>

              {/* Shop Commercial Verification Submission Panel */}
              {myShop?.id && (
                <div className="al-sagha-card p-6 sm:p-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E2D5] pb-4">
                    <div className="flex items-center gap-2.5">
                      <ShieldCheck className="w-6 h-6 text-[#047857]" />
                      <h3 className="text-base sm:text-lg font-black text-[#111827]">
                        {t('alsagha.workspace.kycTitle')}
                      </h3>
                    </div>

                    {/* Current Verification Status Badge */}
                    {myShop.verification_status === 'verified' ? (
                      <span className="px-3 py-1 rounded-lg bg-[#ECFDF5] border border-[#A7F3D0] text-[#047857] text-xs font-extrabold">
                        {t('alsagha.workspace.kycStatusVerified')}
                      </span>
                    ) : myShop.verification_status === 'pending' ? (
                      <span className="px-3 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#B45309] text-xs font-extrabold">
                        {t('alsagha.workspace.kycStatusPending')}
                      </span>
                    ) : myShop.verification_status === 'rejected' ? (
                      <span className="px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
                        {t('alsagha.workspace.kycStatusRejected')}
                      </span>
                    ) : myShop.verification_status === 'suspended' ? (
                      <span className="px-3 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs font-extrabold">
                        {isAr ? 'التوثيق معلق إداريًا' : 'Verification Suspended'}
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-lg bg-[#FAF8F4] border border-[#E8E2D5] text-[#6B7280] text-xs font-extrabold">
                        {t('alsagha.workspace.kycStatusNone')}
                      </span>
                    )}
                  </div>

                  <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                    {t('alsagha.workspace.kycDesc')}
                  </p>

                  {myShop.verificationRejectionReason && (
                    <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                      <span className="font-extrabold">
                        {t('alsagha.workspace.rejectionReason')}:{' '}
                      </span>
                      <span>{myShop.verificationRejectionReason}</span>
                    </div>
                  )}

                  {myShop.verification_status !== 'verified' && (
                    <form onSubmit={handleSubmitKyc} className="space-y-4 pt-2">
                      <div className="flex flex-col sm:flex-row gap-3">
                        <select
                          value={kycDocType}
                          onChange={(e) => setKycDocType(e.target.value)}
                          className="al-sagha-select sm:w-64"
                        >
                          <option value="commercial_register">
                            {t('alsagha.workspace.kycDocCommercialReg')}
                          </option>
                          <option value="tax_card">{t('alsagha.workspace.kycDocTaxCard')}</option>
                          <option value="trade_license">
                            {t('alsagha.workspace.kycDocLicense')}
                          </option>
                        </select>

                        <label className="al-sagha-btn-secondary text-xs cursor-pointer">
                          <FileText className="w-4 h-4 text-[#1E40AF]" />
                          <span>{t('alsagha.workspace.kycAddDoc')}</span>
                          <input
                            type="file"
                            accept="image/jpeg,image/png,image/webp,application/pdf"
                            onChange={handleAttachKycFile}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {kycDocs.length > 0 && (
                        <div className="space-y-2">
                          {kycDocs.map((doc, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#FAF8F4] border border-[#E8E2D5] text-xs"
                            >
                              <span className="font-bold text-[#111827] truncate">
                                {doc.fileName} ({doc.docType})
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setKycDocs((prev) => prev.filter((_, i) => i !== idx))
                                }
                                className="text-[#B91C1C] p-1 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <textarea
                        value={kycNotes}
                        onChange={(e) => setKycNotes(e.target.value)}
                        placeholder={t('alsagha.workspace.kycNotesPlaceholder')}
                        rows={2}
                        className="al-sagha-textarea"
                      />

                      {kycMsg && (
                        <div
                          className={`p-3 rounded-xl border text-xs font-bold ${
                            kycMsg.type === 'ok'
                              ? 'bg-[#ECFDF5] border-[#A7F3D0] text-[#047857]'
                              : 'bg-[#FEF2F2] border-[#FECACA] text-[#B91C1C]'
                          }`}
                        >
                          {kycMsg.text}
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={submittingKyc}
                        className="al-sagha-btn-blue text-xs sm:text-sm"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>
                          {submittingKyc
                            ? t('common.loading')
                            : t('alsagha.workspace.kycSubmitBtn')}
                        </span>
                      </button>
                    </form>
                  )}

                  <div className="p-3 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-2 text-xs text-[#4B5563]">
                    <AlertCircle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                    <span>{t('alsagha.legal.shopVerificationDisclaimer')}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 3: Merchant Store & Subscription Lifecycle */}
      {activeTab === 'store' && (
        <SaghaMerchantStoreSubscriptionPanel
          myShop={myShop}
          subscriptions={subscriptions}
          bootstrap={bootstrap}
          onSwitchToShopSetup={() => handleSelectTab('shop')}
          onRefreshWorkspace={async () => {
            await loadMyShop();
          }}
          onOpenCheckout={onOpenCheckout}
          onNavigatePath={onNavigatePath}
        />
      )}

      {/* TAB 4: Store Products & Inventory + Live Pricing Calculator */}
      {activeTab === 'products' && (
        <SaghaMerchantProductsPanel
          myShop={myShop}
          bootstrap={bootstrap}
          onSwitchToStoreTab={() => handleSelectTab('store')}
          onNavigatePath={onNavigatePath}
        />
      )}

      {/* TAB 5: Merchant Analytics */}
      {activeTab === 'analytics' && (
        <SaghaMerchantAnalyticsPanel
          shopId={myShop?.id}
          onNavigatePath={onNavigatePath}
        />
      )}

      {/* TAB 6: Saved Favorites */}
      {activeTab === 'favorites' && (
        <div className="space-y-6">
          {loadingFavs ? (
            <div className="al-sagha-card h-56 al-sagha-skeleton" />
          ) : favItems.listings.length === 0 &&
            favItems.shops.length === 0 &&
            favItems.stores.length === 0 &&
            favItems.products.length === 0 ? (
            <div className="al-sagha-card p-10 text-center space-y-2">
              <Heart className="w-10 h-10 text-[#6B7280] mx-auto" />
              <p className="text-base font-extrabold text-[#111827]">
                {isAr ? 'قائمة المفضلة فارغة حاليًا' : 'No saved favorites yet'}
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {favItems.listings.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#111827]">
                    {t('alsagha.nav.usedGold')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {favItems.listings.map((l) => (
                      <SaghaListingCard
                        key={l.id}
                        listing={l}
                        bootstrap={bootstrap}
                        isFavorited={true}
                        onToggleFavorite={async (id) => {
                          await onToggleFavorite('listing', id);
                          onRefreshFavorites();
                          void loadMyFavorites();
                        }}
                        onOpen={(s) => onNavigatePath(`/al-sagha/used-gold/${s}`)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {favItems.shops.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#111827]">{t('alsagha.nav.shops')}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {favItems.shops.map((s) => (
                      <SaghaShopCard
                        key={`shop-${s.id}`}
                        shop={s}
                        bootstrap={bootstrap}
                        onOpen={(sl) => onNavigatePath(`/al-sagha/shops/${sl}`)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {favItems.stores.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#111827]">{t('alsagha.nav.stores')}</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {favItems.stores.map((s) => (
                      <SaghaShopCard
                        key={`store-${s.id}`}
                        shop={s}
                        bootstrap={bootstrap}
                        onOpen={(sl) => onNavigatePath(`/al-sagha/stores/${s.storeSlug || sl}`)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {favItems.products.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-base font-black text-[#111827]">
                    {t('alsagha.nav.products')}
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {favItems.products.map((p) => (
                      <SaghaProductCard
                        key={p.id}
                        product={p}
                        onOpen={(sl) => onNavigatePath(`/al-sagha/products/${sl}`)}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <SaghaLegalBanner />
    </div>
  );
};
