import { authService } from './authService';
import { safeGetLocalStorage } from '../utils/safeStorage';
import { isNativeCapacitorApp } from './appLanguageBoot';

export type CommunityPostVisibility = 'public' | 'friends' | 'only_me';
export type CommunityFeedMode = 'all' | 'connections' | 'mine' | 'saved';
export type CommunityReactionType = 'like' | 'haha' | 'wow' | 'fire' | 'clap';
export type CommunityVerificationSource = 'admin' | 'premium';
export type CommunityDmPolicy = 'requests' | 'friends_only' | 'none';
export type CommunityDmParticipantState = 'accepted' | 'request_pending' | 'declined';
export type CommunityDmBox = 'inbox' | 'requests';
export type CommunityFriendshipStatus =
  | 'self'
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending';

export interface CommunityIndependentRelationship {
  friendship: {
    status: CommunityFriendshipStatus;
    requestId: string | null;
    friendsSince: string | null;
  };
  following: {
    isFollowing: boolean;
    isFollowedBy: boolean;
    followedAt: string | null;
  };
}

export interface CommunityProfile {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  country: string | null;
  city: string | null;
  bio: string | null;
  roleBadge: string | null;
  isVerified?: boolean;
  verificationSource?: CommunityVerificationSource | null;
  isVerifiedByAdmin?: boolean;
  isPublic: boolean;
  dmPolicy?: CommunityDmPolicy;
  isBlockedByMe?: boolean;
  hasBlockedMe?: boolean;
  friendsCount: number;
  followersCount: number;
  followingCount: number;
  postsCount: number;
  createdAt: string;
  updatedAt: string;
  relationship?: CommunityIndependentRelationship;
}

export interface CommunityPostImage {
  id?: string;
  url: string;
  thumbUrl?: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  altText?: string | null;
  width?: number | null;
  height?: number | null;
  sizeBytes?: number | null;
  sortOrder?: number;
}

export interface CommunityPollOption {
  id: string;
  text: string;
  votesCount: number;
  sortOrder: number;
}

export interface CommunityPoll {
  id: string;
  postId: string;
  totalVotes: number;
  myVoteOptionId: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  options: CommunityPollOption[];
}

