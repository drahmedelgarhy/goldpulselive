import crypto from 'crypto';
import type { DatabaseSync } from 'node:sqlite';
import { getCommunityDb, runInCommunityTransaction } from './db';
import {
  areUsersFriendsInDb,
  dispatchCommunityNotification,
  ensureActiveCommunityProfile,
  getIndependentRelationshipStateInDb,
  sanitizePlainText,
} from './communityService';
import {
  isStrictCommunityPostImageUrl,
  isStrictCommunityPostThumbUrl,
  removeCommunityUploadedFileSafely,
} from './mediaService';
import {
  CommunityError,
  type CommunityAdminPostDto,
  type CommunityCommentDto,
  type CommunityCursorPaginatedResult,
  type CommunityFeedMode,
  type CommunityModerationLogDto,
  type CommunityPollDto,
  type CommunityPostDto,
  type CommunityPostImageDto,
  type CommunityPostVisibility,
  type CommunityProfilePublicDto,
  type CommunityReactionType,
  type CommunityReplyPreviewAuthorDto,
  type CommunityReportDto,
  type CommunityShareChannel,
} from './types';
import { resolveActivePremiumMap, resolveUserVerification } from './verificationResolver';

const MAX_POST_LENGTH = 3000;
const MAX_COMMENT_LENGTH = 1500;
const MAX_IMAGES_PER_POST = 4;
const MAX_POLL_OPTIONS = 4;
const MIN_POLL_OPTIONS = 2;
const MAX_POLL_OPTION_LENGTH = 80;
const DUPLICATE_POST_COOLDOWN_MS = 60_000;
const DUPLICATE_COMMENT_COOLDOWN_MS = 15_000;

const VALID_VISIBILITIES = new Set<CommunityPostVisibility>(['public', 'friends', 'only_me']);
const VALID_REACTIONS = new Set<CommunityReactionType>(['like', 'haha', 'wow', 'fire', 'clap']);
const VALID_SHARE_CHANNELS = new Set<CommunityShareChannel>([
  'link',
  'native',
  'whatsapp',
  'x',
  'telegram',
  'copy',
]);

interface PostJoinRow {
  id: string;
  slug: string;
  author_id: string;
  content: string;
  content_hash: string;
  hashtags_json: string | null;
  visibility: CommunityPostVisibility;
  status: 'active' | 'hidden' | 'deleted';
  likes_count: number;
  comments_count: number;
  shares_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  // Author columns
  a_username: string;
  a_display_name: string;
  a_avatar_url: string | null;
  a_cover_url: string | null;
  a_country: string | null;
  a_city: string | null;
  a_bio: string | null;
  a_role_badge: string | null;
  a_is_verified_admin?: number;
  a_is_public: number;
  a_is_suspended: number;
  a_friends_count: number;
  a_followers_count: number;
  a_following_count: number;
  a_posts_count: number;
  a_created_at: string;
  a_updated_at: string;
  a_deleted_at: string | null;
}

interface ImageDbRow {
  id: string;
  post_id: string;
  url: string;
  thumb_url: string | null;
  mime_type: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  alt_text: string | null;
  width: number | null;
  height: number | null;
  size_bytes: number | null;
  sort_order: number;
}

interface CommentJoinRow {
  id: string;
  post_id: string;
  author_id: string;
  parent_comment_id: string | null;
  content: string;
  status: 'active' | 'hidden' | 'deleted';
  likes_count: number;
  replies_count: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  a_username: string;
  a_display_name: string;
  a_avatar_url: string | null;
  a_cover_url: string | null;
  a_country: string | null;
  a_city: string | null;
  a_bio: string | null;
  a_role_badge: string | null;
  a_is_verified_admin?: number;
  a_is_public: number;
  a_friends_count: number;
  a_followers_count: number;
  a_following_count: number;
  a_posts_count: number;
  a_created_at: string;
  a_updated_at: string;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function sanitizeMultilinePostText(raw: unknown, maxLen: number): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/\n{4,}/g, '\n\n\n')
    .trim()
    .slice(0, maxLen);
}

export function extractSafeHashtags(content: string): string[] {
  const matches = content.match(/#([\u0621-\u064A\u0660-\u0669a-zA-Z0-9_]{2,32})/g) || [];
  const unique: string[] = [];
  const seen = new Set<string>();
  for (const m of matches) {
    const clean = m.slice(1).toLowerCase();
    if (!seen.has(clean)) {
      seen.add(clean);
      unique.push(m.slice(1));
    }
    if (unique.length >= 10) break;
  }
  return unique;
}

function generateImmutablePostSlug(content: string, postId: string): string {
  const shortId = postId.replace(/^post_/, '').slice(0, 10);
  const asciiWords = content
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/[^a-z0-9\s-]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length >= 2)
    .slice(0, 5)
    .join('-')
    .slice(0, 38)
    .replace(/-+$/g, '');

  if (asciiWords && asciiWords.length >= 3) {
    return `${asciiWords}-${shortId}`;
  }
  return `p-${shortId}`;
}

export function encodeFeedCursor(createdAt: string, id: string): string {
  return Buffer.from(JSON.stringify({ c: createdAt, i: id }), 'utf8').toString('base64url');
}

export function decodeFeedCursor(raw?: string | null): { createdAt: string; id: string } | null {
  if (!raw || typeof raw !== 'string' || raw.length > 240) return null;
  try {
    const parsed = JSON.parse(Buffer.from(raw.trim(), 'base64url').toString('utf8'));
    if (
      parsed &&
      typeof parsed.c === 'string' &&
      typeof parsed.i === 'string' &&
      parsed.c.length >= 10 &&
      parsed.c.length <= 40 &&
      parsed.i.length >= 4 &&
      parsed.i.length <= 64
    ) {
      return { createdAt: parsed.c, id: parsed.i };
    }
  } catch {
    return null;
  }
  return null;
}

function mapAuthorFromJoin(
  db: DatabaseSync,
  row: {
    author_id: string;
    a_username: string;
    a_display_name: string;
    a_avatar_url: string | null;
    a_cover_url: string | null;
    a_country: string | null;
    a_city: string | null;
    a_bio: string | null;
    a_role_badge: string | null;
    a_is_verified_admin?: number;
    a_is_public: number;
    a_friends_count: number;
    a_followers_count: number;
    a_following_count: number;
    a_posts_count: number;
    a_created_at: string;
    a_updated_at: string;
  },
  viewerId?: string | null,
  premiumMap?: Map<string, boolean>
): CommunityProfilePublicDto {
  const hasPremium = premiumMap
    ? premiumMap.get(row.author_id) === true
    : resolveActivePremiumMap([row.author_id]).get(row.author_id) === true;
  const ver = resolveUserVerification(row.a_is_verified_admin, hasPremium);

  return {
    userId: row.author_id,
    username: row.a_username,
    displayName: row.a_display_name,
    avatarUrl: row.a_avatar_url || null,
    coverUrl: row.a_cover_url || null,
    country: row.a_country || null,
    city: row.a_city || null,
    bio: row.a_bio || null,
    roleBadge:
      row.a_role_badge && !/^(super[\s_-]*admin|admin)$/i.test(row.a_role_badge.trim())
        ? row.a_role_badge
        : null,
    isVerified: ver.isVerified,
    verificationSource: ver.verificationSource,
    isVerifiedByAdmin: ver.isVerifiedByAdmin,
    isPublic: Number(row.a_is_public) === 1,
    friendsCount: Number(row.a_friends_count || 0),
    followersCount: Number(row.a_followers_count || 0),
    followingCount: Number(row.a_following_count || 0),
    postsCount: Number(row.a_posts_count || 0),
    createdAt: row.a_created_at,
    updatedAt: row.a_updated_at,
    relationship: getIndependentRelationshipStateInDb(db, viewerId, row.author_id),
  };
}

function loadImagesForPostIds(db: DatabaseSync, postIds: string[]): Map<string, CommunityPostImageDto[]> {
  const map = new Map<string, CommunityPostImageDto[]>();
  if (postIds.length === 0) return map;
  const placeholders = postIds.map(() => '?').join(',');
  const rows = db
    .prepare(`
      SELECT id, post_id, url, thumb_url, mime_type, alt_text, width, height, size_bytes, sort_order
      FROM community_post_images
      WHERE post_id IN (${placeholders})
      ORDER BY sort_order ASC
    `)
    .all(...postIds) as unknown as ImageDbRow[];

  for (const r of rows) {
    const list = map.get(r.post_id) || [];
    list.push({
      id: r.id,
      url: r.url,
      thumbUrl: r.thumb_url || null,
      mimeType: r.mime_type,
      altText: r.alt_text || null,
      width: r.width ?? null,
      height: r.height ?? null,
      sizeBytes: r.size_bytes ?? null,
      sortOrder: Number(r.sort_order || 0),
    });
    map.set(r.post_id, list);
  }
  return map;
}

function normalizeReactionType(raw: unknown): CommunityReactionType {
  const clean = String(raw || 'like').trim().toLowerCase() as CommunityReactionType;
  return VALID_REACTIONS.has(clean) ? clean : 'like';
}

function loadReactionsForPostIds(
  db: DatabaseSync,
  postIds: string[],
  viewerId?: string | null
): {
  viewerReactionMap: Map<string, CommunityReactionType>;
  countsMap: Map<string, Partial<Record<CommunityReactionType, number>>>;
  topMap: Map<string, CommunityReactionType[]>;
} {
  const viewerReactionMap = new Map<string, CommunityReactionType>();
  const countsMap = new Map<string, Partial<Record<CommunityReactionType, number>>>();
  const topMap = new Map<string, CommunityReactionType[]>();
  if (postIds.length === 0) return { viewerReactionMap, countsMap, topMap };

  const placeholders = postIds.map(() => '?').join(',');
  const groupRows = db
    .prepare(`
      SELECT post_id, COALESCE(reaction_type, 'like') AS reaction_type, COUNT(*) AS cnt
      FROM community_post_likes
      WHERE post_id IN (${placeholders})
      GROUP BY post_id, COALESCE(reaction_type, 'like')
    `)
    .all(...postIds) as Array<{ post_id: string; reaction_type: string; cnt: number }>;

  for (const r of groupRows) {
    const rt = normalizeReactionType(r.reaction_type);
    const bag = countsMap.get(r.post_id) || {};
    bag[rt] = (bag[rt] || 0) + Number(r.cnt || 0);
    countsMap.set(r.post_id, bag);
  }

  for (const [pid, bag] of countsMap.entries()) {
    const sorted = (Object.entries(bag) as Array<[CommunityReactionType, number]>)
      .filter(([, count]) => count > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([type]) => type);
    topMap.set(pid, sorted);
  }

  if (viewerId) {
    const viewerRows = db
      .prepare(`
        SELECT post_id, COALESCE(reaction_type, 'like') AS reaction_type
        FROM community_post_likes
        WHERE user_id = ? AND post_id IN (${placeholders})
      `)
      .all(viewerId, ...postIds) as Array<{ post_id: string; reaction_type: string }>;
    for (const r of viewerRows) {
      viewerReactionMap.set(r.post_id, normalizeReactionType(r.reaction_type));
    }
  }

  return { viewerReactionMap, countsMap, topMap };
}

