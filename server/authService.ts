import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import dotenv from 'dotenv';
import { UserProfile, UserRole } from '../src/types/dashboard';
import { resolveServerNewAccountLanguage } from '../src/services/languagePreference';

dotenv.config({ path: path.join(process.cwd(), '.env') });
dotenv.config({ path: path.join(process.cwd(), '.env.local'), override: false });

export interface ServerUserRecord extends UserProfile {
  passwordHash: string;
  salt: string;
}

export interface AuthTokenPayload {
  userId: string;
  username?: string;
  email: string;
  role: UserRole;
  membershipPlan: string;
  exp: number;
}

// 1. Secret Key Management (Stable across process lifecycles)
const SECRET_KEY_PATH = path.join(process.cwd(), 'src', 'data', '.server_secret');
function getOrCreateServerSecret(): string {
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.trim().length >= 16) {
    return process.env.JWT_SECRET.trim();
  }
  try {
    if (fs.existsSync(SECRET_KEY_PATH)) {
      const secret = fs.readFileSync(SECRET_KEY_PATH, 'utf-8').trim();
      if (secret.length >= 32) return secret;
    }
    const newSecret = crypto.randomBytes(32).toString('hex');
    const dir = path.dirname(SECRET_KEY_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(SECRET_KEY_PATH, newSecret, { encoding: 'utf-8', mode: 0o600 });
    return newSecret;
  } catch (e) {
    console.error(
      '🚨 [SECURITY CRITICAL]: JWT_SECRET env missing and .server_secret unwritable — generating ephemeral CSPRNG secret for this process.'
    );
    return crypto.randomBytes(32).toString('hex');
  }
}
const SERVER_SECRET = getOrCreateServerSecret();

// 2. Cryptographic Password Hashing (PBKDF2-SHA512)
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  try {
    const { hash } = hashPassword(password, salt);
    const hashBuffer = Buffer.from(hash, 'hex');
    const storedBuffer = Buffer.from(storedHash, 'hex');
    if (hashBuffer.length !== storedBuffer.length) return false;
    return crypto.timingSafeEqual(hashBuffer, storedBuffer);
  } catch (e) {
    return false;
  }
}

export function validateInitialPassword(rawPassword: unknown): { valid: boolean; error?: string } {
  if (typeof rawPassword !== 'string' || rawPassword.trim().length === 0) {
    return { valid: false, error: 'كلمة المرور مطلوبة ولا يمكن تركها فارغة.' };
  }
  if (rawPassword.trim().length < 8) {
    return { valid: false, error: 'كلمة المرور يجب ألا تقل عن 8 خانات غير فارغة.' };
  }
  if (rawPassword.length > 128) {
    return { valid: false, error: 'كلمة المرور طويلة جداً (الحد الأقصى 128 خانة).' };
  }
  return { valid: true };
}

// 3. Stateless Cryptographic Session Tokens (HMAC-SHA256)
export function generateAuthToken(user: UserProfile, expiresInDays = 7): string {
  const payload: AuthTokenPayload = {
    userId: user.id,
    email: user.email.toLowerCase(),
    role: user.role,
    membershipPlan: user.membershipPlan || 'Free',
    exp: Date.now() + expiresInDays * 24 * 60 * 60 * 1000,
  };
  const headerBase64 = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payloadBase64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SERVER_SECRET)
    .update(`${headerBase64}.${payloadBase64}`)
    .digest('base64url');
  return `${headerBase64}.${payloadBase64}.${signature}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.trim().split('.');
  if (parts.length !== 3) return null;
  const [headerBase64, payloadBase64, signature] = parts;

  const expectedSignature = crypto
    .createHmac('sha256', SERVER_SECRET)
    .update(`${headerBase64}.${payloadBase64}`)
    .digest('base64url');

  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expectedSignature);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const payload: AuthTokenPayload = JSON.parse(Buffer.from(payloadBase64, 'base64url').toString('utf-8'));
    if (!payload.exp || Date.now() > payload.exp) {
      return null;
    }
    return payload;
  } catch (e) {
    return null;
  }
}

// 4. Server-Side User Storage & Management
const USERS_DB_PATH = path.join(process.cwd(), 'src', 'data', 'users_store.json');

function loadUsersFromDisk(): Record<string, ServerUserRecord> {
  try {
    if (fs.existsSync(USERS_DB_PATH)) {
      const content = fs.readFileSync(USERS_DB_PATH, 'utf-8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch (e) {
    console.error('Error reading users store from disk:', e);
  }
  return {};
}

function saveUsersToDisk(users: Record<string, ServerUserRecord>): void {
  const dir = path.dirname(USERS_DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const serialized = JSON.stringify(users, null, 2);
  const tempPath = `${USERS_DB_PATH}.tmp_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
  try {
    fs.writeFileSync(tempPath, serialized, { encoding: 'utf-8', mode: 0o600 });
    try {
      fs.renameSync(tempPath, USERS_DB_PATH);
    } catch (renameErr: any) {
      // Windows EPERM/EBUSY fallback: direct write + remove temp file so edits are never silently lost
      fs.writeFileSync(USERS_DB_PATH, serialized, { encoding: 'utf-8', mode: 0o600 });
      try {
        if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
      } catch {}
      console.warn('[authService] Atomic rename fallback used for users_store.json:', renameErr?.code || renameErr?.message);
    }
  } catch (e) {
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {}
    console.error('Error saving users store to disk:', e);
    throw e;
  }
}

