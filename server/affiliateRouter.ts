import { Router, Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import { requireAdmin, requireAuth } from './authRouter';
import { isAdminRole, isAuthorizedAdminUser, serverAuthService } from './authService';
import { CommissionRecord, WithdrawalRecord, AffiliateBreakdown, AffiliateMetrics } from '../src/types/dashboard';

export const affiliateRouter = Router();

interface AffiliateStoreData {
  clicks: Record<string, { totalClicks: number; log: Array<{ id: string; ip: string; timestamp: string }> }>;
  commissions: Record<string, CommissionRecord[]>;
  withdrawals: Record<string, WithdrawalRecord[]>;
}

const AFFILIATE_DB_PATH = path.join(process.cwd(), 'src', 'data', 'affiliate_store.json');

function loadAffiliateStoreFromDisk(): AffiliateStoreData {
  try {
    if (fs.existsSync(AFFILIATE_DB_PATH)) {
      const raw = fs.readFileSync(AFFILIATE_DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          clicks: parsed.clicks || {},
          commissions: parsed.commissions || {},
          withdrawals: parsed.withdrawals || {},
        };
      }
    }
  } catch (err) {
    console.warn('⚠️ [Affiliate DB]: Could not load affiliate_store.json:', err);
  }
  return { clicks: {}, commissions: {}, withdrawals: {} };
}