function loadBookmarkedPostIds(db: DatabaseSync, postIds: string[], viewerId?: string | null): Set<string> {
  const set = new Set<string>();
  if (!viewerId || postIds.length === 0) return set;
  const placeholders = postIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT post_id FROM community_post_bookmarks WHERE user_id = ? AND post_id IN (${placeholders})`)
    .all(viewerId, ...postIds) as Array<{ post_id: string }>;
  for (const r of rows) set.add(r.post_id);
  return set;
}

function loadPollsForPostIds(
  db: DatabaseSync,
  postIds: string[],
  viewerId?: string | null
): Map<string, CommunityPollDto> {
  const map = new Map<string, CommunityPollDto>();
  if (postIds.length === 0) return map;
  const placeholders = postIds.map(() => '?').join(',');
  const pollRows = db
    .prepare(`
      SELECT id, post_id, expires_at
      FROM community_post_polls
      WHERE post_id IN (${placeholders})
    `)
    .all(...postIds) as Array<{ id: string; post_id: string; expires_at: string | null }>;

  if (pollRows.length === 0) return map;
  const pollIds = pollRows.map((p) => p.id);
  const pollPh = pollIds.map(() => '?').join(',');

  const optRows = db
    .prepare(`
      SELECT id, poll_id, text, votes_count, sort_order
      FROM community_poll_options
      WHERE poll_id IN (${pollPh})
      ORDER BY sort_order ASC
    `)
    .all(...pollIds) as Array<{
    id: string;
    poll_id: string;
    text: string;
    votes_count: number;
    sort_order: number;
  }>;

  const optsByPoll = new Map<string, Array<{ id: string; text: string; votesCount: number; sortOrder: number }>>();
  for (const o of optRows) {
    const arr = optsByPoll.get(o.poll_id) || [];
    arr.push({
      id: o.id,
      text: o.text,
      votesCount: Number(o.votes_count || 0),
      sortOrder: Number(o.sort_order || 0),
    });
    optsByPoll.set(o.poll_id, arr);
  }

  const voteMap = new Map<string, string>();
  if (viewerId) {
    const voteRows = db
      .prepare(`SELECT poll_id, option_id FROM community_poll_votes WHERE user_id = ? AND poll_id IN (${pollPh})`)
      .all(viewerId, ...pollIds) as Array<{ poll_id: string; option_id: string }>;
    for (const v of voteRows) voteMap.set(v.poll_id, v.option_id);
  }

  const nowMs = Date.now();
  for (const p of pollRows) {
    const options = optsByPoll.get(p.id) || [];
    const totalVotes = options.reduce((s, o) => s + o.votesCount, 0);
    const expiresMs = p.expires_at ? Date.parse(p.expires_at) : NaN;
    const isExpired = Number.isFinite(expiresMs) && expiresMs <= nowMs;
    map.set(p.post_id, {
      id: p.id,
      postId: p.post_id,
      totalVotes,
      myVoteOptionId: voteMap.get(p.id) || null,
      expiresAt: p.expires_at || null,
      isExpired,
      options,
    });
  }
  return map;
}

function loadReplyPreviewAuthorsForPostIds(
  db: DatabaseSync,
  postIds: string[]
): Map<string, CommunityReplyPreviewAuthorDto[]> {
  const map = new Map<string, CommunityReplyPreviewAuthorDto[]>();
  if (postIds.length === 0) return map;
  const placeholders = postIds.map(() => '?').join(',');
  const rows = db
    .prepare(`
      SELECT c.post_id, pr.user_id, pr.username_slug, pr.display_name, pr.avatar_url
      FROM community_comments c
      JOIN community_profiles pr ON pr.user_id = c.author_id
      WHERE c.post_id IN (${placeholders})
        AND c.status = 'active'
        AND c.deleted_at IS NULL
        AND pr.deleted_at IS NULL
        AND pr.is_suspended = 0
      ORDER BY c.created_at DESC
    `)
    .all(...postIds) as Array<{
    post_id: string;
    user_id: string;
    username_slug: string;
    display_name: string;
    avatar_url: string | null;
  }>;

  for (const r of rows) {
    const arr = map.get(r.post_id) || [];
    if (arr.length >= 2) continue;
    if (arr.some((x) => x.userId === r.user_id)) continue;
    arr.push({
      userId: r.user_id,
      username: r.username_slug,
      displayName: r.display_name,
      avatarUrl: r.avatar_url || null,
    });
    map.set(r.post_id, arr);
  }
  return map;
}

function hydratePosts(
  db: DatabaseSync,
  rows: PostJoinRow[],
  viewerId?: string | null,
  viewerIsAdmin = false
): CommunityPostDto[] {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);
  const imagesMap = loadImagesForPostIds(db, ids);
  const { viewerReactionMap, countsMap, topMap } = loadReactionsForPostIds(db, ids, viewerId);
  const savedSet = loadBookmarkedPostIds(db, ids, viewerId);
  const pollsMap = loadPollsForPostIds(db, ids, viewerId);
  const replyAuthorsMap = loadReplyPreviewAuthorsForPostIds(db, ids);
  const premMap = resolveActivePremiumMap(rows.map((r) => r.author_id));

  return rows.map((r) => {
    let hashtags: string[] = [];
    if (r.hashtags_json) {
      try {
        const parsed = JSON.parse(r.hashtags_json);
        if (Array.isArray(parsed)) hashtags = parsed.map(String);
      } catch {
        hashtags = [];
      }
    }
    const isOwner = Boolean(viewerId && viewerId === r.author_id);
    const myReaction = viewerReactionMap.get(r.id) || null;
    return {
      id: r.id,
      slug: r.slug,
      canonicalPath: `/community/post/${r.slug}`,
      authorId: r.author_id,
      author: mapAuthorFromJoin(db, r, viewerId, premMap),
      content: r.content,
      hashtags,
      visibility: r.visibility,
      status: r.status,
      images: imagesMap.get(r.id) || [],
      likesCount: Number(r.likes_count || 0),
      commentsCount: Number(r.comments_count || 0),
      sharesCount: Number(r.shares_count || 0),
      likedByMe: myReaction !== null,
      myReaction,
      reactionCounts: countsMap.get(r.id) || {},
      topReactions: topMap.get(r.id) || [],
      savedByMe: savedSet.has(r.id),
      poll: pollsMap.get(r.id) || null,
      replyPreviewAuthors: replyAuthorsMap.get(r.id) || [],
      canEdit: isOwner || viewerIsAdmin,
      canDelete: isOwner || viewerIsAdmin,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  });
}

const POST_SELECT_JOIN = `
  SELECT
    p.id, p.slug, p.author_id, p.content, p.content_hash, p.hashtags_json,
    p.visibility, p.status, p.likes_count, p.comments_count, p.shares_count,
    p.created_at, p.updated_at, p.deleted_at,
    pr.username_slug AS a_username,
    pr.display_name AS a_display_name,
    pr.avatar_url AS a_avatar_url,
    pr.cover_url AS a_cover_url,
    pr.country AS a_country,
    pr.city AS a_city,
    pr.bio AS a_bio,
    pr.role_badge AS a_role_badge,
    pr.is_verified_admin AS a_is_verified_admin,
    pr.is_public AS a_is_public,
    pr.is_suspended AS a_is_suspended,
    pr.friends_count AS a_friends_count,
    pr.followers_count AS a_followers_count,
    pr.following_count AS a_following_count,
    pr.posts_count AS a_posts_count,
    pr.created_at AS a_created_at,
    pr.updated_at AS a_updated_at,
    pr.deleted_at AS a_deleted_at
  FROM community_posts p
  JOIN community_profiles pr ON pr.user_id = p.author_id
`;

function canViewerReadPostRow(
  db: DatabaseSync,
  row: PostJoinRow,
  viewerId?: string | null,
  viewerIsAdmin = false
): { allowed: boolean; statusCode: number; code: string; message: string } {
  if (row.deleted_at || row.status === 'deleted') {
    return { allowed: false, statusCode: 404, code: 'POST_NOT_FOUND', message: 'المنشور غير موجود أو تم حذفه.' };
  }
  if (row.status === 'hidden' && !viewerIsAdmin) {
    return { allowed: false, statusCode: 404, code: 'POST_NOT_FOUND', message: 'المنشور غير متاح حاليًا.' };
  }
  if ((row.a_deleted_at || Number(row.a_is_suspended) === 1) && !viewerIsAdmin) {
    return { allowed: false, statusCode: 404, code: 'POST_NOT_FOUND', message: 'المنشور غير متاح.' };
  }

  if (viewerIsAdmin || (viewerId && viewerId === row.author_id)) {
    return { allowed: true, statusCode: 200, code: 'OK', message: 'ok' };
  }

  if (row.visibility === 'only_me') {
    return { allowed: false, statusCode: 403, code: 'POST_PRIVATE', message: 'هذا المنشور خاص بصاحبه فقط.' };
  }

  if (row.visibility === 'friends') {
    if (!viewerId) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'POST_FRIENDS_ONLY',
        message: 'هذا المنشور مخصص للأصدقاء فقط.',
      };
    }
    if (!areUsersFriendsInDb(db, viewerId, row.author_id)) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'POST_FRIENDS_ONLY',
        message: 'هذا المنشور مخصص لأصدقاء الكاتب فقط.',
      };
    }
    return { allowed: true, statusCode: 200, code: 'OK', message: 'ok' };
  }

  // visibility === 'public'
  if (Number(row.a_is_public) === 0) {
    if (!viewerId || !areUsersFriendsInDb(db, viewerId, row.author_id)) {
      return {
        allowed: false,
        statusCode: 403,
        code: 'PROFILE_PRIVATE',
        message: 'حساب صاحب المنشور خاص ومقتصر على الأصدقاء.',
      };
    }
  }

  return { allowed: true, statusCode: 200, code: 'OK', message: 'ok' };
}

function getRawPostJoinByIdOrSlug(db: DatabaseSync, idOrSlug: string): PostJoinRow | null {
  const clean = String(idOrSlug || '').trim();
  if (!clean || clean.length > 120) return null;
  const row = db
    .prepare(`${POST_SELECT_JOIN} WHERE p.id = ? OR p.slug = ? COLLATE NOCASE LIMIT 1`)
    .get(clean, clean) as unknown as PostJoinRow | undefined;
  return row || null;
}

function reconcilePostCountersInTx(db: DatabaseSync, postId: string): void {
  db.prepare(`
    UPDATE community_posts
    SET
      likes_count = (SELECT COUNT(*) FROM community_post_likes WHERE post_id = community_posts.id),
      comments_count = (
        SELECT COUNT(*) FROM community_comments
        WHERE post_id = community_posts.id AND status = 'active' AND deleted_at IS NULL
      ),
      shares_count = (SELECT COUNT(*) FROM community_post_shares WHERE post_id = community_posts.id)
    WHERE id = ?
  `).run(postId);
}

function reconcileAuthorPostsCountInTx(db: DatabaseSync, authorId: string): void {
  db.prepare(`
    UPDATE community_profiles
    SET posts_count = (
      SELECT COUNT(*) FROM community_posts
      WHERE author_id = community_profiles.user_id AND status = 'active' AND deleted_at IS NULL
    )
    WHERE user_id = ?
  `).run(authorId);
}

// ============================================================================
// POSTS CRUD & FEED (CURSOR PAGINATION + SERVER-SIDE PRIVACY)
// ============================================================================

export interface CreateCommunityPostImageInput {
  url: unknown;
  thumbUrl?: unknown;
  altText?: unknown;
  width?: unknown;
  height?: unknown;
  sizeBytes?: unknown;
  mimeType?: unknown;
}

export interface CreateCommunityPostPollInput {
  options?: unknown;
  durationHours?: unknown;
}

export interface CreateCommunityPostInput {
  content?: unknown;
  visibility?: unknown;
  images?: CreateCommunityPostImageInput[];
  poll?: CreateCommunityPostPollInput | null;
  videoUrl?: unknown;
  mediaType?: unknown;
}

export function createPost(authorId: string, input: CreateCommunityPostInput): CommunityPostDto {
  ensureActiveCommunityProfile(authorId);

  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new CommunityError('بيانات المنشور غير صالحة.', 400, 'INVALID_PAYLOAD');
  }

  // Explicitly block any attempt to submit video payloads or video fields
  if (
    input.videoUrl !== undefined &&
    input.videoUrl !== null &&
    String(input.videoUrl).trim() !== ''
  ) {
    throw new CommunityError(
      'نشر الفيديوهات غير مسموح في مجتمع نبض الذهب مباشر. المنشورات نصية وصورية فقط.',
      400,
      'VIDEO_POST_FORBIDDEN'
    );
  }
  if (typeof input.mediaType === 'string' && /video|reel|story/i.test(input.mediaType)) {
    throw new CommunityError(
      'الفيديوهات والـ Reels والقصص خارج نطاق مجتمع نبض الذهب مباشر.',
      400,
      'VIDEO_POST_FORBIDDEN'
    );
  }

  const content = sanitizeMultilinePostText(input.content ?? '', MAX_POST_LENGTH);
  const rawVisibility = String(input.visibility || 'public').trim().toLowerCase() as CommunityPostVisibility;
  if (!VALID_VISIBILITIES.has(rawVisibility)) {
    throw new CommunityError(
      'خيار الخصوصية غير صالح (المسموح: public, friends, only_me).',
      400,
      'INVALID_VISIBILITY'
    );
  }

  const rawImages = Array.isArray(input.images) ? input.images : [];
  if (rawImages.length > 0) {
    throw new CommunityError(
      'المنشورات في مجتمع نبض الذهب مباشر نصية فقط (مع إمكانية إضافة استطلاعات نصية). يُسمح بالصور الثابتة في الرسائل الخاصة وصورة الملف الشخصي فقط.',
      400,
      'POST_IMAGES_FORBIDDEN'
    );
  }

  const validatedImages: Array<{
    url: string;
    thumbUrl: string | null;
    mimeType: 'image/webp';
    altText: string | null;
    width: number | null;
    height: number | null;
    sizeBytes: number | null;
  }> = [];

  // Optional text-only Poll validation (2 to 4 unique clean options, 1..168h)
  let validatedPoll: { options: string[]; durationHours: number } | null = null;
  if (input.poll && typeof input.poll === 'object' && !Array.isArray(input.poll)) {
    const rawOpts = Array.isArray(input.poll.options) ? input.poll.options : [];
    const cleanedOpts: string[] = [];
    const seenOpts = new Set<string>();
    for (const rawOpt of rawOpts) {
      const txt = sanitizePlainText(rawOpt, MAX_POLL_OPTION_LENGTH);
      if (!txt) continue;
      const key = txt.toLowerCase();
      if (!seenOpts.has(key)) {
        seenOpts.add(key);
        cleanedOpts.push(txt);
      }
    }
    if (cleanedOpts.length < MIN_POLL_OPTIONS || cleanedOpts.length > MAX_POLL_OPTIONS) {
      throw new CommunityError(
        `الاستطلاع يجب أن يحتوي على ${MIN_POLL_OPTIONS} إلى ${MAX_POLL_OPTIONS} خيارات نصية مختلفة.`,
        400,
        'INVALID_POLL_OPTIONS'
      );
    }
    const rawDuration = Number(input.poll.durationHours ?? 24);
    const durationHours = Number.isFinite(rawDuration)
      ? Math.min(168, Math.max(1, Math.floor(rawDuration)))
      : 24;
    validatedPoll = { options: cleanedOpts, durationHours };
  }

  if (content.length === 0 && !validatedPoll) {
    throw new CommunityError('لا يمكن نشر منشور فارغ. اكتب نصًا أو أضف استطلاعًا.', 400, 'EMPTY_POST');
  }

  const normalizedHashSource = `${content.toLowerCase().replace(/\s+/g, ' ')}|${validatedImages.map((i) => i.url).join(',')}|${validatedPoll ? validatedPoll.options.join('||') : ''}`;
  const contentHash = crypto.createHash('sha256').update(normalizedHashSource).digest('hex');
  const hashtags = extractSafeHashtags(content);

  return runInCommunityTransaction((db) => {
    // Anti-Spam duplicate content cooldown (60 seconds)
    const recentDup = db
      .prepare(`
        SELECT created_at
        FROM community_posts
        WHERE author_id = ? AND content_hash = ? AND status = 'active' AND deleted_at IS NULL
        ORDER BY created_at DESC
        LIMIT 1
      `)
      .get(authorId, contentHash) as { created_at: string } | undefined;

    if (recentDup) {
      const ageMs = Date.now() - Date.parse(recentDup.created_at);
      if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < DUPLICATE_POST_COOLDOWN_MS) {
        throw new CommunityError(
          'تم نشر نفس المحتوى للتو. يرجى الانتظار دقيقة قبل إعادة النشر لمنع التكرار.',
          429,
          'DUPLICATE_POST_SPAM'
        );
      }
    }

    const postId = `post_${crypto.randomBytes(10).toString('hex')}`;
    const slug = generateImmutablePostSlug(content, postId);
    const ts = nowIso();

    db.prepare(`
      INSERT INTO community_posts (
        id, slug, author_id, content, content_hash, hashtags_json,
        visibility, status, likes_count, comments_count, shares_count,
        created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', 0, 0, 0, ?, ?, NULL)
    `).run(
      postId,
      slug,
      authorId,
      content,
      contentHash,
      hashtags.length > 0 ? JSON.stringify(hashtags) : null,
      rawVisibility,
      ts,
      ts
    );

    const insImg = db.prepare(`
      INSERT INTO community_post_images (
        id, post_id, url, thumb_url, mime_type, alt_text, width, height, size_bytes, sort_order, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    validatedImages.forEach((img, idx) => {
      const imgId = `pimg_${crypto.randomBytes(8).toString('hex')}`;
      insImg.run(
        imgId,
        postId,
        img.url,
        img.thumbUrl,
        img.mimeType,
        img.altText,
        img.width,
        img.height,
        img.sizeBytes,
        idx,
        ts
      );
    });

    if (validatedPoll) {
      const pollId = `poll_${crypto.randomBytes(9).toString('hex')}`;
      const expiresAt = new Date(Date.now() + validatedPoll.durationHours * 3600 * 1000).toISOString();
      db.prepare(`
        INSERT INTO community_post_polls (id, post_id, expires_at, created_at)
        VALUES (?, ?, ?, ?)
      `).run(pollId, postId, expiresAt, ts);

      const insOpt = db.prepare(`
        INSERT INTO community_poll_options (id, poll_id, text, votes_count, sort_order)
        VALUES (?, ?, ?, 0, ?)
      `);
      validatedPoll.options.forEach((optText, idx) => {
        insOpt.run(`popt_${crypto.randomBytes(8).toString('hex')}`, pollId, optText, idx);
      });
    }

    reconcileAuthorPostsCountInTx(db, authorId);
    const createdRow = getRawPostJoinByIdOrSlug(db, postId)!;
    return hydratePosts(db, [createdRow], authorId, false)[0];
  });
}

