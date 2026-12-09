import { UserProfile, UserRole } from '../types/dashboard';
import { authService } from './authService';
import { safeGetLocalStorage, safeSetLocalStorage } from '../utils/safeStorage';

export type MuteDuration = '10m' | '1h' | '1d' | '1w' | '1m' | 'permanent';

export interface MuteRecord {
  userId: string;
  username: string;
  mutedBy: string;
  mutedByName: string;
  mutedAt: string;
  mutedUntil?: string; // ISO timestamp or undefined if permanent
  durationLabel: string;
  reason?: string;
}

export interface ModerationAuditLog {
  id: string;
  adminId: string;
  adminName: string;
  adminUsername: string;
  adminRole: string;
  targetUserId?: string;
  targetUserName?: string;
  targetUsername?: string;
  action: 
    | 'DELETE_POST'
    | 'DELETE_COMMENT'
    | 'DELETE_MESSAGE'
    | 'DELETE_ATTACHMENT'
    | 'MUTE_USER'
    | 'UNMUTE_USER'
    | 'BAN_USER'
    | 'UNBAN_USER'
    | 'KICK_USER'
    | 'PROMOTE_MODERATOR'
    | 'DEMOTE_MODERATOR'
    | 'PIN_POST'
    | 'UNPIN_POST'
    | 'FEATURE_POST'
    | 'UNFEATURE_POST';
  actionLabelAr: string;
  reason?: string;
  timestamp: string;
}

const AUDIT_LOGS_KEY = 'goldpulse_moderation_audit_logs';
const MUTES_KEY = 'goldpulse_moderation_mutes';
const KICKS_KEY = 'goldpulse_moderation_kicks';

export const MUTE_DURATION_OPTIONS: { value: MuteDuration; labelAr: string; ms?: number }[] = [
  { value: '10m', labelAr: '10 دقائق', ms: 10 * 60 * 1000 },
  { value: '1h', labelAr: 'ساعة واحدة', ms: 60 * 60 * 1000 },
  { value: '1d', labelAr: 'يوم واحد', ms: 24 * 60 * 60 * 1000 },
  { value: '1w', labelAr: 'أسبوع واحد', ms: 7 * 24 * 60 * 60 * 1000 },
  { value: '1m', labelAr: 'شهر واحد', ms: 30 * 24 * 60 * 60 * 1000 },
  { value: 'permanent', labelAr: 'دائم (Permanent)' },
];

function loadAuditLogs(): ModerationAuditLog[] {
  const saved = safeGetLocalStorage(AUDIT_LOGS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
  }
  return [];
}

function saveAuditLogs(logs: ModerationAuditLog[]) {
  safeSetLocalStorage(AUDIT_LOGS_KEY, JSON.stringify(logs.slice(0, 500)));
}

function loadMutes(): MuteRecord[] {
  const saved = safeGetLocalStorage(MUTES_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    } catch (e) {}
  }
  return [];
}

function saveMutes(mutes: MuteRecord[]) {
  safeSetLocalStorage(MUTES_KEY, JSON.stringify(mutes));
}

function loadKicks(): Record<string, number> {
  const saved = safeGetLocalStorage(KICKS_KEY);
  if (saved) {
    try {
      const parsed = JSON.parse(saved);
      if (typeof parsed === 'object' && parsed !== null) return parsed;
    } catch (e) {}
  }
  return {};
}

function saveKicks(kicks: Record<string, number>) {
  safeSetLocalStorage(KICKS_KEY, JSON.stringify(kicks));
}

