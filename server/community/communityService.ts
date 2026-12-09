import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';
import { serverAuthService, type ServerUserRecord } from '../authService';
import type { UserProfile } from '../../src/types/dashboard';
import {
  getCommunityDb,
  runInCommunityTransaction,
  runAfterCommunityCommit,
  getCommunityDbHealth,
} from './db';
import {
  CommunityError,
  type CommunityAdminMemberDto,
  type CommunityDmPolicy,
  type CommunityFriendRequestDto,
  type CommunityIndependentRelationshipState,
  type CommunityNotificationEvent,
  type CommunityPaginatedResult,
  type CommunityProfilePublicDto,
} from './types';
import { removeCommunityUploadedFileSafely, removePrivateDmMediaFileSafely } from './mediaService';
import { resolveActivePremiumMap, resolveUserVerification } from './verificationResolver';

type CommunityNotificationHandler = (event: CommunityNotificationEvent) => void;
let communityNotifyHandler: CommunityNotificationHandler | null = null;

export function setCommunityNotificationHandler(handler: CommunityNotificationHandler | null): void {
  communityNotifyHandler = handler;
}

export function dispatchCommunityNotification(event: CommunityNotificationEvent): void {
  if (!communityNotifyHandler) return;
  if (!event.recipientUserId || !event.actorUserId || event.recipientUserId === event.actorUserId) {
    return;
  }
  const handler = communityNotifyHandler;
  runAfterCommunityCommit(() => {
    try {
      handler(event);
    } catch {
      // Non-blocking notification dispatch
    }
  });
}

const RESERVED_USERNAMES = new Set([
  'admin',
  'administrator',
  'api',
  'auth',
  'community',
  'discover',
  'dm',
  'explore',
  'feed',
  'followers',
  'following',
  'friends',
  'goldprice',
  'goldpulse',
  'health',
  'help',
  'home',
  'login',
  'logout',
  'me',
  'messages',
  'moderator',
  'null',
  'official',
  'post',
  'posts',
  'profile',
  'profiles',
  'register',
  'relationships',
  'requests',
  'root',
  'search',
  'settings',
  'signup',
  'support',
  'system',
  'u',
  'undefined',
  'user',
  'users',
]);

interface ProfileDbRow {
  user_id: string;
  username_slug: string;
  display_name: string;
  avatar_url: string | null;
  cover_url: string | null;
  country: string | null;
  city: string | null;
  bio: string | null;
  role_badge: string | null;
  is_verified_admin?: number;
  verified_at?: string | null;
  verified_by?: string | null;
  dm_policy?: string | null;
  is_public: number;
  is_suspended: number;
  friends_count: number;
  followers_count: number;
  following_count: number;
  posts_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function canonicalPair(userIdA: string, userIdB: string): [string, string, string] {
  const a = String(userIdA || '').trim();
  const b = String(userIdB || '').trim();
  if (!a || !b) {
    throw new CommunityError('معرف المستخدم غير صالح.', 400, 'INVALID_USER_ID');
  }
  if (a === b) {
    throw new CommunityError('لا يمكن تنفيذ هذا الإجراء مع حسابك الشخصي.', 400, 'SELF_ACTION_FORBIDDEN');
  }
  return a < b ? [a, b, `${a}:${b}`] : [b, a, `${b}:${a}`];
}

export function sanitizePlainText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeNullableText(raw: unknown, maxLen: number): string | null {
  const cleaned = sanitizePlainText(raw, maxLen);
  return cleaned.length > 0 ? cleaned : null;
}

export function validateSafeMediaUrl(raw: unknown, maxLen = 500): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw !== 'string') {
    throw new CommunityError('رابط الصورة غير صالح.', 400, 'INVALID_MEDIA_URL');
  }
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > maxLen) {
    throw new CommunityError('رابط الصورة طويل جدًا.', 400, 'MEDIA_URL_TOO_LONG');
  }
  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('data:') ||
    lower.startsWith('vbscript:') ||
    lower.includes('<') ||
    lower.includes('>') ||
    lower.includes('"') ||
    lower.includes("'")
  ) {
    throw new CommunityError('رابط الصورة غير آمن ومرفوض.', 400, 'UNSAFE_MEDIA_URL');
  }
  if (/^https:\/\//i.test(trimmed) || /^\/uploads\/[a-zA-Z0-9._/-]+$/.test(trimmed)) {
    if (trimmed.includes('..')) {
      throw new CommunityError('مسار الصورة غير صالح.', 400, 'INVALID_MEDIA_PATH');
    }
    return trimmed;
  }
  throw new CommunityError('يُسمح فقط بروابط HTTPS أو صور مرفوعة عبر المنصة.', 400, 'INVALID_MEDIA_URL');
}

export function normalizeUsernameCandidate(raw: string): string {
  const base = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/[._-]{2,}/g, '-')
    .replace(/^[._-]+|[._-]+$/g, '')
    .slice(0, 30);
  return base;
}

export function assertValidRequestedUsername(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw new CommunityError('اسم المستخدم غير صالح.', 400, 'INVALID_USERNAME');
  }
  const trimmed = raw.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{2,29}$/.test(trimmed)) {
    throw new CommunityError(
      'اسم المستخدم يجب أن يتكون من 3 إلى 30 حرفًا إنجليزيًا أو أرقامًا (a-z, 0-9, ., _, -) ويبدأ بحرف أو رقم.',
      400,
      'INVALID_USERNAME_FORMAT'
    );
  }
  if (trimmed.includes('..') || RESERVED_USERNAMES.has(trimmed)) {
    throw new CommunityError('اسم المستخدم هذا محجوز أو غير مسموح به.', 400, 'RESERVED_USERNAME');
  }
  return trimmed;
}

function deriveSafeRoleBadge(role?: string): string | null {
  const clean = String(role || '').trim();
  if (!clean || clean === 'Visitor' || clean === 'Member') return null;
  if (
    clean === 'Gold Member' ||
    clean === 'Royal Member' ||
    clean === 'Moderator' ||
    clean === 'Admin' ||
    clean === 'Super Admin' ||
    clean === 'Content Editor'
  ) {
    return clean;
  }
  return null;
}

function generateUniqueUsernameSlug(db: DatabaseSync, preferred: string, userId: string): string {
  let base = normalizeUsernameCandidate(preferred);
  if (base.length < 3 || RESERVED_USERNAMES.has(base)) {
    const shortHash = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 8);
    base = `member-${shortHash}`;
  }

  let candidate = base.slice(0, 30);
  for (let attempt = 0; attempt < 25; attempt++) {
    if (!RESERVED_USERNAMES.has(candidate)) {
      const clash = db
        .prepare('SELECT user_id FROM community_profiles WHERE username_slug = ? COLLATE NOCASE')
        .get(candidate) as { user_id: string } | undefined;
      if (!clash || clash.user_id === userId) {
        return candidate;
      }
    }
    const suffix = attempt < 9 ? `${attempt + 2}` : crypto.randomBytes(2).toString('hex');
    candidate = `${base.slice(0, Math.max(3, 29 - suffix.length))}-${suffix}`;
  }
  const fallback = `u-${crypto.createHash('sha256').update(`${userId}:${Date.now()}`).digest('hex').slice(0, 10)}`;
  return fallback;
}

