import React, { useEffect, useRef, useState } from 'react';
import {
  MoreHorizontal,
  Edit3,
  Trash2,
  Flag,
  Send,
  Loader2,
  Check,
  X,
  Lock,
  Users,
  Globe,
  Link2,
} from 'lucide-react';
import {
  communityApi,
  type CommunityComment,
  type CommunityPost,
  type CommunityPostVisibility,
  type CommunityReactionType,
} from '../../services/communityService';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';
import { SafeAvatar } from './SafeAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { PhotoLightbox } from './PhotoLightbox';

export interface PostCardProps {
  post: CommunityPost;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  defaultCommentsOpen?: boolean;
  onRequireAuth: () => void;
  onNavigateProfile: (username: string) => void;
  onNavigatePost: (slug: string) => void;
  onSelectHashtag?: (tag: string) => void;
  onPostUpdated: (updated: CommunityPost) => void;
  onPostDeleted: (postId: string) => void;
  onAuthorFollowed?: (authorId: string) => void;
  onToast?: (msg: string) => void;
}

const REACTIONS: Array<{
  id: CommunityReactionType;
  emoji: string;
  labelAr: string;
  labelEn: string;
  color: string;
}> = [
  { id: 'like', emoji: '❤️', labelAr: 'أحببته', labelEn: 'Love', color: '#FF3040' },
  { id: 'haha', emoji: '😂', labelAr: 'أضحكني', labelEn: 'Haha', color: '#F59E0B' },
  { id: 'wow', emoji: '😮', labelAr: 'واو', labelEn: 'Wow', color: '#38BDF8' },
  { id: 'fire', emoji: '🔥', labelAr: 'رائع', labelEn: 'Fire', color: '#FB923C' },
  { id: 'clap', emoji: '👏', labelAr: 'أحسنت', labelEn: 'Clap', color: '#10B981' },
];

const REACTION_EMOJI_MAP: Record<CommunityReactionType, string> = {
  like: '❤️',
  haha: '😂',
  wow: '😮',
  fire: '🔥',
  clap: '👏',
};

