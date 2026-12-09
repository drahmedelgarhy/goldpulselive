import { authService } from './authService';
import { adminService } from './adminService';

export type SaghaEntityType = 'listing' | 'shop' | 'store' | 'product';
export type SaghaTrackEventType = 'view' | 'phone_click' | 'whatsapp_click' | 'share_click';
export type SaghaListingAction = 'mark_sold' | 'pause' | 'resume' | 'renew' | 'submit_review';
export type SaghaProductAction =
  | 'mark_sold'
  | 'mark_in_stock'
  | 'mark_out_of_stock'
  | 'hide'
  | 'toggle_featured'
  | string;
export type SaghaUploadFolder = 'listings' | 'shops' | 'products';

export interface SaghaDistrict {
  id: string;
  slug?: string;
  nameAr: string;
  nameEn: string;
}

export interface SaghaCity {
  id: string;
  slug?: string;
  nameAr: string;
  nameEn: string;
  districts: SaghaDistrict[];
}

export interface SaghaGovernorate {
  id: string;
  slug?: string;
  nameAr: string;
  nameEn: string;
  cities: SaghaCity[];
}

export interface SaghaCategory {
  id: string;
  slug: string;
  scope?: string;
  icon?: string;
  nameAr: string;
  nameEn: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface SaghaStorePlan {
  id: string;
  code?: string;
  nameAr: string;
  nameEn: string;
  monthly_price_egp: number;
  annual_price_egp: number;
  monthlyPriceEgp?: number;
  annualPriceEgp?: number;
  effectiveMonthlyPriceEgp?: number;
  effectiveAnnualPriceEgp?: number;
  launch_discount_pct?: number;
  launchDiscountPct?: number;
  trial_days?: number;
  trialDays?: number;
  max_products?: number;
  maxProducts?: number;
  max_images_per_product?: number;
  maxImagesPerProduct?: number;
  isActive?: boolean;
  is_active?: boolean;
  features?: string[];
  featuresAr?: string[];
  featuresEn?: string[];
}

export interface SaghaSubscription {
  id: string;
  shopId: string;
  shopNameAr?: string;
  shopSlug?: string;
  ownerUserId?: string;
  planId: string;
  planNameAr?: string;
  planNameEn?: string;
  billingPeriod: 'monthly' | 'annual' | 'trial' | string;
  amountEgp: number;
  currency: string;
  status: 'active' | 'trial' | 'pending_payment' | 'expired' | 'suspended' | 'cancelled' | string;
  startsAt: string | null;
  expiresAt: string | null;
  daysRemaining: number | null;
  maxProducts?: number;
  maxImagesPerProduct?: number;
  paymentReference?: string | null;
  gateway?: string | null;
  activatedBy?: string | null;
  adminReason?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaghaPriceBreakdown {
  karat: number;
  weightGrams: number;
  referenceGramPriceEgp: number | null;
  pureGoldValueEgp: number | null;
  makingFeeTotalEgp: number;
  additionalFeesEgp: number;
  merchantFinalPriceEgp: number;
  referenceUpdatedAt: string | null;
  nonBindingNoticeAr?: string;
  nonBindingNoticeEn?: string;
}

export interface SaghaListingImage {
  url: string;
  isPrimary?: boolean;
  width?: number;
  height?: number;
}

export interface SaghaListing {
  id: string;
  slug: string;
  userId?: string;
  sellerName?: string;
  title: string;
  description: string;
  categoryId: string;
  categorySlug?: string;
  categoryNameAr?: string;
  categoryNameEn?: string;
  pieceType?: string;
  karat: number;
  weightGrams: number;
  askingPriceEgp: number;
  makingFeeEgp?: number | null;
  condition: string;
  images: SaghaListingImage[];
  primaryImageUrl?: string;
  governorateId: string;
  governorateSlug?: string;
  governorateNameAr?: string;
  governorateNameEn?: string;
  cityId: string;
  citySlug?: string;
  cityNameAr?: string;
  cityNameEn?: string;
  districtId: string;
  districtSlug?: string;
  districtNameAr?: string;
  districtNameEn?: string;
  detailedAddress?: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string;
  whatsapp?: string;
  showPhone: boolean;
  showWhatsapp: boolean;
  status:
    | 'draft'
    | 'pending_review'
    | 'published'
    | 'rejected'
    | 'changes_requested'
    | 'expired'
    | 'sold'
    | 'paused'
    | 'suspended'
    | string;
  moderationStatus?: string;
  rejectionReason?: string;
  changesRequestedNote?: string;
  viewsCount: number;
  contactClicksCount: number;
  phoneClicksCount?: number;
  whatsappClicksCount?: number;
  referenceGoldBreakdown?: SaghaPriceBreakdown;
  publishedAt?: string;
  expiresAt?: string | null;
  daysUntilExpiry?: number | null;
  renewalCount?: number;
  createdAt: string;
  updatedAt?: string;
  isFavorited?: boolean;
}

export interface SaghaShop {
  id: string;
  slug: string;
  ownerUserId?: string;
  nameAr: string;
  nameEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  activityType?: string;
  managerName?: string;
  logoUrl?: string;
  coverUrl?: string;
  gallery: string[];
  governorateId: string;
  governorateSlug?: string;
  governorateNameAr?: string;
  governorateNameEn?: string;
  cityId: string;
  citySlug?: string;
  cityNameAr?: string;
  cityNameEn?: string;
  districtId: string;
  districtSlug?: string;
  districtNameAr?: string;
  districtNameEn?: string;
  address?: string;
  latitude?: number | null;
  longitude?: number | null;
  phone?: string;
  whatsapp?: string;
  workingHours?: string;
  socialLinks?: {
    facebook?: string;
    instagram?: string;
    website?: string;
  };
  verification_status: 'none' | 'not_submitted' | 'pending' | 'verified' | 'rejected' | 'suspended' | string;
  verificationRejectionReason?: string;
  latestVerification?: any;
  status: string;
  isFeatured?: boolean;
  hasActiveStore?: boolean;
  storeSlug?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeDescriptionAr?: string;
  storeDescriptionEn?: string;
  storeBannerUrl?: string;
  storeAnnouncement?: string;
  storeStatus?: string;
  storeSubscription?: SaghaSubscription | any;
  latestSubscription?: SaghaSubscription | any;
  activeProductsCount?: number;
  storeViewsCount?: number;
  viewsCount?: number;
  contactClicksCount?: number;
  products?: SaghaProduct[];
  createdAt?: string;
}

export interface SaghaProductImageItem {
  id?: string;
  url: string;
  isPrimary?: boolean;
  sortOrder?: number;
}

export interface SaghaProduct {
  id: string;
  slug: string;
  shopId: string;
  shopSlug?: string;
  storeSlug?: string;
  shopNameAr?: string;
  shopNameEn?: string;
  shopLogoUrl?: string;
  shopVerified?: boolean;
  nameAr: string;
  nameEn?: string;
  titleAr: string;
  titleEn?: string;
  descriptionAr?: string;
  descriptionEn?: string;
  categoryId?: string;
  categorySlug?: string;
  categoryNameAr?: string;
  categoryNameEn?: string;
  pieceType?: string;
  goldType?: string;
  productType: 'jewelry' | 'bullion' | 'coin' | string;
  brand?: string;
  brandOrMint?: string;
  karat: number;
  weightGrams: number;
  pricingMode?: 'merchant_fixed' | 'live_reference_assisted' | 'fixed' | 'live_linked' | string;
  referenceGoldPriceEgp?: number | null;
  makingFeeEgp?: number;
  additionalFeesEgp?: number;
  finalPriceEgp: number;
  storedFinalPriceEgp?: number;
  priceEgp: number;
  makingFeePerGramEgp?: number | null;
  cashbackPerGramEgp?: number | null;
  priceBreakdown?: SaghaPriceBreakdown;
  stockStatus: 'in_stock' | 'out_of_stock' | 'made_to_order' | 'sold' | 'hidden' | string;
  inStock: boolean;
  isFeatured?: boolean;
  sortOrder?: number;
  images: string[];
  imageItems?: SaghaProductImageItem[];
  primaryImageUrl?: string;
  status: string;
  moderationStatus?: string;
  rejectionReason?: string;
  governorateNameAr?: string;
  governorateNameEn?: string;
  cityNameAr?: string;
  cityNameEn?: string;
  districtNameAr?: string;
  phone?: string;
  whatsapp?: string;
  viewsCount?: number;
  phoneClicksCount?: number;
  whatsappClicksCount?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface SaghaBootstrapData {
  categories: SaghaCategory[];
  governorates: SaghaGovernorate[];
  locations?: any;
  storePlans: SaghaStorePlan[];
  settings: Record<string, any>;
  liveGold?: any;
}

export interface SaghaHomePayload {
  liveGold?: any;
  latestListings: SaghaListing[];
  featuredShops: SaghaShop[];
  verifiedShops: SaghaShop[];
  latestShops: SaghaShop[];
  activeStores: SaghaShop[];
  latestProducts: SaghaProduct[];
  bullionProducts: SaghaProduct[];
  stats?: Record<string, number>;
}

export const FALLBACK_SAGHA_CATEGORIES: SaghaCategory[] = [
  { id: 'rings', slug: 'rings', nameAr: 'خواتم ودبل', nameEn: 'Rings & Bands' },
  { id: 'bracelets', slug: 'bracelets', nameAr: 'أساور وغوايش', nameEn: 'Bracelets & Bangles' },
  { id: 'necklaces', slug: 'necklaces', nameAr: 'سلاسل وقلادات', nameEn: 'Chains & Necklaces' },
  { id: 'earrings', slug: 'earrings', nameAr: 'حلقان وأقراط', nameEn: 'Earrings' },
  { id: 'sets', slug: 'sets', nameAr: 'أطقم وشبكة كاملة', nameEn: 'Full Bridal Sets' },
  { id: 'anklets', slug: 'anklets', nameAr: 'خلاخيل وتعاليق', nameEn: 'Anklets & Pendants' },
  { id: 'bars', slug: 'bars', nameAr: 'سبائك ذهبية', nameEn: 'Gold Bars' },
  { id: 'coins', slug: 'coins', nameAr: 'جنيهات ومسكوكات ذهبية', nameEn: 'Gold Pounds & Coins' },
  { id: 'kids', slug: 'kids', nameAr: 'مشغولات أطفال', nameEn: 'Kids Jewelry' },
  { id: 'other', slug: 'other', nameAr: 'مشغولات ذهبية أخرى', nameEn: 'Other Gold Items' },
];

export const FALLBACK_SAGHA_GOVERNORATES: SaghaGovernorate[] = [
  {
    id: 'cairo',
    slug: 'cairo',
    nameAr: 'القاهرة',
    nameEn: 'Cairo',
    cities: [
      {
        id: 'cairo-center',
        nameAr: 'وسط البلد والجمالية',
        nameEn: 'Downtown & El-Gamaleya',
        districts: [
          { id: 'sagha-hussein', nameAr: 'الصاغة والحسين', nameEn: 'Al-Sagha & El-Hussein' },
          { id: 'downtown', nameAr: 'وسط البلد', nameEn: 'Downtown' },
          { id: 'abdeen', nameAr: 'عابدين', nameEn: 'Abdeen' },
        ],
      },
      {
        id: 'east-cairo',
        nameAr: 'شرق القاهرة',
        nameEn: 'East Cairo',
        districts: [
          { id: 'nasr-city', nameAr: 'مدينة نصر', nameEn: 'Nasr City' },
          { id: 'heliopolis', nameAr: 'مصر الجديدة', nameEn: 'Heliopolis' },
          { id: 'new-cairo', nameAr: 'التجمع الخامس والقاهرة الجديدة', nameEn: 'New Cairo' },
        ],
      },
      {
        id: 'south-north-cairo',
        nameAr: 'المعادي وشبرا',
        nameEn: 'Maadi & Shubra',
        districts: [
          { id: 'maadi', nameAr: 'المعادي', nameEn: 'Maadi' },
          { id: 'shubra', nameAr: 'شبرا', nameEn: 'Shubra' },
          { id: 'helwan', nameAr: 'حلوان', nameEn: 'Helwan' },
        ],
      },
    ],
  },
  {
    id: 'giza',
    slug: 'giza',
    nameAr: 'الجيزة',
    nameEn: 'Giza',
    cities: [
      {
        id: 'giza-city',
        nameAr: 'مدينة الجيزة',
        nameEn: 'Giza City',
        districts: [
          { id: 'dokki', nameAr: 'الدقي', nameEn: 'Dokki' },
          { id: 'mohandessin', nameAr: 'المهندسين', nameEn: 'Mohandessin' },
          { id: 'haram', nameAr: 'الهرم وفيصل', nameEn: 'Haram & Faisal' },
        ],
      },
      {
        id: 'october-zayed',
        nameAr: '6 أكتوبر والشيخ زايد',
        nameEn: '6th of October & Zayed',
        districts: [
          { id: 'october', nameAr: 'مدينة 6 أكتوبر', nameEn: '6th of October' },
          { id: 'sheikh-zayed', nameAr: 'الشيخ زايد', nameEn: 'Sheikh Zayed' },
        ],
      },
    ],
  },
  {
    id: 'alexandria',
    slug: 'alexandria',
    nameAr: 'الإسكندرية',
    nameEn: 'Alexandria',
    cities: [
      {
        id: 'alex-central',
        nameAr: 'وسط وشرق الإسكندرية',
        nameEn: 'Central & East Alexandria',
        districts: [
          { id: 'mansheya', nameAr: 'المنشية وزنقة الستات', nameEn: 'El-Mansheya' },
          { id: 'smouha', nameAr: 'سموحة', nameEn: 'Smouha' },
          { id: 'sidi-gaber', nameAr: 'سيدي جابر ورشدي', nameEn: 'Sidi Gaber & Roushdy' },
          { id: 'miami', nameAr: 'ميامي والمنتزه', nameEn: 'Miami & Montaza' },
        ],
      },
    ],
  },
  {
    id: 'dakahlia',
    slug: 'dakahlia',
    nameAr: 'الدقهلية',
    nameEn: 'Dakahlia',
    cities: [
      {
        id: 'mansoura',
        nameAr: 'المنصورة',
        nameEn: 'Mansoura',
        districts: [
          { id: 'mansoura-sagha', nameAr: 'شارع الصاغة والسكة الجديدة', nameEn: 'Sagha St. & Sekka Gedida' },
          { id: 'talkha', nameAr: 'طلخا', nameEn: 'Talkha' },
          { id: 'mit-ghamr', nameAr: 'ميت غمر', nameEn: 'Mit Ghamr' },
        ],
      },
    ],
  },
  {
    id: 'gharbia',
    slug: 'gharbia',
    nameAr: 'الغربية',
    nameEn: 'Gharbia',
    cities: [
      {
        id: 'tanta-mahalla',
        nameAr: 'طنطا والمحلة الكبرى',
        nameEn: 'Tanta & El-Mahalla',
        districts: [
          { id: 'tanta', nameAr: 'طنطا - شارع الصاغة', nameEn: 'Tanta' },
          { id: 'mahalla', nameAr: 'المحلة الكبرى', nameEn: 'El-Mahalla El-Kubra' },
        ],
      },
    ],
  },
  {
    id: 'sharqia',
    slug: 'sharqia',
    nameAr: 'الشرقية',
    nameEn: 'Sharqia',
    cities: [
      {
        id: 'zagazig-tenth',
        nameAr: 'الزقازيق والعاشر من رمضان',
        nameEn: 'Zagazig & 10th of Ramadan',
        districts: [
          { id: 'zagazig', nameAr: 'الزقازيق', nameEn: 'Zagazig' },
          { id: 'tenth-ramadan', nameAr: 'العاشر من رمضان', nameEn: '10th of Ramadan' },
        ],
      },
    ],
  },
  {
    id: 'qalyubia',
    slug: 'qalyubia',
    nameAr: 'القليوبية',
    nameEn: 'Qalyubia',
    cities: [
      {
        id: 'banha-shubra',
        nameAr: 'بنها وشبرا الخيمة',
        nameEn: 'Banha & Shubra El-Kheima',
        districts: [
          { id: 'banha', nameAr: 'بنها', nameEn: 'Banha' },
          { id: 'shubra-kheima', nameAr: 'شبرا الخيمة', nameEn: 'Shubra El-Kheima' },
        ],
      },
    ],
  },
  {
    id: 'asyut',
    slug: 'asyut',
    nameAr: 'أسيوط',
    nameEn: 'Asyut',
    cities: [
      {
        id: 'asyut-city',
        nameAr: 'مدينة أسيوط',
        nameEn: 'Asyut City',
        districts: [{ id: 'asyut-center', nameAr: 'وسط أسيوط والقيسارية', nameEn: 'Central Asyut' }],
      },
    ],
  },
  {
    id: 'sohag',
    slug: 'sohag',
    nameAr: 'سوهاج',
    nameEn: 'Sohag',
    cities: [
      {
        id: 'sohag-city',
        nameAr: 'مدينة سوهاج',
        nameEn: 'Sohag City',
        districts: [{ id: 'sohag-center', nameAr: 'وسط سوهاج', nameEn: 'Central Sohag' }],
      },
    ],
  },
  {
    id: 'minya',
    slug: 'minya',
    nameAr: 'المنيا',
    nameEn: 'Minya',
    cities: [
      {
        id: 'minya-city',
        nameAr: 'مدينة المنيا',
        nameEn: 'Minya City',
        districts: [{ id: 'minya-center', nameAr: 'وسط المنيا', nameEn: 'Central Minya' }],
      },
    ],
  },
];

function getUnifiedAuthHeaders(includeJson = false): Record<string, string> {
  const base = authService.getAuthHeaders();
  if (!base.Authorization) {
    const adminTok = adminService.getAdminAuthToken();
    if (adminTok) {
      base.Authorization = `Bearer ${adminTok}`;
    }
  }
  if (includeJson) {
    base['Content-Type'] = 'application/json';
  }
  return base;
}

function parseJsonColumn<T>(raw: any, fallback: T): T {
  if (raw === null || raw === undefined) return fallback;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }
  return raw as T;
}

export function normalizeSaghaListing(raw: any): SaghaListing {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      slug: '',
      title: '',
      description: '',
      categoryId: 'other',
      karat: 21,
      weightGrams: 0,
      askingPriceEgp: 0,
      condition: 'excellent',
      images: [],
      governorateId: '',
      cityId: '',
      districtId: '',
      showPhone: true,
      showWhatsapp: true,
      status: 'draft',
      viewsCount: 0,
      contactClicksCount: 0,
      createdAt: new Date().toISOString(),
    };
  }

