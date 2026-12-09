import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

interface PhotoLightboxProps {
  images: Array<{ url: string; alt?: string | null }>;
  index: number;
  onChangeIndex: (nextIndex: number) => void;
  onClose: () => void;
}

export const PhotoLightbox: React.FC<PhotoLightboxProps> = ({
  images,
  index,
  onChangeIndex,
  onClose,
}) => {
  const total = images.length;
  const safeIdx = Math.max(0, Math.min(total - 1, index));
  const current = images[safeIdx];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight' && total > 1) onChangeIndex((safeIdx + 1) % total);
      else if (e.key === 'ArrowLeft' && total > 1) onChangeIndex((safeIdx - 1 + total) % total);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, onChangeIndex, safeIdx, total]);

  if (!current || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      data-preserve-dark="true"
      className="fixed inset-0 z-[130] flex items-center justify-center p-4"
      style={{ background: 'rgba(5, 5, 8, 0.90)', backdropFilter: 'blur(12px)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close"
        className="absolute top-4 right-4 w-10 h-10 rounded-full flex items-center justify-center text-white transition hover:bg-white/15 cursor-pointer"
        style={{ background: 'rgba(255,255,255,0.10)', color: '#FFFFFF' }}
      >
        <X className="w-5 h-5" />
      </button>

      {total > 1 && (
        <div
          dir="ltr"
          className="absolute top-5 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-xs font-bold text-white"
          style={{ background: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
        >
          {safeIdx + 1} / {total}
        </div>
      )}

      {total > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((safeIdx - 1 + total) % total);
            }}
            aria-label="Previous"
            className="absolute left-3 sm:left-6 w-10 h-10 rounded-full flex items-center justify-center text-white transition hover:bg-white/20 cursor-pointer"
            style={{ background: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onChangeIndex((safeIdx + 1) % total);
            }}
            aria-label="Next"
            className="absolute right-3 sm:right-6 w-10 h-10 rounded-full flex items-center justify-center text-white transition hover:bg-white/20 cursor-pointer"
            style={{ background: 'rgba(255,255,255,0.12)', color: '#FFFFFF' }}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </>
      )}

      <img
        src={current.url}
        alt={current.alt || ''}
        className="max-w-[92vw] max-h-[85vh] rounded-2xl object-contain shadow-2xl select-none"
      />
    </div>,
    document.body
  );
};
