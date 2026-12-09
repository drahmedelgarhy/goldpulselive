import { Router, Request, Response } from 'express';
import { serverAuthService, isProtectedOwnerUser, isAdminRole, isFullAdminRole } from './authService';
import { requireAdmin, requireAuth } from './authRouter';
import { syncCommunityProfileFromAuthUser, getPublicProfileByUsername } from './community';

export const usersRouter = Router();

const RESERVED_USERNAMES = new Set([
  'admin', 'administrator', 'root', 'system', 'support', 'help', 'api', 'me',
  'feed', 'posts', 'post', 'profile', 'profiles', 'requests', 'settings',
  'friends', 'followers', 'following', 'community', 'login', 'register',
  'goldprice', 'official', 'moderator', 'null', 'undefined',
]);

const ALLOWED_SOCIAL_PLATFORMS = [
  'facebook',
  'instagram',
  'twitter',
  'telegram',
  'linkedin',
  'youtube',
  'tiktok',
  'github',
  'discord',
  'whatsapp',
  'website',
] as const;

function normalizeSafeProfileMediaOrHttpsUrl(val: unknown, maxLen = 500, allowBareDomain = false): { ok: boolean; value: string } {
  if (val === '' || val === null || val === undefined) return { ok: true, value: '' };
  if (typeof val !== 'string') return { ok: false, value: '' };
  const trimmed = val.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > maxLen) return { ok: false, value: '' };
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return { ok: false, value: '' };
  if (/^\/uploads\/[a-zA-Z0-9._\/-]+$/.test(trimmed)) {
    return { ok: true, value: trimmed };
  }
  if (/^https:\/\//i.test(trimmed)) {
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'https:' && u.hostname.includes('.')) {
        return { ok: true, value: trimmed.slice(0, maxLen) };
      }
    } catch {
      return { ok: false, value: '' };
    }
    return { ok: false, value: '' };
  }
  if (allowBareDomain) {
    const candidate = /^http:\/\//i.test(trimmed)
      ? trimmed.replace(/^http:\/\//i, 'https://')
      : `https://${trimmed}`;
    try {
      const u = new URL(candidate);
      if (u.protocol === 'https:' && u.hostname.includes('.') && !/\s/.test(trimmed)) {
        return { ok: true, value: candidate.slice(0, maxLen) };
      }
    } catch {
      return { ok: false, value: '' };
    }
  }
  return { ok: false, value: '' };
}

function normalizeSocialPlatformValue(platform: string, raw: unknown): { ok: boolean; value: string } {
  if (raw === '' || raw === null || raw === undefined) return { ok: true, value: '' };
  if (typeof raw !== 'string') return { ok: false, value: '' };
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: '' };
  if (trimmed.length > 250) return { ok: false, value: '' };
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return { ok: false, value: '' };

  if (platform === 'whatsapp') {
    if (/^\+?[0-9\s\-()]{6,25}$/.test(trimmed)) {
      return { ok: true, value: trimmed };
    }
    return normalizeSafeProfileMediaOrHttpsUrl(trimmed, 250, true);
  }
  if (platform === 'discord') {
    if (/^[a-zA-Z0-9_.\-#]{2,48}$/.test(trimmed)) {
      return { ok: true, value: trimmed };
    }
    return normalizeSafeProfileMediaOrHttpsUrl(trimmed, 250, true);
  }
  if (platform === 'telegram' || platform === 'twitter' || platform === 'instagram' || platform === 'tiktok' || platform === 'github') {
    if (/^@[a-zA-Z0-9_.-]{2,64}$/.test(trimmed)) {
      return { ok: true, value: trimmed };
    }
  }
  return normalizeSafeProfileMediaOrHttpsUrl(trimmed, 250, true);
}