export const moderationService = {
  // Check if current user is Admin or Super Admin or Chat Moderator
  isAdmin(user?: UserProfile | null): boolean {
    if (!user) return false;
    const role = user.role || '';
    const plan = user.membershipPlan || '';
    return role === 'Admin' || role === 'Super Admin' || plan === 'Admin' || user.username.toLowerCase() === 'admin';
  },

  isChatModerator(user?: UserProfile | null): boolean {
    if (!user) return false;
    if (this.isAdmin(user)) return true;
    return user.role === 'Chat Moderator';
  },

  // Log moderation action to Audit Log
  logAction(params: {
    admin: UserProfile;
    targetUser?: { id: string; username?: string; name?: string };
    action: ModerationAuditLog['action'];
    actionLabelAr: string;
    reason?: string;
  }) {
    const logs = loadAuditLogs();
    const newLog: ModerationAuditLog = {
      id: `audit_${Date.now()}_${Math.random().toString(36).substr(2, 5)}`,
      adminId: params.admin.id,
      adminName: params.admin.fullName || params.admin.username,
      adminUsername: params.admin.username,
      adminRole: params.admin.role,
      targetUserId: params.targetUser?.id,
      targetUserName: params.targetUser?.name || params.targetUser?.username,
      targetUsername: params.targetUser?.username,
      action: params.action,
      actionLabelAr: params.actionLabelAr,
      reason: params.reason || 'بدون سبب مذكور',
      timestamp: new Date().toISOString(),
    };
    logs.unshift(newLog);
    saveAuditLogs(logs);
    return newLog;
  },

  getAuditLogs(): ModerationAuditLog[] {
    return loadAuditLogs();
  },

  // Restrictions check: Cannot mute/ban/delete Admin account
  isProtectedUser(targetUsernameOrRole?: string | UserRole): boolean {
    if (!targetUsernameOrRole) return false;
    const clean = String(targetUsernameOrRole).toLowerCase();
    return clean === 'admin' || clean === 'super admin' || clean === 'super_admin';
  },

  // MUTE MEMBER
  muteUser(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string; role?: UserRole },
    duration: MuteDuration,
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isChatModerator(admin)) {
      return { success: false, message: 'غير مصرح لك بكتم الأعضاء.' };
    }

    if (this.isProtectedUser(targetUser.username) || this.isProtectedUser(targetUser.role)) {
      return { success: false, message: 'خطأ: لا يمكن كتم حساب الإدارة الرئيسي (Admin).' };
    }

    const durationOpt = MUTE_DURATION_OPTIONS.find((o) => o.value === duration) || MUTE_DURATION_OPTIONS[0];
    const now = Date.now();
    let mutedUntil: string | undefined = undefined;

    if (durationOpt.ms) {
      mutedUntil = new Date(now + durationOpt.ms).toISOString();
    }

    const mutes = loadMutes().filter((m) => m.userId !== targetUser.id);
    const newRecord: MuteRecord = {
      userId: targetUser.id,
      username: targetUser.username,
      mutedBy: admin.id,
      mutedByName: admin.fullName || admin.username,
      mutedAt: new Date().toISOString(),
      mutedUntil,
      durationLabel: durationOpt.labelAr,
      reason,
    };

    mutes.push(newRecord);
    saveMutes(mutes);

    this.logAction({
      admin,
      targetUser,
      action: 'MUTE_USER',
      actionLabelAr: `كتم العضو لمدة (${durationOpt.labelAr})`,
      reason,
    });

    return {
      success: true,
      message: `تم كتم العضو @${targetUser.username} بنجاح لمدة ${durationOpt.labelAr}.`,
    };
  },

  // UNMUTE MEMBER
  unmuteUser(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isChatModerator(admin)) {
      return { success: false, message: 'غير مصرح لك بإلغاء كتم الأعضاء.' };
    }

    const mutes = loadMutes().filter((m) => m.userId !== targetUser.id && m.username !== targetUser.username);
    saveMutes(mutes);

    this.logAction({
      admin,
      targetUser,
      action: 'UNMUTE_USER',
      actionLabelAr: 'فك الكتم عن العضو',
      reason,
    });

    return {
      success: true,
      message: `تم فك الكتم عن العضو @${targetUser.username} بنجاح.`,
    };
  },

  // CHECK MUTE STATUS
  isUserMuted(userId: string, username?: string): { isMuted: boolean; untilFormatted?: string; reason?: string } {
    const mutes = loadMutes();
    const record = mutes.find((m) => m.userId === userId || (username && m.username.toLowerCase() === username.toLowerCase()));

    if (!record) return { isMuted: false };

    // If permanent mute
    if (!record.mutedUntil) {
      return {
        isMuted: true,
        untilFormatted: 'دائم (Permanent)',
        reason: record.reason,
      };
    }

    // Check if expired
    const expiry = new Date(record.mutedUntil).getTime();
    if (Date.now() > expiry) {
      // Auto cleanup expired mute
      const cleaned = mutes.filter((m) => m.userId !== userId);
      saveMutes(cleaned);
      return { isMuted: false };
    }

    return {
      isMuted: true,
      untilFormatted: new Date(record.mutedUntil).toLocaleString('ar-SA'),
      reason: record.reason,
    };
  },

  // BAN MEMBER (Community Ban) - Admin only
  banUser(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string; role?: UserRole },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isAdmin(admin)) {
      return { success: false, message: 'صلاحية الحظر مقتصرة على حساب Admin فقط.' };
    }

    if (this.isProtectedUser(targetUser.username) || this.isProtectedUser(targetUser.role)) {
      return { success: false, message: 'خطأ: لا يمكن حظر حساب الإدارة الرئيسي (Admin).' };
    }

    // Update user status in auth store
    const allUsers = authService.getAllUsers();
    const idx = allUsers.findIndex((u) => u.id === targetUser.id || u.username === targetUser.username);
    if (idx !== -1) {
      allUsers[idx].status = 'banned';
      safeSetLocalStorage('goldpulse_all_users_store', JSON.stringify(allUsers));
    }

    this.logAction({
      admin,
      targetUser,
      action: 'BAN_USER',
      actionLabelAr: 'حظر العضو من المجتمع',
      reason,
    });

    return {
      success: true,
      message: `تم حظر العضو @${targetUser.username} من المجتمع بنجاح.`,
    };
  },

  // UNBAN MEMBER - Admin only
  unbanUser(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isAdmin(admin)) {
      return { success: false, message: 'صلاحية فك الحظر مقتصرة على Admin فقط.' };
    }

    const allUsers = authService.getAllUsers();
    const idx = allUsers.findIndex((u) => u.id === targetUser.id || u.username === targetUser.username);
    if (idx !== -1) {
      allUsers[idx].status = 'active';
      safeSetLocalStorage('goldpulse_all_users_store', JSON.stringify(allUsers));
    }

    this.logAction({
      admin,
      targetUser,
      action: 'UNBAN_USER',
      actionLabelAr: 'إزالة الحظر عن العضو',
      reason,
    });

    return {
      success: true,
      message: `تم إزالة الحظر عن العضو @${targetUser.username} بنجاح.`,
    };
  },

  // KICK USER FROM CHAT
  kickUserFromChat(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string; role?: UserRole },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isAdmin(admin)) {
      return { success: false, message: 'صلاحية طرد الأعضاء مقتصرة على Admin فقط.' };
    }

    if (this.isProtectedUser(targetUser.username) || this.isProtectedUser(targetUser.role)) {
      return { success: false, message: 'خطأ: لا يمكن طرد حساب الإدارة الرئيسي (Admin).' };
    }

    const kicks = loadKicks();
    // Kick lasts 1 hour by default
    kicks[targetUser.id] = Date.now() + 60 * 60 * 1000;
    saveKicks(kicks);

    this.logAction({
      admin,
      targetUser,
      action: 'KICK_USER',
      actionLabelAr: 'طرد العضو من غرفة الدردشة',
      reason,
    });

    return {
      success: true,
      message: `تم طرد العضو @${targetUser.username} من غرفة الدردشة.`,
    };
  },

  isUserKickedFromChat(userId: string): boolean {
    const kicks = loadKicks();
    const expiry = kicks[userId];
    if (!expiry) return false;
    if (Date.now() > expiry) {
      delete kicks[userId];
      saveKicks(kicks);
      return false;
    }
    return true;
  },

  // PROMOTE TO CHAT MODERATOR - Admin only
  promoteToChatModerator(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string; role?: UserRole },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isAdmin(admin)) {
      return { success: false, message: 'صلاحية ترقية المشرفين مقتصرة على Admin فقط.' };
    }

    if (this.isProtectedUser(targetUser.username) || this.isProtectedUser(targetUser.role)) {
      return { success: false, message: 'خطأ: هذا الحساب إداري بالأساس.' };
    }

    const allUsers = authService.getAllUsers();
    const idx = allUsers.findIndex((u) => u.id === targetUser.id || u.username === targetUser.username);
    if (idx !== -1) {
      allUsers[idx].role = 'Chat Moderator';
      safeSetLocalStorage('goldpulse_all_users_store', JSON.stringify(allUsers));
    }

    this.logAction({
      admin,
      targetUser,
      action: 'PROMOTE_MODERATOR',
      actionLabelAr: 'ترقية إلى Chat Moderator',
      reason,
    });

    return {
      success: true,
      message: `تم ترقية العضو @${targetUser.username} إلى دور Chat Moderator بنجاح.`,
    };
  },

  // DEMOTE CHAT MODERATOR - Admin only
  demoteChatModerator(
    admin: UserProfile,
    targetUser: { id: string; username: string; name?: string; role?: UserRole },
    reason?: string
  ): { success: boolean; message: string } {
    if (!this.isAdmin(admin)) {
      return { success: false, message: 'صلاحية إزالة المشرفين مقتصرة على Admin فقط.' };
    }

    if (this.isProtectedUser(targetUser.username) || this.isProtectedUser(targetUser.role)) {
      return { success: false, message: 'خطأ: لا يمكن تخفيض حساب الإدارة الرئيسي (Admin).' };
    }

    const allUsers = authService.getAllUsers();
    const idx = allUsers.findIndex((u) => u.id === targetUser.id || u.username === targetUser.username);
    if (idx !== -1) {
      allUsers[idx].role = 'Member';
      safeSetLocalStorage('goldpulse_all_users_store', JSON.stringify(allUsers));
    }

    this.logAction({
      admin,
      targetUser,
      action: 'DEMOTE_MODERATOR',
      actionLabelAr: 'إزالة صلاحية Chat Moderator',
      reason,
    });

    return {
      success: true,
      message: `تم إلغاء صلاحية Chat Moderator عن العضو @${targetUser.username}.`,
    };
  }
};
