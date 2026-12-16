import sanitizeHtml, { type IOptions } from 'sanitize-html';

const ALLOWED_NOTE_TAGS: string[] = [
  'p',
  'br',
  'strong',
  'b',
  'em',
  'i',
  'u',
  'h1',
  'h2',
  'h3',
  'h4',
  'ol',
  'ul',
  'li',
  'blockquote',
  'code',
  'pre',
];

const SANITIZE_OPTIONS: IOptions = {
  allowedTags: ALLOWED_NOTE_TAGS,
  allowedAttributes: {},
  disallowedTagsMode: 'discard',
};

/**
 * Sanitize rich-text note HTML, stripping unsafe tags, scripts, event handlers, and inline styles.
 */
export function sanitizeNoteHtml(html: unknown): string {
  if (typeof html !== 'string') {
    return '';
  }
  return sanitizeHtml(html, SANITIZE_OPTIONS).trim();
}

/**
 * Check whether an HTML string contains non-whitespace visible text.
 */
export function hasVisibleText(html: unknown): boolean {
  if (typeof html !== 'string') {
    return false;
  }
  const plainText = sanitizeHtml(html, {
    allowedTags: [],
    allowedAttributes: {},
  });
  const normalized = plainText.replace(/&nbsp;/gi, ' ').trim();
  return normalized.length > 0;
}
