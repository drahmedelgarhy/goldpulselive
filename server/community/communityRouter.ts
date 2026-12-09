import { Router, type Request, type Response } from 'express';
import { authenticateToken, requireAdmin, requireAuth } from '../authRouter';
import { isAdminRole, isFullAdminRole, serverAuthService } from '../authService';
import { createCommunityBackup, getCommunityDbHealth, listCommunityBackups } from './db';
import { createCommunityRateLimiter } from './rateLimiter';
import {
  acceptFriendRequest,
  adminSetProfileVerification,
  cancelFriendRequest,
  followUser,
  getIndependentRelationshipState,
  getMyCommunityProfile,
  getPublicProfileByUsername,
  listAdminCommunityMembers,
  listFollowers,
  listFollowing,
  listFriends,
  listIncomingFriendRequests,
  listOutgoingFriendRequests,
  listSuggestedProfiles,
  rejectFriendRequest,
  removeFriend,
  searchPublicProfiles,
  sendFriendRequest,
  unfollowUser,
  updateMyCommunityProfile,
} from './communityService';
import { saveCommunityImage } from './mediaService';
import {
  adminModerateCommunityContent,
  createComment,
  createPost,
  deleteComment,
  deletePost,
  getCommunityFeed,
  getPostBySlugOrId,
  getTrendingHashtags,
  listAdminCommunityPosts,
  listAdminCommunityReports,
  listAdminModerationLogs,
  listPostComments,
  recordPostShare,
  submitCommunityReport,
  toggleCommentLike,
  togglePostBookmark,
  togglePostLike,
  updateComment,
  updatePost,
  voteOnPostPoll,
} from './postsService';
import {
  acceptDmRequest,
  adminResolveDmReport,
  blockUser,
  declineDmRequest,
  deleteOwnDmMessage,
  emitDmTypingIndicator,
  getDmUnreadSummary,
  getOrStartDmConversation,
  listAdminDmReports,
  listBlockedUsers,
  listDmConversations,
  listDmMessages,
  markDmConversationRead,
  resolveAuthorizedDmMedia,
  sendDirectMessage,
  setDmConversationMute,
  submitDmReport,
  unblockUser,
  updateMyDmPolicy,
  uploadDmPrivateImage,
} from './dmService';
import { registerDmSseClient } from './dmRealtimeBus';
import { CommunityError, type CommunityDmBox, type CommunityFeedMode } from './types';

export const communityRouter = Router();

// Always resolve optional authenticated user on public reads without blocking guests
communityRouter.use(authenticateToken);

const profileWriteLimiter = createCommunityRateLimiter({
  name: 'community-profile-write',
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyBy: 'user',
  message: 'تم تعديل الملف الشخصي مرات كثيرة في وقت قصير. يرجى الانتظار قليلًا.',
});

const relationshipWriteLimiter = createCommunityRateLimiter({
  name: 'community-relationship-write',
  windowMs: 60 * 1000,
  max: 35,
  keyBy: 'user',
  message: 'لقد قمت بالعديد من إجراءات الأصدقاء والمتابعة خلال دقيقة واحدة. يرجى التمهل قليلًا.',
});

const postWriteLimiter = createCommunityRateLimiter({
  name: 'community-post-write',
  windowMs: 5 * 60 * 1000,
  max: 15,
  keyBy: 'user',
  message: 'لقد وصلت للحد المؤقت لإنشاء أو تعديل المنشورات. يرجى الانتظار قليلًا.',
});

const uploadLimiter = createCommunityRateLimiter({
  name: 'community-media-upload',
  windowMs: 5 * 60 * 1000,
  max: 24,
  keyBy: 'user',
  message: 'لقد قمت برفع عدد كبير من الصور خلال وقت قصير. يرجى الانتظار قليلًا.',
});

const commentWriteLimiter = createCommunityRateLimiter({
  name: 'community-comment-write',
  windowMs: 60 * 1000,
  max: 25,
  keyBy: 'user',
  message: 'لقد أضفت تعليقات كثيرة خلال دقيقة واحدة. يرجى الانتظار قليلًا.',
});

const interactionLimiter = createCommunityRateLimiter({
  name: 'community-interaction-write',
  windowMs: 60 * 1000,
  max: 60,
  keyBy: 'user_or_ip',
  message: 'الرجاء التمهل قليلًا قبل تكرار التفاعل.',
});

