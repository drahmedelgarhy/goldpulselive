import React from 'react';

interface StoreBadgeProps {
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  className?: string;
}

export const AppStoreBadge: React.FC<StoreBadgeProps> = ({ href, onClick, disabled = false, className = '' }) => {
  const baseClass = `inline-flex items-center gap-2.5 px-4 py-2 bg-black hover:bg-neutral-900 border border-neutral-800 text-white rounded-xl transition-all duration-200 select-none shadow-md no-underline ${
    disabled
      ? 'opacity-40 cursor-not-allowed border-neutral-800'
      : 'cursor-pointer hover:border-[#C9A24B]/50 hover:scale-105 active:scale-95'
  } ${className}`;

  const content = (
    <>
      {/* Official Apple Logo */}
      <svg className="w-6 h-6 fill-current shrink-0 text-white" viewBox="0 0 170 170" aria-hidden="true">
        <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.34.13-9.13-1.9-14.38-6.08-3.37-2.73-7.23-7.39-11.59-13.98-6.84-10.22-12.28-21.73-16.32-34.52-4.04-12.79-6.06-24.62-6.06-35.49 0-14.74 3.82-26.78 11.45-36.12 7.63-9.34 17.13-14.11 28.51-14.31 4.23 0 9.25 1.15 15.06 3.46 5.81 2.31 9.75 3.46 11.82 3.46 1.83 0 5.88-1.2 12.16-3.6 6.28-2.4 11.19-3.52 14.73-3.35 10.89.52 19.82 4.41 26.8 11.67-9.67 5.85-14.38 13.97-14.13 24.36.26 10.26 4.4 18.57 12.42 24.93 3.65 2.9 7.76 4.96 12.33 6.18-2.61 7.64-6.06 15.22-10.35 22.75zM119.22 31.84c0-6.93 2.51-13.43 7.54-19.5 5.03-6.07 11.23-9.87 18.6-11.4 0.26 1.05.39 1.97.39 2.76 0 6.81-2.58 13.31-7.74 19.5-5.16 6.19-11.4 9.94-18.72 11.25-0.07-.86-0.07-1.73-0.07-2.61z" />
      </svg>
      <div className="flex flex-col text-right leading-tight font-sans">
        <span className="text-[9px] uppercase font-medium tracking-wider text-neutral-300">Download on the</span>
        <span className="text-sm font-bold tracking-tight text-white">App Store</span>
      </div>
    </>
  );

  if (!disabled && href && href.trim() !== '') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        aria-label="Download on the App Store"
        className={baseClass}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-label="Download on the App Store"
      className={baseClass}
    >
      {content}
    </button>
  );
};

export const GooglePlayBadge: React.FC<StoreBadgeProps> = ({ href, onClick, disabled = false, className = '' }) => {
  const baseClass = `inline-flex items-center gap-2.5 px-4 py-2 bg-black hover:bg-neutral-900 border border-neutral-800 text-white rounded-xl transition-all duration-200 select-none shadow-md no-underline ${
    disabled
      ? 'opacity-40 cursor-not-allowed border-neutral-800'
      : 'cursor-pointer hover:border-[#C9A24B]/50 hover:scale-105 active:scale-95'
  } ${className}`;

  const content = (
    <>
      {/* Official Google Play Logo */}
      <svg className="w-6 h-6 shrink-0" viewBox="0 0 512 512" aria-hidden="true">
        <path fill="#41A5EE" d="M380.9 243.6L79.4 12.3C71.3 6.6 61.3 5 51.8 8.2l249.7 249.7 79.4-14.3z" />
        <path fill="#00E676" d="M380.9 268.4l-79.4-14.3L51.8 503.8c9.5 3.2 19.5 1.6 27.6-4.1l301.5-231.3z" />
        <path fill="#FFD600" d="M466.8 238.1l-85.9 17.9 85.9 17.9c13.7 2.8 25.2-7.8 25.2-21.8 0-14-11.5-24.6-25.2-21.8z" />
        <path fill="#FF3D00" d="M51.8 8.2C38 12.8 28.2 25.7 28.2 41v430c0 15.3 9.8 28.2 23.6 32.8l249.7-249.7L51.8 8.2z" />
      </svg>
      <div className="flex flex-col text-right leading-tight font-sans">
        <span className="text-[9px] uppercase font-medium tracking-wider text-neutral-300">GET IT ON</span>
        <span className="text-sm font-bold tracking-tight text-white">Google Play</span>
      </div>
    </>
  );

  if (!disabled && href && href.trim() !== '') {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClick}
        aria-label="Get it on Google Play"
        className={baseClass}
      >
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={disabled ? undefined : onClick}
      disabled={disabled}
      aria-label="Get it on Google Play"
      className={baseClass}
    >
      {content}
    </button>
  );
};
