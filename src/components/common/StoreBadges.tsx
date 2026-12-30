import React from 'react';

interface StoreBadgeProps {
  href?: string;
  onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  disabled?: boolean;
  className?: string;
}

/**
 * Exact Apple Inc. corporate silhouette vector (viewBox 0 0 814 1000).
 */
export const OfficialAppleLogoSvg: React.FC<{ className?: string; fill?: string }> = ({
  className = 'w-[22px] h-[26px] shrink-0',
  fill = '#FFFFFF',
}) => (
  <svg className={className} viewBox="0 0 814 1000" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    <path
      fill={fill}
      d="M788.1 340.9c-5.8 4.5-108.2 62.2-108.2 190.5 0 148.4 130.3 200.9 134.2 202.2-.6 3.2-20.7 71.9-68.7 141.9-42.8 61.6-87.5 123.1-155.5 123.1s-85.5-39.5-164-39.5c-76.5 0-103.7 40.8-165.9 40.8s-105.6-57-155.5-127C46.7 790.7 0 663 0 541.8c0-194.4 126.4-297.5 250.8-297.5 66.1 0 121.2 43.4 162.7 43.4 39.5 0 101.1-46 176.3-46 28.5 0 130.9 2.6 198.3 99.2zm-234-181.5c31.1-36.9 53.1-88.1 53.1-139.3 0-7.1-.6-14.3-1.9-20.1-50.6 1.9-110.8 33.7-147.1 75.8-28.5 32.4-55.1 83.6-55.1 135.5 0 7.8 1.3 15.6 1.9 18.1 3.2.6 8.4 1.3 13.6 1.3 45.4 0 102.5-30.4 135.5-71.3z"
    />
  </svg>
);

export const AppStoreBadge: React.FC<StoreBadgeProps> = ({
  href,
  onClick,
  disabled = false,
  className = '',
}) => {
  const baseClass = `gp-official-store-badge inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[10px] border transition-transform duration-200 select-none shadow-md no-underline ${
    disabled
      ? 'opacity-45 cursor-not-allowed'
      : 'cursor-pointer hover:scale-[1.03] active:scale-[0.98]'
  } ${className}`;

  const inlineStyle: React.CSSProperties = {
    backgroundColor: '#000000',
    borderColor: '#A6A6A6',
    color: '#FFFFFF',
    direction: 'ltr',
  };

  const content = (
    <>
      <OfficialAppleLogoSvg className="w-[21px] h-[25px] shrink-0" fill="#FFFFFF" />
      <div
        className="flex flex-col text-left leading-none"
        style={{ fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif' }}
      >
        <span
          className="text-[9px] font-medium tracking-[0.02em]"
          style={{ color: '#FFFFFF', lineHeight: 1.1 }}
        >
          Download on the
        </span>
        <span
          className="text-[15px] font-semibold tracking-[-0.02em] mt-[1px]"
          style={{ color: '#FFFFFF', lineHeight: 1.15 }}
        >
          App Store
        </span>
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
        dir="ltr"
        data-preserve-dark="true"
        data-on-accent="true"
        style={inlineStyle}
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
      dir="ltr"
      data-preserve-dark="true"
      data-on-accent="true"
      style={inlineStyle}
      className={baseClass}
    >
      {content}
    </button>
  );
};

export const GooglePlayBadge: React.FC<StoreBadgeProps> = ({
  href,
  onClick,
  disabled = false,
  className = '',
}) => {
  const baseClass = `gp-official-store-badge inline-flex items-center gap-2.5 px-3.5 py-2 rounded-[10px] border transition-transform duration-200 select-none shadow-md no-underline ${
    disabled
      ? 'opacity-45 cursor-not-allowed'
      : 'cursor-pointer hover:scale-[1.03] active:scale-[0.98]'
  } ${className}`;

  const inlineStyle: React.CSSProperties = {
    backgroundColor: '#000000',
    borderColor: '#A6A6A6',
    color: '#FFFFFF',
    direction: 'ltr',
  };

  const content = (
    <>
      {/* Official Google Play Prism Triangle */}
      <svg className="w-[22px] h-[24px] shrink-0" viewBox="0 0 512 512" aria-hidden="true">
        <path fill="#00D2FF" d="M48 59.49v393a14.15 14.15 0 0 0 4.39 10.35L280.85 256 52.39 49.14A14.15 14.15 0 0 0 48 59.49z" />
        <path fill="#00F076" d="M355.89 180.92L104.63 36.12C88.35 26.75 70.39 27.6 58.68 37l228.5 212.72z" />
        <path fill="#FF3A44" d="M58.68 475c11.71 9.4 29.67 10.25 45.95.88l251.26-144.8-68.71-68.8z" />
        <path fill="#FFD400" d="M449.39 234.71l-93.5-53.79-75 75.08 75 75.08 93.5-53.79c19.48-11.21 19.48-31.37 0-42.58z" />
      </svg>
      <div
        className="flex flex-col text-left leading-none"
        style={{ fontFamily: '"Plus Jakarta Sans", Roboto, "Segoe UI", sans-serif' }}
      >
        <span
          className="text-[8.5px] uppercase font-semibold tracking-[0.06em]"
          style={{ color: '#FFFFFF', lineHeight: 1.1 }}
        >
          GET IT ON
        </span>
        <span
          className="text-[15px] font-semibold tracking-[-0.01em] mt-[1px]"
          style={{ color: '#FFFFFF', lineHeight: 1.15 }}
        >
          Google Play
        </span>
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
        dir="ltr"
        data-preserve-dark="true"
        data-on-accent="true"
        style={inlineStyle}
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
      dir="ltr"
      data-preserve-dark="true"
      data-on-accent="true"
      style={inlineStyle}
      className={baseClass}
    >
      {content}
    </button>
  );
};