const reportLimiter = createCommunityRateLimiter({
  name: 'community-report-write',
  windowMs: 10 * 60 * 1000,
  max: 12,
  keyBy: 'user',
  message: 'تم إرسال عدد كبير من البلاغات مؤخرًا. يرجى المحاولة لاحقًا.',
});

const searchReadLimiter = createCommunityRateLimiter({
  name: 'community-search-read',
  windowMs: 60 * 1000,
  max: 60,
  keyBy: 'user_or_ip',
});

const dmMessageLimiter = createCommunityRateLimiter({
  name: 'community-dm-send',
  windowMs: 60 * 1000,
  max: 30,
  keyBy: 'user',
  message: 'لقد أرسلت رسائل كثيرة خلال دقيقة واحدة. يرجى الانتظار قليلًا.',
});

const dmActionLimiter = createCommunityRateLimiter({
  name: 'community-dm-action',
  windowMs: 60 * 1000,
  max: 60,
  keyBy: 'user',
  message: 'لقد قمت بعدد كبير من إجراءات المراسلة في وقت قصير.',
});

const dmUploadLimiter = createCommunityRateLimiter({
  name: 'community-dm-media-upload',
  windowMs: 5 * 60 * 1000,
  max: 20,
  keyBy: 'user',
  message: 'لقد رفعت عددًا كبيرًا من الصور في الرسائل الخاصة خلال وقت قصير.',
});

function resolveViewerIsAdmin(req: Request): boolean {
  if (!req.user?.userId) return false;
  const live = serverAuthService.getUserById(req.user.userId);
  const role = String(live?.role || req.user.role || '');
  return isAdminRole(role) || isFullAdminRole(role) || role === 'Moderator';
}

function resolveClientIp(req: Request): string {
  const trustProxy = process.env.TRUST_PROXY === 'true';
  const fwd = trustProxy ? req.headers['x-forwarded-for'] : undefined;
  const raw = Array.isArray(fwd)
    ? fwd[0]
    : typeof fwd === 'string'
      ? fwd.split(',')[0]
      : req.ip || req.socket?.remoteAddress || 'unknown';
  return String(raw || 'unknown').trim().slice(0, 80);
}

function handleCommunityError(res: Response, err: unknown) {
  if (err instanceof CommunityError) {
    return res.status(err.statusCode).json({
      success: false,
      code: err.code,
      error: err.message,
    });
  }
  const msg = String((err as any)?.message || 'حدث خطأ داخلي في خدمة المجتمع.');
  return res.status(500).json({
    success: false,
    code: 'COMMUNITY_INTERNAL_ERROR',
    error: msg,
  });
}

function parsePagination(req: Request): { limit: number; offset: number } {
  const rawLimit = Number(req.query.limit ?? 20);
  const rawOffset = Number(req.query.offset ?? 0);
  const limit = Number.isFinite(rawLimit) ? Math.min(50, Math.max(1, Math.floor(rawLimit))) : 20;
  const offset = Number.isFinite(rawOffset) ? Math.max(0, Math.floor(rawOffset)) : 0;
  return { limit, offset };
}

// ============================================================================
// HEALTH, ADMIN BACKUP & MODERATION MANAGEMENT
// ============================================================================

