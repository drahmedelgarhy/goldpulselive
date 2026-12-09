import React, { useEffect, useState } from 'react';
import { resolveApiUrl } from '../services/capacitorRuntimeBridge';

interface UserAvatarProps {
  user?: {
    fullName?: string;
    username?: string;
    avatarUrl?: string;
    avatar_url?: string;
  } | null;
  name?: string;
  avatarUrl?: string;
  className?: string;
  textClassName?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  user,
  name,
  avatarUrl,
  className = 'w-10 h-10 rounded-2xl',
  textClassName = 'text-xs font-black',
}) => {
  const rawAvatarUrl = avatarUrl !== undefined ? avatarUrl : (user?.avatarUrl || user?.avatar_url);
  const finalAvatarUrl = rawAvatarUrl && rawAvatarUrl.trim() !== ''
    ? (/^\/uploads\//.test(rawAvatarUrl.trim()) ? resolveApiUrl(rawAvatarUrl.trim()) : rawAvatarUrl.trim())
    : '';
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [finalAvatarUrl]);

  const displayName = name || user?.fullName || user?.username || 'مستخدم';

  const getFirstLetter = (str: string): string => {
    if (!str) return 'A';
    const clean = str.trim().replace(/[^a-zA-Z0-9\u0600-\u06FF]/g, '');
    if (!clean || clean.length === 0) return 'A';
    return clean[0].toUpperCase();
  };

  if (finalAvatarUrl && !imgError) {
    return (
      <img
        src={finalAvatarUrl}
        alt={displayName}
        onError={() => setImgError(true)}
        className={`${className} object-cover shrink-0`}
      />
    );
  }

  const initial = getFirstLetter(displayName);

  return (
    <div
      className={`${className} shrink-0 bg-gradient-to-br from-[#17171D] via-[#111115] to-[#050506] border border-[#C9A24B]/50 text-[#F5F6F8] font-black flex items-center justify-center shadow-md select-none rounded-full`}
      title={displayName}
    >
      <span className={textClassName}>{initial}</span>
    </div>
  );
};