  const rawImages = parseJsonColumn<any[]>(raw.images ?? raw.images_json, []);
  const normalizedImages: SaghaListingImage[] = Array.isArray(rawImages)
    ? rawImages
        .map((img: any): SaghaListingImage | null => {
          if (typeof img === 'string') return { url: img, isPrimary: false };
          const resolvedUrl = img?.imageUrl || img?.url || img?.image_url || '';
          if (!resolvedUrl) return null;
          return {
            url: String(resolvedUrl),
            isPrimary: Boolean(img.isPrimary ?? img.is_primary),
            width: img.width ? Number(img.width) : undefined,
            height: img.height ? Number(img.height) : undefined,
          };
        })
        .filter((x): x is SaghaListingImage => Boolean(x && x.url))
    : [];

  const primaryUrl =
    raw.primaryImageUrl ||
    raw.primary_image_url ||
    normalizedImages.find((i) => i.isPrimary)?.url ||
    normalizedImages[0]?.url ||
    '';

  const expiresAt = raw.expiresAt ?? raw.expires_at ?? null;
  const expMs = expiresAt ? Date.parse(String(expiresAt)) : NaN;
  const daysUntilExpiry = Number.isFinite(expMs)
    ? Math.ceil((expMs - Date.now()) / 86_400_000)
    : raw.daysUntilExpiry ?? raw.days_until_expiry ?? null;
  const modNote =
    raw.changesRequestedNote ||
    raw.changes_requested_note ||
    raw.moderationNote ||
    raw.moderation_note ||
    raw.rejectionReason ||
    raw.rejection_reason ||
    '';