let activeUsersStore = loadUsersFromDisk();

function createServerUserRecord(base: Partial<ServerUserRecord> & {
  id: string;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  membershipPlan: string;
  passwordHash: string;
  salt: string;
}): ServerUserRecord {
  const now = new Date().toISOString();
  const langDefaults = resolveServerNewAccountLanguage({
    requestedLanguage: base.language,
    requestedExplicit: base.languageExplicit,
  });
  return {
    id: base.id,
    username: base.username,
    fullName: base.fullName,
    email: base.email,
    role: base.role,
    membershipPlan: base.membershipPlan,
    status: base.status || 'active',
    isEmailVerified: base.isEmailVerified !== undefined ? base.isEmailVerified : true,
    language: langDefaults.language,
    languagePreference: base.languagePreference || langDefaults.language,
    languageExplicit:
      base.languageExplicit !== undefined ? base.languageExplicit : langDefaults.languageExplicit,
    timezone: base.timezone || 'Asia/Riyadh',
    createdAt: base.createdAt || now,
    lastLoginAt: base.lastLoginAt || now,
    daysRemainingInSubscription: base.daysRemainingInSubscription ?? 3650,
    followersCount: base.followersCount ?? 0,
    followingCount: base.followingCount ?? 0,
    postsCount: base.postsCount ?? 0,
    commentsCount: base.commentsCount ?? 0,
    likesCount: base.likesCount ?? 0,
    profileCompletionPercentage: base.profileCompletionPercentage ?? 100,
    referralCode: base.referralCode || `GP-${base.username.toUpperCase()}`,
    coinsBalance: base.coinsBalance ?? 50,
    passwordHash: base.passwordHash,
    salt: base.salt,
    ...base,
  };
}

const DEFAULT_OWNER_EMAILS = ['ahmed.elgarhy10@gmail.com', 'drahmedelgarhy@gmail.com'];

export function getOwnerAllowlists(): { uid: string; email: string; emails: Set<string> } {
  const uid = (process.env.OWNER_FIREBASE_UID || '').trim();
  const envRaw = (process.env.OWNER_ADMIN_EMAIL || '').trim().toLowerCase();
  const list = envRaw
    ? envRaw
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean)
    : [];
  const emails = new Set<string>([...DEFAULT_OWNER_EMAILS, ...list]);
  return {
    uid,
    email: list[0] || DEFAULT_OWNER_EMAILS[0],
    emails,
  };
}

// Preserve backwards-compatible signature
export function getOwnerAllowlist(): { uid: string; email: string } {
  const { uid, email } = getOwnerAllowlists();
  return { uid, email };
}

