import React, { useEffect, useMemo, useState } from 'react';
import { withBasePath } from '../../utils/localeUrl';

const EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY: Record<string, string[]> = {
  'egypt-local-gold': [
    '/assets/goldprice/editorial_plates/egypt-cairo-bullion.webp',
    '/assets/goldprice/editorial_plates/egypt-gold-craft.webp',
  ],
  'arab-markets': [
    '/assets/goldprice/editorial_plates/gulf-skyline-bullion.webp',
    '/assets/goldprice/editorial_plates/gulf-gold-showcase.webp',
    '/assets/goldprice/editorial_plates/gulf-bullion-scale.webp',
  ],
  'central-banks-fed': [
    '/assets/goldprice/editorial_plates/central-bank-facade.webp',
    '/assets/goldprice/editorial_plates/sovereign-reserve-vault.webp',
  ],
  'inflation-and-usd': [
    '/assets/goldprice/editorial_plates/macro-fx-liquidity.webp',
    '/assets/goldprice/editorial_plates/global-macro-globe.webp',
  ],
  'silver-and-platinum': [
    '/assets/goldprice/editorial_plates/silver-platinum-bullion.webp',
    '/assets/goldprice/editorial_plates/gulf-bullion-scale.webp',
  ],
  'crypto-market-report': [
    '/assets/goldprice/editorial_plates/digital-gold-fintech.webp',
  ],
  'editorial-explainers': [
    '/assets/goldprice/editorial_plates/academy-wealth-research.webp',
  ],
  'global-spot-metals': [
    '/assets/goldprice/editorial_plates/spot-gold-vault.webp',
    '/assets/goldprice/editorial_plates/spot-gold-trading-desk.webp',
  ],
};

const ULTIMATE_COVER_FALLBACK = '/assets/goldprice/gold-bullion-weights.webp';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function resolveCategoryEditorialFallback(category?: string, slugOrTitle = ''): string {
  const catKey = String(category || '').trim().toLowerCase();
  const slugLower = String(slugOrTitle || '').toLowerCase();

  let pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY[catKey];
  if (!pool) {
    if (/egypt|egp|صاغة|الجنيه/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['egypt-local-gold'];
    } else if (/saudi|sar|uae|aed|kuwait|kwd|qatar|oman|bahrain|jordan|الخليج|السعودية|الإمارات|الكويت/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['arab-markets'];
    } else if (/silver|xag|platinum|فضة/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['silver-and-platinum'];
    } else if (/fed|fomc|ecb|boe|central-bank|الفيدرالي|المركزي/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['central-banks-fed'];
    } else if (/fx|usd|inflation|تضخم|الدولار/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['inflation-and-usd'];
    } else if (/crypto|bitcoin|بيتكوين|رقمية/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['crypto-market-report'];
    } else if (/guide|academy|دليل|تعليم/.test(slugLower)) {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['editorial-explainers'];
    } else {
      pool = EDITORIAL_PLATE_FALLBACKS_BY_CATEGORY['global-spot-metals'];
    }
  }

  const idx = hashSeed(slugLower || catKey || 'goldprice') % pool.length;
  return pool[idx] || ULTIMATE_COVER_FALLBACK;
}

export function normalizeEditorialCoverUrl(rawUrl?: string, category?: string, slugOrTitle = ''): string {
  const clean = String(rawUrl || '').trim();
  const catFallback = resolveCategoryEditorialFallback(category, slugOrTitle);
  if (!clean || /unsplash\.com/i.test(clean)) {
    return catFallback;
  }
  // Automatically upgrade legacy .svg news covers to high-res raster .webp covers
  if (clean.startsWith('/uploads/news_covers/') && /\.svg(\?.*)?$/i.test(clean)) {
    return clean.replace(/\.svg(\?.*)?$/i, '.webp');
  }
  if (clean.startsWith('/uploads/') || clean.startsWith('/assets/goldprice/') || clean.startsWith('/og-')) {
    return clean;
  }
  return catFallback;
}

interface EditorialCoverImageProps {
  src?: string;
  alt: string;
  category?: string;
  slug?: string;
  loading?: 'lazy' | 'eager';
  className?: string;
}

export const EditorialCoverImage: React.FC<EditorialCoverImageProps> = ({
  src,
  alt,
  category,
  slug,
  loading = 'lazy',
  className = 'w-full h-full object-cover',
}) => {
  const candidates = useMemo(() => {
    const primary = normalizeEditorialCoverUrl(src, category, slug || alt);
    const secondary = resolveCategoryEditorialFallback(category, slug || alt);
    return Array.from(new Set([primary, secondary, ULTIMATE_COVER_FALLBACK]));
  }, [src, category, slug, alt]);

  const [candidateIdx, setCandidateIdx] = useState(0);

  useEffect(() => {
    setCandidateIdx(0);
  }, [candidates]);

  const activeSrc = withBasePath(candidates[Math.min(candidateIdx, candidates.length - 1)] || ULTIMATE_COVER_FALLBACK);

  return (
    <img
      src={activeSrc}
      alt={alt}
      loading={loading}
      decoding="async"
      onError={() => {
        setCandidateIdx((prev) => (prev + 1 < candidates.length ? prev + 1 : prev));
      }}
      className={className}
    />
  );
};