function formatCompactTime(iso: string, isAr: boolean): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 1000));
  if (!Number.isFinite(diffSec) || diffSec < 60) return isAr ? 'الآن' : 'now';
  const min = Math.floor(diffSec / 60);
  if (min < 60) return isAr ? `${min} د` : `${min}m`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return isAr ? `${hrs} س` : `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return isAr ? `${days} ي` : `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return isAr ? `${weeks} أ` : `${weeks}w`;
  return new Date(iso).toLocaleDateString(isAr ? 'ar-EG-u-nu-latn' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatPollRemaining(expiresAt: string | null, isExpired: boolean, isAr: boolean): string {
  if (isExpired) return isAr ? 'انتهى التصويت' : 'Poll ended';
  if (!expiresAt) return isAr ? 'استطلاع مفتوح' : 'Open poll';
  const remHrs = Math.max(1, Math.ceil((Date.parse(expiresAt) - Date.now()) / (3600 * 1000)));
  if (!Number.isFinite(remHrs)) return isAr ? 'استطلاع مفتوح' : 'Open poll';
  if (remHrs < 24) return isAr ? `ينتهي خلال ${remHrs} ساعة` : `${remHrs}h left`;
  const days = Math.ceil(remHrs / 24);
  return isAr ? `ينتهي خلال ${days} أيام` : `${days}d left`;
}

function resolvePostImgSrc(rawUrl: string): string {
  if (!rawUrl) return '';
  return /^\/uploads\//.test(rawUrl.trim()) ? resolveApiUrl(rawUrl.trim()) : rawUrl.trim();
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  isLoggedIn,
  language,
  defaultCommentsOpen = false,
  onRequireAuth,
  onNavigateProfile,
  onNavigatePost,
  onSelectHashtag,
  onPostUpdated,
  onPostDeleted,
  onAuthorFollowed,
  onToast,
}) => {
  const isAr = language === 'ar';

  // Menus & modals
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editVisibility, setEditVisibility] = useState<CommunityPostVisibility>(post.visibility);
  const [editSaving, setEditSaving] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  // Interactions
  const [reactDockOpen, setReactDockOpen] = useState(false);
  const [heartBurstIdx, setHeartBurstIdx] = useState<number | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [quickFollowBusy, setQuickFollowBusy] = useState(false);
  const [pollBusy, setPollBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Comments & 2-level nested replies
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [replyingTo, setReplyingTo] = useState<{ id: string; authorName: string } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replySubmitting, setReplySubmitting] = useState(false);

  const holdTimerRef = useRef<number | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setEditContent(post.content);
    setEditVisibility(post.visibility);
  }, [post.content, post.visibility]);

  useEffect(() => {
    if (!menuOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpen]);

  const loadComments = async () => {
    setCommentsLoading(true);
    try {
      const res = await communityApi.getComments(post.id, 30, 0);
      setComments(res.items || []);
      setCommentsLoaded(true);
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تحميل الردود.' : 'Failed to load replies.'));
    } finally {
      setCommentsLoading(false);
    }
  };

  useEffect(() => {
    if (defaultCommentsOpen && !commentsLoaded) {
      void loadComments();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultCommentsOpen, post.id]);

  const currentReaction: CommunityReactionType | null =
    post.myReaction !== undefined ? post.myReaction : post.likedByMe ? 'like' : null;
  const activeReactionMeta = REACTIONS.find((r) => r.id === currentReaction) || null;
  const isSelfAuthor = post.author.relationship?.friendship.status === 'self';
  const isFollowingAuthor = Boolean(post.author.relationship?.following.isFollowing);
  const showQuickFollowPlus = !isSelfAuthor && !isFollowingAuthor;

  const applyReaction = async (reaction: CommunityReactionType | null) => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    setReactDockOpen(false);
    const prev = post;
    const wasLiked = currentReaction !== null;
    const nextLiked = reaction !== null;
    const delta = nextLiked ? (wasLiked ? 0 : 1) : wasLiked ? -1 : 0;

    // Optimistic UI update (<16ms)
    const optimisticTop = nextLiked
      ? Array.from(new Set<CommunityReactionType>([reaction, ...(post.topReactions || [])])).slice(0, 3)
      : post.topReactions || [];

    onPostUpdated({
      ...post,
      likedByMe: nextLiked,
      myReaction: reaction,
      likesCount: Math.max(0, post.likesCount + delta),
      topReactions: optimisticTop,
    });

    try {
      const res = nextLiked
        ? await communityApi.likePost(post.id, reaction)
        : await communityApi.unlikePost(post.id);
      onPostUpdated({
        ...post,
        likedByMe: res.liked,
        myReaction: res.myReaction,
        likesCount: res.likesCount,
        reactionCounts: res.reactionCounts,
        topReactions: res.topReactions,
      });
    } catch (err: any) {
      onPostUpdated(prev);
      setActionError(err?.message || (isAr ? 'تعذر حفظ التفاعل.' : 'Failed to save reaction.'));
    }
  };

  const handleHeartTap = () => {
    if (currentReaction) {
      void applyReaction(null);
    } else {
      void applyReaction('like');
    }
  };

  const handleDoubleTapPhoto = (idx: number) => {
    if (clickTimerRef.current) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    setHeartBurstIdx(idx);
    window.setTimeout(() => setHeartBurstIdx((cur) => (cur === idx ? null : cur)), 760);
    if (!currentReaction) {
      void applyReaction('like');
    }
  };

  const handleSingleTapPhoto = (idx: number, detail: number) => {
    if (detail >= 2) return;
    if (clickTimerRef.current) window.clearTimeout(clickTimerRef.current);
    clickTimerRef.current = window.setTimeout(() => {
      setLightboxIdx(idx);
      clickTimerRef.current = null;
    }, 210);
  };

  const handleQuickFollow = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (quickFollowBusy) return;
    setQuickFollowBusy(true);
    try {
      const res = await communityApi.followUser(post.author.userId);
      onPostUpdated({
        ...post,
        author: {
          ...post.author,
          followersCount: res.targetFollowersCount,
          relationship: res.relationship,
        },
      });
      onAuthorFollowed?.(post.author.userId);
      onToast?.(isAr ? `بدأت متابعة ${post.author.displayName}` : `Following ${post.author.displayName}`);
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تنفيذ المتابعة.' : 'Failed to follow.'));
    } finally {
      setQuickFollowBusy(false);
    }
  };

  const handleToggleBookmark = async () => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    const prev = post;
    const nextSaved = !post.savedByMe;
    onPostUpdated({ ...post, savedByMe: nextSaved });
    onToast?.(
      nextSaved
        ? isAr
          ? 'تم الحفظ في المحفوظات'
          : 'Saved to bookmarks'
        : isAr
          ? 'تمت الإزالة من المحفوظات'
          : 'Removed from bookmarks'
    );
    try {
      if (nextSaved) await communityApi.bookmarkPost(post.id);
      else await communityApi.unbookmarkPost(post.id);
    } catch {
      onPostUpdated(prev);
    }
  };

  const handleVotePoll = async (optionId: string) => {
    if (!post.poll || post.poll.myVoteOptionId || post.poll.isExpired || pollBusy) return;
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    setPollBusy(true);
    const prev = post;
    // Optimistic poll vote
    onPostUpdated({
      ...post,
      poll: {
        ...post.poll,
        myVoteOptionId: optionId,
        totalVotes: post.poll.totalVotes + 1,
        options: post.poll.options.map((o) =>
          o.id === optionId ? { ...o, votesCount: o.votesCount + 1 } : o
        ),
      },
    });
    try {
      const res = await communityApi.votePoll(post.id, optionId);
      onPostUpdated({ ...post, poll: res.poll });
    } catch (err: any) {
      onPostUpdated(prev);
      setActionError(err?.message || (isAr ? 'تعذر تسجيل صوتك.' : 'Failed to cast vote.'));
    } finally {
      setPollBusy(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/community/post/${encodeURIComponent(post.slug)}`;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      onToast?.(isAr ? 'تم نسخ رابط المنشور' : 'Post link copied');
    } catch {
      // ignore clipboard errors
    }
    try {
      const res = await communityApi.sharePost(post.id, 'copy');
      onPostUpdated({ ...post, sharesCount: res.sharesCount });
    } catch {
      // non-fatal
    }
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim() && post.images.length === 0 && !post.poll) return;
    setEditSaving(true);
    setActionError(null);
    try {
      const res = await communityApi.updatePost(post.id, {
        content: editContent.trim(),
        visibility: editVisibility,
      });
      onPostUpdated(res.post);
      setEditing(false);
      onToast?.(isAr ? 'تم حفظ التعديلات' : 'Post updated');
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تعديل المنشور.' : 'Failed to update post.'));
    } finally {
      setEditSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleteBusy(true);
    try {
      await communityApi.deletePost(post.id);
      onPostDeleted(post.id);
      onToast?.(isAr ? 'تم حذف المنشور' : 'Post deleted');
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر حذف المنشور.' : 'Failed to delete post.'));
      setDeleteBusy(false);
    }
  };

  const handleReportSubmit = async () => {
    if (!reportReason.trim()) return;
    setReportBusy(true);
    try {
      await communityApi.submitReport({
        targetType: 'post',
        targetId: post.id,
        reason: reportReason.trim(),
      });
      setReportOpen(false);
      setReportReason('');
      onToast?.(isAr ? 'تم إرسال البلاغ للمراجعة' : 'Report submitted');
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر إرسال البلاغ.' : 'Failed to submit report.'));
    } finally {
      setReportBusy(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (!newComment.trim() || commentSubmitting) return;
    setCommentSubmitting(true);
    try {
      const res = await communityApi.createComment(post.id, newComment.trim(), null);
      setComments((prev) => [...prev, res.comment]);
      setNewComment('');
      onPostUpdated({ ...post, commentsCount: res.postCommentsCount });
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر إضافة الرد.' : 'Failed to add reply.'));
    } finally {
      setCommentSubmitting(false);
    }
  };

  const handleAddNestedReply = async (parentId: string) => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (!replyText.trim() || replySubmitting) return;
    setReplySubmitting(true);
    try {
      const res = await communityApi.createComment(post.id, replyText.trim(), parentId);
      setComments((prev) =>
        prev.map((c) =>
          c.id === parentId
            ? { ...c, repliesCount: c.repliesCount + 1, replies: [...(c.replies || []), res.comment] }
            : c
        )
      );
      setReplyText('');
      setReplyingTo(null);
      onPostUpdated({ ...post, commentsCount: res.postCommentsCount });
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر إرسال الرد.' : 'Failed to send reply.'));
    } finally {
      setReplySubmitting(false);
    }
  };

  const handleToggleCommentLike = async (comment: CommunityComment, parentId: string | null) => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    try {
      const res = comment.likedByMe
        ? await communityApi.unlikeComment(comment.id)
        : await communityApi.likeComment(comment.id);
      setComments((prev) =>
        prev.map((top) => {
          if (!parentId && top.id === comment.id) {
            return { ...top, likedByMe: res.liked, likesCount: res.likesCount };
          }
          if (parentId && top.id === parentId) {
            return {
              ...top,
              replies: (top.replies || []).map((r) =>
                r.id === comment.id ? { ...r, likedByMe: res.liked, likesCount: res.likesCount } : r
              ),
            };
          }
          return top;
        })
      );
    } catch {
      // ignore
    }
  };

  const handleDeleteComment = async (commentId: string, parentId: string | null) => {
    try {
      const res = await communityApi.deleteComment(commentId);
      setComments((prev) => {
        if (!parentId) return prev.filter((c) => c.id !== commentId);
        return prev.map((c) =>
          c.id === parentId
            ? {
                ...c,
                repliesCount: Math.max(0, c.repliesCount - 1),
                replies: (c.replies || []).filter((r) => r.id !== commentId),
              }
            : c
        );
      });
      onPostUpdated({ ...post, commentsCount: res.postCommentsCount });
    } catch {
      // ignore
    }
  };

  const renderContentWithHashtags = (raw: string) => {
    if (!raw) return null;
    const parts = raw.split(/(#[\u0621-\u064A\u0660-\u0669a-zA-Z0-9_]{2,32})/g);
    return parts.map((part, idx) => {
      if (part.startsWith('#') && part.length >= 3) {
        const cleanTag = part.slice(1);
        return (
          <button
            key={idx}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelectHashtag?.(cleanTag);
            }}
            className="font-medium hover:underline cursor-pointer inline"
            style={{ color: 'var(--comm-blue)' }}
          >
            {part}
          </button>
        );
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  const hasRepliesSpine = post.commentsCount > 0 || (post.replyPreviewAuthors && post.replyPreviewAuthors.length > 0);
  const topReactionEmojis = (post.topReactions && post.topReactions.length > 0
    ? post.topReactions
    : post.likesCount > 0
      ? (['like'] as CommunityReactionType[])
      : []
  ).map((rt) => REACTION_EMOJI_MAP[rt]);

  const lightboxImages = post.images.map((im) => ({
    url: resolvePostImgSrc(im.url),
    alt: im.altText,
  }));

  return (
    <article
      data-testid={`community-post-${post.id}`}
      className="px-4 py-3.5 transition-colors"
      style={{ borderBottom: '1px solid var(--comm-line)' }}
    >
      <div className="flex gap-3 items-stretch">
        {/* Authentic Threads Vertical Spine Column */}
        <div className="w-10 shrink-0 flex flex-col items-center">
          <div className="relative w-10 h-10">
            <button
              type="button"
              onClick={() => onNavigateProfile(post.author.username)}
              className="w-10 h-10 rounded-full block cursor-pointer"
            >
              <SafeAvatar url={post.author.avatarUrl} name={post.author.displayName} size="md" />
            </button>

            {showQuickFollowPlus && (
              <button
                type="button"
                disabled={quickFollowBusy}
                data-testid={`quick-follow-${post.id}`}
                data-preserve-dark="true"
                onClick={handleQuickFollow}
                title={isAr ? `متابعة ${post.author.displayName}` : `Follow ${post.author.displayName}`}
                className="gp-comm-btn-primary absolute -bottom-0.5 -left-0.5 w-[18px] h-[18px] rounded-full flex items-center justify-center text-[13px] font-bold leading-none transition-transform hover:scale-110 cursor-pointer"
                style={{ border: '2px solid var(--comm-column)' }}
              >
                +
              </button>
            )}
          </div>

          {hasRepliesSpine && (
            <>
              <div
                className="w-[2px] flex-1 min-h-[18px] my-1.5 rounded-full"
                style={{ background: 'var(--comm-spine)' }}
              />
              <button
                type="button"
                onClick={() => {
                  const next = !commentsOpen;
                  setCommentsOpen(next);
                  if (next && !commentsLoaded) void loadComments();
                }}
                className="flex items-center justify-center cursor-pointer"
                title={isAr ? 'عرض الردود' : 'View replies'}
              >
                {post.replyPreviewAuthors && post.replyPreviewAuthors.length > 0 ? (
                  <div className="flex items-center">
                    {post.replyPreviewAuthors.slice(0, 2).map((ra, idx) => (
                      <div
                        key={ra.userId}
                        className={idx > 0 ? (isAr ? '-mr-1.5' : '-ml-1.5') : ''}
                        style={{
                          borderRadius: '999px',
                          border: '2px solid var(--comm-column)',
                        }}
                      >
                        <SafeAvatar url={ra.avatarUrl} name={ra.displayName} size="xs" />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    className="w-2 h-2 rounded-full"
                    style={{ background: 'var(--comm-spine)' }}
                  />
                )}
              </button>
            </>
          )}
        </div>

        {/* Main Post Body Column */}
        <div className="flex-1 min-w-0">
          {/* Author Header Row */}
          <div className="flex items-center justify-between gap-2 leading-tight">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => onNavigateProfile(post.author.username)}
                className="text-[14.5px] font-bold truncate hover:underline cursor-pointer"
                style={{ color: 'var(--comm-ink)' }}
              >
                {post.author.displayName}
              </button>

              <VerifiedBadge
                isVerified={post.author.isVerified}
                verificationSource={post.author.verificationSource}
                displayName={post.author.displayName}
                avatarUrl={post.author.avatarUrl}
                language={language}
                size={15}
              />

              <button
                type="button"
                onClick={() => onNavigatePost(post.slug)}
                className="text-[12.5px] shrink-0 ms-1 hover:underline cursor-pointer gp-comm-num"
                style={{ color: 'var(--comm-muted)' }}
              >
                {formatCompactTime(post.createdAt, isAr)}
              </button>

              {post.visibility !== 'public' && (
                <span
                  className="inline-flex items-center ms-0.5"
                  style={{ color: 'var(--comm-muted)' }}
                  title={post.visibility === 'friends' ? (isAr ? 'الأصدقاء فقط' : 'Friends only') : isAr ? 'أنا فقط' : 'Only me'}
                >
                  {post.visibility === 'friends' ? (
                    <Users className="w-3 h-3" />
                  ) : (
                    <Lock className="w-3 h-3" />
                  )}
                </span>
              )}
            </div>

            {/* Subtle 3-dot Menu */}
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                className="w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer"
                style={{ color: 'var(--comm-muted)' }}
                aria-label="More options"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  className="absolute left-0 top-full mt-1 w-44 rounded-2xl py-1.5 z-30 gp-comm-dock-pop"
                  style={{
                    background: 'var(--comm-elevated)',
                    boxShadow: 'var(--comm-pop-shadow)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      void handleShare();
                    }}
                    className="w-full px-3.5 py-2 text-xs font-semibold flex items-center gap-2 transition hover:opacity-80 cursor-pointer"
                    style={{ color: 'var(--comm-ink)' }}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>{isAr ? 'نسخ رابط المنشور' : 'Copy post link'}</span>
                  </button>

                  {post.canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setEditing(true);
                      }}
                      className="w-full px-3.5 py-2 text-xs font-semibold flex items-center gap-2 transition hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--comm-ink)' }}
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تعديل المنشور' : 'Edit post'}</span>
                    </button>
                  )}

                  {post.canDelete && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setDeleteConfirm(true);
                      }}
                      className="w-full px-3.5 py-2 text-xs font-semibold flex items-center gap-2 text-rose-400 transition hover:opacity-80 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'حذف المنشور' : 'Delete post'}</span>
                    </button>
                  )}

                  {!post.canDelete && isLoggedIn && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        setReportOpen(true);
                      }}
                      className="w-full px-3.5 py-2 text-xs font-semibold flex items-center gap-2 text-rose-400 transition hover:opacity-80 cursor-pointer"
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{isAr ? 'إبلاغ عن مخالفة' : 'Report post'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Edit Mode OR Clean Threads Post Body */}
          {editing ? (
            <div
              className="mt-2 rounded-2xl p-3 space-y-2.5"
              style={{ background: 'var(--comm-elevated)', border: '1px solid var(--comm-line-strong)' }}
            >
              <textarea
                value={editContent}
                onChange={(e) => setEditContent(e.target.value.slice(0, 3000))}
                rows={3}
                className="w-full bg-transparent text-[14.5px] leading-relaxed outline-none resize-none"
                style={{ color: 'var(--comm-ink)' }}
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={editVisibility}
                  onChange={(e) => setEditVisibility(e.target.value as CommunityPostVisibility)}
                  className="rounded-full px-2.5 py-1 text-xs outline-none"
                  style={{
                    background: 'var(--comm-pill)',
                    color: 'var(--comm-ink-2)',
                    border: '1px solid var(--comm-line)',
                  }}
                >
                  <option value="public">{isAr ? 'عام' : 'Public'}</option>
                  <option value="friends">{isAr ? 'الأصدقاء فقط' : 'Friends'}</option>
                  <option value="only_me">{isAr ? 'أنا فقط' : 'Only me'}</option>
                </select>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="gp-comm-btn-outline px-3 py-1 rounded-full text-xs font-semibold cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="button"
                    data-preserve-dark="true"
                    disabled={editSaving}
                    onClick={() => void handleSaveEdit()}
                    className="gp-comm-btn-primary px-3.5 py-1 rounded-full text-xs font-bold cursor-pointer inline-flex items-center gap-1"
                  >
                    {editSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                    <span>{isAr ? 'حفظ' : 'Save'}</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            post.content && (
              <p
                className="mt-1 text-[14.8px] leading-[1.58] whitespace-pre-wrap break-words"
                style={{ color: 'var(--comm-ink)' }}
              >
                {renderContentWithHashtags(post.content)}
              </p>
            )
          )}

          {/* Instagram × Threads Editorial Photo Gallery (Single Hero or Swipeable Strip) */}
          {post.images.length > 0 && (
            <div className="mt-2.5 flex gap-2 overflow-x-auto snap-x snap-mandatory gp-comm-no-sb pb-0.5">
              {post.images.map((img, idx) => {
                const src = resolvePostImgSrc(img.url);
                const isMulti = post.images.length > 1;
                return (
                  <div
                    key={img.id || `${img.url}-${idx}`}
                    onClick={(e) => handleSingleTapPhoto(idx, e.detail)}
                    onDoubleClick={() => handleDoubleTapPhoto(idx)}
                    className={`relative rounded-[14px] overflow-hidden shrink-0 snap-start cursor-pointer select-none ${
                      isMulti ? 'w-[84%] aspect-[4/3]' : 'w-full aspect-[4/3]'
                    }`}
                    style={{
                      border: '1px solid var(--comm-line)',
                      background: 'var(--comm-elevated)',
                    }}
                  >
                    <img
                      src={src}
                      alt={img.altText || ''}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover transition-transform duration-300 hover:scale-[1.015]"
                    />
                    {isMulti && (
                      <span
                        dir="ltr"
                        data-preserve-dark="true"
                        className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold text-white gp-comm-num"
                        style={{
                          background: 'rgba(8, 8, 12, 0.66)',
                          backdropFilter: 'blur(8px)',
                          color: '#FFFFFF',
                        }}
                      >
                        {idx + 1} / {post.images.length}
                      </span>
                    )}
                    {heartBurstIdx === idx && (
                      <div className="absolute inset-0 flex items-center justify-center pointer-events-none gp-comm-heart-burst">
                        <svg
                          width="72"
                          height="72"
                          viewBox="0 0 24 24"
                          fill="#FFFFFF"
                          style={{ filter: 'drop-shadow(0 6px 20px rgba(0,0,0,0.45))' }}
                        >
                          <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
                        </svg>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Native Threads Interactive Text Poll */}
          {post.poll && (
            <div className="mt-2.5 space-y-1.5" data-testid={`community-poll-${post.poll.id}`}>
              {post.poll.options.map((opt) => {
                const showResults = Boolean(post.poll?.myVoteOptionId || post.poll?.isExpired);
                const pct =
                  post.poll && post.poll.totalVotes > 0
                    ? Math.round((opt.votesCount / post.poll.totalVotes) * 100)
                    : 0;
                const isChosen = post.poll?.myVoteOptionId === opt.id;

                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={showResults || pollBusy}
                    onClick={() => void handleVotePoll(opt.id)}
                    className="w-full relative min-h-[42px] px-3.5 py-2 rounded-xl overflow-hidden flex items-center justify-between gap-2.5 text-start text-[13.5px] font-medium transition cursor-pointer disabled:cursor-default"
                    style={{
                      background: 'var(--comm-elevated)',
                      border: `1px solid ${isChosen ? 'var(--comm-blue)' : 'var(--comm-line-strong)'}`,
                      color: 'var(--comm-ink)',
                    }}
                  >
                    {showResults && (
                      <div
                        className="absolute inset-y-0 start-0 transition-all duration-500 pointer-events-none"
                        style={{
                          width: `${pct}%`,
                          background: isChosen ? 'var(--comm-blue-soft)' : 'var(--comm-hover)',
                        }}
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-1.5">
                      {isChosen && (
                        <span className="font-bold" style={{ color: 'var(--comm-blue)' }}>
                          ✓
                        </span>
                      )}
                      <span>{opt.text}</span>
                    </span>
                    {showResults && (
                      <span
                        className="relative z-10 text-xs font-bold gp-comm-num shrink-0"
                        style={{ color: isChosen ? 'var(--comm-blue)' : 'var(--comm-muted)' }}
                      >
                        {pct}%
                      </span>
                    )}
                  </button>
                );
              })}
              <div className="text-[12px] gp-comm-num pt-0.5" style={{ color: 'var(--comm-muted)' }}>
                {post.poll.totalVotes.toLocaleString('en-US')} {isAr ? 'صوتًا' : 'votes'} ·{' '}
                {formatPollRemaining(post.poll.expiresAt, post.poll.isExpired, isAr)}
              </div>
            </div>
          )}

          {/* Delete Confirmation Banner */}
          {deleteConfirm && (
            <div className="mt-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-rose-400">
                {isAr ? 'هل تريد حذف هذا المنشور نهائيًا؟' : 'Delete this post permanently?'}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDeleteConfirm(false)}
                  className="gp-comm-btn-outline px-3 py-1 rounded-full font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="button"
                  data-preserve-dark="true"
                  disabled={deleteBusy}
                  onClick={() => void handleDelete()}
                  className="px-3 py-1 rounded-full bg-rose-600 text-white font-bold cursor-pointer"
                >
                  {deleteBusy ? '...' : isAr ? 'حذف' : 'Delete'}
                </button>
              </div>
            </div>
          )}

          {/* Report Inline Box */}
          {reportOpen && (
            <div
              className="mt-2.5 rounded-xl p-3 space-y-2"
              style={{ background: 'var(--comm-elevated)', border: '1px solid var(--comm-line-strong)' }}
            >
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{isAr ? 'سبب الإبلاغ' : 'Report reason'}</span>
                <button type="button" onClick={() => setReportOpen(false)} className="cursor-pointer">
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value.slice(0, 200))}
                placeholder={isAr ? 'اكتب سبب البلاغ باختصار...' : 'Briefly describe the issue...'}
                className="w-full rounded-xl px-3 py-1.5 text-xs outline-none"
                style={{
                  background: 'var(--comm-column)',
                  color: 'var(--comm-ink)',
                  border: '1px solid var(--comm-line)',
                }}
              />
              <button
                type="button"
                data-preserve-dark="true"
                disabled={reportBusy || !reportReason.trim()}
                onClick={() => void handleReportSubmit()}
                className="px-3.5 py-1.5 rounded-full bg-rose-600 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                {reportBusy ? '...' : isAr ? 'إرسال البلاغ' : 'Submit Report'}
              </button>
            </div>
          )}

          {actionError && (
            <div className="mt-2 text-xs text-rose-400">{actionError}</div>
          )}

          {/* Authentic Spacious Threads Action Bar + Floating 5-Reaction Dock */}
          <div className="mt-2.5 flex items-center justify-between">
            <div className="flex items-center gap-1 -ms-2">
              {/* Heart / Hover & Long-Press 5-Reaction Anchor */}
              <div
                className="relative inline-flex items-center"
                onMouseEnter={() => {
                  if (hoverCloseTimerRef.current) window.clearTimeout(hoverCloseTimerRef.current);
                  setReactDockOpen(true);
                }}
                onMouseLeave={() => {
                  hoverCloseTimerRef.current = window.setTimeout(() => setReactDockOpen(false), 180);
                }}
                onTouchStart={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                  holdTimerRef.current = window.setTimeout(() => setReactDockOpen(true), 320);
                }}
                onTouchEnd={() => {
                  if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
                }}
              >
                {reactDockOpen && (
                  <div
                    data-testid={`reaction-dock-${post.id}`}
                    className="absolute bottom-full start-0 mb-1.5 px-2 py-1 rounded-full flex items-center gap-0.5 z-30 gp-comm-dock-pop"
                    style={{
                      background: 'var(--comm-elevated)',
                      boxShadow: 'var(--comm-pop-shadow)',
                    }}
                  >
                    {REACTIONS.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        title={isAr ? r.labelAr : r.labelEn}
                        onClick={(e) => {
                          e.stopPropagation();
                          void applyReaction(r.id);
                        }}
                        className="w-9 h-9 rounded-full flex items-center justify-center text-[20px] transition-transform hover:scale-125 hover:-translate-y-1 cursor-pointer"
                      >
                        {r.emoji}
                      </button>
                    ))}
                  </div>
                )}

                <button
                  type="button"
                  data-testid={`btn-like-post-${post.id}`}
                  onClick={handleHeartTap}
                  className="h-8 px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium transition cursor-pointer hover:opacity-80"
                  style={{
                    color: activeReactionMeta ? activeReactionMeta.color : 'var(--comm-ink-2)',
                  }}
                >
                  {activeReactionMeta && activeReactionMeta.id !== 'like' ? (
                    <span className="text-[16px] leading-none">{activeReactionMeta.emoji}</span>
                  ) : (
                    <svg
                      width="19"
                      height="19"
                      fill={activeReactionMeta ? '#FF3040' : 'none'}
                      stroke={activeReactionMeta ? '#FF3040' : 'currentColor'}
                      strokeWidth="1.8"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 20.5s-7.5-4.6-9.5-9.1C1.1 8.1 3.2 4.5 6.8 4.5c2 0 3.6 1 4.5 2.4h1.4c.9-1.4 2.5-2.4 4.5-2.4 3.6 0 5.7 3.6 4.3 6.9-2 4.5-9.5 9.1-9.5 9.1Z"
                      />
                    </svg>
                  )}
                  {post.likesCount > 0 && (
                    <span
                      className="gp-comm-num"
                      style={{ color: activeReactionMeta ? activeReactionMeta.color : 'var(--comm-muted)' }}
                    >
                      {post.likesCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Comment / Replies */}
              <button
                type="button"
                data-testid={`btn-toggle-comments-${post.id}`}
                onClick={() => {
                  const next = !commentsOpen;
                  setCommentsOpen(next);
                  if (next && !commentsLoaded) void loadComments();
                }}
                className="h-8 px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium transition cursor-pointer hover:opacity-80"
                style={{ color: 'var(--comm-ink-2)' }}
              >
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5Z"
                  />
                </svg>
                {post.commentsCount > 0 && (
                  <span className="gp-comm-num" style={{ color: 'var(--comm-muted)' }}>
                    {post.commentsCount}
                  </span>
                )}
              </button>

              {/* Repost / Share */}
              <button
                type="button"
                onClick={() => void handleShare()}
                className="h-8 px-2 rounded-full inline-flex items-center gap-1.5 text-[12.5px] font-medium transition cursor-pointer hover:opacity-80"
                style={{ color: 'var(--comm-ink-2)' }}
                title={isAr ? 'مشاركة المنشور' : 'Share post'}
              >
                <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 1l4 4-4 4" />
                  <path strokeLinecap="round" d="M3 11V9a4 4 0 0 1 4-4h14" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 23l-4-4 4-4" />
                  <path strokeLinecap="round" d="M21 13v2a4 4 0 0 1-4 4H3" />
                </svg>
                {post.sharesCount > 0 && (
                  <span className="gp-comm-num" style={{ color: 'var(--comm-muted)' }}>
                    {post.sharesCount}
                  </span>
                )}
              </button>
            </div>

            {/* Bookmark Ribbon */}
            <button
              type="button"
              data-testid={`btn-bookmark-post-${post.id}`}
              onClick={() => void handleToggleBookmark()}
              title={isAr ? 'حفظ في المحفوظات' : 'Save post'}
              className="h-8 w-8 rounded-full inline-flex items-center justify-center transition cursor-pointer hover:opacity-80"
              style={{ color: post.savedByMe ? 'var(--comm-ink)' : 'var(--comm-ink-2)' }}
            >
              <svg
                width="17"
                height="17"
                fill={post.savedByMe ? 'currentColor' : 'none'}
                stroke="currentColor"
                strokeWidth="1.8"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M6 4h12a1 1 0 0 1 1 1v16l-7-4.5L5 21V5a1 1 0 0 1 1-1Z"
                />
              </svg>
            </button>
          </div>

          {/* Subtle Facebook/Threads Clustered Engagement Summary */}
          {(post.likesCount > 0 || post.commentsCount > 0) && (
            <button
              type="button"
              onClick={() => {
                const next = !commentsOpen;
                setCommentsOpen(next);
                if (next && !commentsLoaded) void loadComments();
              }}
              className="mt-1.5 flex items-center gap-1.5 text-[12.5px] cursor-pointer hover:opacity-85"
              style={{ color: 'var(--comm-muted)' }}
            >
              {topReactionEmojis.length > 0 && (
                <span className="inline-flex items-center text-[12.5px] tracking-[-2px] me-0.5">
                  {topReactionEmojis.join('')}
                </span>
              )}
              {post.likesCount > 0 && (
                <span className="gp-comm-num">
                  {post.likesCount} {isAr ? 'تفاعل' : 'reactions'}
                </span>
              )}
              {post.likesCount > 0 && post.commentsCount > 0 && <span>·</span>}
              {post.commentsCount > 0 && (
                <span className="gp-comm-num">
                  {post.commentsCount} {isAr ? 'ردود' : 'replies'}
                </span>
              )}
            </button>
          )}

          {/* Expandable 2-Level Nested Threads Replies */}
          {commentsOpen && (
            <div
              className="mt-3 pt-3 space-y-3"
              style={{ borderTop: '1px solid var(--comm-line)' }}
            >
              {commentsLoading ? (
                <div className="py-3 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--comm-muted)' }}>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isAr ? 'جارٍ تحميل الردود...' : 'Loading replies...'}</span>
                </div>
              ) : comments.length === 0 ? (
                <p className="text-xs py-1" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'كن أول من يضيف ردًا على هذا المنشور.' : 'Be the first to reply.'}
                </p>
              ) : (
                <div className="space-y-3">
                  {comments.map((c) => (
                    <div key={c.id} className="space-y-2">
                      <div className="flex gap-2.5">
                        <button
                          type="button"
                          onClick={() => onNavigateProfile(c.author.username)}
                          className="shrink-0 cursor-pointer"
                        >
                          <SafeAvatar url={c.author.avatarUrl} name={c.author.displayName} size="sm" />
                        </button>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1 min-w-0">
                              <button
                                type="button"
                                onClick={() => onNavigateProfile(c.author.username)}
                                className="text-[13.5px] font-bold truncate hover:underline cursor-pointer"
                                style={{ color: 'var(--comm-ink)' }}
                              >
                                {c.author.displayName}
                              </button>
                              <VerifiedBadge
                                isVerified={c.author.isVerified}
                                verificationSource={c.author.verificationSource}
                                displayName={c.author.displayName}
                                avatarUrl={c.author.avatarUrl}
                                language={language}
                                size={13}
                              />
                              <span className="text-[11.5px] ms-1 gp-comm-num" style={{ color: 'var(--comm-muted)' }}>
                                {formatCompactTime(c.createdAt, isAr)}
                              </span>
                            </div>
                            {c.canDelete && (
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(c.id, null)}
                                className="text-[11px] text-rose-400 hover:underline cursor-pointer"
                              >
                                {isAr ? 'حذف' : 'Delete'}
                              </button>
                            )}
                          </div>
                          <p className="mt-0.5 text-[13.8px] leading-[1.52] whitespace-pre-wrap break-words" style={{ color: 'var(--comm-ink-2)' }}>
                            {c.content}
                          </p>
                          <div className="mt-1 flex items-center gap-3 text-[11.5px] font-semibold" style={{ color: 'var(--comm-muted)' }}>
                            <button
                              type="button"
                              onClick={() => void handleToggleCommentLike(c, null)}
                              className="cursor-pointer hover:opacity-80"
                              style={c.likedByMe ? { color: '#FF3040' } : undefined}
                            >
                              {c.likedByMe ? '❤️' : '🤍'} {c.likesCount}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (!isLoggedIn) {
                                  onRequireAuth();
                                  return;
                                }
                                setReplyingTo({ id: c.id, authorName: c.author.displayName });
                              }}
                              className="cursor-pointer hover:underline"
                            >
                              {isAr ? 'رد' : 'Reply'}
                            </button>
                          </div>

                          {/* Level-2 Nested Replies */}
                          {c.replies && c.replies.length > 0 && (
                            <div
                              className="mt-2.5 ps-3 space-y-2"
                              style={{ borderInlineStart: '2px solid var(--comm-spine)' }}
                            >
                              {c.replies.map((rep) => (
                                <div key={rep.id} className="flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => onNavigateProfile(rep.author.username)}
                                    className="shrink-0 cursor-pointer"
                                  >
                                    <SafeAvatar url={rep.author.avatarUrl} name={rep.author.displayName} size="sm" className="w-6 h-6 text-[10px]" />
                                  </button>
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-1 min-w-0">
                                        <span className="text-[12.5px] font-bold truncate" style={{ color: 'var(--comm-ink)' }}>
                                          {rep.author.displayName}
                                        </span>
                                        <VerifiedBadge
                                          isVerified={rep.author.isVerified}
                                          verificationSource={rep.author.verificationSource}
                                          displayName={rep.author.displayName}
                                          avatarUrl={rep.author.avatarUrl}
                                          language={language}
                                          size={12}
                                        />
                                        <span className="text-[11px] gp-comm-num" style={{ color: 'var(--comm-muted)' }}>
                                          {formatCompactTime(rep.createdAt, isAr)}
                                        </span>
                                      </div>
                                      {rep.canDelete && (
                                        <button
                                          type="button"
                                          onClick={() => void handleDeleteComment(rep.id, c.id)}
                                          className="text-[10.5px] text-rose-400 hover:underline cursor-pointer"
                                        >
                                          {isAr ? 'حذف' : 'Delete'}
                                        </button>
                                      )}
                                    </div>
                                    <p className="text-[13px] leading-[1.48] whitespace-pre-wrap break-words" style={{ color: 'var(--comm-ink-2)' }}>
                                      {rep.content}
                                    </p>
                                    <button
                                      type="button"
                                      onClick={() => void handleToggleCommentLike(rep, c.id)}
                                      className="mt-0.5 text-[11px] font-semibold cursor-pointer"
                                      style={{ color: rep.likedByMe ? '#FF3040' : 'var(--comm-muted)' }}
                                    >
                                      {rep.likedByMe ? '❤️' : '🤍'} {rep.likesCount}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Inline Nested Reply Box */}
                          {replyingTo?.id === c.id && (
                            <div className="mt-2 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={replyText}
                                onChange={(e) => setReplyText(e.target.value.slice(0, 1500))}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    void handleAddNestedReply(c.id);
                                  }
                                }}
                                placeholder={
                                  isAr ? `الرد على ${replyingTo.authorName}...` : `Reply to ${replyingTo.authorName}...`
                                }
                                className="flex-1 rounded-full px-3 py-1.5 text-xs outline-none"
                                style={{
                                  background: 'var(--comm-pill)',
                                  color: 'var(--comm-ink)',
                                  border: '1px solid var(--comm-line)',
                                }}
                              />
                              <button
                                type="button"
                                data-preserve-dark="true"
                                disabled={replySubmitting || !replyText.trim()}
                                onClick={() => void handleAddNestedReply(c.id)}
                                className="gp-comm-btn-primary px-3 py-1.5 rounded-full text-xs font-bold disabled:opacity-40 cursor-pointer"
                              >
                                {isAr ? 'رد' : 'Reply'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setReplyingTo(null)}
                                className="p-1 cursor-pointer"
                                style={{ color: 'var(--comm-muted)' }}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* New Top-Level Comment Form */}
              <form onSubmit={handleAddComment} className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value.slice(0, 1500))}
                  placeholder={isAr ? 'أضف ردًا...' : 'Add a reply...'}
                  className="flex-1 rounded-full px-3.5 py-2 text-[13px] outline-none"
                  style={{
                    background: 'var(--comm-pill)',
                    color: 'var(--comm-ink)',
                    border: '1px solid var(--comm-line)',
                  }}
                />
                <button
                  type="submit"
                  data-preserve-dark="true"
                  disabled={commentSubmitting || !newComment.trim()}
                  className="gp-comm-btn-primary h-9 px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  {commentSubmitting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5" />
                  )}
                  <span>{isAr ? 'رد' : 'Reply'}</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Photo Lightbox */}
      {lightboxIdx !== null && (
        <PhotoLightbox
          images={lightboxImages}
          index={lightboxIdx}
          onChangeIndex={setLightboxIdx}
          onClose={() => setLightboxIdx(null)}
        />
      )}
    </article>
  );
};