function saveAffiliateStoreToDisk(store: AffiliateStoreData) {
  try {
    const dir = path.dirname(AFFILIATE_DB_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const tempPath = `${AFFILIATE_DB_PATH}.tmp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tempPath, AFFILIATE_DB_PATH);
  } catch (err) {
    console.warn('⚠️ [Affiliate DB]: Could not save affiliate_store.json:', err);
  }
}

let activeAffiliateStore: AffiliateStoreData = loadAffiliateStoreFromDisk();

function calculateBreakdown(userId: string): AffiliateBreakdown {
  const commissions = activeAffiliateStore.commissions[userId] || [];
  const withdrawals = activeAffiliateStore.withdrawals[userId] || [];

  let firstPurchaseCommissionsUsd = 0;
  let recurringRenewalsCommissionsUsd = 0;
  let otherCommissionsUsd = 0;
  let pendingCommissionUsd = 0;
  const newProUsersSet = new Set<string>();
  let renewalCount = 0;

  commissions.forEach((c) => {
    const st = String(c.status || '').toLowerCase();
    if (st === 'revoked' || st === 'cancelled' || st === 'canceled' || st === 'rejected' || st === 'refunded' || st === 'disputed') {
      return;
    }
    if (st === 'pending') {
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
  const totalWithdrawnUsd = withdrawals
    .filter((w) => w.status === 'completed' || w.status === 'pending')
    .reduce((sum, w) => sum + w.amountUsd, 0);

  const availableBalanceUsd = Math.max(0, totalEarnedUsd - totalWithdrawnUsd);
  const clickData = activeAffiliateStore.clicks[userId] || { totalClicks: 0, log: [] };
  const totalClicks = clickData.totalClicks || 0;
  const totalRegistrations = newProUsersSet.size;
  const conversionRate = totalClicks > 0 ? parseFloat(((totalRegistrations / totalClicks) * 100).toFixed(1)) : 0;

  return {
    totalEarnedUsd,
    newProSubscribersCount: totalRegistrations,
    firstPurchaseCommissionsUsd,
    recurringRenewalsCount: renewalCount,
    recurringRenewalsCommissionsUsd,
    otherCommissionsUsd,
    availableBalanceUsd,
    pendingCommissionUsd,
    totalRegistrations,
    totalClicks,
    conversionRate,
  };
}

// GET /api/affiliate/metrics/:userId
affiliateRouter.get('/metrics/:userId', requireAuth, (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    if (actorId !== userId && !isAdmin) {
      return res.status(403).json({
        success: false,
        error: 'غير مصرح بالوصول إلى بيانات التسويق بالعمولة لمستخدم آخر (Forbidden)',
      });
    }

    const userRecord = serverAuthService.getUserById(userId);
    const referralCode =
      (req.query.referralCode as string) ||
      userRecord?.referralCode ||
      `GOLD-${userId.slice(-6).toUpperCase()}`;
    const breakdown = calculateBreakdown(userId);
    const commissions = activeAffiliateStore.commissions[userId] || [];
    const withdrawals = activeAffiliateStore.withdrawals[userId] || [];

    const recentReferrals = commissions.slice(0, 10).map((c) => ({
      id: c.id,
      username: c.referredUser,
      joinedAt: c.createdAt,
      plan: c.planPurchased,
      status: c.status === 'approved' || c.status === 'paid' ? 'نشط' : 'معلق',
      earnedUsd: c.commissionEarnedUsd,
    }));

    const referralLink = `https://goldpulselive.com/?ref=${encodeURIComponent(referralCode)}`;
    const metrics: AffiliateMetrics = {
      referralCode,
      referralLink,
      qrCodeUrl: `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(referralLink)}&color=D4AF37&bgcolor=050A14`,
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
      commissionRatePercentage: 20,
      payoutMethod: 'Crypto (USDT TRC20)',
      payoutWalletAddress: '',
      recentReferrals,
    };

    res.json({
      success: true,
      metrics,
      breakdown,
      commissions,
      withdrawals,
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/affiliate/record-click
affiliateRouter.post('/record-click', (req: Request, res: Response) => {
  try {
    const { referralCode, userId } = req.body || {};
    let targetUserId = userId ? String(userId).trim() : '';
    if (!targetUserId && referralCode) {
      const refNorm = String(referralCode).trim().toLowerCase();
      const matched = serverAuthService.getAllUsers().find(
        (u) =>
          u.id.toLowerCase() === refNorm ||
          (u.referralCode && u.referralCode.toLowerCase() === refNorm) ||
          `gold-${u.id.slice(-6).toLowerCase()}` === refNorm
      );
      targetUserId = matched?.id || `usr_${String(referralCode).trim()}`;
    }
    if (!targetUserId || targetUserId.length > 96) {
      targetUserId = 'unknown';
    }
    if (
      !Object.prototype.hasOwnProperty.call(activeAffiliateStore.clicks, targetUserId) &&
      Object.keys(activeAffiliateStore.clicks).length >= 5000
    ) {
      targetUserId = 'overflow_other';
    }

    if (!activeAffiliateStore.clicks[targetUserId]) {
      activeAffiliateStore.clicks[targetUserId] = { totalClicks: 0, log: [] };
    }

    const clickLog = activeAffiliateStore.clicks[targetUserId];
    clickLog.totalClicks += 1;
    clickLog.log.unshift({
      id: `clk_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      ip: req.ip || '127.0.0.1',
      timestamp: new Date().toISOString(),
    });
    if (clickLog.log.length > 500) clickLog.log = clickLog.log.slice(0, 500);

    saveAffiliateStoreToDisk(activeAffiliateStore);
    res.json({ success: true, totalClicks: clickLog.totalClicks });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/affiliate/commissions - Add a commission record (Admin / System only)
affiliateRouter.post('/commissions', requireAdmin, (req: Request, res: Response) => {
  try {
    const { userId, commission } = req.body || {};
    if (!userId || !commission) {
      return res.status(400).json({ success: false, error: 'userId and commission are required' });
    }

    if (!activeAffiliateStore.commissions[userId]) {
      activeAffiliateStore.commissions[userId] = [];
    }

    const newRecord: CommissionRecord = {
      id: commission.id || `comm_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
      referredUser: commission.referredUser || commission.referredUserId || 'مشترك جديد',
      referredUserId: commission.referredUserId || `usr_${Date.now()}`,
      planPurchased: commission.planPurchased || 'Gold Membership',
      amountUsd: Number(commission.amountUsd) || 0,
      commissionEarnedUsd: Number(commission.commissionEarnedUsd) || 0,
      type: commission.type || 'first_purchase',
      status: commission.status || 'approved',
      createdAt: commission.createdAt || new Date().toISOString(),
    };

    activeAffiliateStore.commissions[userId].unshift(newRecord);
    saveAffiliateStoreToDisk(activeAffiliateStore);
    res.json({ success: true, commission: newRecord });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/affiliate/withdraw - Submit withdrawal request
affiliateRouter.post('/withdraw', requireAuth, (req: Request, res: Response) => {
  try {
    const { userId, amountUsd, paymentMethod = 'Crypto (USDT TRC20)', walletOrBankDetails } = req.body || {};
    const actorId = req.user!.userId;
    const caller = serverAuthService.getUserById(actorId);
    const isAdmin = Boolean(caller && isAuthorizedAdminUser(caller)) || isAuthorizedAdminUser(req.user);
    const targetUserId = userId ? String(userId) : actorId;

    if (!targetUserId || amountUsd === undefined || amountUsd === null || !walletOrBankDetails) {
      return res.status(400).json({ success: false, error: 'جميع الحقول مطلوبة لإرسال طلب السحب' });
    }

    if (actorId !== targetUserId && !isAdmin) {
      return res.status(403).json({ success: false, error: 'غير مصرح بطلب سحب لمستخدم آخر (Forbidden)' });
    }

    const numAmount = Number(amountUsd);
    if (!Number.isFinite(numAmount) || numAmount < 30) {
      return res.status(400).json({
        success: false,
        error: 'الحد الأدنى لسحب العمولات هو $30 ويجب أن يكون المبلغ رقماً صالحاً.',
      });
    }

    const breakdown = calculateBreakdown(targetUserId);
    if (numAmount > breakdown.availableBalanceUsd) {
      return res.status(400).json({ success: false, error: 'المبلغ المطلوب أكبر من الرصيد القابل للسحب' });
    }

    if (!activeAffiliateStore.withdrawals[targetUserId]) {
      activeAffiliateStore.withdrawals[targetUserId] = [];
    }

    const newWithdrawal: WithdrawalRecord = {
      id: `wth_${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}`,
      amountUsd: Number(numAmount.toFixed(2)),
      paymentMethod: String(paymentMethod),
      walletOrBankDetails: String(walletOrBankDetails),
      status: 'pending',
      requestedAt: new Date().toISOString(),
    };

    activeAffiliateStore.withdrawals[targetUserId].unshift(newWithdrawal);
    saveAffiliateStoreToDisk(activeAffiliateStore);
    res.json({ success: true, withdrawal: newWithdrawal });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// GET /api/affiliate/admin/all - Admin overview of all affiliates (enriched with real user profiles & totals)
affiliateRouter.get('/admin/all', requireAdmin, (req: Request, res: Response) => {
  try {
    const withdrawalList: Array<WithdrawalRecord & {
      userId: string;
      fullName: string;
      username: string;
      email: string;
    }> = [];

    let totalClicks = 0;
    for (const c of Object.values(activeAffiliateStore.clicks)) {
      totalClicks += Number(c.totalClicks || 0);
    }

    let totalCommissionsUsd = 0;
    for (const comms of Object.values(activeAffiliateStore.commissions)) {
      for (const c of comms) {
        totalCommissionsUsd += Number(c.commissionEarnedUsd || 0);
      }
    }

    let pendingWithdrawalsCount = 0;
    let pendingWithdrawalsUsd = 0;
    let completedWithdrawalsUsd = 0;

    for (const [userId, list] of Object.entries(activeAffiliateStore.withdrawals)) {
      const user = serverAuthService.getUserById(userId);
      for (const w of list) {
        if (w.status === 'pending') {
          pendingWithdrawalsCount += 1;
          pendingWithdrawalsUsd += Number(w.amountUsd || 0);
        } else if (w.status === 'completed') {
          completedWithdrawalsUsd += Number(w.amountUsd || 0);
        }
        withdrawalList.push({
          ...w,
          userId,
          fullName: user?.fullName || `عضو (${userId.slice(0, 8)})`,
          username: user?.username || userId,
          email: user?.email || '',
        });
      }
    }

    withdrawalList.sort((a, b) => new Date(b.requestedAt).getTime() - new Date(a.requestedAt).getTime());

    res.json({
      success: true,
      affiliateData: activeAffiliateStore,
      withdrawals: withdrawalList,
      summary: {
        totalClicks,
        totalCommissionsUsd: Number(totalCommissionsUsd.toFixed(2)),
        pendingWithdrawalsCount,
        pendingWithdrawalsUsd: Number(pendingWithdrawalsUsd.toFixed(2)),
        completedWithdrawalsUsd: Number(completedWithdrawalsUsd.toFixed(2)),
      },
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/affiliate/admin/withdrawals/:id/status - Approve or reject a withdrawal request
affiliateRouter.post('/admin/withdrawals/:id/status', requireAdmin, (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { status, adminNote } = req.body || {};
    if (status !== 'completed' && status !== 'rejected') {
      return res.status(400).json({ success: false, error: 'الحالة المطلوبة غير صالحة (completed | rejected).' });
    }

    let updated: WithdrawalRecord | null = null;
    for (const list of Object.values(activeAffiliateStore.withdrawals)) {
      const target = list.find((w) => w.id === id);
      if (target) {
        target.status = status;
        target.processedAt = new Date().toISOString();
        if (adminNote) {
          (target as any).adminNote = String(adminNote);
        }
        updated = target;
        break;
      }
    }

    if (!updated) {
      return res.status(404).json({ success: false, error: 'طلب السحب غير موجود.' });
    }

    saveAffiliateStoreToDisk(activeAffiliateStore);
    res.json({ success: true, withdrawal: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

export function recordAffiliateCommissionServer(params: {
  referralCodeOrUserId?: string | null;
  buyerUserId: string;
  buyerName?: string;
  planPurchased: string;
  amountUsd: number;
  orderId: string;
}): CommissionRecord | null {
  const refRaw = String(params.referralCodeOrUserId || '').trim();
  const buyerId = String(params.buyerUserId || '').trim();
  const orderId = String(params.orderId || '').trim();
  const amountUsd = Number(params.amountUsd || 0);
  if (!refRaw || !buyerId || !orderId || !Number.isFinite(amountUsd) || amountUsd <= 0) {
    return null;
  }

  const refLower = refRaw.toLowerCase();
  const referrer = serverAuthService.getAllUsers().find(
    (u) =>
      u.id === refRaw ||
      (u.referralCode && u.referralCode.toLowerCase() === refLower) ||
      `gold-${u.id.slice(-6).toLowerCase()}` === refLower
  );

  if (!referrer || referrer.id === buyerId) {
    return null;
  }

  const buyer = serverAuthService.getUserById(buyerId);
  if (buyer && buyer.email.toLowerCase() === referrer.email.toLowerCase()) {
    return null;
  }

  if (!activeAffiliateStore.commissions[referrer.id]) {
    activeAffiliateStore.commissions[referrer.id] = [];
  }

  const commId = `comm_order_${orderId}`;
  const existing = activeAffiliateStore.commissions[referrer.id].find(
    (c: any) => c.id === commId || c.orderId === orderId
  );
  if (existing) {
    return existing;
  }

  const hasPriorFirstPurchase = activeAffiliateStore.commissions[referrer.id].some(
    (c) => c.referredUserId === buyerId && c.type === 'first_purchase'
  );
  const rate = hasPriorFirstPurchase ? 0.10 : 0.20;
  const commissionEarnedUsd = Number((amountUsd * rate).toFixed(2));
  if (!Number.isFinite(commissionEarnedUsd) || commissionEarnedUsd <= 0) {
    return null;
  }

  const newRecord: CommissionRecord & { orderId?: string } = {
    id: commId,
    orderId,
    referredUser: params.buyerName || buyer?.fullName || buyer?.username || 'مشترك جديد',
    referredUserId: buyerId,
    planPurchased: params.planPurchased || 'Gold Membership',
    amountUsd: Number(amountUsd.toFixed(2)),
    commissionEarnedUsd,
    type: hasPriorFirstPurchase ? 'renewal' : 'first_purchase',
    status: 'approved',
    createdAt: new Date().toISOString(),
  };

  activeAffiliateStore.commissions[referrer.id].unshift(newRecord);
  saveAffiliateStoreToDisk(activeAffiliateStore);
  return newRecord;
}

export function revokeAffiliateCommissionForOrderServer(
  orderId: string,
  outcome: 'refunded' | 'disputed',
  reason?: string
): { revoked: boolean; commissionId?: string; amountRevokedUsd?: number } {
  const cleanOrderId = String(orderId || '').trim();
  if (!cleanOrderId) return { revoked: false };

  const targetId = `comm_order_${cleanOrderId}`;
  for (const [, list] of Object.entries(activeAffiliateStore.commissions)) {
    if (!Array.isArray(list)) continue;
    const match = list.find((c: any) => c && (c.id === targetId || c.orderId === cleanOrderId)) as any;
    if (match) {
      const prevStatus = String(match.status || '').toLowerCase();
      if (prevStatus === 'revoked' || prevStatus === 'refunded' || prevStatus === 'disputed') {
        return {
          revoked: false,
          commissionId: match.id,
          amountRevokedUsd: 0,
        };
      }
      match.status = outcome === 'disputed' ? 'disputed' : 'revoked';
      match.revokedAt = new Date().toISOString();
      match.revokeReason = reason || outcome;
      saveAffiliateStoreToDisk(activeAffiliateStore);
      return {
        revoked: true,
        commissionId: match.id,
        amountRevokedUsd: Number(match.commissionEarnedUsd || 0),
      };
    }
  }
  return { revoked: false };
}

export function getAffiliateServerSummary() {
  let totalClicks = 0;
  for (const c of Object.values(activeAffiliateStore.clicks)) {
    totalClicks += Number(c.totalClicks || 0);
  }
  let totalCommissionsUsd = 0;
  for (const comms of Object.values(activeAffiliateStore.commissions)) {
    for (const c of comms) {
      const st = String(c.status || '').toLowerCase();
      if (st === 'revoked' || st === 'cancelled' || st === 'canceled' || st === 'rejected' || st === 'refunded' || st === 'disputed') {
        continue;
      }
      totalCommissionsUsd += Number(c.commissionEarnedUsd || 0);
    }
  }
  let pendingWithdrawalsCount = 0;
  let pendingWithdrawalsUsd = 0;
  for (const list of Object.values(activeAffiliateStore.withdrawals)) {
    for (const w of list) {
      if (w.status === 'pending') {
        pendingWithdrawalsCount += 1;
        pendingWithdrawalsUsd += Number(w.amountUsd || 0);
      }
    }
  }
  return {
    totalClicks,
    totalCommissionsUsd: Number(totalCommissionsUsd.toFixed(2)),
    pendingWithdrawalsCount,
    pendingWithdrawalsUsd: Number(pendingWithdrawalsUsd.toFixed(2)),
  };
}
