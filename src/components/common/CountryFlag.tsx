import React, { useEffect, useState } from 'react';
import { withBasePath } from '../../utils/localeUrl';

export function flagEmojiToIso2(flag?: string | null): string | null {
  const trimmed = String(flag || '').trim();
  if (!trimmed) return null;
  const pts = [...trimmed].map((c) => c.codePointAt(0) ?? 0);
  if (pts.length === 2 && pts.every((p) => p >= 0x1f1e6 && p <= 0x1f1ff)) {
    return pts.map((p) => String.fromCharCode(p - 0x1f1e6 + 97)).join('');
  }
  if (/^[a-zA-Z]{2}$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }
  return null;
}

export interface CountryFlagProps {
  flag?: string | null;
  iso2?: string;
  alt?: string;
  className?: string;
}

export const CountryFlag: React.FC<CountryFlagProps> = ({
  flag,
  iso2,
  alt = '',
  className = 'w-5 h-3.5',
}) => {
  const resolved = (iso2 || flagEmojiToIso2(flag) || '').toLowerCase();
  const code = /^[a-z]{2}$/.test(resolved) ? resolved : '';
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [code]);

  if (code && !imgError) {
    const src = withBasePath(`/assets/flags/${code}.svg`);
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setImgError(true)}
        className={`inline-block object-cover rounded-[3px] ring-1 ring-black/10 dark:ring-white/15 shrink-0 ${className}`}
      />
    );
  }

  return (
    <span className="inline-flex items-center justify-center rounded-[3px] bg-black/10 dark:bg-white/10 text-[9px] font-black uppercase px-1 shrink-0">
      {code || flag || '🌐'}
    </span>
  );
};
