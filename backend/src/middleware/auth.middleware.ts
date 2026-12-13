import type { NextFunction, RequestHandler, Response } from 'express';
import env from '../config/env';
import defaultPrisma from '../config/prisma';
import { verifyToken as defaultVerifyToken } from '../utils/jwt';
import { UnauthorizedError } from '../utils/appError';
import { createPrismaReconnect, withDbRetry } from '../utils/dbRetry';
import type {
  AuthenticatedRequest,
  JwtPayloadData,
  PrismaLikeClient,
  PublicUser,
  UserSelectFields,
} from '../types';

const USER_PUBLIC_SELECT: UserSelectFields = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

export interface AuthMiddlewareDeps {
  prisma?: Pick<PrismaLikeClient, 'user'> &
    Partial<Pick<PrismaLikeClient, '$connect' | '$disconnect'>>;
  verifyToken?: (token: string) => JwtPayloadData;
}

/**
 * Create authentication middleware with injectable dependencies for testability.
 */
export function createAuthMiddleware(deps: AuthMiddlewareDeps = {}): RequestHandler {
  const prisma = deps.prisma || defaultPrisma;
  const verifyToken = deps.verifyToken || defaultVerifyToken;

  return async (
    req: AuthenticatedRequest,
    _res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const cookies = req.cookies as Record<string, unknown> | undefined;
      const rawToken = cookies ? cookies[env.cookieName] : undefined;
      const token = typeof rawToken === 'string' ? rawToken : null;

      if (!token) {
        throw new UnauthorizedError('Authentication required');
      }

      const decoded = verifyToken(token);
      if (!decoded || !decoded.sub) {
        throw new UnauthorizedError('Invalid authentication token');
      }

      const onReconnect = createPrismaReconnect(prisma);
      const user = await withDbRetry(
        () =>
          prisma.user.findUnique({
            where: { id: decoded.sub },
            select: USER_PUBLIC_SELECT,
          }),
        {
          label: 'auth.middleware.findUser',
          onReconnect,
        }
      );

      if (!user) {
        throw new UnauthorizedError('User account no longer exists');
      }

      req.user = user as PublicUser;
      return next();
    } catch (err: unknown) {
      const errName =
        typeof err === 'object' && err !== null && 'name' in err
          ? (err as { name?: unknown }).name
          : undefined;

      if (errName === 'TokenExpiredError') {
        return next(new UnauthorizedError('Authentication token has expired'));
      }
      if (errName === 'JsonWebTokenError' || errName === 'NotBeforeError') {
        return next(new UnauthorizedError('Invalid authentication token'));
      }
      return next(err);
    }
  };
}

export const authenticate: RequestHandler = createAuthMiddleware();
