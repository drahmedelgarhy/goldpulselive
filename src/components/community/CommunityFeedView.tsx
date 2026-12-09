import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Search,
  Loader2,
  X,
  Plus,
  Home,
  Bookmark,
  Users,
  RefreshCw,
} from 'lucide-react';
import {
  communityApi,
  type CommunityFeedMode,
  type CommunityPost,
  type CommunityProfile,
} from '../../services/communityService';
import { PostComposer } from './PostComposer';
import { PostCard } from './PostCard';
import { CommunityNativeAdCard } from './CommunityNativeAdCard';
import { CommunityDmIcon } from './CommunityDmIcon';
import { SafeAvatar } from './SafeAvatar';
import { VerifiedBadge } from './VerifiedBadge';

interface CommunityFeedViewProps {
  initialTag?: string;
  currentUserProfile: CommunityProfile | null;
  incomingRequestsCount: number;
  dmUnreadCount?: number;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  onRequireAuth: (mode: 'login' | 'register') => void;
  onNavigateProfile: (username: string) => void;
  onNavigatePost: (slug: string) => void;
  onNavigateRequests: () => void;
  onNavigateMessages: () => void;
  onTagUrlChange?: (tag: string | null) => void;
}

const FeedSkeleton: React.FC = () => (
  <div className="divide-y" style={{ borderColor: 'var(--comm-line)' }}>
    {[0, 1, 2].map((i) => (
      <div key={i} className="px-4 py-4 flex gap-3 animate-pulse">
        <div className="w-10 h-10 rounded-full shrink-0" style={{ background: 'var(--comm-pill)' }} />
        <div className="flex-1 space-y-2.5">
          <div className="h-3.5 w-32 rounded-full" style={{ background: 'var(--comm-pill)' }} />
          <div className="h-3 w-full rounded-full" style={{ background: 'var(--comm-elevated)' }} />
          <div className="h-3 w-4/5 rounded-full" style={{ background: 'var(--comm-elevated)' }} />
          {i === 0 && (
            <div className="w-full aspect-[4/3] rounded-2xl mt-2" style={{ background: 'var(--comm-elevated)' }} />
          )}
        </div>
      </div>
    ))}
  </div>
);

