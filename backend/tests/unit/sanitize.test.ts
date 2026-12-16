import '../setup';
import { expect } from 'chai';
import { sanitizeNoteHtml, hasVisibleText } from '../../src/utils/sanitize';

describe('sanitize utils', () => {
  describe('sanitizeNoteHtml', () => {
    it('preserves safe rich-text formatting tags', () => {
      const input =
        '<h1>Title</h1><p>Hello <strong>bold</strong> <em>italic</em> <u>under</u></p><ul><li>Item</li></ul><blockquote>Quote</blockquote><pre><code>const x = 1;</code></pre>';
      const result = sanitizeNoteHtml(input);
      expect(result).to.equal(input);
    });

    it('strips script tags, event handlers, and inline styles', () => {
      const input =
        '<p style="color:red" onclick="alert(1)">Safe text</p><script>alert("xss")</script><img src=x onerror=alert(1) />';
      const result = sanitizeNoteHtml(input);
      expect(result).to.equal('<p>Safe text</p>');
    });

    it('strips anchor tags and javascript URLs while preserving plain text', () => {
      const linkHtml = '<p><a href="javascript:alert(1)" target="_blank">Click here</a></p>';
      const sanitized = sanitizeNoteHtml(linkHtml);
      expect(sanitized).to.equal('<p>Click here</p>');
    });

    it('returns empty string for non-string input', () => {
      expect(sanitizeNoteHtml(null)).to.equal('');
      expect(sanitizeNoteHtml(undefined)).to.equal('');
    });
  });

  describe('hasVisibleText', () => {
    it('returns true when HTML contains visible text', () => {
      expect(hasVisibleText('<p>Hello world</p>')).to.equal(true);
    });

    it('returns false for empty tags, whitespace, nbsp, or stripped scripts', () => {
      expect(hasVisibleText('<p><br></p>')).to.equal(false);
      expect(hasVisibleText('<p>&nbsp;  </p>')).to.equal(false);
      expect(hasVisibleText(sanitizeNoteHtml('<script>alert(1)</script>'))).to.equal(false);
      expect(hasVisibleText(null)).to.equal(false);
    });
  });
});