// PUT /api/users/profile/me - Update authenticated user's own profile (strictly safe fields, owner-only)
usersRouter.put('/profile/me', requireAuth, (req: Request, res: Response) => {
  try {
    const userId = req.user!.userId;
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : {};
    const currentUser = serverAuthService.getUserById(userId);
    if (!currentUser) {
      return res.status(404).json({ success: false, error: 'المستخدم غير موجود.' });
    }

    // Validate username if provided and changed
    let validatedUsername: string | undefined;
    if (body.username !== undefined && body.username !== null) {
      const candidate = String(body.username).trim().toLowerCase();
      if (candidate !== String(currentUser.username || '').trim().toLowerCase()) {
        if (candidate.length < 3 || candidate.length > 32) {
          return res.status(400).json({
            success: false,
            error: 'اسم المستخدم يجب أن يكون بين 3 و32 حرفًا.',
          });
        }
        if (!/^[a-z0-9][a-z0-9._-]{1,30}[a-z0-9]$/.test(candidate)) {
          return res.status(400).json({
            success: false,
            error: 'اسم المستخدم يجب أن يحتوي على أحرف إنجليزية وأرقام فقط (ويمكن استخدام _ أو . أو - في المنتصف).',
          });
        }
        if (RESERVED_USERNAMES.has(candidate)) {
          return res.status(400).json({
            success: false,
            error: 'اسم المستخدم هذا محجوز للنظام. يرجى اختيار اسم آخر.',
          });
        }
        const existingByUsername = serverAuthService.getUserByEmailOrUsername(candidate);
        if (existingByUsername && existingByUsername.id !== userId) {
          return res.status(409).json({
            success: false,
            error: 'اسم المستخدم هذا مستخدم بالفعل من قبل عضو آخر.',
          });
        }
        try {
          const existingCommunity = getPublicProfileByUsername(candidate, userId);
          if (existingCommunity && existingCommunity.userId !== userId) {
            return res.status(409).json({
              success: false,
              error: 'اسم المستخدم هذا مستخدم بالفعل في مجتمع نبض الذهب مباشر.',
            });
          }
        } catch {
          // Community DB may not be initialized in isolated tests
        }
        validatedUsername = candidate;
      }
    }

    const safeUpdates: Record<string, any> = {};
    const allowedPlainStringFields = [
      'fullName',
      'phone',
      'country',
      'city',
      'timezone',
      'bio',
      'tradingExperience',
    ];

    for (const key of allowedPlainStringFields) {
      if (body[key] !== undefined && body[key] !== null) {
        const maxLen = key === 'bio' ? 500 : 180;
        safeUpdates[key] = String(body[key]).trim().slice(0, maxLen);
      }
    }

    // Validate avatarUrl / coverUrl strictly (must be empty, HTTPS, or uploaded /uploads/...)
    for (const mediaKey of ['avatarUrl', 'coverUrl'] as const) {
      if (body[mediaKey] !== undefined && body[mediaKey] !== null) {
        const check = normalizeSafeProfileMediaOrHttpsUrl(body[mediaKey], 500, false);
        if (!check.ok) {
          return res.status(400).json({
            success: false,
            error:
              mediaKey === 'avatarUrl'
                ? 'رابط الصورة الشخصية غير صالح. يرجى رفع الصورة عبر زر الرفع أو إدخال رابط HTTPS آمن.'
                : 'رابط صورة الغلاف غير صالح. يرجى رفع الصورة عبر زر الرفع أو إدخال رابط HTTPS آمن.',
          });
        }
        safeUpdates[mediaKey] = check.value;
      }
    }

    // Validate & normalize website (accepts bare domains like mysite.com -> https://mysite.com)
    if (body.website !== undefined && body.website !== null) {
      const siteCheck = normalizeSafeProfileMediaOrHttpsUrl(body.website, 500, true);
      if (!siteCheck.ok) {
        return res.status(400).json({
          success: false,
          error: 'رابط الموقع الإلكتروني غير صالح. مثال صحيح: https://example.com',
        });
      }
      safeUpdates.website = siteCheck.value;
    }

    const requestedLang = body.language ?? body.languagePreference;
    if (requestedLang !== undefined && requestedLang !== null) {
      const normalizedLang = String(requestedLang).trim().toLowerCase();
      if (normalizedLang !== 'ar' && normalizedLang !== 'en') {
        return res.status(400).json({
          success: false,
          error: 'Unsupported language code. Supported values: ar, en.',
        });
      }
      safeUpdates.language = normalizedLang;
      safeUpdates.languagePreference = normalizedLang;
      safeUpdates.languageExplicit = true;
    } else if (typeof body.languageExplicit === 'boolean') {
      safeUpdates.languageExplicit = body.languageExplicit;
    }

    if (safeUpdates.avatarUrl !== undefined) {
      safeUpdates.avatar_url = safeUpdates.avatarUrl;
      safeUpdates.avatarRemovedByUser = safeUpdates.avatarUrl === '';
    }
    if (safeUpdates.coverUrl !== undefined) {
      safeUpdates.cover_url = safeUpdates.coverUrl;
    }
    if (validatedUsername) {
      safeUpdates.username = validatedUsername;
    }

    if (Array.isArray(body.favoriteMarkets)) {
      safeUpdates.favoriteMarkets = body.favoriteMarkets
        .map((item: unknown) => (typeof item === 'string' ? item.trim().slice(0, 60) : ''))
        .filter(Boolean)
        .slice(0, 12);
    }

    if (body.socialLinks && typeof body.socialLinks === 'object' && !Array.isArray(body.socialLinks)) {
      const cleanSocial: Record<string, string> = {};
      for (const platform of ALLOWED_SOCIAL_PLATFORMS) {
        const incoming =
          body.socialLinks[platform] !== undefined
            ? body.socialLinks[platform]
            : body[platform];
        if (incoming === undefined || incoming === null) continue;
        const checked = normalizeSocialPlatformValue(platform, incoming);
        if (!checked.ok) {
          return res.status(400).json({
            success: false,
            error: `قيمة حساب (${platform}) غير صالحة. يرجى إدخال رابط آمن أو اسم مستخدم صحيح.`,
          });
        }
        cleanSocial[platform] = checked.value;
        // Keep legacy top-level social fields in sync (including clearing when emptied)
        if (platform !== 'website') {
          safeUpdates[platform] = checked.value;
        }
      }
      if (safeUpdates.website !== undefined) {
        cleanSocial.website = safeUpdates.website;
      } else if (cleanSocial.website !== undefined) {
        safeUpdates.website = cleanSocial.website;
      }
      safeUpdates.socialLinks = cleanSocial;
    }

    const updated = serverAuthService.updateUser(userId, safeUpdates);
    if (!updated) return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
    try {
      syncCommunityProfileFromAuthUser(updated);
    } catch {
      // Non-blocking sync to community profile projection
    }
    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err?.message || 'حدث خطأ أثناء حفظ الملف الشخصي على الخادم.' });
  }
});

