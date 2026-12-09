import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  verifyAuthToken,
  serverAuthService,
  isOwnerAllowlistedIdentity,
  getOwnerAllowlist,
} from '../authService';
import { logAuthDiagnostic } from '../authDiagnosticsLogger';
import { appendAuditLog } from './auditAndVersioning';
import type {
  AdminRoleName,
  AdminModuleId,
  PermissionAction,
  RolePermissionsMatrix,
} from './types';

declare global {
  namespace Express {
    interface Request {
      adminActor?: {
        userId: string;
        email: string;
        role: AdminRoleName;
      };
    }
  }
}

export const OWNER_EMAIL = 'ahmed.elgarhy10@gmail.com';
export const OWNER_USER_ID = 'usr_fb_w6HOR0miaDhI_mwhobo6x';

export const ALL_ADMIN_ROLES: AdminRoleName[] = [
  'Super Admin',
  'Admin',
  'Editor-in-Chief',
  'Editor',
  'Journalist',
  'SEO Manager',
  'Marketing Manager',
  'Affiliate Manager',
  'Customer Support',
  'Analyst',
  'Read-only Auditor',
];

export const ALL_ADMIN_MODULES: AdminModuleId[] = [
  'overview',
  'website_content',
  'page_builder',
  'design_theme',
  'navigation',
  'media_library',
  'cms_articles',
  'automated_newsroom',
  'gold_publishing',
  'seo',
  'translations',
  'users',
  'memberships',
  'payments',
  'affiliate',
  'signals',
  'chart_analyst',
  'market_providers',
  'notifications',
  'app_downloads',
  'ads',
  'analytics',
  'system_config',
  'audit_logs',
  'backup_restore',
  'roles_permissions',
  'al_sagha',
];

export const ALL_PERMISSION_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'publish',
  'schedule',
  'approve',
  'configure',
  'export',
  'restore',
];

const PERMISSIONS_STORE_PATH = path.join(
  process.cwd(),
  'src',
  'data',
  'admin_roles_permissions.json'
);

const SENSITIVE_ADMIN_MODULES = new Set<AdminModuleId>([
  'system_config',
  'roles_permissions',
  'backup_restore',
]);

const EDITORIAL_FORBIDDEN_MODULES = new Set<AdminModuleId>([
  'roles_permissions',
  'payments',
  'system_config',
  'backup_restore',
]);

const READONLY_AUDITOR_ACTIONS = new Set<PermissionAction>(['view', 'export']);

