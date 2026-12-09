import fs from 'fs';
import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getCommunityDb, runInCommunityTransaction } from './db';
import {
  areUsersFriendsInDb,
  canonicalPair,
  dispatchCommunityNotification,
  ensureActiveCommunityProfile,
  getIndependentRelationshipStateInDb,
  sanitizePlainText,
} from './communityService';
import { decryptDmText, encryptDmText } from './dmCrypto';
import { emitDmEvent } from './dmRealtimeBus';
import {
  removePrivateDmMediaFileSafely,
  resolvePrivateDmMediaFilePath,
  savePrivateDmImage,
} from './mediaService';
import { resolveActivePremiumMap, resolveUserVerification } from './verificationResolver';
import {
  CommunityError,
  type CommunityBlockedUserDto,
  type CommunityDmBox,
  type CommunityDmConversationDto,
  type CommunityDmMediaUploadResult,
  type CommunityDmMessageDto,
  type CommunityDmParticipantState,
  type CommunityDmPolicy,
  type CommunityDmReportDto,
  type CommunityDmUnreadSummaryDto,
  type CommunityProfilePublicDto,
} from './types';

const MAX_DM_TEXT_LENGTH = 2000;
const MAX_DM_REPORT_REASON_LENGTH = 400;
const VALID_DM_POLICIES = new Set<CommunityDmPolicy>(['requests', 'friends_only', 'none']);

interface ProfileLiteRow {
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
  is_public: number;
  is_suspended: number;
  dm_policy?: string | null;
  friends_count: number;
  followers_count: number;
  following_count: number;
  posts_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

interface ConvRow {
  id: string;
  pair_key: string;
  user_a_id: string;
  user_b_id: string;
  last_message_id: string | null;
  last_message_at: string | null;
  created_at: string;
  updated_at: string;
}

interface ParticipantRow {
  conversation_id: string;
  user_id: string;
  state: CommunityDmParticipantState;
  is_muted: number;
  is_archived: number;
  last_read_message_id: string | null;
  last_read_at: string | null;
  cleared_before_at: string | null;
  unread_count: number;
  updated_at: string;
}

interface MessageRow {
  id: string;
  conversation_id: string;
  sender_id: string;
  body_encrypted: string | null;
  media_id: string | null;
  media_filename: string | null;
  media_mime: string | null;
  media_width: number | null;
  media_height: number | null;
  media_size_bytes: number | null;
  status: 'active' | 'deleted';
  created_at: string;
  deleted_at: string | null;
}

function nowIso(): string {
  return new Date().toISOString();
}

function normalizeDmPolicy(raw: unknown): CommunityDmPolicy {
  const val = String(raw || 'requests').trim().toLowerCase() as CommunityDmPolicy;
  return VALID_DM_POLICIES.has(val) ? val : 'requests';
}

function sanitizeDmMessageText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, MAX_DM_TEXT_LENGTH);
}

function getProfileLite(db: DatabaseSync, userId: string): ProfileLiteRow | null {
  const row = db
    .prepare('SELECT * FROM community_profiles WHERE user_id = ?')
    .get(userId) as unknown as ProfileLiteRow | undefined;
  return row || null;
}

function isActiveProfile(row: ProfileLiteRow | null | undefined): row is ProfileLiteRow {
  return Boolean(row && !row.deleted_at && Number(row.is_suspended) === 0);
}

export function getBlockPairStatusInDb(
  db: DatabaseSync,
  viewerId: string,
  targetUserId: string
): { isBlockedByMe: boolean; hasBlockedMe: boolean; eitherBlocked: boolean } {
  if (!viewerId || !targetUserId || viewerId === targetUserId) {
    return { isBlockedByMe: false, hasBlockedMe: false, eitherBlocked: false };
  }
  const rows = db
    .prepare(`
      SELECT blocker_id, blocked_id
      FROM community_user_blocks
      WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?)
    `)
    .all(viewerId, targetUserId, targetUserId, viewerId) as Array<{ blocker_id: string; blocked_id: string }>;

  let isBlockedByMe = false;
  let hasBlockedMe = false;
  for (const r of rows) {
    if (r.blocker_id === viewerId && r.blocked_id === targetUserId) isBlockedByMe = true;
    if (r.blocker_id === targetUserId && r.blocked_id === viewerId) hasBlockedMe = true;
  }
  return {
    isBlockedByMe,
    hasBlockedMe,
    eitherBlocked: isBlockedByMe || hasBlockedMe,
  };
}

function mapPeerProfile(
  db: DatabaseSync,
  row: ProfileLiteRow,
  viewerId: string,
  premMap: Map<string, boolean>,
  blockStatus: { isBlockedByMe: boolean; hasBlockedMe: boolean }
): CommunityProfilePublicDto {
  const hasPremium = premMap.get(row.user_id) === true;
  const ver = resolveUserVerification(row.is_verified_admin, hasPremium);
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
    dmPolicy: normalizeDmPolicy(row.dm_policy),
    isBlockedByMe: blockStatus.isBlockedByMe,
    hasBlockedMe: blockStatus.hasBlockedMe,
    friendsCount: Number(row.friends_count || 0),
    followersCount: Number(row.followers_count || 0),
    followingCount: Number(row.following_count || 0),
    postsCount: Number(row.posts_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    relationship: getIndependentRelationshipStateInDb(db, viewerId, row.user_id),
  };
}

function mapMessageRowToDto(row: MessageRow, viewerId: string): CommunityDmMessageDto {
  const isDeleted = row.status === 'deleted';
  const decrypted = isDeleted ? '' : decryptDmText(row.body_encrypted);
  return {
    id: row.id,
    conversationId: row.conversation_id,
    senderId: row.sender_id,
    content: decrypted,
    media:
      !isDeleted && row.media_id
        ? {
            mediaId: row.media_id,
            mimeType: 'image/webp',
            width: row.media_width ?? null,
            height: row.media_height ?? null,
            sizeBytes: row.media_size_bytes ?? null,
          }
        : null,
    status: row.status,
    createdAt: row.created_at,
    deletedAt: row.deleted_at || null,
    isOwn: row.sender_id === viewerId,
  };
}

