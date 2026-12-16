import pino, { type Logger } from 'pino';
import env from './env';

/**
 * Resolve the active Pino log level from environment configuration.
 */
function resolveLogLevel(): string {
  if (env.logLevel) {
    return env.logLevel;
  }
  if (env.nodeEnv === 'test') {
    return 'silent';
  }
  if (env.nodeEnv === 'development') {
    return 'debug';
  }
  return 'info';
}

/**
 * Application Pino logger with sensitive field redaction.
 */
const logger: Logger = pino({
  level: resolveLogLevel(),
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.token',
      '*.jwtSecret',
    ],
    censor: '[REDACTED]',
  },
});

export default logger;