function mapProfileRowToPublicDto(
  row: ProfileDbRow,
  relationship?: CommunityIndependentRelationshipState,
  premiumMap?: Map<string, boolean>,
  blockFlags?: { isBlockedByMe: boolean; hasBlockedMe: boolean }
): CommunityProfilePublicDto {
  const hasPremium = premiumMap
    ? premiumMap.get(row.user_id) === true
    : resolveActivePremiumMap([row.user_id]).get(row.user_id) === true;
  const ver = resolveUserVerification(row.is_verified_admin, hasPremium);
  const rawDmPolicy = String(row.dm_policy || 'requests').trim().toLowerCase();
  const dmPolicy: CommunityDmPolicy =
    rawDmPolicy === 'friends_only' || rawDmPolicy === 'none' ? rawDmPolicy : 'requests';

  return {
    userId: row.user_id,
    username: row.username_slug,
    displayName: row.display_name,
    avatarUrl: row.avatar_url || null,
    coverUrl: row.cover_url || null,
    country: row.country || null,
    city: row.city || null,
    bio: row.bio || null,
    roleBadge:
      row.role_badge && !/^(super[\s_-]*admin|admin)$/i.test(row.role_badge.trim())
        ? row.role_badge
        : null,
    isVerified: ver.isVerified,
    verificationSource: ver.verificationSource,
    isVerifiedByAdmin: ver.isVerifiedByAdmin,
    isPublic: Number(row.is_public) === 1,
    dmPolicy,
    ...(blockFlags ? blockFlags : {}),
    friendsCount: Number(row.friends_count || 0),
    followersCount: Number(row.followers_count || 0),
    followingCount: Number(row.following_count || 0),
    postsCount: Number(row.posts_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    ...(relationship ? { relationship } : {}),
  };
}

function getProfileRowById(db: DatabaseSync, userId: string): ProfileDbRow | null {
  const row = db
    .prepare('SELECT * FROM community_profiles WHERE user_id = ?')
    .get(userId) as unknown as ProfileDbRow | undefined;
  return row || null;
}

function getProfileRowByUsername(db: DatabaseSync, username: string): ProfileDbRow | null {
  const row = db
    .prepare('SELECT * FROM community_profiles WHERE username_slug = ? COLLATE NOCASE')
    .get(username.trim()) as unknown as ProfileDbRow | undefined;
  return row || null;
}

function isProfileActive(row: ProfileDbRow | null | undefined): row is ProfileDbRow {
  return Boolean(row && !row.deleted_at && Number(row.is_suspended) === 0);
}

/**
 * Reconciles exact counter columns from authoritative relationship tables
 * inside an active transaction — mathematically immune to race drift.
 */
function reconcileUserCountersInTx(db: DatabaseSync, userIds: string[]): void {
  const uniqueIds = Array.from(new Set(userIds.filter(Boolean)));
  if (uniqueIds.length === 0) return;

  const stmt = db.prepare(`
    UPDATE community_profiles
    SET
      friends_count = (
        SELECT COUNT(*)
        FROM community_friendships f
        WHERE f.user_a_id = community_profiles.user_id OR f.user_b_id = community_profiles.user_id
      ),
      followers_count = (
        SELECT COUNT(*)
        FROM community_follows fl
        WHERE fl.following_id = community_profiles.user_id
      ),
      following_count = (
        SELECT COUNT(*)
        FROM community_follows fl
        WHERE fl.follower_id = community_profiles.user_id
      ),
      posts_count = (
        SELECT COUNT(*)
        FROM community_posts p
        WHERE p.author_id = community_profiles.user_id
          AND p.status = 'active'
          AND p.deleted_at IS NULL
      )
    WHERE user_id = ?
  `);

  for (const uid of uniqueIds) {
    stmt.run(uid);
  }
}

export function syncCommunityProfileFromAuthUser(
  user: Partial<ServerUserRecord | UserProfile> & { id: string }
): CommunityProfilePublicDto {
  const userId = String(user.id || '').trim();
  if (!userId) {
    throw new CommunityError('معرف المستخدم غير صالح.', 400, 'INVALID_USER_ID');
  }

  return runInCommunityTransaction((db) => {
    const existing = getProfileRowById(db, userId);
    const ts = nowIso();
    const suspended = user.status === 'suspended' || user.status === 'banned' ? 1 : 0;
    const displayName =
      sanitizePlainText(user.fullName || user.username || 'عضو GoldPulse Live', 80) || 'عضو GoldPulse Live';
    const roleBadge = deriveSafeRoleBadge(user.role);

    let safeAvatar: string | null = existing?.avatar_url ?? null;
    if (user.avatarUrl !== undefined || user.avatar_url !== undefined) {
      try {
        safeAvatar = validateSafeMediaUrl(user.avatarUrl ?? user.avatar_url ?? null);
      } catch {
        safeAvatar = existing?.avatar_url ?? null;
      }
    }

    let safeCover: string | null = existing?.cover_url ?? null;
    if (user.coverUrl !== undefined || user.cover_url !== undefined) {
      try {
        safeCover = validateSafeMediaUrl(user.coverUrl ?? user.cover_url ?? null);
      } catch {
        safeCover = existing?.cover_url ?? null;
      }
    }

    const country =
      user.country !== undefined ? sanitizeNullableText(user.country, 80) : (existing?.country ?? null);
    const city =
      user.city !== undefined ? sanitizeNullableText(user.city, 80) : (existing?.city ?? null);
    const bio =
      user.bio !== undefined ? sanitizeNullableText(user.bio, 500) : (existing?.bio ?? null);

    if (!existing) {
      const slug = generateUniqueUsernameSlug(
        db,
        String(user.username || user.fullName || userId),
        userId
      );
      const initialAdminVerified = roleBadge === 'Super Admin' || roleBadge === 'Admin' ? 1 : 0;
      db.prepare(`
        INSERT INTO community_profiles (
          user_id, username_slug, display_name, avatar_url, cover_url,
          country, city, bio, role_badge, is_verified_admin, verified_at, is_public, is_suspended,
          friends_count, followers_count, following_count, posts_count,
          created_at, updated_at, deleted_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, 0, 0, 0, 0, ?, ?, NULL)
      `).run(
        userId,
        slug,
        displayName,
        safeAvatar,
        safeCover,
        country,
        city,
        bio,
        roleBadge,
        initialAdminVerified,
        initialAdminVerified ? ts : null,
        suspended,
        user.createdAt || ts,
        ts
      );
    } else {
      let nextSlug = existing.username_slug;
      if (typeof user.username === 'string' && user.username.trim().length >= 3) {
        const normalized = normalizeUsernameCandidate(user.username);
        if (normalized.length >= 3 && !RESERVED_USERNAMES.has(normalized)) {
          const clash = db
            .prepare('SELECT user_id FROM community_profiles WHERE username_slug = ? COLLATE NOCASE')
            .get(normalized) as { user_id: string } | undefined;
          if (!clash || clash.user_id === userId) {
            nextSlug = normalized;
          }
        }
      }
      db.prepare(`
        UPDATE community_profiles
        SET username_slug = ?,
            display_name = ?,
            avatar_url = ?,
            cover_url = ?,
            country = ?,
            city = ?,
            bio = ?,
            role_badge = ?,
            is_suspended = ?,
            updated_at = ?
        WHERE user_id = ?
      `).run(
        nextSlug,
        displayName,
        safeAvatar,
        safeCover,
        country,
        city,
        bio,
        roleBadge,
        suspended,
        ts,
        userId
      );
    }

    const saved = getProfileRowById(db, userId)!;
    return mapProfileRowToPublicDto(saved);
  });
}

/**
 * Ensures an existing auth user has an active community_profiles row.
 * Throws 404 if user does not exist or is suspended/deleted.
 */
export function ensureActiveCommunityProfile(userId: string): ProfileDbRow {
  const cleanId = String(userId || '').trim();
  if (!cleanId) {
    throw new CommunityError('معرف المستخدم غير صالح.', 400, 'INVALID_USER_ID');
  }
  const db = getCommunityDb();
  const existing = getProfileRowById(db, cleanId);
  if (existing) {
    if (!isProfileActive(existing)) {
      throw new CommunityError('هذا الحساب غير متاح حاليًا.', 404, 'PROFILE_UNAVAILABLE');
    }
    return existing;
  }

  const authUser = serverAuthService.getUserById(cleanId);
  if (!authUser || authUser.status === 'suspended' || authUser.status === 'banned') {
    throw new CommunityError('المستخدم غير موجود.', 404, 'USER_NOT_FOUND');
  }
  syncCommunityProfileFromAuthUser(authUser);
  const created = getProfileRowById(db, cleanId);
  if (!isProfileActive(created)) {
    throw new CommunityError('المستخدم غير متاح.', 404, 'PROFILE_UNAVAILABLE');
  }
  return created;
}

export function getIndependentRelationshipStateInDb(
  db: DatabaseSync,
  viewerId: string | null | undefined,
  targetUserId: string
): CommunityIndependentRelationshipState {
  const cleanTarget = String(targetUserId || '').trim();
  const cleanViewer = viewerId ? String(viewerId).trim() : '';

  if (!cleanViewer) {
    return {
      friendship: { status: 'none', requestId: null, friendsSince: null },
      following: { isFollowing: false, isFollowedBy: false, followedAt: null },
    };
  }

  if (cleanViewer === cleanTarget) {
    return {
      friendship: { status: 'self', requestId: null, friendsSince: null },
      following: { isFollowing: false, isFollowedBy: false, followedAt: null },
    };
  }

  const [userA, userB, pairKey] = canonicalPair(cleanViewer, cleanTarget);

  const friendshipRow = db
    .prepare('SELECT created_at FROM community_friendships WHERE user_a_id = ? AND user_b_id = ?')
    .get(userA, userB) as { created_at: string } | undefined;

  let friendship: CommunityIndependentRelationshipState['friendship'];
  if (friendshipRow) {
    friendship = {
      status: 'friends',
      requestId: null,
      friendsSince: friendshipRow.created_at,
    };
  } else {
    const pendingReq = db
      .prepare(
        "SELECT id, sender_id FROM community_friend_requests WHERE pair_key = ? AND status = 'pending' LIMIT 1"
      )
      .get(pairKey) as { id: string; sender_id: string } | undefined;

    if (pendingReq) {
      friendship = {
        status: pendingReq.sender_id === cleanViewer ? 'outgoing_pending' : 'incoming_pending',
        requestId: pendingReq.id,
        friendsSince: null,
      };
    } else {
      friendship = {
        status: 'none',
        requestId: null,
        friendsSince: null,
      };
    }
  }

  const outFollow = db
    .prepare('SELECT created_at FROM community_follows WHERE follower_id = ? AND following_id = ?')
    .get(cleanViewer, cleanTarget) as { created_at: string } | undefined;

  const inFollow = db
    .prepare('SELECT 1 AS ok FROM community_follows WHERE follower_id = ? AND following_id = ?')
    .get(cleanTarget, cleanViewer) as { ok: number } | undefined;

  return {
    friendship,
    following: {
      isFollowing: Boolean(outFollow),
      isFollowedBy: Boolean(inFollow),
      followedAt: outFollow?.created_at || null,
    },
  };
}

export function getIndependentRelationshipState(
  viewerId: string,
  targetUserId: string
): CommunityIndependentRelationshipState {
  ensureActiveCommunityProfile(viewerId);
  ensureActiveCommunityProfile(targetUserId);
  const db = getCommunityDb();
  return getIndependentRelationshipStateInDb(db, viewerId, targetUserId);
}

export function areUsersFriendsInDb(db: DatabaseSync, userIdA: string, userIdB: string): boolean {
  if (!userIdA || !userIdB || userIdA === userIdB) return false;
  const [a, b] = canonicalPair(userIdA, userIdB);
  const row = db
    .prepare('SELECT 1 AS ok FROM community_friendships WHERE user_a_id = ? AND user_b_id = ?')
    .get(a, b) as { ok?: number } | undefined;
  return Boolean(row?.ok);
}

function canViewProfileDetails(
  db: DatabaseSync,
  profile: ProfileDbRow,
  viewerId?: string | null
): boolean {
  if (!isProfileActive(profile)) return false;
  if (Number(profile.is_public) === 1) return true;
  if (!viewerId) return false;
  if (viewerId === profile.user_id) return true;
  return areUsersFriendsInDb(db, viewerId, profile.user_id);
}

export function getMyCommunityProfile(userId: string): CommunityProfilePublicDto {
  const row = ensureActiveCommunityProfile(userId);
  return mapProfileRowToPublicDto(row, {
    friendship: { status: 'self', requestId: null, friendsSince: null },
    following: { isFollowing: false, isFollowedBy: false, followedAt: null },
  });
}

export function getPublicProfileByUsername(
  username: string,
  viewerId?: string | null
): CommunityProfilePublicDto {
  const cleanUsername = String(username || '').trim();
  if (!cleanUsername || cleanUsername.length > 60) {
    throw new CommunityError('الملف الشخصي غير موجود.', 404, 'PROFILE_NOT_FOUND');
  }
  const db = getCommunityDb();
  let row = getProfileRowByUsername(db, cleanUsername);

  // Lazy fallback: if auth user exists in users_store.json but hasn't visited community yet
  if (!row) {
    const authUser = serverAuthService.getUserByEmailOrUsername(cleanUsername);
    if (authUser && authUser.username.toLowerCase() === cleanUsername.toLowerCase()) {
      if (authUser.status !== 'suspended' && authUser.status !== 'banned') {
        syncCommunityProfileFromAuthUser(authUser);
        row = getProfileRowById(db, authUser.id);
      }
    }
  }

  if (!isProfileActive(row)) {
    throw new CommunityError('الملف الشخصي غير موجود.', 404, 'PROFILE_NOT_FOUND');
  }

  if (!canViewProfileDetails(db, row, viewerId)) {
    throw new CommunityError('هذا الملف الشخصي خاص ولا يمكن عرضه.', 403, 'PROFILE_PRIVATE');
  }

  const relation = getIndependentRelationshipStateInDb(db, viewerId, row.user_id);
  let blockFlags: { isBlockedByMe: boolean; hasBlockedMe: boolean } | undefined;
  if (viewerId && viewerId !== row.user_id) {
    const bRows = db
      .prepare(`
        SELECT blocker_id, blocked_id
        FROM community_user_blocks
        WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
      `)
      .all(viewerId, row.user_id, row.user_id, viewerId) as Array<{ blocker_id: string; blocked_id: string }>;
    blockFlags = {
      isBlockedByMe: bRows.some((b) => b.blocker_id === viewerId && b.blocked_id === row.user_id),
      hasBlockedMe: bRows.some((b) => b.blocker_id === row.user_id && b.blocked_id === viewerId),
    };
  }
  return mapProfileRowToPublicDto(row, relation, undefined, blockFlags);
}

export function getPublicProfileByUserId(
  targetUserId: string,
  viewerId?: string | null
): CommunityProfilePublicDto {
  const row = ensureActiveCommunityProfile(targetUserId);
  const db = getCommunityDb();
  if (!canViewProfileDetails(db, row, viewerId)) {
    throw new CommunityError('هذا الملف الشخصي خاص ولا يمكن عرضه.', 403, 'PROFILE_PRIVATE');
  }
  const relation = getIndependentRelationshipStateInDb(db, viewerId, row.user_id);
  let blockFlags: { isBlockedByMe: boolean; hasBlockedMe: boolean } | undefined;
  if (viewerId && viewerId !== row.user_id) {
    const bRows = db
      .prepare(`
        SELECT blocker_id, blocked_id
        FROM community_user_blocks
        WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
      `)
      .all(viewerId, row.user_id, row.user_id, viewerId) as Array<{ blocker_id: string; blocked_id: string }>;
    blockFlags = {
      isBlockedByMe: bRows.some((b) => b.blocker_id === viewerId && b.blocked_id === row.user_id),
      hasBlockedMe: bRows.some((b) => b.blocker_id === row.user_id && b.blocked_id === viewerId),
    };
  }
  return mapProfileRowToPublicDto(row, relation, undefined, blockFlags);
}

export interface UpdateCommunityProfileInput {
  displayName?: unknown;
  username?: unknown;
  avatarUrl?: unknown;
  coverUrl?: unknown;
  country?: unknown;
  city?: unknown;
  bio?: unknown;
  isPublic?: unknown;
  dmPolicy?: unknown;
}

export function updateMyCommunityProfile(
  userId: string,
  input: UpdateCommunityProfileInput
): CommunityProfilePublicDto {
  ensureActiveCommunityProfile(userId);

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new CommunityError('بيانات التحديث غير صالحة.', 400, 'INVALID_PAYLOAD');
  }

  let nextDisplayName: string | undefined;
  if (input.displayName !== undefined) {
    const cleaned = sanitizePlainText(input.displayName, 80);
    if (cleaned.length < 2) {
      throw new CommunityError('الاسم يجب أن يتكون من حرفين على الأقل.', 400, 'INVALID_DISPLAY_NAME');
    }
    nextDisplayName = cleaned;
  }

  let nextUsername: string | undefined;
  if (input.username !== undefined) {
    nextUsername = assertValidRequestedUsername(input.username);
  }

  let nextAvatarUrl: string | null | undefined;
  if (input.avatarUrl !== undefined) {
    nextAvatarUrl = validateSafeMediaUrl(input.avatarUrl, 500);
  }

  let nextCoverUrl: string | null | undefined;
  if (input.coverUrl !== undefined) {
    nextCoverUrl = validateSafeMediaUrl(input.coverUrl, 500);
  }

  let nextCountry: string | null | undefined;
  if (input.country !== undefined) {
    nextCountry = sanitizeNullableText(input.country, 80);
  }

  let nextCity: string | null | undefined;
  if (input.city !== undefined) {
    nextCity = sanitizeNullableText(input.city, 80);
  }

  let nextBio: string | null | undefined;
  if (input.bio !== undefined) {
    nextBio = sanitizeNullableText(input.bio, 500);
  }

  let nextIsPublic: number | undefined;
  if (input.isPublic !== undefined) {
    if (typeof input.isPublic !== 'boolean') {
      throw new CommunityError('قيمة خصوصية الملف يجب أن تكون منطقية (true/false).', 400, 'INVALID_PRIVACY_FLAG');
    }
    nextIsPublic = input.isPublic ? 1 : 0;
  }

  let nextDmPolicy: CommunityDmPolicy | undefined;
  if (input.dmPolicy !== undefined) {
    const candidate = String(input.dmPolicy || '').trim().toLowerCase() as CommunityDmPolicy;
    if (candidate !== 'requests' && candidate !== 'friends_only' && candidate !== 'none') {
      throw new CommunityError('خيار خصوصية الرسائل الخاصة غير صالح.', 400, 'INVALID_DM_POLICY');
    }
    nextDmPolicy = candidate;
  }

  const updatedDto = runInCommunityTransaction((db) => {
    const current = getProfileRowById(db, userId);
    if (!isProfileActive(current)) {
      throw new CommunityError('الحساب غير متاح.', 404, 'PROFILE_UNAVAILABLE');
    }

    if (nextUsername && nextUsername !== current.username_slug.toLowerCase()) {
      const clash = db
        .prepare('SELECT user_id FROM community_profiles WHERE username_slug = ? COLLATE NOCASE')
        .get(nextUsername) as { user_id: string } | undefined;
      if (clash && clash.user_id !== userId) {
        throw new CommunityError('اسم المستخدم مستخدم بالفعل من عضو آخر.', 409, 'USERNAME_TAKEN');
      }
      const authClash = serverAuthService.getUserByEmailOrUsername(nextUsername);
      if (authClash && authClash.id !== userId) {
        throw new CommunityError('اسم المستخدم مستخدم بالفعل من عضو آخر.', 409, 'USERNAME_TAKEN');
      }
    }

    const ts = nowIso();
    db.prepare(`
      UPDATE community_profiles
      SET username_slug = ?,
          display_name = ?,
          avatar_url = ?,
          cover_url = ?,
          country = ?,
          city = ?,
          bio = ?,
          is_public = ?,
          dm_policy = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(
      nextUsername ?? current.username_slug,
      nextDisplayName ?? current.display_name,
      nextAvatarUrl !== undefined ? nextAvatarUrl : current.avatar_url,
      nextCoverUrl !== undefined ? nextCoverUrl : current.cover_url,
      nextCountry !== undefined ? nextCountry : current.country,
      nextCity !== undefined ? nextCity : current.city,
      nextBio !== undefined ? nextBio : current.bio,
      nextIsPublic !== undefined ? nextIsPublic : current.is_public,
      nextDmPolicy !== undefined ? nextDmPolicy : (current.dm_policy || 'requests'),
      ts,
      userId
    );

    const saved = getProfileRowById(db, userId)!;
    return mapProfileRowToPublicDto(saved, {
      friendship: { status: 'self', requestId: null, friendsSince: null },
      following: { isFollowing: false, isFollowedBy: false, followedAt: null },
    });
  });

  // Sync strictly safe profile attributes back to main auth profile store if the user exists there
  try {
    const authUser = serverAuthService.getUserById(userId);
    if (authUser) {
      const authPatch: Record<string, any> = {};
      if (nextDisplayName !== undefined) authPatch.fullName = nextDisplayName;
      if (nextUsername !== undefined) authPatch.username = nextUsername;
      if (nextAvatarUrl !== undefined) {
        authPatch.avatarUrl = nextAvatarUrl || '';
        authPatch.avatar_url = nextAvatarUrl || '';
        authPatch.avatarRemovedByUser = !nextAvatarUrl;
      }
      if (nextCoverUrl !== undefined) {
        authPatch.coverUrl = nextCoverUrl || '';
        authPatch.cover_url = nextCoverUrl || '';
      }
      if (nextCountry !== undefined) authPatch.country = nextCountry || '';
      if (nextCity !== undefined) authPatch.city = nextCity || '';
      if (nextBio !== undefined) authPatch.bio = nextBio || '';
      if (Object.keys(authPatch).length > 0) {
        serverAuthService.updateUser(userId, authPatch);
      }
    }
  } catch {
    // Non-blocking sync back to auth store
  }

  return updatedDto;
}

export function searchPublicProfiles(params: {
  query?: string;
  limit?: number;
  offset?: number;
  viewerId?: string | null;
}): CommunityPaginatedResult<CommunityProfilePublicDto> {
  const db = getCommunityDb();
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);
  const q = sanitizePlainText(params.query || '', 60);

  let rows: ProfileDbRow[];
  let totalRow: { cnt: number };

  if (q) {
    const pattern = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    totalRow = db
      .prepare(`
        SELECT COUNT(*) AS cnt
        FROM community_profiles
        WHERE is_public = 1 AND is_suspended = 0 AND deleted_at IS NULL
          AND (display_name LIKE ? ESCAPE '\\' OR username_slug LIKE ? ESCAPE '\\' OR city LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\')
      `)
      .get(pattern, pattern, pattern, pattern) as { cnt: number };

    rows = db
      .prepare(`
        SELECT *
        FROM community_profiles
        WHERE is_public = 1 AND is_suspended = 0 AND deleted_at IS NULL
          AND (display_name LIKE ? ESCAPE '\\' OR username_slug LIKE ? ESCAPE '\\' OR city LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\')
        ORDER BY followers_count DESC, friends_count DESC, updated_at DESC
        LIMIT ? OFFSET ?
      `)
      .all(pattern, pattern, pattern, pattern, limit, offset) as unknown as ProfileDbRow[];
  } else {
    totalRow = db
      .prepare(`
        SELECT COUNT(*) AS cnt
        FROM community_profiles
        WHERE is_public = 1 AND is_suspended = 0 AND deleted_at IS NULL
      `)
      .get() as { cnt: number };

    rows = db
      .prepare(`
        SELECT *
        FROM community_profiles
        WHERE is_public = 1 AND is_suspended = 0 AND deleted_at IS NULL
        ORDER BY followers_count DESC, posts_count DESC, updated_at DESC
        LIMIT ? OFFSET ?
      `)
      .all(limit, offset) as unknown as ProfileDbRow[];
  }

  const total = Number(totalRow?.cnt || 0);
  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  const items = rows.map((r) =>
    mapProfileRowToPublicDto(r, getIndependentRelationshipStateInDb(db, params.viewerId, r.user_id), premMap)
  );

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

/**
 * Suggested people to follow (strictly one-way Following discovery, zero cross-effect on Friends).
 * Excludes the viewer and anyone the viewer already follows; ranks verified & active accounts first.
 */
export function listSuggestedProfiles(params: {
  viewerId?: string | null;
  limit?: number;
}): { items: CommunityProfilePublicDto[] } {
  const db = getCommunityDb();
  const limit = Math.min(20, Math.max(1, Number(params.limit) || 6));

  let rows: ProfileDbRow[];
  if (params.viewerId) {
    rows = db
      .prepare(`
        SELECT p.*
        FROM community_profiles p
        WHERE p.is_public = 1
          AND p.is_suspended = 0
          AND p.deleted_at IS NULL
          AND p.user_id <> ?
          AND NOT EXISTS (
            SELECT 1 FROM community_follows fl
            WHERE fl.follower_id = ? AND fl.following_id = p.user_id
          )
        ORDER BY p.is_verified_admin DESC, p.followers_count DESC, p.posts_count DESC, p.updated_at DESC
        LIMIT ?
      `)
      .all(params.viewerId, params.viewerId, limit) as unknown as ProfileDbRow[];
  } else {
    rows = db
      .prepare(`
        SELECT p.*
        FROM community_profiles p
        WHERE p.is_public = 1
          AND p.is_suspended = 0
          AND p.deleted_at IS NULL
        ORDER BY p.is_verified_admin DESC, p.followers_count DESC, p.posts_count DESC, p.updated_at DESC
        LIMIT ?
      `)
      .all(limit) as unknown as ProfileDbRow[];
  }

  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  return {
    items: rows.map((r) =>
      mapProfileRowToPublicDto(r, getIndependentRelationshipStateInDb(db, params.viewerId, r.user_id), premMap)
    ),
  };
}

/**
 * Admin Panel: Search & list community members with live dual-source verification visibility
 * (Manual Admin Verification + Active Google Play / Web Premium status).
 */
export function listAdminCommunityMembers(params: {
  q?: string;
  filter?: '' | 'verified' | 'unverified' | 'suspended';
  limit?: number;
  offset?: number;
}): { items: CommunityAdminMemberDto[]; total: number } {
  const db = getCommunityDb();
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 30));
  const offset = Math.max(0, Number(params.offset) || 0);
  const q = sanitizePlainText(params.q || '', 80);

  const clauses: string[] = ['deleted_at IS NULL'];
  const bind: Array<string | number> = [];

  if (q) {
    const pat = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    clauses.push("(display_name LIKE ? ESCAPE '\\' OR username_slug LIKE ? ESCAPE '\\' OR user_id LIKE ? ESCAPE '\\')");
    bind.push(pat, pat, pat);
  }
  if (params.filter === 'suspended') {
    clauses.push('is_suspended = 1');
  } else if (params.filter === 'verified') {
    clauses.push('is_verified_admin = 1');
  }

  const whereSql = `WHERE ${clauses.join(' AND ')}`;
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM community_profiles ${whereSql}`)
    .get(...bind) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT *
      FROM community_profiles
      ${whereSql}
      ORDER BY is_verified_admin DESC, posts_count DESC, followers_count DESC, updated_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(...bind, limit, offset) as unknown as ProfileDbRow[];

  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  let items: CommunityAdminMemberDto[] = rows.map((r) => {
    const hasActivePremium = premMap.get(r.user_id) === true;
    const ver = resolveUserVerification(r.is_verified_admin, hasActivePremium);
    return {
      userId: r.user_id,
      username: r.username_slug,
      displayName: r.display_name,
      avatarUrl: r.avatar_url || null,
      roleBadge: r.role_badge || null,
      isSuspended: Number(r.is_suspended || 0) === 1,
      isVerifiedByAdmin: ver.isVerifiedByAdmin,
      hasActivePremium,
      isVerified: ver.isVerified,
      verificationSource: ver.verificationSource,
      postsCount: Number(r.posts_count || 0),
      followersCount: Number(r.followers_count || 0),
      friendsCount: Number(r.friends_count || 0),
      createdAt: r.created_at,
    };
  });

  if (params.filter === 'unverified') {
    items = items.filter((m) => !m.isVerified);
  }

  return { items, total: Number(totalRow?.cnt || 0) };
}

/**
 * Admin Panel: Grant or revoke manual blue verified badge (#0095F6) with immutable audit trail.
 */
export function adminSetProfileVerification(params: {
  adminUserId: string;
  targetUserId: string;
  verified: boolean;
  reason?: string;
}): { success: true; profile: CommunityProfilePublicDto } {
  const cleanTarget = String(params.targetUserId || '').trim();
  if (!cleanTarget) {
    throw new CommunityError('معرف العضو غير صالح.', 400, 'INVALID_USER_ID');
  }
  const reason = sanitizeNullableText(params.reason || '', 240);
  const flag = params.verified ? 1 : 0;

  return runInCommunityTransaction((db) => {
    const ts = nowIso();
    const res = db
      .prepare(`
        UPDATE community_profiles
        SET is_verified_admin = ?,
            verified_at = ?,
            verified_by = ?,
            updated_at = ?
        WHERE user_id = ? AND deleted_at IS NULL
      `)
      .run(flag, flag ? ts : null, flag ? params.adminUserId : null, ts, cleanTarget);

    if (Number(res.changes || 0) === 0) {
      throw new CommunityError('الحساب غير موجود في المجتمع.', 404, 'PROFILE_NOT_FOUND');
    }

    db.prepare(`
      INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
      VALUES (?, ?, ?, 'profile', ?, ?, ?)
    `).run(
      `mod_${crypto.randomBytes(8).toString('hex')}`,
      params.adminUserId,
      flag ? 'verify_user' : 'unverify_user',
      cleanTarget,
      reason,
      ts
    );

    const updated = getProfileRowById(db, cleanTarget)!;
    return { success: true, profile: mapProfileRowToPublicDto(updated) };
  });
}
// (NEVER creates, modifies, or deletes rows in community_follows!)
// ============================================================================

export function sendFriendRequest(
  senderId: string,
  receiverId: string
): {
  requestId: string;
  senderId: string;
  receiverId: string;
  status: 'pending';
  createdAt: string;
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(senderId);
  ensureActiveCommunityProfile(receiverId);
  const [userA, userB, pairKey] = canonicalPair(senderId, receiverId);

  return runInCommunityTransaction((db) => {
    const senderRow = getProfileRowById(db, senderId);
    const receiverRow = getProfileRowById(db, receiverId);
    if (!isProfileActive(senderRow) || !isProfileActive(receiverRow)) {
      throw new CommunityError('المستخدم غير متاح لإرسال طلب صداقة.', 404, 'PROFILE_UNAVAILABLE');
    }

    const blockedRow = db
      .prepare(`
        SELECT 1 AS ok FROM community_user_blocks
        WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
        LIMIT 1
      `)
      .get(senderId, receiverId, receiverId, senderId) as { ok?: number } | undefined;
    if (blockedRow?.ok) {
      throw new CommunityError('لا يمكن إرسال طلب صداقة مع وجود حظر بين الحسابين.', 403, 'USER_BLOCKED');
    }

    const existingFriend = db
      .prepare('SELECT 1 AS ok FROM community_friendships WHERE user_a_id = ? AND user_b_id = ?')
      .get(userA, userB) as { ok?: number } | undefined;
    if (existingFriend?.ok) {
      throw new CommunityError('أنتما صديقان بالفعل.', 409, 'ALREADY_FRIENDS');
    }

    const existingPending = db
      .prepare(
        "SELECT id, sender_id FROM community_friend_requests WHERE pair_key = ? AND status = 'pending' LIMIT 1"
      )
      .get(pairKey) as { id: string; sender_id: string } | undefined;
    if (existingPending) {
      if (existingPending.sender_id === senderId) {
        throw new CommunityError('لقد أرسلت طلب صداقة لهذا المستخدم بالفعل.', 409, 'FRIEND_REQUEST_ALREADY_SENT');
      }
      throw new CommunityError(
        'يوجد طلب صداقة وارد من هذا المستخدم بالفعل. يمكنك قبوله من قائمة طلبات الصداقة.',
        409,
        'INCOMING_FRIEND_REQUEST_EXISTS'
      );
    }

    const requestId = `fr_${crypto.randomBytes(12).toString('hex')}`;
    const ts = nowIso();

    try {
      db.prepare(`
        INSERT INTO community_friend_requests (
          id, sender_id, receiver_id, pair_key, status, created_at, responded_at
        ) VALUES (?, ?, ?, ?, 'pending', ?, NULL)
      `).run(requestId, senderId, receiverId, pairKey, ts);
    } catch (err: any) {
      if (String(err?.message || '').toLowerCase().includes('unique')) {
        throw new CommunityError('يوجد طلب صداقة معلق بالفعل بينكما.', 409, 'DUPLICATE_FRIEND_REQUEST');
      }
      throw err;
    }

    const relationship = getIndependentRelationshipStateInDb(db, senderId, receiverId);
    dispatchCommunityNotification({
      type: 'COMMUNITY_FRIEND_REQUEST',
      recipientUserId: receiverId,
      actorUserId: senderId,
      titleAr: 'طلب صداقة جديد',
      bodyAr: `أرسل لك ${senderRow.display_name} طلب صداقة في مجتمع نبض الذهب مباشر`,
      titleEn: 'New Friend Request',
      bodyEn: `${senderRow.display_name} sent you a friend request on GoldPulse Live Community`,
      link: '/community/requests',
      dedupeKey: `comm:fr:${senderId}:${receiverId}`,
      dedupeWindowMin: 60,
    });
    return {
      requestId,
      senderId,
      receiverId,
      status: 'pending',
      createdAt: ts,
      relationship,
    };
  });
}

export function acceptFriendRequest(
  actorUserId: string,
  requestId: string
): {
  requestId: string;
  friendUserId: string;
  friendsSince: string;
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(actorUserId);
  const cleanReqId = String(requestId || '').trim();
  if (!cleanReqId) {
    throw new CommunityError('معرف طلب الصداقة غير صالح.', 400, 'INVALID_REQUEST_ID');
  }

  return runInCommunityTransaction((db) => {
    const reqRow = db
      .prepare('SELECT id, sender_id, receiver_id, status FROM community_friend_requests WHERE id = ?')
      .get(cleanReqId) as
      | { id: string; sender_id: string; receiver_id: string; status: string }
      | undefined;

    if (!reqRow) {
      throw new CommunityError('طلب الصداقة غير موجود.', 404, 'FRIEND_REQUEST_NOT_FOUND');
    }
    if (reqRow.receiver_id !== actorUserId) {
      throw new CommunityError('لا تملك صلاحية قبول طلب صداقة لم يُرسل إليك.', 403, 'FORBIDDEN_FRIEND_ACTION');
    }
    if (reqRow.status !== 'pending') {
      throw new CommunityError('تم التعامل مع طلب الصداقة هذا مسبقًا.', 409, 'FRIEND_REQUEST_NOT_PENDING');
    }

    const senderRow = getProfileRowById(db, reqRow.sender_id);
    if (!isProfileActive(senderRow)) {
      throw new CommunityError('مرسل الطلب لم يعد متاحًا.', 404, 'PROFILE_UNAVAILABLE');
    }

    const [userA, userB] = canonicalPair(reqRow.sender_id, reqRow.receiver_id);
    const ts = nowIso();

    db.prepare(`
      UPDATE community_friend_requests
      SET status = 'accepted', responded_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(ts, cleanReqId);

    // STRICT SEPARATION: Inserts ONLY into community_friendships — NEVER touches community_follows!
    db.prepare(`
      INSERT OR IGNORE INTO community_friendships (user_a_id, user_b_id, created_at)
      VALUES (?, ?, ?)
    `).run(userA, userB, ts);

    reconcileUserCountersInTx(db, [reqRow.sender_id, reqRow.receiver_id]);

    const relationship = getIndependentRelationshipStateInDb(db, actorUserId, reqRow.sender_id);
    const accepterRow = getProfileRowById(db, actorUserId);
    if (accepterRow) {
      dispatchCommunityNotification({
        type: 'COMMUNITY_FRIEND_ACCEPTED',
        recipientUserId: reqRow.sender_id,
        actorUserId: actorUserId,
        titleAr: 'تم قبول طلب الصداقة',
        bodyAr: `وافق ${accepterRow.display_name} على طلب صداقتك في مجتمع نبض الذهب مباشر`,
        titleEn: 'Friend Request Accepted',
        bodyEn: `${accepterRow.display_name} accepted your friend request on GoldPulse Live Community`,
        link: `/community/u/${encodeURIComponent(accepterRow.username_slug)}`,
        dedupeKey: `comm:fa:${actorUserId}:${reqRow.sender_id}`,
        dedupeWindowMin: 60,
      });
    }
    return {
      requestId: cleanReqId,
      friendUserId: reqRow.sender_id,
      friendsSince: ts,
      relationship,
    };
  });
}

export function rejectFriendRequest(
  actorUserId: string,
  requestId: string
): {
  requestId: string;
  status: 'rejected';
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(actorUserId);
  const cleanReqId = String(requestId || '').trim();
  if (!cleanReqId) {
    throw new CommunityError('معرف طلب الصداقة غير صالح.', 400, 'INVALID_REQUEST_ID');
  }

  return runInCommunityTransaction((db) => {
    const reqRow = db
      .prepare('SELECT id, sender_id, receiver_id, status FROM community_friend_requests WHERE id = ?')
      .get(cleanReqId) as
      | { id: string; sender_id: string; receiver_id: string; status: string }
      | undefined;

    if (!reqRow) {
      throw new CommunityError('طلب الصداقة غير موجود.', 404, 'FRIEND_REQUEST_NOT_FOUND');
    }
    if (reqRow.receiver_id !== actorUserId) {
      throw new CommunityError('لا تملك صلاحية رفض هذا الطلب.', 403, 'FORBIDDEN_FRIEND_ACTION');
    }
    if (reqRow.status !== 'pending') {
      throw new CommunityError('تم التعامل مع طلب الصداقة هذا مسبقًا.', 409, 'FRIEND_REQUEST_NOT_PENDING');
    }

    const ts = nowIso();
    db.prepare(`
      UPDATE community_friend_requests
      SET status = 'rejected', responded_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(ts, cleanReqId);

    const relationship = getIndependentRelationshipStateInDb(db, actorUserId, reqRow.sender_id);
    return {
      requestId: cleanReqId,
      status: 'rejected',
      relationship,
    };
  });
}

export function cancelFriendRequest(
  actorUserId: string,
  requestId: string
): {
  requestId: string;
  status: 'cancelled';
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(actorUserId);
  const cleanReqId = String(requestId || '').trim();
  if (!cleanReqId) {
    throw new CommunityError('معرف طلب الصداقة غير صالح.', 400, 'INVALID_REQUEST_ID');
  }

  return runInCommunityTransaction((db) => {
    const reqRow = db
      .prepare('SELECT id, sender_id, receiver_id, status FROM community_friend_requests WHERE id = ?')
      .get(cleanReqId) as
      | { id: string; sender_id: string; receiver_id: string; status: string }
      | undefined;

    if (!reqRow) {
      throw new CommunityError('طلب الصداقة غير موجود.', 404, 'FRIEND_REQUEST_NOT_FOUND');
    }
    if (reqRow.sender_id !== actorUserId) {
      throw new CommunityError('يمكن لمرسل الطلب فقط إلغاؤه.', 403, 'FORBIDDEN_FRIEND_ACTION');
    }
    if (reqRow.status !== 'pending') {
      throw new CommunityError('لا يمكن إلغاء طلب لم يعد قيد الانتظار.', 409, 'FRIEND_REQUEST_NOT_PENDING');
    }

    const ts = nowIso();
    db.prepare(`
      UPDATE community_friend_requests
      SET status = 'cancelled', responded_at = ?
      WHERE id = ? AND status = 'pending'
    `).run(ts, cleanReqId);

    const relationship = getIndependentRelationshipStateInDb(db, actorUserId, reqRow.receiver_id);
    return {
      requestId: cleanReqId,
      status: 'cancelled',
      relationship,
    };
  });
}

export function removeFriend(
  actorUserId: string,
  targetUserId: string
): {
  removed: true;
  targetUserId: string;
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(actorUserId);
  const [userA, userB] = canonicalPair(actorUserId, targetUserId);

  return runInCommunityTransaction((db) => {
    // STRICT SEPARATION: Deletes ONLY from community_friendships — NEVER alters community_follows!
    const res = db
      .prepare('DELETE FROM community_friendships WHERE user_a_id = ? AND user_b_id = ?')
      .run(userA, userB);

    if (Number(res.changes || 0) === 0) {
      throw new CommunityError('لا توجد علاقة صداقة قائمة مع هذا المستخدم.', 404, 'FRIENDSHIP_NOT_FOUND');
    }

    reconcileUserCountersInTx(db, [actorUserId, targetUserId]);
    const relationship = getIndependentRelationshipStateInDb(db, actorUserId, targetUserId);
    return {
      removed: true,
      targetUserId,
      relationship,
    };
  });
}

export function listFriends(params: {
  userId: string;
  viewerId?: string | null;
  limit?: number;
  offset?: number;
}): CommunityPaginatedResult<CommunityProfilePublicDto> {
  const db = getCommunityDb();
  const targetProfile = ensureActiveCommunityProfile(params.userId);
  if (!canViewProfileDetails(db, targetProfile, params.viewerId)) {
    throw new CommunityError('قائمة الأصدقاء خاصة بهذا العضو.', 403, 'PROFILE_PRIVATE');
  }

  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_friendships f
      JOIN community_profiles p
        ON p.user_id = CASE WHEN f.user_a_id = ? THEN f.user_b_id ELSE f.user_a_id END
      WHERE (f.user_a_id = ? OR f.user_b_id = ?)
        AND p.deleted_at IS NULL AND p.is_suspended = 0
    `)
    .get(params.userId, params.userId, params.userId) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT p.*
      FROM community_friendships f
      JOIN community_profiles p
        ON p.user_id = CASE WHEN f.user_a_id = ? THEN f.user_b_id ELSE f.user_a_id END
      WHERE (f.user_a_id = ? OR f.user_b_id = ?)
        AND p.deleted_at IS NULL AND p.is_suspended = 0
      ORDER BY f.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(params.userId, params.userId, params.userId, limit, offset) as unknown as ProfileDbRow[];

  const total = Number(totalRow?.cnt || 0);
  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  const items = rows.map((r) =>
    mapProfileRowToPublicDto(r, getIndependentRelationshipStateInDb(db, params.viewerId, r.user_id), premMap)
  );

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

export function listIncomingFriendRequests(params: {
  userId: string;
  limit?: number;
  offset?: number;
}): CommunityPaginatedResult<CommunityFriendRequestDto> {
  ensureActiveCommunityProfile(params.userId);
  const db = getCommunityDb();
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_friend_requests r
      JOIN community_profiles p ON p.user_id = r.sender_id
      WHERE r.receiver_id = ? AND r.status = 'pending'
        AND p.deleted_at IS NULL AND p.is_suspended = 0
    `)
    .get(params.userId) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT
        r.id AS req_id,
        r.sender_id AS req_sender_id,
        r.receiver_id AS req_receiver_id,
        r.status AS req_status,
        r.created_at AS req_created_at,
        r.responded_at AS req_responded_at,
        p.*
      FROM community_friend_requests r
      JOIN community_profiles p ON p.user_id = r.sender_id
      WHERE r.receiver_id = ? AND r.status = 'pending'
        AND p.deleted_at IS NULL AND p.is_suspended = 0
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(params.userId, limit, offset) as Array<any>;

  const total = Number(totalRow?.cnt || 0);
  const items: CommunityFriendRequestDto[] = rows.map((r) => ({
    id: r.req_id,
    senderId: r.req_sender_id,
    receiverId: r.req_receiver_id,
    status: r.req_status,
    createdAt: r.req_created_at,
    respondedAt: r.req_responded_at || null,
    user: mapProfileRowToPublicDto(
      r as ProfileDbRow,
      getIndependentRelationshipStateInDb(db, params.userId, r.user_id)
    ),
  }));

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

export function listOutgoingFriendRequests(params: {
  userId: string;
  limit?: number;
  offset?: number;
}): CommunityPaginatedResult<CommunityFriendRequestDto> {
  ensureActiveCommunityProfile(params.userId);
  const db = getCommunityDb();
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_friend_requests r
      JOIN community_profiles p ON p.user_id = r.receiver_id
      WHERE r.sender_id = ? AND r.status = 'pending'
        AND p.deleted_at IS NULL AND p.is_suspended = 0
    `)
    .get(params.userId) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT
        r.id AS req_id,
        r.sender_id AS req_sender_id,
        r.receiver_id AS req_receiver_id,
        r.status AS req_status,
        r.created_at AS req_created_at,
        r.responded_at AS req_responded_at,
        p.*
      FROM community_friend_requests r
      JOIN community_profiles p ON p.user_id = r.receiver_id
      WHERE r.sender_id = ? AND r.status = 'pending'
        AND p.deleted_at IS NULL AND p.is_suspended = 0
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(params.userId, limit, offset) as Array<any>;

  const total = Number(totalRow?.cnt || 0);
  const items: CommunityFriendRequestDto[] = rows.map((r) => ({
    id: r.req_id,
    senderId: r.req_sender_id,
    receiverId: r.req_receiver_id,
    status: r.req_status,
    createdAt: r.req_created_at,
    respondedAt: r.req_responded_at || null,
    user: mapProfileRowToPublicDto(
      r as ProfileDbRow,
      getIndependentRelationshipStateInDb(db, params.userId, r.user_id)
    ),
  }));

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

// ============================================================================
// INDEPENDENT SYSTEM #2: ONE-WAY FOLLOWING
// (NEVER creates, modifies, or deletes rows in community_friendships/requests!)
// ============================================================================

export function followUser(
  followerId: string,
  targetUserId: string
): {
  following: true;
  targetUserId: string;
  followedAt: string;
  targetFollowersCount: number;
  actorFollowingCount: number;
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(followerId);
  ensureActiveCommunityProfile(targetUserId);

  if (followerId.trim() === targetUserId.trim()) {
    throw new CommunityError('لا يمكنك متابعة حسابك الشخصي.', 400, 'SELF_FOLLOW_FORBIDDEN');
  }

  return runInCommunityTransaction((db) => {
    const followerRow = getProfileRowById(db, followerId);
    const targetRow = getProfileRowById(db, targetUserId);
    if (!isProfileActive(followerRow) || !isProfileActive(targetRow)) {
      throw new CommunityError('المستخدم غير متاح للمتابعة.', 404, 'PROFILE_UNAVAILABLE');
    }

    const ts = nowIso();
    // STRICT SEPARATION: Inserts ONLY into community_follows — NEVER touches friendships!
    const res = db
      .prepare(`
        INSERT OR IGNORE INTO community_follows (follower_id, following_id, created_at)
        VALUES (?, ?, ?)
      `)
      .run(followerId, targetUserId, ts);

    if (Number(res.changes || 0) === 0) {
      throw new CommunityError('أنت تتابع هذا المستخدم بالفعل.', 409, 'ALREADY_FOLLOWING');
    }

    reconcileUserCountersInTx(db, [followerId, targetUserId]);

    const updatedTarget = getProfileRowById(db, targetUserId)!;
    const updatedFollower = getProfileRowById(db, followerId)!;
    const relationship = getIndependentRelationshipStateInDb(db, followerId, targetUserId);

    dispatchCommunityNotification({
      type: 'COMMUNITY_NEW_FOLLOWER',
      recipientUserId: targetUserId,
      actorUserId: followerId,
      titleAr: 'متابع جديد',
      bodyAr: `بدأ ${updatedFollower.display_name} بمتابعتك في مجتمع نبض الذهب مباشر`,
      titleEn: 'New Follower',
      bodyEn: `${updatedFollower.display_name} started following you on GoldPulse Live Community`,
      link: `/community/u/${encodeURIComponent(updatedFollower.username_slug)}`,
      dedupeKey: `comm:fl:${followerId}:${targetUserId}`,
      dedupeWindowMin: 60,
    });

    return {
      following: true,
      targetUserId,
      followedAt: ts,
      targetFollowersCount: Number(updatedTarget.followers_count || 0),
      actorFollowingCount: Number(updatedFollower.following_count || 0),
      relationship,
    };
  });
}

export function unfollowUser(
  followerId: string,
  targetUserId: string
): {
  following: false;
  targetUserId: string;
  targetFollowersCount: number;
  actorFollowingCount: number;
  relationship: CommunityIndependentRelationshipState;
} {
  ensureActiveCommunityProfile(followerId);

  if (followerId.trim() === targetUserId.trim()) {
    throw new CommunityError('لا يمكنك إلغاء متابعة حسابك الشخصي.', 400, 'SELF_UNFOLLOW_FORBIDDEN');
  }

  return runInCommunityTransaction((db) => {
    // STRICT SEPARATION: Deletes ONLY from community_follows — NEVER touches friendships!
    const res = db
      .prepare('DELETE FROM community_follows WHERE follower_id = ? AND following_id = ?')
      .run(followerId, targetUserId);

    if (Number(res.changes || 0) === 0) {
      throw new CommunityError('أنت لا تتابع هذا المستخدم حاليًا.', 404, 'NOT_FOLLOWING');
    }

    reconcileUserCountersInTx(db, [followerId, targetUserId]);

    const updatedTarget = getProfileRowById(db, targetUserId);
    const updatedFollower = getProfileRowById(db, followerId)!;
    const relationship = getIndependentRelationshipStateInDb(db, followerId, targetUserId);

    return {
      following: false,
      targetUserId,
      targetFollowersCount: Number(updatedTarget?.followers_count || 0),
      actorFollowingCount: Number(updatedFollower.following_count || 0),
      relationship,
    };
  });
}

export function listFollowers(params: {
  userId: string;
  viewerId?: string | null;
  limit?: number;
  offset?: number;
}): CommunityPaginatedResult<CommunityProfilePublicDto> {
  const db = getCommunityDb();
  const targetProfile = ensureActiveCommunityProfile(params.userId);
  if (!canViewProfileDetails(db, targetProfile, params.viewerId)) {
    throw new CommunityError('قائمة المتابعين خاصة بهذا العضو.', 403, 'PROFILE_PRIVATE');
  }

  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_follows fl
      JOIN community_profiles p ON p.user_id = fl.follower_id
      WHERE fl.following_id = ? AND p.deleted_at IS NULL AND p.is_suspended = 0
    `)
    .get(params.userId) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT p.*
      FROM community_follows fl
      JOIN community_profiles p ON p.user_id = fl.follower_id
      WHERE fl.following_id = ? AND p.deleted_at IS NULL AND p.is_suspended = 0
      ORDER BY fl.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(params.userId, limit, offset) as unknown as ProfileDbRow[];

  const total = Number(totalRow?.cnt || 0);
  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  const items = rows.map((r) =>
    mapProfileRowToPublicDto(r, getIndependentRelationshipStateInDb(db, params.viewerId, r.user_id), premMap)
  );

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

export function listFollowing(params: {
  userId: string;
  viewerId?: string | null;
  limit?: number;
  offset?: number;
}): CommunityPaginatedResult<CommunityProfilePublicDto> {
  const db = getCommunityDb();
  const targetProfile = ensureActiveCommunityProfile(params.userId);
  if (!canViewProfileDetails(db, targetProfile, params.viewerId)) {
    throw new CommunityError('قائمة الأشخاص الذين يتابعهم هذا العضو خاصة.', 403, 'PROFILE_PRIVATE');
  }

  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_follows fl
      JOIN community_profiles p ON p.user_id = fl.following_id
      WHERE fl.follower_id = ? AND p.deleted_at IS NULL AND p.is_suspended = 0
    `)
    .get(params.userId) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT p.*
      FROM community_follows fl
      JOIN community_profiles p ON p.user_id = fl.following_id
      WHERE fl.follower_id = ? AND p.deleted_at IS NULL AND p.is_suspended = 0
      ORDER BY fl.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(params.userId, limit, offset) as unknown as ProfileDbRow[];

  const total = Number(totalRow?.cnt || 0);
  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  const items = rows.map((r) =>
    mapProfileRowToPublicDto(r, getIndependentRelationshipStateInDb(db, params.viewerId, r.user_id), premMap)
  );

  return {
    items,
    total,
    limit,
    offset,
    hasMore: offset + items.length < total,
  };
}

// ============================================================================
// ACCOUNT DELETION COMPLIANCE HOOK & MODULE INITIALIZATION
// ============================================================================

export function purgeOrAnonymizeUserCommunityData(userId: string): {
  purged: boolean;
  affectedUsersReconciled: number;
} {
  const cleanId = String(userId || '').trim();
  if (!cleanId) return { purged: false, affectedUsersReconciled: 0 };

  return runInCommunityTransaction((db) => {
    const existing = getProfileRowById(db, cleanId);
    if (!existing) {
      return { purged: false, affectedUsersReconciled: 0 };
    }

    const friendRows = db
      .prepare('SELECT user_a_id, user_b_id FROM community_friendships WHERE user_a_id = ? OR user_b_id = ?')
      .all(cleanId, cleanId) as Array<{ user_a_id: string; user_b_id: string }>;
    const followerRows = db
      .prepare('SELECT follower_id FROM community_follows WHERE following_id = ?')
      .all(cleanId) as Array<{ follower_id: string }>;
    const followingRows = db
      .prepare('SELECT following_id FROM community_follows WHERE follower_id = ?')
      .all(cleanId) as Array<{ following_id: string }>;

    const affected = new Set<string>();
    for (const f of friendRows) {
      affected.add(f.user_a_id === cleanId ? f.user_b_id : f.user_a_id);
    }
    for (const fl of followerRows) affected.add(fl.follower_id);
    for (const fl of followingRows) affected.add(fl.following_id);
    affected.delete(cleanId);

    // Collect owned community uploaded media files & affected posts for counter reconciliation
    const ownedImages = db
      .prepare(`
        SELECT i.url, i.thumb_url
        FROM community_post_images i
        JOIN community_posts p ON p.id = i.post_id
        WHERE p.author_id = ?
      `)
      .all(cleanId) as Array<{ url: string; thumb_url: string | null }>;
    const likedPostIds = db
      .prepare('SELECT post_id FROM community_post_likes WHERE user_id = ?')
      .all(cleanId) as Array<{ post_id: string }>;
    const commentedPostIds = db
      .prepare('SELECT DISTINCT post_id FROM community_comments WHERE author_id = ?')
      .all(cleanId) as Array<{ post_id: string }>;
    const parentCommentIds = db
      .prepare('SELECT DISTINCT parent_comment_id FROM community_comments WHERE author_id = ? AND parent_comment_id IS NOT NULL')
      .all(cleanId) as Array<{ parent_comment_id: string }>;
    const likedCommentIds = db
      .prepare('SELECT comment_id FROM community_comment_likes WHERE user_id = ?')
      .all(cleanId) as Array<{ comment_id: string }>;

    const filesToRemove: Array<string | null> = [existing.avatar_url, existing.cover_url];
    for (const img of ownedImages) {
      filesToRemove.push(img.url, img.thumb_url);
    }

    // Collect private DM media files linked to the deleted user or their deleted conversations
    const dmMediaFiles = new Set<string>();
    const ownedDmUploads = db
      .prepare('SELECT filename FROM dm_media_uploads WHERE uploader_id = ?')
      .all(cleanId) as Array<{ filename: string }>;
    for (const row of ownedDmUploads) {
      if (row.filename) dmMediaFiles.add(row.filename);
    }
    const convDmMedia = db
      .prepare(`
        SELECT m.media_filename
        FROM dm_messages m
        JOIN dm_conversations c ON c.id = m.conversation_id
        WHERE (c.user_a_id = ? OR c.user_b_id = ?) AND m.media_filename IS NOT NULL
      `)
      .all(cleanId, cleanId) as Array<{ media_filename: string | null }>;
    for (const row of convDmMedia) {
      if (row.media_filename) dmMediaFiles.add(row.media_filename);
    }

    const ts = nowIso();
    const anonHandle = `deleted-${crypto.createHash('sha256').update(`${cleanId}:${ts}`).digest('hex').slice(0, 12)}`;

    db.prepare('DELETE FROM community_user_blocks WHERE blocker_id = ? OR blocked_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM community_dm_reports WHERE reporter_id = ? OR reported_user_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM dm_media_uploads WHERE uploader_id = ?').run(cleanId);
    db.prepare('DELETE FROM dm_conversations WHERE user_a_id = ? OR user_b_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM community_friendships WHERE user_a_id = ? OR user_b_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM community_friend_requests WHERE sender_id = ? OR receiver_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM community_follows WHERE follower_id = ? OR following_id = ?').run(cleanId, cleanId);
    db.prepare('DELETE FROM community_post_likes WHERE user_id = ?').run(cleanId);
    db.prepare('DELETE FROM community_post_bookmarks WHERE user_id = ?').run(cleanId);
    db.prepare('DELETE FROM community_poll_votes WHERE user_id = ?').run(cleanId);
    db.prepare('DELETE FROM community_comment_likes WHERE user_id = ?').run(cleanId);
    db.prepare('DELETE FROM community_reports WHERE reporter_id = ?').run(cleanId);
    db.prepare('DELETE FROM community_post_shares WHERE actor_key = ?').run(`u:${cleanId}`);

    db.prepare(`
      UPDATE community_posts
      SET status = 'deleted', content = '', deleted_at = ?, updated_at = ?
      WHERE author_id = ? AND deleted_at IS NULL
    `).run(ts, ts, cleanId);

    db.prepare(`
      DELETE FROM community_post_images
      WHERE post_id IN (SELECT id FROM community_posts WHERE author_id = ?)
    `).run(cleanId);

    db.prepare(`
      UPDATE community_comments
      SET status = 'deleted', content = '', deleted_at = ?, updated_at = ?
      WHERE author_id = ? AND deleted_at IS NULL
    `).run(ts, ts, cleanId);

    // Reconcile likes/comments counts on other users' posts & comments touched by deleted user
    const affectedPostSet = new Set([
      ...likedPostIds.map((r) => r.post_id),
      ...commentedPostIds.map((r) => r.post_id),
    ]);
    const reconcilePostStmt = db.prepare(`
      UPDATE community_posts
      SET
        likes_count = (SELECT COUNT(*) FROM community_post_likes WHERE post_id = community_posts.id),
        comments_count = (SELECT COUNT(*) FROM community_comments WHERE post_id = community_posts.id AND status = 'active' AND deleted_at IS NULL),
        shares_count = (SELECT COUNT(*) FROM community_post_shares WHERE post_id = community_posts.id)
      WHERE id = ?
    `);
    for (const pid of affectedPostSet) reconcilePostStmt.run(pid);

    const reconcileParentCommentStmt = db.prepare(`
      UPDATE community_comments
      SET replies_count = (SELECT COUNT(*) FROM community_comments c2 WHERE c2.parent_comment_id = community_comments.id AND c2.status = 'active' AND c2.deleted_at IS NULL)
      WHERE id = ?
    `);
    for (const r of parentCommentIds) reconcileParentCommentStmt.run(r.parent_comment_id);

    const reconcileCommentLikesStmt = db.prepare(`
      UPDATE community_comments
      SET likes_count = (SELECT COUNT(*) FROM community_comment_likes WHERE comment_id = community_comments.id)
      WHERE id = ?
    `);
    for (const r of likedCommentIds) reconcileCommentLikesStmt.run(r.comment_id);

    db.prepare(`
      UPDATE community_profiles
      SET username_slug = ?,
          display_name = 'مستخدم محذوف',
          avatar_url = NULL,
          cover_url = NULL,
          country = NULL,
          city = NULL,
          bio = NULL,
          role_badge = NULL,
          is_verified_admin = 0,
          verified_at = NULL,
          verified_by = NULL,
          is_public = 0,
          is_suspended = 1,
          friends_count = 0,
          followers_count = 0,
          following_count = 0,
          posts_count = 0,
          deleted_at = ?,
          updated_at = ?
      WHERE user_id = ?
    `).run(anonHandle, ts, ts, cleanId);

    reconcileUserCountersInTx(db, Array.from(affected));

    // Remove local community uploads & private DM media owned by deleted account (best-effort after DB changes)
    for (const fUrl of filesToRemove) {
      removeCommunityUploadedFileSafely(fUrl);
    }
    for (const dmFile of dmMediaFiles) {
      removePrivateDmMediaFileSafely(dmFile);
    }

    return {
      purged: true,
      affectedUsersReconciled: affected.size,
    };
  });
}

export function initCommunityModule(options?: {
  notifyUser?: CommunityNotificationHandler;
}): void {
  if (options?.notifyUser) {
    setCommunityNotificationHandler(options.notifyUser);
  }
  try {
    const health = getCommunityDbHealth();
    console.log(
      `[GoldPulse Live Community] Ready (SQLite WAL=${health.journalMode}, FK=${health.foreignKeys}, v${health.schemaVersion}, db=${health.dbPath})`
    );
  } catch (err: any) {
    console.error('[GoldPulse Live Community] Failed to initialize SQLite module:', err?.message || err);
  }
}
