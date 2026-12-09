import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

/**
 * Legacy Android WebView (Chrome 80-110 / Android 8-11) CSS Compatibility Plugin:
 * Injects sRGB rgb()/rgba() fallback declarations immediately before Tailwind v4's
 * oklch(...) and color-mix(in oklab, <color> <pct>%, transparent) declarations so
 * older System WebViews render surfaces, borders, and colors cleanly instead of dropping them,
 * while modern Chrome/WebView 111+ keeps full wide-gamut fidelity.
 */
function oklchToRgbaString(L: number, C: number, Hdeg: number, alpha?: number): string {
  const hRad = (Hdeg * Math.PI) / 180;
  const a = C * Math.cos(hRad);
  const b = C * Math.sin(hRad);

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.2914855480 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const linR = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const linG = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const linB = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s;

  const toSrgb = (c: number) => {
    const clamped = Math.max(0, Math.min(1, c));
    const v = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
    return Math.round(Math.max(0, Math.min(255, v * 255)));
  };

  const r = toSrgb(linR);
  const g = toSrgb(linG);
  const bl = toSrgb(linB);

  if (alpha !== undefined && alpha < 0.999) {
    return `rgba(${r},${g},${bl},${Number(alpha.toFixed(4))})`;
  }
  return `rgb(${r},${g},${bl})`;
}

