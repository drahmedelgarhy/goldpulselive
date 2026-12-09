import React, { useState } from 'react';
import { UserPlus, UserCheck, Clock, Check, X } from 'lucide-react';
import {
  communityApi,
  type CommunityIndependentRelationship,
} from '../../services/communityService';

interface RelationshipButtonsProps {
  targetUserId: string;
  relationship?: CommunityIndependentRelationship;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  compact?: boolean;
  fullWidthSplit?: boolean;
  onRequireAuth: () => void;
  onUpdated: (
    next: CommunityIndependentRelationship,
    delta?: { followersDelta?: number; friendsDelta?: number }
  ) => void;
  onError?: (msg: string) => void;
}

/**
 * Strictly Independent Dual Relationship Controls (Threads Monochrome Style):
 * 1. One-Way Following (Follow / Following) — NEVER touches Friends.
 * 2. Mutual Friends (Add / Cancel / Accept & Decline / Unfriend) — NEVER touches Following.
 */
export const RelationshipButtons: React.FC<RelationshipButtonsProps> = ({
  targetUserId,
  relationship,
  isLoggedIn,
  language,
  compact = false,
  fullWidthSplit = false,
  onRequireAuth,
  onUpdated,
  onError,
}) => {
  const isAr = language === 'ar';
  const [friendBusy, setFriendBusy] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);

  const rel: CommunityIndependentRelationship = relationship || {
    friendship: { status: 'none', requestId: null, friendsSince: null },
    following: { isFollowing: false, isFollowedBy: false, followedAt: null },
  };

  if (rel.friendship.status === 'self') {
    return null;
  }

  const sizeCls = compact
    ? 'px-3 py-1.5 text-xs rounded-[10px] gap-1.5'
    : 'px-4 py-2 text-[13px] rounded-xl gap-1.5';

  const handleFriendAction = async (
    action: 'send' | 'accept' | 'reject' | 'cancel' | 'unfriend'
  ) => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (friendBusy) return;
    setFriendBusy(true);
    try {
      if (action === 'send') {
        const res = await communityApi.sendFriendRequest(targetUserId);
        onUpdated(res.relationship);
      } else if (action === 'accept' && rel.friendship.requestId) {
        const res = await communityApi.acceptFriendRequest(rel.friendship.requestId);
        onUpdated(res.relationship, { friendsDelta: 1 });
      } else if (action === 'reject' && rel.friendship.requestId) {
        const res = await communityApi.rejectFriendRequest(rel.friendship.requestId);
        onUpdated(res.relationship);
      } else if (action === 'cancel' && rel.friendship.requestId) {
        const res = await communityApi.cancelFriendRequest(rel.friendship.requestId);
        onUpdated(res.relationship);
      } else if (action === 'unfriend') {
        const res = await communityApi.removeFriend(targetUserId);
        onUpdated(res.relationship, { friendsDelta: -1 });
      }
    } catch (err: any) {
      onError?.(err?.message || (isAr ? 'تعذر تحديث حالة الصداقة.' : 'Failed to update friendship.'));
    } finally {
      setFriendBusy(false);
    }
  };

  const handleFollowToggle = async () => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (followBusy) return;
    setFollowBusy(true);
    try {
      if (rel.following.isFollowing) {
        const res = await communityApi.unfollowUser(targetUserId);
        onUpdated(res.relationship, { followersDelta: -1 });
      } else {
        const res = await communityApi.followUser(targetUserId);
        onUpdated(res.relationship, { followersDelta: 1 });
      }
    } catch (err: any) {
      onError?.(err?.message || (isAr ? 'تعذر تحديث حالة المتابعة.' : 'Failed to update follow status.'));
    } finally {
      setFollowBusy(false);
    }
  };

  const wrapCls = fullWidthSplit
    ? 'grid grid-cols-2 gap-2.5 w-full'
    : 'flex flex-wrap items-center gap-2';

  const stretchCls = fullWidthSplit ? 'w-full justify-center' : '';

  return (
    <div className={wrapCls}>
      {/* Independent System #2: One-Way Following (Primary Threads Button) */}
      <button
        type="button"
        disabled={followBusy}
        data-testid={rel.following.isFollowing ? 'btn-unfollow' : 'btn-follow'}
        data-preserve-dark={!rel.following.isFollowing ? 'true' : undefined}
        onClick={() => void handleFollowToggle()}
        className={`inline-flex items-center font-bold transition disabled:opacity-50 cursor-pointer ${sizeCls} ${stretchCls} ${
          rel.following.isFollowing ? 'gp-comm-btn-outline' : 'gp-comm-btn-primary'
        }`}
      >
        <span>
          {rel.following.isFollowing
            ? isAr
              ? 'تتابعه ✓'
              : 'Following'
            : isAr
              ? 'متابعة'
              : 'Follow'}
        </span>
      </button>

      {/* Independent System #1: Mutual Friends (Secondary Clean Hairline Button) */}
      {rel.friendship.status === 'none' && (
        <button
          type="button"
          disabled={friendBusy}
          data-testid="btn-add-friend"
          onClick={() => void handleFriendAction('send')}
          className={`gp-comm-btn-outline inline-flex items-center font-semibold transition disabled:opacity-50 cursor-pointer ${sizeCls} ${stretchCls}`}
        >
          <UserPlus className="w-3.5 h-3.5 shrink-0 opacity-80" />
          <span>{isAr ? 'إضافة صديق' : 'Add Friend'}</span>
        </button>
      )}

      {rel.friendship.status === 'outgoing_pending' && (
        <button
          type="button"
          disabled={friendBusy}
          data-testid="btn-cancel-friend-req"
          onClick={() => void handleFriendAction('cancel')}
          className={`gp-comm-btn-outline inline-flex items-center font-semibold transition disabled:opacity-50 cursor-pointer ${sizeCls} ${stretchCls}`}
          style={{ color: 'var(--comm-muted)' }}
        >
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>{isAr ? 'إلغاء الطلب' : 'Cancel Request'}</span>
        </button>
      )}

      {rel.friendship.status === 'incoming_pending' && (
        <div className={`inline-flex items-center gap-1.5 ${fullWidthSplit ? 'w-full' : ''}`}>
          <button
            type="button"
            disabled={friendBusy}
            data-testid="btn-accept-friend-req"
            data-preserve-dark="true"
            onClick={() => void handleFriendAction('accept')}
            className={`flex-1 inline-flex items-center justify-center font-bold transition disabled:opacity-50 cursor-pointer ${sizeCls}`}
            style={{ background: '#0095F6', color: '#FFFFFF' }}
          >
            <Check className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'قبول' : 'Accept'}</span>
          </button>
          <button
            type="button"
            disabled={friendBusy}
            data-testid="btn-reject-friend-req"
            onClick={() => void handleFriendAction('reject')}
            className={`gp-comm-btn-outline inline-flex items-center justify-center font-semibold transition disabled:opacity-50 cursor-pointer ${sizeCls}`}
          >
            <X className="w-3.5 h-3.5 shrink-0" />
          </button>
        </div>
      )}

      {rel.friendship.status === 'friends' && (
        <button
          type="button"
          disabled={friendBusy}
          data-testid="btn-unfriend"
          onClick={() => void handleFriendAction('unfriend')}
          className={`gp-comm-btn-outline inline-flex items-center font-semibold transition disabled:opacity-50 cursor-pointer ${sizeCls} ${stretchCls}`}
        >
          <UserCheck className="w-3.5 h-3.5 shrink-0" style={{ color: '#0095F6' }} />
          <span>{isAr ? 'أصدقاء' : 'Friends'}</span>
        </button>
      )}
    </div>
  );
};