  return {
    id: String(raw.id || ''),
    slug: String(raw.slug || raw.id || ''),
    userId: raw.userId || raw.user_id,
    sellerName: raw.sellerName || raw.seller_name || raw.advertiser_name || raw.owner_name,
    title: String(raw.title || raw.title_ar || ''),
    description: String(raw.description || raw.description_ar || ''),
    categoryId: String(raw.categoryId || raw.category_id || raw.category_slug || raw.category || 'other'),
    categorySlug: raw.categorySlug || raw.category_slug,
    categoryNameAr: raw.categoryNameAr || raw.category_name_ar,
    categoryNameEn: raw.categoryNameEn || raw.category_name_en,
    pieceType: raw.pieceType || raw.piece_type || '',
    karat: Number(raw.karat || 21),
    weightGrams: Number(raw.weightGrams ?? raw.weight_grams ?? raw.weight ?? 0),
    askingPriceEgp: Number(raw.askingPriceEgp ?? raw.asking_price_egp ?? raw.price_egp ?? raw.priceEgp ?? 0),
    makingFeeEgp:
      raw.makingFeeEgp !== undefined || raw.making_fee_egp !== undefined
        ? Number(raw.makingFeeEgp ?? raw.making_fee_egp) || null
        : null,
    condition: String(raw.itemCondition || raw.condition || raw.item_condition || 'excellent'),
    images: normalizedImages,
    primaryImageUrl: primaryUrl,
    governorateId: String(raw.governorateId ?? raw.governorate_id ?? raw.governorate ?? ''),
    governorateSlug: raw.governorateSlug || raw.gov_slug,
    governorateNameAr: raw.governorateNameAr || raw.governorate_name_ar || raw.gov_name_ar,
    governorateNameEn: raw.governorateNameEn || raw.governorate_name_en || raw.gov_name_en,
    cityId: String(raw.cityId ?? raw.city_id ?? raw.city ?? ''),
    citySlug: raw.citySlug || raw.city_slug,
    cityNameAr: raw.cityNameAr || raw.city_name_ar,
    cityNameEn: raw.cityNameEn || raw.city_name_en,
    districtId: String(raw.districtId ?? raw.district_id ?? raw.district ?? ''),
    districtSlug: raw.districtSlug || raw.dist_slug,
    districtNameAr: raw.districtNameAr || raw.district_name_ar || raw.dist_name_ar,
    districtNameEn: raw.districtNameEn || raw.district_name_en || raw.dist_name_en,
    detailedAddress: raw.addressDetail || raw.detailedAddress || raw.detailed_address || raw.address || '',
    latitude:
      raw.latitude !== null && raw.latitude !== undefined && raw.latitude !== ''
        ? Number(raw.latitude)
        : raw.lat !== null && raw.lat !== undefined && raw.lat !== ''
        ? Number(raw.lat)
        : null,
    longitude:
      raw.longitude !== null && raw.longitude !== undefined && raw.longitude !== ''
        ? Number(raw.longitude)
        : raw.lng !== null && raw.lng !== undefined && raw.lng !== ''
        ? Number(raw.lng)
        : null,
    phone: raw.contactPhone || raw.phone || raw.contact_phone || '',
    whatsapp: raw.contactWhatsapp || raw.whatsapp || raw.contact_whatsapp || '',
    showPhone: raw.showPhone !== undefined ? Boolean(raw.showPhone) : raw.show_phone !== undefined ? Boolean(raw.show_phone) : true,
    showWhatsapp:
      raw.showWhatsapp !== undefined
        ? Boolean(raw.showWhatsapp)
        : raw.show_whatsapp !== undefined
        ? Boolean(raw.show_whatsapp)
        : true,
    status: String(raw.status || 'published'),
    moderationStatus: raw.moderationStatus || raw.moderation_status,
    rejectionReason: modNote,
    changesRequestedNote: modNote,
    viewsCount: Number(raw.viewsCount ?? raw.views_count ?? 0),
    phoneClicksCount: Number(raw.phoneClicksCount ?? raw.phone_clicks_count ?? 0),
    whatsappClicksCount: Number(raw.whatsappClicksCount ?? raw.whatsapp_clicks_count ?? 0),
    contactClicksCount: Number(
      raw.contactClicksCount ??
        raw.contact_clicks_count ??
        Number(raw.phoneClicksCount ?? raw.phone_clicks_count ?? 0) +
          Number(raw.whatsappClicksCount ?? raw.whatsapp_clicks_count ?? 0)
    ),
    referenceGoldBreakdown: raw.referenceGoldBreakdown || raw.reference_gold_breakdown,
    publishedAt: raw.publishedAt || raw.published_at,
    expiresAt,
    daysUntilExpiry,
    renewalCount: Number(raw.renewalCount ?? raw.renewal_count ?? 0),
    createdAt: String(raw.createdAt || raw.created_at || new Date().toISOString()),
    updatedAt: raw.updatedAt || raw.updated_at,
    isFavorited: Boolean(raw.isFavorited ?? raw.is_favorited),
  };
}

