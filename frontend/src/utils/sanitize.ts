import DOMPurify from 'dompurify';

export function sanitizeHtml(html: string | null | undefined): string {
  if (typeof html !== 'string') {
    return '';
  }
  return DOMPurify.sanitize(html, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ['target', 'rel']
  });
}

export function stripHtml(html: string | null | undefined): string {
  if (typeof html !== 'string' || !html.trim()) {
    return '';
  }

  const cleanHtml = sanitizeHtml(html);

  if (typeof document !== 'undefined') {
    const container = document.createElement('div');
    container.innerHTML = cleanHtml;
    return (container.textContent || container.innerText || '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  return cleanHtml
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isRichTextEmpty(html: string | null | undefined): boolean {
  return stripHtml(html).length === 0;
}
