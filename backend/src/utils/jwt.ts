import jwt, { type SignOptions } from 'jsonwebtoken';
import type { CookieOptions } from 'express';
import env from '../config/env';
import { AppError, UnauthorizedError } from './appError';
import type { JwtPayloadData } from '../types';

const DEFAULT_EXPIRES_MS = 7 * 24 * 60 * 60 * 1000;

const UNIT_MULTIPLIERS_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
};

/**
 * Parse a JWT expiration string or number into milliseconds.
 */
export function parseExpiresInMs(expiresIn: string | number | null | undefined): number {
  if (typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0) {
    return expiresIn * 1000;
  }

  if (typeof expiresIn !== 'string') {
    return DEFAULT_EXPIRES_MS;
  }

  const trimmed = expiresIn.trim();
  if (/^\d+$/.test(trimmed)) {
    const ms = Number.parseInt(trimmed, 10);
    return ms > 0 ? ms : DEFAULT_EXPIRES_MS;
  }

  const match = /^(\d+)\s*(ms|s|m|h|d|w)$/i.exec(trimmed);
  if (!match) {
    return DEFAULT_EXPIRES_MS;
  }

  const amount = Number.parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  const multiplier = UNIT_MULTIPLIERS_MS[unit];
  if (!multiplier || amount <= 0) {
    return DEFAULT_EXPIRES_MS;
  }

  return amount * multiplier;
}

/**
 * Sign a JSON Web Token using configured secret and expiration.
 */
export function signToken(
  payload: JwtPayloadData,
  options: SignOptions = {}
): string {
  if (!env.jwtSecret) {
    throw new AppError('JWT configuration is missing', 500);
  }
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as SignOptions['expiresIn'],
    ...options,
  });
}

/**
 * Verify and decode a JSON Web Token.
 */
export function verifyToken(token: string): JwtPayloadData {
  if (!env.jwtSecret) {
    throw new AppError('JWT configuration is missing', 500);
  }
  const decoded = jwt.verify(token, env.jwtSecret);
  if (typeof decoded === 'string' || !decoded) {
    throw new UnauthorizedError('Invalid authentication token');
  }
  return decoded as JwtPayloadData;
}

/**
 * Build standard cookie options for the auth token cookie.
 */
export function getAuthCookieOptions(includeMaxAge: boolean = true): CookieOptions {
  const options: CookieOptions = {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    path: '/',
  };

  if (includeMaxAge) {
    options.maxAge = parseExpiresInMs(env.jwtExpiresIn);
  }

  return options;
}