export function getPostBySlugOrId(
  slugOrId: string,
  viewerId?: string | null,
  viewerIsAdmin = false
): CommunityPostDto {
  const db = getCommunityDb();
  const row = getRawPostJoinByIdOrSlug(db, slugOrId);
  if (!row) {
    throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
  }
  const access = canViewerReadPostRow(db, row, viewerId, viewerIsAdmin);
  if (!access.allowed) {
    throw new CommunityError(access.message, access.statusCode, access.code);
  }
  return hydratePosts(db, [row], viewerId, viewerIsAdmin)[0];
}

export function updatePost(params: {
  postId: string;
  actorUserId: string;
  actorIsAdmin: boolean;
  content?: unknown;
  visibility?: unknown;
  images?: unknown;
}): CommunityPostDto {
  ensureActiveCommunityProfile(params.actorUserId);

  const hasImagesPayload = params.images !== undefined;
  const validatedImages: Array<{
    url: string;
    thumbUrl: string | null;
    mimeType: 'image/webp';
    altText: string | null;
    width: number | null;
    height: number | null;
    sizeBytes: number | null;
  }> = [];

  if (hasImagesPayload) {
    if (!Array.isArray(params.images)) {
      throw new CommunityError('حقل الصور يجب أن يكون مصفوفة صالحة.', 400, 'INVALID_IMAGES_ARRAY');
    }
    if (params.images.length > 0) {
      throw new CommunityError(
        'المنشورات في مجتمع نبض الذهب مباشر نصية فقط ولا يُسمح بإضافة صور للمنشور.',
        400,
        'POST_IMAGES_FORBIDDEN'
      );
    }
  }

  let removedMediaUrls: string[] = [];

  const updatedDto = runInCommunityTransaction((db) => {
    const existing = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!existing || existing.deleted_at || existing.status === 'deleted') {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    if (existing.author_id !== params.actorUserId && !params.actorIsAdmin) {
      throw new CommunityError('لا تملك صلاحية تعديل منشور عضو آخر.', 403, 'FORBIDDEN_POST_EDIT');
    }

    const nextContent =
      params.content !== undefined
        ? sanitizeMultilinePostText(params.content, MAX_POST_LENGTH)
        : existing.content;

    let nextVisibility = existing.visibility;
    if (params.visibility !== undefined) {
      const candidate = String(params.visibility).trim().toLowerCase() as CommunityPostVisibility;
      if (!VALID_VISIBILITIES.has(candidate)) {
        throw new CommunityError('خيار الخصوصية غير صالح.', 400, 'INVALID_VISIBILITY');
      }
      nextVisibility = candidate;
    }

    const existingImages = db
      .prepare('SELECT url, thumb_url FROM community_post_images WHERE post_id = ?')
      .all(existing.id) as Array<{ url: string; thumb_url: string | null }>;

    const nextImageCount = hasImagesPayload ? validatedImages.length : existingImages.length;
    if (nextContent.length === 0 && nextImageCount === 0) {
      throw new CommunityError('لا يمكن ترك المنشور فارغًا بدون نص أو صور.', 400, 'EMPTY_POST');
    }

    const nextHashtags = extractSafeHashtags(nextContent);
    const ts = nowIso();
    const imgKeyList = hasImagesPayload
      ? validatedImages.map((i) => i.url)
      : existingImages.map((i) => i.url);
    const nextHash = crypto
      .createHash('sha256')
      .update(`${nextContent.toLowerCase().replace(/\s+/g, ' ')}|${imgKeyList.join(',')}`)
      .digest('hex');

    db.prepare(`
      UPDATE community_posts
      SET content = ?,
          content_hash = ?,
          hashtags_json = ?,
          visibility = ?,
          updated_at = ?
      WHERE id = ?
    `).run(
      nextContent,
      nextHash,
      nextHashtags.length > 0 ? JSON.stringify(nextHashtags) : null,
      nextVisibility,
      ts,
      existing.id
    );

    if (hasImagesPayload) {
      const keptUrls = new Set(validatedImages.map((i) => i.url));
      for (const oldImg of existingImages) {
        if (!keptUrls.has(oldImg.url)) {
          removedMediaUrls.push(oldImg.url);
          if (oldImg.thumb_url) removedMediaUrls.push(oldImg.thumb_url);
        }
      }
      db.prepare('DELETE FROM community_post_images WHERE post_id = ?').run(existing.id);
      const insImg = db.prepare(`
        INSERT INTO community_post_images (
          id, post_id, url, thumb_url, mime_type, alt_text, width, height, size_bytes, sort_order, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      validatedImages.forEach((img, idx) => {
        insImg.run(
          `pimg_${crypto.randomBytes(8).toString('hex')}`,
          existing.id,
          img.url,
          img.thumbUrl,
          img.mimeType,
          img.altText,
          img.width,
          img.height,
          img.sizeBytes,
          idx,
          ts
        );
      });
    }

    if (params.actorIsAdmin && existing.author_id !== params.actorUserId) {
      db.prepare(`
        INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
        VALUES (?, ?, 'admin_edit_post', 'post', ?, 'Admin edited post', ?)
      `).run(`mod_${crypto.randomBytes(8).toString('hex')}`, params.actorUserId, existing.id, ts);
    }

    const updated = getRawPostJoinByIdOrSlug(db, existing.id)!;
    return hydratePosts(db, [updated], params.actorUserId, params.actorIsAdmin)[0];
  });

  if (removedMediaUrls.length > 0) {
    const db = getCommunityDb();
    for (const url of removedMediaUrls) {
      const stillReferenced = db
        .prepare('SELECT 1 FROM community_post_images WHERE url = ? OR thumb_url = ? LIMIT 1')
        .get(url, url);
      if (!stillReferenced) {
        removeCommunityUploadedFileSafely(url);
      }
    }
  }

  return updatedDto;
}

export function deletePost(params: {
  postId: string;
  actorUserId: string;
  actorIsAdmin: boolean;
  reason?: string;
}): { deleted: true; postId: string } {
  ensureActiveCommunityProfile(params.actorUserId);

  return runInCommunityTransaction((db) => {
    const existing = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!existing || existing.deleted_at || existing.status === 'deleted') {
      throw new CommunityError('المنشور غير موجود أو تم حذفه مسبقًا.', 404, 'POST_NOT_FOUND');
    }
    if (existing.author_id !== params.actorUserId && !params.actorIsAdmin) {
      throw new CommunityError('لا تملك صلاحية حذف منشور عضو آخر.', 403, 'FORBIDDEN_POST_DELETE');
    }

    const imgs = db
      .prepare('SELECT url, thumb_url FROM community_post_images WHERE post_id = ?')
      .all(existing.id) as Array<{ url: string; thumb_url: string | null }>;

    const ts = nowIso();
    db.prepare(`
      UPDATE community_posts
      SET status = 'deleted', content = '', deleted_at = ?, updated_at = ?
      WHERE id = ?
    `).run(ts, ts, existing.id);

    db.prepare('DELETE FROM community_post_images WHERE post_id = ?').run(existing.id);
    db.prepare('DELETE FROM community_post_likes WHERE post_id = ?').run(existing.id);
    db.prepare('DELETE FROM community_post_shares WHERE post_id = ?').run(existing.id);
    db.prepare(`
      UPDATE community_comments
      SET status = 'deleted', content = '', deleted_at = ?, updated_at = ?
      WHERE post_id = ? AND deleted_at IS NULL
    `).run(ts, ts, existing.id);

    reconcileAuthorPostsCountInTx(db, existing.author_id);

    if (params.actorIsAdmin && existing.author_id !== params.actorUserId) {
      db.prepare(`
        INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
        VALUES (?, ?, 'admin_delete_post', 'post', ?, ?, ?)
      `).run(
        `mod_${crypto.randomBytes(8).toString('hex')}`,
        params.actorUserId,
        existing.id,
        sanitizePlainText(params.reason || 'Violating content removed by admin', 240),
        ts
      );
    }

    for (const img of imgs) {
      removeCommunityUploadedFileSafely(img.url);
      removeCommunityUploadedFileSafely(img.thumb_url);
    }

    return { deleted: true, postId: existing.id };
  });
}

export function getCommunityFeed(params: {
  viewerId?: string | null;
  viewerIsAdmin?: boolean;
  mode?: CommunityFeedMode;
  authorUsername?: string;
  tag?: string;
  q?: string;
  mediaOnly?: boolean;
  limit?: number;
  cursor?: string | null;
}): CommunityCursorPaginatedResult<CommunityPostDto> {
  const db = getCommunityDb();
  const limit = Math.min(30, Math.max(1, Number(params.limit) || 12));
  const decodedCursor = decodeFeedCursor(params.cursor);
  const viewerId = params.viewerId ? String(params.viewerId).trim() : null;
  const viewerIsAdmin = Boolean(params.viewerIsAdmin);
  const mode: CommunityFeedMode =
    params.mode === 'connections' || params.mode === 'mine' || params.mode === 'saved' ? params.mode : 'all';

  const whereClauses: string[] = [
    "p.status = 'active'",
    'p.deleted_at IS NULL',
    'pr.deleted_at IS NULL',
    'pr.is_suspended = 0',
  ];
  const sqlParams: Array<string | number> = [];

  // Optional author profile filter
  if (params.authorUsername) {
    const cleanUser = String(params.authorUsername).trim();
    const authorRow = db
      .prepare('SELECT user_id, is_public, is_suspended, deleted_at FROM community_profiles WHERE username_slug = ? COLLATE NOCASE')
      .get(cleanUser) as
      | { user_id: string; is_public: number; is_suspended: number; deleted_at: string | null }
      | undefined;

    if (!authorRow || authorRow.deleted_at || Number(authorRow.is_suspended) === 1) {
      throw new CommunityError('الملف الشخصي غير موجود.', 404, 'PROFILE_NOT_FOUND');
    }
    if (
      Number(authorRow.is_public) === 0 &&
      !viewerIsAdmin &&
      (!viewerId || (viewerId !== authorRow.user_id && !areUsersFriendsInDb(db, viewerId, authorRow.user_id)))
    ) {
      throw new CommunityError('هذا الملف الشخصي خاص ولا يمكن عرض منشوراته.', 403, 'PROFILE_PRIVATE');
    }
    whereClauses.push('p.author_id = ?');
    sqlParams.push(authorRow.user_id);
  }

  // Optional hashtag filter
  if (params.tag) {
    const cleanTag = sanitizePlainText(params.tag.replace(/^#/, ''), 32);
    if (cleanTag) {
      whereClauses.push('p.hashtags_json LIKE ? ESCAPE \'\\\'');
      sqlParams.push(`%"${cleanTag.replace(/[%_\\"]/g, '\\$&')}"%`);
    }
  }

  // Optional search query filter
  if (params.q) {
    const cleanQ = sanitizePlainText(params.q, 80);
    if (cleanQ) {
      const pat = `%${cleanQ.replace(/[%_\\]/g, '\\$&')}%`;
      whereClauses.push("(p.content LIKE ? ESCAPE '\\' OR pr.display_name LIKE ? ESCAPE '\\' OR pr.username_slug LIKE ? ESCAPE '\\')");
      sqlParams.push(pat, pat, pat);
    }
  }

  // Optional photo-only filter (Instagram-style 3-col Profile Media Grid)
  if (params.mediaOnly) {
    whereClauses.push('EXISTS (SELECT 1 FROM community_post_images pi WHERE pi.post_id = p.id)');
  }

  // Mode filtering
  if (mode === 'mine') {
    if (!viewerId) {
      throw new CommunityError('يجب تسجيل الدخول لعرض منشوراتك.', 401, 'AUTH_REQUIRED');
    }
    whereClauses.push('p.author_id = ?');
    sqlParams.push(viewerId);
  } else if (mode === 'saved') {
    if (!viewerId) {
      throw new CommunityError('يجب تسجيل الدخول لعرض المنشورات المحفوظة.', 401, 'AUTH_REQUIRED');
    }
    whereClauses.push('EXISTS (SELECT 1 FROM community_post_bookmarks bk WHERE bk.user_id = ? AND bk.post_id = p.id)');
    sqlParams.push(viewerId);
  } else if (mode === 'connections') {
    if (!viewerId) {
      throw new CommunityError('يجب تسجيل الدخول لعرض خلاصة الأصدقاء والمتابَعين.', 401, 'AUTH_REQUIRED');
    }
    whereClauses.push(`(
      p.author_id = ?
      OR EXISTS (
        SELECT 1 FROM community_friendships f
        WHERE (f.user_a_id = ? AND f.user_b_id = p.author_id)
           OR (f.user_b_id = ? AND f.user_a_id = p.author_id)
      )
      OR EXISTS (
        SELECT 1 FROM community_follows fl
        WHERE fl.follower_id = ? AND fl.following_id = p.author_id
      )
    )`);
    sqlParams.push(viewerId, viewerId, viewerId, viewerId);
  }

  // STRICT SERVER-SIDE PRIVACY CLAUSE (enforced identically across all modes!)
  if (!viewerIsAdmin) {
    if (!viewerId) {
      whereClauses.push("p.visibility = 'public' AND pr.is_public = 1");
    } else {
      whereClauses.push(`(
        p.author_id = ?
        OR (p.visibility = 'public' AND pr.is_public = 1)
        OR (
          p.visibility IN ('public', 'friends')
          AND EXISTS (
            SELECT 1 FROM community_friendships f
            WHERE (f.user_a_id = ? AND f.user_b_id = p.author_id)
               OR (f.user_b_id = ? AND f.user_a_id = p.author_id)
          )
        )
      )`);
      sqlParams.push(viewerId, viewerId, viewerId);
    }
  }

  // Keyset cursor pagination (stable against new posts inserted above!)
  if (decodedCursor) {
    whereClauses.push('(p.created_at < ? OR (p.created_at = ? AND p.id < ?))');
    sqlParams.push(decodedCursor.createdAt, decodedCursor.createdAt, decodedCursor.id);
  }

  sqlParams.push(limit + 1);
  const rows = db
    .prepare(`
      ${POST_SELECT_JOIN}
      WHERE ${whereClauses.join(' AND ')}
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT ?
    `)
    .all(...sqlParams) as unknown as PostJoinRow[];

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const lastRow = pageRows.length > 0 ? pageRows[pageRows.length - 1] : null;
  const nextCursor = hasMore && lastRow ? encodeFeedCursor(lastRow.created_at, lastRow.id) : null;

  return {
    items: hydratePosts(db, pageRows, viewerId, viewerIsAdmin),
    limit,
    nextCursor,
    hasMore,
  };
}

