import logger from '../config/logger';

export interface DbRetryOptions {
  label?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  onReconnect?: () => Promise<void>;
}

const TRANSIENT_PRISMA_CODES = new Set<string>(['P1001', 'P1002', 'P1008', 'P1017']);
const NON_TRANSIENT_PRISMA_CODES = new Set<string>([
  'P1000',
  'P1003',
  'P1010',
  'P1011',
  'P1012',
  'P1013',
]);
const TRANSIENT_NETWORK_CODES = new Set<string>([
  'ECONNREFUSED',
  'ECONNRESET',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
]);
const TRANSIENT_MESSAGE_PATTERNS: readonly string[] = [
  "can't reach database server",
  'connection terminated unexpectedly',
  'server has closed the connection',
];
const NON_TEST_BACKOFF_MS: readonly number[] = [500, 1000, 2000, 3000];

interface ErrorLikeRecord {
  name?: unknown;
  code?: unknown;
  errorCode?: unknown;
  message?: unknown;
  cause?: unknown;
}

function asErrorRecord(err: unknown): ErrorLikeRecord | null {
  if (typeof err === 'object' && err !== null) {
    return err as ErrorLikeRecord;
  }
  return null;
}

/**
 * Determine whether an error represents a transient database connectivity failure.
 */
export function isTransientDbError(err: unknown, depth: number = 0): boolean {
  if (depth > 3 || !err) {
    return false;
  }

  const record = asErrorRecord(err);
  if (!record) {
    return false;
  }

  const code =
    typeof record.code === 'string'
      ? record.code
      : typeof record.errorCode === 'string'
        ? record.errorCode
        : '';

  if (code && NON_TRANSIENT_PRISMA_CODES.has(code)) {
    return false;
  }

  if (record.name === 'PrismaClientInitializationError') {
    return true;
  }

  if (code && (TRANSIENT_PRISMA_CODES.has(code) || TRANSIENT_NETWORK_CODES.has(code))) {
    return true;
  }

  if (typeof record.message === 'string') {
    const normalizedMessage = record.message.toLowerCase();
    for (const pattern of TRANSIENT_MESSAGE_PATTERNS) {
      if (normalizedMessage.includes(pattern)) {
        return true;
      }
    }
  }

  if (record.cause) {
    return isTransientDbError(record.cause, depth + 1);
  }

  return false;
}

function getRetryDelayMs(attempt: number, baseDelayMs?: number): number {
  if (baseDelayMs !== undefined) {
    return Math.max(0, baseDelayMs * (attempt + 1));
  }
  if (process.env.NODE_ENV === 'test') {
    return 10;
  }
  return (
    NON_TEST_BACKOFF_MS[attempt] ??
    NON_TEST_BACKOFF_MS[NON_TEST_BACKOFF_MS.length - 1]
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Create a Prisma reconnect handler that resets stale pooled connections before reconnecting.
 */
export function createPrismaReconnect(prisma: {
  $connect?: () => Promise<void>;
  $disconnect?: () => Promise<void>;
}): (() => Promise<void>) | undefined {
  if (!prisma.$connect) {
    return undefined;
  }

  const connect = prisma.$connect.bind(prisma);
  const disconnect = prisma.$disconnect ? prisma.$disconnect.bind(prisma) : undefined;

  return async (): Promise<void> => {
    if (disconnect) {
      try {
        await disconnect();
      } catch {
        // Ignore disconnect errors when clearing stale pool connections.
      }
    }
    try {
      await connect();
    } catch (err: unknown) {
      throw err;
    }
  };
}

/**
 * Execute an async database operation with bounded retries on transient connectivity errors.
 */
export async function withDbRetry<T>(
  operation: () => Promise<T>,
  options: DbRetryOptions = {}
): Promise<T> {
  const label: string = options.label ?? 'db.operation';
  const maxRetries: number = options.maxRetries ?? 4;

  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (err: unknown) {
      const canRetry = attempt < maxRetries && isTransientDbError(err);
      if (!canRetry) {
        throw err;
      }

      const delayMs = getRetryDelayMs(attempt, options.baseDelayMs);
      const record = asErrorRecord(err);
      logger.warn(
        {
          label,
          attempt: attempt + 1,
          maxRetries,
          delayMs,
          errName: typeof record?.name === 'string' ? record.name : 'Error',
          errCode: typeof record?.code === 'string' ? record.code : undefined,
          errMessage: typeof record?.message === 'string' ? record.message : String(err),
        },
        'Transient database error detected; retrying operation'
      );

      if (delayMs > 0) {
        try {
          await sleep(delayMs);
        } catch {
          // Ignore timer interruption errors before retry.
        }
      }

      if (options.onReconnect) {
        try {
          await options.onReconnect();
        } catch (reconnectErr: unknown) {
          const reconnectRecord = asErrorRecord(reconnectErr);
          logger.warn(
            {
              label,
              attempt: attempt + 1,
              errMessage:
                typeof reconnectRecord?.message === 'string'
                  ? reconnectRecord.message
                  : String(reconnectErr),
            },
            'Database reconnect attempt failed during retry'
          );
        }
      }
    }
  }

  throw new Error(`Database retry loop exited unexpectedly for ${label}`);
}
