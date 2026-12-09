import { AffiliateMetrics, CommissionRecord, WithdrawalRecord, AffiliateBreakdown } from '../types/dashboard';
import { authService } from './authService';

const REFERRAL_STORAGE_KEY = 'goldpulse_referred_by';

if (typeof window !== 'undefined') {
  try {
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam && refParam.trim().length >= 3 && refParam.trim().length <= 64) {
      const cleanRef = refParam.trim();
      localStorage.setItem(REFERRAL_STORAGE_KEY, cleanRef);
      fetch('/api/affiliate/record-click', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ referralCode: cleanRef }),
      }).catch(() => {});
    }
  } catch {}
}

type Listener = () => void;
const listeners: Set<Listener> = new Set();

function notifyListeners() {
  listeners.forEach((fn) => {
    try {
      fn();
    } catch (e) {
      console.error('Error in affiliate listener:', e);
    }
  });
}

export const affiliateService = {
  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  getCommissionsHistory(userId?: string): CommissionRecord[] {
    if (!userId) return [];
    const saved = localStorage.getItem(`goldpulse_commissions_store_${userId}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  getWithdrawalHistory(userId?: string): WithdrawalRecord[] {
    if (!userId) return [];
    const saved = localStorage.getItem(`goldpulse_withdrawals_store_${userId}`);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {
        return [];
      }
    }
    return [];
  },

  /**
   * Calculates 100% real breakdown metrics directly from actual commission and withdrawal records in DB/localStorage.
   * If no records exist, returns exact zeros ($0.00, 0, 0) without any mock data.
   */
  getAffiliateBreakdown(userId?: string): AffiliateBreakdown {
    if (!userId) {
      return {
        totalEarnedUsd: 0,
        newProSubscribersCount: 0,
        firstPurchaseCommissionsUsd: 0,
        recurringRenewalsCount: 0,
        recurringRenewalsCommissionsUsd: 0,
        otherCommissionsUsd: 0,
        availableBalanceUsd: 0,
        pendingCommissionUsd: 0,
        totalRegistrations: 0,
        totalClicks: 0,
        conversionRate: 0,
      };
    }

    const commissions = this.getCommissionsHistory(userId);
    const withdrawals = this.getWithdrawalHistory(userId);

    let firstPurchaseCommissionsUsd = 0;
    let recurringRenewalsCommissionsUsd = 0;
    let otherCommissionsUsd = 0;
    let pendingCommissionUsd = 0;

    const newProUsersSet = new Set<string>();
    let renewalCount = 0;

    commissions.forEach((c) => {
      if (c.status === 'pending') {
        pendingCommissionUsd += c.commissionEarnedUsd;
        return;
      }

      if (c.type === 'first_purchase') {
        firstPurchaseCommissionsUsd += c.commissionEarnedUsd;
        newProUsersSet.add(c.referredUserId || c.referredUser || c.id);
      } else if (c.type === 'renewal') {
        recurringRenewalsCommissionsUsd += c.commissionEarnedUsd;
        renewalCount++;
      } else {
        otherCommissionsUsd += c.commissionEarnedUsd;
      }
    });

    const totalEarnedUsd = firstPurchaseCommissionsUsd + recurringRenewalsCommissionsUsd + otherCommissionsUsd;

    // Subtract completed withdrawals
    const totalWithdrawnUsd = withdrawals
      .filter((w) => w.status === 'completed' || w.status === 'pending')
      .reduce((sum, w) => sum + w.amountUsd, 0);

    const availableBalanceUsd = Math.max(0, totalEarnedUsd - totalWithdrawnUsd);

    // Get clicks/registrations metadata if any
    const rawStored = localStorage.getItem(`goldpulse_affiliate_store_${userId}`);
    let storedClicks = 0;
    let storedRegs = 0;
    if (rawStored) {
      try {
        const parsed = JSON.parse(rawStored);
        storedClicks = parsed.totalClicks || 0;
        storedRegs = parsed.totalRegistrations || 0;
      } catch (e) {}
    }

    const newProSubscribersCount = newProUsersSet.size;
    const totalRegistrations = Math.max(storedRegs, newProSubscribersCount);
    const conversionRate = storedClicks > 0 ? parseFloat(((totalRegistrations / storedClicks) * 100).toFixed(1)) : 0;

    return {
      totalEarnedUsd,
      newProSubscribersCount,
      firstPurchaseCommissionsUsd,
      recurringRenewalsCount: renewalCount,
      recurringRenewalsCommissionsUsd,
      otherCommissionsUsd,
      availableBalanceUsd,
      pendingCommissionUsd,
      totalRegistrations,
      totalClicks: storedClicks,
      conversionRate,
    };
  },

  getCapturedReferralCode(): string | null {
    try {
      return localStorage.getItem(REFERRAL_STORAGE_KEY);
    } catch {
      return null;
    }
  },

  async fetchUserMetrics(userId: string, referralCode?: string): Promise<AffiliateMetrics | null> {
    if (!userId || !authService.isLoggedIn()) return null;
    try {
      const qs = referralCode ? `?referralCode=${encodeURIComponent(referralCode)}` : '';
      const res = await fetch(`/api/affiliate/metrics/${encodeURIComponent(userId)}${qs}`, {
        headers: { ...authService.getAuthHeaders() },
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data?.success && data.metrics) {
        if (Array.isArray(data.commissions)) {
          localStorage.setItem(`goldpulse_commissions_store_${userId}`, JSON.stringify(data.commissions));
        }
        if (Array.isArray(data.withdrawals)) {
          localStorage.setItem(`goldpulse_withdrawals_store_${userId}`, JSON.stringify(data.withdrawals));
        }
        if (data.breakdown) {
          localStorage.setItem(
            `goldpulse_affiliate_store_${userId}`,
            JSON.stringify({
              totalClicks: data.breakdown.totalClicks || 0,
              totalRegistrations: data.breakdown.totalRegistrations || 0,
            })
          );
        }
        notifyListeners();
        return {
          ...data.metrics,
          withdrawableBalanceUsd: data.metrics.availableBalance ?? data.breakdown?.availableBalanceUsd ?? 0,
        };
      }
    } catch (e) {
      console.warn('Failed to fetch affiliate metrics from server:', e);
    }
    return null;
  },

  getMetrics(userId: string, referralCode?: string): AffiliateMetrics & { withdrawableBalanceUsd: number } {
    const code = referralCode || `GOLD-${userId.slice(-6).toUpperCase()}`;
    const breakdown = this.getAffiliateBreakdown(userId);
    const commissions = this.getCommissionsHistory(userId);

    const recentReferrals = commissions.slice(0, 5).map((c) => ({
      id: c.id,
      username: c.referredUser,
      joinedAt: c.createdAt,
      plan: c.planPurchased,
      status: c.status === 'approved' || c.status === 'paid' ? 'نشط' : 'معلق',
      earnedUsd: c.commissionEarnedUsd,
    }));

    const referralLink = `https://goldpulselive.com/?ref=${encodeURIComponent(code)}`;

    return {
      referralCode: code,
      referralLink,
      qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(referralLink)}&color=F5C443&bgcolor=050A14`,
      totalClicks: breakdown.totalClicks,
      uniqueClicks: breakdown.totalClicks,
      totalRegistrations: breakdown.totalRegistrations,
      activeSubscriptionsCount: breakdown.newProSubscribersCount,
      conversionRatePercentage: breakdown.conversionRate,
      conversionRate: breakdown.conversionRate,
      pendingCommission: breakdown.pendingCommissionUsd,
      pendingPayoutUsd: breakdown.pendingCommissionUsd,
      totalEarnedUsd: breakdown.totalEarnedUsd,
      lifetimeEarnings: breakdown.totalEarnedUsd,
      availablePayoutUsd: breakdown.availableBalanceUsd,
      availableBalance: breakdown.availableBalanceUsd,
      withdrawableBalanceUsd: breakdown.availableBalanceUsd,
      commissionRatePercentage: 20,
      payoutMethod: 'Crypto (USDT TRC20)',
      payoutWalletAddress: '',
      recentReferrals,
    };
  },

  /**
   * Adds a real commission record directly to DB/localStorage and notifies all active UI components in real-time.
   */
  addCommissionRecord(
    userId: string,
    record: {
      id?: string;
      referredUser?: string;
      referredUserId?: string;
      planPurchased: string;
      amountUsd: number;
      commissionEarnedUsd: number;
      type: 'first_purchase' | 'renewal' | 'other';
      status?: 'pending' | 'approved' | 'paid';
    }
  ): CommissionRecord {
    const history = this.getCommissionsHistory(userId);
    if (record.id) {
      const existing = history.find((c) => c.id === record.id);
      if (existing) return existing;
    }

    const newRec: CommissionRecord = {
      id: record.id || `comm_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
      referredUser: record.referredUser || record.referredUserId || 'مشترك جديد',
      referredUserId: record.referredUserId || `usr_${Date.now()}`,
      planPurchased: record.planPurchased,
      amountUsd: record.amountUsd,
      commissionEarnedUsd: record.commissionEarnedUsd,
      type: record.type,
      status: record.status || 'approved',
      createdAt: new Date().toISOString(),
    };

    history.unshift(newRec);
    localStorage.setItem(`goldpulse_commissions_store_${userId}`, JSON.stringify(history));

    // Sync to server affiliate_store.json when authorized as admin
    if (authService.isLoggedIn() && authService.isAdminUser(authService.getCurrentUser())) {
      fetch('/api/affiliate/commissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({ userId, commission: newRec }),
      }).catch((e) => console.warn('Failed to sync commission to server', e));
    }

    notifyListeners();
    return newRec;
  },

  /**
   * Process a purchase using a referral code. Resolves genuine referrer and awards commission idempotently.
   */
  recordPurchaseWithReferralCode(
    referralCode: string,
    buyerName: string,
    buyerUserId: string,
    planName: string,
    amountUsd: number,
    isRenewal: boolean = false,
    orderId?: string
  ): CommissionRecord | null {
    const cleanRef = (referralCode || '').trim();
    if (!cleanRef || !buyerUserId || !Number.isFinite(amountUsd) || amountUsd <= 0) return null;

    let referrerUserId = localStorage.getItem(`goldpulse_ref_owner_${cleanRef}`);
    if (!referrerUserId) {
      const allUsers = authService.getAllUsers();
      const matched = allUsers.find(
        (u) =>
          u.id === cleanRef ||
          (u.referralCode && u.referralCode.toLowerCase() === cleanRef.toLowerCase()) ||
          `gold-${u.id.slice(-6).toLowerCase()}` === cleanRef.toLowerCase()
      );
      if (matched) {
        referrerUserId = matched.id;
      }
    }

    // Never credit unknown phantom accounts or self-referrals
    if (!referrerUserId || referrerUserId === buyerUserId) return null;

    const history = this.getCommissionsHistory(referrerUserId);
    const hasPriorFirstPurchase = history.some(
      (c) => c.referredUserId === buyerUserId && c.type === 'first_purchase'
    );
    const effectiveRenewal = isRenewal || hasPriorFirstPurchase;
    const commissionRate = effectiveRenewal ? 0.10 : 0.20;
    const commissionEarnedUsd = parseFloat((amountUsd * commissionRate).toFixed(2));
    if (commissionEarnedUsd <= 0) return null;

    return this.addCommissionRecord(referrerUserId, {
      id: orderId ? `comm_order_${orderId}` : undefined,
      referredUser: buyerName,
      referredUserId: buyerUserId,
      planPurchased: planName,
      amountUsd,
      commissionEarnedUsd,
      type: effectiveRenewal ? 'renewal' : 'first_purchase',
      status: 'approved',
    });
  },

  async requestWithdrawal(userId: string, amount: number, method: string, accountDetails: string): Promise<{ success: boolean; message: string }> {
    const breakdown = this.getAffiliateBreakdown(userId);
    if (!Number.isFinite(amount) || amount < 30) {
      return { success: false, message: 'الحد الأدنى لسحب العمولات هو $30.' };
    }
    if (amount > breakdown.availableBalanceUsd) {
      return { success: false, message: 'رصيد العمولات المتاح للسحب غير كافٍ.' };
    }

    try {
      const res = await fetch('/api/affiliate/withdraw', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authService.getAuthHeaders() },
        body: JSON.stringify({
          userId,
          amountUsd: amount,
          paymentMethod: method,
          walletOrBankDetails: accountDetails,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        return {
          success: false,
          message: data?.error || data?.message || 'تعذر تسجيل طلب السحب على الخادم.',
        };
      }

      const newWth: WithdrawalRecord = data.withdrawal || {
        id: `wth_${Date.now()}`,
        amountUsd: amount,
        paymentMethod: method,
        walletOrBankDetails: accountDetails,
        requestedAt: new Date().toISOString(),
        status: 'pending',
      };

      const history = this.getWithdrawalHistory(userId);
      history.unshift(newWth);
      localStorage.setItem(`goldpulse_withdrawals_store_${userId}`, JSON.stringify(history));
      notifyListeners();

      return {
        success: true,
        message: `تم تقديم طلب سحب بقيمة $${amount.toFixed(2)} بنجاح! سيتم مراجعة الطلب وتحويل المبلغ في أقرب وقت.`,
      };
    } catch (e) {
      console.warn('Failed to sync withdrawal to server', e);
      return {
        success: false,
        message: 'فشل الاتصال بالخادم لتقديم طلب السحب.',
      };
    }
  },
};

