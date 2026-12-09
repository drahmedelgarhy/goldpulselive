import React, { useEffect, useState } from 'react';
import { resolveApiUrl } from '../../services/capacitorRuntimeBridge';

export function getSafeAvatarInitial(name?: string | null, fallback = 'G'): string {
  const cleaned = String(name || '')
    .trim()
    .replace(/^[^A-Za-z0-9\u0621-\u064A]+/, '');
  const first = cleaned.charAt(0);
  return (first || fallback).toUpperCase();
}

const AVATAR_TONES = [
  'linear-gradient(135deg, #2B2F3E 0%, #171923 100%)',
  'linear-gradient(135deg, #2D3846 0%, #18202B 100%)',
  'linear-gradient(135deg, #3B2D39 0%, #1F181E 100%)',
  'linear-gradient(135deg, #243934 0%, #13201D 100%)',
  'linear-gradient(135deg, #3A3327 0%, #1D1A14 100%)',
];

function toneForName(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) {
    h = (h * 31 + name.charCodeAt(i)) >>> 0;
  }
  return AVATAR_TONES[h % AVATAR_TONES.length];
}

export const SafeAvatar: React.FC<{
  url: string | null | undefined;
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}> = ({ url, name, size = 'md', className = '' }) => {
  const resolvedUrl =
    url && url.trim() !== ''
      ? /^\/uploads\//.test(url.trim())
        ? resolveApiUrl(url.trim())
        : url.trim()
      : '';
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setBroken(false);
  }, [resolvedUrl]);

  const dim =
    size === 'xs'
      ? 'w-[19px] h-[19px] text-[9px]'
      : size === 'sm'
        ? 'w-8 h-8 text-[11px]'
        : size === 'lg'
          ? 'w-[52px] h-[52px] text-base'
          : size === 'xl'
            ? 'w-[72px] h-[72px] text-xl'
            : 'w-10 h-10 text-sm';

  const letter = getSafeAvatarInitial(name);

  if (resolvedUrl && !broken) {
    return (
      <img
        src={resolvedUrl}
        alt={name}
        loading="lazy"
        decoding="async"
        onError={() => setBroken(true)}
        className={`${dim} rounded-full object-cover shrink-0 ${className}`}
        style={{ border: '1px solid var(--comm-line)' }}
      />
    );
  }

  return (
    <div
      aria-label={name}
      data-preserve-dark="true"
      className={`${dim} rounded-full font-bold flex items-center justify-center shrink-0 select-none ${className}`}
      style={{
        background: toneForName(name || 'G'),
        border: '1px solid var(--comm-line)',
        color: '#F6F7F9',
      }}
    >
      {letter}
    </div>
  );
};
