import React from 'react';

interface CommunityDmIconProps {
  className?: string;
  strokeWidth?: number;
  filled?: boolean;
}

/**
 * Bespoke GoldPulse Live Community Direct Messages ("Chat-Plane") signature icon:
 * Combines a sleek rounded chat bubble with an Instagram-inspired tilted paper-plane send wing
 * inside a clean 24x24 geometric grid — immediately recognizable as instant DM, uniquely GoldPulse Live.
 */
export const CommunityDmIcon: React.FC<CommunityDmIconProps> = ({
  className = 'w-5 h-5',
  strokeWidth = 1.85,
  filled = false,
}) => {
  if (filled) {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={className}
      >
        <path
          d="M12.2 2.75C6.88 2.75 2.75 6.62 2.75 11.48c0 2.08.77 3.98 2.06 5.47-.22 1.38-.75 2.66-1.44 3.63-.19.27.05.62.38.56 1.66-.28 3.2-.84 4.46-1.6 1.21.43 2.55.67 3.99.67 5.32 0 9.45-3.87 9.45-8.73S17.52 2.75 12.2 2.75Z"
          fill="currentColor"
        />
        <path
          d="M8.1 11.35l7.55-3.05a.35.35 0 0 1 .46.46l-3.05 7.55a.35.35 0 0 1-.64.02l-1.38-2.76a.65.65 0 0 0-.29-.29l-2.67-1.29a.35.35 0 0 1 .02-.64Z"
          fill="var(--comm-column, #0B0B0F)"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12.2 3C7.05 3 3 6.74 3 11.45c0 2.04.76 3.9 2.03 5.36-.2 1.32-.7 2.55-1.36 3.49-.16.22.04.52.31.47 1.59-.26 3.07-.79 4.29-1.52 1.19.42 2.5.65 3.93.65 5.15 0 9.2-3.74 9.2-8.45S17.35 3 12.2 3Z" />
      <path d="M8.55 11.45l7.15-2.85-2.85 7.15-1.42-2.88-2.88-1.42Z" />
    </svg>
  );
};
