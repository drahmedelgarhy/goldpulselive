import React, { useEffect, useState } from 'react';
import { authService } from '../../services/authService';
import { communityApi, type CommunityDmUnreadSummary, type CommunityProfile } from '../../services/communityService';
import { CommunityFeedView } from './CommunityFeedView';
import { CommunityMessagesView } from './CommunityMessagesView';
import { CommunityPostDetailPage } from './CommunityPostDetailPage';
import { CommunityProfilePage } from './CommunityProfilePage';

export interface CommunityHubPageProps {
  section: 'feed' | 'post' | 'profile' | 'requests' | 'messages';
  slug?: string;
  initialTag?: string;
  language: 'ar' | 'en';
  onOpenAuth: (mode: 'login' | 'register') => void;
  onNavigatePath: (path: string) => void;
}

export const CommunityHubPage: React.FC<CommunityHubPageProps> = ({
  section,
  slug,
  initialTag,
  language,
  onOpenAuth,
  onNavigatePath,
}) => {
  const [authVersion, setAuthVersion] = useState(0);
  const [myProfile, setMyProfile] = useState<CommunityProfile | null>(null);
  const [myProfileLoading, setMyProfileLoading] = useState(false);
  const [myProfileError, setMyProfileError] = useState<string | null>(null);
  const [incomingReqCount, setIncomingReqCount] = useState(0);
  const [dmUnreadCount, setDmUnreadCount] = useState(0);
  const [profileReloadNonce, setProfileReloadNonce] = useState(0);

  const authUser = authService.getCurrentUser();
  const isLoggedIn = Boolean(authUser?.id && authService.isLoggedIn());

  useEffect(() => {
    const unsub = authService.subscribe(() => setAuthVersion((v) => v + 1));
    return () => unsub();
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!isLoggedIn) {
      setMyProfile(null);
      setMyProfileLoading(false);
      setMyProfileError(null);
      setIncomingReqCount(0);
      setDmUnreadCount(0);
      return;
    }

    setMyProfileLoading(true);
    setMyProfileError(null);
    Promise.all([
      communityApi.getMyProfile().catch((err: any) => ({ _error: err?.message || 'failed' })),
      communityApi.getIncomingRequests(1, 0).catch(() => null),
      communityApi.getDmUnreadSummary().catch(() => null),
    ]).then(([profRes, reqRes, dmRes]: any[]) => {
      if (cancelled) return;
      if (profRes?.profile) {
        setMyProfile(profRes.profile);
        setMyProfileError(null);
      } else if (profRes?._error) {
        setMyProfileError(
          language === 'ar'
            ? 'تعذر تحميل ملفك الشخصي في المجتمع. تأكد من اتصالك وحاول مجددًا.'
            : 'Unable to load your community profile. Please try again.'
        );
      }
      if (reqRes) setIncomingReqCount(Number(reqRes.total || 0));
      if (dmRes) setDmUnreadCount(Number(dmRes.totalBadge || 0));
      setMyProfileLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [isLoggedIn, authVersion, section, profileReloadNonce, language]);

  // Keep DM unread badge live across Feed & Profile views when not inside the Messages view itself
  useEffect(() => {
    if (!isLoggedIn || section === 'messages') return;
    const unsub = communityApi.subscribeDmStream((ev) => {
      if (ev.event === 'dm:message' || ev.event === 'dm:request_accepted' || ev.event === 'dm:block_changed') {
        void communityApi
          .getDmUnreadSummary()
          .then((s) => setDmUnreadCount(Number(s.totalBadge || 0)))
          .catch(() => {});
      }
    });
    return () => unsub();
  }, [isLoggedIn, section]);

  const navigateFeed = (tag?: string) => {
    if (tag && tag.trim()) {
      onNavigatePath(`/community?tag=${encodeURIComponent(tag.trim())}`);
    } else {
      onNavigatePath('/community');
    }
  };
  const navigateProfile = (username: string) => onNavigatePath(`/community/u/${encodeURIComponent(username)}`);
  const navigatePost = (postSlug: string) => onNavigatePath(`/community/post/${encodeURIComponent(postSlug)}`);
  const navigateMessages = (conversationId?: string | null) => {
    if (!isLoggedIn) {
      onOpenAuth('login');
      return;
    }
    if (conversationId) {
      onNavigatePath(`/community/messages/${encodeURIComponent(conversationId)}`);
    } else {
      onNavigatePath('/community/messages');
    }
  };
  const handleStartDirectMessage = async (targetUserId: string) => {
    if (!isLoggedIn) {
      onOpenAuth('login');
      return;
    }
    try {
      const res = await communityApi.startDmConversation(targetUserId);
      onNavigatePath(`/community/messages/${encodeURIComponent(res.conversation.id)}`);
    } catch (err: any) {
      throw err;
    }
  };
  const handleDmUnreadSummaryChange = (summary: CommunityDmUnreadSummary) => {
    setDmUnreadCount(Number(summary.totalBadge || 0));
  };
  const handleIncomingRequestsDelta = (delta: number) => {
    setIncomingReqCount((prev) => Math.max(0, prev + delta));
  };
  const navigateRequests = () => {
    if (!isLoggedIn) {
      onOpenAuth('login');
      return;
    }
    if (myProfile) {
      onNavigatePath(`/community/requests`);
    } else {
      onNavigatePath('/community/requests');
    }
  };

  return (
    <div
      className="gp-community-scope -mt-2.5 -mx-3 sm:-mt-4 sm:-mx-5 lg:mt-0 lg:mx-0 lg:py-3"
      data-testid="goldprice-community-root"
      dir={language === 'ar' ? 'rtl' : 'ltr'}
    >
      {section === 'messages' ? (
        <CommunityMessagesView
          currentUserId={authUser?.id || null}
          isAuthenticated={isLoggedIn}
          myProfile={myProfile}
          language={language}
          initialConversationId={slug || null}
          onRequireAuth={() => onOpenAuth('login')}
          onNavigateFeed={() => navigateFeed()}
          onNavigateRequests={navigateRequests}
          onNavigateProfile={navigateProfile}
          onSelectConversationUrl={(convId) =>
            onNavigatePath(convId ? `/community/messages/${encodeURIComponent(convId)}` : '/community/messages')
          }
          onUnreadSummaryChange={handleDmUnreadSummaryChange}
          onRefreshMyProfile={() => setProfileReloadNonce((n) => n + 1)}
        />
      ) : section === 'post' && slug ? (
        <CommunityPostDetailPage
          slug={slug}
          isLoggedIn={isLoggedIn}
          language={language}
          onRequireAuth={onOpenAuth}
          onNavigateFeed={() => navigateFeed()}
          onNavigateProfile={navigateProfile}
          onSelectHashtag={(tag) => navigateFeed(tag)}
        />
      ) : section === 'profile' && slug ? (
        slug.toLowerCase() === 'me' ? (
          !isLoggedIn ? (
            <div
              className="max-w-lg mx-auto my-8 rounded-[24px] text-center p-6 space-y-3"
              style={{
                background: 'var(--comm-column)',
                border: '1px solid var(--comm-line)',
                boxShadow: 'var(--comm-col-shadow)',
                color: 'var(--comm-ink)',
              }}
            >
              <h1 className="text-base font-bold">
                {language === 'ar' ? 'ملفك في مجتمع نبض الذهب مباشر' : 'Your Community Profile'}
              </h1>
              <button
                type="button"
                data-preserve-dark="true"
                onClick={() => onOpenAuth('login')}
                className="gp-comm-btn-primary px-5 py-2 rounded-full text-xs font-bold cursor-pointer transition"
              >
                {language === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
            </div>
          ) : myProfile ? (
            <CommunityProfilePage
              username={myProfile.username}
              currentUserId={authUser?.id || null}
              isLoggedIn={isLoggedIn}
              language={language}
              onRequireAuth={onOpenAuth}
              onNavigateFeed={() => navigateFeed()}
              onNavigateProfile={navigateProfile}
              onNavigatePost={navigatePost}
              onNavigateMessages={() => navigateMessages()}
              onStartDirectMessage={handleStartDirectMessage}
              onSelectHashtag={(tag) => navigateFeed(tag)}
              onMyProfileUpdated={(p) => setMyProfile(p)}
              onIncomingRequestsDelta={handleIncomingRequestsDelta}
            />
          ) : (
            <div className="max-w-lg mx-auto py-16 text-center text-xs text-[#8A8F99]">
              {language === 'ar' ? 'جارٍ تحميل ملفك في المجتمع...' : 'Loading your community profile...'}
            </div>
          )
        ) : (
          <CommunityProfilePage
            username={slug}
            currentUserId={authUser?.id || null}
            isLoggedIn={isLoggedIn}
            language={language}
            onRequireAuth={onOpenAuth}
            onNavigateFeed={() => navigateFeed()}
            onNavigateProfile={navigateProfile}
            onNavigatePost={navigatePost}
            onNavigateMessages={() => navigateMessages()}
            onStartDirectMessage={handleStartDirectMessage}
            onSelectHashtag={(tag) => navigateFeed(tag)}
            onMyProfileUpdated={(p) => setMyProfile(p)}
            onIncomingRequestsDelta={handleIncomingRequestsDelta}
          />
        )
      ) : section === 'requests' ? (
        !isLoggedIn ? (
          <div
            data-testid="community-requests-guest-card"
            className="max-w-lg mx-auto my-8 rounded-[24px] text-center p-6 space-y-3"
            style={{
              background: 'var(--comm-column)',
              border: '1px solid var(--comm-line)',
              boxShadow: 'var(--comm-col-shadow)',
              color: 'var(--comm-ink)',
            }}
          >
            <h1 className="text-base font-bold">
              {language === 'ar' ? 'طلبات الصداقة في المجتمع' : 'Friend Requests'}
            </h1>
            <p className="text-xs" style={{ color: 'var(--comm-muted)' }}>
              {language === 'ar'
                ? 'سجّل الدخول لعرض وإدارة طلبات الصداقة الواردة والصادرة.'
                : 'Sign in to view and manage your incoming and outgoing friend requests.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              <button
                type="button"
                data-preserve-dark="true"
                onClick={() => onOpenAuth('login')}
                className="gp-comm-btn-primary px-5 py-2 rounded-full text-xs font-bold cursor-pointer transition"
              >
                {language === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
              </button>
              <button
                type="button"
                onClick={() => navigateFeed()}
                className="gp-comm-btn-outline px-4 py-2 rounded-full text-xs font-semibold cursor-pointer transition"
              >
                {language === 'ar' ? 'العودة للمجتمع' : 'Back to Community'}
              </button>
            </div>
          </div>
        ) : myProfile ? (
          <CommunityProfilePage
            username={myProfile.username}
            initialTab="requests"
            currentUserId={authUser?.id || null}
            isLoggedIn={isLoggedIn}
            language={language}
            onRequireAuth={onOpenAuth}
            onNavigateFeed={() => navigateFeed()}
            onNavigateProfile={navigateProfile}
            onNavigatePost={navigatePost}
            onNavigateMessages={() => navigateMessages()}
            onStartDirectMessage={handleStartDirectMessage}
            onSelectHashtag={(tag) => navigateFeed(tag)}
            onMyProfileUpdated={(p) => setMyProfile(p)}
            onIncomingRequestsDelta={handleIncomingRequestsDelta}
          />
        ) : myProfileError ? (
          <div className="max-w-lg mx-auto py-14 text-center space-y-3">
            <p className="text-xs text-rose-400 font-bold">{myProfileError}</p>
            <button
              type="button"
              onClick={() => setProfileReloadNonce((n) => n + 1)}
              className="px-4 py-2 rounded-xl bg-[#C9A24B] hover:bg-[#DFBE6F] text-[#050506] text-xs font-bold cursor-pointer transition"
            >
              {language === 'ar' ? 'إعادة المحاولة' : 'Retry'}
            </button>
          </div>
        ) : (
          <div className="max-w-lg mx-auto py-16 text-center text-xs text-[#8A8F99]">
            {myProfileLoading
              ? language === 'ar'
                ? 'جارٍ تحميل طلبات الصداقة...'
                : 'Loading friend requests...'
              : language === 'ar'
                ? 'تعذر فتح طلبات الصداقة حاليًا.'
                : 'Unable to open friend requests right now.'}
          </div>
        )
      ) : (
        <CommunityFeedView
          initialTag={initialTag}
          currentUserProfile={myProfile}
          incomingRequestsCount={incomingReqCount}
          dmUnreadCount={dmUnreadCount}
          isLoggedIn={isLoggedIn}
          language={language}
          onRequireAuth={onOpenAuth}
          onNavigateProfile={navigateProfile}
          onNavigatePost={navigatePost}
          onNavigateRequests={navigateRequests}
          onNavigateMessages={() => navigateMessages()}
          onTagUrlChange={(nextTag) => navigateFeed(nextTag || undefined)}
        />
      )}
    </div>
  );
};

export default CommunityHubPage;
