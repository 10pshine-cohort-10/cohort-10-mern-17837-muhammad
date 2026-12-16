import '../setup';
import { expect } from 'chai';
import {
  signToken,
  verifyToken,
  parseExpiresInMs,
  getAuthCookieOptions,
} from '../../src/utils/jwt';

describe('jwt utils', () => {
  describe('parseExpiresInMs', () => {
    it('parses common duration strings accurately', () => {
      expect(parseExpiresInMs('7d')).to.equal(7 * 24 * 60 * 60 * 1000);
      expect(parseExpiresInMs('2h')).to.equal(2 * 60 * 60 * 1000);
      expect(parseExpiresInMs('30m')).to.equal(30 * 60 * 1000);
      expect(parseExpiresInMs('45s')).to.equal(45 * 1000);
      expect(parseExpiresInMs('500ms')).to.equal(500);
      expect(parseExpiresInMs('1w')).to.equal(7 * 24 * 60 * 60 * 1000);
    });

    it('parses numeric seconds and numeric strings, falling back on invalid values', () => {
      expect(parseExpiresInMs(60)).to.equal(60000);
      expect(parseExpiresInMs('5000')).to.equal(5000);
      expect(parseExpiresInMs('invalid')).to.equal(7 * 24 * 60 * 60 * 1000);
      expect(parseExpiresInMs(null)).to.equal(7 * 24 * 60 * 60 * 1000);
    });
  });

  describe('signToken & verifyToken', () => {
    it('signs and verifies a payload round-trip', () => {
      const token = signToken({ sub: 'user-123', email: 'test@example.com' });
      expect(token).to.be.a('string');

      const decoded = verifyToken(token);
      expect(decoded.sub).to.equal('user-123');
      expect(decoded.email).to.equal('test@example.com');
    });

    it('throws when verifying an invalid token', () => {
      expect(() => verifyToken('invalid.jwt.token')).to.throw();
    });
  });

  describe('getAuthCookieOptions', () => {
    it('returns HttpOnly Lax cookie options with maxAge when requested', () => {
      const opts = getAuthCookieOptions(true);
      expect(opts.httpOnly).to.equal(true);
      expect(opts.sameSite).to.equal('lax');
      expect(opts.path).to.equal('/');
      expect(opts.maxAge).to.be.a('number').and.greaterThan(0);

      const clearOpts = getAuthCookieOptions(false);
      expect(clearOpts.maxAge).to.equal(undefined);
    });
  });
});
