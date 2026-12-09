import React, { useState, useEffect, useMemo } from 'react';
import {
  Upload,
  Star,
  Trash2,
  ArrowLeft,
  ArrowRight,
  LogIn,
  AlertCircle,
  CheckCircle2,
  Coins,
  Send,
  Save,
} from 'lucide-react';
import { useAppConfig } from '../../../providers/AppConfigProvider';
import { authService } from '../../../services/authService';
import {
  SaghaBootstrapData,
  SaghaListingImage,
  saghaService,
  compressImageFileToDataUrl,
} from '../../../services/saghaService';
import {
  SaghaOptionalMapPicker,
  SaghaLegalBanner,
  useSaghaLiveGold,
  formatSaghaPrice,
  formatSaghaKarat,
} from '../SaghaSharedComponents';
import { updateHeadMetaData } from '../../../utils/seo';

interface SaghaListingEditorViewProps {
  mode: 'create' | 'edit';
  editSlug?: string;
  bootstrap: SaghaBootstrapData | null;
  isLoggedIn: boolean;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigatePath: (path: string) => void;
}

export const SaghaListingEditorView: React.FC<SaghaListingEditorViewProps> = ({
  mode,
  editSlug,
  bootstrap,
  isLoggedIn,
  onOpenAuth,
  onNavigatePath,
}) => {
  const { language, t } = useAppConfig();
  const isAr = language === 'ar';
  const liveGold = useSaghaLiveGold();
  const currentUser = authService.getCurrentUser();

  const [editingId, setEditingId] = useState<string>('');
  const [loadingExisting, setLoadingExisting] = useState<boolean>(mode === 'edit');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('rings');
  const [pieceType, setPieceType] = useState('');
  const [karat, setKarat] = useState<number>(21);
  const [weightGrams, setWeightGrams] = useState<string>('');
  const [askingPriceEgp, setAskingPriceEgp] = useState<string>('');
  const [makingFeeEgp, setMakingFeeEgp] = useState<string>('');
  const [condition, setCondition] = useState<string>('excellent');
  const [images, setImages] = useState<SaghaListingImage[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  const [governorateId, setGovernorateId] = useState('');
  const [cityId, setCityId] = useState('');
  const [districtId, setDistrictId] = useState('');
  const [detailedAddress, setDetailedAddress] = useState('');
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);

  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [whatsapp, setWhatsapp] = useState(currentUser?.phone || '');
  const [showPhone, setShowPhone] = useState(true);
  const [showWhatsapp, setShowWhatsapp] = useState(true);

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    updateHeadMetaData({
      title:
        mode === 'edit'
          ? t('alsagha.sellForm.editTitle')
          : t('alsagha.sellForm.createTitle'),
      description: t('alsagha.sellForm.subtitle'),
      noIndex: true,
      lang: language,
    });
  }, [mode, language, t]);

  useEffect(() => {
    if (mode !== 'edit' || !editSlug || !isLoggedIn) {
      setLoadingExisting(false);
      return;
    }
    let mounted = true;
    setLoadingExisting(true);
    saghaService
      .getListingBySlugOrId(editSlug)
      .then(({ listing }) => {
        if (!mounted || !listing) return;
        setEditingId(listing.id);
        setTitle(listing.title);
        setDescription(listing.description);
        setCategoryId(listing.categoryId || 'rings');
        setPieceType(listing.pieceType || '');
        setKarat(listing.karat || 21);
        setWeightGrams(listing.weightGrams ? String(listing.weightGrams) : '');
        setAskingPriceEgp(listing.askingPriceEgp ? String(listing.askingPriceEgp) : '');
        setMakingFeeEgp(listing.makingFeeEgp ? String(listing.makingFeeEgp) : '');
        setCondition(listing.condition || 'excellent');
        setImages(listing.images || []);
        setGovernorateId(listing.governorateId || '');
        setCityId(listing.cityId || '');
        setDistrictId(listing.districtId || '');
        setDetailedAddress(listing.detailedAddress || '');
        setLatitude(listing.latitude ?? null);
        setLongitude(listing.longitude ?? null);
        setPhone(listing.phone || '');
        setWhatsapp(listing.whatsapp || '');
        setShowPhone(listing.showPhone);
        setShowWhatsapp(listing.showWhatsapp);
      })
      .catch((err: any) => {
        if (mounted) setErrorMsg(err?.message || 'تعذر تحميل بيانات الإعلان');
      })
      .finally(() => {
        if (mounted) setLoadingExisting(false);
      });

    return () => {
      mounted = false;
    };
  }, [mode, editSlug, isLoggedIn]);

  const selectedGov = useMemo(
    () =>
      bootstrap?.governorates.find((g) => g.id === governorateId || g.slug === governorateId) ||
      null,
    [bootstrap, governorateId]
  );

  const selectedCity = useMemo(
    () => selectedGov?.cities.find((c) => c.id === cityId || c.slug === cityId) || null,
    [selectedGov, cityId]
  );

  const numericWeight = Number(weightGrams || 0);
  const karatBuyRate = liveGold.getBuyRateForKarat(karat);
  const computedMeltEgp =
    numericWeight > 0 && karatBuyRate > 0 ? Math.round(numericWeight * karatBuyRate) : 0;

  if (!isLoggedIn) {
    return (
      <div className="al-sagha-card p-8 sm:p-12 max-w-xl mx-auto text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-[#FDF8EC] border border-[#E6D3A3] flex items-center justify-center text-[#B8860B] mx-auto">
          <LogIn className="w-7 h-7" />
        </div>
        <h1 className="text-xl font-black text-[#111827]">
          {t('alsagha.sellForm.loginRequiredTitle')}
        </h1>
        <p className="text-sm text-[#4B5563] leading-relaxed">
          {t('alsagha.sellForm.loginRequiredDesc')}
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

  if (loadingExisting) {
    return <div className="al-sagha-card h-96 al-sagha-skeleton" />;
  }

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setErrorMsg(null);
    setUploadingImages(true);

    try {
      const files = Array.from(fileList).slice(0, Math.max(0, 8 - images.length));
      const uploaded: SaghaListingImage[] = [];
      for (const f of files) {
        const dataUrl = await compressImageFileToDataUrl(f);
        const res = await saghaService.uploadImage(dataUrl, 'listings');
        if (res?.url) {
          uploaded.push({
            url: res.url,
            isPrimary: images.length === 0 && uploaded.length === 0,
            width: res.width,
            height: res.height,
          });
        }
      }
      setImages((prev) => {
        const next = [...prev, ...uploaded];
        if (next.length > 0 && !next.some((img) => img.isPrimary)) {
          next[0].isPrimary = true;
        }
        return next;
      });
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر رفع الصور المختارة.' : 'Image upload failed.'));
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const setPrimaryImg = (idx: number) => {
    setImages((prev) => prev.map((img, i) => ({ ...img, isPrimary: i === idx })));
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(idx, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const removeImage = (idx: number) => {
    setImages((prev) => {
      const copy = prev.filter((_, i) => i !== idx);
      if (copy.length > 0 && !copy.some((i) => i.isPrimary)) {
        copy[0].isPrimary = true;
      }
      return copy;
    });
  };

  const handleSave = async (submitForReview: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim() || title.trim().length < 5) {
      setErrorMsg(
        isAr
          ? 'يرجى كتابة عنوان واضح للإعلان (5 أحرف على الأقل).'
          : 'Please enter a descriptive title (at least 5 characters).'
      );
      return;
    }
    if (!description.trim() || description.trim().length < 10) {
      setErrorMsg(
        isAr
          ? 'يرجى كتابة وصف تفصيلي واضح للقطعة (10 أحرف على الأقل).'
          : 'Please enter a detailed description (at least 10 characters).'
      );
      return;
    }
    if (!(numericWeight > 0)) {
      setErrorMsg(isAr ? 'يرجى إدخال الوزن بالجرام بشكل صحيح.' : 'Please enter a valid weight.');
      return;
    }
    if (!(Number(askingPriceEgp) > 0)) {
      setErrorMsg(isAr ? 'يرجى إدخال السعر المطلوب بالجنيه المصري.' : 'Please enter asking price.');
      return;
    }
    if (!governorateId || !cityId || !districtId) {
      setErrorMsg(
        isAr
          ? 'يرجى اختيار المحافظة والمدينة والحي / المنطقة.'
          : 'Governorate, city, and district are mandatory.'
      );
      return;
    }
    if (submitForReview && images.length === 0) {
      setErrorMsg(
        isAr
          ? 'يرجى رفع صورة واحدة واضحة على الأقل للقطعة قبل الإرسال للمراجعة.'
          : 'Please upload at least one clear photo before submitting for review.'
      );
      return;
    }
    if ((showPhone && !phone.trim()) || (showWhatsapp && !whatsapp.trim())) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال رقم التواصل المفعل (الهاتف أو واتساب).'
          : 'Please provide the enabled contact phone or WhatsApp number.'
      );
      return;
    }

    const primaryUrl = images.find((i) => i.isPrimary)?.url || images[0]?.url || '';
    const payload = {
      title: title.trim(),
      description: description.trim(),
      categoryId,
      category_id: categoryId,
      pieceType: pieceType.trim(),
      piece_type: pieceType.trim(),
      karat: Number(karat),
      weightGrams: Number(weightGrams),
      weight_grams: Number(weightGrams),
      askingPriceEgp: Number(askingPriceEgp),
      asking_price_egp: Number(askingPriceEgp),
      makingFeeEgp: makingFeeEgp ? Number(makingFeeEgp) : 0,
      making_fee_egp: makingFeeEgp ? Number(makingFeeEgp) : 0,
      condition,
      itemCondition: condition,
      item_condition: condition,
      images: images.map((im) => ({
        url: im.url,
        imageUrl: im.url,
        isPrimary: im.isPrimary,
        width: im.width,
        height: im.height,
      })),
      primaryImageUrl: primaryUrl,
      primary_image_url: primaryUrl,
      governorateId,
      governorate_id: governorateId,
      cityId,
      city_id: cityId,
      districtId,
      district_id: districtId,
      detailedAddress: detailedAddress.trim(),
      addressDetail: detailedAddress.trim(),
      detailed_address: detailedAddress.trim(),
      latitude,
      longitude,
      phone: phone.trim(),
      contactPhone: phone.trim(),
      whatsapp: whatsapp.trim(),
      contactWhatsapp: whatsapp.trim(),
      showPhone,
      show_phone: showPhone,
      showWhatsapp,
      show_whatsapp: showWhatsapp,
      status: submitForReview ? 'pending_review' : 'draft',
      saveAsDraft: !submitForReview,
      submitForReview,
    };

    setSaving(true);
    try {
      if (mode === 'edit' && editingId) {
        await saghaService.updateListing(editingId, payload);
      } else {
        await saghaService.createListing(payload);
      }
      setSuccessMsg(
        submitForReview
          ? t('alsagha.sellForm.submittedSuccess')
          : t('alsagha.sellForm.savedDraftSuccess')
      );
      setTimeout(() => {
        onNavigatePath('/al-sagha/my-account');
      }, 1400);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر حفظ الإعلان.' : 'Failed to save listing.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="al-sagha-card p-6 sm:p-8 space-y-6">
        <div className="border-b border-[#E8E2D5] pb-4 space-y-1.5">
          <h1 className="text-xl sm:text-2xl font-black text-[#111827]">
            {mode === 'edit' ? t('alsagha.sellForm.editTitle') : t('alsagha.sellForm.createTitle')}
          </h1>
          <p className="text-xs sm:text-sm text-[#4B5563]">{t('alsagha.sellForm.subtitle')}</p>
        </div>

        {/* Review Governance Notice */}
        <div className="rounded-xl bg-[#FFFBEB] border border-[#FDE68A] p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#B45309] shrink-0 mt-0.5" />
          <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
            {t('alsagha.sellForm.reviewNotice')}
          </p>
        </div>

        {/* Basic Item Details */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs sm:text-sm font-bold text-[#111827] mb-1.5">
              {t('alsagha.sellForm.fieldTitle')} *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t('alsagha.sellForm.fieldTitlePlaceholder')}
              className="al-sagha-input"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldCategory')} *
              </label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="al-sagha-select"
              >
                {(bootstrap?.categories || []).map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {isAr ? cat.nameAr : cat.nameEn || cat.nameAr}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldPieceType')}
              </label>
              <input
                type="text"
                value={pieceType}
                onChange={(e) => setPieceType(e.target.value)}
                placeholder={t('alsagha.sellForm.fieldPieceTypePlaceholder')}
                className="al-sagha-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldCondition')} *
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value)}
                className="al-sagha-select"
              >
                {(['new', 'like_new', 'excellent', 'very_good', 'good'] as const).map((cond) => (
                  <option key={cond} value={cond}>
                    {t(`alsagha.conditions.${cond}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Karat, Weight, Asking Price & Making Fee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldKarat')} *
              </label>
              <select
                value={karat}
                onChange={(e) => setKarat(Number(e.target.value))}
                className="al-sagha-select al-sagha-num"
              >
                {[24, 22, 21, 18, 14].map((k) => (
                  <option key={k} value={k}>
                    {formatSaghaKarat(k, isAr)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldWeight')} *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.1"
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                placeholder="10.50"
                className="al-sagha-input al-sagha-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldAskingPrice')} *
              </label>
              <input
                type="number"
                step="50"
                min="100"
                value={askingPriceEgp}
                onChange={(e) => setAskingPriceEgp(e.target.value)}
                placeholder="42000"
                className="al-sagha-input al-sagha-num"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#111827] mb-1.5">
                {t('alsagha.sellForm.fieldMakingFee')}
              </label>
              <input
                type="number"
                step="5"
                min="0"
                value={makingFeeEgp}
                onChange={(e) => setMakingFeeEgp(e.target.value)}
                placeholder="0"
                className="al-sagha-input al-sagha-num"
              />
            </div>
          </div>

          {/* Live Melt-Value Helper Box */}
          {computedMeltEgp > 0 && (
            <div className="p-4 rounded-xl bg-[#FDF8EC] border border-[#E6D3A3] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Coins className="w-5 h-5 text-[#B8860B] shrink-0" />
                <div className="text-xs sm:text-sm text-[#111827]">
                  <span className="font-extrabold">{t('alsagha.sellForm.liveHelperTitle')}: </span>
                  <span className="al-sagha-num">
                    {t('alsagha.sellForm.liveHelperText', {
                      weight: numericWeight,
                      karat,
                      meltValue: formatSaghaPrice(computedMeltEgp, isAr),
                    })}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAskingPriceEgp(String(computedMeltEgp))}
                className="al-sagha-btn-secondary text-xs"
              >
                {t('alsagha.sellForm.useMeltPriceBtn')}
              </button>
            </div>
          )}

          <div>
            <label className="block text-xs sm:text-sm font-bold text-[#111827] mb-1.5">
              {t('alsagha.sellForm.fieldDescription')}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('alsagha.sellForm.fieldDescriptionPlaceholder')}
              className="al-sagha-textarea"
            />
          </div>
        </div>

        {/* Multi-Image Upload & Ordering */}
        <div className="pt-4 border-t border-[#E8E2D5] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#111827]">
                {t('alsagha.sellForm.imagesTitle')} *
              </h2>
              <p className="text-xs text-[#6B7280]">{t('alsagha.sellForm.imagesDesc')}</p>
            </div>

            {images.length < 8 && (
              <label className="al-sagha-btn-secondary text-xs cursor-pointer">
                <Upload className="w-4 h-4 text-[#B8860B]" />
                <span>
                  {uploadingImages
                    ? t('alsagha.sellForm.uploading')
                    : t('alsagha.sellForm.uploadImageBtn')}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  disabled={uploadingImages}
                  onChange={handleFilesSelected}
                  className="hidden"
                />
              </label>
            )}
          </div>

          {images.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {images.map((img, idx) => (
                <div
                  key={`${img.url}-${idx}`}
                  className={`rounded-xl overflow-hidden border bg-[#FAF8F4] flex flex-col ${
                    img.isPrimary ? 'border-[#B8860B] ring-2 ring-[#B8860B]/20' : 'border-[#E8E2D5]'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#FFFFFF]">
                    <img src={img.url} alt="" className="w-full h-full object-cover" />
                    {img.isPrimary && (
                      <span className="absolute top-2 start-2 px-2 py-0.5 rounded bg-[#B8860B] text-[#FFFFFF] text-[10px] font-extrabold">
                        {t('alsagha.sellForm.primaryImage')}
                      </span>
                    )}
                  </div>
                  <div className="p-2 flex items-center justify-between gap-1 bg-[#FFFFFF] border-t border-[#E8E2D5]">
                    {!img.isPrimary ? (
                      <button
                        type="button"
                        onClick={() => setPrimaryImg(idx)}
                        className="text-[11px] font-bold text-[#1E40AF] hover:underline inline-flex items-center gap-1 cursor-pointer min-h-[32px]"
                      >
                        <Star className="w-3 h-3" />
                        <span>{t('alsagha.sellForm.makePrimary')}</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-bold text-[#047857]">✓</span>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveImage(idx, -1)}
                        className="p-1.5 rounded bg-[#FAF8F4] border border-[#E8E2D5] disabled:opacity-40 cursor-pointer"
                      >
                        {isAr ? <ArrowRight className="w-3 h-3" /> : <ArrowLeft className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        disabled={idx === images.length - 1}
                        onClick={() => moveImage(idx, 1)}
                        className="p-1.5 rounded bg-[#FAF8F4] border border-[#E8E2D5] disabled:opacity-40 cursor-pointer"
                      >
                        {isAr ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeImage(idx)}
                        className="p-1.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Mandatory Location + Optional Map Picker */}
        <div className="pt-4 border-t border-[#E8E2D5] space-y-4">
          <h2 className="text-sm sm:text-base font-extrabold text-[#111827]">
            {t('alsagha.sellForm.locationSection')} *
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#4B5563] mb-1">
                {t('alsagha.filters.governorate')} *
              </label>
              <select
                value={governorateId}
                onChange={(e) => {
                  setGovernorateId(e.target.value);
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
              {t('alsagha.sellForm.detailedAddress')}
            </label>
            <input
              type="text"
              value={detailedAddress}
              onChange={(e) => setDetailedAddress(e.target.value)}
              placeholder={t('alsagha.sellForm.detailedAddressPlaceholder')}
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
        </div>

        {/* Contact Details & Visibility Toggles */}
        <div className="pt-4 border-t border-[#E8E2D5] space-y-4">
          <h2 className="text-sm sm:text-base font-extrabold text-[#111827]">
            {t('alsagha.sellForm.contactSection')}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#4B5563]">
                {t('alsagha.sellForm.phoneLabel')}
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="010XXXXXXXX"
                className="al-sagha-input al-sagha-num"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={showPhone}
                  onChange={(e) => setShowPhone(e.target.checked)}
                  className="w-4 h-4 accent-[#B8860B]"
                />
                <span>{t('alsagha.sellForm.showPhoneToggle')}</span>
              </label>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#4B5563]">
                {t('alsagha.sellForm.whatsappLabel')}
              </label>
              <input
                type="tel"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="010XXXXXXXX"
                className="al-sagha-input al-sagha-num"
              />
              <label className="flex items-center gap-2 text-xs font-semibold text-[#111827] cursor-pointer min-h-[36px]">
                <input
                  type="checkbox"
                  checked={showWhatsapp}
                  onChange={(e) => setShowWhatsapp(e.target.checked)}
                  className="w-4 h-4 accent-[#15803D]"
                />
                <span>{t('alsagha.sellForm.showWhatsappToggle')}</span>
              </label>
            </div>
          </div>
        </div>

        {/* Alerts */}
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm font-bold text-[#B91C1C]">
            {errorMsg}
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm font-bold text-[#047857] flex items-center gap-2">
            <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Submit Actions */}
        <div className="pt-4 border-t border-[#E8E2D5] flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="al-sagha-btn-secondary text-xs sm:text-sm"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? t('alsagha.sellForm.saving') : t('alsagha.sellForm.saveDraftBtn')}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="al-sagha-btn-primary text-xs sm:text-sm px-6"
          >
            <Send className="w-4 h-4" />
            <span>
              {saving ? t('alsagha.sellForm.saving') : t('alsagha.sellForm.submitReviewBtn')}
            </span>
          </button>
        </div>
      </div>

      <SaghaLegalBanner />
    </div>
  );
};