// ============================================================================
// POST LIKES & DEDUPLICATED SHARES
// ============================================================================

export function togglePostLike(params: {
  postId: string;
  userId: string;
  like: boolean;
  reactionType?: unknown;
  actorIsAdmin?: boolean;
}): {
  postId: string;
  liked: boolean;
  myReaction: CommunityReactionType | null;
  likesCount: number;
  reactionCounts: Partial<Record<CommunityReactionType, number>>;
  topReactions: CommunityReactionType[];
} {
  const actorProfile = ensureActiveCommunityProfile(params.userId);
  const reaction = normalizeReactionType(params.reactionType);

  return runInCommunityTransaction((db) => {
    const row = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!row) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, row, params.userId, Boolean(params.actorIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }

    let inserted = false;
    if (params.like) {
      const existing = db
        .prepare('SELECT reaction_type FROM community_post_likes WHERE post_id = ? AND user_id = ?')
        .get(row.id, params.userId) as { reaction_type?: string } | undefined;

      if (!existing) {
        const res = db
          .prepare('INSERT OR IGNORE INTO community_post_likes (post_id, user_id, reaction_type, created_at) VALUES (?, ?, ?, ?)')
          .run(row.id, params.userId, reaction, nowIso());
        inserted = Number(res.changes || 0) > 0;
      } else if (existing.reaction_type !== reaction) {
        db.prepare('UPDATE community_post_likes SET reaction_type = ? WHERE post_id = ? AND user_id = ?').run(
          reaction,
          row.id,
          params.userId
        );
      }
    } else {
      db.prepare('DELETE FROM community_post_likes WHERE post_id = ? AND user_id = ?').run(
        row.id,
        params.userId
      );
    }

    reconcilePostCountersInTx(db, row.id);
    const updated = db.prepare('SELECT likes_count FROM community_posts WHERE id = ?').get(row.id) as {
      likes_count: number;
    };
    const { countsMap, topMap } = loadReactionsForPostIds(db, [row.id], params.userId);

    if (inserted && row.author_id !== params.userId) {
      dispatchCommunityNotification({
        type: 'COMMUNITY_POST_LIKE',
        recipientUserId: row.author_id,
        actorUserId: params.userId,
        titleAr: 'تفاعل جديد على منشورك',
        bodyAr: `تفاعل ${actorProfile.display_name} مع منشورك في مجتمع نبض الذهب مباشر`,
        titleEn: 'New Reaction on Your Post',
        bodyEn: `${actorProfile.display_name} reacted to your post on GoldPulse Live Community`,
        link: `/community/post/${row.slug}`,
        dedupeKey: `comm:plike:${row.id}:${params.userId}`,
        dedupeWindowMin: 60,
      });
    }

    return {
      postId: row.id,
      liked: params.like,
      myReaction: params.like ? reaction : null,
      likesCount: Number(updated?.likes_count || 0),
      reactionCounts: countsMap.get(row.id) || {},
      topReactions: topMap.get(row.id) || [],
    };
  });
}

