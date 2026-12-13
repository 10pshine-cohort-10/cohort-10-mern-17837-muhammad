import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import env from './config/env';
import requestLogger from './middleware/requestLogger.middleware';
import errorMiddleware from './middleware/error.middleware';
import { NotFoundError } from './utils/appError';
import defaultApiRouter, { createApiRouter } from './routes';
import { createAuthRouter } from './routes/auth.routes';
import { createNoteRouter } from './routes/note.routes';
import { createAuthController } from './controllers/auth.controller';
import { createNoteController } from './controllers/note.controller';
import { createAuthService } from './services/auth.service';
import { createNoteService } from './services/note.service';
import { createAuthMiddleware } from './middleware/auth.middleware';
import type { PrismaLikeClient } from './types';

export interface AppDeps {
  prisma?: PrismaLikeClient;
}

/**
 * Create and configure the Express application.
 * Accepts optional dependency overrides (e.g. stubbed Prisma client) for testing.
 */
export function createApp(deps: AppDeps = {}): Express {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.clientUrl,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestLogger);

  let apiRouter = defaultApiRouter;
  if (deps.prisma) {
    const authenticate = createAuthMiddleware({ prisma: deps.prisma });
    const authService = createAuthService({ prisma: deps.prisma });
    const noteService = createNoteService({ prisma: deps.prisma });
    const authController = createAuthController(authService);
    const noteController = createNoteController(noteService);

    const authRouter = createAuthRouter({ authController, authenticate });
    const noteRouter = createNoteRouter({ noteController, authenticate });
    apiRouter = createApiRouter({ authRouter, noteRouter });
  }

  app.use('/api', apiRouter);

  app.use((req: Request, _res: Response, next: NextFunction): void => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
  });

  app.use(errorMiddleware);

  return app;
}

const app: Express = createApp();

export default app;
