export type PaymentGateway =
  | 'paypal'
  | 'kashier'
  | 'usdt'
  | 'stripe'
  | 'google_pay'
  | 'apple_pay'
  | 'paymob'
  | 'binance_pay'
  | 'coinbase_commerce'
  | string; // Allows unlimited future custom provider IDs

export type ProviderCategory = 'card' | 'wallet' | 'crypto' | 'digital_pay' | 'local_apm';
export type ProviderMode = 'production' | 'sandbox' | 'test';

export interface ProviderFieldSchema {
  key: string;
  labelAr: string;
  labelEn: string;
  type: 'text' | 'password' | 'textarea' | 'select' | 'boolean';
  value: string;
  required?: boolean;
  placeholder?: string;
  description?: string;
  options?: { label: string; value: string }[];
}

export interface PaymentProviderConfig {
  id: string;
  nameAr: string;
  nameEn: string;
  category: ProviderCategory;
  icon: string; // lucide icon identifier or logo name
  enabled: boolean;
  visible: boolean; // Show/Hide in checkout page
  mode: ProviderMode;
  isCustom?: boolean; // True if added dynamically by admin
  webhookUrl: string;
  lastTestedAt?: string;
  testStatus?: 'idle' | 'testing' | 'success' | 'failed';
  testMessage?: string;
  fields: Record<string, string>; // Key-Value pair for credentials e.g. { apiKey: '', secretKey: '' }
  fieldSchemas: ProviderFieldSchema[]; // Inputs to render in Admin UI
  instructionsAr?: string;
  supportedCurrencies?: string[];
}

export type KashierChannel = 'card' | 'meeza' | 'vodafone_cash';
export type PaymentStatus = 'pending' | 'pending_verification' | 'completed' | 'failed' | 'rejected' | 'refunded' | 'need_more_info';
export type PaymentItemType = 'membership' | 'ai_tokens' | 'subscription' | 'sagha_store';

export interface PaymentItem {
  id: string;
  type: PaymentItemType;
  nameAr: string;
  nameEn: string;
  amountUsd: number;
  amountEgp?: number;
  currency?: 'EGP' | 'USD';
  shopId?: string;
  billingPeriod?: 'monthly' | 'annual';
  subscriptionId?: string;
  tokensAmount?: number; // If buying tokens
  planId?: string; // If buying membership
}

export interface USDTSubmission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  item: PaymentItem;
  amountUsd: number;
  amountCrypto: number;
  walletAddress: string;
  txid?: string;
  screenshotUrl: string;
  notes?: string;
  status: PaymentStatus;
  rejectionReason?: string;
  adminNotes?: string;
  createdAt: string;
  verifiedAt?: string;
  verifiedBy?: string;
}

export interface TransactionRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  gateway: PaymentGateway;
  kashierChannel?: KashierChannel;
  gatewayTransactionId?: string;
  gatewayOrderUrl?: string;
  item: PaymentItem;
  amountUsd: number;
  currency: string;
  status: PaymentStatus;
  createdAt: string;
  screenshotUrl?: string;
  txid?: string;
  rejectionReason?: string;
  adminNotes?: string;
  processedBy?: string;
  processedAt?: string;
}

export interface PaymentGatewaySettings {
  providers: PaymentProviderConfig[];
  tokensPricing: {
    costPerAnalysisTokens: number;
    packages: {
      id: string;
      tokens: number;
      priceUsd: number;
      badge?: string;
      popular?: boolean;
    }[];
  };
  // Legacy compatibility fields
  paypal?: {
    enabled: boolean;
    mode: 'sandbox' | 'live';
    clientId: string;
    secretKey: string;
    webhookSecret: string;
  };
  kashier?: {
    enabled: boolean;
    mode: 'test' | 'live';
    merchantId: string;
    apiKey: string;
    secretKey: string;
    webhookSecret: string;
    channels: {
      card: boolean;
      meeza: boolean;
      vodafoneCash: boolean;
    };
  };
  usdt?: {
    enabled: boolean;
    network: 'TRC20';
    walletAddress: string;
    qrCodeEnabled: boolean;
    instructionsAr: string;
  };
}

export interface UserTokenBalance {
  userId: string;
  balance: number;
  totalEarned: number;
  totalSpent: number;
  lastUpdated: string;
}

export interface TokenUsageRecord {
  id: string;
  userId: string;
  amount: number;
  type: 'charge' | 'spend';
  descriptionAr: string;
  descriptionEn: string;
  createdAt: string;
  referenceId?: string;
}

export interface InvoiceRecord {
  id: string;
  invoiceNumber: string;
  userId: string;
  userName: string;
  userEmail: string;
  itemName: string;
  amountUsd: number;
  paymentMethod: string;
  status: string;
  createdAt: string;
  billingAddress?: {
    country?: string;
    city?: string;
  };
}

export interface AuditLogRecord {
  id: string;
  timestamp: string;
  action: 'PAYMENT_CREATED' | 'PAYMENT_VERIFIED' | 'USDT_SUBMITTED' | 'USDT_APPROVED' | 'USDT_REJECTED' | 'TOKENS_CHARGED' | 'TOKENS_SPENT' | 'SUBSCRIPTION_ACTIVATED' | 'REFUND_PROCESSED' | string;
  userId: string;
  userName: string;
  details: string;
  ipAddress?: string;
}

export interface WebhookLogRecord {
  id: string;
  timestamp: string;
  gateway: string;
  eventType: string;
  orderId?: string;
  transactionId?: string;
  amount?: number;
  currency?: string;
  signatureVerified: 'verified' | 'failed' | 'skipped_no_secret';
  executionStatus: 'success' | 'failed' | 'rejected' | 'idempotent_duplicate';
  rejectionReason?: string;
  dbUpdateResult?: string;
  userEmail?: string;
  membershipPlan?: string;
  emailSent?: boolean;
  notifCreated?: boolean;
  rawPayload: any;
  headers?: Record<string, any>;
  originalError?: string;
  ipAddress?: string;
}