/**
 * Toggle saved bookmark on a readable post.
 */
export function togglePostBookmark(params: {
  postId: string;
  userId: string;
  save: boolean;
  actorIsAdmin?: boolean;
}): { postId: string; saved: boolean } {
  ensureActiveCommunityProfile(params.userId);
  return runInCommunityTransaction((db) => {
    const row = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!row) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, row, params.userId, Boolean(params.actorIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }
    if (params.save) {
      db.prepare('INSERT OR IGNORE INTO community_post_bookmarks (user_id, post_id, created_at) VALUES (?, ?, ?)').run(
        params.userId,
        row.id,
        nowIso()
      );
    } else {
      db.prepare('DELETE FROM community_post_bookmarks WHERE user_id = ? AND post_id = ?').run(params.userId, row.id);
    }
    return { postId: row.id, saved: params.save };
  });
}

/**
 * Cast a single race-safe vote on a text-only post poll (1 vote per user enforced by PK).
 */
export function voteOnPostPoll(params: {
  postId: string;
  optionId: string;
  userId: string;
  actorIsAdmin?: boolean;
}): { postId: string; poll: CommunityPollDto } {
  ensureActiveCommunityProfile(params.userId);
  const cleanOpt = String(params.optionId || '').trim();
  if (!cleanOpt) {
    throw new CommunityError('خيار التصويت غير صالح.', 400, 'INVALID_POLL_OPTION');
  }

  return runInCommunityTransaction((db) => {
    const row = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!row) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, row, params.userId, Boolean(params.actorIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }

    const pollRow = db
      .prepare('SELECT id, expires_at FROM community_post_polls WHERE post_id = ?')
      .get(row.id) as { id: string; expires_at: string | null } | undefined;
    if (!pollRow) {
      throw new CommunityError('لا يوجد استطلاع مرتبط بهذا المنشور.', 404, 'POLL_NOT_FOUND');
    }
    if (pollRow.expires_at && Number.isFinite(Date.parse(pollRow.expires_at)) && Date.parse(pollRow.expires_at) <= Date.now()) {
      throw new CommunityError('انتهت مدة التصويت في هذا الاستطلاع.', 400, 'POLL_EXPIRED');
    }

    const optRow = db
      .prepare('SELECT id FROM community_poll_options WHERE id = ? AND poll_id = ?')
      .get(cleanOpt, pollRow.id) as { id: string } | undefined;
    if (!optRow) {
      throw new CommunityError('خيار التصويت غير موجود في هذا الاستطلاع.', 404, 'POLL_OPTION_NOT_FOUND');
    }

    const res = db
      .prepare('INSERT OR IGNORE INTO community_poll_votes (poll_id, user_id, option_id, created_at) VALUES (?, ?, ?, ?)')
      .run(pollRow.id, params.userId, cleanOpt, nowIso());

    if (Number(res.changes || 0) === 0) {
      throw new CommunityError('لقد قمت بالتصويت في هذا الاستطلاع مسبقًا.', 409, 'ALREADY_VOTED');
    }

    db.prepare(`
      UPDATE community_poll_options
      SET votes_count = (SELECT COUNT(*) FROM community_poll_votes WHERE option_id = community_poll_options.id)
      WHERE poll_id = ?
    `).run(pollRow.id);

    const hydrated = loadPollsForPostIds(db, [row.id], params.userId).get(row.id)!;
    return { postId: row.id, poll: hydrated };
  });
}

/**
 * Extracts active trending hashtags from recent public posts (zero heavy full-table scans).
 */
export function getTrendingHashtags(params?: { limit?: number }): { items: Array<{ tag: string; count: number }> } {
  const db = getCommunityDb();
  const limit = Math.min(15, Math.max(1, Number(params?.limit) || 8));
  const rows = db
    .prepare(`
      SELECT p.hashtags_json
      FROM community_posts p
      JOIN community_profiles pr ON pr.user_id = p.author_id
      WHERE p.status = 'active'
        AND p.deleted_at IS NULL
        AND p.visibility = 'public'
        AND p.hashtags_json IS NOT NULL
        AND pr.is_public = 1
        AND pr.is_suspended = 0
        AND pr.deleted_at IS NULL
      ORDER BY p.created_at DESC
      LIMIT 150
    `)
    .all() as Array<{ hashtags_json: string }>;

  const counts = new Map<string, { display: string; count: number }>();
  for (const r of rows) {
    try {
      const arr = JSON.parse(r.hashtags_json);
      if (!Array.isArray(arr)) continue;
      for (const rawTag of arr) {
        const clean = String(rawTag || '').trim();
        if (!clean) continue;
        const key = clean.toLowerCase();
        const cur = counts.get(key);
        if (cur) {
          cur.count += 1;
        } else {
          counts.set(key, { display: clean, count: 1 });
        }
      }
    } catch {
      // ignore malformed json
    }
  }

  const items = Array.from(counts.values())
    .sort((a, b) => b.count - a.count)
    .slice(0, limit)
    .map((x) => ({ tag: x.display, count: x.count }));

  return { items };
}