function hydrateConversationForUserInDb(
  db: DatabaseSync,
  conv: ConvRow,
  viewerId: string,
  premMap?: Map<string, boolean>
): CommunityDmConversationDto | null {
  const peerId = conv.user_a_id === viewerId ? conv.user_b_id : conv.user_a_id;
  const myPart = db
    .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
    .get(conv.id, viewerId) as unknown as ParticipantRow | undefined;
  const peerPart = db
    .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
    .get(conv.id, peerId) as unknown as ParticipantRow | undefined;

  if (!myPart || !peerPart) return null;

  const peerRow = getProfileLite(db, peerId);
  if (!peerRow) return null;

  const resolvedPremMap = premMap || resolveActivePremiumMap([peerId]);
  const blockStatus = getBlockPairStatusInDb(db, viewerId, peerId);
  const isFriend = areUsersFriendsInDb(db, viewerId, peerId);

  let lastMsg: MessageRow | undefined;
  if (conv.last_message_id) {
    lastMsg = db
      .prepare('SELECT * FROM dm_messages WHERE id = ?')
      .get(conv.last_message_id) as unknown as MessageRow | undefined;
    if (lastMsg && myPart.cleared_before_at && lastMsg.created_at <= myPart.cleared_before_at) {
      lastMsg = undefined;
    }
  }

  let lastMessagePreview: string | null = null;
  let lastMessageHasImage = false;
  let lastMessageSenderId: string | null = null;
  let lastMessageAt: string | null = null;

  if (lastMsg) {
    lastMessageSenderId = lastMsg.sender_id;
    lastMessageAt = lastMsg.created_at;
    if (lastMsg.status === 'deleted') {
      lastMessagePreview = 'تم حذف هذه الرسالة';
    } else {
      const dec = decryptDmText(lastMsg.body_encrypted);
      lastMessageHasImage = Boolean(lastMsg.media_id);
      lastMessagePreview = dec ? dec.slice(0, 120) : lastMessageHasImage ? 'صورة' : null;
    }
  }

  let outgoingRequestSentCount = 0;
  if (peerPart.state === 'request_pending' && !isFriend) {
    const cntRow = peerPart.cleared_before_at
      ? (db
          .prepare(`
            SELECT COUNT(*) AS cnt
            FROM dm_messages
            WHERE conversation_id = ? AND sender_id = ? AND status = 'active' AND created_at > ?
          `)
          .get(conv.id, viewerId, peerPart.cleared_before_at) as { cnt: number })
      : (db
          .prepare(`
            SELECT COUNT(*) AS cnt
            FROM dm_messages
            WHERE conversation_id = ? AND sender_id = ? AND status = 'active'
          `)
          .get(conv.id, viewerId) as { cnt: number });
    outgoingRequestSentCount = Number(cntRow?.cnt || 0);
  }

  let canSendMessage = true;
  let cannotSendReason: string | null = null;

  if (!isActiveProfile(peerRow)) {
    canSendMessage = false;
    cannotSendReason = 'هذا الحساب غير متاح للمراسلة حاليًا.';
  } else if (blockStatus.isBlockedByMe) {
    canSendMessage = false;
    cannotSendReason = 'قمت بحظر هذا المستخدم. فك الحظر لاستئناف المراسلة.';
  } else if (blockStatus.hasBlockedMe) {
    canSendMessage = false;
    cannotSendReason = 'لا يمكنك إرسال رسائل إلى هذا المستخدم حاليًا.';
  } else if (peerPart.state === 'request_pending' && !isFriend && outgoingRequestSentCount >= 1) {
    canSendMessage = false;
    cannotSendReason = 'يمكنك إرسال رسالة واحدة فقط حتى يقبل المستلم طلب المراسلة.';
  }

  // PRIVACY GUARD: Hide recipient read receipts while conversation is still a pending request!
  const peerLastReadMessageId =
    peerPart.state === 'accepted' ? peerPart.last_read_message_id || null : null;

  return {
    id: conv.id,
    peer: mapPeerProfile(db, peerRow, viewerId, resolvedPremMap, blockStatus),
    myState: myPart.state,
    peerState: peerPart.state,
    isFriend,
    isMuted: Number(myPart.is_muted) === 1,
    isArchived: Number(myPart.is_archived) === 1,
    isBlockedByMe: blockStatus.isBlockedByMe,
    hasBlockedMe: blockStatus.hasBlockedMe,
    unreadCount: Number(myPart.unread_count || 0),
    lastMessagePreview,
    lastMessageHasImage,
    lastMessageSenderId,
    lastMessageAt,
    myLastReadMessageId: myPart.last_read_message_id || null,
    peerLastReadMessageId,
    outgoingRequestSentCount,
    canSendMessage,
    cannotSendReason,
    createdAt: conv.created_at,
    updatedAt: conv.updated_at,
  };
}

// ============================================================================
// USER BLOCKING (INDEPENDENT OF FRIENDS & FOLLOWING)
// ============================================================================

export function blockUser(
  blockerId: string,
  targetUserId: string
): { blocked: true; targetUserId: string } {
  ensureActiveCommunityProfile(blockerId);
  const cleanTarget = String(targetUserId || '').trim();
  canonicalPair(blockerId, cleanTarget); // Validates non-empty and prevents self-block

  return runInCommunityTransaction((db) => {
    const targetRow = getProfileLite(db, cleanTarget);
    if (!targetRow || targetRow.deleted_at) {
      throw new CommunityError('المستخدم غير موجود.', 404, 'PROFILE_NOT_FOUND');
    }

    const ts = nowIso();
    db.prepare(`
      INSERT OR IGNORE INTO community_user_blocks (blocker_id, blocked_id, created_at)
      VALUES (?, ?, ?)
    `).run(blockerId, cleanTarget, ts);

    // Clear unread counts on any shared conversation for blocker
    const [, , pairKey] = canonicalPair(blockerId, cleanTarget);
    const conv = db
      .prepare('SELECT id FROM dm_conversations WHERE pair_key = ?')
      .get(pairKey) as { id: string } | undefined;
    if (conv) {
      db.prepare(`
        UPDATE dm_participants
        SET unread_count = 0, updated_at = ?
        WHERE conversation_id = ? AND user_id = ?
      `).run(ts, conv.id, blockerId);
    }

    emitDmEvent([blockerId, cleanTarget], 'dm:block_changed', {
      conversationId: conv?.id || null,
      blockerId,
      targetUserId: cleanTarget,
      blocked: true,
    });

    return { blocked: true, targetUserId: cleanTarget };
  });
}

export function unblockUser(
  blockerId: string,
  targetUserId: string
): { blocked: false; targetUserId: string } {
  ensureActiveCommunityProfile(blockerId);
  const cleanTarget = String(targetUserId || '').trim();
  canonicalPair(blockerId, cleanTarget);

  return runInCommunityTransaction((db) => {
    db.prepare('DELETE FROM community_user_blocks WHERE blocker_id = ? AND blocked_id = ?').run(
      blockerId,
      cleanTarget
    );

    const [, , pairKey] = canonicalPair(blockerId, cleanTarget);
    const conv = db
      .prepare('SELECT id FROM dm_conversations WHERE pair_key = ?')
      .get(pairKey) as { id: string } | undefined;

    emitDmEvent([blockerId, cleanTarget], 'dm:block_changed', {
      conversationId: conv?.id || null,
      blockerId,
      targetUserId: cleanTarget,
      blocked: false,
    });

    return { blocked: false, targetUserId: cleanTarget };
  });
}

export function listBlockedUsers(userId: string): { items: CommunityBlockedUserDto[] } {
  ensureActiveCommunityProfile(userId);
  const db = getCommunityDb();
  const rows = db
    .prepare(`
      SELECT p.user_id, p.username_slug, p.display_name, p.avatar_url, p.is_verified_admin, b.created_at AS blocked_at
      FROM community_user_blocks b
      JOIN community_profiles p ON p.user_id = b.blocked_id
      WHERE b.blocker_id = ? AND p.deleted_at IS NULL
      ORDER BY b.created_at DESC
    `)
    .all(userId) as Array<{
    user_id: string;
    username_slug: string;
    display_name: string;
    avatar_url: string | null;
    is_verified_admin?: number;
    blocked_at: string;
  }>;

  const premMap = resolveActivePremiumMap(rows.map((r) => r.user_id));
  return {
    items: rows.map((r) => {
      const ver = resolveUserVerification(r.is_verified_admin, premMap.get(r.user_id) === true);
      return {
        userId: r.user_id,
        username: r.username_slug,
        displayName: r.display_name,
        avatarUrl: r.avatar_url || null,
        isVerified: ver.isVerified,
        verificationSource: ver.verificationSource,
        blockedAt: r.blocked_at,
      };
    }),
  };
}