function parseColorToRgb(token: string): [number, number, number] | null {
  const t = token.trim().toLowerCase();
  if (t === '#fff' || t === '#ffffff' || t === 'white') return [255, 255, 255];
  if (t === '#000' || t === '#000000' || t === 'black') return [0, 0, 0];
  const hex6 = /^#([0-9a-f]{6})$/i.exec(t);
  if (hex6) {
    const n = parseInt(hex6[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const hex3 = /^#([0-9a-f]{3})$/i.exec(t);
  if (hex3) {
    return [
      parseInt(hex3[1][0] + hex3[1][0], 16),
      parseInt(hex3[1][1] + hex3[1][1], 16),
      parseInt(hex3[1][2] + hex3[1][2], 16),
    ];
  }
  const rgbMatch = /^rgba?\(\s*([\d.]+)\s*[,\s]\s*([\d.]+)\s*[,\s]\s*([\d.]+)/i.exec(t);
  if (rgbMatch) {
    return [Math.round(+rgbMatch[1]), Math.round(+rgbMatch[2]), Math.round(+rgbMatch[3])];
  }
  return null;
}

function convertCssValueForLegacyWebView(val: string): string {
  // 1. Replace oklch(L C H) and oklch(L C H / A) (including hue='none' and leading-dot decimals like .01) with exact sRGB rgb()/rgba()
  let out = val.replace(
    /oklch\(\s*(\d*\.?\d+)(%?)\s+(\d*\.?\d+)\s+(none|\d*\.?\d+)(?:deg)?(?:\s*\/\s*(\d*\.?\d+)(%?))?\s*\)/gi,
    (_m, lRaw, lPct, cRaw, hRaw, aRaw, aPct) => {
      const L = lPct === '%' ? parseFloat(lRaw) / 100 : parseFloat(lRaw);
      const C = parseFloat(cRaw);
      const H = String(hRaw).toLowerCase() === 'none' ? 0 : parseFloat(hRaw);
      const A = aRaw !== undefined ? (aPct === '%' ? parseFloat(aRaw) / 100 : parseFloat(aRaw)) : undefined;
      return oklchToRgbaString(L, C, H, A);
    }
  );

  // 2. Replace color-mix(in oklab, <hex|rgb> <pct>%, transparent) with rgba(r,g,b,alpha)
  out = out.replace(
    /color-mix\(\s*in\s+(?:oklab|oklch|srgb)\s*,\s*([^,()]+(?:\([^)]*\))?)\s+(\d*\.?\d+)%\s*,\s*transparent\s*\)/gi,
    (full, colorPart, pctRaw) => {
      const rgb = parseColorToRgb(colorPart);
      if (!rgb) return full;
      const alpha = Math.max(0, Math.min(1, parseFloat(pctRaw) / 100));
      return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${Number(alpha.toFixed(4))})`;
    }
  );

  return out;
}

/**
 * Escape-aware CSS brace finder (handles Tailwind utility escapes like .\@container, \[...\], \'...\').
 */
function findCssBlockEnd(css: string, openBraceIdx: number): number {
  let depth = 0;
  let inStr: string | null = null;
  for (let i = openBraceIdx; i < css.length; i++) {
    const ch = css[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (inStr) {
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      inStr = ch;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Unwraps Tailwind v4 `@layer properties/theme/base/components/utilities { ... }` blocks into
 * top-level rules in exact source order so Android System WebView < Chrome 99 (Android 8-12
 * un-updated WebViews) does NOT discard 86% of the app's CSS (root cause of blank/white layouts).
 */
function unwrapCssLayersForLegacyWebView(css: string): string {
  let out = '';
  let cursor = 0;
  while (cursor < css.length) {
    const idx = css.indexOf('@layer', cursor);
    if (idx === -1) {
      out += css.slice(cursor);
      break;
    }
    out += css.slice(cursor, idx);
    const semi = css.indexOf(';', idx);
    const brace = css.indexOf('{', idx);
    if (semi !== -1 && (brace === -1 || semi < brace)) {
      // Drop statement-only `@layer components;` declarations
      cursor = semi + 1;
      continue;
    }
    if (brace !== -1) {
      const end = findCssBlockEnd(css, brace);
      if (end !== -1) {
        // Recursively unwrap inner contents in case of nested @layer
        out += unwrapCssLayersForLegacyWebView(css.slice(brace + 1, end));
        cursor = end + 1;
        continue;
      }
    }
    out += css.slice(idx);
    break;
  }
  return out;
}

function legacyWebViewCssFallbackPlugin(): Plugin {
  return {
    name: 'goldprice-legacy-webview-css-fallback',
    apply: 'build',
    generateBundle(_options, bundle) {
      for (const item of Object.values(bundle)) {
        if (item.type !== 'asset' || !item.fileName.endsWith('.css') || typeof item.source !== 'string') {
          continue;
        }
        // Step 1: Unwrap @layer blocks so Chrome 80-98 Android WebViews parse 100% of Tailwind styles.
        const unlayeredCss = unwrapCssLayersForLegacyWebView(item.source);

        // Step 2: For CSS custom properties (--color-gray-300: oklch(...)):
        // Emit exact sRGB rgb() in the base rule so Chrome 80-110 (Android 8-11 WebView) resolves
        // valid colors (custom properties do NOT ignore unknown color functions on duplicate lines!),
        // and collect the modern oklch() overrides into a progressive @supports (color:oklch(0% 0 0)) block.
        const modernVarOverrides: string[] = [];
        const transformed = unlayeredCss.replace(
          /([;{])([a-zA-Z0-9_-]+)\s*:\s*([^;{}]*(?:oklch\(|color-mix\()[^;{}]*)/g,
          (full, sep, prop, rawVal) => {
            if (prop.startsWith('--')) {
              const convertedVar = convertCssValueForLegacyWebView(rawVal);
              if (convertedVar !== rawVal && !convertedVar.includes('oklch(') && !convertedVar.includes('color-mix(')) {
                if (rawVal.includes('oklch(')) {
                  modernVarOverrides.push(`${prop}:${rawVal}`);
                }
                return `${sep}${prop}:${convertedVar}`;
              }
              return full;
            }
            const fallbackVal = convertCssValueForLegacyWebView(rawVal);
            if (fallbackVal === rawVal || fallbackVal.includes('oklch(') || fallbackVal.includes('color-mix(')) {
              return full;
            }
            return `${sep}${prop}:${fallbackVal};${prop}:${rawVal}`;
          }
        );
        const supportsBlock =
          modernVarOverrides.length > 0
            ? `@supports (color:oklch(0% 0 0)){:root,:host{${modernVarOverrides.join(';')}}}`
            : '';
        item.source = transformed + supportsBlock;
      }
    },
  };
}

export default defineConfig(() => {
  return {
    base: process.env.VITE_BASE_PATH || '/',
    plugins: [react(), tailwindcss(), legacyWebViewCssFallbackPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      target: 'chrome80',
      cssTarget: 'chrome80',
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined;
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (
              id.includes('node_modules/firebase/firestore') ||
              id.includes('node_modules/@firebase/firestore')
            ) {
              return 'vendor-firebase-firestore';
            }
            if (
              id.includes('node_modules/firebase/analytics') ||
              id.includes('node_modules/@firebase/analytics') ||
              id.includes('node_modules/@firebase/installations')
            ) {
              return 'vendor-firebase-analytics';
            }
            if (id.includes('node_modules/firebase/') || id.includes('node_modules/@firebase/')) {
              return 'vendor-firebase';
            }
            if (
              id.includes('node_modules/recharts/') ||
              id.includes('node_modules/d3-') ||
              id.includes('node_modules/victory-vendor/')
            ) {
              return 'vendor-recharts';
            }
            if (id.includes('node_modules/tesseract.js')) {
              return 'vendor-tesseract';
            }
            if (id.includes('node_modules/motion/') || id.includes('node_modules/framer-motion/')) {
              return 'vendor-motion';
            }
            if (
              id.includes('node_modules/marked/') ||
              id.includes('node_modules/dompurify/') ||
              id.includes('node_modules/isomorphic-dompurify/')
            ) {
              return 'vendor-markdown';
            }
            if (id.includes('node_modules/@capacitor/')) {
              return 'vendor-capacitor';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      allowedHosts: true as const,
      hmr: process.env.DISABLE_HMR !== 'true',
      watch:
        process.env.DISABLE_HMR === 'true'
          ? null
          : {
              ignored: [
                '**/src/data/**',
                '**/data/**',
                '**/scripts/**',
                '**/uploads/**',
                '**/public/uploads/**',
                '**/private_uploads/**',
                '**/backups/**',
                '**/ota_bundles/**',
                '**/*.tmp*',
                '**/*.sqlite*',
                '**/*.log',
                '**/*.md',
                '**/dist/**',
              ],
            },
    },
  };
});