export interface CommunityReplyPreviewAuthor {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CommunityAdminMember {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  roleBadge: string | null;
  isSuspended: boolean;
  isVerifiedByAdmin: boolean;
  hasActivePremium: boolean;
  isVerified: boolean;
  verificationSource: CommunityVerificationSource | null;
  postsCount: number;
  followersCount: number;
  friendsCount: number;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  slug: string;
  canonicalPath: string;
  authorId: string;
  author: CommunityProfile;
  content: string;
  hashtags: string[];
  visibility: CommunityPostVisibility;
  status: 'active' | 'hidden' | 'deleted';
  images: CommunityPostImage[];
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedByMe: boolean;
  myReaction?: CommunityReactionType | null;
  reactionCounts?: Partial<Record<CommunityReactionType, number>>;
  topReactions?: CommunityReactionType[];
  savedByMe?: boolean;
  poll?: CommunityPoll | null;
  replyPreviewAuthors?: CommunityReplyPreviewAuthor[];
  canEdit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityComment {
  id: string;
  postId: string;
  authorId: string;
  author: CommunityProfile;
  parentCommentId: string | null;
  content: string;
  status: 'active' | 'hidden' | 'deleted';
  likesCount: number;
  repliesCount: number;
  likedByMe: boolean;
  canEdit: boolean;
  canDelete: boolean;
  replies: CommunityComment[];
  createdAt: string;
  updatedAt: string;
}

export interface CommunityFriendRequest {
  id: string;
  senderId: string;
  receiverId: string;
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled';
  createdAt: string;
  respondedAt: string | null;
  user: CommunityProfile;
}

export interface CommunityPaginated<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface CommunityCursorPage<T> {
  items: T[];
  limit: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export interface CommunityDmMessageMedia {
  mediaId: string;
  mimeType: 'image/webp';
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
}

export interface CommunityDmMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  media: CommunityDmMessageMedia | null;
  status: 'active' | 'deleted';
  createdAt: string;
  deletedAt: string | null;
  isOwn: boolean;
}

export interface CommunityDmConversation {
  id: string;
  peer: CommunityProfile;
  myState: CommunityDmParticipantState;
  peerState: CommunityDmParticipantState;
  isFriend: boolean;
  isMuted: boolean;
  isArchived: boolean;
  isBlockedByMe: boolean;
  hasBlockedMe: boolean;
  unreadCount: number;
  lastMessagePreview: string | null;
  lastMessageHasImage: boolean;
  lastMessageSenderId: string | null;
  lastMessageAt: string | null;
  myLastReadMessageId: string | null;
  peerLastReadMessageId: string | null;
  outgoingRequestSentCount: number;
  canSendMessage: boolean;
  cannotSendReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityDmUnreadSummary {
  inboxUnread: number;
  requestsCount: number;
  totalBadge: number;
}

export interface CommunityBlockedUser {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  verificationSource: CommunityVerificationSource | null;
  blockedAt: string;
}

export interface CommunityDmReport {
  id: string;
  reporterId: string;
  reporterUsername: string | null;
  conversationId: string;
  messageId: string | null;
  reportedUserId: string;
  reportedUsername: string | null;
  reportedDisplayName: string | null;
  reportedUserSuspended: boolean;
  messagePreview: string | null;
  messageHasImage: boolean;
  reason: string;
  status: 'open' | 'reviewed' | 'dismissed';
  createdAt: string;
}

export interface CommunityDmStreamEvent {
  event: string;
  data: any;
}

export class CommunityApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  constructor(message: string, status: number, code = 'COMMUNITY_API_ERROR') {
    super(message);
    this.name = 'CommunityApiError';
    this.status = status;
    this.code = code;
  }
}

function resolveApiBase(): string {
  if (isNativeCapacitorApp()) {
    const mobileBase = String((import.meta as any)?.env?.VITE_MOBILE_API_BASE_URL || 'https://goldpulselive.com')
      .trim()
      .replace(/\/+$/, '');
    return `${mobileBase}/api/community`;
  }
  return '/api/community';
}

function getAuthHeaders(): Record<string, string> {
  const token =
    authService.getAuthToken?.() ||
    safeGetLocalStorage('goldpulse_auth_token') ||
    safeGetLocalStorage('goldpulse_admin_token') ||
    '';
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function communityFetch<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {}
): Promise<T> {
  const url = `${resolveApiBase()}${path}`;
  const doFetch = () =>
    fetch(url, {
      method: options.method || 'GET',
      headers: getAuthHeaders(),
      credentials: 'same-origin',
      signal: options.signal,
      ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
    });

  let res = await doFetch();
  if (res.status === 401 && typeof (authService as any).trySilentSessionRefresh === 'function') {
    const refreshed = await (authService as any).trySilentSessionRefresh().catch(() => false);
    if (refreshed) {
      res = await doFetch();
    }
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new CommunityApiError(
      data?.error || (res.status === 401 ? 'يجب تسجيل الدخول أولًا.' : 'تعذر تنفيذ الطلب. حاول مرة أخرى.'),
      res.status,
      data?.code || `HTTP_${res.status}`
    );
  }
  return data as T;
}

export const ALLOWED_COMMUNITY_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

export function readFileAsSafeImageDataUrl(
  file: File,
  maxBytes = 5 * 1024 * 1024,
  isAr = true
): Promise<string> {
  return new Promise((resolve, reject) => {
    const mime = String(file.type || '').toLowerCase();
    const nameLower = String(file.name || '').toLowerCase();

    if (mime.startsWith('video/') || /\.(mp4|mov|webm|mkv|avi|flv|m4v|3gp)$/i.test(nameLower)) {
      return reject(
        new Error(
          isAr
            ? 'رفع الفيديوهات ممنوع في مجتمع نبض الذهب مباشر. يُسمح بالصور الثابتة فقط (JPG, PNG, WebP, AVIF).'
            : 'Video uploads are not allowed in GoldPulse Live Community. Static images only (JPG, PNG, WebP, AVIF).'
        )
      );
    }

    if (mime.includes('svg') || nameLower.endsWith('.svg') || !ALLOWED_COMMUNITY_IMAGE_MIMES.has(mime)) {
      return reject(
        new Error(
          isAr
            ? 'صيغة الصورة غير مدعومة. الصيغ المسموحة فقط: JPEG، PNG، WebP، AVIF.'
            : 'Unsupported image format. Allowed formats: JPEG, PNG, WebP, AVIF only.'
        )
      );
    }

    if (file.size > maxBytes) {
      const mb = Math.round(maxBytes / (1024 * 1024));
      return reject(
        new Error(
          isAr
            ? `حجم الصورة يتجاوز الحد الأقصى (${mb} ميجابايت).`
            : `Image exceeds the maximum allowed size (${mb} MB).`
        )
      );
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error(isAr ? 'تعذر قراءة ملف الصورة.' : 'Failed to read image file.'));
      }
    };
    reader.onerror = () => reject(new Error(isAr ? 'تعذر قراءة ملف الصورة.' : 'Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export const communityApi = {
  // Feed & Posts
  async getFeed(params: {
    mode?: CommunityFeedMode;
    author?: string;
    tag?: string;
    q?: string;
    mediaOnly?: boolean;
    limit?: number;
    cursor?: string | null;
    signal?: AbortSignal;
  } = {}): Promise<CommunityCursorPage<CommunityPost>> {
    const q = new URLSearchParams();
    if (params.mode) q.set('mode', params.mode);
    if (params.author) q.set('author', params.author);
    if (params.tag) q.set('tag', params.tag);
    if (params.q?.trim()) q.set('q', params.q.trim());
    if (params.mediaOnly) q.set('mediaOnly', '1');
    if (params.limit) q.set('limit', String(params.limit));
    if (params.cursor) q.set('cursor', params.cursor);
    const qs = q.toString();
    return communityFetch<CommunityCursorPage<CommunityPost>>(`/feed${qs ? `?${qs}` : ''}`, {
      signal: params.signal,
    });
  },

  async getBookmarks(limit = 12, cursor?: string | null): Promise<CommunityCursorPage<CommunityPost>> {
    const q = new URLSearchParams({ limit: String(limit) });
    if (cursor) q.set('cursor', cursor);
    return communityFetch<CommunityCursorPage<CommunityPost>>(`/bookmarks?${q.toString()}`);
  },

  async getSuggestedProfiles(limit = 6): Promise<{ items: CommunityProfile[] }> {
    return communityFetch<{ items: CommunityProfile[] }>(`/discover/suggested?limit=${limit}`);
  },

  async getTrendingHashtags(limit = 8): Promise<{ items: Array<{ tag: string; count: number }> }> {
    return communityFetch<{ items: Array<{ tag: string; count: number }> }>(`/discover/trending-tags?limit=${limit}`);
  },

  async getPost(slugOrId: string): Promise<{ post: CommunityPost }> {
    return communityFetch<{ post: CommunityPost }>(`/posts/${encodeURIComponent(slugOrId)}`);
  },

  async uploadImage(params: {
    dataUrl: string;
    folder: 'posts' | 'avatars' | 'covers';
  }): Promise<{
    url: string;
    thumbUrl: string | null;
    mimeType: 'image/webp';
    width: number;
    height: number;
    sizeBytes: number;
  }> {
    return communityFetch('/media/upload', {
      method: 'POST',
      body: params,
    });
  },

  async createPost(payload: {
    content: string;
    visibility: CommunityPostVisibility;
    images: CommunityPostImage[];
    poll?: { options: string[]; durationHours?: number } | null;
  }): Promise<{ post: CommunityPost }> {
    return communityFetch<{ post: CommunityPost }>('/posts', {
      method: 'POST',
      body: payload,
    });
  },

  async updatePost(
    postId: string,
    payload: { content?: string; visibility?: CommunityPostVisibility; images?: CommunityPostImage[] }
  ): Promise<{ post: CommunityPost }> {
    return communityFetch<{ post: CommunityPost }>(`/posts/${encodeURIComponent(postId)}`, {
      method: 'PUT',
      body: payload,
    });
  },

  async deletePost(postId: string): Promise<{ deleted: true; postId: string }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' });
  },

  async likePost(
    postId: string,
    reaction: CommunityReactionType = 'like'
  ): Promise<{
    postId: string;
    liked: boolean;
    myReaction: CommunityReactionType | null;
    likesCount: number;
    reactionCounts: Partial<Record<CommunityReactionType, number>>;
    topReactions: CommunityReactionType[];
  }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/like`, {
      method: 'POST',
      body: { reaction },
    });
  },

  async unlikePost(postId: string): Promise<{
    postId: string;
    liked: boolean;
    myReaction: null;
    likesCount: number;
    reactionCounts: Partial<Record<CommunityReactionType, number>>;
    topReactions: CommunityReactionType[];
  }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/like`, { method: 'DELETE' });
  },