// Initialize Seed Accounts securely on the server only when no Owner UID is configured and explicit env password exists
function ensureDefaultAccounts() {
  const { uid: ownerUid } = getOwnerAllowlist();
  let defaultAdminPass = process.env.ADMIN_INITIAL_PASSWORD;
  if (!defaultAdminPass) {
    // When Owner Firebase UID allowlist is active, do NOT create legacy fallback accounts with hardcoded passwords
    if (ownerUid) {
      return;
    }
    defaultAdminPass = crypto.randomBytes(24).toString('hex');
    console.warn('🚨 [SECURITY NOTICE]: ADMIN_INITIAL_PASSWORD is not set. A randomized one-time seed credential hash was generated without default passwords.');
  }

  let changed = false;

  // Seed Admin Account
  const adminId = 'usr_admin_community_001';
  if (!activeUsersStore[adminId]) {
    const { hash, salt } = hashPassword(defaultAdminPass);
    activeUsersStore[adminId] = createServerUserRecord({
      id: adminId,
      username: 'Admin',
      fullName: 'مدير المنصة (Admin)',
      email: 'admin@goldpulselive.com',
      role: 'Admin',
      membershipPlan: 'Admin',
      passwordHash: hash,
      salt: salt,
      coinsBalance: 50,
    });
    changed = true;
  }

  // Seed Super Admin Account
  const superAdminId = 'usr_superadmin_001';
  if (!activeUsersStore[superAdminId]) {
    const { hash, salt } = hashPassword(defaultAdminPass);
    activeUsersStore[superAdminId] = createServerUserRecord({
      id: superAdminId,
      username: 'superadmin',
      fullName: 'مدير الموقع Super Admin',
      email: 'superadmin@goldpulselive.com',
      role: 'Super Admin',
      membershipPlan: 'Super Admin',
      passwordHash: hash,
      salt: salt,
      coinsBalance: 100,
    });
    changed = true;
  }

  if (changed) {
    saveUsersToDisk(activeUsersStore);
  }
}

ensureDefaultAccounts();

export function isOwnerAllowlistedIdentity(params: {
  firebaseUid?: string | null;
  email?: string | null;
  isEmailVerified?: boolean;
}): boolean {
  const { uid, emails } = getOwnerAllowlists();
  const cleanEmail = (params.email || '').trim().toLowerCase();
  if (!cleanEmail || !emails.has(cleanEmail)) {
    return false;
  }
  if (!params.isEmailVerified) {
    return false;
  }
  if (!params.firebaseUid || !params.firebaseUid.trim()) {
    return false;
  }
  if (uid && params.firebaseUid.trim() !== uid) {
    return false;
  }
  return true;
}

export function isProtectedOwnerUser(user: Partial<ServerUserRecord> | null | undefined): boolean {
  if (!user) return false;
  const { uid, emails } = getOwnerAllowlists();
  const cleanEmail = (user.email || '').trim().toLowerCase();
  const emailMatch = Boolean(cleanEmail && emails.has(cleanEmail));
  if (!emailMatch) return false;
  if (!user.firebaseUid) return false;
  return uid ? user.firebaseUid.trim() === uid : true;
}

const NON_ADMIN_COMMUNITY_ROLES = new Set([
  'user',
  'member',
  'visitor',
  'gold member',
  'royal member',
  'affiliate',
  'chat moderator',
]);

const CONTROL_CENTER_ROLE_ALIASES = new Set([
  'super admin',
  'super_admin',
  'superadmin',
  'admin',
  'editor-in-chief',
  'editor_in_chief',
  'editor in chief',
  'chief editor',
  'editor',
  'content editor',
  'publisher',
  'moderator',
  'journalist',
  'writer',
  'reporter',
  'seo manager',
  'seo_manager',
  'seo',
  'marketing manager',
  'marketing_manager',
  'marketing',
  'affiliate manager',
  'affiliate_manager',
  'customer support',
  'customer_support',
  'support agent',
  'support',
  'analyst',
  'read-only auditor',
  'read_only_auditor',
  'readonly auditor',
  'auditor',
]);

export function isFullAdminRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  const norm = String(role).toLowerCase().trim().replace(/\s+/g, ' ');
  return (
    norm === 'admin' ||
    norm === 'super admin' ||
    norm === 'super_admin' ||
    norm === 'superadmin'
  );
}

export function isAdminRole(role?: UserRole | string | null): boolean {
  if (!role) return false;
  const norm = String(role).toLowerCase().trim().replace(/\s+/g, ' ');
  if (!norm || NON_ADMIN_COMMUNITY_ROLES.has(norm)) return false;
  if (CONTROL_CENTER_ROLE_ALIASES.has(norm)) return true;
  return norm.includes('مدير') || norm.includes('مشرف');
}