export class RbacPolicyError extends Error {
  public statusCode: number;
  constructor(message: string, statusCode = 403) {
    super(message);
    this.name = 'RbacPolicyError';
    this.statusCode = statusCode;
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const tmpPath = `${filePath}.tmp_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

function emptyRoleRecord(): Record<AdminModuleId, PermissionAction[]> {
  const rec = {} as Record<AdminModuleId, PermissionAction[]>;
  for (const mod of ALL_ADMIN_MODULES) {
    rec[mod] = [];
  }
  return rec;
}

function buildDefaultMatrix(): RolePermissionsMatrix {
  const fullActions = (): PermissionAction[] => [...ALL_PERMISSION_ACTIONS];

  const superAdminRec = {} as Record<AdminModuleId, PermissionAction[]>;
  for (const mod of ALL_ADMIN_MODULES) {
    superAdminRec[mod] = fullActions();
  }

  const adminRec = {} as Record<AdminModuleId, PermissionAction[]>;
  for (const mod of ALL_ADMIN_MODULES) {
    if (mod === 'roles_permissions') {
      adminRec[mod] = ['view'];
    } else if (mod === 'backup_restore') {
      adminRec[mod] = ['view', 'create', 'export', 'restore'];
    } else if (mod === 'system_config') {
      adminRec[mod] = ['view', 'edit', 'configure', 'export', 'restore'];
    } else {
      adminRec[mod] = fullActions();
    }
  }

  const editorInChiefRec = emptyRoleRecord();
  editorInChiefRec.overview = ['view'];
  editorInChiefRec.website_content = ['view', 'create', 'edit', 'publish', 'schedule', 'approve'];
  editorInChiefRec.page_builder = ['view', 'edit', 'publish', 'schedule'];
  editorInChiefRec.design_theme = ['view'];
  editorInChiefRec.navigation = ['view', 'edit'];
  editorInChiefRec.media_library = ['view', 'create', 'edit', 'delete'];
  editorInChiefRec.cms_articles = ['view', 'create', 'edit', 'delete', 'publish', 'schedule', 'approve', 'export'];
  editorInChiefRec.automated_newsroom = ['view', 'create', 'edit', 'publish', 'schedule', 'approve', 'configure'];
  editorInChiefRec.gold_publishing = ['view', 'create', 'edit', 'publish', 'schedule', 'approve', 'configure'];
  editorInChiefRec.seo = ['view', 'edit', 'publish'];
  editorInChiefRec.translations = ['view', 'create', 'edit', 'approve', 'publish'];
  editorInChiefRec.notifications = ['view', 'create'];
  editorInChiefRec.analytics = ['view', 'export'];
  editorInChiefRec.audit_logs = ['view'];
  editorInChiefRec.al_sagha = ['view', 'edit', 'approve', 'publish'];

  const editorRec = emptyRoleRecord();
  editorRec.overview = ['view'];
  editorRec.website_content = ['view', 'create', 'edit', 'approve'];
  editorRec.page_builder = ['view', 'edit'];
  editorRec.media_library = ['view', 'create', 'edit'];
  editorRec.cms_articles = ['view', 'create', 'edit', 'approve', 'schedule'];
  editorRec.automated_newsroom = ['view', 'edit', 'approve'];
  editorRec.gold_publishing = ['view', 'edit', 'approve'];
  editorRec.seo = ['view', 'edit'];
  editorRec.translations = ['view', 'create', 'edit'];

  const journalistRec = emptyRoleRecord();
  journalistRec.overview = ['view'];
  journalistRec.media_library = ['view', 'create'];
  journalistRec.cms_articles = ['view', 'create', 'edit'];
  journalistRec.automated_newsroom = ['view', 'create'];
  journalistRec.gold_publishing = ['view'];
  journalistRec.translations = ['view', 'create'];

  const seoManagerRec = emptyRoleRecord();
  seoManagerRec.overview = ['view'];
  seoManagerRec.seo = ['view', 'create', 'edit', 'publish', 'configure', 'export'];
  seoManagerRec.cms_articles = ['view', 'edit'];
  seoManagerRec.website_content = ['view', 'edit'];
  seoManagerRec.page_builder = ['view', 'edit'];
  seoManagerRec.navigation = ['view', 'edit'];
  seoManagerRec.media_library = ['view', 'edit'];
  seoManagerRec.translations = ['view', 'edit'];
  seoManagerRec.analytics = ['view', 'export'];

  const marketingManagerRec = emptyRoleRecord();
  marketingManagerRec.overview = ['view'];
  marketingManagerRec.ads = ['view', 'create', 'edit', 'delete', 'publish', 'schedule', 'configure'];
  marketingManagerRec.notifications = ['view', 'create', 'edit', 'publish', 'schedule'];
  marketingManagerRec.app_downloads = ['view', 'edit', 'configure'];
  marketingManagerRec.affiliate = ['view', 'export'];
  marketingManagerRec.website_content = ['view', 'edit'];
  marketingManagerRec.analytics = ['view', 'export'];
  marketingManagerRec.cms_articles = ['view'];

  const affiliateManagerRec = emptyRoleRecord();
  affiliateManagerRec.overview = ['view'];
  affiliateManagerRec.affiliate = ['view', 'create', 'edit', 'approve', 'configure', 'export'];
  affiliateManagerRec.users = ['view'];
  affiliateManagerRec.memberships = ['view'];
  affiliateManagerRec.analytics = ['view', 'export'];

  const supportRec = emptyRoleRecord();
  supportRec.overview = ['view'];
  supportRec.users = ['view', 'edit'];
  supportRec.memberships = ['view'];
  supportRec.payments = ['view'];
  supportRec.notifications = ['view', 'create'];
  supportRec.app_downloads = ['view'];
  supportRec.audit_logs = ['view'];
  supportRec.al_sagha = ['view', 'approve'];

  const analystRec = emptyRoleRecord();
  analystRec.overview = ['view'];
  analystRec.signals = ['view', 'create', 'edit', 'configure', 'export'];
  analystRec.chart_analyst = ['view', 'configure', 'export'];
  analystRec.market_providers = ['view'];
  analystRec.analytics = ['view', 'export'];
  analystRec.cms_articles = ['view'];

  const auditorRec = emptyRoleRecord();
  auditorRec.overview = ['view'];
  auditorRec.website_content = ['view'];
  auditorRec.page_builder = ['view'];
  auditorRec.design_theme = ['view'];
  auditorRec.navigation = ['view'];
  auditorRec.media_library = ['view'];
  auditorRec.cms_articles = ['view', 'export'];
  auditorRec.automated_newsroom = ['view'];
  auditorRec.gold_publishing = ['view'];
  auditorRec.seo = ['view', 'export'];
  auditorRec.translations = ['view', 'export'];
  auditorRec.users = ['view', 'export'];
  auditorRec.memberships = ['view', 'export'];
  auditorRec.payments = ['view', 'export'];
  auditorRec.affiliate = ['view', 'export'];
  auditorRec.signals = ['view', 'export'];
  auditorRec.chart_analyst = ['view', 'export'];
  auditorRec.market_providers = ['view'];
  auditorRec.notifications = ['view'];
  auditorRec.app_downloads = ['view'];
  auditorRec.ads = ['view'];
  auditorRec.analytics = ['view', 'export'];
  auditorRec.system_config = ['view'];
  auditorRec.audit_logs = ['view', 'export'];
  auditorRec.backup_restore = ['view'];
  auditorRec.roles_permissions = ['view'];
  auditorRec.al_sagha = ['view', 'export'];

  return {
    'Super Admin': superAdminRec,
    Admin: adminRec,
    'Editor-in-Chief': editorInChiefRec,
    Editor: editorRec,
    Journalist: journalistRec,
    'SEO Manager': seoManagerRec,
    'Marketing Manager': marketingManagerRec,
    'Affiliate Manager': affiliateManagerRec,
    'Customer Support': supportRec,
    Analyst: analystRec,
    'Read-only Auditor': auditorRec,
  };
}

function sanitizeActionsList(actions: PermissionAction[]): PermissionAction[] {
  const validSet = new Set<PermissionAction>(ALL_PERMISSION_ACTIONS);
  const unique = new Set<PermissionAction>();
  if (Array.isArray(actions)) {
    for (const a of actions) {
      if (validSet.has(a)) {
        unique.add(a);
      }
    }
  }
  return Array.from(unique);
}

function normalizeMatrix(raw: unknown): RolePermissionsMatrix {
  const defaults = buildDefaultMatrix();
  if (!raw || typeof raw !== 'object') return defaults;

  const rawObj = raw as Record<string, Record<string, unknown>>;
  const result = {} as RolePermissionsMatrix;

  for (const role of ALL_ADMIN_ROLES) {
    const roleSource = rawObj[role];
    const roleTarget = {} as Record<AdminModuleId, PermissionAction[]>;

    for (const mod of ALL_ADMIN_MODULES) {
      if (role === 'Super Admin') {
        roleTarget[mod] = [...ALL_PERMISSION_ACTIONS];
        continue;
      }

      const persisted = roleSource && Array.isArray(roleSource[mod])
        ? sanitizeActionsList(roleSource[mod] as PermissionAction[])
        : [...defaults[role][mod]];

      if ((role === 'Editor' || role === 'Journalist') && EDITORIAL_FORBIDDEN_MODULES.has(mod)) {
        roleTarget[mod] = [];
      } else if (role === 'Read-only Auditor') {
        roleTarget[mod] = persisted.filter((a) => READONLY_AUDITOR_ACTIONS.has(a));
      } else {
        roleTarget[mod] = persisted;
      }
    }

    result[role] = roleTarget;
  }

  return result;
}

export function getRolePermissionsMatrix(): RolePermissionsMatrix {
  try {
    if (!fs.existsSync(PERMISSIONS_STORE_PATH)) {
      const defaults = buildDefaultMatrix();
      atomicWriteJson(PERMISSIONS_STORE_PATH, defaults);
      return defaults;
    }
    const parsed = JSON.parse(fs.readFileSync(PERMISSIONS_STORE_PATH, 'utf-8'));
    return normalizeMatrix(parsed);
  } catch {
    const defaults = buildDefaultMatrix();
    try {
      atomicWriteJson(PERMISSIONS_STORE_PATH, defaults);
    } catch {
      // ignore disk failure on fallback read
    }
    return defaults;
  }
}

export function resolveUserRole(
  user: any,
  verifiedClaims?: { role?: string; admin?: boolean; superAdmin?: boolean } | null
): AdminRoleName | null {
  if (!user || typeof user !== 'object') return null;
  if (user.status && user.status !== 'active') return null;
  if (isBlockedLegacySeedUser(user)) return null;

  const email = String(user.email || '').trim().toLowerCase();

  // 1. Verified Owner allowlist via immutable Firebase UID + verified email check
  if (
    isOwnerAllowlistedIdentity({
      firebaseUid: user.firebaseUid,
      email,
      isEmailVerified: Boolean(user.isEmailVerified),
    })
  ) {
    return 'Super Admin';
  }

  // 2. Verified Firebase Custom Claims (cryptographically verified by verifyFirebaseIdToken)
  if (verifiedClaims?.superAdmin === true) {
    return 'Super Admin';
  }
  if (verifiedClaims?.admin === true) {
    return 'Admin';
  }

  const rawRole = String(verifiedClaims?.role || user.role || '').trim();
  if (!rawRole) return null;

  const norm = rawRole.toLowerCase().replace(/\s+/g, ' ');

  if (norm === 'user' || norm === 'member' || norm === 'visitor' || norm === 'gold member' || norm === 'royal member' || norm === 'affiliate' || norm === 'chat moderator') {
    return null;
  }

  switch (norm) {
    case 'super admin':
    case 'super_admin':
    case 'superadmin':
      return 'Super Admin';
    case 'admin':
      return 'Admin';
    case 'editor-in-chief':
    case 'editor_in_chief':
    case 'editor in chief':
    case 'chief editor':
      return 'Editor-in-Chief';
    case 'editor':
    case 'content editor':
    case 'publisher':
    case 'moderator':
      return 'Editor';
    case 'journalist':
    case 'writer':
    case 'reporter':
      return 'Journalist';
    case 'seo manager':
    case 'seo_manager':
    case 'seo':
      return 'SEO Manager';
    case 'marketing manager':
    case 'marketing_manager':
    case 'marketing':
      return 'Marketing Manager';
    case 'affiliate manager':
    case 'affiliate_manager':
      return 'Affiliate Manager';
    case 'customer support':
    case 'customer_support':
    case 'support agent':
    case 'support':
      return 'Customer Support';
    case 'analyst':
      return 'Analyst';
    case 'read-only auditor':
    case 'read_only_auditor':
    case 'readonly auditor':
    case 'auditor':
      return 'Read-only Auditor';
    default:
      return null;
  }
}

export function hasPermission(
  role: AdminRoleName | null | undefined,
  module: AdminModuleId,
  action: PermissionAction
): boolean {
  if (!role || !ALL_ADMIN_ROLES.includes(role)) return false;
  if (!ALL_ADMIN_MODULES.includes(module)) return false;
  if (!ALL_PERMISSION_ACTIONS.includes(action)) return false;

  if (role === 'Super Admin') {
    return true;
  }

  if ((role === 'Editor' || role === 'Journalist') && EDITORIAL_FORBIDDEN_MODULES.has(module)) {
    return false;
  }

  if (role === 'Read-only Auditor' && !READONLY_AUDITOR_ACTIONS.has(action)) {
    return false;
  }

  const matrix = getRolePermissionsMatrix();
  const allowedActions = matrix[role]?.[module];
  return Array.isArray(allowedActions) && allowedActions.includes(action);
}

function resolveActorRoleByEmail(actorEmail: string): AdminRoleName | null {
  const cleanEmail = String(actorEmail || '').trim().toLowerCase();
  if (!cleanEmail) return null;
  const userRecord = serverAuthService.getUserByEmailOrUsername(cleanEmail);
  if (userRecord) {
    return resolveUserRole(userRecord);
  }
  return null;
}

export function updateRolePermissions(
  role: AdminRoleName,
  module: AdminModuleId,
  actions: PermissionAction[],
  actorEmail: string
): { success: boolean; role: AdminRoleName; module: AdminModuleId; actions: PermissionAction[]; matrix: RolePermissionsMatrix } {
  const cleanActorEmail = String(actorEmail || 'unknown').trim().toLowerCase();

  if (!ALL_ADMIN_ROLES.includes(role)) {
    throw new RbacPolicyError(`الدور الإداري غير معروف: ${String(role)}`, 400);
  }
  if (!ALL_ADMIN_MODULES.includes(module)) {
    throw new RbacPolicyError(`الوحدة الإدارية غير معروفة: ${String(module)}`, 400);
  }

  const cleanActions = sanitizeActionsList(actions);

  if (role === 'Super Admin') {
    appendAuditLog({
      actorId: cleanActorEmail,
      actorEmail: cleanActorEmail,
      actorRole: resolveActorRoleByEmail(cleanActorEmail) || 'Unknown',
      module: 'roles_permissions',
      action: 'update_role_permissions',
      targetId: `${role}:${module}`,
      newValue: { role, module, actions: cleanActions },
      reason: 'Attempted to modify/weaken Super Admin permissions',
      status: 'denied',
    });
    throw new RbacPolicyError('لا يمكن تعديل أو إضعاف صلاحيات Super Admin.', 403);
  }

  if ((role === 'Editor' || role === 'Journalist') && EDITORIAL_FORBIDDEN_MODULES.has(module) && cleanActions.length > 0) {
    appendAuditLog({
      actorId: cleanActorEmail,
      actorEmail: cleanActorEmail,
      actorRole: resolveActorRoleByEmail(cleanActorEmail) || 'Unknown',
      module: 'roles_permissions',
      action: 'update_role_permissions',
      targetId: `${role}:${module}`,
      newValue: { role, module, actions: cleanActions },
      reason: `Forbidden sensitive module grant for ${role} on ${module}`,
      status: 'denied',
    });
    throw new RbacPolicyError(`غير مسموح بمنح دور ${role} أي صلاحيات على الوحدة الحساسة ${module}.`, 403);
  }

  if (role === 'Read-only Auditor' && cleanActions.some((a) => !READONLY_AUDITOR_ACTIONS.has(a))) {
    appendAuditLog({
      actorId: cleanActorEmail,
      actorEmail: cleanActorEmail,
      actorRole: resolveActorRoleByEmail(cleanActorEmail) || 'Unknown',
      module: 'roles_permissions',
      action: 'update_role_permissions',
      targetId: `${role}:${module}`,
      newValue: { role, module, actions: cleanActions },
      reason: 'Read-only Auditor cannot hold mutation permissions',
      status: 'denied',
    });
    throw new RbacPolicyError('دور Read-only Auditor يقتصر على العرض والتصدير فقط ولا يقبل صلاحيات التعديل.', 403);
  }

  const actorRole = resolveActorRoleByEmail(cleanActorEmail);
  const isTargetNonAdmin = (role as string) !== 'Super Admin' && role !== 'Admin';

  if (SENSITIVE_ADMIN_MODULES.has(module) && isTargetNonAdmin && cleanActions.length > 0) {
    if (actorRole !== 'Super Admin') {
      appendAuditLog({
        actorId: cleanActorEmail,
        actorEmail: cleanActorEmail,
        actorRole: actorRole || 'Unauthorized',
        module: 'roles_permissions',
        action: 'update_role_permissions',
        targetId: `${role}:${module}`,
        newValue: { role, module, actions: cleanActions },
        reason: `Unauthorized grant on sensitive module ${module} to non-admin role ${role}`,
        status: 'denied',
      });
      throw new RbacPolicyError(
        `غير مصرح بمنح صلاحيات ${module} للأدوار غير الإدارية إلا بواسطة Super Admin.`,
        403
      );
    }
    if (cleanActions.some((a) => a !== 'view')) {
      appendAuditLog({
        actorId: cleanActorEmail,
        actorEmail: cleanActorEmail,
        actorRole: actorRole || 'Unknown',
        module: 'roles_permissions',
        action: 'update_role_permissions',
        targetId: `${role}:${module}`,
        newValue: { role, module, actions: cleanActions },
        reason: `Mutation grant on sensitive module ${module} rejected for non-admin role ${role}`,
        status: 'denied',
      });
      throw new RbacPolicyError(
        `لا يمكن منح صلاحيات التعديل أو التكوين في ${module} لدور غير إداري (${role}).`,
        403
      );
    }
  }

  const matrix = getRolePermissionsMatrix();
  const previousActions = [...(matrix[role]?.[module] || [])];
  matrix[role][module] = cleanActions;

  atomicWriteJson(PERMISSIONS_STORE_PATH, matrix);

  appendAuditLog({
    actorId: cleanActorEmail,
    actorEmail: cleanActorEmail,
    actorRole: actorRole || 'Admin',
    module: 'roles_permissions',
    action: 'update_role_permissions',
    targetId: `${role}:${module}`,
    previousValue: { role, module, actions: previousActions },
    newValue: { role, module, actions: cleanActions },
    reason: 'Role permission matrix updated',
    status: 'success',
  });

  return {
    success: true,
    role,
    module,
    actions: cleanActions,
    matrix,
  };
}

function extractBearerOrQueryToken(req: Request): string | null {
  const authHeader = req.headers.authorization || req.headers['x-auth-token'];
  if (typeof authHeader === 'string' && authHeader.trim()) {
    const trimmed = authHeader.trim();
    if (trimmed.toLowerCase().startsWith('bearer ')) {
      return trimmed.slice(7).trim();
    }
    return trimmed;
  }
  return null;
}

function isBlockedLegacySeedUser(user: any): boolean {
  const { uid: ownerUid } = getOwnerAllowlist();
  return Boolean(
    ownerUid &&
      !process.env.ADMIN_INITIAL_PASSWORD &&
      (user?.id === 'usr_admin_community_001' || user?.id === 'usr_superadmin_001') &&
      !user?.firebaseUid
  );
}

export function requirePermission(
  module: AdminModuleId,
  action: PermissionAction,
  opts?: { requireConfirmHeader?: boolean }
) {
  return (req: Request, res: Response, next: NextFunction) => {
    const trustProxy = process.env.TRUST_PROXY === 'true';
    const fwd = trustProxy ? req.headers['x-forwarded-for'] : undefined;
    const clientIp = (
      Array.isArray(fwd)
        ? fwd[0]
        : typeof fwd === 'string'
        ? fwd.split(',')[0]
        : req.ip || req.socket?.remoteAddress || 'unknown'
    ).trim();

    const token = extractBearerOrQueryToken(req);
    const hmacPayload = token ? verifyAuthToken(token) : null;
    const authenticatedUserId = hmacPayload?.userId || req.user?.userId || null;

    if (!token || !authenticatedUserId) {
      logAuthDiagnostic({
        event: 'token_expired_or_invalid',
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: 401,
        authSource: token ? 'none' : 'none',
        ip: clientIp,
        reason: token ? 'invalid_or_expired_token' : 'missing_bearer_token',
      });
      return res.status(401).json({
        success: false,
        error: token
          ? 'رمز الجلسة غير صالح أو منتهي الصلاحية.'
          : 'رمز المصادقة مفقود (Authentication Required).',
      });
    }

    const liveUser = serverAuthService.getUserById(authenticatedUserId);
    if (!liveUser) {
      logAuthDiagnostic({
        event: 'token_expired_or_invalid',
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: 401,
        authSource: hmacPayload ? 'hmac_token' : req.authSource || 'firebase_id_token',
        userId: authenticatedUserId,
        ip: clientIp,
        reason: 'user_not_found_on_server',
      });
      return res.status(401).json({
        success: false,
        error: 'الحساب غير موجود على الخادم.',
      });
    }

    const userAgent =
      typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;

    if (liveUser.status !== 'active' || isBlockedLegacySeedUser(liveUser)) {
      logAuthDiagnostic({
        event: 'rbac_denied',
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: 403,
        authSource: hmacPayload ? 'hmac_token' : req.authSource || 'firebase_id_token',
        userId: liveUser.id,
        firebaseUid: liveUser.firebaseUid,
        role: String(liveUser.role || 'Unknown'),
        ip: clientIp,
        reason: `inactive_or_blocked_seed:${liveUser.status}`,
      });
      appendAuditLog({
        actorId: liveUser.id,
        actorEmail: liveUser.email,
        actorRole: String(liveUser.role || 'Unknown'),
        module,
        action,
        reason: `Account inactive or blocked legacy seed (${liveUser.status})`,
        ip: clientIp,
        userAgent,
        status: 'denied',
      });
      return res.status(403).json({
        success: false,
        error: 'هذا الحساب غير نشط أو محظور من العمليات الإدارية.',
      });
    }

    const resolvedRole = resolveUserRole(liveUser, req.fbCustomClaims || null);
    if (!resolvedRole || !hasPermission(resolvedRole, module, action)) {
      logAuthDiagnostic({
        event: 'rbac_denied',
        method: req.method,
        path: req.originalUrl || req.path,
        statusCode: 403,
        authSource: hmacPayload ? 'hmac_token' : req.authSource || 'firebase_id_token',
        userId: liveUser.id,
        firebaseUid: liveUser.firebaseUid,
        role: resolvedRole || String(liveUser.role || 'User'),
        ip: clientIp,
        reason: `permission_denied:${module}:${action}`,
      });
      appendAuditLog({
        actorId: liveUser.id,
        actorEmail: liveUser.email,
        actorRole: resolvedRole || String(liveUser.role || 'User'),
        module,
        action,
        reason: `Permission denied for role=${resolvedRole || 'null'} on ${module}:${action}`,
        ip: clientIp,
        userAgent,
        status: 'denied',
      });
      return res.status(403).json({
        success: false,
        error: `غير مصرح لك بتنفيذ الإجراء (${action}) في وحدة (${module}).`,
      });
    }

    if (opts?.requireConfirmHeader && req.headers['x-admin-confirm'] !== 'CONFIRM') {
      return res.status(400).json({
        success: false,
        requiresConfirmation: true,
        error: 'هذه العملية تتطلب تأكيداً صريحاً (X-Admin-Confirm: CONFIRM).',
      });
    }

    req.user = {
      userId: liveUser.id,
      email: liveUser.email.toLowerCase(),
      role: liveUser.role,
      membershipPlan: liveUser.membershipPlan || 'Free',
      exp: hmacPayload?.exp || req.user?.exp || Date.now() + 3600_000,
    };
    req.adminActor = {
      userId: liveUser.id,
      email: liveUser.email.toLowerCase(),
      role: resolvedRole,
    };

    return next();
  };
}

/**
 * Strict Super Admin-only guard for sensitive integrations (e.g., Search Console Service Account / secrets diagnostics).
 */
export function requireSuperAdmin(opts?: { requireConfirmHeader?: boolean }) {
  return (req: Request, res: Response, next: NextFunction) => {
    const token = extractBearerOrQueryToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        error: 'رمز المصادقة مفقود (Authentication Required).',
      });
    }

    const payload = verifyAuthToken(token);
    if (!payload || !payload.userId) {
      return res.status(401).json({
        success: false,
        error: 'رمز الجلسة غير صالح أو منتهي الصلاحية.',
      });
    }

    const liveUser = serverAuthService.getUserById(payload.userId);
    if (!liveUser) {
      return res.status(401).json({
        success: false,
        error: 'الحساب غير موجود على الخادم.',
      });
    }

    const trustProxySuper = process.env.TRUST_PROXY === 'true';
    const fwdSuper = trustProxySuper ? req.headers['x-forwarded-for'] : undefined;
    const clientIp = (
      Array.isArray(fwdSuper)
        ? fwdSuper[0]
        : typeof fwdSuper === 'string'
        ? fwdSuper.split(',')[0]
        : req.ip || req.socket?.remoteAddress || 'unknown'
    ).trim();
    const userAgent = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined;

    if (liveUser.status !== 'active' || isBlockedLegacySeedUser(liveUser)) {
      appendAuditLog({
        actorId: liveUser.id,
        actorEmail: liveUser.email,
        actorRole: String(liveUser.role || 'Unknown'),
        module: 'seo',
        action: 'super_admin_guard',
        reason: `Inactive or blocked legacy seed account (${liveUser.status})`,
        ip: clientIp,
        userAgent,
        status: 'denied',
      });
      return res.status(403).json({
        success: false,
        error: 'هذا الحساب غير نشط أو محظور من الوصول إلى إعدادات Super Admin.',
      });
    }

    const resolvedRole = resolveUserRole(liveUser);
    if (resolvedRole !== 'Super Admin') {
      appendAuditLog({
        actorId: liveUser.id,
        actorEmail: liveUser.email,
        actorRole: resolvedRole || String(liveUser.role || 'User'),
        module: 'seo',
        action: 'super_admin_guard',
        reason: `Super Admin required; denied role=${resolvedRole || 'null'}`,
        ip: clientIp,
        userAgent,
        status: 'denied',
      });
      return res.status(403).json({
        success: false,
        error: 'يتطلب هذا الإجراء صلاحية Super Admin حصرياً.',
      });
    }

    if (opts?.requireConfirmHeader && req.headers['x-admin-confirm'] !== 'CONFIRM') {
      return res.status(400).json({
        success: false,
        requiresConfirmation: true,
        error: 'هذه العملية تتطلب تأكيداً صريحاً (X-Admin-Confirm: CONFIRM).',
      });
    }

    req.user = {
      userId: liveUser.id,
      email: liveUser.email.toLowerCase(),
      role: liveUser.role,
      membershipPlan: liveUser.membershipPlan || 'Free',
      exp: payload.exp,
    };
    req.adminActor = {
      userId: liveUser.id,
      email: liveUser.email.toLowerCase(),
      role: resolvedRole,
    };

    return next();
  };
}
