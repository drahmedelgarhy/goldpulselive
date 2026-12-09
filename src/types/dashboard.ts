export type UserRole = 
  | 'Visitor' 
  | 'Member' 
  | 'Gold Member' 
  | 'Royal Member' 
  | 'Affiliate' 
  | 'Affiliate Manager' 
  | 'Support Agent' 
  | 'Moderator' 
  | 'Chat Moderator' 
  | 'Content Editor' 
  | 'Admin' 
  | 'Super Admin';

export type Permission = 
  | 'view_signals'
  | 'view_vip_signals'
  | 'view-[#A855F7]_signals'
  | 'manage_users'
  | 'manage_subscriptions'
  | 'manage_affiliates'
  | 'manage_tickets'
  | 'access_tools'
  | 'access_academy';

export interface SocialLinks {
  facebook?: string;
  instagram?: string;
  twitter?: string;
  telegram?: string;
  linkedin?: string;
  youtube?: string;
  tiktok?: string;
  github?: string;
  discord?: string;
  whatsapp?: string;
  website?: string;
}

export interface UserProfile {
  id: string;
  username: string;
  fullName: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  avatar_url?: string;
  coverUrl?: string;
  cover_url?: string;
  role: UserRole;
  membershipPlan: string;
  status?: 'active' | 'pending_verification' | 'suspended' | 'banned';
  verificationOTP?: string;
  firebaseUid?: string;
  authProvider?: string;
  country?: string;
  city?: string;
  language: string;
  languagePreference?: string;
  languageExplicit?: boolean;
  timezone: string;
  createdAt: string;
  lastLoginAt: string;
  updatedAt?: string;
  updated_at?: string;
  daysRemainingInSubscription: number;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  commentsCount: number;
  likesCount: number;
  profileCompletionPercentage: number;
  isEmailVerified: boolean;
  isPhoneVerified?: boolean;
  referralCode: string;
  coinsBalance?: number;
  hasReceivedWelcomeTokens?: boolean;
  bio?: string;
  tradingExperience?: string;
  favoriteMarkets?: string[];
  website?: string;
  facebook?: string;
  instagram?: string;
  twitter?: string;
  telegram?: string;
  linkedin?: string;
  youtube?: string;
  tiktok?: string;
  github?: string;
  discord?: string;
  whatsapp?: string;
  socialLinks?: SocialLinks;
}

export interface SubscriptionDetail {
  subscriptionId: string;
  userId: string;
  planName: string;
  price: number;
  currency: string;
  startDate: string;
  expiryDate: string;
  status: 'active' | 'expired' | 'canceled' | 'trial' | 'grace_period';
  paymentStatus: 'paid' | 'pending' | 'failed' | 'refunded';
  paymentMethod: 'Credit Card' | 'Crypto USDT' | 'Bank Transfer' | 'PayPal' | 'Stripe' | 'Free Trial' | string;
  autoRenew: boolean;
  autoRenewal?: boolean;
  features: string[];
}

export interface TradingSignalItem {
  id: string;
  asset: string;
  assetNameAr: string;
  category: 'gold' | 'forex' | 'crypto' | 'stocks';
  type: 'BUY' | 'SELL';
  entryPrice: number;
  takeProfit1: number;
  takeProfit2: number;
  takeProfit3: number;
  stopLoss: number;
  status: 'ACTIVE' | 'CLOSED_PROFIT' | 'CLOSED_LOSS' | 'PENDING';
  tierRequired: 'Free' | 'Gold Membership' | 'Royal Membership';
  roiPercentage: number;
  pipsGained?: number;
  publishedAt: string;
  closedAt?: string;
  notes?: string;
}

export interface PollOption {
  id: string;
  text: string;
  votesCount: number;
  votedByMe?: boolean;
}

export interface CommissionRecord {
  id: string;
  referredUser: string;
  referredUserId?: string;
  planPurchased: string;
  amountUsd: number;
  commissionEarnedUsd: number;
  type?: 'first_purchase' | 'renewal' | 'other';
  status: 'pending' | 'approved' | 'paid';
  createdAt: string;
}

export interface AffiliateBreakdown {
  totalEarnedUsd: number;
  newProSubscribersCount: number;
  firstPurchaseCommissionsUsd: number;
  recurringRenewalsCount: number;
  recurringRenewalsCommissionsUsd: number;
  otherCommissionsUsd: number;
  availableBalanceUsd: number;
  pendingCommissionUsd: number;
  totalRegistrations: number;
  totalClicks: number;
  conversionRate: number;
}

export interface WithdrawalRecord {
  id: string;
  amountUsd: number;
  paymentMethod: string;
  walletOrBankDetails: string;
  status: 'pending' | 'completed' | 'rejected';
  requestedAt: string;
  completedAt?: string;
  processedAt?: string;
}

export interface AffiliateMetrics {
  referralCode: string;
  referralLink: string;
  totalClicks: number;
  uniqueClicks?: number;
  totalRegistrations: number;
  activeSubscriptionsCount: number;
  conversionRatePercentage: number;
  conversionRate?: number;
  totalEarnedUsd: number;
  lifetimeEarnings?: number;
  pendingPayoutUsd: number;
  pendingCommission?: number;
  availablePayoutUsd: number;
  availableBalance?: number;
  commissionRatePercentage: number;
  payoutMethod: string;
  payoutWalletAddress?: string;
  qrCodeUrl?: string;
  recentReferrals: {
    id: string;
    username: string;
    joinedAt: string;
    plan: string;
    status: string;
    earnedUsd: number;
  }[];
}

export type { SupportReply, SupportTicket, TicketAttachment, TicketPriority, TicketStatus, TicketDepartment } from './support';