export function normalizeSaghaShop(raw: any): SaghaShop {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      slug: '',
      nameAr: '',
      gallery: [],
      governorateId: '',
      cityId: '',
      districtId: '',
      verification_status: 'not_submitted',
      status: 'active',
    };
  }

  const rawGallery = parseJsonColumn<any[]>(raw.gallery ?? raw.gallery_json ?? raw.images, []);
  const gallery = Array.isArray(rawGallery)
    ? rawGallery
        .map((g: any) => (typeof g === 'string' ? g : g?.imageUrl || g?.url || g?.image_url || ''))
        .filter(Boolean)
    : [];

  const social = parseJsonColumn<Record<string, string>>(raw.socialLinks ?? raw.social_links ?? raw.social_links_json, {});
  const bh = parseJsonColumn<any>(raw.businessHours ?? raw.business_hours_json, null);
  const resolvedHours =
    raw.workingHours ||
    raw.working_hours ||
    (typeof bh === 'string' ? bh : bh?.summary || bh?.text || '');

  return {
    id: String(raw.id || ''),
    slug: String(raw.slug || raw.id || ''),
    ownerUserId: raw.ownerUserId || raw.owner_user_id || raw.user_id,
    nameAr: String(raw.nameAr || raw.name_ar || raw.commercial_name_ar || raw.name || ''),
    nameEn: String(raw.nameEn || raw.name_en || raw.commercial_name_en || ''),
    descriptionAr: raw.descriptionAr || raw.description_ar || raw.description || '',
    descriptionEn: raw.descriptionEn || raw.description_en || '',
    activityType: raw.activityType || raw.activity_type || 'jewelry',
    managerName: raw.managerName || raw.manager_name || '',
    logoUrl: raw.logoUrl || raw.logo_url || '',
    coverUrl: raw.coverUrl || raw.cover_url || '',
    gallery,
    governorateId: String(raw.governorateId ?? raw.governorate_id ?? raw.governorate ?? ''),
    governorateSlug: raw.governorateSlug || raw.gov_slug,
    governorateNameAr: raw.governorateNameAr || raw.governorate_name_ar || raw.gov_name_ar,
    governorateNameEn: raw.governorateNameEn || raw.governorate_name_en || raw.gov_name_en,
    cityId: String(raw.cityId ?? raw.city_id ?? raw.city ?? ''),
    citySlug: raw.citySlug || raw.city_slug,
    cityNameAr: raw.cityNameAr || raw.city_name_ar,
    cityNameEn: raw.cityNameEn || raw.city_name_en,
    districtId: String(raw.districtId ?? raw.district_id ?? raw.district ?? ''),
    districtSlug: raw.districtSlug || raw.dist_slug,
    districtNameAr: raw.districtNameAr || raw.district_name_ar || raw.dist_name_ar,
    districtNameEn: raw.districtNameEn || raw.district_name_en || raw.dist_name_en,
    address: raw.addressDetail || raw.address || raw.address_detail || raw.detailed_address || '',
    latitude:
      raw.latitude !== null && raw.latitude !== undefined && raw.latitude !== ''
        ? Number(raw.latitude)
        : raw.lat !== null && raw.lat !== undefined && raw.lat !== ''
        ? Number(raw.lat)
        : null,
    longitude:
      raw.longitude !== null && raw.longitude !== undefined && raw.longitude !== ''
        ? Number(raw.longitude)
        : raw.lng !== null && raw.lng !== undefined && raw.lng !== ''
        ? Number(raw.lng)
        : null,
    phone: raw.phone || raw.contact_phone || '',
    whatsapp: raw.whatsapp || raw.contact_whatsapp || '',
    workingHours: resolvedHours,
    socialLinks: social,
    verification_status: String(raw.verificationStatus || raw.verification_status || 'not_submitted'),
    verificationRejectionReason:
      raw.verificationRejectionReason ||
      raw.verification_rejection_reason ||
      raw.latestVerification?.rejectionReason ||
      raw.latestVerification?.rejection_reason ||
      raw.latest_verification?.rejection_reason ||
      '',
    latestVerification: raw.latestVerification || raw.latest_verification || null,
    status: String(raw.shopStatus || raw.shop_status || raw.status || 'active'),
    isFeatured: Boolean(raw.isFeatured ?? raw.is_featured),
    hasActiveStore: Boolean(raw.hasActiveStore ?? raw.has_active_store ?? raw.store_active),
    storeSlug: raw.storeSlug || raw.store_slug || raw.slug || '',
    storeNameAr: raw.storeNameAr || raw.store_name_ar || raw.nameAr || raw.name_ar || '',
    storeNameEn: raw.storeNameEn || raw.store_name_en || raw.nameEn || raw.name_en || '',
    storeDescriptionAr: raw.storeDescriptionAr || raw.store_description_ar || raw.descriptionAr || raw.description_ar || '',
    storeDescriptionEn: raw.storeDescriptionEn || raw.store_description_en || raw.descriptionEn || raw.description_en || '',
    storeBannerUrl: raw.storeBannerUrl || raw.store_banner_url || raw.coverUrl || raw.cover_url || '',
    storeAnnouncement: raw.storeAnnouncement || raw.store_announcement || '',
    storeStatus: raw.storeStatus || raw.store_status || undefined,
    storeSubscription: raw.storeSubscription || raw.store_subscription || raw.activeSubscriptionSummary || raw.latestSubscription || null,
    latestSubscription: raw.latestSubscription || raw.latest_subscription || raw.storeSubscription || null,
    activeProductsCount:
      raw.activeProductsCount !== undefined || raw.active_products_count !== undefined
        ? Number(raw.activeProductsCount ?? raw.active_products_count ?? 0)
        : raw.productsCount !== undefined
        ? Number(raw.productsCount)
        : undefined,
    storeViewsCount:
      raw.storeViewsCount !== undefined || raw.store_views_count !== undefined
        ? Number(raw.storeViewsCount ?? raw.store_views_count ?? 0)
        : undefined,
    viewsCount: Number(raw.viewsCount ?? raw.views_count ?? 0),
    contactClicksCount: Number(
      raw.contactClicksCount ??
        raw.contact_clicks_count ??
        Number(raw.phone_clicks_count || 0) + Number(raw.whatsapp_clicks_count || 0)
    ),
    products: Array.isArray(raw.products) ? raw.products.map(normalizeSaghaProduct) : undefined,
    createdAt: raw.createdAt || raw.created_at,
  };
}

export function normalizeSaghaProduct(raw: any): SaghaProduct {
  const rawImgs = parseJsonColumn<any[]>(raw?.images ?? raw?.images_json, []);
  const imageItems: SaghaProductImageItem[] = Array.isArray(rawImgs)
    ? rawImgs
        .map((i: any, idx: number): SaghaProductImageItem | null => {
          if (typeof i === 'string') return { url: i, isPrimary: idx === 0, sortOrder: idx };
          const url = i?.imageUrl || i?.url || i?.image_url || '';
          if (!url) return null;
          return {
            id: i?.id ? String(i.id) : undefined,
            url: String(url),
            isPrimary: Boolean(i?.isPrimary ?? i?.is_primary ?? idx === 0),
            sortOrder: Number(i?.sortOrder ?? i?.sort_order ?? idx),
          };
        })
        .filter((x): x is SaghaProductImageItem => Boolean(x && x.url))
    : [];
  const images = imageItems.map((x) => x.url);

  const resolvedTitleAr = String(raw?.nameAr || raw?.titleAr || raw?.title_ar || raw?.title || raw?.name_ar || '');
  const resolvedTitleEn = raw?.nameEn || raw?.titleEn || raw?.title_en || raw?.name_en || '';
  const resolvedBrand = raw?.brandOrMint || raw?.brand || raw?.brand_or_mint || '';
  const resolvedFinalPrice = Number(
    raw?.finalPriceEgp ?? raw?.priceEgp ?? raw?.final_price_egp ?? raw?.price_egp ?? raw?.computed_price_egp ?? 0
  );
  const resolvedMakingFee = Number(
    raw?.makingFeeEgp ?? raw?.making_fee_egp ?? raw?.makingFeePerGramEgp ?? raw?.making_fee_per_gram_egp ?? 0
  ) || 0;
  const resolvedAddFees = Number(raw?.additionalFeesEgp ?? raw?.additional_fees_egp ?? 0) || 0;
  const resolvedStockStatus = String(
    raw?.stockStatus ||
      raw?.stock_status ||
      (raw?.inStock === false ? 'out_of_stock' : 'in_stock')
  );

  return {
    id: String(raw?.id || ''),
    slug: String(raw?.slug || raw?.id || ''),
    shopId: String(raw?.shopId || raw?.shop_id || ''),
    shopSlug: raw?.shopSlug || raw?.shop_slug,
    storeSlug: raw?.storeSlug || raw?.store_slug || raw?.shopSlug || raw?.shop_slug,
    shopNameAr: raw?.shopNameAr || raw?.shop_name_ar || raw?.shop_name,
    shopNameEn: raw?.shopNameEn || raw?.shop_name_en,
    shopLogoUrl: raw?.shopLogoUrl || raw?.shop_logo_url,
    shopVerified: Boolean(
      raw?.shopIsVerified ?? raw?.shopVerified ?? raw?.shop_verified ?? raw?.verification_status === 'verified'
    ),
    nameAr: resolvedTitleAr,
    nameEn: resolvedTitleEn,
    titleAr: resolvedTitleAr,
    titleEn: resolvedTitleEn,
    descriptionAr: raw?.descriptionAr || raw?.description_ar || raw?.description || '',
    descriptionEn: raw?.descriptionEn || raw?.description_en || '',
    categoryId: raw?.categoryId || raw?.category_id || raw?.category_slug,
    categorySlug: raw?.categorySlug || raw?.category_slug,
    categoryNameAr: raw?.categoryNameAr || raw?.category_name_ar,
    categoryNameEn: raw?.categoryNameEn || raw?.category_name_en,
    pieceType: raw?.pieceType || raw?.piece_type || '',
    goldType: raw?.goldType || raw?.gold_type || '',
    productType: String(raw?.productType || raw?.product_type || 'jewelry'),
    brand: resolvedBrand,
    brandOrMint: resolvedBrand,
    karat: Number(raw?.karat || 21),
    weightGrams: Number(raw?.weightGrams ?? raw?.weight_grams ?? raw?.weight ?? 0),
    pricingMode: raw?.pricingMode || raw?.pricing_mode || 'merchant_fixed',
    referenceGoldPriceEgp:
      raw?.referenceGoldPriceEgp !== undefined || raw?.reference_gold_price_egp !== undefined
        ? Number(raw?.referenceGoldPriceEgp ?? raw?.reference_gold_price_egp) || null
        : raw?.priceBreakdown?.referenceGramPriceEgp ?? null,
    makingFeeEgp: resolvedMakingFee,
    additionalFeesEgp: resolvedAddFees,
    finalPriceEgp: resolvedFinalPrice,
    storedFinalPriceEgp: Number(raw?.storedFinalPriceEgp ?? resolvedFinalPrice),
    priceEgp: resolvedFinalPrice,
    makingFeePerGramEgp: resolvedMakingFee > 0 ? resolvedMakingFee : null,
    cashbackPerGramEgp:
      raw?.cashbackPerGramEgp !== undefined || raw?.cashback_per_gram_egp !== undefined
        ? Number(raw?.cashbackPerGramEgp ?? raw?.cashback_per_gram_egp) || null
        : null,
    priceBreakdown: raw?.priceBreakdown || raw?.price_breakdown || undefined,
    stockStatus: resolvedStockStatus,
    inStock: resolvedStockStatus === 'in_stock' || resolvedStockStatus === 'made_to_order',
    isFeatured: Boolean(raw?.isFeatured ?? raw?.is_featured),
    sortOrder: Number(raw?.sortOrder ?? raw?.sort_order ?? 0),
    images,
    imageItems,
    primaryImageUrl:
      raw?.primaryImageUrl ||
      raw?.primary_image_url ||
      imageItems.find((x) => x.isPrimary)?.url ||
      images[0] ||
      '',
    status: String(raw?.moderationStatus || raw?.moderation_status || raw?.status || 'approved'),
    moderationStatus: String(raw?.moderationStatus || raw?.moderation_status || raw?.status || 'approved'),
    rejectionReason: raw?.rejectionReason || raw?.rejection_reason || '',
    governorateNameAr: raw?.governorateNameAr || raw?.governorate_name_ar || raw?.gov_name_ar,
    governorateNameEn: raw?.governorateNameEn || raw?.governorate_name_en || raw?.gov_name_en,
    cityNameAr: raw?.cityNameAr || raw?.city_name_ar,
    cityNameEn: raw?.cityNameEn || raw?.city_name_en,
    districtNameAr: raw?.districtNameAr || raw?.dist_name_ar,
    phone: raw?.shopPhone || raw?.phone || raw?.shop_phone,
    whatsapp: raw?.shopWhatsapp || raw?.whatsapp || raw?.shop_whatsapp,
    viewsCount: Number(raw?.viewsCount ?? raw?.views_count ?? 0),
    phoneClicksCount: Number(raw?.phoneClicksCount ?? raw?.phone_clicks_count ?? 0),
    whatsappClicksCount: Number(raw?.whatsappClicksCount ?? raw?.whatsapp_clicks_count ?? 0),
    createdAt: raw?.createdAt || raw?.created_at,
    updatedAt: raw?.updatedAt || raw?.updated_at,
  };
}

