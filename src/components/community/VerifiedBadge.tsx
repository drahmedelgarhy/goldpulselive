import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CommunityVerificationSource } from '../../services/communityService';
import { SafeAvatar } from './SafeAvatar';

export const BlueVerifiedRosetteSvg: React.FC<{ size?: number; className?: string }> = ({
  size = 15,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className={`shrink-0 inline-block ${className}`}
    aria-label="حساب موثّق"
  >
    <path
      fill="#0095F6"
      d="M12 1.75 14.48 3.6l3.08-.13.86 2.96 2.57 1.72-.9 2.95.9 2.95-2.57 1.72-.86 2.96-3.08-.13L12 22.25 9.52 20.4l-3.08.13-.86-2.96-2.57-1.72.9-2.95-.9-2.95 2.57-1.72.86-2.96 3.08.13L12 1.75Z"
    />
    <path
      fill="#FFFFFF"
      d="M10.45 15.65 7.2 12.4l1.4-1.4 1.85 1.85 4.95-4.95 1.4 1.4-6.35 6.35Z"
    />
  </svg>
);

interface VerifiedBadgeProps {
  isVerified?: boolean;
  verificationSource?: CommunityVerificationSource | null;
  displayName?: string;
  avatarUrl?: string | null;
  language: 'ar' | 'en';
  size?: number;
  interactive?: boolean;
}

export const VerifiedBadge: React.FC<VerifiedBadgeProps> = ({
  isVerified,
  verificationSource,
  displayName = '',
  avatarUrl,
  language,
  size = 15,
  interactive = true,
}) => {
  const [open, setOpen] = useState(false);
  const isAr = language === 'ar';

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!isVerified) return null;

  const sourceLabel =
    verificationSource === 'premium'
      ? isAr
        ? 'موثّق عبر عضوية Premium (Google Play)'
        : 'Verified via GoldPulse Live Premium (Google Play)'
      : isAr
        ? 'حساب موثّق من إدارة المجتمع'
        : 'Verified by GoldPulse Live Administration';

  if (!interactive) {
    return (
      <span className="inline-flex items-center" title={sourceLabel}>
        <BlueVerifiedRosetteSvg size={size} />
      </span>
    );
  }

  return (
    <>
      <button
        type="button"
        data-testid="community-verified-badge"
        title={sourceLabel}
        aria-label={sourceLabel}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen(true);
        }}
        className="inline-flex items-center justify-center rounded-full p-0.5 cursor-pointer shrink-0 hover:opacity-90"
      >
        <BlueVerifiedRosetteSvg size={size} />
      </button>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            dir={isAr ? 'rtl' : 'ltr'}
            className="gp-community-scope fixed inset-0 z-[120] flex items-center justify-center p-4"
            style={{ background: 'rgba(0, 0, 0, 0.72)', backdropFilter: 'blur(8px)' }}
            onClick={(e) => {
              e.stopPropagation();
              if (e.target === e.currentTarget) setOpen(false);
            }}
          >
            <div
              className="w-full max-w-[368px] rounded-3xl p-6 text-center space-y-3.5 gp-comm-dock-pop"
              style={{
                background: 'var(--comm-column)',
                border: '1px solid var(--comm-line-strong)',
                boxShadow: 'var(--comm-col-shadow)',
                color: 'var(--comm-ink)',
              }}
            >
              <div className="relative w-[72px] h-[72px] mx-auto">
                <SafeAvatar url={avatarUrl} name={displayName || 'G'} size="xl" />
                <span
                  className="absolute -bottom-0.5 -left-0.5 rounded-full p-0.5 flex items-center justify-center"
                  style={{ background: 'var(--comm-column)' }}
                >
                  <BlueVerifiedRosetteSvg size={22} />
                </span>
              </div>

              {displayName && (
                <h3 className="text-[17px] font-bold leading-tight" style={{ color: 'var(--comm-ink)' }}>
                  {displayName}
                </h3>
              )}

              <div
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold"
                style={{ background: 'var(--comm-blue-soft)', color: 'var(--comm-blue)' }}
              >
                <span>✓</span>
                <span>{sourceLabel}</span>
              </div>

              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--comm-muted)' }}>
                {isAr
                  ? 'تُمنح علامة التوثيق الزرقاء تلقائيًا لمشتركي عضوية Premium النشطة على Google Play أو يدويًا من لوحة إدارة المجتمع للحسابات الموثوقة.'
                  : 'The blue verified badge is granted automatically to active Google Play Premium members or manually by GoldPulse Live administrators.'}
              </p>

              <button
                type="button"
                data-preserve-dark="true"
                onClick={() => setOpen(false)}
                className="gp-comm-btn-primary w-full py-2.5 rounded-xl text-[13.5px] font-bold transition cursor-pointer"
              >
                {isAr ? 'حسناً' : 'Got it'}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
};
