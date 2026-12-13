import express, { type RequestHandler, type Router } from 'express';
import validate from '../middleware/validate.middleware';
import { authenticate as defaultAuthenticate } from '../middleware/auth.middleware';
import defaultAuthController, { type AuthController } from '../controllers/auth.controller';
import { registerSchema, loginSchema } from '../validators/auth.validator';

export interface AuthRouterDeps {
  authController?: AuthController;
  authenticate?: RequestHandler;
}

/**
 * Create authentication router with optional injected dependencies.
 */
export function createAuthRouter(deps: AuthRouterDeps = {}): Router {
  const router = express.Router();
  const authController = deps.authController || defaultAuthController;
  const authenticate = deps.authenticate || defaultAuthenticate;

  router.post('/register', validate(registerSchema), authController.register);
  router.post('/login', validate(loginSchema), authController.login);
  router.post('/logout', authController.logout);
  router.get('/me', authenticate, authController.getMe);

  return router;
}

const defaultAuthRouter: Router = createAuthRouter();

export default defaultAuthRouter;
