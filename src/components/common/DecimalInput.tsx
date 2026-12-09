import React, { useEffect, useState } from 'react';
import { parseDecimalInput, sanitizeDecimalInput } from '../../utils/formatters';

export interface DecimalInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'min' | 'max'> {
  value: string | number;
  onValueChange: (sanitizedText: string, numericValue: number) => void;
  allowDecimal?: boolean;
  allowNegative?: boolean;
  min?: number;
  max?: number;
}

/**
 * Unified Western-digit (0-9) numeric input using type="text" + inputMode="decimal".
 * Prevents Arabic-locale browsers (Android Chrome / WebView / iOS) from turning "123.45"
 * into Eastern Arabic-Indic digits ("١٢٣.٤٥"), while preserving trailing decimal points
 * during typing and sanitizing invalid characters.
 */
export const DecimalInput: React.FC<DecimalInputProps> = ({
  value,
  onValueChange,
  allowDecimal = true,
  allowNegative = false,
  min,
  max,
  className = '',
  inputMode,
  onBlur,
  ...rest
}) => {
  const toCleanString = (v: string | number): string => {
    if (v === '' || v === null || v === undefined) return '';
    return sanitizeDecimalInput(String(v), { allowDecimal, allowNegative });
  };

  const [draft, setDraft] = useState<string>(() => toCleanString(value));

  useEffect(() => {
    const incoming = toCleanString(value);
    setDraft((prev) => {
      if (incoming === prev) return prev;
      // Preserve in-progress decimal typing (e.g. "123." or "123.0") when parent stores a number
      if (typeof value === 'number') {
        if (prev === '' && value === 0) return prev;
        const parsedPrev = parseDecimalInput(prev, { fallback: NaN });
        if (Number.isFinite(parsedPrev) && parsedPrev === value) {
          return prev;
        }
      }
      return incoming;
    });
  }, [value, allowDecimal, allowNegative]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const cleaned = sanitizeDecimalInput(e.target.value, { allowDecimal, allowNegative });
    setDraft(cleaned);
    const numeric = parseDecimalInput(cleaned, { min, max, fallback: 0 });
    onValueChange(cleaned, numeric);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (draft !== '') {
      const numeric = parseDecimalInput(draft, { min, max, fallback: NaN });
      if (Number.isFinite(numeric)) {
        if (typeof max === 'number' && Number(draft) > max) {
          const clamped = String(max);
          setDraft(clamped);
          onValueChange(clamped, max);
        } else if (typeof min === 'number' && Number(draft) < min) {
          const clamped = String(min);
          setDraft(clamped);
          onValueChange(clamped, min);
        } else if (draft.endsWith('.')) {
          const trimmed = draft.slice(0, -1);
          setDraft(trimmed);
          onValueChange(trimmed, numeric);
        }
      }
    }
    onBlur?.(e);
  };

  const mergedClassName = className.includes('gp-num') ? className : `${className} gp-num`.trim();

  return (
    <input
      {...rest}
      type="text"
      lang="en"
      dir="ltr"
      inputMode={inputMode || (allowDecimal ? 'decimal' : 'numeric')}
      autoComplete="off"
      spellCheck={false}
      value={draft}
      onChange={handleChange}
      onBlur={handleBlur}
      className={mergedClassName}
    />
  );
};
