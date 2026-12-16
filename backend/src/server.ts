import type { Server } from 'http';
import app from './app';
import env from './config/env';
import logger from './config/logger';
import prisma from './config/prisma';
import { isTransientDbError, withDbRetry } from './utils/dbRetry';

export interface ServerPrismaClient {
  $connect: () => Promise<void>;
  $disconnect: () => Promise<void>;
}

export interface ListenableApp {
  listen: (port: number, callback?: () => void) => Server;
}

export interface StartServerDeps {
  prismaClient?: ServerPrismaClient;
  expressApp?: ListenableApp;
  exitFn?: (code: number) => void;
  retryDelayMs?: number;
}

let server: Server | null = null;

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

/**
 * Gracefully shut down the HTTP server and Prisma client connection.
 */
export async function shutdown(
  signal: string,
  prismaClient: ServerPrismaClient = prisma,
  exitFn: (code: number) => void = (code: number) => process.exit(code)
): Promise<void> {
  logger.info({ signal }, 'Shutdown signal received; closing server');
  try {
    if (server) {
      const activeServer = server;
      await new Promise<void>((resolve, reject) => {
        activeServer.close((err?: Error) => {
          if (err) {
            return reject(err);
          }
          return resolve();
        });
      });
      server = null;
    }
    await prismaClient.$disconnect();
    logger.info('Server and database connections closed cleanly');
    exitFn(0);
  } catch (err: unknown) {
    logger.error({ errMessage: getErrorMessage(err) }, 'Error during graceful shutdown');
    exitFn(1);
  }
}

/**
 * Connect to the database (with transient cold-start retries) and start the HTTP server.
 */
export async function startServer(deps: StartServerDeps = {}): Promise<Server | null> {
  const prismaClient: ServerPrismaClient = deps.prismaClient ?? prisma;
  const expressApp: ListenableApp = deps.expressApp ?? app;
  const exitFn: (code: number) => void =
    deps.exitFn ?? ((code: number) => process.exit(code));

  try {
    try {
      await withDbRetry(() => prismaClient.$connect(), {
        label: 'server.startup',
        maxRetries: 3,
        baseDelayMs: deps.retryDelayMs ?? (env.nodeEnv === 'test' ? 0 : 1000),
      });
      logger.info('Connected to PostgreSQL via Prisma');
    } catch (connectErr: unknown) {
      if (!isTransientDbError(connectErr)) {
        throw connectErr;
      }

      logger.warn(
        { errMessage: getErrorMessage(connectErr) },
        'Database temporarily unreachable at startup (e.g., cold start or network delay); starting HTTP server and retrying on incoming requests'
      );
    }

    server = expressApp.listen(env.port, () => {
      logger.info({ port: env.port, env: env.nodeEnv }, 'Backend server listening');
    });

    process.on('SIGINT', () => {
      void shutdown('SIGINT', prismaClient, exitFn);
    });
    process.on('SIGTERM', () => {
      void shutdown('SIGTERM', prismaClient, exitFn);
    });

    return server;
  } catch (err: unknown) {
    logger.error({ errMessage: getErrorMessage(err) }, 'Failed to start backend server');
    try {
      await prismaClient.$disconnect();
    } catch (disconnectErr: unknown) {
      logger.error(
        { errMessage: getErrorMessage(disconnectErr) },
        'Failed to disconnect Prisma'
      );
    }
    exitFn(1);
    return null;
  }
}

if (require.main === module) {
  void startServer();
}
