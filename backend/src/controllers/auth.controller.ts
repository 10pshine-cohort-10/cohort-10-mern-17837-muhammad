import type { NextFunction, Request, RequestHandler, Response } from 'express';
import env from '../config/env';
import logger from '../config/logger';
import defaultAuthService, { type AuthService } from '../services/auth.service';
import { getAuthCookieOptions } from '../utils/jwt';
import { UnauthorizedError } from '../utils/appError';
import type {
  ApiSuccessResponse,
  AuthenticatedRequest,
  LoginInput,
  PublicUser,
  RegisterInput,
} from '../types';

export interface AuthController {
  register: RequestHandler;
  login: RequestHandler;
  logout: RequestHandler;
  getMe: RequestHandler;
}

/**
 * Create authentication controller handlers with an injectable auth service.
 */
export function createAuthController(
  authService: AuthService = defaultAuthService
): AuthController {
  async function register(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const { name, email, password } = req.body as RegisterInput;
      const { user, token } = await authService.register({ name, email, password });

      res.cookie(env.cookieName, token, getAuthCookieOptions(true));
      logger.info({ userId: user.id }, 'User registered successfully');

      const responseBody: ApiSuccessResponse<{ user: PublicUser }> = {
        success: true,
        message: 'Account created successfully',
        data: { user },
      };
      return res.status(201).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function login(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      const { email, password } = req.body as LoginInput;
      const { user, token } = await authService.login({ email, password });

      res.cookie(env.cookieName, token, getAuthCookieOptions(true));
      logger.info({ userId: user.id }, 'User logged in successfully');

      const responseBody: ApiSuccessResponse<{ user: PublicUser }> = {
        success: true,
        message: 'Logged in successfully',
        data: { user },
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function logout(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      res.clearCookie(env.cookieName, getAuthCookieOptions(false));
      logger.info('User logged out');

      const responseBody: ApiSuccessResponse<never> = {
        success: true,
        message: 'Logged out successfully',
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function getMe(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const user = await authService.getCurrentUser(req.user.id);
      const responseBody: ApiSuccessResponse<{ user: PublicUser }> = {
        success: true,
        data: { user },
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  return {
    register,
    login,
    logout,
    getMe,
  };
}

const defaultController: AuthController = createAuthController();

export const register = defaultController.register;
export const login = defaultController.login;
export const logout = defaultController.logout;
export const getMe = defaultController.getMe;
export default defaultController;
