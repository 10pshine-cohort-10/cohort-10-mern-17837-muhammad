import '../setup';
import { expect } from 'chai';
import sinon from 'sinon';
import { isTransientDbError, withDbRetry } from '../../src/utils/dbRetry';

interface ErrorWithCode extends Error {
  code?: string;
}

function createCodedError(message: string, code?: string, name?: string): ErrorWithCode {
  const err: ErrorWithCode = new Error(message);
  if (code) {
    err.code = code;
  }
  if (name) {
    err.name = name;
  }
  return err;
}

describe('dbRetry utils', () => {
  afterEach(() => {
    sinon.restore();
  });

  describe('isTransientDbError', () => {
    it('detects PrismaClientInitializationError and Prisma transient error codes', () => {
      expect(
        isTransientDbError(createCodedError('Init failed', undefined, 'PrismaClientInitializationError'))
      ).to.equal(true);
      expect(isTransientDbError(createCodedError('Cannot reach db', 'P1001'))).to.equal(true);
      expect(isTransientDbError(createCodedError('Timed out', 'P1002'))).to.equal(true);
      expect(isTransientDbError(createCodedError('Operation timed out', 'P1008'))).to.equal(true);
      expect(isTransientDbError(createCodedError('Server closed connection', 'P1017'))).to.equal(true);
    });

    it('detects transient network error codes and database connection messages', () => {
      expect(isTransientDbError(createCodedError('connect ECONNREFUSED', 'ECONNREFUSED'))).to.equal(true);
      expect(isTransientDbError(createCodedError('socket hang up', 'ECONNRESET'))).to.equal(true);
      expect(isTransientDbError(createCodedError('network timeout', 'ETIMEDOUT'))).to.equal(true);
      expect(isTransientDbError(createCodedError('broken pipe', 'EPIPE'))).to.equal(true);
      expect(isTransientDbError(createCodedError('host not found', 'ENOTFOUND'))).to.equal(true);
      expect(
        isTransientDbError(new Error("Can't reach database server at `db.internal:5432`"))
      ).to.equal(true);
      expect(isTransientDbError(new Error('Connection terminated unexpectedly'))).to.equal(true);
      expect(isTransientDbError(new Error('Server has closed the connection.'))).to.equal(true);
    });

    it('returns false for non-transient application or constraint errors', () => {
      expect(isTransientDbError(createCodedError('Unique constraint', 'P2002'))).to.equal(false);
      expect(isTransientDbError(new Error('Validation failed'))).to.equal(false);
      expect(isTransientDbError(null)).to.equal(false);
    });
  });

  describe('withDbRetry', () => {
    it('retries transient failures and resolves when a subsequent attempt succeeds', async (): Promise<void> => {
      try {
        const transientErr = createCodedError(
          "Can't reach database server at localhost:5432",
          'P1001',
          'PrismaClientInitializationError'
        );
        const operation = sinon.stub();
        operation.onFirstCall().rejects(transientErr);
        operation.onSecondCall().rejects(createCodedError('ECONNRESET', 'ECONNRESET'));
        operation.onThirdCall().resolves('recovered-result');

        const onReconnect = sinon.stub().resolves();

        const result = await withDbRetry(() => operation(), {
          label: 'test.recover',
          maxRetries: 3,
          baseDelayMs: 1,
          onReconnect,
        });

        expect(result).to.equal('recovered-result');
        expect(operation.callCount).to.equal(3);
        expect(onReconnect.callCount).to.equal(2);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('continues retrying even if onReconnect rejects', async (): Promise<void> => {
      try {
        const operation = sinon.stub();
        operation.onFirstCall().rejects(createCodedError('Connection reset', 'ECONNRESET'));
        operation.onSecondCall().resolves('ok');

        const onReconnect = sinon.stub().rejects(new Error('Reconnect failed'));

        const result = await withDbRetry(() => operation(), {
          label: 'test.reconnectFailure',
          maxRetries: 2,
          baseDelayMs: 0,
          onReconnect,
        });

        expect(result).to.equal('ok');
        expect(operation.callCount).to.equal(2);
        expect(onReconnect.callCount).to.equal(1);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('rethrows immediately without retrying on non-transient errors', async (): Promise<void> => {
      try {
        const nonTransient = createCodedError('Unique violation', 'P2002');
        const operation = sinon.stub().rejects(nonTransient);

        let caught: unknown;
        try {
          await withDbRetry(() => operation(), {
            label: 'test.nonTransient',
            maxRetries: 3,
            baseDelayMs: 0,
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.equal(nonTransient);
        expect(operation.callCount).to.equal(1);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('rethrows after exhausting maxRetries on persistent transient failures', async (): Promise<void> => {
      try {
        const transientErr = createCodedError('Database unreachable', 'P1001');
        const operation = sinon.stub().rejects(transientErr);

        let caught: unknown;
        try {
          await withDbRetry(() => operation(), {
            label: 'test.exhausted',
            maxRetries: 2,
            baseDelayMs: 0,
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.equal(transientErr);
        expect(operation.callCount).to.equal(3);
      } catch (err: unknown) {
        throw err;
      }
    });
  });
});
