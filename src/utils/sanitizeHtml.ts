/**
 * Pure TypeScript HTML sanitizer safe for both browser DOM and Node/SSR runtimes.
 * Strips active scripts, dangerous embedded elements, inline event handlers,
 * and unsafe URI schemes while preserving rich article markup.
 */

const SAFE_TAGS = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'ul',
  'ol',
  'li',
  'blockquote',
  'a',
  'img',
  'br',
  'hr',
  'span',
  'div',
  'table',
  'thead',
  'tbody',
  'tr',
  'th',
  'td',
  'code',
  'pre',
]);

const VOID_TAGS = new Set(['br', 'hr', 'img']);

const DANGEROUS_PAIRED_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'foreignobject',
  'noscript',
  'template',
  'title',
  'textarea',
];

const DANGEROUS_STANDALONE_TAGS = [
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'foreignobject',
  'noscript',
  'template',
  'form',
  'base',
  'meta',
  'link',
  'input',
  'button',
  'select',
  'option',
  'svg',
  'math',
];

const GLOBAL_SAFE_ATTRS = new Set([
  'class',
  'id',
  'title',
  'dir',
  'lang',
  'align',
  'style',
  'role',
]);

const TAG_SPECIFIC_ATTRS: Record<string, Set<string>> = {
  a: new Set(['href', 'target', 'rel', 'download', 'hreflang']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading', 'decoding']),
  blockquote: new Set(['cite']),
  ol: new Set(['start', 'type', 'reversed']),
  table: new Set(['border', 'cellpadding', 'cellspacing', 'width', 'height']),
  tr: new Set(['align', 'valign']),
  th: new Set(['colspan', 'rowspan', 'scope', 'headers', 'width', 'height', 'align', 'valign']),
  td: new Set(['colspan', 'rowspan', 'headers', 'width', 'height', 'align', 'valign']),
};

const URI_ATTRS = new Set(['href', 'src', 'xlink:href', 'action', 'cite', 'formaction', 'poster']);

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&colon;/gi, ':')
    .replace(/&tab;/gi, '\t')
    .replace(/&newline;/gi, '\n')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*([0-9]+);?/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x0*([0-9a-fA-F]+);?/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    });
}

function isSafeUri(rawValue: string, attrName: string): boolean {
  const decoded = decodeHtmlEntities(rawValue);
  // Strip ASCII control chars and whitespace before scheme inspection
  const normalized = decoded.replace(/[\u0000-\u0020\u007f]+/g, '').toLowerCase();
  if (!normalized) return false;

  if (
    normalized.startsWith('javascript:') ||
    normalized.startsWith('vbscript:') ||
    normalized.startsWith('livescript:') ||
    normalized.startsWith('mocha:')
  ) {
    return false;
  }

  if (normalized.startsWith('data:')) {
    // Explicitly block data:text/html and any non-raster-image data URIs
    if (normalized.startsWith('data:text/html')) return false;
    if (attrName === 'src') {
      return /^data:image\/(?:png|jpeg|jpg|gif|webp|avif);base64,/i.test(normalized);
    }
    return false;
  }

  // Allow relative URLs, anchors, http(s), and safe contact schemes on href
  if (
    normalized.startsWith('/') ||
    normalized.startsWith('#') ||
    normalized.startsWith('./') ||
    normalized.startsWith('../') ||
    normalized.startsWith('https://') ||
    normalized.startsWith('http://')
  ) {
    return true;
  }

  if (attrName === 'href' && (normalized.startsWith('mailto:') || normalized.startsWith('tel:'))) {
    return true;
  }

  // Bare relative path without colon scheme
  const colonIdx = normalized.indexOf(':');
  const slashIdx = normalized.indexOf('/');
  if (colonIdx === -1 || (slashIdx !== -1 && slashIdx < colonIdx)) {
    return true;
  }

  return false;
}

function sanitizeStyleValue(rawStyle: string): string | null {
  const decoded = decodeHtmlEntities(rawStyle)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/[\u0000-\u001f\u007f]+/g, '');
  const lower = decoded.toLowerCase();
  if (
    lower.includes('expression(') ||
    lower.includes('javascript:') ||
    lower.includes('vbscript:') ||
    lower.includes('-moz-binding') ||
    lower.includes('behavior:') ||
    lower.includes('@import') ||
    /url\s*\(/i.test(lower)
  ) {
    return null;
  }
  return rawStyle.trim();
}

