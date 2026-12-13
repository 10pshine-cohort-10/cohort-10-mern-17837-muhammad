import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodIssue, ZodTypeAny } from 'zod';
import { ValidationError } from '../utils/appError';
import type { FieldError } from '../types';

/**
 * Format Zod validation issues into [{ field, message }] entries.
 */
function formatIssues(issues: ZodIssue[]): FieldError[] {
  return issues.map((issue: ZodIssue) => {
    const pathParts = Array.isArray(issue.path) ? [...issue.path] : [];
    const first = pathParts[0];
    if (first === 'body' || first === 'params' || first === 'query') {
      pathParts.shift();
    }
    const field = pathParts.length > 0 ? pathParts.join('.') : 'request';
    return {
      field,
      message: issue.message,
    };
  });
}

interface ParsedRequestShape {
  body?: Request['body'];
  params?: Request['params'];
  query?: Request['query'];
}

/**
 * Express middleware factory to validate request body, params, and query with a Zod schema.
 */
export default function validate(schema: ZodTypeAny): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.safeParse({
        body: req.body,
        params: req.params,
        query: req.query,
      });

      if (!parsed.success) {
        const errors = formatIssues(parsed.error.issues);
        return next(new ValidationError('Validation failed', errors));
      }

      const data = parsed.data as ParsedRequestShape;
      if (data.body !== undefined) {
        req.body = data.body;
      }
      if (data.params !== undefined) {
        req.params = data.params;
      }
      if (data.query !== undefined) {
        req.query = data.query;
      }

      return next();
    } catch (err: unknown) {
      return next(err);
    }
  };
}
