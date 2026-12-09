export const formatCurrency = (val: number, _currency = 'USD', decimals = 2): string => {
  if (val === undefined || val === null || isNaN(val)) return '0.00';
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
};

export const formatLatinNumber = (
  val: number | null | undefined,
  options?: Intl.NumberFormatOptions
): string => {
  if (val === undefined || val === null || !Number.isFinite(val)) return '0';
  return val.toLocaleString('en-US', options);
};

/**
 * Normalizes numeric user input into clean Western ASCII digits (0-9) with
 * single decimal point support. Converts Arabic-Indic (٠-٩), Eastern Persian (۰-۹),
 * and Arabic decimal separator (٫) to Western equivalents and strips invalid characters.
 */
export const sanitizeDecimalInput = (
  raw: string,
  options?: { allowNegative?: boolean; allowDecimal?: boolean }
): string => {
  const allowNeg = Boolean(options?.allowNegative);
  const allowDec = options?.allowDecimal !== false;

  const normalized = String(raw ?? '')
    .replace(/[\u0660-\u0669]/g, (ch) => String(ch.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (ch) => String(ch.charCodeAt(0) - 0x06f0))
    .replace(/[\u066B,]/g, '.');

  const isNegative = allowNeg && normalized.trimStart().startsWith('-');
  let cleaned = normalized.replace(allowDec ? /[^0-9.]/g : /[^0-9]/g, '');

  if (allowDec) {
    const firstDot = cleaned.indexOf('.');
    if (firstDot !== -1) {
      cleaned =
        cleaned.slice(0, firstDot + 1) + cleaned.slice(firstDot + 1).replace(/\./g, '');
    }
  }

  return (isNegative ? '-' : '') + cleaned;
};

export const parseDecimalInput = (
  raw: string,
  options?: { min?: number; max?: number; fallback?: number }
): number => {
  const fallback = options?.fallback ?? 0;
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed === '-' || trimmed === '.' || trimmed === '-.') {
    return fallback;
  }
  const num = Number(trimmed);
  if (!Number.isFinite(num)) return fallback;
  let bounded = num;
  if (typeof options?.min === 'number' && bounded < options.min) bounded = options.min;
  if (typeof options?.max === 'number' && bounded > options.max) bounded = options.max;
  return bounded;
};

/**
 * Formats dates/times using Western digits (0-9) even in Arabic UI
 * by applying the Unicode numbering system extension `-u-nu-latn`.
 */
export const getLatinDateLocale = (isAr: boolean): string =>
  isAr ? 'ar-EG-u-nu-latn' : 'en-US';

export const formatLatinTime = (
  value: Date | string | number,
  isAr: boolean,
  options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' }
): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleTimeString(getLatinDateLocale(isAr), options);
};

export const formatLatinDate = (
  value: Date | string | number,
  isAr: boolean,
  options?: Intl.DateTimeFormatOptions
): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(d.getTime())) return '';
  return d.toLocaleDateString(getLatinDateLocale(isAr), options);
};

export const formatPercent = (val: number): string => {
  if (val === undefined || val === null || isNaN(val)) return '0.00%';
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${val.toFixed(2)}%`;
};

export const formatTimeAgo = (date: Date): string => {
  const seconds = Math.floor((new Date().getTime() - date.getTime()) / 1000);
  if (seconds < 10) return 'الآن';
  if (seconds < 60) return `منذ ${seconds} ثانية`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `منذ ${minutes} دقيقة`;
  const hours = Math.floor(minutes / 60);
  return `منذ ${hours} ساعة`;
};