function passesAdminAccountSafetyChecks(
  user: Partial<ServerUserRecord> | Partial<UserProfile> | null | undefined
): boolean {
  if (!user) return false;
  if (user.status === 'suspended' || user.status === 'banned') return false;
  // Block unverified legacy seed accounts whenever real Owner Firebase UID allowlist is configured without explicit ADMIN_INITIAL_PASSWORD
  const { uid: ownerUid } = getOwnerAllowlist();
  if (
    ownerUid &&
    !process.env.ADMIN_INITIAL_PASSWORD &&
    (user.id === 'usr_admin_community_001' || user.id === 'usr_superadmin_001') &&
    !(user as any).firebaseUid
  ) {
    return false;
  }
  return true;
}

export function isControlCenterUser(
  user: Partial<ServerUserRecord> | Partial<UserProfile> | null | undefined
): boolean {
  if (!passesAdminAccountSafetyChecks(user) || !user) return false;
  if (isOwnerAllowlistedIdentity({
    firebaseUid: (user as any).firebaseUid,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
  })) {
    return true;
  }
  // Control Center shell access for all 11 RBAC admin/editorial roles (module actions enforced by requirePermission)
  return isAdminRole(user.role);
}

export function isAuthorizedAdminUser(user: Partial<ServerUserRecord> | Partial<UserProfile> | null | undefined): boolean {
  if (!passesAdminAccountSafetyChecks(user) || !user) return false;
  if (isOwnerAllowlistedIdentity({
    firebaseUid: (user as any).firebaseUid,
    email: user.email,
    isEmailVerified: user.isEmailVerified,
  })) {
    return true;
  }
  // Strict check on full admin role only (protects requireAdmin financial/user routes)
  return isFullAdminRole(user.role);
}

function reconcileOwnerAdminPrivileges(): void {
  const { uid } = getOwnerAllowlist();
  if (!uid) return;
  let changed = false;
  for (const user of Object.values(activeUsersStore)) {
    if (isOwnerAllowlistedIdentity({
      firebaseUid: user.firebaseUid,
      email: user.email,
      isEmailVerified: user.isEmailVerified,
    })) {
      if (user.role !== 'Super Admin' || user.status !== 'active') {
        user.role = 'Super Admin';
        user.status = 'active';
        changed = true;
      }
    }
  }
  if (changed) {
    saveUsersToDisk(activeUsersStore);
  }
}

reconcileOwnerAdminPrivileges();

export function sanitizeUser(user: ServerUserRecord): UserProfile & { isAdmin?: boolean; isOwner?: boolean; hasAdminAccess?: boolean } {
  const { passwordHash, salt, ...sanitized } = user;
  const isOwner = isProtectedOwnerUser(user);
  const isAdmin = isAuthorizedAdminUser(user);
  const hasAdminAccess = isControlCenterUser(user);
  return {
    ...sanitized,
    isAdmin,
    isOwner,
    hasAdminAccess,
  };
}

