import path from 'path';
import dotenv from 'dotenv';

try {
  dotenv.config({ path: path.resolve(__dirname, '../../.env') });
} catch {
  // Ignore missing .env file; environment variables may be injected directly.
}

const nodeEnv: string = process.env.NODE_ENV || 'development';
const isTest: boolean = nodeEnv === 'test';

const databaseUrl: string =
  process.env.DATABASE_URL ||
  (isTest ? 'postgresql://test:test@localhost:5432/notes_test?schema=public' : '');

const jwtSecret: string =
  process.env.JWT_SECRET ||
  (isTest ? 'test-jwt-secret-must-be-at-least-32-characters' : '');

if (!isTest) {
  if (!databaseUrl) {
    console.warn('[env] Warning: DATABASE_URL is not set.');
  }
  if (!jwtSecret) {
    console.warn('[env] Warning: JWT_SECRET is not set.');
  }
}

export interface EnvConfig {
  port: number;
  nodeEnv: string;
  databaseUrl: string;
  jwtSecret: string;
  jwtExpiresIn: string;
  clientUrl: string;
  cookieName: string;
  logLevel: string;
}

/**
 * Application configuration loaded from environment variables.
 */
const env: EnvConfig = {
  port: Number.parseInt(process.env.PORT || '5000', 10),
  nodeEnv,
  databaseUrl,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  cookieName: 'access_token',
  logLevel: process.env.LOG_LEVEL || '',
};

export default env;