function escapeAttrValue(val: string): string {
  return val.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function sanitizeTagAttributes(tagName: string, rawAttrStr: string): string {
  const allowedSpecific = TAG_SPECIFIC_ATTRS[tagName];
  const kept: string[] = [];
  let hasTargetBlank = false;
  let relValue = '';

  const attrRegex = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|`([^`]*)`|([^\s"'=<>`]+)))?/g;
  let match: RegExpExecArray | null;

  while ((match = attrRegex.exec(rawAttrStr)) !== null) {
    const rawName = match[1];
    if (!rawName) continue;
    const attrName = rawName.toLowerCase();

    // Strip all inline event handlers and active execution attributes
    if (
      /^on[a-z0-9_-]*$/i.test(attrName) ||
      attrName === 'srcdoc' ||
      attrName === 'dynsrc' ||
      attrName === 'lowsrc' ||
      attrName === 'formaction' ||
      attrName === 'xmlns'
    ) {
      continue;
    }

    const isAllowed =
      GLOBAL_SAFE_ATTRS.has(attrName) ||
      attrName.startsWith('aria-') ||
      (allowedSpecific ? allowedSpecific.has(attrName) : false);

    if (!isAllowed) {
      continue;
    }

    const rawVal = match[2] ?? match[3] ?? match[4] ?? match[5];
    if (rawVal === undefined) {
      if (attrName === 'reversed') {
        kept.push(attrName);
      }
      continue;
    }

    if (URI_ATTRS.has(attrName)) {
      if (!isSafeUri(rawVal, attrName)) {
        continue;
      }
    }

    if (attrName === 'style') {
      const cleanStyle = sanitizeStyleValue(rawVal);
      if (!cleanStyle) continue;
      kept.push(`style="${escapeAttrValue(cleanStyle)}"`);
      continue;
    }

    if (tagName === 'a' && attrName === 'target') {
      const t = rawVal.trim().toLowerCase();
      if (!['_blank', '_self', '_parent', '_top'].includes(t)) continue;
      if (t === '_blank') hasTargetBlank = true;
      kept.push(`target="${t}"`);
      continue;
    }

    if (tagName === 'a' && attrName === 'rel') {
      relValue = rawVal.trim();
      continue;
    }

    kept.push(`${attrName}="${escapeAttrValue(rawVal)}"`);
  }

  if (tagName === 'a') {
    if (hasTargetBlank) {
      const tokens = new Set(relValue.split(/\s+/).filter(Boolean));
      tokens.add('noopener');
      tokens.add('noreferrer');
      kept.push(`rel="${escapeAttrValue(Array.from(tokens).join(' '))}"`);
    } else if (relValue) {
      kept.push(`rel="${escapeAttrValue(relValue)}"`);
    }
  }

  return kept.length > 0 ? ' ' + kept.join(' ') : '';
}

export function sanitizeHtml(html: string): string {
  if (!html || typeof html !== 'string') {
    return '';
  }

  let output = html.replace(/\0/g, '');

  const pairedPattern = new RegExp(
    `<(${DANGEROUS_PAIRED_TAGS.join('|')})\\b[^>]*>[\\s\\S]*?<\\/\\1\\s*>`,
    'gi'
  );
  const standalonePattern = new RegExp(
    `<\\/?(${DANGEROUS_STANDALONE_TAGS.join('|')})\\b[^>]*>`,
    'gi'
  );

  // Iterative pass to eliminate nested/reconstructed dangerous tag payloads
  for (let pass = 0; pass < 5; pass++) {
    const prev = output;
    output = output
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(pairedPattern, '')
      .replace(standalonePattern, '');
    if (output === prev) break;
  }

  // Strip any remaining disallowed tags and sanitize attributes on safe article tags
  output = output.replace(/<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)([^>]*)>/g, (_full, slash: string, rawTag: string, attrs: string) => {
    const tag = rawTag.toLowerCase();
    if (!SAFE_TAGS.has(tag)) {
      return '';
    }
    if (slash === '/') {
      return VOID_TAGS.has(tag) ? '' : `</${tag}>`;
    }
    const cleanAttrs = sanitizeTagAttributes(tag, attrs || '');
    const selfClosing = VOID_TAGS.has(tag) || attrs.trim().endsWith('/');
    return selfClosing && VOID_TAGS.has(tag) ? `<${tag}${cleanAttrs} />` : `<${tag}${cleanAttrs}>`;
  });

  return output;
}

export default sanitizeHtml;