// 6. Public Server Auth Methods
export const serverAuthService = {
  getUserById(id: string): ServerUserRecord | null {
    return activeUsersStore[id] || null;
  },

  getUserByEmailOrUsername(identifier: string): ServerUserRecord | null {
    const key = identifier.toLowerCase().trim();
    const records = Object.values(activeUsersStore);
    return records.find(u => u.email.toLowerCase() === key || u.username.toLowerCase() === key) || null;
  },

  getUserByFirebaseUid(firebaseUid: string): ServerUserRecord | null {
    if (!firebaseUid) return null;
    const records = Object.values(activeUsersStore);
    return records.find((u) => u.firebaseUid === firebaseUid) || null;
  },

  getAllUsers(): UserProfile[] {
    return Object.values(activeUsersStore).map(sanitizeUser);
  },

  registerUser(params: {
    username: string;
    fullName: string;
    email: string;
    password: string;
    language?: string;
    languageExplicit?: boolean;
  }): { success: boolean; user?: UserProfile; token?: string; error?: string } {
    const cleanUsername = params.username.trim();
    const cleanEmail = params.email.toLowerCase().trim();
    const cleanFullName = params.fullName.trim();

    if (this.getUserByEmailOrUsername(cleanEmail) || this.getUserByEmailOrUsername(cleanUsername)) {
      return { success: false, error: 'البريد الإلكتروني أو اسم المستخدم مسجل مسبقاً.' };
    }

    const passCheck = validateInitialPassword(params.password);
    if (!passCheck.valid) {
      return { success: false, error: passCheck.error };
    }

    const userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const { hash, salt } = hashPassword(params.password);

    const langInfo = resolveServerNewAccountLanguage({
      requestedLanguage: params.language,
      requestedExplicit: params.languageExplicit,
    });
    const newUser: ServerUserRecord = createServerUserRecord({
      id: userId,
      username: cleanUsername,
      fullName: cleanFullName,
      email: cleanEmail,
      role: 'Member',
      membershipPlan: 'Free',
      status: 'active',
      isEmailVerified: true,
      language: langInfo.language,
      languageExplicit: langInfo.languageExplicit,
      coinsBalance: 5, // 5 tokens welcome balance
      daysRemainingInSubscription: 0,
      profileCompletionPercentage: 50,
      passwordHash: hash,
      salt: salt,
    });

    activeUsersStore[userId] = newUser;
    saveUsersToDisk(activeUsersStore);

    const token = generateAuthToken(newUser);
    return { success: true, user: sanitizeUser(newUser), token };
  },

  loginUser(identifier: string, password: string): { success: boolean; user?: UserProfile; token?: string; error?: string } {
    const user = this.getUserByEmailOrUsername(identifier);
    if (!user) {
      return { success: false, error: 'بيانات الدخول غير صحيحة. لا يوجد حساب مسجل بهذه البيانات.' };
    }

    if (user.status === 'banned' || user.status === 'suspended') {
      return { success: false, error: 'هذا الحساب موقوف حالياً. يرجى مراجعة الدعم الفني.' };
    }

    const isValid = verifyPassword(password, user.passwordHash, user.salt);
    if (!isValid) {
      return { success: false, error: 'كلمة المرور غير صحيحة.' };
    }

    user.lastLoginAt = new Date().toISOString();
    saveUsersToDisk(activeUsersStore);

    const token = generateAuthToken(user);
    return { success: true, user: sanitizeUser(user), token };
  },

  adminLogin(identifier: string, password: string): { success: boolean; user?: UserProfile; token?: string; error?: string } {
    const user = this.getUserByEmailOrUsername(identifier);
    if (!user || !isControlCenterUser(user)) {
      return { success: false, error: 'بيانات اعتماد المسؤول غير صحيحة أو الحساب ليس له صلاحيات إدارية.' };
    }

    const isValid = verifyPassword(password, user.passwordHash, user.salt);
    if (!isValid) {
      return { success: false, error: 'كلمة المرور غير صحيحة.' };
    }

    user.lastLoginAt = new Date().toISOString();
    saveUsersToDisk(activeUsersStore);

    const token = generateAuthToken(user);
    return { success: true, user: sanitizeUser(user), token };
  },

  verifyToken(token: string): AuthTokenPayload | null {
    return verifyAuthToken(token);
  },

  updateUser(userId: string, updates: Partial<ServerUserRecord>): UserProfile | null {
    const user = activeUsersStore[userId];
    if (!user) return null;

    const { passwordHash, salt, id, ...rawUpdates } = updates as any;
    const safeUpdates: Record<string, any> = {};
    for (const [k, v] of Object.entries(rawUpdates)) {
      if (v !== undefined) {
        safeUpdates[k] = v;
      }
    }

    if (isProtectedOwnerUser(user)) {
      safeUpdates.role = 'Super Admin';
      safeUpdates.status = 'active';
      delete safeUpdates.firebaseUid;
      delete safeUpdates.email;
    }

    safeUpdates.updatedAt = new Date().toISOString();
    const prevSnapshot = { ...user };
    Object.assign(user, safeUpdates);
    try {
      saveUsersToDisk(activeUsersStore);
    } catch (err) {
      Object.assign(user, prevSnapshot);
      throw err;
    }
    return sanitizeUser(user);
  },

  deleteUser(userId: string): boolean {
    const user = activeUsersStore[userId];
    if (!user) return false;
    if (isProtectedOwnerUser(user) || userId === 'usr_superadmin_001') {
      throw new Error('لا يمكن حذف حساب المالك الرئيسي للنظام');
    }
    delete activeUsersStore[userId];
    saveUsersToDisk(activeUsersStore);
    return true;
  },

  createUserByAdmin(data: {
    username: string;
    fullName: string;
    email: string;
    password?: unknown;
    role?: UserRole;
    membershipPlan?: string;
    daysRemainingInSubscription?: number;
    status?: 'active' | 'pending_verification' | 'suspended' | 'banned';
    coinsBalance?: number;
  }): { success: boolean; user?: UserProfile; error?: string } {
    if (!data || typeof data !== 'object') {
      return { success: false, error: 'بيانات إنشاء الحساب غير صالحة.' };
    }

    const cleanUsername = String(data.username || '').trim();
    const cleanEmail = String(data.email || '').toLowerCase().trim();
    const cleanFullName = String(data.fullName || '').trim();

    if (!cleanUsername || !cleanEmail || !cleanFullName) {
      return { success: false, error: 'الاسم بالكامل واسم المستخدم والبريد الإلكتروني مطلوبة.' };
    }

    const passCheck = validateInitialPassword(data.password);
    if (!passCheck.valid) {
      return { success: false, error: passCheck.error };
    }

    if (this.getUserByEmailOrUsername(cleanEmail) || this.getUserByEmailOrUsername(cleanUsername)) {
      return { success: false, error: 'البريد الإلكتروني أو اسم المستخدم مسجل مسبقاً.' };
    }

    const { hash, salt } = hashPassword(String(data.password));
    const userId = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;

    const newUser: ServerUserRecord = createServerUserRecord({
      id: userId,
      username: cleanUsername,
      fullName: cleanFullName,
      email: cleanEmail,
      role: data.role || 'Member',
      membershipPlan: data.membershipPlan || 'Free',
      status: data.status || 'active',
      isEmailVerified: true,
      coinsBalance: data.coinsBalance ?? 5,
      daysRemainingInSubscription: data.daysRemainingInSubscription ?? 30,
      passwordHash: hash,
      salt: salt,
    });

    activeUsersStore[userId] = newUser;
    saveUsersToDisk(activeUsersStore);
    return { success: true, user: sanitizeUser(newUser) };
  },

  syncFirebaseUser(verified: {
    uid: string;
    email?: string;
    emailVerified: boolean;
    name?: string;
    picture?: string;
    phoneNumber?: string;
    signInProvider?: string;
    customClaims?: {
      role?: string;
      admin?: boolean;
      superAdmin?: boolean;
    };
  }, meta?: { username?: string; fullName?: string }): { success: boolean; user?: UserProfile; token?: string; error?: string } {
    const cleanEmail = verified.email ? verified.email.toLowerCase().trim() : '';
    const records = Object.values(activeUsersStore);

    let existing = records.find((u) => u.firebaseUid === verified.uid);
    if (!existing && cleanEmail && verified.emailVerified) {
      existing = records.find((u) => u.email.toLowerCase() === cleanEmail);
    }

    if (existing) {
      if (existing.status === 'banned' || existing.status === 'suspended') {
        return { success: false, error: 'هذا الحساب موقوف حالياً. يرجى مراجعة الدعم الفني.' };
      }

      let changed = false;
      const nextProvider = verified.signInProvider || existing.authProvider || 'firebase';
      const nextVerified = Boolean(existing.isEmailVerified || verified.emailVerified);

      if (existing.firebaseUid !== verified.uid) {
        existing.firebaseUid = verified.uid;
        changed = true;
      }
      if (existing.authProvider !== nextProvider) {
        existing.authProvider = nextProvider;
        changed = true;
      }
      if (existing.isEmailVerified !== nextVerified) {
        existing.isEmailVerified = nextVerified;
        changed = true;
      }
      if (verified.phoneNumber && !existing.phone) {
        existing.phone = verified.phoneNumber;
        existing.isPhoneVerified = true;
        changed = true;
      }
      if (verified.picture && !existing.avatarUrl && !existing.avatar_url && !(existing as any).avatarRemovedByUser) {
        existing.avatarUrl = verified.picture;
        existing.avatar_url = verified.picture;
        changed = true;
      }
      if (meta?.fullName && (!existing.fullName || existing.fullName === existing.username)) {
        existing.fullName = meta.fullName.trim();
        changed = true;
      }

      const ownerAllowed = isOwnerAllowlistedIdentity({
        firebaseUid: verified.uid,
        email: existing.email,
        isEmailVerified: nextVerified,
      });
      const claimSuperAdmin =
        verified.customClaims?.superAdmin === true ||
        verified.customClaims?.role === 'Super Admin';
      const claimAdmin = verified.customClaims?.admin === true;

      if (ownerAllowed || claimSuperAdmin) {
        if (existing.role !== 'Super Admin' || existing.status !== 'active') {
          existing.role = 'Super Admin';
          existing.status = 'active';
          changed = true;
        }
      } else if (claimAdmin && !isFullAdminRole(existing.role)) {
        existing.role = 'Admin';
        existing.status = 'active';
        changed = true;
      }

      const lastLoginMs = existing.lastLoginAt ? Date.parse(existing.lastLoginAt) : 0;
      const nowMs = Date.now();
      if (changed || !Number.isFinite(lastLoginMs) || nowMs - lastLoginMs >= 60_000) {
        existing.lastLoginAt = new Date(nowMs).toISOString();
        saveUsersToDisk(activeUsersStore);
      }

      const token = generateAuthToken(existing);
      return { success: true, user: sanitizeUser(existing), token };
    }

    const baseNameRaw = (
      meta?.username ||
      (cleanEmail ? cleanEmail.split('@')[0] : '') ||
      `gp_${verified.uid.slice(0, 8)}`
    )
      .toLowerCase()
      .replace(/[^a-z0-9._-]/g, '');
    let candidateUsername = baseNameRaw.length >= 3 ? baseNameRaw.slice(0, 28) : `gp_${verified.uid.slice(0, 8)}`;
    while (this.getUserByEmailOrUsername(candidateUsername)) {
      candidateUsername = `${candidateUsername.slice(0, 20)}_${Math.floor(100 + Math.random() * 900)}`;
    }

    const userId = `usr_fb_${verified.uid.slice(0, 12)}_${Date.now().toString(36)}`;
    const randomPass = crypto.randomBytes(24).toString('hex');
    const { hash, salt } = hashPassword(randomPass);
    const emailVerifiedFlag = Boolean(verified.emailVerified || verified.signInProvider === 'google.com');
    const isOwner = isOwnerAllowlistedIdentity({
      firebaseUid: verified.uid,
      email: cleanEmail,
      isEmailVerified: emailVerifiedFlag,
    });
    const claimSuperAdmin =
      verified.customClaims?.superAdmin === true ||
      verified.customClaims?.role === 'Super Admin';
    const claimAdmin = verified.customClaims?.admin === true;
    const assignedRole: UserRole = isOwner || claimSuperAdmin ? 'Super Admin' : claimAdmin ? 'Admin' : 'Member';

    const newUser: ServerUserRecord = createServerUserRecord({
      id: userId,
      username: candidateUsername,
      fullName: (meta?.fullName || verified.name || candidateUsername).trim(),
      email: cleanEmail || `${candidateUsername}@firebase.goldpulselive.com`,
      phone: verified.phoneNumber,
      avatarUrl: verified.picture || '',
      avatar_url: verified.picture || '',
      role: assignedRole,
      membershipPlan: 'Free',
      status: 'active',
      isEmailVerified: emailVerifiedFlag,
      isPhoneVerified: Boolean(verified.phoneNumber),
      firebaseUid: verified.uid,
      authProvider: verified.signInProvider || 'firebase',
      coinsBalance: 50,
      hasReceivedWelcomeTokens: true,
      daysRemainingInSubscription: 0,
      profileCompletionPercentage: 75,
      passwordHash: hash,
      salt: salt,
    });

    activeUsersStore[userId] = newUser;
    saveUsersToDisk(activeUsersStore);

    const token = generateAuthToken(newUser);
    return { success: true, user: sanitizeUser(newUser), token };
  },

  changeUserPassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    skipCurrentCheck = false
  ): { success: boolean; error?: string } {
    const user = activeUsersStore[userId];
    if (!user) {
      return { success: false, error: 'الحساب غير موجود.' };
    }
    if (!newPassword || newPassword.length < 8) {
      return { success: false, error: 'كلمة المرور الجديدة يجب ألا تقل عن 8 خانات.' };
    }
    if (!skipCurrentCheck) {
      if (!currentPassword || !verifyPassword(currentPassword, user.passwordHash, user.salt)) {
        return { success: false, error: 'كلمة المرور الحالية غير صحيحة.' };
      }
    }
    const { hash, salt } = hashPassword(newPassword);
    user.passwordHash = hash;
    user.salt = salt;
    saveUsersToDisk(activeUsersStore);
    return { success: true };
  },
};
