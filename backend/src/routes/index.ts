import express, { type Request, type Response, type Router } from 'express';
import defaultAuthRouter from './auth.routes';
import defaultNoteRouter from './note.routes';
import type { ApiSuccessResponse } from '../types';

export interface ApiRouterDeps {
  authRouter?: Router;
  noteRouter?: Router;
}

/**
 * Create the root API router.
 */
export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = express.Router();
  const authRouter = deps.authRouter || defaultAuthRouter;
  const noteRouter = deps.noteRouter || defaultNoteRouter;

  router.get('/health', (_req: Request, res: Response): Response => {
    const body: ApiSuccessResponse<never> = {
      success: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
    return res.status(200).json(body);
  });

  router.use('/auth', authRouter);
  router.use('/notes', noteRouter);

  return router;
}

const defaultApiRouter: Router = createApiRouter();

export default defaultApiRouter;
