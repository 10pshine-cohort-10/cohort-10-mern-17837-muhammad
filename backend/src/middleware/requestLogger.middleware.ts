import pinoHttp from 'pino-http';
import type { IncomingMessage, ServerResponse } from 'http';
import type { RequestHandler } from 'express';
import logger from '../config/logger';

/**
 * HTTP request/response logging middleware powered by Pino.
 */
const requestLogger: RequestHandler = pinoHttp({
  logger,
  customLogLevel(
    _req: IncomingMessage,
    res: ServerResponse,
    err?: Error
  ): 'error' | 'warn' | 'info' {
    if (res.statusCode >= 500 || err) {
      return 'error';
    }
    if (res.statusCode >= 400) {
      return 'warn';
    }
    return 'info';
  },
  customSuccessMessage(req: IncomingMessage, res: ServerResponse): string {
    return `${req.method ?? 'UNKNOWN'} ${req.url ?? '/'} ${res.statusCode}`;
  },
  customErrorMessage(req: IncomingMessage, res: ServerResponse, err: Error): string {
    return `${req.method ?? 'UNKNOWN'} ${req.url ?? '/'} ${res.statusCode} - ${err.message}`;
  },
});

export default requestLogger;
