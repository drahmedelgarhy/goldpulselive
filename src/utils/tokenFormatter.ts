/**
 * Unified Formatter for AI Token balances and English digits across GoldPulse
 */

export function formatEnglishNumber(val: number | string | undefined | null): string {
  if (val === undefined || val === null || isNaN(Number(val))) return '0';
  const num = typeof val === 'number' ? val : Number(val);
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatTokenBalance(val: number | string | undefined | null, isUnlimited?: boolean): string {
  if (isUnlimited) return '∞';
  return formatEnglishNumber(val);
}