export const CommunityFeedView: React.FC<CommunityFeedViewProps> = ({
  initialTag,
  currentUserProfile,
  incomingRequestsCount,
  dmUnreadCount = 0,
  isLoggedIn,
  language,
  onRequireAuth,
  onNavigateProfile,
  onNavigatePost,
  onNavigateRequests,
  onNavigateMessages,
  onTagUrlChange,
}) => {
  const isAr = language === 'ar';

  const [mode, setMode] = useState<CommunityFeedMode>('all');
  const [activeTag, setActiveTag] = useState<string | null>(() => {
    if (initialTag?.trim()) return initialTag.trim();
    if (typeof window !== 'undefined') {
      const qTag = new URLSearchParams(window.location.search).get('tag');
      return qTag?.trim() || null;
    }
    return null;
  });

  useEffect(() => {
    if (!isLoggedIn && mode !== 'all') {
      setMode('all');
    }
  }, [isLoggedIn, mode]);

  useEffect(() => {
    const next = initialTag?.trim() || null;
    setActiveTag((prev) => (prev === next ? prev : next));
  }, [initialTag]);

  const updateTagFilter = (nextTag: string | null) => {
    const clean = nextTag?.trim() || null;
    setActiveTag(clean);
    onTagUrlChange?.(clean);
  };

  // Feed state
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Discovery (Suggested & Trending Tags)
  const [suggested, setSuggested] = useState<CommunityProfile[]>([]);
  const [followBusyIds, setFollowBusyIds] = useState<Record<string, boolean>>({});
  const [trendingTags, setTrendingTags] = useState<Array<{ tag: string; count: number }>>([]);

  // Collapsible Search (Members + Posts)
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [memberResults, setMemberResults] = useState<CommunityProfile[]>([]);
  const [memberSearching, setMemberSearching] = useState(false);

  // Composer trigger signal (for Desktop rail + button)
  const [composerSignal, setComposerSignal] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const loadMoreRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMsg(null), 2200);
  }, []);

  const fetchInitialFeed = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const page =
        mode === 'saved'
          ? await communityApi.getBookmarks(12, null)
          : await communityApi.getFeed({
              mode,
              tag: activeTag || undefined,
              q: appliedQuery || undefined,
              limit: 12,
            });
      setPosts(page.items);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر تحميل منشورات المجتمع.' : 'Failed to load community feed.'));
    } finally {
      setLoading(false);
    }
  }, [mode, activeTag, appliedQuery, isAr]);

  useEffect(() => {
    void fetchInitialFeed();
  }, [fetchInitialFeed]);

  // Load discovery sidebar & inline suggested people cleanly
  useEffect(() => {
    let cancelled = false;
    Promise.all([
      communityApi.getSuggestedProfiles(6).catch(() => ({ items: [] })),
      communityApi.getTrendingHashtags(8).catch(() => ({ items: [] })),
    ]).then(([sugRes, tagRes]) => {
      if (cancelled) return;
      setSuggested(sugRes.items || []);
      setTrendingTags(tagRes.items || []);
    });
    return () => {
      cancelled = true;
    };
  }, [isLoggedIn]);

  const fetchMore = useCallback(async () => {
    if (!hasMore || !nextCursor || loadingMore || loading) return;
    setLoadingMore(true);
    try {
      const page =
        mode === 'saved'
          ? await communityApi.getBookmarks(12, nextCursor)
          : await communityApi.getFeed({
              mode,
              tag: activeTag || undefined,
              q: appliedQuery || undefined,
              limit: 12,
              cursor: nextCursor,
            });
      setPosts((prev) => {
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const item of page.items) {
          if (!seen.has(item.id)) merged.push(item);
        }
        return merged;
      });
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    } catch {
      // keep existing posts
    } finally {
      setLoadingMore(false);
    }
  }, [hasMore, nextCursor, loadingMore, loading, mode, activeTag, appliedQuery]);

  useEffect(() => {
    const el = loadMoreRef.current;
    if (!el || !hasMore) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) void fetchMore();
      },
      { rootMargin: '260px' }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [hasMore, fetchMore]);

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    setAppliedQuery(q);
    if (!q) {
      setMemberResults([]);
      return;
    }
    setMemberSearching(true);
    try {
      const res = await communityApi.searchProfiles(q, 8, 0);
      setMemberResults(res.items || []);
    } catch {
      setMemberResults([]);
    } finally {
      setMemberSearching(false);
    }
  };

  const toggleSearchBar = () => {
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.setTimeout(() => searchInputRef.current?.focus(), 60);
      } else {
        setSearchInput('');
        setAppliedQuery('');
        setMemberResults([]);
      }
      return next;
    });
  };

  const handleToggleSuggestFollow = async (target: CommunityProfile) => {
    if (!isLoggedIn) {
      onRequireAuth('login');
      return;
    }
    if (followBusyIds[target.userId]) return;
    const isCurrentlyFollowing = Boolean(target.relationship?.following.isFollowing);
    setFollowBusyIds((p) => ({ ...p, [target.userId]: true }));
    try {
      const res = isCurrentlyFollowing
        ? await communityApi.unfollowUser(target.userId)
        : await communityApi.followUser(target.userId);
      setSuggested((prev) =>
        prev.map((u) =>
          u.userId === target.userId
            ? { ...u, followersCount: res.targetFollowersCount, relationship: res.relationship }
            : u
        )
      );
      setPosts((prev) =>
        prev.map((post) =>
          post.author.userId === target.userId
            ? { ...post, author: { ...post.author, relationship: res.relationship } }
            : post
        )
      );
      showToast(
        isCurrentlyFollowing
          ? isAr
            ? 'تم إلغاء المتابعة'
            : 'Unfollowed'
          : isAr
            ? `بدأت متابعة ${target.displayName}`
            : `Following ${target.displayName}`
      );
    } catch {
      // ignore
    } finally {
      setFollowBusyIds((p) => ({ ...p, [target.userId]: false }));
    }
  };

  const handleAuthorQuickFollowed = (authorId: string) => {
    setSuggested((prev) => prev.filter((u) => u.userId !== authorId));
    setPosts((prev) =>
      prev.map((p) =>
        p.author.userId === authorId && p.author.relationship
          ? {
              ...p,
              author: {
                ...p.author,
                relationship: {
                  ...p.author.relationship,
                  following: { ...p.author.relationship.following, isFollowing: true },
                },
              },
            }
          : p
      )
    );
  };

  const switchMode = (nextMode: CommunityFeedMode) => {
    if ((nextMode === 'connections' || nextMode === 'saved' || nextMode === 'mine') && !isLoggedIn) {
      onRequireAuth('login');
      return;
    }
    setMode(nextMode);
  };

  const renderInlineSuggestedStrip = () => {
    if (suggested.length === 0) return null;
    return (
      <section
        className="px-4 py-3.5 xl:hidden"
        style={{ borderBottom: '1px solid var(--comm-line)' }}
      >
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-[13px] font-bold" style={{ color: 'var(--comm-muted)' }}>
            {isAr ? 'مقترحون للمتابعة' : 'Suggested for you'}
          </span>
          <button
            type="button"
            onClick={toggleSearchBar}
            className="text-xs font-semibold cursor-pointer"
            style={{ color: 'var(--comm-blue)' }}
          >
            {isAr ? 'اكتشف المزيد' : 'See more'}
          </button>
        </div>

        <div className="flex gap-2.5 overflow-x-auto gp-comm-no-sb pb-0.5">
          {suggested.map((u) => {
            const isFollowing = Boolean(u.relationship?.following.isFollowing);
            return (
              <div
                key={u.userId}
                className="w-[144px] shrink-0 rounded-2xl p-3 flex flex-col items-center text-center gap-2"
                style={{
                  background: 'var(--comm-elevated)',
                  border: '1px solid var(--comm-line)',
                }}
              >
                <button
                  type="button"
                  onClick={() => onNavigateProfile(u.username)}
                  className="cursor-pointer"
                >
                  <SafeAvatar url={u.avatarUrl} name={u.displayName} size="lg" />
                </button>
                <div className="w-full min-w-0">
                  <div
                    className="w-full text-[13px] font-bold flex items-center justify-center gap-1 min-w-0"
                    style={{ color: 'var(--comm-ink)' }}
                  >
                    <button
                      type="button"
                      onClick={() => onNavigateProfile(u.username)}
                      className="truncate cursor-pointer hover:underline"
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
                      size={13}
                    />
                  </div>
                  <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--comm-muted)' }}>
                    {u.city || u.bio || `@${u.username}`}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(followBusyIds[u.userId])}
                  data-preserve-dark={!isFollowing ? 'true' : undefined}
                  onClick={() => void handleToggleSuggestFollow(u)}
                  className={`w-full py-1.5 rounded-[10px] text-xs font-bold transition cursor-pointer disabled:opacity-50 ${
                    isFollowing ? 'gp-comm-btn-outline' : 'gp-comm-btn-primary'
                  }`}
                >
                  {isFollowing ? (isAr ? 'تتابعه' : 'Following') : isAr ? 'متابعة' : 'Follow'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  const hasDiscoveryAside = suggested.length > 0 || trendingTags.length > 0;

  return (
    <div className="w-full max-w-[1220px] mx-auto lg:px-4 xl:px-6 pb-8">
      <div
        className={
          hasDiscoveryAside
            ? 'lg:grid lg:grid-cols-[68px_minmax(0,640px)] xl:grid-cols-[72px_minmax(0,640px)_300px] lg:justify-center lg:gap-7 items-start'
            : 'lg:grid lg:grid-cols-[72px_minmax(0,640px)_72px] lg:justify-center lg:gap-6 items-start'
        }
      >
        {/* DESKTOP START RAIL (Icon-only Threads Web Navigation) */}
        <aside className="hidden lg:flex flex-col items-center gap-2 sticky top-24 pt-12">
          <button
            type="button"
            title={isAr ? 'الخلاصة' : 'Feed'}
            onClick={() => switchMode('all')}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{
              color: mode === 'all' || mode === 'connections' ? 'var(--comm-ink)' : 'var(--comm-muted)',
              background: mode === 'all' ? 'var(--comm-hover)' : 'transparent',
            }}
          >
            <Home className="w-6 h-6" strokeWidth={mode === 'all' ? 2.2 : 1.75} />
          </button>

          <button
            type="button"
            title={isAr ? 'بحث' : 'Search'}
            onClick={toggleSearchBar}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{
              color: searchOpen ? 'var(--comm-ink)' : 'var(--comm-muted)',
              background: searchOpen ? 'var(--comm-hover)' : 'transparent',
            }}
          >
            <Search className="w-[22px] h-[22px]" strokeWidth={1.85} />
          </button>

          <button
            type="button"
            title={isAr ? 'منشور جديد' : 'New post'}
            onClick={() => setComposerSignal((s) => s + 1)}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer hover:opacity-85"
            style={{
              background: 'var(--comm-elevated)',
              border: '1px solid var(--comm-line-strong)',
              color: 'var(--comm-ink)',
            }}
          >
            <Plus className="w-[22px] h-[22px]" strokeWidth={2.1} />
          </button>

          <button
            type="button"
            data-testid="desktop-rail-messages"
            title={isAr ? 'الرسائل الخاصة' : 'Direct Messages'}
            onClick={onNavigateMessages}
            className="relative w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{ color: 'var(--comm-muted)' }}
          >
            <CommunityDmIcon className="w-[22px] h-[22px]" strokeWidth={1.85} />
            {dmUnreadCount > 0 && (
              <span
                data-preserve-dark="true"
                className="absolute top-1.5 left-2 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white gp-comm-num"
                style={{ background: '#0095F6', color: '#FFFFFF' }}
              >
                {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="desktop-rail-requests"
            title={isAr ? 'طلبات الصداقة' : 'Friend Requests'}
            onClick={onNavigateRequests}
            className="relative w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{ color: 'var(--comm-muted)' }}
          >
            <Users className="w-[22px] h-[22px]" strokeWidth={1.8} />
            {incomingRequestsCount > 0 && (
              <span
                data-preserve-dark="true"
                className="absolute top-1.5 left-2 min-w-[16px] h-[16px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white gp-comm-num"
                style={{ background: '#FF3040', color: '#FFFFFF' }}
              >
                {incomingRequestsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            data-testid="desktop-rail-saved"
            title={isAr ? 'المحفوظات' : 'Saved'}
            onClick={() => switchMode(mode === 'saved' ? 'all' : 'saved')}
            className="w-[52px] h-12 rounded-2xl flex items-center justify-center transition cursor-pointer"
            style={{
              color: mode === 'saved' ? 'var(--comm-ink)' : 'var(--comm-muted)',
              background: mode === 'saved' ? 'var(--comm-hover)' : 'transparent',
            }}
          >
            <Bookmark
              className="w-[21px] h-[21px]"
              strokeWidth={1.8}
              fill={mode === 'saved' ? 'currentColor' : 'none'}
            />
          </button>
        </aside>

        {/* CENTER ELEVATED THREADS COLUMN */}
        <div className="w-full min-w-0">
          {/* Desktop Centered Threads Tabs (above the floating column) */}
          <div className="hidden lg:flex items-center justify-center gap-8 h-10 mb-2">
            {mode === 'saved' ? (
              <div className="flex items-center gap-3">
                <span className="text-[15px] font-bold">{isAr ? 'المنشورات المحفوظة' : 'Saved posts'}</span>
                <button
                  type="button"
                  onClick={() => switchMode('all')}
                  className="text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--comm-blue)' }}
                >
                  {isAr ? 'العودة للخلاصة' : 'Back to feed'}
                </button>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => switchMode('all')}
                  className="relative h-full px-1 text-[14.5px] font-semibold transition cursor-pointer"
                  style={{
                    color: mode === 'all' ? 'var(--comm-ink)' : 'var(--comm-muted)',
                    fontWeight: mode === 'all' ? 700 : 600,
                  }}
                >
                  {isAr ? 'لك' : 'For you'}
                  {mode === 'all' && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[2px] rounded-full"
                      style={{ background: 'var(--comm-ink)' }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('connections')}
                  className="relative h-full px-1 text-[14.5px] font-semibold transition cursor-pointer"
                  style={{
                    color: mode === 'connections' ? 'var(--comm-ink)' : 'var(--comm-muted)',
                    fontWeight: mode === 'connections' ? 700 : 600,
                  }}
                >
                  {isAr ? 'المتابَعون' : 'Following'}
                  {mode === 'connections' && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[2px] rounded-full"
                      style={{ background: 'var(--comm-ink)' }}
                    />
                  )}
                </button>
              </>
            )}
          </div>

          {/* Mobile Sticky Ultra-Clean 44px Threads Sub-Bar (ZERO bulky card header!) */}
          <div
            className="lg:hidden sticky top-0 z-20"
            style={{
              background: 'var(--comm-glass)',
              backdropFilter: 'blur(16px)',
              borderBottom: '1px solid var(--comm-line)',
            }}
          >
            <div className="h-[44px] px-4 flex items-center justify-between">
              <div className="flex items-center gap-6 h-full">
                <button
                  type="button"
                  data-testid="tab-feed-all"
                  onClick={() => switchMode('all')}
                  className="relative h-full px-0.5 text-[14.5px] flex items-center cursor-pointer"
                  style={{
                    color: mode === 'all' ? 'var(--comm-ink)' : 'var(--comm-muted)',
                    fontWeight: mode === 'all' ? 700 : 600,
                  }}
                >
                  {isAr ? 'لك' : 'For you'}
                  {mode === 'all' && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[2px] rounded-full"
                      style={{ background: 'var(--comm-ink)' }}
                    />
                  )}
                </button>
                <button
                  type="button"
                  data-testid="tab-feed-connections"
                  onClick={() => switchMode('connections')}
                  className="relative h-full px-0.5 text-[14.5px] flex items-center cursor-pointer"
                  style={{
                    color: mode === 'connections' ? 'var(--comm-ink)' : 'var(--comm-muted)',
                    fontWeight: mode === 'connections' ? 700 : 600,
                  }}
                >
                  {isAr ? 'المتابَعون' : 'Following'}
                  {mode === 'connections' && (
                    <span
                      className="absolute bottom-0 inset-x-0 h-[2px] rounded-full"
                      style={{ background: 'var(--comm-ink)' }}
                    />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-0.5" style={{ color: 'var(--comm-ink-2)' }}>
                <button
                  type="button"
                  onClick={toggleSearchBar}
                  title={isAr ? 'بحث' : 'Search'}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer"
                  style={searchOpen ? { background: 'var(--comm-hover)', color: 'var(--comm-ink)' } : undefined}
                >
                  <Search className="w-[17px] h-[17px]" strokeWidth={1.85} />
                </button>

                <button
                  type="button"
                  data-testid="btn-community-saved"
                  onClick={() => switchMode(mode === 'saved' ? 'all' : 'saved')}
                  title={isAr ? 'المحفوظات' : 'Saved'}
                  className="w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer"
                  style={mode === 'saved' ? { background: 'var(--comm-hover)', color: 'var(--comm-ink)' } : undefined}
                >
                  <Bookmark
                    className="w-[16px] h-[16px]"
                    strokeWidth={1.85}
                    fill={mode === 'saved' ? 'currentColor' : 'none'}
                  />
                </button>

                <button
                  type="button"
                  data-testid="btn-community-messages"
                  onClick={onNavigateMessages}
                  title={isAr ? 'الرسائل الخاصة' : 'Direct Messages'}
                  className="relative w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer"
                >
                  <CommunityDmIcon className="w-[18px] h-[18px]" strokeWidth={1.9} />
                  {dmUnreadCount > 0 && (
                    <span
                      data-preserve-dark="true"
                      className="absolute top-0 left-0 min-w-[15px] h-[15px] px-1 rounded-full text-[9.5px] font-bold flex items-center justify-center text-white gp-comm-num"
                      style={{ background: '#0095F6', color: '#FFFFFF' }}
                    >
                      {dmUnreadCount > 99 ? '99+' : dmUnreadCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  data-testid="btn-community-requests"
                  onClick={onNavigateRequests}
                  title={isAr ? 'طلبات الصداقة' : 'Friend Requests'}
                  className="relative w-8 h-8 rounded-full flex items-center justify-center transition cursor-pointer"
                >
                  <Users className="w-[17px] h-[17px]" strokeWidth={1.85} />
                  {incomingRequestsCount > 0 && (
                    <span
                      data-preserve-dark="true"
                      className="absolute top-0 left-0 min-w-[15px] h-[15px] px-1 rounded-full text-[9.5px] font-bold flex items-center justify-center text-white gp-comm-num"
                      style={{ background: '#FF3040', color: '#FFFFFF' }}
                    >
                      {incomingRequestsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Main Elevated Column Surface (Full-bleed on Mobile, Iconic Rounded Floating Column on Desktop) */}
          <div
            className="lg:rounded-[26px] overflow-hidden"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line)',
              boxShadow: 'var(--comm-col-shadow)',
            }}
          >
            {/* Collapsible Pill Search Panel */}
            {searchOpen && (
              <div
                className="px-4 py-3 space-y-2.5"
                style={{ borderBottom: '1px solid var(--comm-line)', background: 'var(--comm-elevated)' }}
              >
                <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                  <div
                    className="flex-1 flex items-center gap-2 rounded-2xl px-3.5 py-2"
                    style={{
                      background: 'var(--comm-column)',
                      border: '1px solid var(--comm-line-strong)',
                    }}
                  >
                    <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--comm-muted)' }} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder={isAr ? 'ابحث عن أشخاص أو مواضيع...' : 'Search people or posts...'}
                      className="w-full bg-transparent text-[13.5px] outline-none"
                      style={{ color: 'var(--comm-ink)' }}
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchInput('');
                          setAppliedQuery('');
                          setMemberResults([]);
                        }}
                        className="cursor-pointer"
                        style={{ color: 'var(--comm-muted)' }}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    data-preserve-dark="true"
                    className="gp-comm-btn-primary px-4 py-2 rounded-2xl text-xs font-bold cursor-pointer"
                  >
                    {memberSearching ? <Loader2 className="w-4 h-4 animate-spin" /> : isAr ? 'بحث' : 'Search'}
                  </button>
                </form>

                {/* Matching People Results */}
                {memberResults.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11.5px] font-bold" style={{ color: 'var(--comm-muted)' }}>
                      {isAr ? 'أشخاص مطابقون' : 'Matching people'}
                    </div>
                    <div className="flex gap-2 overflow-x-auto gp-comm-no-sb pb-0.5">
                      {memberResults.map((m) => (
                        <button
                          key={m.userId}
                          type="button"
                          onClick={() => onNavigateProfile(m.username)}
                          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full shrink-0 cursor-pointer transition hover:opacity-85"
                          style={{
                            background: 'var(--comm-column)',
                            border: '1px solid var(--comm-line)',
                          }}
                        >
                          <SafeAvatar url={m.avatarUrl} name={m.displayName} size="sm" className="w-6 h-6 text-[10px]" />
                          <span className="text-xs font-bold">{m.displayName}</span>
                          <VerifiedBadge
                            isVerified={m.isVerified}
                            verificationSource={m.verificationSource}
                            language={language}
                            size={12}
                            interactive={false}
                          />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Saved Banner on Mobile */}
            {mode === 'saved' && (
              <div
                className="lg:hidden px-4 py-3 flex items-center justify-between"
                style={{ borderBottom: '1px solid var(--comm-line)', background: 'var(--comm-elevated)' }}
              >
                <span className="text-sm font-bold">{isAr ? 'المنشورات المحفوظة' : 'Saved posts'}</span>
                <button
                  type="button"
                  onClick={() => switchMode('all')}
                  className="text-xs font-semibold cursor-pointer"
                  style={{ color: 'var(--comm-blue)' }}
                >
                  {isAr ? 'العودة للخلاصة' : 'Back to feed'}
                </button>
              </div>
            )}

            {/* Active Hashtag Filter Banner */}
            {activeTag && (
              <div
                className="px-4 py-2.5 flex items-center justify-between text-xs"
                style={{ borderBottom: '1px solid var(--comm-line)', background: 'var(--comm-elevated)' }}
              >
                <span className="font-semibold">
                  {isAr ? 'عرض منشورات الوسم:' : 'Showing tag:'}{' '}
                  <strong style={{ color: 'var(--comm-blue)' }}>#{activeTag}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => updateTagFilter(null)}
                  className="font-semibold cursor-pointer"
                  style={{ color: 'var(--comm-muted)' }}
                >
                  {isAr ? 'إلغاء ✕' : 'Clear ✕'}
                </button>
              </div>
            )}

            {/* Slim 1-Row Inline Threads Composer */}
            {mode !== 'saved' && (
              <PostComposer
                currentUserProfile={currentUserProfile}
                isLoggedIn={isLoggedIn}
                language={language}
                externalOpenSignal={composerSignal}
                onRequireAuth={() => onRequireAuth('login')}
                onNavigateProfile={onNavigateProfile}
                onPostCreated={(created) => {
                  setPosts((prev) => [created, ...prev]);
                  showToast(isAr ? 'تم نشر منشورك ✨' : 'Published ✨');
                }}
              />
            )}

            {/* Error State */}
            {errorMsg && (
              <div className="p-6 text-center space-y-3">
                <p className="text-xs text-rose-400 font-semibold">{errorMsg}</p>
                <button
                  type="button"
                  onClick={() => void fetchInitialFeed()}
                  className="gp-comm-btn-outline px-4 py-1.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'إعادة المحاولة' : 'Retry'}</span>
                </button>
              </div>
            )}

            {/* Loading Skeletons */}
            {loading && <FeedSkeleton />}

            {/* Empty State */}
            {!loading && !errorMsg && posts.length === 0 && (
              <div className="py-14 px-6 text-center space-y-3">
                <p className="text-[14px] font-semibold" style={{ color: 'var(--comm-ink-2)' }}>
                  {mode === 'saved'
                    ? isAr
                      ? 'لا توجد منشورات محفوظة بعد'
                      : 'No saved posts yet'
                    : mode === 'connections'
                      ? isAr
                        ? 'لا توجد منشورات بعد من الأشخاص الذين تتابعهم'
                        : 'No posts yet from people you follow'
                      : isAr
                        ? 'لا توجد منشورات مطابقة حاليًا — كن أول من يبدأ الحديث!'
                        : 'No posts yet — start the conversation!'}
                </p>
                {mode !== 'saved' && (
                  <button
                    type="button"
                    data-preserve-dark="true"
                    onClick={() => setComposerSignal((s) => s + 1)}
                    className="gp-comm-btn-primary px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
                  >
                    {isAr ? 'اكتب أول منشور' : 'Write first post'}
                  </button>
                )}
              </div>
            )}

            {/* Seamless Threads Feed Stream */}
            {!loading &&
              posts.map((post, idx) => (
                <React.Fragment key={post.id}>
                  <PostCard
                    post={post}
                    isLoggedIn={isLoggedIn}
                    language={language}
                    onRequireAuth={() => onRequireAuth('login')}
                    onNavigateProfile={onNavigateProfile}
                    onNavigatePost={onNavigatePost}
                    onSelectHashtag={(tag) => updateTagFilter(tag)}
                    onPostUpdated={(updated) => {
                      setPosts((prev) =>
                        mode === 'saved' && !updated.savedByMe
                          ? prev.filter((p) => p.id !== updated.id)
                          : prev.map((p) => (p.id === updated.id ? updated : p))
                      );
                    }}
                    onPostDeleted={(deletedId) => {
                      setPosts((prev) => prev.filter((p) => p.id !== deletedId));
                    }}
                    onAuthorFollowed={handleAuthorQuickFollowed}
                    onToast={showToast}
                  />

                  {/* Sleek Inline Suggested People Strip (Mobile & Tablet) */}
                  {idx === 1 && mode === 'all' && renderInlineSuggestedStrip()}

                  {/* Web-Only Native Ad (strictly hidden on Capacitor Android) */}
                  {idx === 3 && mode === 'all' && (
                    <div className="px-4 py-3 xl:hidden" style={{ borderBottom: '1px solid var(--comm-line)' }}>
                      <CommunityNativeAdCard language={language} routeKey={`community-feed-${mode}`} />
                    </div>
                  )}
                </React.Fragment>
              ))}

            {/* Infinite Scroll Sentinel */}
            <div ref={loadMoreRef} className="py-4 flex justify-center">
              {loadingMore && (
                <Loader2 className="w-5 h-5 animate-spin" style={{ color: 'var(--comm-muted)' }} />
              )}
              {!loading && !loadingMore && hasMore && (
                <button
                  type="button"
                  onClick={() => void fetchMore()}
                  className="gp-comm-btn-outline px-4 py-1.5 rounded-full text-xs font-semibold cursor-pointer"
                >
                  {isAr ? 'عرض المزيد' : 'Load more'}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* DESKTOP END ASIDE (Suggested People + Active Hashtags + Web-Only Ad) */}
        {hasDiscoveryAside ? (
          <aside className="hidden xl:flex flex-col gap-4 sticky top-24 pt-12">
          {suggested.length > 0 && (
            <div
              className="rounded-[22px] p-4"
              style={{
                background: 'var(--comm-column)',
                border: '1px solid var(--comm-line)',
              }}
            >
              <h3 className="text-[13.5px] font-bold mb-2.5" style={{ color: 'var(--comm-ink)' }}>
                {isAr ? 'مقترحون للمتابعة' : 'Suggested to follow'}
              </h3>
              <div className="divide-y" style={{ borderColor: 'var(--comm-line)' }}>
                {suggested.slice(0, 4).map((u) => {
                  const isFollowing = Boolean(u.relationship?.following.isFollowing);
                  return (
                    <div key={u.userId} className="py-2.5 flex items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2.5 min-w-0 text-start">
                        <button
                          type="button"
                          onClick={() => onNavigateProfile(u.username)}
                          className="shrink-0 cursor-pointer"
                        >
                          <SafeAvatar url={u.avatarUrl} name={u.displayName} size="md" className="w-[38px] h-[38px]" />
                        </button>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold flex items-center gap-1 min-w-0">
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
                              size={13}
                            />
                          </div>
                          <div className="text-[11.5px] truncate" style={{ color: 'var(--comm-muted)' }}>
                            {u.city || u.bio || `@${u.username}`}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={Boolean(followBusyIds[u.userId])}
                        data-preserve-dark={!isFollowing ? 'true' : undefined}
                        onClick={() => void handleToggleSuggestFollow(u)}
                        className={`px-3 py-1.5 rounded-[10px] text-xs font-bold shrink-0 cursor-pointer transition disabled:opacity-50 ${
                          isFollowing ? 'gp-comm-btn-outline' : 'gp-comm-btn-primary'
                        }`}
                      >
                        {isFollowing ? (isAr ? 'تتابعه' : 'Following') : isAr ? 'متابعة' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {trendingTags.length > 0 && (
            <div
              className="rounded-[22px] p-4"
              style={{
                background: 'var(--comm-column)',
                border: '1px solid var(--comm-line)',
              }}
            >
              <h3 className="text-[13.5px] font-bold mb-2.5" style={{ color: 'var(--comm-ink)' }}>
                {isAr ? 'مواضيع نشطة الآن' : 'Active topics'}
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {trendingTags.map((item) => {
                  const isAct = activeTag?.toLowerCase() === item.tag.toLowerCase();
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => updateTagFilter(isAct ? null : item.tag)}
                      className="px-3 py-1 rounded-full text-xs font-medium transition cursor-pointer"
                      style={{
                        background: isAct ? 'var(--comm-pill)' : 'var(--comm-elevated)',
                        border: `1px solid ${isAct ? 'var(--comm-ink)' : 'var(--comm-line)'}`,
                        color: isAct ? 'var(--comm-ink)' : 'var(--comm-ink-2)',
                      }}
                    >
                      #{item.tag}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Web-Only Native Ad Slot on Desktop Sidebar (automatically hidden on native Android app) */}
          <CommunityNativeAdCard language={language} routeKey="community-desktop-aside" />
        </aside>
        ) : (
          <div className="hidden lg:block" aria-hidden="true" />
        )}
      </div>

      {/* Subtle Floating Toast */}
      {toastMsg && (
        <div
          data-preserve-dark="true"
          style={{ bottom: 'calc(var(--gp-bottom-nav-total-height, 86px) + 14px)' }}
          className="gp-comm-btn-primary fixed lg:!bottom-6 left-1/2 -translate-x-1/2 z-[125] px-4 py-2 rounded-full text-xs font-bold shadow-2xl gp-comm-dock-pop"
        >
          {toastMsg}
        </div>
      )}
    </div>
  );
};