// ============================================================================
// DM PRIVACY POLICY
// ============================================================================

export function updateMyDmPolicy(
  userId: string,
  rawPolicy: unknown
): { dmPolicy: CommunityDmPolicy } {
  ensureActiveCommunityProfile(userId);
  const candidate = String(rawPolicy || '').trim().toLowerCase() as CommunityDmPolicy;
  if (!VALID_DM_POLICIES.has(candidate)) {
    throw new CommunityError(
      'خيار خصوصية الرسائل غير صالح (المتاح: requests, friends_only, none).',
      400,
      'INVALID_DM_POLICY'
    );
  }
  return runInCommunityTransaction((db) => {
    db.prepare('UPDATE community_profiles SET dm_policy = ?, updated_at = ? WHERE user_id = ?').run(
      candidate,
      nowIso(),
      userId
    );
    return { dmPolicy: candidate };
  });
}

// ============================================================================
// CONVERSATIONS, INBOX, MESSAGE REQUESTS & UNREAD SUMMARY
// ============================================================================

function ensureConversationInTx(
  db: DatabaseSync,
  actorId: string,
  targetUserId: string
): { conv: ConvRow; isNew: boolean } {
  const [userA, userB, pairKey] = canonicalPair(actorId, targetUserId);
  const actorRow = getProfileLite(db, actorId);
  const targetRow = getProfileLite(db, targetUserId);

  if (!isActiveProfile(actorRow) || !isActiveProfile(targetRow)) {
    throw new CommunityError('المستخدم غير متاح للمراسلة حاليًا.', 404, 'PROFILE_UNAVAILABLE');
  }

  const blockStatus = getBlockPairStatusInDb(db, actorId, targetUserId);
  if (blockStatus.eitherBlocked) {
    throw new CommunityError(
      blockStatus.isBlockedByMe
        ? 'لا يمكنك مراسلة مستخدم قمت بحظره. فك الحظر أولًا.'
        : 'لا يمكنك إرسال رسائل إلى هذا المستخدم حاليًا.',
      403,
      'USER_BLOCKED'
    );
  }

  const existing = db
    .prepare('SELECT * FROM dm_conversations WHERE pair_key = ?')
    .get(pairKey) as unknown as ConvRow | undefined;

  const isFriend = areUsersFriendsInDb(db, actorId, targetUserId);
  const ts = nowIso();

  if (existing) {
    const actorPart = db
      .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
      .get(existing.id, actorId) as unknown as ParticipantRow | undefined;
    const targetPart = db
      .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
      .get(existing.id, targetUserId) as unknown as ParticipantRow | undefined;

    if (!actorPart) {
      db.prepare(`
        INSERT OR IGNORE INTO dm_participants (conversation_id, user_id, state, updated_at)
        VALUES (?, ?, 'accepted', ?)
      `).run(existing.id, actorId, ts);
    } else if (actorPart.state === 'declined') {
      db.prepare(`
        UPDATE dm_participants
        SET state = 'accepted', is_archived = 0, updated_at = ?
        WHERE conversation_id = ? AND user_id = ?
      `).run(ts, existing.id, actorId);
    }

    if (!targetPart) {
      db.prepare(`
        INSERT OR IGNORE INTO dm_participants (conversation_id, user_id, state, updated_at)
        VALUES (?, ?, ?, ?)
      `).run(existing.id, targetUserId, isFriend ? 'accepted' : 'request_pending', ts);
    } else if (isFriend && targetPart.state === 'request_pending') {
      db.prepare(`
        UPDATE dm_participants
        SET state = 'accepted', updated_at = ?
        WHERE conversation_id = ? AND user_id = ?
      `).run(ts, existing.id, targetUserId);
    }

    return { conv: existing, isNew: false };
  }

  // Enforce recipient DM privacy policy when starting a new conversation
  const targetPolicy = normalizeDmPolicy(targetRow.dm_policy);
  if (targetPolicy === 'none') {
    throw new CommunityError(
      'أغلق هذا المستخدم استقبال الرسائل الخاصة الجديدة.',
      403,
      'DM_DISABLED_BY_USER'
    );
  }
  if (targetPolicy === 'friends_only' && !isFriend) {
    throw new CommunityError(
      'يسمح هذا المستخدم بالرسائل الخاصة من الأصدقاء فقط.',
      403,
      'DM_FRIENDS_ONLY'
    );
  }

  const newConvId = `dmc_${crypto.randomBytes(10).toString('hex')}`;
  // Race-safe creation via UNIQUE(pair_key) + INSERT OR IGNORE
  db.prepare(`
    INSERT OR IGNORE INTO dm_conversations (
      id, pair_key, user_a_id, user_b_id, last_message_id, last_message_at, created_at, updated_at
    ) VALUES (?, ?, ?, ?, NULL, NULL, ?, ?)
  `).run(newConvId, pairKey, userA, userB, ts, ts);

  const conv = db
    .prepare('SELECT * FROM dm_conversations WHERE pair_key = ?')
    .get(pairKey) as unknown as ConvRow;

  const targetInitialState: CommunityDmParticipantState = isFriend ? 'accepted' : 'request_pending';

  db.prepare(`
    INSERT OR IGNORE INTO dm_participants (
      conversation_id, user_id, state, is_muted, is_archived, unread_count, updated_at
    ) VALUES (?, ?, 'accepted', 0, 0, 0, ?)
  `).run(conv.id, actorId, ts);

  db.prepare(`
    INSERT OR IGNORE INTO dm_participants (
      conversation_id, user_id, state, is_muted, is_archived, unread_count, updated_at
    ) VALUES (?, ?, ?, 0, 0, 0, ?)
  `).run(conv.id, targetUserId, targetInitialState, ts);

  return { conv, isNew: conv.id === newConvId };
}

export function getOrStartDmConversation(
  actorId: string,
  targetUserId: string
): { conversation: CommunityDmConversationDto; isNew: boolean } {
  ensureActiveCommunityProfile(actorId);
  ensureActiveCommunityProfile(targetUserId);

  return runInCommunityTransaction((db) => {
    const { conv, isNew } = ensureConversationInTx(db, actorId, targetUserId);
    const dto = hydrateConversationForUserInDb(db, conv, actorId);
    if (!dto) {
      throw new CommunityError('تعذر تهيئة المحادثة.', 500, 'DM_INIT_FAILED');
    }
    return { conversation: dto, isNew };
  });
}

