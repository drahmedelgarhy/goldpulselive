import type { AuditLogEntry } from '../masterAdmin/types';

export type SaghaLocationLevel = 'governorate' | 'city' | 'district';
export type SaghaCategoryScope = 'both' | 'used' | 'store' | 'bullion';
export type SaghaKarat = 24 | 22 | 21 | 18 | 14 | 12 | 9;

export type SaghaListingStatus =
  | 'draft'
  | 'pending_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'published'
  | 'sold'
  | 'expired'
  | 'suspended';

export type SaghaModerationStatus =
  | 'not_submitted'
  | 'pending'
  | 'changes_requested'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type SaghaVerificationStatus =
  | 'not_submitted'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'suspended';

export type SaghaShopStatus = 'active' | 'suspended' | 'deleted';

export type SaghaStoreStatus =
  | 'active'
  | 'pending'
  | 'expired'
  | 'suspended'
  | 'unsubscribed';

export type SaghaBillingPeriod = 'monthly' | 'annual' | 'trial';

export type SaghaSubscriptionStatus =
  | 'trial'
  | 'active'
  | 'pending_payment'
  | 'expired'
  | 'cancelled'
  | 'suspended';

export type SaghaPricingMode = 'merchant_fixed' | 'live_reference_assisted';

export type SaghaGoldType =
  | 'yellow_gold'
  | 'white_gold'
  | 'rose_gold'
  | 'bullion_24k'
  | 'gold_coin';

export type SaghaStockStatus =
  | 'in_stock'
  | 'out_of_stock'
  | 'made_to_order'
  | 'sold'
  | 'hidden';

export type SaghaProductModerationStatus =
  | 'pending_review'
  | 'approved'
  | 'rejected'
  | 'suspended';

export type SaghaFavoriteEntityType = 'listing' | 'shop' | 'store' | 'product';
export type SaghaReportEntityType = 'listing' | 'shop' | 'store' | 'product' | 'user';
export type SaghaReportStatus = 'open' | 'investigating' | 'resolved' | 'dismissed';
export type SaghaAnalyticsEventType = 'view' | 'phone_click' | 'whatsapp_click' | 'share_click';

export interface SaghaSettingsConfig {
  // Platform
  enableUsedGold: boolean;
  enableShopsDirectory: boolean;
  enableMerchantStores: boolean;
  requireProductModeration: boolean;
  maintenanceBannerAr: string;
  maintenanceBannerEn: string;

  // Privacy
  defaultShowPhone: boolean;
  defaultShowWhatsapp: boolean;
  requireAuthToViewPhone: boolean;
  hideExactMapPinByDefault: boolean;

  // Contact
  supportPhone: string;
  supportWhatsapp: string;
  supportEmail: string;
  allowPhoneContact: boolean;
  allowWhatsappContact: boolean;

  // Uploads & Durations
  maxImagesPerListing: number;
  maxImageSizeMb: number;
  maxShopGalleryImages: number;
  maxKycDocs: number;
  listingExpiryDays: number;
  listingRenewalDays: number;
  maxListingRenewals: number;
  listingExpiryWarningDays: number;
  storeExpiryWarningDays: number;
}

export interface LiveEgyptGoldSnapshot {
  available: boolean;
  k24: number | null;
  k22: number | null;
  k21: number | null;
  k18: number | null;
  k14: number | null;
  k12: number | null;
  k9: number | null;
  pound: number | null;
  ounceUsd: number | null;
  egpRate: number | null;
  updatedAt: string | null;
}

export interface SaghaReferenceGoldBreakdown {
  karat: number;
  weightGrams: number;
  referenceGramPriceEgp: number | null;
  pureGoldValueEgp: number | null;
  makingFeeTotalEgp: number;
  additionalFeesEgp: number;
  merchantFinalPriceEgp: number;
  referenceUpdatedAt: string | null;
  nonBindingNoticeAr: string;
  nonBindingNoticeEn: string;
}

export interface StoredKycDocumentMeta {
  index: number;
  storageKey: string;
  fileName: string;
  docType: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
}

export interface SaghaLifecycleSweepResult {
  sweptAt: string;
  expiredListingsCount: number;
  warnedListingsCount: number;
  expiredSubscriptionsCount: number;
  warnedSubscriptionsCount: number;
}

export interface SaghaModuleDeps {
  getMetalsSnapshot?: () => any;
  notifyUser?: (params: {
    userId: string;
    title: string;
    body: string;
    link?: string;
  }) => void | Promise<void>;
  notifyAdmins?: (params: {
    title: string;
    body: string;
    link?: string;
  }) => void | Promise<void>;
  auditLogger?: (entry: Omit<AuditLogEntry, 'id' | 'timestamp'>) => void;
}
