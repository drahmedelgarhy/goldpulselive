import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Loader2,
  AlertCircle,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  communityApi,
  type CommunityPost,
  type CommunityPostVisibility,
  type CommunityProfile,
} from '../../services/communityService';
import { SafeAvatar } from './SafeAvatar';
import { VerifiedBadge } from './VerifiedBadge';

interface PostComposerProps {
  currentUserProfile: CommunityProfile | null;
  isLoggedIn: boolean;
  language: 'ar' | 'en';
  externalOpenSignal?: number;
  onRequireAuth: () => void;
  onNavigateProfile?: (username: string) => void;
  onPostCreated: (post: CommunityPost) => void;
}

export const PostComposer: React.FC<PostComposerProps> = ({
  currentUserProfile,
  isLoggedIn,
  language,
  externalOpenSignal = 0,
  onRequireAuth,
  onNavigateProfile,
  onPostCreated,
}) => {
  const isAr = language === 'ar';
  const [modalOpen, setModalOpen] = useState(false);
  const [content, setContent] = useState('');
  const [visibility, setVisibility] = useState<CommunityPostVisibility>('public');
  const [pollEnabled, setPollEnabled] = useState(false);
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [pollDurationHours, setPollDurationHours] = useState<number>(24);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const prevSignalRef = useRef(externalOpenSignal);

  useEffect(() => {
    if (externalOpenSignal > 0 && externalOpenSignal !== prevSignalRef.current) {
      prevSignalRef.current = externalOpenSignal;
      if (!isLoggedIn) {
        onRequireAuth();
      } else {
        setModalOpen(true);
      }
    }
  }, [externalOpenSignal, isLoggedIn, onRequireAuth]);

  useEffect(() => {
    if (!modalOpen) return;
    const t = window.setTimeout(() => textAreaRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) setModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [modalOpen, submitting]);

  const openModalWith = (mode: 'text' | 'poll') => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    setErrorMsg(null);
    if (mode === 'poll') setPollEnabled(true);
    setModalOpen(true);
  };

  const validPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const canSubmit =
    !submitting &&
    (content.trim().length > 0 || (pollEnabled && validPollOptions.length >= 2));

  const handlePublish = async () => {
    if (!isLoggedIn) {
      onRequireAuth();
      return;
    }
    if (pollEnabled && validPollOptions.length < 2) {
      setErrorMsg(isAr ? 'أضف خيارين على الأقل للاستطلاع.' : 'Add at least 2 poll options.');
      return;
    }
    if (!canSubmit) {
      setErrorMsg(isAr ? 'اكتب نصًا أو أضف استطلاعًا قبل النشر.' : 'Write text or add a poll before posting.');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await communityApi.createPost({
        content: content.trim(),
        visibility,
        images: [],
        poll: pollEnabled ? { options: validPollOptions, durationHours: pollDurationHours } : null,
      });
      setContent('');
      setVisibility('public');
      setPollEnabled(false);
      setPollOptions(['', '']);
      setPollDurationHours(24);
      setModalOpen(false);
      onPostCreated(res.post);
    } catch (err: any) {
      setErrorMsg(err?.message || (isAr ? 'تعذر نشر المنشور حاليًا.' : 'Failed to publish post.'));
    } finally {
      setSubmitting(false);
    }
  };

  const firstName = currentUserProfile?.displayName?.split(/\s+/)[0] || '';
  const inlinePrompt = isAr
    ? firstName
      ? `ما الجديد يا ${firstName}؟`
      : 'ما الجديد؟'
    : "What's new?";

  return (
    <>
      {/* Slim 1-Row Authentic Threads Inline Bar (ONLY ~58px tall!) */}
      <div
        data-testid="community-post-composer"
        className="px-4 py-3 flex items-center gap-2.5"
        style={{ borderBottom: '1px solid var(--comm-line)' }}
      >
        <button
          type="button"
          onClick={() => {
            if (currentUserProfile && onNavigateProfile) onNavigateProfile(currentUserProfile.username);
            else openModalWith('text');
          }}
          className="shrink-0 cursor-pointer"
        >
          <SafeAvatar
            url={currentUserProfile?.avatarUrl}
            name={currentUserProfile?.displayName || 'G'}
            size="md"
            className="w-[38px] h-[38px]"
          />
        </button>

        <button
          type="button"
          data-testid="composer-open-trigger"
          onClick={() => openModalWith('text')}
          className="flex-1 text-start text-[14.5px] py-1.5 cursor-pointer transition-colors"
          style={{ color: 'var(--comm-muted)' }}
        >
          {inlinePrompt}
        </button>

        <div className="flex items-center gap-0.5 shrink-0" style={{ color: 'var(--comm-muted)' }}>
          <button
            type="button"
            onClick={() => openModalWith('poll')}
            title={isAr ? 'إضافة استطلاع نصي' : 'Add text poll'}
            className="w-8 h-8 rounded-full flex items-center justify-center transition hover:opacity-80 cursor-pointer"
          >
            <svg width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
              <path strokeLinecap="round" d="M4 6h10M4 12h16M4 18h8" />
            </svg>
          </button>
        </div>

        <button
          type="button"
          onClick={() => openModalWith('text')}
          className="gp-comm-btn-outline px-3.5 py-1.5 rounded-full text-[13px] font-semibold shrink-0 cursor-pointer"
        >
          {isAr ? 'نشر' : 'Post'}
        </button>
      </div>

      {/* Authentic Threads Text-Only Composer Modal / Bottom Sheet */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir={isAr ? 'rtl' : 'ltr'}
            className="gp-community-scope fixed inset-0 z-[115] flex items-end sm:items-center justify-center sm:p-4"
            style={{ background: 'rgba(0, 0, 0, 0.72)', backdropFilter: 'blur(8px)' }}
            onClick={(e) => {
              if (e.target === e.currentTarget && !submitting) setModalOpen(false);
            }}
          >
            <div
              className="w-full sm:max-w-[540px] rounded-t-[26px] sm:rounded-[24px] overflow-hidden gp-comm-dock-pop max-h-[90vh] flex flex-col"
              style={{
                background: 'var(--comm-column)',
                border: '1px solid var(--comm-line-strong)',
                boxShadow: 'var(--comm-col-shadow)',
                color: 'var(--comm-ink)',
              }}
            >
              {/* Modal Header */}
              <div
                className="px-4 py-3.5 flex items-center justify-between shrink-0"
                style={{ borderBottom: '1px solid var(--comm-line)' }}
              >
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  className="text-[13.5px] font-medium cursor-pointer"
                  style={{ color: 'var(--comm-muted)' }}
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <h2 className="text-[15px] font-bold">{isAr ? 'منشور جديد' : 'New post'}</h2>
                <button
                  type="button"
                  data-testid="composer-submit-btn"
                  data-preserve-dark="true"
                  disabled={!canSubmit}
                  onClick={() => void handlePublish()}
                  className="gp-comm-btn-primary px-4 py-1.5 rounded-full text-[13px] font-bold transition disabled:opacity-40 cursor-pointer inline-flex items-center gap-1.5"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isAr ? 'نشر' : 'Post'}</span>
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-4 overflow-y-auto flex-1">
                <div className="flex gap-3">
                  {/* Threads Left Spine */}
                  <div className="flex flex-col items-center shrink-0">
                    <SafeAvatar
                      url={currentUserProfile?.avatarUrl}
                      name={currentUserProfile?.displayName || 'G'}
                      size="md"
                    />
                    <div
                      className="w-[2px] flex-1 min-h-[48px] my-2 rounded-full"
                      style={{ background: 'var(--comm-spine)' }}
                    />
                  </div>

                  {/* Composer Form */}
                  <div className="flex-1 min-w-0 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-[14.5px] font-bold truncate">
                          {currentUserProfile?.displayName || (isAr ? 'عضو' : 'Member')}
                        </span>
                        <VerifiedBadge
                          isVerified={currentUserProfile?.isVerified}
                          verificationSource={currentUserProfile?.verificationSource}
                          displayName={currentUserProfile?.displayName}
                          avatarUrl={currentUserProfile?.avatarUrl}
                          language={language}
                          interactive={false}
                        />
                      </div>

                      <select
                        value={visibility}
                        onChange={(e) => setVisibility(e.target.value as CommunityPostVisibility)}
                        className="rounded-full px-3 py-1 text-[12px] font-medium outline-none cursor-pointer"
                        style={{
                          background: 'var(--comm-pill)',
                          color: 'var(--comm-ink-2)',
                          border: '1px solid var(--comm-line)',
                        }}
                      >
                        <option value="public">{isAr ? 'أي شخص' : 'Anyone'}</option>
                        <option value="friends">{isAr ? 'الأصدقاء فقط' : 'Friends only'}</option>
                        <option value="only_me">{isAr ? 'أنا فقط' : 'Only me'}</option>
                      </select>
                    </div>

                    <textarea
                      ref={textAreaRef}
                      data-testid="composer-textarea"
                      value={content}
                      onChange={(e) => setContent(e.target.value.slice(0, 3000))}
                      rows={4}
                      placeholder={
                        isAr
                          ? 'ما الجديد؟ شارك فكرة، نقاشًا، أو استطلاعًا مع المجتمع...'
                          : "What's new? Share a thought, discussion, or poll..."
                      }
                      className="w-full bg-transparent text-[15px] leading-[1.6] outline-none resize-none"
                      style={{ color: 'var(--comm-ink)' }}
                    />

                    {/* Optional Interactive Text Poll Builder */}
                    {pollEnabled && (
                      <div
                        data-testid="composer-poll-builder"
                        className="rounded-2xl p-3 space-y-2"
                        style={{
                          background: 'var(--comm-elevated)',
                          border: '1px solid var(--comm-line)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold" style={{ color: 'var(--comm-ink-2)' }}>
                            {isAr ? 'استطلاع نصي' : 'Text Poll'}
                          </span>
                          <div className="flex items-center gap-2">
                            <select
                              value={pollDurationHours}
                              onChange={(e) => setPollDurationHours(Number(e.target.value))}
                              className="rounded-lg px-2 py-0.5 text-[11px] outline-none"
                              style={{
                                background: 'var(--comm-pill)',
                                color: 'var(--comm-muted)',
                                border: '1px solid var(--comm-line)',
                              }}
                            >
                              <option value={24}>{isAr ? '24 ساعة' : '24h'}</option>
                              <option value={72}>{isAr ? '3 أيام' : '3 days'}</option>
                              <option value={168}>{isAr ? '7 أيام' : '7 days'}</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                setPollEnabled(false);
                                setPollOptions(['', '']);
                              }}
                              className="p-1 rounded-full hover:opacity-75 cursor-pointer"
                              style={{ color: 'var(--comm-muted)' }}
                              title={isAr ? 'إزالة الاستطلاع' : 'Remove poll'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {pollOptions.map((opt, idx) => (
                          <div key={idx} className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => {
                                const val = e.target.value.slice(0, 80);
                                setPollOptions((prev) => prev.map((x, i) => (i === idx ? val : x)));
                              }}
                              placeholder={
                                isAr ? `الخيار ${idx + 1}...` : `Option ${idx + 1}...`
                              }
                              className="flex-1 rounded-xl px-3 py-2 text-[13px] outline-none"
                              style={{
                                background: 'var(--comm-column)',
                                color: 'var(--comm-ink)',
                                border: '1px solid var(--comm-line-strong)',
                              }}
                            />
                            {pollOptions.length > 2 && (
                              <button
                                type="button"
                                onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                                className="p-1.5 rounded-full cursor-pointer"
                                style={{ color: 'var(--comm-muted)' }}
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ))}

                        {pollOptions.length < 4 && (
                          <button
                            type="button"
                            onClick={() => setPollOptions((prev) => [...prev, ''])}
                            className="inline-flex items-center gap-1 text-xs font-semibold pt-0.5 cursor-pointer"
                            style={{ color: 'var(--comm-blue)' }}
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>{isAr ? 'إضافة خيار آخر' : 'Add another option'}</span>
                          </button>
                        )}
                      </div>
                    )}

                    {/* Error Notice */}
                    {errorMsg && (
                      <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-400 flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>{errorMsg}</span>
                      </div>
                    )}

                    {/* Clean Threads Action Toolbar */}
                    <div
                      className="flex flex-wrap items-center justify-between gap-2 pt-2.5"
                      style={{ borderTop: '1px solid var(--comm-line)' }}
                    >
                      <div className="flex items-center gap-1" style={{ color: 'var(--comm-muted)' }}>
                        <button
                          type="button"
                          onClick={() => setPollEnabled((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-medium transition hover:opacity-80 cursor-pointer"
                          style={pollEnabled ? { color: 'var(--comm-blue)' } : undefined}
                        >
                          <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.75" viewBox="0 0 24 24">
                            <path strokeLinecap="round" d="M4 6h10M4 12h16M4 18h8" />
                          </svg>
                          <span>{isAr ? 'استطلاع' : 'Poll'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const tag = isAr ? '#سؤال_اليوم ' : '#discussion ';
                            setContent((prev) => `${prev}${prev && !prev.endsWith(' ') ? ' ' : ''}${tag}`.slice(0, 3000));
                            textAreaRef.current?.focus();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition hover:opacity-80 cursor-pointer"
                        >
                          <span>{isAr ? '# وسم' : '# Tag'}</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--comm-muted)' }}>
                        <span className="gp-comm-num">{content.length}/3000</span>
                        <span>·</span>
                        <span>{isAr ? 'منشورات نصية واستطلاعات فقط' : 'Text & polls only'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
