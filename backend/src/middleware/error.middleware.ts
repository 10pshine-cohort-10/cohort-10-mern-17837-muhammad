import { ZodError, type ZodIssue } from 'zod';
import type { NextFunction, Request, Response } from 'express';
import logger from '../config/logger';
import { AppError } from '../utils/appError';
import { isTransientDbError } from '../utils/dbRetry';
import type { ApiErrorResponse, FieldError } from '../types';

const DB_UNAVAILABLE_MESSAGE =
  'Database service is temporarily unavailable. Please try again in a moment.';
const GENERIC_SERVER_ERROR_MESSAGE =
  'An unexpected server error occurred. Please try again.';

const DB_UNAVAILABLE_CODES = new Set<string>([
  'P1001',
  'P1002',
  'P1008',
  'P1017',
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
]);

const PRISMA_ERROR_NAMES = new Set<string>([
  'PrismaClientValidationError',
  'PrismaClientKnownRequestError',
  'PrismaClientUnknownRequestError',
  'PrismaClientRustPanicError',
]);

interface NormalizedError {
  statusCode: number;
  message: string;
  errors: FieldError[] | null;
}

interface UnknownErrorRecord {
  name?: unknown;
  code?: unknown;
  errorCode?: unknown;
  message?: unknown;
  status?: unknown;
  stack?: unknown;
}

function getErrorRecord(err: unknown): UnknownErrorRecord {
  if (typeof err === 'object' && err !== null) {
    return err as UnknownErrorRecord;
  }
  return {};
}

/**
 * Convert a ZodError into field-level error entries.
 */
function mapZodError(zodError: ZodError): FieldError[] {
  return zodError.issues.map((issue: ZodIssue) => {
    const pathParts = Array.isArray(issue.path) ? [...issue.path] : [];
    const first = pathParts[0];
    if (first === 'body' || first === 'params' || first === 'query') {
      pathParts.shift();
    }
    return {
      field: pathParts.length > 0 ? pathParts.join('.') : 'request',
      message: issue.message,
    };
  });
}

/**
 * Normalize an arbitrary thrown error into an HTTP status, safe message, and optional errors array.
 */
export function normalizeError(err: unknown): NormalizedError {
  if (err instanceof AppError) {
    return {
      statusCode: err.statusCode,
      message: err.message,
      errors: Array.isArray(err.errors) && err.errors.length > 0 ? err.errors : null,
    };
  }

  const record = getErrorRecord(err);
  const errName = typeof record.name === 'string' ? record.name : '';
  const errCode =
    typeof record.code === 'string'
      ? record.code
      : typeof record.errorCode === 'string'
        ? record.errorCode
        : '';

  if (err instanceof ZodError || errName === 'ZodError') {
    return {
      statusCode: 400,
      message: 'Validation failed',
      errors: err instanceof ZodError ? mapZodError(err) : null,
    };
  }

  if (errName === 'TokenExpiredError') {
    return { statusCode: 401, message: 'Authentication token has expired', errors: null };
  }

  if (errName === 'JsonWebTokenError' || errName === 'NotBeforeError') {
    return { statusCode: 401, message: 'Invalid authentication token', errors: null };
  }

  if (
    errName === 'PrismaClientInitializationError' ||
    DB_UNAVAILABLE_CODES.has(errCode) ||
    isTransientDbError(err)
  ) {
    return {
      statusCode: 503,
      message: DB_UNAVAILABLE_MESSAGE,
      errors: null,
    };
  }

  if (errCode === 'P2002') {
    return { statusCode: 409, message: 'Resource already exists', errors: null };
  }

  if (errCode === 'P2025') {
    return { statusCode: 404, message: 'Resource not found', errors: null };
  }

  if (errCode === 'P2003' || errCode === 'P2023') {
    return { statusCode: 400, message: 'Invalid resource reference', errors: null };
  }

  if (err instanceof SyntaxError && record.status === 400 && 'body' in err) {
    return { statusCode: 400, message: 'Malformed JSON request body', errors: null };
  }

  if (PRISMA_ERROR_NAMES.has(errName)) {
    return {
      statusCode: 500,
      message: GENERIC_SERVER_ERROR_MESSAGE,
      errors: null,
    };
  }

  return {
    statusCode: 500,
    message: GENERIC_SERVER_ERROR_MESSAGE,
    errors: null,
  };
}

/**
 * Global Express error-handling middleware.
 */
export default function errorMiddleware(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): Response | void {
  if (res.headersSent) {
    return next(err);
  }

  const record = getErrorRecord(err);
  const errName = typeof record.name === 'string' ? record.name : 'UnknownError';
  const errCode =
    typeof record.code === 'string'
      ? record.code
      : typeof record.errorCode === 'string'
        ? record.errorCode
        : undefined;
  const errMessage = typeof record.message === 'string' ? record.message : String(err);
  const stack = typeof record.stack === 'string' ? record.stack : undefined;

  const { statusCode, message, errors } = normalizeError(err);

  if (statusCode >= 500) {
    logger.error(
      {
        statusCode,
        errName,
        errCode,
        errMessage,
        method: req.method,
        path: req.originalUrl,
        stack,
      },
      statusCode === 503 ? 'Database service unavailable' : 'Unhandled server error'
    );
  } else {
    logger.warn(
      {
        statusCode,
        errName,
        errCode,
        message,
        method: req.method,
        path: req.originalUrl,
      },
      'Handled application exception'
    );
  }

  const payload: ApiErrorResponse = {
    success: false,
    message,
  };

  if (errors) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
}
