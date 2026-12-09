export type CommunityPostVisibility = 'public' | 'friends' | 'only_me';
export type CommunityEntityStatus = 'active' | 'hidden' | 'deleted';
export type CommunityFriendRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';
export type CommunityFeedMode = 'all' | 'connections' | 'mine' | 'saved';
export type CommunityShareChannel = 'link' | 'native' | 'whatsapp' | 'x' | 'telegram' | 'copy';
export type CommunityUploadFolder = 'posts' | 'avatars' | 'covers';
export type CommunityReactionType = 'like' | 'haha' | 'wow' | 'fire' | 'clap';
export type CommunityVerificationSource = 'admin' | 'premium';
export type CommunityDmPolicy = 'requests' | 'friends_only' | 'none';
export type CommunityDmParticipantState = 'accepted' | 'request_pending' | 'declined';
export type CommunityDmBox = 'inbox' | 'requests';

export type CommunityFriendshipRelationStatus =
  | 'self'
  | 'none'
  | 'friends'
  | 'outgoing_pending'
  | 'incoming_pending';

export interface CommunityIndependentRelationshipState {
  friendship: {
    status: CommunityFriendshipRelationStatus;
    requestId: string | null;
    friendsSince: string | null;
  };
  following: {
    isFollowing: boolean;
    isFollowedBy: boolean;
    followedAt: string | null;
  };
}

export interface CommunityProfilePublicDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  country: string | null;
  city: string | null;
  bio: string | null;
  roleBadge: string | null;
  isVerified: boolean;
  verificationSource: CommunityVerificationSource | null;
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
  relationship?: CommunityIndependentRelationshipState;
}

export interface CommunityFriendRequestDto {
  id: string;
  senderId: string;
  receiverId: string;
  status: CommunityFriendRequestStatus;
  createdAt: string;
  respondedAt: string | null;
  user: CommunityProfilePublicDto;
}

export interface CommunityPostImageDto {
  id: string;
  url: string;
  thumbUrl: string | null;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';
  altText: string | null;
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
  sortOrder: number;
}

export interface CommunityPollOptionDto {
  id: string;
  text: string;
  votesCount: number;
  sortOrder: number;
}

export interface CommunityPollDto {
  id: string;
  postId: string;
  totalVotes: number;
  myVoteOptionId: string | null;
  expiresAt: string | null;
  isExpired: boolean;
  options: CommunityPollOptionDto[];
}

export interface CommunityReplyPreviewAuthorDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CommunityPostDto {
  id: string;
  slug: string;
  canonicalPath: string;
  authorId: string;
  author: CommunityProfilePublicDto;
  content: string;
  hashtags: string[];
  visibility: CommunityPostVisibility;
  status: CommunityEntityStatus;
  images: CommunityPostImageDto[];
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  likedByMe: boolean;
  myReaction: CommunityReactionType | null;
  reactionCounts: Partial<Record<CommunityReactionType, number>>;
  topReactions: CommunityReactionType[];
  savedByMe: boolean;
  poll: CommunityPollDto | null;
  replyPreviewAuthors: CommunityReplyPreviewAuthorDto[];
  canEdit: boolean;
  canDelete: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CommunityAdminMemberDto {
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

export interface CommunityCommentDto {
  id: string;
  postId: string;
  authorId: string;
  author: CommunityProfilePublicDto;
  parentCommentId: string | null;
  content: string;
  status: CommunityEntityStatus;
  likesCount: number;
  repliesCount: number;
  likedByMe: boolean;
  canEdit: boolean;
  canDelete: boolean;
  replies: CommunityCommentDto[];
  createdAt: string;
  updatedAt: string;
}

export interface CommunityReportDto {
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
}

export interface CommunityModerationLogDto {
  id: string;
  actorUserId: string;
  actorUsername: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  createdAt: string;
}

export interface CommunityAdminPostDto extends CommunityPostDto {
  authorSuspended: boolean;
  reportsCount: number;
}

export interface CommunityMediaUploadResult {
  success: true;
  url: string;
  thumbUrl: string | null;
  mimeType: 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
  folder: CommunityUploadFolder;
}

export interface CommunityPaginatedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface CommunityCursorPaginatedResult<T> {
  items: T[];
  limit: number;
  nextCursor: string | null;
  hasMore: boolean;
}

export type CommunityNotificationKind =
  | 'COMMUNITY_FRIEND_REQUEST'
  | 'COMMUNITY_FRIEND_ACCEPTED'
  | 'COMMUNITY_NEW_FOLLOWER'
  | 'COMMUNITY_POST_LIKE'
  | 'COMMUNITY_POST_COMMENT'
  | 'COMMUNITY_COMMENT_REPLY'
  | 'COMMUNITY_DM_MESSAGE'
  | 'COMMUNITY_DM_REQUEST'
  | 'COMMUNITY_DM_REQUEST_ACCEPTED';

export interface CommunityDmMediaUploadResult {
  success: true;
  mediaId: string;
  mimeType: 'image/webp';
  width: number;
  height: number;
  sizeBytes: number;
}

export interface CommunityDmMessageMediaDto {
  mediaId: string;
  mimeType: 'image/webp';
  width: number | null;
  height: number | null;
  sizeBytes: number | null;
}

export interface CommunityDmMessageDto {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  media: CommunityDmMessageMediaDto | null;
  status: 'active' | 'deleted';
  createdAt: string;
  deletedAt: string | null;
  isOwn: boolean;
}

export interface CommunityDmConversationDto {
  id: string;
  peer: CommunityProfilePublicDto;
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

export interface CommunityDmUnreadSummaryDto {
  inboxUnread: number;
  requestsCount: number;
  totalBadge: number;
}

export interface CommunityBlockedUserDto {
  userId: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  isVerified: boolean;
  verificationSource: CommunityVerificationSource | null;
  blockedAt: string;
}

export interface CommunityDmReportDto {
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

export interface CommunityNotificationEvent {
  type: CommunityNotificationKind;
  recipientUserId: string;
  actorUserId: string;
  titleAr: string;
  bodyAr: string;
  titleEn: string;
  bodyEn: string;
  link: string;
  dedupeKey: string;
  dedupeWindowMin?: number;
}

export interface CommunityDbHealthReport {
  ok: boolean;
  journalMode: string;
  foreignKeys: boolean;
  integrityCheck: string;
  schemaVersion: number;
  dbPath: string;
  backupDir: string;
  dbSizeBytes: number;
  walSizeBytes: number;
  counts: {
    profiles: number;
    friendships: number;
    pendingFriendRequests: number;
    follows: number;
    posts: number;
    comments: number;
  };
}

export interface CommunityBackupResult {
  success: true;
  backupPath: string;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  integrityCheck: 'ok';
  createdAt: string;
}

export interface CommunityBackupEntry {
  fileName: string;
  backupPath: string;
  sizeBytes: number;
  createdAt: string;
}

export class CommunityError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = 'COMMUNITY_ERROR') {
    super(message);
    this.name = 'CommunityError';
    this.statusCode = statusCode;
    this.code = code;
  }
}