export function recordPostShare(params: {
  postId: string;
  viewerId?: string | null;
  viewerIsAdmin?: boolean;
  clientIp: string;
  channel?: unknown;
}): { postId: string; canonicalPath: string; sharesCount: number; newlyCounted: boolean } {
  const rawChannel = String(params.channel || 'link').trim().toLowerCase() as CommunityShareChannel;
  const channel: CommunityShareChannel = VALID_SHARE_CHANNELS.has(rawChannel) ? rawChannel : 'link';

  return runInCommunityTransaction((db) => {
    const row = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!row) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, row, params.viewerId, Boolean(params.viewerIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }
    if (row.visibility === 'only_me') {
      throw new CommunityError('لا يمكن مشاركة منشور خاص (أنا فقط).', 403, 'CANNOT_SHARE_PRIVATE_POST');
    }

    const actorKey = params.viewerId
      ? `u:${params.viewerId}`
      : `ip:${crypto.createHash('sha256').update(String(params.clientIp || 'anon')).digest('hex').slice(0, 24)}`;

    const res = db
      .prepare(`
        INSERT OR IGNORE INTO community_post_shares (id, post_id, actor_key, channel, created_at)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(`shr_${crypto.randomBytes(8).toString('hex')}`, row.id, actorKey, channel, nowIso());

    reconcilePostCountersInTx(db, row.id);
    const updated = db.prepare('SELECT shares_count FROM community_posts WHERE id = ?').get(row.id) as {
      shares_count: number;
    };

    return {
      postId: row.id,
      canonicalPath: `/community/post/${row.slug}`,
      sharesCount: Number(updated?.shares_count || 0),
      newlyCounted: Number(res.changes || 0) > 0,
    };
  });
}

// ============================================================================
// COMMENTS & 2-LEVEL NESTED REPLIES
// ============================================================================

const COMMENT_SELECT_JOIN = `
  SELECT
    c.id, c.post_id, c.author_id, c.parent_comment_id, c.content,
    c.status, c.likes_count, c.replies_count, c.created_at, c.updated_at, c.deleted_at,
    pr.username_slug AS a_username,
    pr.display_name AS a_display_name,
    pr.avatar_url AS a_avatar_url,
    pr.cover_url AS a_cover_url,
    pr.country AS a_country,
    pr.city AS a_city,
    pr.bio AS a_bio,
    pr.role_badge AS a_role_badge,
    pr.is_verified_admin AS a_is_verified_admin,
    pr.is_public AS a_is_public,
    pr.friends_count AS a_friends_count,
    pr.followers_count AS a_followers_count,
    pr.following_count AS a_following_count,
    pr.posts_count AS a_posts_count,
    pr.created_at AS a_created_at,
    pr.updated_at AS a_updated_at
  FROM community_comments c
  JOIN community_profiles pr ON pr.user_id = c.author_id
`;

function loadLikedCommentIds(db: DatabaseSync, ids: string[], viewerId?: string | null): Set<string> {
  const set = new Set<string>();
  if (!viewerId || ids.length === 0) return set;
  const placeholders = ids.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT comment_id FROM community_comment_likes WHERE user_id = ? AND comment_id IN (${placeholders})`)
    .all(viewerId, ...ids) as Array<{ comment_id: string }>;
  for (const r of rows) set.add(r.comment_id);
  return set;
}

export function listPostComments(params: {
  postId: string;
  viewerId?: string | null;
  viewerIsAdmin?: boolean;
  limit?: number;
  offset?: number;
}): { items: CommunityCommentDto[]; totalTopLevel: number; hasMore: boolean } {
  const db = getCommunityDb();
  const postRow = getRawPostJoinByIdOrSlug(db, params.postId);
  if (!postRow) {
    throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
  }
  const access = canViewerReadPostRow(db, postRow, params.viewerId, Boolean(params.viewerIsAdmin));
  if (!access.allowed) {
    throw new CommunityError(access.message, access.statusCode, access.code);
  }

  const limit = Math.min(50, Math.max(1, Number(params.limit) || 20));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db
    .prepare(`
      SELECT COUNT(*) AS cnt
      FROM community_comments c
      JOIN community_profiles pr ON pr.user_id = c.author_id
      WHERE c.post_id = ? AND c.parent_comment_id IS NULL
        AND c.status = 'active' AND c.deleted_at IS NULL
        AND pr.deleted_at IS NULL AND pr.is_suspended = 0
    `)
    .get(postRow.id) as { cnt: number };

  const topRows = db
    .prepare(`
      ${COMMENT_SELECT_JOIN}
      WHERE c.post_id = ? AND c.parent_comment_id IS NULL
        AND c.status = 'active' AND c.deleted_at IS NULL
        AND pr.deleted_at IS NULL AND pr.is_suspended = 0
      ORDER BY c.created_at ASC
      LIMIT ? OFFSET ?
    `)
    .all(postRow.id, limit, offset) as unknown as CommentJoinRow[];

  const topIds = topRows.map((r) => r.id);
  let replyRows: CommentJoinRow[] = [];
  if (topIds.length > 0) {
    const ph = topIds.map(() => '?').join(',');
    replyRows = db
      .prepare(`
        ${COMMENT_SELECT_JOIN}
        WHERE c.post_id = ? AND c.parent_comment_id IN (${ph})
          AND c.status = 'active' AND c.deleted_at IS NULL
          AND pr.deleted_at IS NULL AND pr.is_suspended = 0
        ORDER BY c.created_at ASC
      `)
      .all(postRow.id, ...topIds) as unknown as CommentJoinRow[];
  }

  const allIds = [...topIds, ...replyRows.map((r) => r.id)];
  const likedSet = loadLikedCommentIds(db, allIds, params.viewerId);
  const premMap = resolveActivePremiumMap([
    ...topRows.map((r) => r.author_id),
    ...replyRows.map((r) => r.author_id),
  ]);

  const toDto = (r: CommentJoinRow, replies: CommunityCommentDto[]): CommunityCommentDto => {
    const isCommentAuthor = Boolean(params.viewerId && params.viewerId === r.author_id);
    const isPostAuthor = Boolean(params.viewerId && params.viewerId === postRow.author_id);
    return {
      id: r.id,
      postId: r.post_id,
      authorId: r.author_id,
      author: mapAuthorFromJoin(db, r, params.viewerId, premMap),
      parentCommentId: r.parent_comment_id || null,
      content: r.content,
      status: r.status,
      likesCount: Number(r.likes_count || 0),
      repliesCount: Number(r.replies_count || replies.length),
      likedByMe: likedSet.has(r.id),
      canEdit: isCommentAuthor,
      canDelete: isCommentAuthor || isPostAuthor || Boolean(params.viewerIsAdmin),
      replies,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
    };
  };

  const repliesByParent = new Map<string, CommunityCommentDto[]>();
  for (const r of replyRows) {
    const pid = r.parent_comment_id!;
    const list = repliesByParent.get(pid) || [];
    list.push(toDto(r, []));
    repliesByParent.set(pid, list);
  }

  const items = topRows.map((t) => toDto(t, repliesByParent.get(t.id) || []));
  const totalTopLevel = Number(totalRow?.cnt || 0);
  return {
    items,
    totalTopLevel,
    hasMore: offset + items.length < totalTopLevel,
  };
}

export function createComment(params: {
  postId: string;
  authorId: string;
  actorIsAdmin?: boolean;
  content: unknown;
  parentCommentId?: unknown;
}): { comment: CommunityCommentDto; postCommentsCount: number } {
  const actorProfile = ensureActiveCommunityProfile(params.authorId);
  const content = sanitizeMultilinePostText(params.content, MAX_COMMENT_LENGTH);
  if (content.length === 0) {
    throw new CommunityError('لا يمكن إضافة تعليق فارغ.', 400, 'EMPTY_COMMENT');
  }

  return runInCommunityTransaction((db) => {
    const postRow = getRawPostJoinByIdOrSlug(db, params.postId);
    if (!postRow) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, postRow, params.authorId, Boolean(params.actorIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }

    // Normalize 2-level threading cleanly (replying to a reply attaches to top-level parent)
    let resolvedParentId: string | null = null;
    let notifyParentAuthorId: string | null = null;
    if (params.parentCommentId && String(params.parentCommentId).trim()) {
      const requestedParentId = String(params.parentCommentId).trim();
      const parentRow = db
        .prepare(`
          SELECT id, post_id, author_id, parent_comment_id, status, deleted_at
          FROM community_comments
          WHERE id = ?
        `)
        .get(requestedParentId) as
        | {
            id: string;
            post_id: string;
            author_id: string;
            parent_comment_id: string | null;
            status: string;
            deleted_at: string | null;
          }
        | undefined;

      if (!parentRow || parentRow.post_id !== postRow.id || parentRow.status !== 'active' || parentRow.deleted_at) {
        throw new CommunityError('التعليق الأصلي غير موجود.', 404, 'PARENT_COMMENT_NOT_FOUND');
      }
      resolvedParentId = parentRow.parent_comment_id ? parentRow.parent_comment_id : parentRow.id;
      notifyParentAuthorId = parentRow.author_id;
    }

    // Duplicate comment spam cooldown (15s)
    const recentSame = db
      .prepare(`
        SELECT created_at FROM community_comments
        WHERE post_id = ? AND author_id = ? AND content = ? AND status = 'active' AND deleted_at IS NULL
        ORDER BY created_at DESC LIMIT 1
      `)
      .get(postRow.id, params.authorId, content) as { created_at: string } | undefined;
    if (recentSame) {
      const ageMs = Date.now() - Date.parse(recentSame.created_at);
      if (Number.isFinite(ageMs) && ageMs >= 0 && ageMs < DUPLICATE_COMMENT_COOLDOWN_MS) {
        throw new CommunityError('تم إرسال نفس التعليق للتو. يرجى عدم التكرار.', 429, 'DUPLICATE_COMMENT_SPAM');
      }
    }

    const commentId = `cmt_${crypto.randomBytes(10).toString('hex')}`;
    const ts = nowIso();
    db.prepare(`
      INSERT INTO community_comments (
        id, post_id, author_id, parent_comment_id, content, status,
        likes_count, replies_count, created_at, updated_at, deleted_at
      ) VALUES (?, ?, ?, ?, ?, 'active', 0, 0, ?, ?, NULL)
    `).run(commentId, postRow.id, params.authorId, resolvedParentId, content, ts, ts);

    if (resolvedParentId) {
      db.prepare(`
        UPDATE community_comments
        SET replies_count = (
          SELECT COUNT(*) FROM community_comments c2
          WHERE c2.parent_comment_id = community_comments.id AND c2.status = 'active' AND c2.deleted_at IS NULL
        )
        WHERE id = ?
      `).run(resolvedParentId);
    }

    reconcilePostCountersInTx(db, postRow.id);

    const created = db
      .prepare(`${COMMENT_SELECT_JOIN} WHERE c.id = ?`)
      .get(commentId) as unknown as CommentJoinRow;

    const updatedPost = db.prepare('SELECT comments_count FROM community_posts WHERE id = ?').get(postRow.id) as {
      comments_count: number;
    };

    // Privacy-safe notifications (never leaking private post content in body!)
    if (notifyParentAuthorId && notifyParentAuthorId !== params.authorId) {
      dispatchCommunityNotification({
        type: 'COMMUNITY_COMMENT_REPLY',
        recipientUserId: notifyParentAuthorId,
        actorUserId: params.authorId,
        titleAr: 'رد جديد على تعليقك',
        bodyAr: `ردّ ${actorProfile.display_name} على تعليقك في مجتمع نبض الذهب مباشر`,
        titleEn: 'New Reply to Your Comment',
        bodyEn: `${actorProfile.display_name} replied to your comment on GoldPulse Live Community`,
        link: `/community/post/${postRow.slug}`,
        dedupeKey: `comm:reply:${resolvedParentId}:${params.authorId}:${commentId.slice(0, 8)}`,
        dedupeWindowMin: 15,
      });
    }
    if (postRow.author_id !== params.authorId && postRow.author_id !== notifyParentAuthorId) {
      dispatchCommunityNotification({
        type: 'COMMUNITY_POST_COMMENT',
        recipientUserId: postRow.author_id,
        actorUserId: params.authorId,
        titleAr: 'تعليق جديد على منشورك',
        bodyAr: `علّق ${actorProfile.display_name} على منشورك في مجتمع نبض الذهب مباشر`,
        titleEn: 'New Comment on Your Post',
        bodyEn: `${actorProfile.display_name} commented on your post on GoldPulse Live Community`,
        link: `/community/post/${postRow.slug}`,
        dedupeKey: `comm:cmt:${postRow.id}:${params.authorId}:${commentId.slice(0, 8)}`,
        dedupeWindowMin: 15,
      });
    }

    return {
      comment: {
        id: created.id,
        postId: created.post_id,
        authorId: created.author_id,
        author: mapAuthorFromJoin(db, created, params.authorId),
        parentCommentId: created.parent_comment_id || null,
        content: created.content,
        status: created.status,
        likesCount: 0,
        repliesCount: 0,
        likedByMe: false,
        canEdit: true,
        canDelete: true,
        replies: [],
        createdAt: created.created_at,
        updatedAt: created.updated_at,
      },
      postCommentsCount: Number(updatedPost?.comments_count || 0),
    };
  });
}

export function updateComment(params: {
  commentId: string;
  actorUserId: string;
  content: unknown;
}): CommunityCommentDto {
  ensureActiveCommunityProfile(params.actorUserId);
  const content = sanitizeMultilinePostText(params.content, MAX_COMMENT_LENGTH);
  if (content.length === 0) {
    throw new CommunityError('لا يمكن ترك التعليق فارغًا.', 400, 'EMPTY_COMMENT');
  }

  return runInCommunityTransaction((db) => {
    const existing = db
      .prepare('SELECT id, post_id, author_id, status, deleted_at FROM community_comments WHERE id = ?')
      .get(params.commentId) as
      | { id: string; post_id: string; author_id: string; status: string; deleted_at: string | null }
      | undefined;

    if (!existing || existing.deleted_at || existing.status !== 'active') {
      throw new CommunityError('التعليق غير موجود.', 404, 'COMMENT_NOT_FOUND');
    }
    if (existing.author_id !== params.actorUserId) {
      throw new CommunityError('يمكن لكاتب التعليق فقط تعديله.', 403, 'FORBIDDEN_COMMENT_EDIT');
    }

    const ts = nowIso();
    db.prepare('UPDATE community_comments SET content = ?, updated_at = ? WHERE id = ?').run(
      content,
      ts,
      existing.id
    );

    const updated = db
      .prepare(`${COMMENT_SELECT_JOIN} WHERE c.id = ?`)
      .get(existing.id) as unknown as CommentJoinRow;

    const liked = Boolean(
      db
        .prepare('SELECT 1 AS ok FROM community_comment_likes WHERE comment_id = ? AND user_id = ?')
        .get(existing.id, params.actorUserId)
    );

    return {
      id: updated.id,
      postId: updated.post_id,
      authorId: updated.author_id,
      author: mapAuthorFromJoin(db, updated, params.actorUserId),
      parentCommentId: updated.parent_comment_id || null,
      content: updated.content,
      status: updated.status,
      likesCount: Number(updated.likes_count || 0),
      repliesCount: Number(updated.replies_count || 0),
      likedByMe: liked,
      canEdit: true,
      canDelete: true,
      replies: [],
      createdAt: updated.created_at,
      updatedAt: updated.updated_at,
    };
  });
}

export function deleteComment(params: {
  commentId: string;
  actorUserId: string;
  actorIsAdmin: boolean;
  reason?: string;
}): { deleted: true; commentId: string; postId: string; postCommentsCount: number } {
  ensureActiveCommunityProfile(params.actorUserId);

  return runInCommunityTransaction((db) => {
    const existing = db
      .prepare(`
        SELECT c.id, c.post_id, c.author_id, c.parent_comment_id, c.status, c.deleted_at, p.author_id AS post_author_id
        FROM community_comments c
        JOIN community_posts p ON p.id = c.post_id
        WHERE c.id = ?
      `)
      .get(params.commentId) as
      | {
          id: string;
          post_id: string;
          author_id: string;
          parent_comment_id: string | null;
          status: string;
          deleted_at: string | null;
          post_author_id: string;
        }
      | undefined;

    if (!existing || existing.deleted_at || existing.status === 'deleted') {
      throw new CommunityError('التعليق غير موجود.', 404, 'COMMENT_NOT_FOUND');
    }

    const canDelete =
      existing.author_id === params.actorUserId ||
      existing.post_author_id === params.actorUserId ||
      params.actorIsAdmin;
    if (!canDelete) {
      throw new CommunityError('لا تملك صلاحية حذف هذا التعليق.', 403, 'FORBIDDEN_COMMENT_DELETE');
    }

    const ts = nowIso();
    // Soft-delete target comment AND any direct replies under it
    db.prepare(`
      UPDATE community_comments
      SET status = 'deleted', content = '', deleted_at = ?, updated_at = ?
      WHERE id = ? OR parent_comment_id = ?
    `).run(ts, ts, existing.id, existing.id);

    db.prepare('DELETE FROM community_comment_likes WHERE comment_id = ?').run(existing.id);

    if (existing.parent_comment_id) {
      db.prepare(`
        UPDATE community_comments
        SET replies_count = (
          SELECT COUNT(*) FROM community_comments c2
          WHERE c2.parent_comment_id = community_comments.id AND c2.status = 'active' AND c2.deleted_at IS NULL
        )
        WHERE id = ?
      `).run(existing.parent_comment_id);
    }

    reconcilePostCountersInTx(db, existing.post_id);

    if (params.actorIsAdmin && existing.author_id !== params.actorUserId) {
      db.prepare(`
        INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
        VALUES (?, ?, 'admin_delete_comment', 'comment', ?, ?, ?)
      `).run(
        `mod_${crypto.randomBytes(8).toString('hex')}`,
        params.actorUserId,
        existing.id,
        sanitizePlainText(params.reason || 'Removed by admin', 240),
        ts
      );
    }

    const updatedPost = db
      .prepare('SELECT comments_count FROM community_posts WHERE id = ?')
      .get(existing.post_id) as { comments_count: number };

    return {
      deleted: true,
      commentId: existing.id,
      postId: existing.post_id,
      postCommentsCount: Number(updatedPost?.comments_count || 0),
    };
  });
}

export function toggleCommentLike(params: {
  commentId: string;
  userId: string;
  like: boolean;
  actorIsAdmin?: boolean;
}): { commentId: string; liked: boolean; likesCount: number } {
  ensureActiveCommunityProfile(params.userId);

  return runInCommunityTransaction((db) => {
    const cmt = db
      .prepare('SELECT id, post_id, status, deleted_at FROM community_comments WHERE id = ?')
      .get(params.commentId) as
      | { id: string; post_id: string; status: string; deleted_at: string | null }
      | undefined;

    if (!cmt || cmt.deleted_at || cmt.status !== 'active') {
      throw new CommunityError('التعليق غير موجود.', 404, 'COMMENT_NOT_FOUND');
    }
    const postRow = getRawPostJoinByIdOrSlug(db, cmt.post_id);
    if (!postRow) {
      throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
    }
    const access = canViewerReadPostRow(db, postRow, params.userId, Boolean(params.actorIsAdmin));
    if (!access.allowed) {
      throw new CommunityError(access.message, access.statusCode, access.code);
    }

    if (params.like) {
      db.prepare('INSERT OR IGNORE INTO community_comment_likes (comment_id, user_id, created_at) VALUES (?, ?, ?)').run(
        cmt.id,
        params.userId,
        nowIso()
      );
    } else {
      db.prepare('DELETE FROM community_comment_likes WHERE comment_id = ? AND user_id = ?').run(
        cmt.id,
        params.userId
      );
    }

    db.prepare(`
      UPDATE community_comments
      SET likes_count = (SELECT COUNT(*) FROM community_comment_likes WHERE comment_id = community_comments.id)
      WHERE id = ?
    `).run(cmt.id);

    const updated = db.prepare('SELECT likes_count FROM community_comments WHERE id = ?').get(cmt.id) as {
      likes_count: number;
    };
    return {
      commentId: cmt.id,
      liked: params.like,
      likesCount: Number(updated?.likes_count || 0),
    };
  });
}

// ============================================================================
// REPORTS & ADMIN MODERATION
// ============================================================================

export function submitCommunityReport(params: {
  reporterId: string;
  targetType: unknown;
  targetId: unknown;
  reason: unknown;
}): { reportId: string; status: 'open' } {
  ensureActiveCommunityProfile(params.reporterId);
  const targetType = String(params.targetType || '').trim().toLowerCase();
  if (!['post', 'comment', 'profile'].includes(targetType)) {
    throw new CommunityError('نوع البلاغ غير صالح.', 400, 'INVALID_REPORT_TARGET');
  }
  const targetId = String(params.targetId || '').trim();
  if (!targetId || targetId.length > 80) {
    throw new CommunityError('معرف العنصر المبلّغ عنه غير صالح.', 400, 'INVALID_REPORT_TARGET');
  }
  const reason = sanitizePlainText(params.reason, 400);
  if (reason.length < 4) {
    throw new CommunityError('يرجى توضيح سبب البلاغ (4 أحرف على الأقل).', 400, 'INVALID_REPORT_REASON');
  }

  return runInCommunityTransaction((db) => {
    // Verify target exists
    if (targetType === 'post') {
      const p = db.prepare('SELECT id, author_id FROM community_posts WHERE id = ? AND deleted_at IS NULL').get(targetId) as
        | { id: string; author_id: string }
        | undefined;
      if (!p) throw new CommunityError('المنشور المبلّغ عنه غير موجود.', 404, 'TARGET_NOT_FOUND');
      if (p.author_id === params.reporterId) {
        throw new CommunityError('لا يمكنك الإبلاغ عن منشورك الخاص.', 400, 'SELF_REPORT_FORBIDDEN');
      }
    } else if (targetType === 'comment') {
      const c = db.prepare('SELECT id, author_id FROM community_comments WHERE id = ? AND deleted_at IS NULL').get(targetId) as
        | { id: string; author_id: string }
        | undefined;
      if (!c) throw new CommunityError('التعليق المبلّغ عنه غير موجود.', 404, 'TARGET_NOT_FOUND');
      if (c.author_id === params.reporterId) {
        throw new CommunityError('لا يمكنك الإبلاغ عن تعليقك الخاص.', 400, 'SELF_REPORT_FORBIDDEN');
      }
    } else {
      const u = db.prepare('SELECT user_id FROM community_profiles WHERE user_id = ? AND deleted_at IS NULL').get(targetId) as
        | { user_id: string }
        | undefined;
      if (!u) throw new CommunityError('الحساب المبلّغ عنه غير موجود.', 404, 'TARGET_NOT_FOUND');
      if (u.user_id === params.reporterId) {
        throw new CommunityError('لا يمكنك الإبلاغ عن حسابك الشخصي.', 400, 'SELF_REPORT_FORBIDDEN');
      }
    }

    const reportId = `rpt_${crypto.randomBytes(8).toString('hex')}`;
    try {
      db.prepare(`
        INSERT INTO community_reports (id, reporter_id, target_type, target_id, reason, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'open', ?)
      `).run(reportId, params.reporterId, targetType, targetId, reason, nowIso());
    } catch (err: any) {
      if (String(err?.message || '').toLowerCase().includes('unique')) {
        throw new CommunityError('لقد قمت بالإبلاغ عن هذا المحتوى مسبقًا.', 409, 'DUPLICATE_REPORT');
      }
      throw err;
    }

    return { reportId, status: 'open' };
  });
}

export function listAdminCommunityReports(params: {
  status?: string;
  limit?: number;
  offset?: number;
}): { items: CommunityReportDto[]; total: number } {
  const db = getCommunityDb();
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 30));
  const offset = Math.max(0, Number(params.offset) || 0);
  const statusFilter = params.status && ['open', 'reviewed', 'dismissed'].includes(params.status) ? params.status : null;

  const where = statusFilter ? 'WHERE r.status = ?' : '';
  const countParams = statusFilter ? [statusFilter] : [];
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM community_reports r ${where}`)
    .get(...countParams) as { cnt: number };

  const rows = db
    .prepare(`
      SELECT
        r.id, r.reporter_id, rep.username_slug AS reporter_username,
        r.target_type, r.target_id, r.reason, r.status, r.created_at,
        po.content AS post_content, po.status AS post_status, po.slug AS post_slug,
        po.author_id AS post_author_id, pa.username_slug AS post_author_username, pa.display_name AS post_author_display_name, pa.is_suspended AS post_author_suspended,
        cm.content AS comment_content, cm.status AS comment_status,
        cm.author_id AS comment_author_id, ca.username_slug AS comment_author_username, ca.display_name AS comment_author_display_name, ca.is_suspended AS comment_author_suspended,
        pr.bio AS profile_bio, pr.username_slug AS profile_username, pr.display_name AS profile_display_name, pr.user_id AS profile_user_id, pr.is_suspended AS profile_suspended
      FROM community_reports r
      LEFT JOIN community_profiles rep ON rep.user_id = r.reporter_id
      LEFT JOIN community_posts po ON r.target_type = 'post' AND po.id = r.target_id
      LEFT JOIN community_profiles pa ON pa.user_id = po.author_id
      LEFT JOIN community_comments cm ON r.target_type = 'comment' AND cm.id = r.target_id
      LEFT JOIN community_profiles ca ON ca.user_id = cm.author_id
      LEFT JOIN community_profiles pr ON r.target_type = 'profile' AND pr.user_id = r.target_id
      ${where}
      ORDER BY r.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(...countParams, limit, offset) as Array<any>;

  return {
    items: rows.map((r) => {
      let targetPreview: string | null = null;
      let targetStatus: string | null = null;
      let targetSlug: string | null = null;
      let targetAuthorId: string | null = null;
      let targetAuthorUsername: string | null = null;
      let targetAuthorDisplayName: string | null = null;
      let targetAuthorSuspended = false;

      if (r.target_type === 'post') {
        targetPreview = r.post_content ? String(r.post_content).slice(0, 260) : null;
        targetStatus = r.post_status || null;
        targetSlug = r.post_slug || null;
        targetAuthorId = r.post_author_id || null;
        targetAuthorUsername = r.post_author_username || null;
        targetAuthorDisplayName = r.post_author_display_name || null;
        targetAuthorSuspended = Number(r.post_author_suspended || 0) === 1;
      } else if (r.target_type === 'comment') {
        targetPreview = r.comment_content ? String(r.comment_content).slice(0, 260) : null;
        targetStatus = r.comment_status || null;
        targetAuthorId = r.comment_author_id || null;
        targetAuthorUsername = r.comment_author_username || null;
        targetAuthorDisplayName = r.comment_author_display_name || null;
        targetAuthorSuspended = Number(r.comment_author_suspended || 0) === 1;
      } else if (r.target_type === 'profile') {
        targetPreview = r.profile_bio ? String(r.profile_bio).slice(0, 200) : r.profile_display_name || null;
        targetStatus = Number(r.profile_suspended || 0) === 1 ? 'suspended' : 'active';
        targetAuthorId = r.profile_user_id || r.target_id;
        targetAuthorUsername = r.profile_username || null;
        targetAuthorDisplayName = r.profile_display_name || null;
        targetAuthorSuspended = Number(r.profile_suspended || 0) === 1;
      }

      return {
        id: r.id,
        reporterId: r.reporter_id,
        reporterUsername: r.reporter_username || null,
        targetType: r.target_type,
        targetId: r.target_id,
        reason: r.reason,
        status: r.status,
        createdAt: r.created_at,
        targetPreview,
        targetStatus,
        targetSlug,
        targetAuthorId,
        targetAuthorUsername,
        targetAuthorDisplayName,
        targetAuthorSuspended,
      };
    }),
    total: Number(totalRow?.cnt || 0),
  };
}

