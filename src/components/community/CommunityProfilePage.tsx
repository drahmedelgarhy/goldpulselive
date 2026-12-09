import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowLeft,
  Edit3,
  Camera,
  Loader2,
  Lock,
  Globe,
  Check,
  X,
  AlertCircle,
  Ban,
  Shield,
} from 'lucide-react';
import {
  communityApi,
  readFileAsSafeImageDataUrl,
  type CommunityDmPolicy,
  type CommunityFriendRequest,
  type CommunityPost,
  type CommunityProfile,
} from '../../services/communityService';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';
import { RelationshipButtons } from './RelationshipButtons';
import { PostCard } from './PostCard';
import { SafeAvatar } from './SafeAvatar';
import { VerifiedBadge } from './VerifiedBadge';
import { CommunityDmIcon } from './CommunityDmIcon';

type ProfileTabId = 'posts' | 'friends' | 'followers' | 'following' | 'requests';

interface CommunityProfilePageProps {
  username: string;
  initialTab?: ProfileTabId;
  currentUserId: string | null;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  onRequireAuth: (mode: 'login' | 'register') => void;
  onNavigateFeed: () => void;
  onNavigateProfile: (username: string) => void;
  onNavigatePost: (slug: string) => void;
  onNavigateMessages?: () => void;
  onStartDirectMessage?: (targetUserId: string) => Promise<void>;
  onSelectHashtag?: (tag: string) => void;
  onMyProfileUpdated: (profile: CommunityProfile) => void;
  onIncomingRequestsDelta?: (delta: number) => void;
}

function resolveMediaUrl(raw?: string | null): string {
  if (!raw || !raw.trim()) return '';
  return /^\/uploads\//.test(raw.trim()) ? resolveApiUrl(raw.trim()) : raw.trim();
}