  async bookmarkPost(postId: string): Promise<{ postId: string; saved: true }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/bookmark`, { method: 'POST' });
  },

  async unbookmarkPost(postId: string): Promise<{ postId: string; saved: false }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/bookmark`, { method: 'DELETE' });
  },

  async votePoll(postId: string, optionId: string): Promise<{ postId: string; poll: CommunityPoll }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/poll/vote`, {
      method: 'POST',
      body: { optionId },
    });
  },

  async sharePost(
    postId: string,
    channel: 'link' | 'native' | 'whatsapp' | 'x' | 'telegram' | 'copy' = 'copy'
  ): Promise<{ postId: string; canonicalPath: string; sharesCount: number; newlyCounted: boolean }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/share`, {
      method: 'POST',
      body: { channel },
    });
  },

  // Comments & Replies
  async getComments(
    postId: string,
    limit = 20,
    offset = 0
  ): Promise<{ items: CommunityComment[]; totalTopLevel: number; hasMore: boolean }> {
    return communityFetch(
      `/posts/${encodeURIComponent(postId)}/comments?limit=${limit}&offset=${offset}`
    );
  },

  async createComment(
    postId: string,
    content: string,
    parentCommentId?: string | null
  ): Promise<{ comment: CommunityComment; postCommentsCount: number }> {
    return communityFetch(`/posts/${encodeURIComponent(postId)}/comments`, {
      method: 'POST',
      body: { content, ...(parentCommentId ? { parentCommentId } : {}) },
    });
  },

  async updateComment(commentId: string, content: string): Promise<{ comment: CommunityComment }> {
    return communityFetch(`/comments/${encodeURIComponent(commentId)}`, {
      method: 'PUT',
      body: { content },
    });
  },

  async deleteComment(
    commentId: string
  ): Promise<{ deleted: true; commentId: string; postId: string; postCommentsCount: number }> {
    return communityFetch(`/comments/${encodeURIComponent(commentId)}`, { method: 'DELETE' });
  },

  async likeComment(commentId: string): Promise<{ commentId: string; liked: boolean; likesCount: number }> {
    return communityFetch(`/comments/${encodeURIComponent(commentId)}/like`, { method: 'POST' });
  },

  async unlikeComment(commentId: string): Promise<{ commentId: string; liked: boolean; likesCount: number }> {
    return communityFetch(`/comments/${encodeURIComponent(commentId)}/like`, { method: 'DELETE' });
  },

  // Profiles
  async getMyProfile(): Promise<{ profile: CommunityProfile }> {
    return communityFetch('/profiles/me');
  },

  async updateMyProfile(payload: {
    displayName?: string;
    username?: string;
    avatarUrl?: string | null;
    coverUrl?: string | null;
    country?: string | null;
    city?: string | null;
    bio?: string | null;
    isPublic?: boolean;
    dmPolicy?: CommunityDmPolicy;
  }): Promise<{ profile: CommunityProfile }> {
    return communityFetch('/profiles/me', {
      method: 'PUT',
      body: payload,
    });
  },

  async getProfileByUsername(username: string): Promise<{ profile: CommunityProfile }> {
    return communityFetch(`/profiles/${encodeURIComponent(username)}`);
  },

  async searchProfiles(q = '', limit = 20, offset = 0): Promise<CommunityPaginated<CommunityProfile>> {
    const params = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (q.trim()) params.set('q', q.trim());
    return communityFetch(`/profiles/search?${params.toString()}`);
  },

  // Independent System #1: Mutual Friends & Requests
  async getMyFriends(limit = 30, offset = 0): Promise<CommunityPaginated<CommunityProfile>> {
    return communityFetch(`/friends?limit=${limit}&offset=${offset}`);
  },

  async getProfileFriends(username: string, limit = 30, offset = 0): Promise<CommunityPaginated<CommunityProfile>> {
    return communityFetch(`/profiles/${encodeURIComponent(username)}/friends?limit=${limit}&offset=${offset}`);
  },

  async getIncomingRequests(limit = 30, offset = 0): Promise<CommunityPaginated<CommunityFriendRequest>> {
    return communityFetch(`/friends/requests/incoming?limit=${limit}&offset=${offset}`);
  },

  async getOutgoingRequests(limit = 30, offset = 0): Promise<CommunityPaginated<CommunityFriendRequest>> {
    return communityFetch(`/friends/requests/outgoing?limit=${limit}&offset=${offset}`);
  },

  async sendFriendRequest(targetUserId: string): Promise<{
    requestId: string;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch('/friends/requests', {
      method: 'POST',
      body: { targetUserId },
    });
  },

  async acceptFriendRequest(requestId: string): Promise<{
    requestId: string;
    friendUserId: string;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/friends/requests/${encodeURIComponent(requestId)}/accept`, {
      method: 'POST',
    });
  },

  async rejectFriendRequest(requestId: string): Promise<{
    requestId: string;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/friends/requests/${encodeURIComponent(requestId)}/reject`, {
      method: 'POST',
    });
  },

  async cancelFriendRequest(requestId: string): Promise<{
    requestId: string;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/friends/requests/${encodeURIComponent(requestId)}`, {
      method: 'DELETE',
    });
  },

  async removeFriend(targetUserId: string): Promise<{
    removed: true;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/friends/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
    });
  },

  // Independent System #2: One-Way Following
  async followUser(targetUserId: string): Promise<{
    following: true;
    targetFollowersCount: number;
    actorFollowingCount: number;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/follows/${encodeURIComponent(targetUserId)}`, {
      method: 'POST',
    });
  },

  async unfollowUser(targetUserId: string): Promise<{
    following: false;
    targetFollowersCount: number;
    actorFollowingCount: number;
    relationship: CommunityIndependentRelationship;
  }> {
    return communityFetch(`/follows/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
    });
  },

  async getProfileFollowers(username: string, limit = 30, offset = 0): Promise<CommunityPaginated<CommunityProfile>> {
    return communityFetch(`/profiles/${encodeURIComponent(username)}/followers?limit=${limit}&offset=${offset}`);
  },

  async getProfileFollowing(username: string, limit = 30, offset = 0): Promise<CommunityPaginated<CommunityProfile>> {
    return communityFetch(`/profiles/${encodeURIComponent(username)}/following?limit=${limit}&offset=${offset}`);
  },

  // Reports
  async submitReport(payload: {
    targetType: 'post' | 'comment' | 'profile';
    targetId: string;
    reason: string;
  }): Promise<{ reportId: string; status: 'open' }> {
    return communityFetch('/reports', {
      method: 'POST',
      body: payload,
    });
  },

  // Admin Moderation & DB Operations (Strict Server-Side requireAdmin RBAC)
  async adminGetReports(status?: 'open' | 'reviewed' | 'dismissed' | '', limit = 40, offset = 0): Promise<{
    items: Array<{
      id: string;
      reporterId: string;
      reporterUsername: string | null;
      targetType: 'post' | 'comment' | 'profile';
      targetId: string;
      reason: string;
      status: 'open' | 'reviewed' | 'dismissed';
      createdAt: string;
      targetPreview?: string | null;
      targetStatus?: string | null;
      targetSlug?: string | null;
      targetAuthorId?: string | null;
      targetAuthorUsername?: string | null;
      targetAuthorDisplayName?: string | null;
      targetAuthorSuspended?: boolean;
    }>;
    total: number;
  }> {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) qs.set('status', status);
    return communityFetch(`/admin/reports?${qs.toString()}`);
  },

  async adminGetPosts(params?: { status?: '' | 'active' | 'hidden'; q?: string; limit?: number; offset?: number }): Promise<{
    items: Array<CommunityPost & { authorSuspended?: boolean; reportsCount?: number }>;
    total: number;
  }> {
    const qs = new URLSearchParams();
    qs.set('limit', String(params?.limit || 30));
    qs.set('offset', String(params?.offset || 0));
    if (params?.status) qs.set('status', params.status);
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    return communityFetch(`/admin/posts?${qs.toString()}`);
  },

  async adminGetAuditLogs(limit = 50, offset = 0): Promise<{
    items: Array<{
      id: string;
      actorUserId: string;
      actorUsername: string | null;
      action: string;
      targetType: string;
      targetId: string;
      reason: string | null;
      createdAt: string;
    }>;
    total: number;
  }> {
    return communityFetch(`/admin/audit-logs?limit=${limit}&offset=${offset}`);
  },

  async adminModerate(payload: {
    action:
      | 'hide_post'
      | 'restore_post'
      | 'delete_post'
      | 'hide_comment'
      | 'delete_comment'
      | 'suspend_user'
      | 'unsuspend_user'
      | 'review_report'
      | 'dismiss_report';
    targetId: string;
    reason?: string;
  }): Promise<{ success: true; action: string; targetId: string }> {
    return communityFetch('/admin/moderate', {
      method: 'POST',
      body: payload,
    });
  },

  async adminGetMembers(params?: {
    q?: string;
    filter?: '' | 'verified' | 'unverified' | 'suspended';
    limit?: number;
    offset?: number;
  }): Promise<{ items: CommunityAdminMember[]; total: number }> {
    const qs = new URLSearchParams();
    qs.set('limit', String(params?.limit || 30));
    qs.set('offset', String(params?.offset || 0));
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    if (params?.filter) qs.set('filter', params.filter);
    return communityFetch(`/admin/members?${qs.toString()}`);
  },

  async adminSetMemberVerification(
    userId: string,
    verified: boolean,
    reason?: string
  ): Promise<{ success: true; profile: CommunityProfile }> {
    return communityFetch(`/admin/members/${encodeURIComponent(userId)}/verify`, {
      method: 'POST',
      body: { verified, ...(reason ? { reason } : {}) },
    });
  },

  async adminGetHealth(): Promise<{ health: any }> {
    return communityFetch('/admin/health');
  },

  async adminListBackups(): Promise<{ backups: any[] }> {
    return communityFetch('/admin/backups');
  },

  async adminCreateBackup(): Promise<any> {
    return communityFetch('/admin/backups', { method: 'POST' });
  },

  // ============================================================================
  // PHASE 4: BLOCKING & DIRECT MESSAGES (PRIVATE, ENCRYPTED, REAL-TIME SSE)
  // ============================================================================

  async getBlockedUsers(): Promise<{ items: CommunityBlockedUser[] }> {
    return communityFetch('/blocks');
  },

  async blockUser(targetUserId: string): Promise<{ blocked: true; targetUserId: string }> {
    return communityFetch(`/blocks/${encodeURIComponent(targetUserId)}`, { method: 'POST' });
  },

  async unblockUser(targetUserId: string): Promise<{ blocked: false; targetUserId: string }> {
    return communityFetch(`/blocks/${encodeURIComponent(targetUserId)}`, { method: 'DELETE' });
  },

  async getDmUnreadSummary(): Promise<CommunityDmUnreadSummary> {
    return communityFetch('/dm/unread');
  },

  async updateDmPolicy(dmPolicy: CommunityDmPolicy): Promise<{ dmPolicy: CommunityDmPolicy }> {
    return communityFetch('/dm/policy', {
      method: 'PUT',
      body: { dmPolicy },
    });
  },

  async getDmConversations(params?: {
    box?: CommunityDmBox;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    items: CommunityDmConversation[];
    total: number;
    summary: CommunityDmUnreadSummary;
    hasMore: boolean;
  }> {
    const qs = new URLSearchParams();
    qs.set('box', params?.box === 'requests' ? 'requests' : 'inbox');
    qs.set('limit', String(params?.limit || 30));
    qs.set('offset', String(params?.offset || 0));
    if (params?.q?.trim()) qs.set('q', params.q.trim());
    return communityFetch(`/dm/conversations?${qs.toString()}`);
  },

  async startDmConversation(targetUserId: string): Promise<{
    conversation: CommunityDmConversation;
    isNew: boolean;
  }> {
    return communityFetch('/dm/conversations', {
      method: 'POST',
      body: { targetUserId },
    });
  },

  async getDmMessages(
    conversationId: string,
    limit = 40,
    cursor?: string | null
  ): Promise<{
    conversation: CommunityDmConversation;
    items: CommunityDmMessage[];
    nextCursor: string | null;
    hasMore: boolean;
  }> {
    const qs = new URLSearchParams({ limit: String(limit) });
    if (cursor) qs.set('cursor', cursor);
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/messages?${qs.toString()}`);
  },

  async sendDmMessage(
    conversationId: string,
    payload: { content?: string; mediaId?: string | null }
  ): Promise<{ message: CommunityDmMessage; conversation: CommunityDmConversation }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body: payload,
    });
  },

  async markDmRead(conversationId: string): Promise<{
    conversationId: string;
    lastReadMessageId: string | null;
    unreadCount: 0;
  }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/read`, {
      method: 'POST',
    });
  },

  async acceptDmRequest(conversationId: string): Promise<{ conversation: CommunityDmConversation }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/accept`, {
      method: 'POST',
    });
  },

  async declineDmRequest(conversationId: string): Promise<{ declined: true; conversationId: string }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/decline`, {
      method: 'POST',
    });
  },

  async setDmMute(conversationId: string, muted: boolean): Promise<{ conversationId: string; isMuted: boolean }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/mute`, {
      method: 'POST',
      body: { muted },
    });
  },

  async sendDmTyping(conversationId: string): Promise<{ ok: true }> {
    return communityFetch(`/dm/conversations/${encodeURIComponent(conversationId)}/typing`, {
      method: 'POST',
    });
  },

  async deleteDmMessage(messageId: string): Promise<{ deleted: true; messageId: string; conversationId: string }> {
    return communityFetch(`/dm/messages/${encodeURIComponent(messageId)}`, {
      method: 'DELETE',
    });
  },

  async uploadDmImage(dataUrl: string): Promise<{
    success: true;
    mediaId: string;
    mimeType: 'image/webp';
    width: number;
    height: number;
    sizeBytes: number;
  }> {
    return communityFetch('/dm/media/upload', {
      method: 'POST',
      body: { dataUrl },
    });
  },

  async fetchDmMediaBlobUrl(mediaId: string): Promise<string> {
    const res = await fetch(`${resolveApiBase()}/dm/media/${encodeURIComponent(mediaId)}`, {
      method: 'GET',
      headers: getAuthHeaders(),
      credentials: 'same-origin',
    });
    if (!res.ok) {
      throw new CommunityApiError('تعذر تحميل الصورة الخاصة.', res.status, 'DM_MEDIA_FETCH_FAILED');
    }
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  /**
   * Authenticated SSE subscription using fetch() + ReadableStream (keeps Bearer tokens out of URLs).
   * Returns a cleanup function that closes the stream and cancels reconnect timers.
   */
  subscribeDmStream(onEvent: (ev: CommunityDmStreamEvent) => void): () => void {
    let closed = false;
    let controller: AbortController | null = null;
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

    const connect = async () => {
      if (closed) return;
      const headers = getAuthHeaders();
      if (!headers.Authorization) return;

      controller = new AbortController();
      try {
        const res = await fetch(`${resolveApiBase()}/dm/stream`, {
          method: 'GET',
          headers: {
            ...headers,
            Accept: 'text/event-stream',
          },
          credentials: 'same-origin',
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`SSE status ${res.status}`);
        }

        attempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';
        let currentEvent = 'message';

        while (!closed) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? '';

          for (const line of lines) {
            if (!line) {
              currentEvent = 'message';
              continue;
            }
            if (line.startsWith(':')) continue;
            if (line.startsWith('event:')) {
              currentEvent = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              const rawData = line.slice(5).trim();
              try {
                onEvent({ event: currentEvent, data: JSON.parse(rawData) });
              } catch {
                onEvent({ event: currentEvent, data: rawData });
              }
            }
          }
        }
      } catch {
        // Reconnect with bounded backoff unless unmounted
      }

      if (!closed) {
        attempt = Math.min(attempt + 1, 5);
        const delayMs = Math.min(20_000, 1500 * Math.pow(2, attempt - 1));
        retryTimer = setTimeout(() => {
          void connect();
        }, delayMs);
      }
    };

    void connect();

    return () => {
      closed = true;
      if (retryTimer) clearTimeout(retryTimer);
      try {
        controller?.abort();
      } catch {
        // ignore
      }
    };
  },

  async submitDmReport(payload: {
    conversationId: string;
    messageId?: string | null;
    reason: string;
  }): Promise<{ reportId: string; status: 'open' }> {
    return communityFetch('/dm/reports', {
      method: 'POST',
      body: payload,
    });
  },

  async adminGetDmReports(
    status?: 'open' | 'reviewed' | 'dismissed' | '',
    limit = 40,
    offset = 0
  ): Promise<{ items: CommunityDmReport[]; total: number }> {
    const qs = new URLSearchParams({ limit: String(limit), offset: String(offset) });
    if (status) qs.set('status', status);
    return communityFetch(`/admin/dm-reports?${qs.toString()}`);
  },

  async adminResolveDmReport(
    reportId: string,
    payload: { resolution: 'reviewed' | 'dismissed'; suspendReportedUser?: boolean; reason?: string }
  ): Promise<{ success: true; reportId: string; status: 'reviewed' | 'dismissed' }> {
    return communityFetch(`/admin/dm-reports/${encodeURIComponent(reportId)}/resolve`, {
      method: 'POST',
      body: payload,
    });
  },
};