export function getDmUnreadSummary(userId: string): CommunityDmUnreadSummaryDto {
  ensureActiveCommunityProfile(userId);
  const db = getCommunityDb();

  const inboxRow = db
    .prepare(`
      SELECT COALESCE(SUM(p.unread_count), 0) AS total_unread
      FROM dm_participants p
      JOIN dm_conversations c ON c.id = p.conversation_id
      WHERE p.user_id = ?
        AND p.state = 'accepted'
        AND p.is_archived = 0
        AND NOT EXISTS (
          SELECT 1 FROM community_user_blocks b
          WHERE (b.blocker_id = ? AND b.blocked_id = CASE WHEN c.user_a_id = ? THEN c.user_b_id ELSE c.user_a_id END)
             OR (b.blocked_id = ? AND b.blocker_id = CASE WHEN c.user_a_id = ? THEN c.user_b_id ELSE c.user_a_id END)
        )
    `)
    .get(userId, userId, userId, userId, userId) as { total_unread: number };

  const reqRow = db
    .prepare(`
      SELECT COUNT(*) AS req_count
      FROM dm_participants p
      JOIN dm_conversations c ON c.id = p.conversation_id
      WHERE p.user_id = ?
        AND p.state = 'request_pending'
        AND c.last_message_id IS NOT NULL
        AND NOT EXISTS (
          SELECT 1 FROM community_user_blocks b
          WHERE (b.blocker_id = ? AND b.blocked_id = CASE WHEN c.user_a_id = ? THEN c.user_b_id ELSE c.user_a_id END)
             OR (b.blocked_id = ? AND b.blocker_id = CASE WHEN c.user_a_id = ? THEN c.user_b_id ELSE c.user_a_id END)
        )
    `)
    .get(userId, userId, userId, userId, userId) as { req_count: number };

  const inboxUnread = Number(inboxRow?.total_unread || 0);
  const requestsCount = Number(reqRow?.req_count || 0);
  return {
    inboxUnread,
    requestsCount,
    totalBadge: inboxUnread + requestsCount,
  };
}