export function listAdminCommunityPosts(params: {
  adminUserId: string;
  status?: string;
  q?: string;
  limit?: number;
  offset?: number;
}): { items: CommunityAdminPostDto[]; total: number } {
  const db = getCommunityDb();
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 25));
  const offset = Math.max(0, Number(params.offset) || 0);
  const statusFilter = params.status && ['active', 'hidden'].includes(params.status) ? params.status : null;
  const search = sanitizePlainText(params.q || '', 80);

  const clauses: string[] = ['p.deleted_at IS NULL', "p.status <> 'deleted'"];
  const bind: Array<string | number> = [];

  if (statusFilter) {
    clauses.push('p.status = ?');
    bind.push(statusFilter);
  }
  if (search) {
    clauses.push('(p.content LIKE ? OR pr.display_name LIKE ? OR pr.username_slug LIKE ?)');
    const pat = `%${search}%`;
    bind.push(pat, pat, pat);
  }

  const whereSql = `WHERE ${clauses.join(' AND ')}`;
  const totalRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM community_posts p JOIN community_profiles pr ON pr.user_id = p.author_id ${whereSql}`)
    .get(...bind) as { cnt: number };

  const rows = db
    .prepare(`${POST_SELECT_JOIN} ${whereSql} ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`)
    .all(...bind, limit, offset) as unknown as PostJoinRow[];

  const hydrated = hydratePosts(db, rows, params.adminUserId, true);
  const reportCounts = new Map<string, number>();
  if (rows.length > 0) {
    const placeholders = rows.map(() => '?').join(',');
    const repRows = db
      .prepare(
        `SELECT target_id, COUNT(*) AS cnt FROM community_reports WHERE target_type = 'post' AND target_id IN (${placeholders}) GROUP BY target_id`
      )
      .all(...rows.map((r) => r.id)) as Array<{ target_id: string; cnt: number }>;
    for (const rr of repRows) {
      reportCounts.set(rr.target_id, Number(rr.cnt || 0));
    }
  }

  return {
    items: hydrated.map((dto, idx) => ({
      ...dto,
      authorSuspended: Number(rows[idx]?.a_is_suspended || 0) === 1,
      reportsCount: reportCounts.get(dto.id) || 0,
    })),
    total: Number(totalRow?.cnt || 0),
  };
}

export function listAdminModerationLogs(params: {
  limit?: number;
  offset?: number;
}): { items: CommunityModerationLogDto[]; total: number } {
  const db = getCommunityDb();
  const limit = Math.min(100, Math.max(1, Number(params.limit) || 40));
  const offset = Math.max(0, Number(params.offset) || 0);

  const totalRow = db.prepare('SELECT COUNT(*) AS cnt FROM community_moderation_logs').get() as { cnt: number };
  const rows = db
    .prepare(`
      SELECT l.id, l.actor_user_id, p.username_slug AS actor_username, l.action, l.target_type, l.target_id, l.reason, l.created_at
      FROM community_moderation_logs l
      LEFT JOIN community_profiles p ON p.user_id = l.actor_user_id
      ORDER BY l.created_at DESC
      LIMIT ? OFFSET ?
    `)
    .all(limit, offset) as Array<any>;

  return {
    items: rows.map((r) => ({
      id: r.id,
      actorUserId: r.actor_user_id,
      actorUsername: r.actor_username || null,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      reason: r.reason || null,
      createdAt: r.created_at,
    })),
    total: Number(totalRow?.cnt || 0),
  };
}

export function adminModerateCommunityContent(params: {
  adminUserId: string;
  action: 'hide_post' | 'restore_post' | 'delete_post' | 'hide_comment' | 'delete_comment' | 'suspend_user' | 'unsuspend_user' | 'review_report' | 'dismiss_report';
  targetId: string;
  reason?: string;
}): { success: true; action: string; targetId: string } {
  const cleanId = String(params.targetId || '').trim();
  const reason = sanitizePlainText(params.reason || '', 240) || null;
  if (!cleanId) {
    throw new CommunityError('معرف الهدف غير صالح.', 400, 'INVALID_TARGET');
  }

  return runInCommunityTransaction((db) => {
    const ts = nowIso();
    let targetType: 'post' | 'comment' | 'profile' | 'report' = 'post';

    if (params.action === 'hide_post' || params.action === 'restore_post') {
      targetType = 'post';
      const nextStatus = params.action === 'hide_post' ? 'hidden' : 'active';
      const res = db
        .prepare('UPDATE community_posts SET status = ?, updated_at = ? WHERE id = ? AND deleted_at IS NULL')
        .run(nextStatus, ts, cleanId);
      if (Number(res.changes || 0) === 0) throw new CommunityError('المنشور غير موجود.', 404, 'POST_NOT_FOUND');
      const p = db.prepare('SELECT author_id FROM community_posts WHERE id = ?').get(cleanId) as { author_id: string };
      reconcileAuthorPostsCountInTx(db, p.author_id);
    } else if (params.action === 'delete_post') {
      targetType = 'post';
      deletePost({ postId: cleanId, actorUserId: params.adminUserId, actorIsAdmin: true, reason: reason || undefined });
    } else if (params.action === 'hide_comment') {
      targetType = 'comment';
      const c = db.prepare('SELECT post_id, parent_comment_id FROM community_comments WHERE id = ? AND deleted_at IS NULL').get(cleanId) as
        | { post_id: string; parent_comment_id: string | null }
        | undefined;
      if (!c) throw new CommunityError('التعليق غير موجود.', 404, 'COMMENT_NOT_FOUND');
      db.prepare("UPDATE community_comments SET status = 'hidden', updated_at = ? WHERE id = ?").run(ts, cleanId);
      reconcilePostCountersInTx(db, c.post_id);
    } else if (params.action === 'delete_comment') {
      targetType = 'comment';
      deleteComment({ commentId: cleanId, actorUserId: params.adminUserId, actorIsAdmin: true, reason: reason || undefined });
    } else if (params.action === 'suspend_user' || params.action === 'unsuspend_user') {
      targetType = 'profile';
      const flag = params.action === 'suspend_user' ? 1 : 0;
      const res = db
        .prepare('UPDATE community_profiles SET is_suspended = ?, updated_at = ? WHERE user_id = ? AND deleted_at IS NULL')
        .run(flag, ts, cleanId);
      if (Number(res.changes || 0) === 0) throw new CommunityError('الحساب غير موجود.', 404, 'PROFILE_NOT_FOUND');
    } else if (params.action === 'review_report' || params.action === 'dismiss_report') {
      targetType = 'report';
      const nextStatus = params.action === 'review_report' ? 'reviewed' : 'dismissed';
      const res = db.prepare('UPDATE community_reports SET status = ? WHERE id = ?').run(nextStatus, cleanId);
      if (Number(res.changes || 0) === 0) throw new CommunityError('البلاغ غير موجود.', 404, 'REPORT_NOT_FOUND');
    } else {
      throw new CommunityError('إجراء إداري غير معروف.', 400, 'INVALID_MODERATION_ACTION');
    }

    db.prepare(`
      INSERT INTO community_moderation_logs (id, actor_user_id, action, target_type, target_id, reason, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(`mod_${crypto.randomBytes(8).toString('hex')}`, params.adminUserId, params.action, targetType, cleanId, reason, ts);

    return { success: true, action: params.action, targetId: cleanId };
  });
}