export const CommunityProfilePage: React.FC<CommunityProfilePageProps> = ({
  username,
  initialTab = 'posts',
  currentUserId,
  isLoggedIn,
  language,
  onRequireAuth,
  onNavigateFeed,
  onNavigateProfile,
  onNavigatePost,
  onNavigateMessages,
  onStartDirectMessage,
  onSelectHashtag,
  onMyProfileUpdated,
  onIncomingRequestsDelta,
}) => {
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const [profile, setProfile] = useState<CommunityProfile | null>(null);
  const [coverBroken, setCoverBroken] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTabId>(initialTab);

  // Tab datasets
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [postsCursor, setPostsCursor] = useState<string | null>(null);
  const [postsHasMore, setPostsHasMore] = useState(false);
  const [friends, setFriends] = useState<CommunityProfile[]>([]);
  const [followers, setFollowers] = useState<CommunityProfile[]>([]);
  const [following, setFollowing] = useState<CommunityProfile[]>([]);
  const [incomingReqs, setIncomingReqs] = useState<CommunityFriendRequest[]>([]);
  const [outgoingReqs, setOutgoingReqs] = useState<CommunityFriendRequest[]>([]);
  const [tabLoading, setTabLoading] = useState(false);
  const [reqBusyId, setReqBusyId] = useState<string | null>(null);
  const [dmStartBusy, setDmStartBusy] = useState(false);
  const [blockBusy, setBlockBusy] = useState(false);

  // Edit profile modal state
  const [editOpen, setEditOpen] = useState(false);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editUsername, setEditUsername] = useState('');
  const [editCountry, setEditCountry] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editBio, setEditBio] = useState('');
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | null>(null);
  const [editCoverUrl, setEditCoverUrl] = useState<string | null>(null);
  const [editIsPublic, setEditIsPublic] = useState(true);
  const [editDmPolicy, setEditDmPolicy] = useState<CommunityDmPolicy>('requests');
  const [editSaving, setEditSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState<'avatar' | 'cover' | null>(null);
  const [editError, setEditError] = useState<string | null>(null);

  const avatarInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const isOwnProfile = Boolean(profile && currentUserId && profile.userId === currentUserId);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await communityApi.getProfileByUsername(username);
      setProfile(res.profile);
      setCoverBroken(false);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر تحميل الملف الشخصي.' : 'Failed to load profile.'));
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, [username, isAr]);

  useEffect(() => {
    setActiveTab(initialTab);
    void loadProfile();
  }, [loadProfile, initialTab]);

  const loadActiveTabData = useCallback(async () => {
    if (!profile) return;
    setTabLoading(true);
    setActionError(null);
    try {
      if (activeTab === 'posts') {
        const feed = await communityApi.getFeed({ author: profile.username, limit: 15 });
        setPosts(feed.items);
        setPostsCursor(feed.nextCursor);
        setPostsHasMore(feed.hasMore);
      } else if (activeTab === 'friends') {
        const res = await communityApi.getProfileFriends(profile.username, 50, 0);
        setFriends(res.items);
      } else if (activeTab === 'followers') {
        const res = await communityApi.getProfileFollowers(profile.username, 50, 0);
        setFollowers(res.items);
      } else if (activeTab === 'following') {
        const res = await communityApi.getProfileFollowing(profile.username, 50, 0);
        setFollowing(res.items);
      } else if (activeTab === 'requests' && isOwnProfile) {
        const [inc, out] = await Promise.all([
          communityApi.getIncomingRequests(50, 0),
          communityApi.getOutgoingRequests(50, 0),
        ]);
        setIncomingReqs(inc.items);
        setOutgoingReqs(out.items);
      }
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تحميل البيانات.' : 'Failed to load tab data.'));
    } finally {
      setTabLoading(false);
    }
  }, [profile, activeTab, isOwnProfile, isAr]);

  useEffect(() => {
    void loadActiveTabData();
  }, [loadActiveTabData]);

  const openEditModal = () => {
    if (!profile) return;
    setEditDisplayName(profile.displayName);
    setEditUsername(profile.username);
    setEditCountry(profile.country || '');
    setEditCity(profile.city || '');
    setEditBio(profile.bio || '');
    setEditAvatarUrl(profile.avatarUrl);
    setEditCoverUrl(profile.coverUrl);
    setEditIsPublic(profile.isPublic);
    setEditDmPolicy(profile.dmPolicy || 'requests');
    setEditError(null);
    setEditOpen(true);
  };

  const handleOpenDirectMessage = async () => {
    if (!profile) return;
    if (!isLoggedIn) {
      onRequireAuth('login');
      return;
    }
    setDmStartBusy(true);
    setActionError(null);
    try {
      if (onStartDirectMessage) {
        await onStartDirectMessage(profile.userId);
      }
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر فتح المحادثة مع هذا العضو.' : 'Unable to start direct message.'));
    } finally {
      setDmStartBusy(false);
    }
  };

  const handleToggleBlockProfile = async () => {
    if (!profile) return;
    if (!isLoggedIn) {
      onRequireAuth('login');
      return;
    }
    setBlockBusy(true);
    setActionError(null);
    try {
      if (profile.isBlockedByMe) {
        await communityApi.unblockUser(profile.userId);
        setProfile((prev) => (prev ? { ...prev, isBlockedByMe: false } : prev));
      } else {
        await communityApi.blockUser(profile.userId);
        setProfile((prev) => (prev ? { ...prev, isBlockedByMe: true } : prev));
      }
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تنفيذ إجراء الحظر.' : 'Block action failed.'));
    } finally {
      setBlockBusy(false);
    }
  };

  const handleUploadProfileMedia = async (field: 'avatar' | 'cover', file: File) => {
    setUploadingField(field);
    setEditError(null);
    try {
      const dataUrl = await readFileAsSafeImageDataUrl(file, 5 * 1024 * 1024, isAr);
      const res = await communityApi.uploadImage({
        dataUrl,
        folder: field === 'avatar' ? 'avatars' : 'covers',
      });
      if (field === 'avatar') setEditAvatarUrl(res.url);
      else setEditCoverUrl(res.url);
    } catch (err: any) {
      setEditError(err?.message || (isAr ? 'فشل رفع الصورة.' : 'Image upload failed.'));
    } finally {
      setUploadingField(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || editSaving) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await communityApi.updateMyProfile({
        displayName: editDisplayName.trim(),
        username: editUsername.trim(),
        country: editCountry.trim() || null,
        city: editCity.trim() || null,
        bio: editBio.trim() || null,
        avatarUrl: editAvatarUrl,
        coverUrl: editCoverUrl,
        isPublic: editIsPublic,
        dmPolicy: editDmPolicy,
      });
      setProfile(res.profile);
      onMyProfileUpdated(res.profile);
      setEditOpen(false);
      if (res.profile.username !== username) {
        onNavigateProfile(res.profile.username);
      }
    } catch (err: any) {
      setEditError(err?.message || (isAr ? 'تعذر حفظ التغييرات.' : 'Failed to save changes.'));
    } finally {
      setEditSaving(false);
    }
  };

  const handleRequestAction = async (reqId: string, action: 'accept' | 'reject' | 'cancel') => {
    setReqBusyId(reqId);
    try {
      if (action === 'accept') {
        await communityApi.acceptFriendRequest(reqId);
        setIncomingReqs((prev) => prev.filter((r) => r.id !== reqId));
        onIncomingRequestsDelta?.(-1);
        setProfile((prev) => (prev ? { ...prev, friendsCount: prev.friendsCount + 1 } : prev));
      } else if (action === 'reject') {
        await communityApi.rejectFriendRequest(reqId);
        setIncomingReqs((prev) => prev.filter((r) => r.id !== reqId));
        onIncomingRequestsDelta?.(-1);
      } else {
        await communityApi.cancelFriendRequest(reqId);
        setOutgoingReqs((prev) => prev.filter((r) => r.id !== reqId));
      }
    } catch (err: any) {
      setActionError(err?.message || (isAr ? 'تعذر تنفيذ الطلب.' : 'Action failed.'));
    } finally {
      setReqBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-[640px] mx-auto py-16 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin" style={{ color: 'var(--comm-muted)' }} />
      </div>
    );
  }

  if (errorMsg || !profile) {
    return (
      <div
        className="max-w-[640px] mx-auto my-6 rounded-[24px] p-8 text-center space-y-3"
        style={{ background: 'var(--comm-column)', border: '1px solid var(--comm-line)' }}
      >
        <p className="text-sm font-bold text-rose-400">{errorMsg || (isAr ? 'الملف غير موجود' : 'Profile not found')}</p>
        <button
          type="button"
          onClick={onNavigateFeed}
          className="gp-comm-btn-outline px-4 py-2 rounded-full text-xs font-bold cursor-pointer"
        >
          {isAr ? 'العودة إلى المجتمع' : 'Back to Community'}
        </button>
      </div>
    );
  }

  const coverSrc = resolveMediaUrl(profile.coverUrl);

  const visibleTabs: Array<{ id: ProfileTabId; label: string }> = [
    { id: 'posts', label: isAr ? 'المنشورات' : 'Posts' },
    { id: 'friends', label: isAr ? 'الأصدقاء' : 'Friends' },
    { id: 'followers', label: isAr ? 'المتابعون' : 'Followers' },
    ...(isOwnProfile ? [{ id: 'requests' as const, label: isAr ? 'الطلبات' : 'Requests' }] : []),
  ];

  const renderUserRowList = (list: CommunityProfile[], emptyMsg: string) => {
    if (tabLoading) {
      return (
        <div className="py-10 flex justify-center">
          <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
        </div>
      );
    }
    if (list.length === 0) {
      return (
        <div className="py-12 text-center text-xs" style={{ color: 'var(--comm-muted)' }}>
          {emptyMsg}
        </div>
      );
    }
    return (
      <div className="divide-y" style={{ borderColor: 'var(--comm-line)' }}>
        {list.map((u) => (
          <div key={u.userId} className="px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 text-start">
              <button
                type="button"
                onClick={() => onNavigateProfile(u.username)}
                className="shrink-0 cursor-pointer"
              >
                <SafeAvatar url={u.avatarUrl} name={u.displayName} size="md" />
              </button>
              <div className="min-w-0">
                <div className="text-[14px] font-bold flex items-center gap-1 min-w-0">
                  <button
                    type="button"
                    onClick={() => onNavigateProfile(u.username)}
                    className="truncate hover:underline cursor-pointer"
                    style={{ color: 'var(--comm-ink)' }}
                  >
                    {u.displayName}
                  </button>
                  <VerifiedBadge
                    isVerified={u.isVerified}
                    verificationSource={u.verificationSource}
                    displayName={u.displayName}
                    avatarUrl={u.avatarUrl}
                    language={language}
                    size={14}
                  />
                </div>
                <div className="text-xs truncate" style={{ color: 'var(--comm-muted)' }}>
                  <span dir="ltr">@{u.username}</span>
                  {u.city ? ` · ${u.city}` : ''}
                </div>
              </div>
            </div>
            <RelationshipButtons
              targetUserId={u.userId}
              relationship={u.relationship}
              isLoggedIn={isLoggedIn}
              language={language}
              compact
              onRequireAuth={() => onRequireAuth('login')}
              onUpdated={(nextRel) => {
                const patch = (arr: CommunityProfile[]) =>
                  arr.map((item) => (item.userId === u.userId ? { ...item, relationship: nextRel } : item));
                setFriends(patch);
                setFollowers(patch);
                setFollowing(patch);
              }}
            />
          </div>
        ))}
      </div>
    );
  };

  return (
    <div data-testid="community-profile-page" className="max-w-[640px] mx-auto pb-8 lg:pt-4">
      <div
        className="lg:rounded-[26px] overflow-hidden"
        style={{
          background: 'var(--comm-column)',
          border: '1px solid var(--comm-line)',
          boxShadow: 'var(--comm-col-shadow)',
        }}
      >
        {/* Atmospheric Soft Cover Header (Facebook touch, seamlessly blended into Threads surface) */}
        <div
          className="h-[118px] relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #1B1F2E 0%, #151722 50%, #0D0E14 100%)',
          }}
        >
          {coverSrc && !coverBroken && (
            <img
              src={coverSrc}
              alt=""
              onError={() => setCoverBroken(true)}
              className="w-full h-full object-cover brightness-[0.76]"
            />
          )}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, var(--comm-column) 100%)',
            }}
          />
          <button
            type="button"
            data-preserve-dark="true"
            onClick={onNavigateFeed}
            className="absolute top-3 start-3.5 px-3 py-1 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 text-white cursor-pointer"
            style={{
              background: 'rgba(8, 8, 12, 0.58)',
              backdropFilter: 'blur(10px)',
              color: '#FFFFFF',
            }}
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{isAr ? 'رجوع' : 'Back'}</span>
          </button>
        </div>

        {/* Authentic Threads Profile Header */}
        <div className="px-4 sm:px-5 pb-4 -mt-7 relative z-10">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h1 className="text-[20px] sm:text-[22px] font-bold leading-tight truncate">
                  {profile.displayName}
                </h1>
                <VerifiedBadge
                  isVerified={profile.isVerified}
                  verificationSource={profile.verificationSource}
                  displayName={profile.displayName}
                  avatarUrl={profile.avatarUrl}
                  language={language}
                  size={18}
                />
              </div>
              <div
                className="mt-0.5 text-[13px] flex flex-wrap items-center gap-1.5"
                style={{ color: 'var(--comm-muted)' }}
              >
                <span dir="ltr">@{profile.username}</span>
                {(profile.city || profile.country) && (
                  <>
                    <span>·</span>
                    <span>{[profile.city, profile.country].filter(Boolean).join('، ')}</span>
                  </>
                )}
                {!profile.isPublic && (
                  <>
                    <span>·</span>
                    <span className="inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" />
                      {isAr ? 'حساب خاص' : 'Private'}
                    </span>
                  </>
                )}
              </div>
            </div>

            <div
              className="rounded-full shrink-0"
              style={{
                border: '3px solid var(--comm-column)',
                boxShadow: '0 8px 22px rgba(0,0,0,0.35)',
              }}
            >
              <SafeAvatar url={profile.avatarUrl} name={profile.displayName} size="xl" />
            </div>
          </div>

          {profile.bio && (
            <p className="mt-3 text-[14.2px] leading-[1.6]" style={{ color: 'var(--comm-ink-2)' }}>
              {profile.bio}
            </p>
          )}

          {/* Inline Clickable Decoupled Counters */}
          <div
            className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px]"
            style={{ color: 'var(--comm-muted)' }}
          >
            <button
              type="button"
              onClick={() => setActiveTab('followers')}
              className="hover:underline cursor-pointer"
            >
              <strong className="gp-comm-num" style={{ color: 'var(--comm-ink)' }}>
                {profile.followersCount.toLocaleString('en-US')}
              </strong>{' '}
              {isAr ? 'متابِع' : 'followers'}
            </button>
            <span>·</span>
            <button
              type="button"
              onClick={() => setActiveTab('friends')}
              className="hover:underline cursor-pointer"
            >
              <strong className="gp-comm-num" style={{ color: 'var(--comm-ink)' }}>
                {profile.friendsCount.toLocaleString('en-US')}
              </strong>{' '}
              {isAr ? 'صديق' : 'friends'}
            </button>
            <span>·</span>
            <span>
              <strong className="gp-comm-num" style={{ color: 'var(--comm-ink)' }}>
                {profile.postsCount.toLocaleString('en-US')}
              </strong>{' '}
              {isAr ? 'منشور' : 'posts'}
            </span>
            {profile.isVerified && (
              <>
                <span>·</span>
                <span className="font-semibold text-xs" style={{ color: 'var(--comm-blue)' }}>
                  {profile.verificationSource === 'premium'
                    ? isAr
                      ? 'موثّق (Premium) ✓'
                      : 'Verified (Premium) ✓'
                    : isAr
                      ? 'حساب موثّق ✓'
                      : 'Verified ✓'}
                </span>
              </>
            )}
          </div>

          {/* Primary Actions: Split Follow/Friend Buttons OR Edit Profile */}
          <div className="mt-3.5">
            {isOwnProfile ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  data-testid="btn-edit-community-profile"
                  onClick={openEditModal}
                  className="gp-comm-btn-outline py-2 rounded-xl text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تعديل الملف' : 'Edit Profile'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateMessages?.()}
                  className="gp-comm-btn-outline py-2 rounded-xl text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <CommunityDmIcon className="w-4 h-4" strokeWidth={1.9} />
                  <span>{isAr ? 'الرسائل' : 'Messages'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className="col-span-2 sm:col-span-1 gp-comm-btn-outline py-2 rounded-xl text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>{isAr ? 'طلبات الصداقة' : 'Friend Requests'}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <RelationshipButtons
                  targetUserId={profile.userId}
                  relationship={profile.relationship}
                  isLoggedIn={isLoggedIn}
                  language={language}
                  fullWidthSplit
                  onRequireAuth={() => onRequireAuth('login')}
                  onUpdated={(nextRel, delta) => {
                    setProfile((prev) =>
                      prev
                        ? {
                            ...prev,
                            relationship: nextRel,
                            followersCount: Math.max(0, prev.followersCount + (delta?.followersDelta || 0)),
                            friendsCount: Math.max(0, prev.friendsCount + (delta?.friendsDelta || 0)),
                          }
                        : prev
                    );
                  }}
                  onError={(msg) => setActionError(msg)}
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="btn-profile-send-dm"
                    disabled={dmStartBusy || Boolean(profile.isBlockedByMe) || Boolean(profile.hasBlockedMe)}
                    onClick={() => void handleOpenDirectMessage()}
                    className="flex-1 gp-comm-btn-outline py-2 rounded-xl text-[13px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    {dmStartBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CommunityDmIcon className="w-4 h-4" strokeWidth={1.9} />
                    )}
                    <span>{isAr ? 'مراسلة' : 'Message'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="btn-profile-toggle-block"
                    disabled={blockBusy}
                    onClick={() => void handleToggleBlockProfile()}
                    className={`px-3.5 py-2 rounded-xl text-[12.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer border ${
                      profile.isBlockedByMe
                        ? 'border-amber-500/40 bg-amber-500/12 text-amber-500'
                        : 'border-rose-500/30 bg-rose-500/10 text-rose-500'
                    }`}
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>
                      {profile.isBlockedByMe
                        ? isAr
                          ? 'فك الحظر'
                          : 'Unblock'
                        : isAr
                          ? 'حظر'
                          : 'Block'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {actionError && <p className="mt-2.5 text-xs text-rose-400">{actionError}</p>}
        </div>

        {/* Clean Profile Tabs (Posts | Photos 3-Col Grid | Friends | Followers | Requests) */}
        <div
          className="flex items-center overflow-x-auto gp-comm-no-sb"
          style={{
            borderTop: '1px solid var(--comm-line)',
            borderBottom: '1px solid var(--comm-line)',
          }}
        >
          {visibleTabs.map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`profile-tab-${t.id}`}
                onClick={() => setActiveTab(t.id)}
                className="flex-1 min-w-[82px] py-3 text-center text-[13.5px] relative whitespace-nowrap transition cursor-pointer"
                style={{
                  color: active ? 'var(--comm-ink)' : 'var(--comm-muted)',
                  fontWeight: active ? 700 : 600,
                }}
              >
                {t.label}
                {active && (
                  <span
                    className="absolute bottom-0 inset-x-[18%] h-[2px] rounded-full"
                    style={{ background: 'var(--comm-ink)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* TAB CONTENT: POSTS */}
        {activeTab === 'posts' && (
          <div>
            {tabLoading ? (
              <div className="py-12 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
              </div>
            ) : posts.length === 0 ? (
              <div className="py-12 text-center text-xs" style={{ color: 'var(--comm-muted)' }}>
                {isAr ? 'لا توجد منشورات بعد.' : 'No posts yet.'}
              </div>
            ) : (
              <>
                {posts.map((p) => (
                  <PostCard
                    key={p.id}
                    post={p}
                    isLoggedIn={isLoggedIn}
                    language={language}
                    onRequireAuth={() => onRequireAuth('login')}
                    onNavigateProfile={onNavigateProfile}
                    onNavigatePost={onNavigatePost}
                    onSelectHashtag={onSelectHashtag}
                    onPostUpdated={(u) => setPosts((prev) => prev.map((x) => (x.id === u.id ? u : x)))}
                    onPostDeleted={(id) => {
                      setPosts((prev) => prev.filter((x) => x.id !== id));
                      setProfile((prev) =>
                        prev ? { ...prev, postsCount: Math.max(0, prev.postsCount - 1) } : prev
                      );
                    }}
                  />
                ))}
                {postsHasMore && postsCursor && (
                  <div className="py-4 flex justify-center">
                    <button
                      type="button"
                      onClick={async () => {
                        const next = await communityApi.getFeed({
                          author: profile.username,
                          limit: 15,
                          cursor: postsCursor,
                        });
                        setPosts((prev) => [...prev, ...next.items]);
                        setPostsCursor(next.nextCursor);
                        setPostsHasMore(next.hasMore);
                      }}
                      className="gp-comm-btn-outline px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                    >
                      {isAr ? 'عرض المزيد' : 'Load more'}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB CONTENT: FRIENDS / FOLLOWERS / FOLLOWING */}
        {activeTab === 'friends' &&
          renderUserRowList(friends, isAr ? 'لا يوجد أصدقاء بعد.' : 'No friends yet.')}
        {activeTab === 'followers' &&
          renderUserRowList(followers, isAr ? 'لا يوجد متابعون بعد.' : 'No followers yet.')}
        {activeTab === 'following' &&
          renderUserRowList(following, isAr ? 'لا يتابع أحدًا بعد.' : 'Not following anyone yet.')}

        {/* TAB CONTENT: FRIEND REQUESTS (OWN PROFILE — DECOUPLED FROM FOLLOWING) */}
        {activeTab === 'requests' && isOwnProfile && (
          <div className="p-4 space-y-5">
            <div className="space-y-2.5">
              <div className="text-xs font-bold" style={{ color: 'var(--comm-muted)' }}>
                {isAr
                  ? `طلبات الصداقة الواردة (${incomingReqs.length}) — منفصلة تمامًا عن المتابعة`
                  : `Incoming Friend Requests (${incomingReqs.length})`}
              </div>
              {tabLoading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
                </div>
              ) : incomingReqs.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'لا توجد طلبات صداقة واردة حاليًا.' : 'No incoming friend requests.'}
                </p>
              ) : (
                <div className="divide-y" style={{ borderColor: 'var(--comm-line)' }}>
                  {incomingReqs.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigateProfile(r.user.username)}
                        className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                      >
                        <SafeAvatar url={r.user.avatarUrl} name={r.user.displayName} size="md" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold flex items-center gap-1 truncate">
                            <span className="truncate">{r.user.displayName}</span>
                            <VerifiedBadge
                              isVerified={r.user.isVerified}
                              verificationSource={r.user.verificationSource}
                              language={language}
                              size={13}
                              interactive={false}
                            />
                          </div>
                          <div className="text-xs truncate" style={{ color: 'var(--comm-muted)' }}>
                            @{r.user.username}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={reqBusyId === r.id}
                          data-preserve-dark="true"
                          onClick={() => void handleRequestAction(r.id, 'accept')}
                          className="gp-comm-btn-primary px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer"
                        >
                          {isAr ? 'قبول' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          disabled={reqBusyId === r.id}
                          onClick={() => void handleRequestAction(r.id, 'reject')}
                          className="gp-comm-btn-outline px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                        >
                          {isAr ? 'حذف' : 'Decline'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {outgoingReqs.length > 0 && (
              <div className="space-y-2.5 pt-3" style={{ borderTop: '1px solid var(--comm-line)' }}>
                <div className="text-xs font-bold" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? `طلبات أرسلتها (${outgoingReqs.length})` : `Sent Requests (${outgoingReqs.length})`}
                </div>
                <div className="divide-y" style={{ borderColor: 'var(--comm-line)' }}>
                  {outgoingReqs.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-2.5">
                      <button
                        type="button"
                        onClick={() => onNavigateProfile(r.user.username)}
                        className="flex items-center gap-2.5 min-w-0 text-start cursor-pointer"
                      >
                        <SafeAvatar url={r.user.avatarUrl} name={r.user.displayName} size="md" />
                        <div className="min-w-0">
                          <div className="text-[14px] font-bold truncate">{r.user.displayName}</div>
                          <div className="text-xs truncate" style={{ color: 'var(--comm-muted)' }}>
                            @{r.user.username}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        disabled={reqBusyId === r.id}
                        onClick={() => void handleRequestAction(r.id, 'cancel')}
                        className="gp-comm-btn-outline px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                      >
                        {isAr ? 'إلغاء الطلب' : 'Cancel'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Profile Modal */}
      {editOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[115] flex items-center justify-center p-4"
          style={{ background: 'rgba(0,0,0,0.72)', backdropFilter: 'blur(8px)' }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !editSaving) setEditOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-md rounded-3xl overflow-hidden max-h-[90vh] flex flex-col gp-comm-dock-pop"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line-strong)',
              color: 'var(--comm-ink)',
            }}
          >
            <div
              className="px-5 py-3.5 flex items-center justify-between"
              style={{ borderBottom: '1px solid var(--comm-line)' }}
            >
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="text-xs font-semibold cursor-pointer"
                style={{ color: 'var(--comm-muted)' }}
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
              <span className="text-[15px] font-bold">{isAr ? 'تعديل الملف الشخصي' : 'Edit Profile'}</span>
              <button
                type="submit"
                data-preserve-dark="true"
                disabled={editSaving || uploadingField !== null}
                className="gp-comm-btn-primary px-4 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
              >
                {editSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                <span>{isAr ? 'حفظ' : 'Save'}</span>
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-3.5 text-xs">
              <div className="flex items-center gap-3">
                <SafeAvatar url={editAvatarUrl} name={editDisplayName || 'G'} size="lg" />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={uploadingField !== null}
                    onClick={() => avatarInputRef.current?.click()}
                    className="gp-comm-btn-outline px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingField === 'avatar' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                    <span>{isAr ? 'تغيير الصورة' : 'Change photo'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={uploadingField !== null}
                    onClick={() => coverInputRef.current?.click()}
                    className="gp-comm-btn-outline px-3 py-1.5 rounded-xl font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {uploadingField === 'cover' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                    <span>{isAr ? 'تغيير الغلاف' : 'Change cover'}</span>
                  </button>
                </div>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleUploadProfileMedia('avatar', f);
                  }}
                />
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void handleUploadProfileMedia('cover', f);
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold block" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'الاسم المعروض' : 'Display Name'}
                </label>
                <input
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value.slice(0, 60))}
                  required
                  className="w-full rounded-xl px-3 py-2 text-[13.5px] outline-none"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line-strong)',
                    color: 'var(--comm-ink)',
                  }}
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold block" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'اسم المستخدم (@)' : 'Username (@)'}
                </label>
                <input
                  dir="ltr"
                  value={editUsername}
                  onChange={(e) => setEditUsername(e.target.value.slice(0, 30))}
                  required
                  className="w-full rounded-xl px-3 py-2 text-[13.5px] outline-none"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line-strong)',
                    color: 'var(--comm-ink)',
                  }}
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="font-semibold block" style={{ color: 'var(--comm-muted)' }}>
                    {isAr ? 'المدينة' : 'City'}
                  </label>
                  <input
                    value={editCity}
                    onChange={(e) => setEditCity(e.target.value.slice(0, 80))}
                    className="w-full rounded-xl px-3 py-2 text-[13px] outline-none"
                    style={{
                      background: 'var(--comm-elevated)',
                      border: '1px solid var(--comm-line-strong)',
                      color: 'var(--comm-ink)',
                    }}
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold block" style={{ color: 'var(--comm-muted)' }}>
                    {isAr ? 'الدولة' : 'Country'}
                  </label>
                  <input
                    value={editCountry}
                    onChange={(e) => setEditCountry(e.target.value.slice(0, 80))}
                    className="w-full rounded-xl px-3 py-2 text-[13px] outline-none"
                    style={{
                      background: 'var(--comm-elevated)',
                      border: '1px solid var(--comm-line-strong)',
                      color: 'var(--comm-ink)',
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold block" style={{ color: 'var(--comm-muted)' }}>
                  {isAr ? 'نبذة مختصرة' : 'Bio'}
                </label>
                <textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value.slice(0, 300))}
                  rows={3}
                  className="w-full rounded-xl px-3 py-2 text-[13px] outline-none resize-none"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line-strong)',
                    color: 'var(--comm-ink)',
                  }}
                />
              </div>

              <label
                className="flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 cursor-pointer"
                style={{ background: 'var(--comm-elevated)', border: '1px solid var(--comm-line)' }}
              >
                <span className="flex items-center gap-2 font-semibold">
                  {editIsPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                  <span>{isAr ? 'حساب عام (يمكن للجميع متابعتك)' : 'Public profile'}</span>
                </span>
                <input
                  type="checkbox"
                  checked={editIsPublic}
                  onChange={(e) => setEditIsPublic(e.target.checked)}
                  className="w-4 h-4 accent-[#0095F6]"
                />
              </label>

              <div className="space-y-1">
                <label className="font-semibold flex items-center gap-1.5" style={{ color: 'var(--comm-muted)' }}>
                  <Shield className="w-3.5 h-3.5" />
                  <span>{isAr ? 'خصوصية الرسائل الخاصة' : 'Direct Messages Privacy'}</span>
                </label>
                <select
                  value={editDmPolicy}
                  onChange={(e) => setEditDmPolicy(e.target.value as CommunityDmPolicy)}
                  className="w-full rounded-xl px-3 py-2 text-[13px] outline-none"
                  style={{
                    background: 'var(--comm-elevated)',
                    border: '1px solid var(--comm-line-strong)',
                    color: 'var(--comm-ink)',
                  }}
                >
                  <option value="requests">
                    {isAr ? 'الجميع (غير الأصدقاء عبر طلبات المراسلة)' : 'Everyone (Requests for non-friends)'}
                  </option>
                  <option value="friends_only">{isAr ? 'الأصدقاء فقط' : 'Friends only'}</option>
                  <option value="none">{isAr ? 'إغلاق الرسائل الجديدة' : 'Disable new messages'}</option>
                </select>
              </div>

              {editError && (
                <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-2.5 text-rose-400 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{editError}</span>
                </div>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
