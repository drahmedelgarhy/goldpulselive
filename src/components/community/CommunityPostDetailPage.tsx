import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowLeft, Loader2, Lock } from 'lucide-react';
import { communityApi, type CommunityPost } from '../../services/communityService';
import { PostCard } from './PostCard';

interface CommunityPostDetailPageProps {
  slug: string;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  onRequireAuth: (mode: 'login' | 'register') => void;
  onNavigateFeed: () => void;
  onNavigateProfile: (username: string) => void;
  onSelectHashtag?: (tag: string) => void;
}

export const CommunityPostDetailPage: React.FC<CommunityPostDetailPageProps> = ({
  slug,
  isLoggedIn,
  language,
  onRequireAuth,
  onNavigateFeed,
  onNavigateProfile,
  onSelectHashtag,
}) => {
  const isAr = language === 'ar';
  const [post, setPost] = useState<CommunityPost | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorStatus, setErrorStatus] = useState<number>(0);

  const load = async () => {
    setLoading(true);
    setErrorMsg(null);
    setErrorStatus(0);
    try {
      const res = await communityApi.getPost(slug);
      setPost(res.post);
    } catch (err: any) {
      setErrorStatus(Number(err?.status || 500));
      setErrorMsg(err?.message || (isAr ? 'المنشور غير متاح.' : 'Post unavailable.'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, isLoggedIn]);

  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  return (
    <div data-testid="community-post-detail" className="max-w-[640px] mx-auto pb-8 lg:pt-3">
      <div
        className="lg:rounded-[26px] overflow-hidden"
        style={{
          background: 'var(--comm-column)',
          border: '1px solid var(--comm-line)',
          boxShadow: 'var(--comm-col-shadow)',
        }}
      >
        <div
          className="px-4 h-12 flex items-center justify-between"
          style={{ borderBottom: '1px solid var(--comm-line)' }}
        >
          <button
            type="button"
            onClick={onNavigateFeed}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold cursor-pointer hover:opacity-80"
            style={{ color: 'var(--comm-ink)' }}
          >
            <BackIcon className="w-4 h-4" />
            <span>{isAr ? 'المنشور' : 'Post'}</span>
          </button>
        </div>

        {loading && (
          <div className="p-10 flex items-center justify-center gap-2 text-xs" style={{ color: 'var(--comm-muted)' }}>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{isAr ? 'جارٍ تحميل المنشور...' : 'Loading post...'}</span>
          </div>
        )}

        {!loading && errorMsg && (
          <div className="p-10 text-center space-y-3">
            {errorStatus === 403 && (
              <Lock className="w-7 h-7 mx-auto" style={{ color: 'var(--comm-muted)' }} />
            )}
            <h1 className="text-base font-bold">{errorMsg}</h1>
            <div className="flex items-center justify-center gap-2">
              {errorStatus === 403 && !isLoggedIn && (
                <button
                  type="button"
                  data-preserve-dark="true"
                  onClick={() => onRequireAuth('login')}
                  className="gp-comm-btn-primary px-5 py-2 rounded-full text-xs font-bold cursor-pointer"
                >
                  {isAr ? 'تسجيل الدخول' : 'Sign In'}
                </button>
              )}
              <button
                type="button"
                onClick={onNavigateFeed}
                className="gp-comm-btn-outline px-4 py-2 rounded-full text-xs font-semibold cursor-pointer"
              >
                {isAr ? 'تصفح المجتمع' : 'Explore Community'}
              </button>
            </div>
          </div>
        )}

        {!loading && post && (
          <PostCard
            post={post}
            isLoggedIn={isLoggedIn}
            language={language}
            defaultCommentsOpen
            onRequireAuth={() => onRequireAuth('login')}
            onNavigateProfile={onNavigateProfile}
            onNavigatePost={() => {}}
            onSelectHashtag={onSelectHashtag}
            onPostUpdated={(u) => setPost(u)}
            onPostDeleted={() => onNavigateFeed()}
          />
        )}
      </div>
    </div>
  );
};