// GET /api/users - Get all registered users (Admin only)
usersRouter.get('/', requireAdmin, (req: Request, res: Response) => {
  try {
    const users = serverAuthService.getAllUsers();
    res.json({ success: true, users });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// POST /api/users - Create user by admin (Admin only)
usersRouter.post('/', requireAdmin, (req: Request, res: Response) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, error: 'بيانات الطلب غير صالحة.' });
    }

    const requestedRole = String(req.body?.role || 'Member').trim();
    if (isAdminRole(requestedRole) || isFullAdminRole(requestedRole)) {
      const caller = req.user?.userId ? serverAuthService.getUserById(req.user.userId) : null;
      const callerIsOwnerOrSuperAdmin =
        Boolean(caller) &&
        (isProtectedOwnerUser(caller) || String(caller?.role || '').toLowerCase().trim() === 'super admin');
      if (!callerIsOwnerOrSuperAdmin) {
        return res.status(403).json({
          success: false,
          error: 'إنشاء الحسابات الإدارية مقصور على مالك المنصة أو المدير العام (Super Admin) فقط.',
        });
      }
    }

    const result = serverAuthService.createUserByAdmin(req.body);
    if (!result.success) return res.status(400).json(result);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// PUT /api/users/:id - Update user details, role, plan, status (Admin only, strict privilege & field guard)
usersRouter.put('/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return res.status(400).json({ success: false, error: 'بيانات الطلب غير صالحة.' });
    }
    const target = serverAuthService.getUserById(req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });

    const caller = req.user?.userId ? serverAuthService.getUserById(req.user.userId) : null;
    const callerIsOwnerOrSuperAdmin =
      Boolean(caller) &&
      (isProtectedOwnerUser(caller) || String(caller?.role || '').toLowerCase().trim() === 'super admin');

    if (isProtectedOwnerUser(target)) {
      if (!callerIsOwnerOrSuperAdmin) {
        return res.status(403).json({
          success: false,
          error: 'لا يمكن تعديل حساب المالك الرئيسي للمنصة إلا بواسطة المالك أو المدير العام.',
        });
      }
      const requestedRole = req.body?.role;
      const requestedStatus = req.body?.status;
      if ((requestedRole && requestedRole !== 'Super Admin') || (requestedStatus && requestedStatus !== 'active')) {
        return res.status(403).json({
          success: false,
          error: 'لا يمكن تخفيض صلاحيات أو إيقاف حساب المالك الرئيسي للمنصة.',
        });
      }
    }

    // Prevent Admin -> Super Admin privilege escalation or tampering with admin accounts
    const targetIsAdmin = isAdminRole(String(target.role || '')) || isFullAdminRole(String(target.role || ''));
    const requestedRole = req.body?.role !== undefined ? String(req.body.role).trim() : undefined;
    const grantsAdminRole =
      requestedRole !== undefined && (isAdminRole(requestedRole) || isFullAdminRole(requestedRole));
    if ((targetIsAdmin || grantsAdminRole) && !callerIsOwnerOrSuperAdmin) {
      return res.status(403).json({
        success: false,
        error: 'تعديل الحسابات الإدارية أو منح صلاحيات الإدارة مقصور على Super Admin فقط.',
      });
    }

    // Whitelist strictly allowed mutable admin fields (never allow blind overwrite of firebaseUid/passwordHash/salt/coinsBalance)
    const allowedAdminFields = [
      'fullName',
      'phone',
      'country',
      'city',
      'language',
      'status',
      'role',
      'notes',
      'membershipPlan',
      'daysRemainingInSubscription',
      'isEmailVerified',
    ];
    const safeUpdates: Record<string, any> = {};
    for (const key of allowedAdminFields) {
      if (req.body[key] !== undefined) {
        if (
          (key === 'membershipPlan' || key === 'daysRemainingInSubscription' || key === 'isEmailVerified') &&
          !callerIsOwnerOrSuperAdmin
        ) {
          continue;
        }
        safeUpdates[key] = req.body[key];
      }
    }

    const updated = serverAuthService.updateUser(req.params.id, safeUpdates);
    if (!updated) return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
    try {
      syncCommunityProfileFromAuthUser(updated);
    } catch {
      // Non-blocking sync to community profile projection
    }
    res.json({ success: true, user: updated });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /api/users/:id - Delete user (Admin only)
usersRouter.delete('/:id', requireAdmin, (req: Request, res: Response) => {
  try {
    const target = serverAuthService.getUserById(req.params.id);
    if (!target) return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });

    if (isProtectedOwnerUser(target) || req.params.id === 'usr_superadmin_001') {
      return res.status(403).json({
        success: false,
        error: 'لا يمكن حذف حساب المالك الرئيسي للنظام.',
      });
    }

    const deleted = serverAuthService.deleteUser(req.params.id);
    if (!deleted) return res.status(404).json({ success: false, error: 'المستخدم غير موجود' });
    res.json({ success: true, message: 'تم حذف المستخدم بنجاح' });
  } catch (err: any) {
    const status = err?.message?.includes('المالك') ? 403 : 500;
    res.status(status).json({ success: false, error: err.message });
  }
});
