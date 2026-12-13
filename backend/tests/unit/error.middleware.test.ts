import '../setup';
import { expect } from 'chai';
import sinon from 'sinon';
import { z } from 'zod';
import type { NextFunction, Request, Response } from 'express';
import env from '../../src/config/env';
import errorMiddleware from '../../src/middleware/error.middleware';
import {
  ValidationError,
  ForbiddenError,
  NotFoundError,
} from '../../src/utils/appError';

interface MockResponse {
  headersSent: boolean;
  statusCode: number;
  body: Record<string, unknown> | null;
  status(code: number): MockResponse;
  json(payload: Record<string, unknown>): MockResponse;
}

interface CodedError extends Error {
  code?: string;
}

function createMockRes(): MockResponse {
  const res: MockResponse = {
    headersSent: false,
    statusCode: 200,
    body: null,
    status(code: number): MockResponse {
      this.statusCode = code;
      return this;
    },
    json(payload: Record<string, unknown>): MockResponse {
      this.body = payload;
      return this;
    },
  };
  return res;
}

function createNamedError(message: string, name: string, code?: string): CodedError {
  const err: CodedError = new Error(message);
  err.name = name;
  if (code) {
    err.code = code;
  }
  return err;
}

describe('error.middleware', () => {
  let originalNodeEnv: string;

  beforeEach(() => {
    originalNodeEnv = env.nodeEnv;
  });

  afterEach(() => {
    env.nodeEnv = originalNodeEnv;
    sinon.restore();
  });

  it('delegates to next(err) when headers have already been sent', () => {
    const res = createMockRes();
    res.headersSent = true;
    const next = sinon.stub();
    const err = new Error('Late error');

    errorMiddleware(
      err,
      {} as Request,
      res as unknown as Response,
      next as unknown as NextFunction
    );
    expect(next.calledOnceWithExactly(err)).to.equal(true);
  });

  it('formats ValidationError with field errors', () => {
    const res = createMockRes();
    const err = new ValidationError('Validation failed', [
      { field: 'email', message: 'Invalid email' },
    ]);

    errorMiddleware(
      err,
      {} as Request,
      res as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res.statusCode).to.equal(400);
    expect(res.body).to.deep.equal({
      success: false,
      message: 'Validation failed',
      errors: [{ field: 'email', message: 'Invalid email' }],
    });
  });

  it('formats operational AppError subclasses without errors array', () => {
    const res = createMockRes();
    errorMiddleware(
      new ForbiddenError('Access denied'),
      {} as Request,
      res as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res.statusCode).to.equal(403);
    expect(res.body).to.deep.equal({ success: false, message: 'Access denied' });

    const res404 = createMockRes();
    errorMiddleware(
      new NotFoundError('Missing'),
      {} as Request,
      res404 as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res404.statusCode).to.equal(404);
    expect(res404.body).to.deep.equal({ success: false, message: 'Missing' });
  });

  it('formats ZodError instances as 400 Validation failed', () => {
    const schema = z.object({ body: z.object({ title: z.string().min(1) }) });
    const parsed = schema.safeParse({ body: { title: '' } });
    expect(parsed.success).to.equal(false);
    if (parsed.success) {
      return;
    }

    const res = createMockRes();
    errorMiddleware(
      parsed.error,
      {} as Request,
      res as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res.statusCode).to.equal(400);
    expect(res.body?.success).to.equal(false);
    expect(res.body?.message).to.equal('Validation failed');
    const errors = res.body?.errors as Array<{ field: string; message: string }>;
    expect(errors[0].field).to.equal('title');
  });

  it('handles JWT errors and Prisma known constraint/reference codes', () => {
    const jwtErr = createNamedError('jwt malformed', 'JsonWebTokenError');
    const resJwt = createMockRes();
    errorMiddleware(
      jwtErr,
      {} as Request,
      resJwt as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(resJwt.statusCode).to.equal(401);

    const expErr = createNamedError('jwt expired', 'TokenExpiredError');
    const resExp = createMockRes();
    errorMiddleware(
      expErr,
      {} as Request,
      resExp as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(resExp.statusCode).to.equal(401);

    const p2002 = createNamedError('Unique violation', 'PrismaClientKnownRequestError', 'P2002');
    const res2002 = createMockRes();
    errorMiddleware(
      p2002,
      {} as Request,
      res2002 as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res2002.statusCode).to.equal(409);

    const p2025 = createNamedError('Record not found', 'PrismaClientKnownRequestError', 'P2025');
    const res2025 = createMockRes();
    errorMiddleware(
      p2025,
      {} as Request,
      res2025 as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res2025.statusCode).to.equal(404);

    const p2003 = createNamedError('FK violation', 'PrismaClientKnownRequestError', 'P2003');
    const res2003 = createMockRes();
    errorMiddleware(
      p2003,
      {} as Request,
      res2003 as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(res2003.statusCode).to.equal(400);
  });

  it('maps PrismaClientInitializationError, P1001, and ECONNREFUSED to 503 without leaking DB host or file paths', () => {
    env.nodeEnv = 'development';
    const expectedMessage =
      'Database service is temporarily unavailable. Please try again in a moment.';

    const initErr = createNamedError(
      "\nInvalid `prisma.user.findUnique()` invocation in /app/src/services/auth.service.ts:42:\nCan't reach database server at `ep-cool-host.neon.tech:5432`",
      'PrismaClientInitializationError'
    );
    const resInit = createMockRes();
    errorMiddleware(
      initErr,
      {} as Request,
      resInit as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(resInit.statusCode).to.equal(503);
    expect(resInit.body).to.deep.equal({
      success: false,
      message: expectedMessage,
    });
    expect(JSON.stringify(resInit.body)).to.not.include('neon.tech');
    expect(JSON.stringify(resInit.body)).to.not.include('/app/src');

    const p1001Err = createNamedError(
      "Can't reach database server at `db.internal:5432`",
      'PrismaClientKnownRequestError',
      'P1001'
    );
    const resP1001 = createMockRes();
    errorMiddleware(
      p1001Err,
      {} as Request,
      resP1001 as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(resP1001.statusCode).to.equal(503);
    expect(resP1001.body).to.deep.equal({
      success: false,
      message: expectedMessage,
    });

    const netErr = createNamedError('connect ECONNREFUSED 127.0.0.1:5432', 'Error', 'ECONNREFUSED');
    const resNet = createMockRes();
    errorMiddleware(
      netErr,
      {} as Request,
      resNet as unknown as Response,
      sinon.stub() as unknown as NextFunction
    );
    expect(resNet.statusCode).to.equal(503);
    expect(resNet.body).to.deep.equal({
      success: false,
      message: expectedMessage,
    });
  });

  it('never leaks raw Prisma errors, SQL snippets, or stack traces in development or production', () => {
    const expectedGenericMessage =
      'An unexpected server error occurred. Please try again.';

    for (const mode of ['development', 'production']) {
      env.nodeEnv = mode;

      const prismaValidationErr = createNamedError(
        'Invalid `prisma.note.create()` invocation: SELECT * FROM notes WHERE password = $1',
        'PrismaClientValidationError'
      );
      const resPrisma = createMockRes();
      errorMiddleware(
        prismaValidationErr,
        {} as Request,
        resPrisma as unknown as Response,
        sinon.stub() as unknown as NextFunction
      );
      expect(resPrisma.statusCode).to.equal(500);
      expect(resPrisma.body).to.deep.equal({
        success: false,
        message: expectedGenericMessage,
      });
      expect(resPrisma.body).to.not.have.property('stack');

      const unexpectedErr = new Error('FATAL: password authentication failed for user postgres');
      const resUnexpected = createMockRes();
      errorMiddleware(
        unexpectedErr,
        {} as Request,
        resUnexpected as unknown as Response,
        sinon.stub() as unknown as NextFunction
      );
      expect(resUnexpected.statusCode).to.equal(500);
      expect(resUnexpected.body).to.deep.equal({
        success: false,
        message: expectedGenericMessage,
      });
      expect(resUnexpected.body).to.not.have.property('stack');
    }
  });
});