export function listDmConversations(params: {
  userId: string;
  box?: CommunityDmBox;
  q?: string;
  limit?: number;
  offset?: number;
}): {
  items: CommunityDmConversationDto[];
  total: number;
  summary: CommunityDmUnreadSummaryDto;
  hasMore: boolean;
} {
  ensureActiveCommunityProfile(params.userId);
  const db = getCommunityDb();
  const box: CommunityDmBox = params.box === 'requests' ? 'requests' : 'inbox';
  const limit = Math.min(50, Math.max(1, Number(params.limit) || 25));
  const offset = Math.max(0, Number(params.offset) || 0);
  const q = sanitizePlainText(params.q || '', 60);

  const clauses: string[] = ['p.user_id = ?', 'pr.deleted_at IS NULL'];
  const bind: Array<string | number> = [params.userId];

  if (box === 'requests') {
    clauses.push("p.state = 'request_pending'");
    clauses.push('c.last_message_id IS NOT NULL');
    clauses.push(`
      NOT EXISTS (
        SELECT 1 FROM community_user_blocks b
        WHERE (b.blocker_id = ? AND b.blocked_id = pr.user_id)
           OR (b.blocked_id = ? AND b.blocker_id = pr.user_id)
      )
    `);
    bind.push(params.userId, params.userId);
  } else {
    clauses.push("p.state = 'accepted'");
    clauses.push('p.is_archived = 0');
  }

  if (q) {
    const pat = `%${q.replace(/[%_\\]/g, '\\$&')}%`;
    clauses.push("(pr.display_name LIKE ? ESCAPE '\\' OR pr.username_slug LIKE ? ESCAPE '\\')");
    bind.push(pat, pat);
  }

  const whereSql = `WHERE ${clauses.join(' AND ')}`;
  const joinSql = `
    FROM dm_participants p
    JOIN dm_conversations c ON c.id = p.conversation_id
    JOIN community_profiles pr ON pr.user_id = CASE WHEN c.user_a_id = p.user_id THEN c.user_b_id ELSE c.user_a_id END
  `;

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS cnt ${joinSql} ${whereSql}`)
    .get(...bind) as { cnt: number };

  const convRows = db
    .prepare(`
      SELECT c.*
      ${joinSql}
      ${whereSql}
      ORDER BY COALESCE(c.last_message_at, c.updated_at) DESC, c.id DESC
      LIMIT ? OFFSET ?
    `)
    .all(...bind, limit, offset) as unknown as ConvRow[];

  const peerIds = convRows.map((c) => (c.user_a_id === params.userId ? c.user_b_id : c.user_a_id));
  const premMap = resolveActivePremiumMap(peerIds);

  const items: CommunityDmConversationDto[] = [];
  for (const conv of convRows) {
    const dto = hydrateConversationForUserInDb(db, conv, params.userId, premMap);
    if (dto) items.push(dto);
  }

  const total = Number(totalRow?.cnt || 0);
  return {
    items,
    total,
    summary: getDmUnreadSummary(params.userId),
    hasMore: offset + items.length < total,
  };
}

// ============================================================================
// MESSAGES (ENCRYPTED AT REST, STRICT PARTICIPANT ISOLATION)
// ============================================================================

function assertParticipantInDb(
  db: DatabaseSync,
  conversationId: string,
  userId: string
): { conv: ConvRow; myPart: ParticipantRow; peerId: string; peerPart: ParticipantRow } {
  const cleanConvId = String(conversationId || '').trim();
  if (!cleanConvId) {
    throw new CommunityError('معرف المحادثة غير صالح.', 400, 'INVALID_CONVERSATION_ID');
  }
  const conv = db
    .prepare('SELECT * FROM dm_conversations WHERE id = ?')
    .get(cleanConvId) as unknown as ConvRow | undefined;

  if (!conv) {
    throw new CommunityError('المحادثة غير موجودة.', 404, 'DM_CONVERSATION_NOT_FOUND');
  }

  if (conv.user_a_id !== userId && conv.user_b_id !== userId) {
    throw new CommunityError(
      'غير مصرح لك بالوصول إلى هذه المحادثة الخاصة.',
      403,
      'DM_FORBIDDEN'
    );
  }

  const peerId = conv.user_a_id === userId ? conv.user_b_id : conv.user_a_id;
  const myPart = db
    .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
    .get(conv.id, userId) as unknown as ParticipantRow | undefined;
  const peerPart = db
    .prepare('SELECT * FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
    .get(conv.id, peerId) as unknown as ParticipantRow | undefined;

  if (!myPart || !peerPart) {
    throw new CommunityError('غير مصرح لك بالوصول إلى هذه المحادثة الخاصة.', 403, 'DM_FORBIDDEN');
  }

  return { conv, myPart, peerId, peerPart };
}

export function listDmMessages(params: {
  userId: string;
  conversationId: string;
  limit?: number;
  cursor?: string | null;
}): {
  conversation: CommunityDmConversationDto;
  items: CommunityDmMessageDto[];
  nextCursor: string | null;
  hasMore: boolean;
} {
  ensureActiveCommunityProfile(params.userId);
  const db = getCommunityDb();
  const { conv, myPart } = assertParticipantInDb(db, params.conversationId, params.userId);

  const limit = Math.min(60, Math.max(1, Number(params.limit) || 35));
  const clauses: string[] = ['conversation_id = ?'];
  const bind: Array<string | number> = [conv.id];

  if (myPart.cleared_before_at) {
    clauses.push('created_at > ?');
    bind.push(myPart.cleared_before_at);
  }

  if (params.cursor && typeof params.cursor === 'string' && params.cursor.includes('|')) {
    const [curCreated, curId] = params.cursor.split('|');
    if (curCreated && curId) {
      clauses.push('(created_at < ? OR (created_at = ? AND id < ?))');
      bind.push(curCreated, curCreated, curId);
    }
  }

  const rowsDesc = db
    .prepare(`
      SELECT *
      FROM dm_messages
      WHERE ${clauses.join(' AND ')}
      ORDER BY created_at DESC, id DESC
      LIMIT ?
    `)
    .all(...bind, limit + 1) as unknown as MessageRow[];

  const hasMore = rowsDesc.length > limit;
  const sliceDesc = hasMore ? rowsDesc.slice(0, limit) : rowsDesc;
  const oldest = sliceDesc[sliceDesc.length - 1];
  const nextCursor = hasMore && oldest ? `${oldest.created_at}|${oldest.id}` : null;

  const itemsChronological = sliceDesc.reverse().map((r) => mapMessageRowToDto(r, params.userId));
  const conversation = hydrateConversationForUserInDb(db, conv, params.userId)!;

  return {
    conversation,
    items: itemsChronological,
    nextCursor,
    hasMore,
  };
}

export async function uploadDmPrivateImage(params: {
  userId: string;
  dataUrl: unknown;
}): Promise<CommunityDmMediaUploadResult> {
  ensureActiveCommunityProfile(params.userId);
  const saved = await savePrivateDmImage({
    dataUrl: params.dataUrl,
    userId: params.userId,
  });

  runInCommunityTransaction((db) => {
    db.prepare(`
      INSERT INTO dm_media_uploads (
        id, uploader_id, conversation_id, filename, mime_type, width, height, size_bytes, created_at
      ) VALUES (?, ?, NULL, ?, 'image/webp', ?, ?, ?, ?)
    `).run(
      saved.mediaId,
      params.userId,
      saved.filename,
      saved.width,
      saved.height,
      saved.sizeBytes,
      nowIso()
    );
  });

  return {
    success: true,
    mediaId: saved.mediaId,
    mimeType: 'image/webp',
    width: saved.width,
    height: saved.height,
    sizeBytes: saved.sizeBytes,
  };
}

export function resolveAuthorizedDmMedia(params: {
  viewerId: string;
  mediaId: string;
}): { filePath: string; mimeType: 'image/webp'; sizeBytes: number } {
  ensureActiveCommunityProfile(params.viewerId);
  const cleanId = String(params.mediaId || '').trim();
  if (!cleanId) {
    throw new CommunityError('معرف الصورة غير صالح.', 400, 'INVALID_DM_MEDIA_ID');
  }

  const db = getCommunityDb();
  const row = db
    .prepare('SELECT * FROM dm_media_uploads WHERE id = ?')
    .get(cleanId) as
    | {
        id: string;
        uploader_id: string;
        conversation_id: string | null;
        filename: string;
        size_bytes: number;
      }
    | undefined;

  if (!row) {
    throw new CommunityError('الصورة غير موجودة.', 404, 'DM_MEDIA_NOT_FOUND');
  }

  if (!row.conversation_id) {
    // Unsent preview image: strictly accessible ONLY by the original uploader
    if (row.uploader_id !== params.viewerId) {
      throw new CommunityError('غير مصرح لك بعرض هذه الصورة الخاصة.', 403, 'DM_MEDIA_FORBIDDEN');
    }
  } else {
    // Sent DM image: strictly accessible ONLY by active conversation participants
    const part = db
      .prepare('SELECT cleared_before_at FROM dm_participants WHERE conversation_id = ? AND user_id = ?')
      .get(row.conversation_id, params.viewerId) as { cleared_before_at: string | null } | undefined;

    if (!part) {
      throw new CommunityError('غير مصرح لك بعرض وسائط محادثة لست طرفًا فيها.', 403, 'DM_MEDIA_FORBIDDEN');
    }

    const msg = db
      .prepare('SELECT status, created_at FROM dm_messages WHERE media_id = ? LIMIT 1')
      .get(cleanId) as { status: string; created_at: string } | undefined;
    if (msg && msg.status === 'deleted') {
      throw new CommunityError('تم حذف هذه الصورة.', 404, 'DM_MEDIA_DELETED');
    }
    if (msg && part.cleared_before_at && msg.created_at <= part.cleared_before_at) {
      throw new CommunityError('الصورة غير متاحة.', 404, 'DM_MEDIA_NOT_FOUND');
    }
  }

  const filePath = resolvePrivateDmMediaFilePath(row.filename);
  if (!filePath || !fs.existsSync(filePath)) {
    throw new CommunityError('ملف الصورة غير موجود على الخادم.', 404, 'DM_MEDIA_FILE_MISSING');
  }

  return {
    filePath,
    mimeType: 'image/webp',
    sizeBytes: Number(row.size_bytes || 0),
  };
}

export function sendDirectMessage(params: {
  senderId: string;
  conversationId?: string | null;
  targetUserId?: string | null;
  content?: unknown;
  mediaId?: unknown;
  videoUrl?: unknown;
  mediaType?: unknown;
}): {
  message: CommunityDmMessageDto;
  conversation: CommunityDmConversationDto;
} {
  ensureActiveCommunityProfile(params.senderId);

  if (params.videoUrl || (typeof params.mediaType === 'string' && /video|audio|reel|story/i.test(params.mediaType))) {
    throw new CommunityError(
      'الفيديو والملفات الصوتية غير مسموحة في الرسائل الخاصة. يُسمح بالنصوص والصور الثابتة فقط.',
      400,
      'DM_VIDEO_FORBIDDEN'
    );
  }

  const content = sanitizeDmMessageText(params.content ?? '');
  const mediaId = typeof params.mediaId === 'string' && params.mediaId.trim() ? params.mediaId.trim() : null;

  if (!content && !mediaId) {
    throw new CommunityError('لا يمكن إرسال رسالة فارغة. اكتب نصًا أو أرفق صورة ثابتة.', 400, 'EMPTY_DM_MESSAGE');
  }

  return runInCommunityTransaction((db) => {
    let conv: ConvRow;
    let senderPart: ParticipantRow;
    let recipientId: string;
    let recipientPart: ParticipantRow;

    if (params.conversationId && String(params.conversationId).trim()) {
      const resolved = assertParticipantInDb(db, String(params.conversationId).trim(), params.senderId);
      conv = resolved.conv;
      senderPart = resolved.myPart;
      recipientId = resolved.peerId;
      recipientPart = resolved.peerPart;
    } else if (params.targetUserId && String(params.targetUserId).trim()) {
      const targetId = String(params.targetUserId).trim();
      ensureActiveCommunityProfile(targetId);
      const ensured = ensureConversationInTx(db, params.senderId, targetId);
      conv = ensured.conv;
      const resolved = assertParticipantInDb(db, conv.id, params.senderId);
      senderPart = resolved.myPart;
      recipientId = resolved.peerId;
      recipientPart = resolved.peerPart;
    } else {
      throw new CommunityError('يجب تحديد المحادثة أو المستخدم المستلم.', 400, 'MISSING_DM_TARGET');
    }

    const senderProfile = getProfileLite(db, params.senderId);
    const recipientProfile = getProfileLite(db, recipientId);
    if (!isActiveProfile(senderProfile) || !isActiveProfile(recipientProfile)) {
      throw new CommunityError('المستخدم غير متاح لاستقبال الرسائل حاليًا.', 404, 'PROFILE_UNAVAILABLE');
    }

    const blockStatus = getBlockPairStatusInDb(db, params.senderId, recipientId);
    if (blockStatus.eitherBlocked) {
      throw new CommunityError(
        blockStatus.isBlockedByMe
          ? 'قمت بحظر هذا المستخدم. فك الحظر قبل إرسال رسائل.'
          : 'لا يمكنك إرسال رسائل إلى هذا المستخدم حاليًا.',
        403,
        'USER_BLOCKED'
      );
    }

    const isFriend = areUsersFriendsInDb(db, params.senderId, recipientId);
    const ts = nowIso();

    let nextSenderState: CommunityDmParticipantState = senderPart.state;
    let nextRecipientState: CommunityDmParticipantState = recipientPart.state;

    // If recipient previously declined, re-evaluate against current friendship / dm_policy
    if (nextRecipientState === 'declined') {
      const recPolicy = normalizeDmPolicy(recipientProfile.dm_policy);
      if (isFriend) {
        nextRecipientState = 'accepted';
      } else if (recPolicy === 'requests') {
        nextRecipientState = 'request_pending';
      } else if (recPolicy === 'friends_only') {
        throw new CommunityError('يسمح هذا المستخدم بالرسائل من الأصدقاء فقط.', 403, 'DM_FRIENDS_ONLY');
      } else {
        throw new CommunityError('أغلق هذا المستخدم استقبال الرسائل الخاصة.', 403, 'DM_DISABLED_BY_USER');
      }
    }

    // Friends ALWAYS go straight to Inbox
    if (isFriend && nextRecipientState === 'request_pending') {
      nextRecipientState = 'accepted';
    }

    // If sender was recipient of a pending request and replies, auto-accept the request
    if (nextSenderState === 'request_pending' || nextSenderState === 'declined') {
      nextSenderState = 'accepted';
    }

    // NON-FRIEND MESSAGE REQUEST LIMIT: Max 1 message until recipient accepts
    if (nextRecipientState === 'request_pending' && !isFriend) {
      const sentCntRow = recipientPart.cleared_before_at
        ? (db
            .prepare(`
              SELECT COUNT(*) AS cnt
              FROM dm_messages
              WHERE conversation_id = ? AND sender_id = ? AND status = 'active' AND created_at > ?
            `)
            .get(conv.id, params.senderId, recipientPart.cleared_before_at) as { cnt: number })
        : (db
            .prepare(`
              SELECT COUNT(*) AS cnt
              FROM dm_messages
              WHERE conversation_id = ? AND sender_id = ? AND status = 'active'
            `)
            .get(conv.id, params.senderId) as { cnt: number });

      if (Number(sentCntRow?.cnt || 0) >= 1) {
        throw new CommunityError(
          'يمكنك إرسال رسالة واحدة فقط حتى يقبل المستلم طلب المراسلة.',
          429,
          'DM_REQUEST_LIMIT_REACHED'
        );
      }
    }

    // Validate & bind optional private DM static image
    let mediaRow:
      | {
          id: string;
          filename: string;
          width: number;
          height: number;
          size_bytes: number;
        }
      | undefined;

    if (mediaId) {
      const found = db
        .prepare('SELECT id, uploader_id, conversation_id, filename, width, height, size_bytes FROM dm_media_uploads WHERE id = ?')
        .get(mediaId) as
        | {
            id: string;
            uploader_id: string;
            conversation_id: string | null;
            filename: string;
            width: number;
            height: number;
            size_bytes: number;
          }
        | undefined;

      if (!found || found.uploader_id !== params.senderId || found.conversation_id !== null) {
        throw new CommunityError(
          'الصورة المرفقة غير صالحة أو تم استخدامها مسبقًا. يرجى إعادة رفع الصورة.',
          403,
          'INVALID_DM_MEDIA'
        );
      }
      db.prepare('UPDATE dm_media_uploads SET conversation_id = ? WHERE id = ?').run(conv.id, found.id);
      mediaRow = found;
    }

    const msgId = `dmsg_${crypto.randomBytes(10).toString('hex')}`;
    const encryptedBody = content ? encryptDmText(content) : null;

    db.prepare(`
      INSERT INTO dm_messages (
        id, conversation_id, sender_id, body_encrypted,
        media_id, media_filename, media_mime, media_width, media_height, media_size_bytes,
        status, created_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, NULL)
    `).run(
      msgId,
      conv.id,
      params.senderId,
      encryptedBody,
      mediaRow?.id || null,
      mediaRow?.filename || null,
      mediaRow ? 'image/webp' : null,
      mediaRow?.width ?? null,
      mediaRow?.height ?? null,
      mediaRow?.size_bytes ?? null,
      ts
    );

    db.prepare(`
      UPDATE dm_conversations
      SET last_message_id = ?, last_message_at = ?, updated_at = ?
      WHERE id = ?
    `).run(msgId, ts, ts, conv.id);

    db.prepare(`
      UPDATE dm_participants
      SET state = ?, is_archived = 0, last_read_message_id = ?, last_read_at = ?, unread_count = 0, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(nextSenderState, msgId, ts, ts, conv.id, params.senderId);

    db.prepare(`
      UPDATE dm_participants
      SET state = ?, is_archived = 0, unread_count = unread_count + 1, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(nextRecipientState, ts, conv.id, recipientId);

    const insertedRow = db
      .prepare('SELECT * FROM dm_messages WHERE id = ?')
      .get(msgId) as unknown as MessageRow;
    const updatedConv = db
      .prepare('SELECT * FROM dm_conversations WHERE id = ?')
      .get(conv.id) as unknown as ConvRow;

    const senderMsgDto = mapMessageRowToDto(insertedRow, params.senderId);
    const recipientMsgDto = mapMessageRowToDto(insertedRow, recipientId);
    const convDto = hydrateConversationForUserInDb(db, updatedConv, params.senderId)!;

    // Live SSE push to both participants
    emitDmEvent([params.senderId], 'dm:message', {
      conversationId: conv.id,
      message: senderMsgDto,
      recipientState: nextRecipientState,
    });
    emitDmEvent([recipientId], 'dm:message', {
      conversationId: conv.id,
      message: recipientMsgDto,
      recipientState: nextRecipientState,
    });

    // FCM + Web Push + In-App notification (ONLY when recipient has NOT muted the conversation)
    if (Number(recipientPart.is_muted) === 0) {
      const isRequest = nextRecipientState === 'request_pending';
      const snippetAr = content
        ? content.length > 85
          ? `${content.slice(0, 85)}…`
          : content
        : 'أرسل لك صورة في رسالة خاصة';
      const snippetEn = content
        ? content.length > 85
          ? `${content.slice(0, 85)}…`
          : content
        : 'Sent you a photo';

      dispatchCommunityNotification({
        type: isRequest ? 'COMMUNITY_DM_REQUEST' : 'COMMUNITY_DM_MESSAGE',
        recipientUserId: recipientId,
        actorUserId: params.senderId,
        titleAr: isRequest ? 'طلب مراسلة جديد' : `رسالة جديدة من ${senderProfile.display_name}`,
        bodyAr: isRequest
          ? `أرسل لك ${senderProfile.display_name} طلب مراسلة: ${snippetAr}`
          : snippetAr,
        titleEn: isRequest ? 'New Message Request' : `New message from ${senderProfile.display_name}`,
        bodyEn: isRequest
          ? `${senderProfile.display_name} sent you a message request`
          : snippetEn,
        link: isRequest ? '/community/messages' : `/community/messages/${conv.id}`,
        dedupeKey: `comm:dm:${conv.id}:${msgId}`,
        dedupeWindowMin: 1,
      });
    }

    return {
      message: senderMsgDto,
      conversation: convDto,
    };
  });
}

// ============================================================================
// MESSAGE REQUEST ACTIONS, READ RECEIPTS, MUTE, TYPING, DELETE MESSAGE
// ============================================================================

export function acceptDmRequest(
  userId: string,
  conversationId: string
): { conversation: CommunityDmConversationDto } {
  ensureActiveCommunityProfile(userId);
  return runInCommunityTransaction((db) => {
    const { conv, myPart, peerId, peerPart } = assertParticipantInDb(db, conversationId, userId);
    if (myPart.state !== 'request_pending') {
      const dto = hydrateConversationForUserInDb(db, conv, userId)!;
      return { conversation: dto };
    }

    const blockStatus = getBlockPairStatusInDb(db, userId, peerId);
    if (blockStatus.eitherBlocked) {
      throw new CommunityError('لا يمكن قبول طلب مراسلة مع وجود حظر بين الحسابين.', 403, 'USER_BLOCKED');
    }

    const ts = nowIso();
    db.prepare(`
      UPDATE dm_participants
      SET state = 'accepted', is_archived = 0, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(ts, conv.id, userId);

    const updatedConv = db
      .prepare('SELECT * FROM dm_conversations WHERE id = ?')
      .get(conv.id) as unknown as ConvRow;
    const dto = hydrateConversationForUserInDb(db, updatedConv, userId)!;

    emitDmEvent([userId, peerId], 'dm:request_accepted', {
      conversationId: conv.id,
      acceptedByUserId: userId,
    });

    const actorProfile = getProfileLite(db, userId);
    if (actorProfile && Number(peerPart.is_muted) === 0) {
      dispatchCommunityNotification({
        type: 'COMMUNITY_DM_REQUEST_ACCEPTED',
        recipientUserId: peerId,
        actorUserId: userId,
        titleAr: 'تم قبول طلب المراسلة',
        bodyAr: `قبل ${actorProfile.display_name} طلب المراسلة الخاص بك. يمكنك الآن متابعة المحادثة.`,
        titleEn: 'Message Request Accepted',
        bodyEn: `${actorProfile.display_name} accepted your message request.`,
        link: `/community/messages/${conv.id}`,
        dedupeKey: `comm:dm_acc:${conv.id}:${userId}`,
        dedupeWindowMin: 30,
      });
    }

    return { conversation: dto };
  });
}