communityRouter.get('/health', (_req: Request, res: Response) => {
  try {
    const h = getCommunityDbHealth();
    return res.json({
      success: true,
      ok: h.ok,
      schemaVersion: h.schemaVersion,
      journalMode: h.journalMode,
    });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/health', requireAdmin, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, health: getCommunityDbHealth() });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/backups', requireAdmin, (_req: Request, res: Response) => {
  try {
    return res.json({ success: true, backups: listCommunityBackups() });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/admin/backups', requireAdmin, (_req: Request, res: Response) => {
  try {
    const backup = createCommunityBackup();
    return res.status(201).json(backup);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/reports', requireAdmin, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const data = listAdminCommunityReports({ status, limit, offset });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/posts', requireAdmin, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const data = listAdminCommunityPosts({
      adminUserId: req.user!.userId,
      status,
      q,
      limit,
      offset,
    });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/audit-logs', requireAdmin, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const data = listAdminModerationLogs({ limit, offset });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/admin/moderate', requireAdmin, (req: Request, res: Response) => {
  try {
    const result = adminModerateCommunityContent({
      adminUserId: req.user!.userId,
      action: req.body?.action,
      targetId: req.body?.targetId,
      reason: req.body?.reason,
    });
    return res.json(result);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/admin/members', requireAdmin, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const rawFilter = typeof req.query.filter === 'string' ? req.query.filter.trim().toLowerCase() : '';
    const filter = (['verified', 'unverified', 'suspended'].includes(rawFilter) ? rawFilter : '') as
      | ''
      | 'verified'
      | 'unverified'
      | 'suspended';
    const data = listAdminCommunityMembers({ q, filter, limit, offset });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/admin/members/:userId/verify', requireAdmin, (req: Request, res: Response) => {
  try {
    const verified = Boolean(req.body?.verified);
    const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
    const result = adminSetProfileVerification({
      adminUserId: req.user!.userId,
      targetUserId: req.params.userId,
      verified,
      reason,
    });
    return res.json(result);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// SECURE IMAGE-ONLY UPLOAD (SHARP + MAGIC BYTES + ZERO VIDEO/SVG)
// ============================================================================

communityRouter.post('/media/upload', requireAuth, uploadLimiter, async (req: Request, res: Response) => {
  try {
    const result = await saveCommunityImage({
      dataUrl: req.body?.dataUrl ?? req.body?.image ?? req.body?.fileData,
      folder: req.body?.folder || 'posts',
      userId: req.user!.userId,
    });
    return res.status(201).json(result);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// FEED, POSTS, LIKES, SHARES, COMMENTS & REPLIES
// ============================================================================

communityRouter.get('/feed', (req: Request, res: Response) => {
  try {
    const rawMode = String(req.query.mode || 'all').trim().toLowerCase();
    const mode: CommunityFeedMode =
      rawMode === 'connections' || rawMode === 'mine' || rawMode === 'saved' ? rawMode : 'all';
    const limit = Number(req.query.limit ?? 12);
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
    const authorUsername = typeof req.query.author === 'string' ? req.query.author : undefined;
    const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const mediaOnly = req.query.mediaOnly === '1' || req.query.mediaOnly === 'true';

    const feed = getCommunityFeed({
      viewerId: req.user?.userId || null,
      viewerIsAdmin: resolveViewerIsAdmin(req),
      mode,
      authorUsername,
      tag,
      q,
      mediaOnly,
      limit,
      cursor,
    });
    return res.json({ success: true, ...feed });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/bookmarks', requireAuth, (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit ?? 12);
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
    const feed = getCommunityFeed({
      viewerId: req.user!.userId,
      viewerIsAdmin: resolveViewerIsAdmin(req),
      mode: 'saved',
      limit,
      cursor,
    });
    return res.json({ success: true, ...feed });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/discover/suggested', searchReadLimiter, (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit ?? 6);
    const data = listSuggestedProfiles({
      viewerId: req.user?.userId || null,
      limit,
    });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/discover/trending-tags', searchReadLimiter, (req: Request, res: Response) => {
  try {
    const limit = Number(req.query.limit ?? 8);
    const data = getTrendingHashtags({ limit });
    return res.json({ success: true, ...data });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts', requireAuth, postWriteLimiter, (req: Request, res: Response) => {
  try {
    const post = createPost(req.user!.userId, req.body || {});
    return res.status(201).json({ success: true, post });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/posts/:slugOrId', (req: Request, res: Response) => {
  try {
    const post = getPostBySlugOrId(
      req.params.slugOrId,
      req.user?.userId || null,
      resolveViewerIsAdmin(req)
    );
    return res.json({ success: true, post });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.put('/posts/:postId', requireAuth, postWriteLimiter, (req: Request, res: Response) => {
  try {
    const post = updatePost({
      postId: req.params.postId,
      actorUserId: req.user!.userId,
      actorIsAdmin: resolveViewerIsAdmin(req),
      content: req.body?.content,
      visibility: req.body?.visibility,
      images: req.body?.images,
    });
    return res.json({ success: true, post });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/posts/:postId', requireAuth, postWriteLimiter, (req: Request, res: Response) => {
  try {
    const result = deletePost({
      postId: req.params.postId,
      actorUserId: req.user!.userId,
      actorIsAdmin: resolveViewerIsAdmin(req),
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts/:postId/like', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = togglePostLike({
      postId: req.params.postId,
      userId: req.user!.userId,
      like: true,
      reactionType: req.body?.reaction ?? req.body?.reactionType,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/posts/:postId/like', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = togglePostLike({
      postId: req.params.postId,
      userId: req.user!.userId,
      like: false,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts/:postId/bookmark', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = togglePostBookmark({
      postId: req.params.postId,
      userId: req.user!.userId,
      save: true,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/posts/:postId/bookmark', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = togglePostBookmark({
      postId: req.params.postId,
      userId: req.user!.userId,
      save: false,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts/:postId/poll/vote', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = voteOnPostPoll({
      postId: req.params.postId,
      optionId: req.body?.optionId,
      userId: req.user!.userId,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts/:postId/share', interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = recordPostShare({
      postId: req.params.postId,
      viewerId: req.user?.userId || null,
      viewerIsAdmin: resolveViewerIsAdmin(req),
      clientIp: resolveClientIp(req),
      channel: req.body?.channel,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/posts/:postId/comments', (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listPostComments({
      postId: req.params.postId,
      viewerId: req.user?.userId || null,
      viewerIsAdmin: resolveViewerIsAdmin(req),
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/posts/:postId/comments', requireAuth, commentWriteLimiter, (req: Request, res: Response) => {
  try {
    const result = createComment({
      postId: req.params.postId,
      authorId: req.user!.userId,
      actorIsAdmin: resolveViewerIsAdmin(req),
      content: req.body?.content,
      parentCommentId: req.body?.parentCommentId,
    });
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.put('/comments/:commentId', requireAuth, commentWriteLimiter, (req: Request, res: Response) => {
  try {
    const comment = updateComment({
      commentId: req.params.commentId,
      actorUserId: req.user!.userId,
      content: req.body?.content,
    });
    return res.json({ success: true, comment });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/comments/:commentId', requireAuth, commentWriteLimiter, (req: Request, res: Response) => {
  try {
    const result = deleteComment({
      commentId: req.params.commentId,
      actorUserId: req.user!.userId,
      actorIsAdmin: resolveViewerIsAdmin(req),
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/comments/:commentId/like', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = toggleCommentLike({
      commentId: req.params.commentId,
      userId: req.user!.userId,
      like: true,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/comments/:commentId/like', requireAuth, interactionLimiter, (req: Request, res: Response) => {
  try {
    const result = toggleCommentLike({
      commentId: req.params.commentId,
      userId: req.user!.userId,
      like: false,
      actorIsAdmin: resolveViewerIsAdmin(req),
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// USER ABUSE REPORTS
// ============================================================================

communityRouter.post('/reports', requireAuth, reportLimiter, (req: Request, res: Response) => {
  try {
    const result = submitCommunityReport({
      reporterId: req.user!.userId,
      targetType: req.body?.targetType,
      targetId: req.body?.targetId,
      reason: req.body?.reason,
    });
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// PROFILES (PUBLIC & AUTHENTICATED SELF)
// ============================================================================

communityRouter.get('/profiles/me', requireAuth, (req: Request, res: Response) => {
  try {
    const profile = getMyCommunityProfile(req.user!.userId);
    return res.json({ success: true, profile });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.put('/profiles/me', requireAuth, profileWriteLimiter, (req: Request, res: Response) => {
  try {
    const profile = updateMyCommunityProfile(req.user!.userId, req.body || {});
    return res.json({ success: true, profile });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/profiles/search', searchReadLimiter, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const result = searchPublicProfiles({
      query: q,
      limit,
      offset,
      viewerId: req.user?.userId || null,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/profiles/:username', (req: Request, res: Response) => {
  try {
    const profile = getPublicProfileByUsername(req.params.username, req.user?.userId || null);
    return res.json({ success: true, profile });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/profiles/:username/friends', (req: Request, res: Response) => {
  try {
    const target = getPublicProfileByUsername(req.params.username, req.user?.userId || null);
    const { limit, offset } = parsePagination(req);
    const result = listFriends({
      userId: target.userId,
      viewerId: req.user?.userId || null,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/profiles/:username/followers', (req: Request, res: Response) => {
  try {
    const target = getPublicProfileByUsername(req.params.username, req.user?.userId || null);
    const { limit, offset } = parsePagination(req);
    const result = listFollowers({
      userId: target.userId,
      viewerId: req.user?.userId || null,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/profiles/:username/following', (req: Request, res: Response) => {
  try {
    const target = getPublicProfileByUsername(req.params.username, req.user?.userId || null);
    const { limit, offset } = parsePagination(req);
    const result = listFollowing({
      userId: target.userId,
      viewerId: req.user?.userId || null,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// INDEPENDENT RELATIONSHIPS INSPECTOR
// ============================================================================

communityRouter.get('/relationships/:targetUserId', requireAuth, (req: Request, res: Response) => {
  try {
    const relationship = getIndependentRelationshipState(req.user!.userId, req.params.targetUserId);
    return res.json({ success: true, relationship });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// INDEPENDENT SYSTEM #1: MUTUAL FRIENDS & FRIEND REQUESTS
// ============================================================================

communityRouter.get('/friends', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listFriends({
      userId: req.user!.userId,
      viewerId: req.user!.userId,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/friends/requests/incoming', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listIncomingFriendRequests({
      userId: req.user!.userId,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/friends/requests/outgoing', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listOutgoingFriendRequests({
      userId: req.user!.userId,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/friends/requests', requireAuth, relationshipWriteLimiter, (req: Request, res: Response) => {
  try {
    const targetUserId = String(req.body?.targetUserId || '').trim();
    if (!targetUserId) {
      throw new CommunityError('يجب تحديد معرف المستخدم المستهدف.', 400, 'MISSING_TARGET_USER');
    }
    const result = sendFriendRequest(req.user!.userId, targetUserId);
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post(
  '/friends/requests/:requestId/accept',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = acceptFriendRequest(req.user!.userId, req.params.requestId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/friends/requests/:requestId/reject',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = rejectFriendRequest(req.user!.userId, req.params.requestId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.delete(
  '/friends/requests/:requestId',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = cancelFriendRequest(req.user!.userId, req.params.requestId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.delete(
  '/friends/:targetUserId',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = removeFriend(req.user!.userId, req.params.targetUserId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

// ============================================================================
// INDEPENDENT SYSTEM #2: ONE-WAY FOLLOWING (NO APPROVAL REQUIRED)
// ============================================================================

communityRouter.get('/followers', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listFollowers({
      userId: req.user!.userId,
      viewerId: req.user!.userId,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/following', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const result = listFollowing({
      userId: req.user!.userId,
      viewerId: req.user!.userId,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post(
  '/follows/:targetUserId',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = followUser(req.user!.userId, req.params.targetUserId);
      return res.status(201).json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.delete(
  '/follows/:targetUserId',
  requireAuth,
  relationshipWriteLimiter,
  (req: Request, res: Response) => {
    try {
      const result = unfollowUser(req.user!.userId, req.params.targetUserId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

// ============================================================================
// PHASE 4: USER BLOCKING (INDEPENDENT OF FRIENDS & FOLLOWING)
// ============================================================================

communityRouter.get('/blocks', requireAuth, (req: Request, res: Response) => {
  try {
    const result = listBlockedUsers(req.user!.userId);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/blocks/:targetUserId', requireAuth, dmActionLimiter, (req: Request, res: Response) => {
  try {
    const result = blockUser(req.user!.userId, req.params.targetUserId);
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.delete('/blocks/:targetUserId', requireAuth, dmActionLimiter, (req: Request, res: Response) => {
  try {
    const result = unblockUser(req.user!.userId, req.params.targetUserId);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// ============================================================================
// PHASE 4: DIRECT MESSAGES (ENCRYPTED AT REST, FRIENDS INBOX + NON-FRIEND REQUESTS)
// ============================================================================

communityRouter.get('/dm/stream', requireAuth, (req: Request, res: Response) => {
  try {
    registerDmSseClient(req.user!.userId, res);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/dm/unread', requireAuth, (req: Request, res: Response) => {
  try {
    const summary = getDmUnreadSummary(req.user!.userId);
    return res.json({ success: true, ...summary });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.put('/dm/policy', requireAuth, profileWriteLimiter, (req: Request, res: Response) => {
  try {
    const result = updateMyDmPolicy(req.user!.userId, req.body?.dmPolicy);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/dm/conversations', requireAuth, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const box = (String(req.query.box || 'inbox').trim().toLowerCase() === 'requests'
      ? 'requests'
      : 'inbox') as CommunityDmBox;
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const result = listDmConversations({
      userId: req.user!.userId,
      box,
      q,
      limit,
      offset,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/dm/conversations', requireAuth, dmActionLimiter, (req: Request, res: Response) => {
  try {
    const targetUserId = String(req.body?.targetUserId || '').trim();
    if (!targetUserId) {
      throw new CommunityError('يجب تحديد المستخدم المستهدف للمراسلة.', 400, 'MISSING_TARGET_USER');
    }
    const result = getOrStartDmConversation(req.user!.userId, targetUserId);
    return res.status(result.isNew ? 201 : 200).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/dm/conversations/:conversationId/messages', requireAuth, (req: Request, res: Response) => {
  try {
    const rawLimit = Number(req.query.limit ?? 35);
    const limit = Number.isFinite(rawLimit) ? Math.min(60, Math.max(1, Math.floor(rawLimit))) : 35;
    const cursor = typeof req.query.cursor === 'string' ? req.query.cursor : null;
    const result = listDmMessages({
      userId: req.user!.userId,
      conversationId: req.params.conversationId,
      limit,
      cursor,
    });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post(
  '/dm/conversations/:conversationId/messages',
  requireAuth,
  dmMessageLimiter,
  (req: Request, res: Response) => {
    try {
      const result = sendDirectMessage({
        senderId: req.user!.userId,
        conversationId: req.params.conversationId,
        content: req.body?.content,
        mediaId: req.body?.mediaId,
        videoUrl: req.body?.videoUrl,
        mediaType: req.body?.mediaType,
      });
      return res.status(201).json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/dm/conversations/:conversationId/read',
  requireAuth,
  dmActionLimiter,
  (req: Request, res: Response) => {
    try {
      const result = markDmConversationRead(req.user!.userId, req.params.conversationId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/dm/conversations/:conversationId/accept',
  requireAuth,
  dmActionLimiter,
  (req: Request, res: Response) => {
    try {
      const result = acceptDmRequest(req.user!.userId, req.params.conversationId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/dm/conversations/:conversationId/decline',
  requireAuth,
  dmActionLimiter,
  (req: Request, res: Response) => {
    try {
      const result = declineDmRequest(req.user!.userId, req.params.conversationId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/dm/conversations/:conversationId/mute',
  requireAuth,
  dmActionLimiter,
  (req: Request, res: Response) => {
    try {
      const muted = Boolean(req.body?.muted);
      const result = setDmConversationMute(req.user!.userId, req.params.conversationId, muted);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.post(
  '/dm/conversations/:conversationId/typing',
  requireAuth,
  dmActionLimiter,
  (req: Request, res: Response) => {
    try {
      const result = emitDmTypingIndicator(req.user!.userId, req.params.conversationId);
      return res.json({ success: true, ...result });
    } catch (err) {
      return handleCommunityError(res, err);
    }
  }
);

communityRouter.delete('/dm/messages/:messageId', requireAuth, dmActionLimiter, (req: Request, res: Response) => {
  try {
    const result = deleteOwnDmMessage(req.user!.userId, req.params.messageId);
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/dm/media/upload', requireAuth, dmUploadLimiter, async (req: Request, res: Response) => {
  try {
    const result = await uploadDmPrivateImage({
      userId: req.user!.userId,
      dataUrl: req.body?.dataUrl ?? req.body?.image ?? req.body?.file,
    });
    return res.status(201).json(result);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.get('/dm/media/:mediaId', requireAuth, (req: Request, res: Response) => {
  try {
    const resolved = resolveAuthorizedDmMedia({
      viewerId: req.user!.userId,
      mediaId: req.params.mediaId,
    });
    res.setHeader('Content-Type', resolved.mimeType);
    res.setHeader('Cache-Control', 'private, max-age=3600, immutable');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(resolved.filePath);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/dm/reports', requireAuth, reportLimiter, (req: Request, res: Response) => {
  try {
    const result = submitDmReport({
      reporterId: req.user!.userId,
      conversationId: String(req.body?.conversationId || '').trim(),
      messageId: req.body?.messageId ? String(req.body.messageId).trim() : null,
      reason: req.body?.reason,
    });
    return res.status(201).json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

// Admin DM Reports Queue (Strict Server-Side requireAdmin RBAC)
communityRouter.get('/admin/dm-reports', requireAdmin, (req: Request, res: Response) => {
  try {
    const { limit, offset } = parsePagination(req);
    const status = String(req.query.status || '').trim() as '' | 'open' | 'reviewed' | 'dismissed';
    const result = listAdminDmReports({ status, limit, offset });
    return res.json({ success: true, ...result });
  } catch (err) {
    return handleCommunityError(res, err);
  }
});

communityRouter.post('/admin/dm-reports/:reportId/resolve', requireAdmin, (req: Request, res: Response) => {
  try {
    const resolution = req.body?.resolution === 'dismissed' ? 'dismissed' : 'reviewed';
    const result = adminResolveDmReport({
      adminUserId: req.user!.userId,
      reportId: req.params.reportId,
      resolution,
      suspendReportedUser: Boolean(req.body?.suspendReportedUser),
      reason: typeof req.body?.reason === 'string' ? req.body.reason : undefined,
    });
    return res.json(result);
  } catch (err) {
    return handleCommunityError(res, err);
  }
});