function buildQuery(params?: Record<string, any>): string {
  if (!params) return '';
  const usp = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') {
      usp.set(k, String(v));
    }
  });
  const s = usp.toString();
  return s ? `?${s}` : '';
}

async function saghaFetch<T = any>(
  url: string,
  opts?: { method?: string; body?: any; auth?: boolean }
): Promise<T> {
  const method = opts?.method || 'GET';
  const hasBody = opts?.body !== undefined;
  const headers = opts?.auth !== false ? getUnifiedAuthHeaders(hasBody) : hasBody ? { 'Content-Type': 'application/json' } : {};

  const res = await fetch(url, {
    method,
    headers,
    body: hasBody ? JSON.stringify(opts!.body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.success === false) {
    const err = new Error(data?.error || data?.message || `HTTP ${res.status}`);
    (err as any).status = res.status;
    (err as any).payload = data;
    throw err;
  }
  return data as T;
}

/**
 * Client-side helper to compress/resize large photos cleanly to WebP/JPEG DataURL
 * before calling POST /api/sagha/upload-image.
 */
export async function compressImageFileToDataUrl(file: File, maxDim = 1400, quality = 0.84): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'));
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      if (typeof document === 'undefined' || !file.type.startsWith('image/')) {
        resolve(rawDataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => resolve(rawDataUrl);
      img.onload = () => {
        try {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawDataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const out = canvas.toDataURL('image/webp', quality);
          resolve(out.startsWith('data:image/webp') ? out : canvas.toDataURL('image/jpeg', quality));
        } catch {
          resolve(rawDataUrl);
        }
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المرفق'));
    reader.onload = () => resolve(String(reader.result || ''));
    reader.readAsDataURL(file);
  });
}

let cachedBootstrap: SaghaBootstrapData | null = null;

export const saghaService = {
  async getBootstrap(force = false): Promise<SaghaBootstrapData> {
    if (cachedBootstrap && !force) return cachedBootstrap;
    try {
      const data = await saghaFetch<any>('/api/sagha/bootstrap');
      const rawCats = Array.isArray(data?.categories) ? data.categories : [];
      const rawGovs = Array.isArray(data?.governorates) ? data.governorates : [];
      const normalizedCats: SaghaCategory[] =
        rawCats.length > 0
          ? rawCats.map((c: any) => ({
              id: String(c.id || c.slug),
              slug: String(c.slug || c.id),
              nameAr: String(c.nameAr || c.name_ar || c.name || ''),
              nameEn: String(c.nameEn || c.name_en || c.slug || ''),
              sortOrder: Number(c.sortOrder ?? c.sort_order ?? 0),
              isActive: c.isActive !== undefined ? Boolean(c.isActive) : c.is_active !== undefined ? Boolean(c.is_active) : true,
            }))
          : FALLBACK_SAGHA_CATEGORIES;

      const normalizedGovs: SaghaGovernorate[] =
        rawGovs.length > 0
          ? rawGovs.map((g: any) => ({
              id: String(g.id || g.slug),
              slug: String(g.slug || g.id),
              nameAr: String(g.nameAr || g.name_ar || g.name || ''),
              nameEn: String(g.nameEn || g.name_en || g.slug || ''),
              cities: Array.isArray(g.cities)
                ? g.cities.map((ct: any) => ({
                    id: String(ct.id || ct.slug),
                    slug: String(ct.slug || ct.id),
                    nameAr: String(ct.nameAr || ct.name_ar || ct.name || ''),
                    nameEn: String(ct.nameEn || ct.name_en || ct.slug || ''),
                    districts: Array.isArray(ct.districts)
                      ? ct.districts.map((d: any) => ({
                          id: String(d.id || d.slug),
                          slug: String(d.slug || d.id),
                          nameAr: String(d.nameAr || d.name_ar || d.name || ''),
                          nameEn: String(d.nameEn || d.name_en || d.slug || ''),
                        }))
                      : [],
                  }))
                : [],
            }))
          : FALLBACK_SAGHA_GOVERNORATES;

      cachedBootstrap = {
        categories: normalizedCats,
        governorates: normalizedGovs,
        locations: data?.locations,
        storePlans: Array.isArray(data?.storePlans) ? data.storePlans : [],
        settings: data?.settings || {},
        liveGold: data?.liveGold,
      };
      return cachedBootstrap;
    } catch {
      return {
        categories: FALLBACK_SAGHA_CATEGORIES,
        governorates: FALLBACK_SAGHA_GOVERNORATES,
        storePlans: [
          {
            id: 'merchant_standard',
            nameAr: 'باقة المتجر الإلكتروني للصاغة',
            nameEn: 'Al-Sagha Online Store Plan',
            monthly_price_egp: 99,
            annual_price_egp: 990,
          },
        ],
        settings: {},
      };
    }
  },

  async getHome(): Promise<SaghaHomePayload> {
    const data = await saghaFetch<any>('/api/sagha/home');
    return {
      liveGold: data?.liveGold,
      latestListings: Array.isArray(data?.latestListings) ? data.latestListings.map(normalizeSaghaListing) : [],
      featuredShops: Array.isArray(data?.featuredShops) ? data.featuredShops.map(normalizeSaghaShop) : [],
      verifiedShops: Array.isArray(data?.verifiedShops) ? data.verifiedShops.map(normalizeSaghaShop) : [],
      latestShops: Array.isArray(data?.latestShops) ? data.latestShops.map(normalizeSaghaShop) : [],
      activeStores: Array.isArray(data?.activeStores) ? data.activeStores.map(normalizeSaghaShop) : [],
      latestProducts: Array.isArray(data?.latestProducts) ? data.latestProducts.map(normalizeSaghaProduct) : [],
      bullionProducts: Array.isArray(data?.bullionProducts) ? data.bullionProducts.map(normalizeSaghaProduct) : [],
      stats: data?.stats || {},
    };
  },

  async search(params: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/search${buildQuery(params)}`);
    return {
      items: data?.items || [],
      listings: Array.isArray(data?.listings) ? data.listings.map(normalizeSaghaListing) : [],
      shops: Array.isArray(data?.shops) ? data.shops.map(normalizeSaghaShop) : [],
      products: Array.isArray(data?.products) ? data.products.map(normalizeSaghaProduct) : [],
      pagination: data?.pagination || { page: 1, totalPages: 1, total: 0 },
    };
  },

  // Listings
  async getListings(params?: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/listings${buildQuery(params)}`);
    const rawList = Array.isArray(data?.listings) ? data.listings : Array.isArray(data?.items) ? data.items : [];
    const total = Number(data?.pagination?.total ?? data?.total ?? rawList.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));
    return {
      listings: rawList.map(normalizeSaghaListing),
      pagination: { page, limit, total, totalPages },
    };
  },

  async getMyListings(): Promise<SaghaListing[]> {
    const data = await saghaFetch<any>('/api/sagha/listings/mine', { auth: true });
    const list = Array.isArray(data?.listings) ? data.listings : Array.isArray(data?.items) ? data.items : [];
    return list.map(normalizeSaghaListing);
  },

  async getListingBySlugOrId(slugOrId: string): Promise<{ listing: SaghaListing; related: SaghaListing[] }> {
    const data = await saghaFetch<any>(`/api/sagha/listings/${encodeURIComponent(slugOrId)}`);
    const raw = data?.listing || data?.item || data;
    const relatedRaw = Array.isArray(data?.relatedListings)
      ? data.relatedListings
      : Array.isArray(data?.related)
      ? data.related
      : [];
    return {
      listing: normalizeSaghaListing(raw),
      related: relatedRaw.map(normalizeSaghaListing),
    };
  },

  async createListing(payload: Record<string, any>): Promise<SaghaListing> {
    const data = await saghaFetch<any>('/api/sagha/listings', { method: 'POST', body: payload, auth: true });
    return normalizeSaghaListing(data?.listing || data?.item || data);
  },

  async updateListing(id: string, payload: Record<string, any>): Promise<SaghaListing> {
    const data = await saghaFetch<any>(`/api/sagha/listings/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
    return normalizeSaghaListing(data?.listing || data?.item || data);
  },

  async performListingAction(id: string, action: SaghaListingAction): Promise<SaghaListing> {
    const data = await saghaFetch<any>(`/api/sagha/listings/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: { action },
      auth: true,
    });
    return normalizeSaghaListing(data?.listing || data?.item || data);
  },

  async deleteListing(id: string): Promise<void> {
    await saghaFetch<any>(`/api/sagha/listings/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  // Shops
  async getShops(params?: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/shops${buildQuery(params)}`);
    const rawList = Array.isArray(data?.shops) ? data.shops : Array.isArray(data?.items) ? data.items : [];
    const total = Number(data?.pagination?.total ?? data?.total ?? rawList.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));
    return {
      shops: rawList.map(normalizeSaghaShop),
      pagination: { page, limit, total, totalPages },
    };
  },

  async getMyShops(): Promise<SaghaShop[]> {
    const data = await saghaFetch<any>('/api/sagha/shops/mine', { auth: true });
    if (Array.isArray(data?.shops)) return data.shops.map(normalizeSaghaShop);
    if (Array.isArray(data?.items)) return data.items.map(normalizeSaghaShop);
    if (data?.shop) return [normalizeSaghaShop(data.shop)];
    return [];
  },

  async getMyShopsDetailed(): Promise<{
    shops: SaghaShop[];
    verifications: any[];
    subscriptions: SaghaSubscription[];
  }> {
    const data = await saghaFetch<any>('/api/sagha/shops/mine', { auth: true });
    const rawShops = Array.isArray(data?.shops)
      ? data.shops
      : Array.isArray(data?.items)
      ? data.items
      : data?.shop
      ? [data.shop]
      : [];
    const verifications = Array.isArray(data?.verifications) ? data.verifications : [];
    const subscriptions: SaghaSubscription[] = Array.isArray(data?.subscriptions)
      ? data.subscriptions.map((s: any) => ({
          id: String(s.id || ''),
          shopId: String(s.shopId || s.shop_id || ''),
          shopNameAr: s.shopNameAr || s.shop_name_ar,
          shopSlug: s.shopSlug || s.shop_slug,
          ownerUserId: s.ownerUserId || s.owner_user_id,
          planId: String(s.planId || s.plan_id || 'plan_sagha_standard'),
          planNameAr: s.planNameAr || s.plan_name_ar,
          planNameEn: s.planNameEn || s.plan_name_en,
          billingPeriod: s.billingPeriod || s.billing_period || 'monthly',
          amountEgp: Number(s.amountEgp ?? s.amount_egp ?? 0),
          currency: s.currency || 'EGP',
          status: String(s.status || 'pending_payment'),
          startsAt: s.startsAt ?? s.starts_at ?? null,
          expiresAt: s.expiresAt ?? s.expires_at ?? null,
          daysRemaining:
            s.daysRemaining !== undefined && s.daysRemaining !== null
              ? Number(s.daysRemaining)
              : s.expires_at || s.expiresAt
              ? Math.max(0, Math.ceil((Date.parse(String(s.expires_at || s.expiresAt)) - Date.now()) / 86_400_000))
              : null,
          maxProducts: s.maxProducts ?? s.max_products,
          maxImagesPerProduct: s.maxImagesPerProduct ?? s.max_images_per_product,
          paymentReference: s.paymentReference ?? s.payment_reference ?? null,
          gateway: s.gateway ?? null,
          activatedBy: s.activatedBy ?? s.activated_by ?? null,
          adminReason: s.adminReason ?? s.admin_reason ?? null,
          createdAt: s.createdAt || s.created_at,
          updatedAt: s.updatedAt || s.updated_at,
        }))
      : [];

    const shops = rawShops.map((rawSh: any) => {
      const normalized = normalizeSaghaShop(rawSh);
      const matchingSubs = subscriptions.filter((sub) => sub.shopId === normalized.id);
      const activeSub = matchingSubs.find((sub) => sub.status === 'active' || sub.status === 'trial');
      if (!normalized.storeSubscription && (activeSub || matchingSubs[0])) {
        normalized.storeSubscription = activeSub || matchingSubs[0];
      }
      if (!normalized.latestSubscription && matchingSubs[0]) {
        normalized.latestSubscription = matchingSubs[0];
      }
      return normalized;
    });

    return { shops, verifications, subscriptions };
  },

  async getShopBySlugOrId(slugOrId: string): Promise<{
    shop: SaghaShop;
    products: SaghaProduct[];
    disclaimerAr?: string;
    disclaimerEn?: string;
  }> {
    const data = await saghaFetch<any>(`/api/sagha/shops/${encodeURIComponent(slugOrId)}`);
    const rawShop = {
      ...(data?.shop || data?.item || data || {}),
      gallery: data?.gallery ?? data?.shop?.gallery,
      hasActiveStore: data?.hasActiveStore ?? data?.shop?.hasActiveStore,
      storeSubscription: data?.activeSubscriptionSummary ?? data?.shop?.storeSubscription,
    };
    const shop = normalizeSaghaShop(rawShop);
    const rawProds = Array.isArray(data?.storeProducts)
      ? data.storeProducts
      : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(rawShop?.products)
      ? rawShop.products
      : [];
    return {
      shop,
      products: rawProds.map(normalizeSaghaProduct),
      disclaimerAr: data?.disclaimerAr,
      disclaimerEn: data?.disclaimerEn,
    };
  },

  async createShop(payload: Record<string, any>): Promise<SaghaShop> {
    const data = await saghaFetch<any>('/api/sagha/shops', { method: 'POST', body: payload, auth: true });
    return normalizeSaghaShop(data?.shop || data?.item || data);
  },

  async updateShop(id: string, payload: Record<string, any>): Promise<SaghaShop> {
    const data = await saghaFetch<any>(`/api/sagha/shops/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
    return normalizeSaghaShop(data?.shop || data?.item || data);
  },

  async submitShopVerification(
    shopId: string,
    payload: {
      documents: Array<{ dataUrl: string; fileName: string; docType: string }>;
      notes?: string;
    }
  ) {
    return saghaFetch<any>(`/api/sagha/shops/${encodeURIComponent(shopId)}/verification`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  // Subscriptions & Merchant Storefront Settings
  async getSubscriptionPlans(): Promise<SaghaStorePlan[]> {
    try {
      const data = await saghaFetch<any>('/api/sagha/subscriptions/plans');
      return Array.isArray(data?.plans) ? data.plans : [];
    } catch {
      return [];
    }
  },

  async prepareStoreSubscriptionOrder(payload: {
    shopId: string;
    planId?: string;
    billingPeriod: 'monthly' | 'annual';
  }): Promise<{
    subscriptionId: string;
    orderId: string;
    amountEgp: number;
    amountUsdEquivalent: number;
    currency: 'EGP';
    billingPeriod: 'monthly' | 'annual';
    durationDays?: number;
    plan?: any;
    shop?: any;
    orderPayload?: any;
  }> {
    const data = await saghaFetch<any>('/api/sagha/subscriptions/prepare-order', {
      method: 'POST',
      body: payload,
      auth: true,
    });
    const amountEgp = Number(data?.amountEgp ?? data?.orderPayload?.amountEgp ?? 99);
    const amountUsdEquivalent = Number(
      data?.amountUsdEquivalent ?? data?.amountUsd ?? data?.orderPayload?.amountUsd ?? Number((amountEgp / 50).toFixed(2))
    );
    return {
      subscriptionId: String(data?.subscriptionId || data?.orderPayload?.subscriptionId || ''),
      orderId: String(data?.orderId || data?.orderPayload?.id || ''),
      amountEgp,
      amountUsdEquivalent,
      currency: 'EGP',
      billingPeriod: (data?.billingPeriod || payload.billingPeriod || 'monthly') as 'monthly' | 'annual',
      durationDays: data?.durationDays,
      plan: data?.plan,
      shop: data?.shop,
      orderPayload: data?.orderPayload,
    };
  },

  async updateMyStoreSettings(shopId: string, payload: Record<string, any>): Promise<SaghaShop> {
    try {
      const data = await saghaFetch<any>(`/api/sagha/stores/mine/${encodeURIComponent(shopId)}`, {
        method: 'PUT',
        body: payload,
        auth: true,
      });
      return normalizeSaghaShop(data?.store || data?.shop || data?.item || data);
    } catch (err: any) {
      if (err?.status === 404) {
        const fallback = await saghaFetch<any>(`/api/sagha/shops/${encodeURIComponent(shopId)}`, {
          method: 'PUT',
          body: payload,
          auth: true,
        });
        return normalizeSaghaShop(fallback?.shop || fallback?.item || fallback);
      }
      throw err;
    }
  },

  async getMerchantAnalytics(shopId?: string): Promise<{
    shopViews: number;
    storeVisits: number;
    productViews: number;
    listingViews: number;
    phoneClicks: number;
    whatsappClicks: number;
    shareClicks: number;
    topProducts: SaghaProduct[];
    raw?: any;
  }> {
    const data = await saghaFetch<any>(
      `/api/sagha/merchant/analytics${buildQuery(shopId ? { shopId } : undefined)}`,
      { auth: true }
    );
    const kpis = data?.kpis || data?.summary || data?.stats || data || {};
    const rawTop = Array.isArray(data?.topProducts)
      ? data.topProducts
      : Array.isArray(data?.topViewedProducts)
      ? data.topViewedProducts
      : Array.isArray(kpis?.topProducts)
      ? kpis.topProducts
      : [];
    return {
      shopViews: Number(kpis.shopViews ?? kpis.shop_views ?? kpis.totalShopViews ?? 0),
      storeVisits: Number(kpis.storeVisits ?? kpis.storeViews ?? kpis.store_visits ?? kpis.store_views ?? 0),
      productViews: Number(kpis.productViews ?? kpis.product_views ?? kpis.totalProductViews ?? 0),
      listingViews: Number(kpis.listingViews ?? kpis.listing_views ?? kpis.totalListingViews ?? 0),
      phoneClicks: Number(kpis.phoneClicks ?? kpis.phone_clicks ?? kpis.totalPhoneClicks ?? 0),
      whatsappClicks: Number(kpis.whatsappClicks ?? kpis.whatsapp_clicks ?? kpis.totalWhatsappClicks ?? 0),
      shareClicks: Number(kpis.shareClicks ?? kpis.share_clicks ?? kpis.totalShareClicks ?? 0),
      topProducts: rawTop.map(normalizeSaghaProduct),
      raw: data,
    };
  },

  // Stores & Products & Bullion
  async getStores(params?: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/stores${buildQuery(params)}`);
    const rawList = Array.isArray(data?.stores)
      ? data.stores
      : Array.isArray(data?.shops)
      ? data.shops
      : Array.isArray(data?.items)
      ? data.items
      : [];
    const total = Number(data?.pagination?.total ?? data?.total ?? rawList.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));
    return {
      stores: rawList.map(normalizeSaghaShop),
      pagination: { page, limit, total, totalPages },
    };
  },

  async getStoreBySlug(
    shopSlug: string,
    params?: Record<string, any>
  ): Promise<{
    store: SaghaShop;
    products: SaghaProduct[];
    featuredProducts: SaghaProduct[];
    categoriesInStore: SaghaCategory[];
    pagination: { page: number; limit: number; total: number; totalPages: number };
    disclaimerAr?: string;
    disclaimerEn?: string;
  }> {
    const data = await saghaFetch<any>(
      `/api/sagha/stores/${encodeURIComponent(shopSlug)}${buildQuery(params)}`
    );
    const rawStore = {
      ...(data?.store || data?.shop || data || {}),
      gallery: data?.gallery ?? data?.store?.gallery,
      hasActiveStore: true,
    };
    const rawProducts = Array.isArray(data?.products)
      ? data.products
      : Array.isArray(rawStore?.products)
      ? rawStore.products
      : [];
    const normalizedProducts = rawProducts.map(normalizeSaghaProduct);
    const rawFeatured = Array.isArray(data?.featuredProducts)
      ? data.featuredProducts.map(normalizeSaghaProduct)
      : normalizedProducts.filter((p) => p.isFeatured);
    const rawCats = Array.isArray(data?.categoriesInStore) ? data.categoriesInStore : [];
    const categoriesInStore: SaghaCategory[] = rawCats.map((c: any) => ({
      id: String(c.id || c.slug || ''),
      slug: String(c.slug || c.id || ''),
      nameAr: String(c.nameAr || c.name_ar || c.name || ''),
      nameEn: String(c.nameEn || c.name_en || c.slug || ''),
      icon: c.icon,
    }));

    const total = Number(data?.pagination?.total ?? normalizedProducts.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));

    return {
      store: normalizeSaghaShop(rawStore),
      products: normalizedProducts,
      featuredProducts: rawFeatured,
      categoriesInStore,
      pagination: { page, limit, total, totalPages },
      disclaimerAr: data?.disclaimerAr,
      disclaimerEn: data?.disclaimerEn,
    };
  },

  async getProducts(params?: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/products${buildQuery(params)}`);
    const rawList = Array.isArray(data?.products) ? data.products : Array.isArray(data?.items) ? data.items : [];
    const total = Number(data?.pagination?.total ?? data?.total ?? rawList.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));
    return {
      products: rawList.map(normalizeSaghaProduct),
      pagination: { page, limit, total, totalPages },
    };
  },

  async getBullion(params?: Record<string, any>) {
    const data = await saghaFetch<any>(`/api/sagha/bullion${buildQuery(params)}`);
    const rawList = Array.isArray(data?.bullion)
      ? data.bullion
      : Array.isArray(data?.products)
      ? data.products
      : Array.isArray(data?.items)
      ? data.items
      : [];
    const total = Number(data?.pagination?.total ?? data?.total ?? rawList.length);
    const limit = Number(data?.pagination?.limit ?? params?.limit ?? 12);
    const page = Number(data?.pagination?.page ?? params?.page ?? 1);
    const totalPages = Math.max(1, Number(data?.pagination?.totalPages ?? Math.ceil(total / Math.max(1, limit))));
    return {
      products: rawList.map(normalizeSaghaProduct),
      pagination: { page, limit, total, totalPages },
    };
  },

  async getProductBySlugOrId(slugOrId: string): Promise<{
    product: SaghaProduct;
    shop?: SaghaShop;
    priceBreakdown?: SaghaPriceBreakdown;
    relatedProducts: SaghaProduct[];
    liveGold?: any;
  }> {
    const data = await saghaFetch<any>(`/api/sagha/products/${encodeURIComponent(slugOrId)}`);
    const rawProd = data?.product || data?.item || data;
    const normalized = normalizeSaghaProduct(rawProd);
    const breakdown: SaghaPriceBreakdown | undefined = data?.priceBreakdown || normalized.priceBreakdown;
    if (breakdown && !normalized.priceBreakdown) {
      normalized.priceBreakdown = breakdown;
    }
    const relatedRaw = Array.isArray(data?.relatedProducts) ? data.relatedProducts : [];
    return {
      product: normalized,
      shop: data?.shop ? normalizeSaghaShop(data.shop) : undefined,
      priceBreakdown: breakdown,
      relatedProducts: relatedRaw.map(normalizeSaghaProduct),
      liveGold: data?.liveGold,
    };
  },

  async getMyStoreProducts(shopId?: string): Promise<SaghaProduct[]> {
    try {
      const data = await saghaFetch<any>(
        `/api/sagha/products/mine${buildQuery(shopId ? { shopId } : undefined)}`,
        { auth: true }
      );
      const rawList = Array.isArray(data?.products) ? data.products : Array.isArray(data?.items) ? data.items : [];
      return rawList.map(normalizeSaghaProduct);
    } catch {
      return [];
    }
  },

  async createStoreProduct(payload: Record<string, any>): Promise<SaghaProduct> {
    const data = await saghaFetch<any>('/api/sagha/products', { method: 'POST', body: payload, auth: true });
    return normalizeSaghaProduct(data?.product || data?.item || data);
  },

  async updateStoreProduct(id: string, payload: Record<string, any>): Promise<SaghaProduct> {
    const data = await saghaFetch<any>(`/api/sagha/products/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
    return normalizeSaghaProduct(data?.product || data?.item || data);
  },

  async performProductAction(id: string, action: SaghaProductAction): Promise<SaghaProduct> {
    const data = await saghaFetch<any>(`/api/sagha/products/${encodeURIComponent(id)}/action`, {
      method: 'POST',
      body: { action },
      auth: true,
    });
    return normalizeSaghaProduct(data?.product || data?.item || data);
  },

  async deleteStoreProduct(id: string): Promise<void> {
    await saghaFetch<any>(`/api/sagha/products/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      auth: true,
    });
  },

  // Local SEO Landing Discovery (/api/sagha/location/:govSlug(/:citySlug))
  async getLocationLanding(govSlug: string, citySlug?: string, params?: Record<string, any>) {
    const path = citySlug
      ? `/api/sagha/location/${encodeURIComponent(govSlug)}/${encodeURIComponent(citySlug)}`
      : `/api/sagha/location/${encodeURIComponent(govSlug)}`;
    const data = await saghaFetch<any>(`${path}${buildQuery(params)}`);
    return {
      governorate: data?.governorate || data?.gov || null,
      city: data?.city || null,
      cities: Array.isArray(data?.cities) ? data.cities : [],
      shops: Array.isArray(data?.shops) ? data.shops.map(normalizeSaghaShop) : [],
      stores: Array.isArray(data?.stores) ? data.stores.map(normalizeSaghaShop) : [],
      listings: Array.isArray(data?.listings) ? data.listings.map(normalizeSaghaListing) : [],
      products: Array.isArray(data?.products) ? data.products.map(normalizeSaghaProduct) : [],
      seo: data?.seo || null,
      stats: data?.stats || {},
    };
  },

  // Upload Image
  async uploadImage(
    dataUrl: string,
    folder: SaghaUploadFolder
  ): Promise<{ success: boolean; url: string; width?: number; height?: number; sizeBytes?: number }> {
    return saghaFetch('/api/sagha/upload-image', {
      method: 'POST',
      body: { dataUrl, folder },
      auth: true,
    });
  },

  // Favorites
  async getFavorites(): Promise<{
    raw: any[];
    listings: SaghaListing[];
    shops: SaghaShop[];
    stores: SaghaShop[];
    products: SaghaProduct[];
    favoriteKeys: Set<string>;
  }> {
    if (!authService.isLoggedIn()) {
      return { raw: [], listings: [], shops: [], stores: [], products: [], favoriteKeys: new Set() };
    }
    try {
      const data = await saghaFetch<any>('/api/sagha/favorites', { auth: true });
      const items = Array.isArray(data?.favorites) ? data.favorites : Array.isArray(data?.items) ? data.items : [];
      const keys = new Set<string>();
      items.forEach((f: any) => {
        const et = f?.entityType || f?.entity_type;
        const eid = f?.entityId || f?.entity_id;
        if (et && eid) keys.add(`${et}:${eid}`);
      });

      const listings = Array.isArray(data?.listings)
        ? data.listings.map(normalizeSaghaListing)
        : items
            .filter((f: any) => (f?.entityType || f?.entity_type) === 'listing' && (f?.entity || f?.listing))
            .map((f: any) => normalizeSaghaListing(f.entity || f.listing));

      const shops = Array.isArray(data?.shops)
        ? data.shops.map(normalizeSaghaShop)
        : items
            .filter((f: any) => (f?.entityType || f?.entity_type) === 'shop' && (f?.entity || f?.shop))
            .map((f: any) => normalizeSaghaShop(f.entity || f.shop));

      const stores = Array.isArray(data?.stores)
        ? data.stores.map(normalizeSaghaShop)
        : items
            .filter((f: any) => (f?.entityType || f?.entity_type) === 'store' && (f?.entity || f?.store))
            .map((f: any) => normalizeSaghaShop(f.entity || f.store));

      const products = Array.isArray(data?.products)
        ? data.products.map(normalizeSaghaProduct)
        : items
            .filter((f: any) => (f?.entityType || f?.entity_type) === 'product' && (f?.entity || f?.product))
            .map((f: any) => normalizeSaghaProduct(f.entity || f.product));

      listings.forEach((l) => keys.add(`listing:${l.id}`));
      shops.forEach((s) => keys.add(`shop:${s.id}`));
      stores.forEach((s) => keys.add(`store:${s.id}`));
      products.forEach((p) => keys.add(`product:${p.id}`));

      return { raw: items, listings, shops, stores, products, favoriteKeys: keys };
    } catch {
      return { raw: [], listings: [], shops: [], stores: [], products: [], favoriteKeys: new Set() };
    }
  },

  async toggleFavorite(entityType: SaghaEntityType, entityId: string): Promise<{ favorited: boolean }> {
    const data = await saghaFetch<any>('/api/sagha/favorites/toggle', {
      method: 'POST',
      body: { entityType, entityId },
      auth: true,
    });
    return { favorited: Boolean(data?.favorited ?? data?.isFavorited ?? data?.added) };
  },

  // Reports
  async submitReport(payload: {
    entityType: SaghaEntityType;
    entityId: string;
    reason: string;
    details?: string;
  }) {
    return saghaFetch<any>('/api/sagha/reports', {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  // Analytics & Click Tracking (fire-and-forget safe)
  trackEvent(entityType: SaghaEntityType, entityId: string, eventType: SaghaTrackEventType): void {
    if (!entityId) return;
    fetch('/api/sagha/events/track', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...getUnifiedAuthHeaders(false),
      },
      body: JSON.stringify({ entityType, entityId, eventType }),
    }).catch(() => {});
  },

  // ==========================================================
  // ADMIN CONTROL CENTER API (/api/admin/sagha/*)
  // ==========================================================
  async adminGetDashboard() {
    return saghaFetch<any>('/api/admin/sagha/dashboard', { auth: true });
  },

  async adminRunLifecycleSweep() {
    return saghaFetch<any>('/api/admin/sagha/lifecycle/run', {
      method: 'POST',
      body: {},
      auth: true,
    });
  },

  async adminGetListings(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/listings${buildQuery(params)}`, { auth: true });
  },

  async adminModerateListing(
    id: string,
    payload: {
      action: 'approve' | 'reject' | 'changes_requested' | 'request_changes' | 'suspend' | 'delete' | string;
      reason?: string;
    }
  ) {
    try {
      return await saghaFetch<any>(`/api/admin/sagha/listings/${encodeURIComponent(id)}/moderate`, {
        method: 'POST',
        body: payload,
        auth: true,
      });
    } catch (err: any) {
      if (err?.status === 400 && payload.action === 'changes_requested') {
        return saghaFetch<any>(`/api/admin/sagha/listings/${encodeURIComponent(id)}/moderate`, {
          method: 'POST',
          body: { ...payload, action: 'request_changes' },
          auth: true,
        });
      }
      throw err;
    }
  },

  async adminGetShops(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/shops${buildQuery(params)}`, { auth: true });
  },

  async adminVerifyShop(
    shopId: string,
    payload: { action: 'verify' | 'reject' | 'suspend'; reason?: string }
  ) {
    return saghaFetch<any>(`/api/admin/sagha/shops/${encodeURIComponent(shopId)}/verify`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  async adminUpdateShop(id: string, payload: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/shops/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
  },

  async adminGetStores(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/stores${buildQuery(params)}`, { auth: true });
  },

  async adminModerateStore(
    shopId: string,
    payload: { action: 'activate' | 'suspend' | string; reason: string }
  ) {
    return saghaFetch<any>(`/api/admin/sagha/stores/${encodeURIComponent(shopId)}/moderate`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  /**
   * Securely fetches private KYC document binary stream with Authorization header
   * and returns an in-memory Object URL for safe modal preview without leaking public URLs.
   */
  async adminFetchVerificationDocumentBlob(
    verificationId: string,
    docIndex: number
  ): Promise<{ objectUrl: string; contentType: string }> {
    const res = await fetch(
      `/api/admin/sagha/verifications/${encodeURIComponent(verificationId)}/documents/${docIndex}`,
      {
        method: 'GET',
        headers: getUnifiedAuthHeaders(false),
      }
    );
    if (!res.ok) {
      throw new Error(`تعذر تحميل المستند الخاص (${res.status})`);
    }
    const contentType = res.headers.get('content-type') || 'application/octet-stream';
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    return { objectUrl, contentType };
  },

  async adminGetSubscriptions(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/subscriptions${buildQuery(params)}`, { auth: true });
  },

  async adminManageSubscription(payload: {
    shopId: string;
    subscriptionId?: string;
    action: 'activate' | 'extend' | 'suspend' | 'change_plan' | string;
    planId?: string;
    billingPeriod?: 'monthly' | 'annual' | 'trial';
    extendDays?: number;
    reason: string;
  }) {
    return saghaFetch<any>('/api/admin/sagha/subscriptions/manage', {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  async adminGetPlans() {
    return saghaFetch<any>('/api/admin/sagha/plans', { auth: true });
  },

  async adminUpdatePlan(planId: string, payload: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/plans/${encodeURIComponent(planId)}`, {
      method: 'PUT',
      body: payload,
      auth: true,
    });
  },

  async adminGetSettings() {
    return saghaFetch<any>('/api/admin/sagha/settings', { auth: true });
  },

  async adminUpdateSettings(payload: Record<string, any>) {
    return saghaFetch<any>('/api/admin/sagha/settings', {
      method: 'PUT',
      body: payload,
      auth: true,
    });
  },

  async adminCreateBackup() {
    return saghaFetch<any>('/api/admin/sagha/backups/create', {
      method: 'POST',
      body: {},
      auth: true,
    });
  },

  async adminGetProducts(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/products${buildQuery(params)}`, { auth: true });
  },

  async adminModerateProduct(id: string, payload: { action: string; reason?: string }) {
    return saghaFetch<any>(`/api/admin/sagha/products/${encodeURIComponent(id)}/moderate`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  async adminGetCategories() {
    return saghaFetch<any>('/api/admin/sagha/categories', { auth: true });
  },

  async adminSaveCategory(payload: Record<string, any>) {
    if (payload.id && !payload.isNew) {
      return saghaFetch<any>(`/api/admin/sagha/categories/${encodeURIComponent(payload.id)}`, {
        method: 'PUT',
        body: payload,
        auth: true,
      });
    }
    return saghaFetch<any>('/api/admin/sagha/categories', {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  async adminGetReports(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/reports${buildQuery(params)}`, { auth: true });
  },

  async adminResolveReport(
    reportId: string,
    payload: {
      status: 'investigating' | 'resolved' | 'dismissed' | 'in_review';
      resolutionNote?: string;
      reason?: string;
      suspendTarget?: boolean;
    }
  ) {
    return saghaFetch<any>(`/api/admin/sagha/reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      body: payload,
      auth: true,
    });
  },

  async adminGetAuditLogs(params?: Record<string, any>) {
    return saghaFetch<any>(`/api/admin/sagha/audit-logs${buildQuery(params)}`, { auth: true });
  },
};