export function declineDmRequest(
  userId: string,
  conversationId: string
): { declined: true; conversationId: string } {
  ensureActiveCommunityProfile(userId);
  return runInCommunityTransaction((db) => {
    const { conv } = assertParticipantInDb(db, conversationId, userId);
    const ts = nowIso();
    db.prepare(`
      UPDATE dm_participants
      SET state = 'declined', unread_count = 0, cleared_before_at = ?, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(ts, ts, conv.id, userId);

    emitDmEvent([userId], 'dm:request_declined', { conversationId: conv.id });
    return { declined: true, conversationId: conv.id };
  });
}

export function markDmConversationRead(
  userId: string,
  conversationId: string
): { conversationId: string; lastReadMessageId: string | null; unreadCount: 0 } {
  ensureActiveCommunityProfile(userId);
  return runInCommunityTransaction((db) => {
    const { conv, myPart, peerId } = assertParticipantInDb(db, conversationId, userId);
    const latestId = conv.last_message_id || myPart.last_read_message_id || null;
    const ts = nowIso();

    db.prepare(`
      UPDATE dm_participants
      SET unread_count = 0, last_read_message_id = ?, last_read_at = ?, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(latestId, ts, ts, conv.id, userId);

    // PRIVACY RULE: Never broadcast read receipt to sender while request is still pending!
    if (myPart.state === 'accepted' && latestId) {
      emitDmEvent([peerId], 'dm:read', {
        conversationId: conv.id,
        readerUserId: userId,
        lastReadMessageId: latestId,
        readAt: ts,
      });
    }

    return {
      conversationId: conv.id,
      lastReadMessageId: latestId,
      unreadCount: 0,
    };
  });
}

export function setDmConversationMute(
  userId: string,
  conversationId: string,
  muted: boolean
): { conversationId: string; isMuted: boolean } {
  ensureActiveCommunityProfile(userId);
  return runInCommunityTransaction((db) => {
    const { conv } = assertParticipantInDb(db, conversationId, userId);
    const flag = muted ? 1 : 0;
    db.prepare(`
      UPDATE dm_participants
      SET is_muted = ?, updated_at = ?
      WHERE conversation_id = ? AND user_id = ?
    `).run(flag, nowIso(), conv.id, userId);

    return { conversationId: conv.id, isMuted: Boolean(flag) };
  });
}

export function emitDmTypingIndicator(userId: string, conversationId: string): { ok: true } {
  ensureActiveCommunityProfile(userId);
  const db = getCommunityDb();
  const { conv, myPart, peerId } = assertParticipantInDb(db, conversationId, userId);
  if (myPart.state !== 'accepted') return { ok: true };
  const blockStatus = getBlockPairStatusInDb(db, userId, peerId);
  if (blockStatus.eitherBlocked) return { ok: true };

  emitDmEvent([peerId], 'dm:typing', {
    conversationId: conv.id,
    userId,
    ts: nowIso(),
  });
  return { ok: true };
}

export function deleteOwnDmMessage(
  userId: string,
  messageId: string
): { deleted: true; messageId: string; conversationId: string } {
  ensureActiveCommunityProfile(userId);
  const cleanId = String(messageId || '').trim();
  if (!cleanId) {
    throw new CommunityError('معرف الرسالة غير صالح.', 400, 'INVALID_MESSAGE_ID');
  }

  let removedFilename: string | null = null;
  const result = runInCommunityTransaction((db) => {
    const msg = db
      .prepare('SELECT * FROM dm_messages WHERE id = ?')
      .get(cleanId) as unknown as MessageRow | undefined;

    if (!msg) {
      throw new CommunityError('الرسالة غير موجودة.', 404, 'DM_MESSAGE_NOT_FOUND');
    }

    const { conv, peerId } = assertParticipantInDb(db, msg.conversation_id, userId);
    if (msg.sender_id !== userId) {
      throw new CommunityError('لا تملك صلاحية حذف رسالة مستخدم آخر.', 403, 'FORBIDDEN_DM_DELETE');
    }

    const ts = nowIso();
    removedFilename = msg.media_filename || null;

    db.prepare(`
      UPDATE dm_messages
      SET status = 'deleted',
          body_encrypted = NULL,
          media_id = NULL,
          media_filename = NULL,
          media_mime = NULL,
          media_width = NULL,
          media_height = NULL,
          media_size_bytes = NULL,
          deleted_at = ?
      WHERE id = ?
    `).run(ts, msg.id);

    if (msg.media_id) {
      db.prepare('DELETE FROM dm_media_uploads WHERE id = ?').run(msg.media_id);
    }

    emitDmEvent([userId, peerId], 'dm:message_deleted', {
      conversationId: conv.id,
      messageId: msg.id,
    });

    return { deleted: true as const, messageId: msg.id, conversationId: conv.id };
  });

  if (removedFilename) {
    removePrivateDmMediaFileSafely(removedFilename);
  }
  return result;
}

// ============================================================================
// DM ABUSE REPORTS & ADMIN MODERATION
// ============================================================================

export function submitDmReport(params: {
  reporterId: string;
  conversationId: string;
  messageId?: string | null;
  reason: unknown;
}): { reportId: string; status: 'open' } {
  ensureActiveCommunityProfile(params.reporterId);
  const reason = sanitizePlainText(params.reason, MAX_DM_REPORT_REASON_LENGTH);
  if (reason.length < 4) {
    throw new CommunityError('يرجى كتابة سبب واضح للبلاغ (4 أحرف على الأقل).', 400, 'INVALID_REPORT_REASON');
  }

  return runInCommunityTransaction((db) => {
    const { conv, peerId } = assertParticipantInDb(db, params.conversationId, params.reporterId);
    let cleanMsgId: string | null = null;
    if (params.messageId && String(params.messageId).trim()) {
      const mId = String(params.messageId).trim();
      const msg = db
        .prepare('SELECT id, conversation_id FROM dm_messages WHERE id = ?')
        .get(mId) as { id: string; conversation_id: string } | undefined;
      if (!msg || msg.conversation_id !== conv.id) {
        throw new CommunityError('الرسالة المبلّغ عنها غير موجودة في هذه المحادثة.', 404, 'DM_MESSAGE_NOT_FOUND');
      }
      cleanMsgId = msg.id;
    }

    const dup = cleanMsgId
      ? db
          .prepare(`
            SELECT id FROM community_dm_reports
            WHERE reporter_id = ? AND conversation_id = ? AND message_id = ? AND status = 'open'
            LIMIT 1
          `)
          .get(params.reporterId, conv.id, cleanMsgId)
      : db
          .prepare(`
            SELECT id FROM community_dm_reports
            WHERE reporter_id = ? AND conversation_id = ? AND message_id IS NULL AND status = 'open'
            LIMIT 1
          `)
          .get(params.reporterId, conv.id);

    if (dup) {
      throw new CommunityError('تم إرسال بلاغ مفتوح عن هذه المحادثة مسبقًا وهو قيد المراجعة.', 409, 'DUPLICATE_DM_REPORT');
    }

    const reportId = `dmrep_${crypto.randomBytes(9).toString('hex')}`;
    db.prepare(`
      INSERT INTO community_dm_reports (
        id, reporter_id, conversation_id, message_id, reported_user_id, reason, status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'open', ?)
    `).run(reportId, params.reporterId, conv.id, cleanMsgId, peerId, reason, nowIso());

    return { reportId, status: 'open' };
  });
}

export function listAdminDmReports(params: {
  status?: 'open' | 'reviewed' | 'dismissed' | '';
  limit?: number;
  offset?: number;
}): { items: CommunityDmReportDto[]; total: number } {
  const db = getCommunityDb();
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 30));
  const offset = Math.max(0, Number(params.offset) || 0);

  const clauses: string[] = [];
  const bind: Array<string | number> = [];
  if (params.status && ['open', 'reviewed', 'dismissed'].includes(params.status)) {
    clauses.push('r.status = ?');
    bind.push(params.status);
  }
  const whereSql = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';

  const totalRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM community_dm_reports r ${whereSql}`)
    .get(...bind) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT
        r.*,
        rep.username_slug AS reporter_username,
        tgt.username_slug AS reported_username,
        tgt.display_name AS reported_display_name,
        tgt.is_suspended AS reported_suspended,
        m.body_encrypted AS msg_body_encrypted,
        m.media_id AS msg_media_id,
        m.status AS msg_status
      FROM community_dm_reports r
      LEFT JOIN community_profiles rep ON rep.user_id = r.reporter_id
      LEFT JOIN community_profiles tgt ON tgt.user_id = r.reported_user_id
      LEFT JOIN dm_messages m ON m.id = r.message_id
      ${whereSql}
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(...bind, limit, offset) as Array<{
    id: string;
    reporter_id: string;
    reporter_username: string | null;
    conversation_id: string;
    message_id: string | null;
    reported_user_id: string;
    reported_username: string | null;
    reported_display_name: string | null;
    reported_suspended: number | null;
    msg_body_encrypted: string | null;
    msg_media_id: string | null;
    msg_status: string | null;
    reason: string;
    status: 'open' | 'reviewed' | 'dismissed';
    created_at: string;
  }>;

  const items: CommunityDmReportDto[] = rows.map((r) => {
    let preview: string | null = null;
    if (r.message_id) {
      if (r.msg_status === 'deleted') {
        preview = '[رسالة محذوفة]';
      } else if (r.msg_body_encrypted) {
        preview = decryptDmText(r.msg_body_encrypted).slice(0, 220);
      } else if (r.msg_media_id) {
        preview = '[رسالة تحتوي على صورة]';
      }
    }
    return {
      id: r.id,
      reporterId: r.reporter_id,
      reporterUsername: r.reporter_username || null,
      conversationId: r.conversation_id,
      messageId: r.message_id || null,
      reportedUserId: r.reported_user_id,
      reportedUsername: r.reported_username || null,
      reportedDisplayName: r.reported_display_name || null,
      reportedUserSuspended: Number(r.reported_suspended || 0) === 1,
      messagePreview: preview,
      messageHasImage: Boolean(r.msg_media_id),
      reason: r.reason,
      status: r.status,
      createdAt: r.created_at,
    };
  });

  return { items, total: Number(totalRow?.cnt || 0) };
}

export function adminResolveDmReport(params: {
  adminUserId: string;
  reportId: string;
  resolution: 'reviewed' | 'dismissed';
  suspendReportedUser?: boolean;
  reason?: string;
}): { success: true; reportId: string; status: 'reviewed' | 'dismissed' } {
  const cleanReportId = String(params.reportId || '').trim();
  if (!cleanReportId) {
    throw new CommunityError('معرف البلاغ غير صالح.', 400, 'INVALID_REPORT_ID');
  }
  const resolution = params.resolution === 'dismissed' ? 'dismissed' : 'reviewed';
  const note = sanitizePlainText(params.reason || '', 240) || null;

  return runInCommunityTransaction((db) => {
    const rep = db
      .prepare('SELECT id, reported_user_id FROM community_dm_reports WHERE id = ?')
      .get(cleanReportId) as { id: string; reported_user_id: string } | undefined;

    if (!rep) {
      throw new CommunityError('بلاغ الرسائل غير موجود.', 404, 'DM_REPORT_NOT_FOUND');
    }

    const ts = nowIso();
    db.prepare('UPDATE community_dm_reports SET status = ? WHERE id = ?').run(resolution, rep.id);

    if (params.suspendReportedUser && rep.reported_user_id) {
      db.prepare('UPDATE community_profiles SET is_suspended = 1, updated_at = ? WHERE user_id = ?').run(
        ts,
        rep.reported_user_id
      );
    }

    db.prepare(`
      INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
      VALUES (?, ?, ?, 'report', ?, ?, ?)
    `).run(
      `mod_${crypto.randomBytes(8).toString('hex')}`,
      params.adminUserId,
      params.suspendReportedUser ? 'dm_report_suspend_user' : `dm_report_${resolution}`,
      rep.id,
      note,
      ts
    );

    return { success: true, reportId: rep.id, status: resolution };
  });
}
