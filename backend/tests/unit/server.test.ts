import '../setup';
import type { Server } from 'http';
import { expect } from 'chai';
import sinon from 'sinon';
import { startServer, type ListenableApp } from '../../src/server';

interface CodedError extends Error {
  code?: string;
}

function createCodedError(message: string, code: string, name: string): CodedError {
  const err: CodedError = new Error(message);
  err.code = code;
  err.name = name;
  return err;
}

describe('server startup resilience', () => {
  afterEach(() => {
    sinon.restore();
  });

  it('retries transient Prisma $connect failures and starts listening once recovered', async (): Promise<void> => {
    try {
      const connectStub = sinon.stub();
      connectStub
        .onFirstCall()
        .rejects(
          createCodedError(
            "Can't reach database server at `ep-host.neon.tech:5432`",
            'P1001',
            'PrismaClientInitializationError'
          )
        );
      connectStub.onSecondCall().resolves();

      const fakeServer = { close: sinon.stub() } as unknown as Server;
      const listenStub = sinon.stub().callsFake((_port: number, cb?: () => void) => {
        if (cb) {
          cb();
        }
        return fakeServer;
      });
      const exitStub = sinon.stub();

      const started = await startServer({
        prismaClient: {
          $connect: connectStub,
          $disconnect: sinon.stub().resolves(),
        },
        expressApp: { listen: listenStub as unknown as ListenableApp['listen'] },
        exitFn: exitStub,
        retryDelayMs: 0,
      });

      expect(started).to.equal(fakeServer);
      expect(connectStub.callCount).to.equal(2);
      expect(listenStub.calledOnce).to.equal(true);
      expect(exitStub.called).to.equal(false);
    } catch (err: unknown) {
      throw err;
    }
  });

  it('starts HTTP server even if database remains transiently unreachable at startup', async (): Promise<void> => {
    try {
      const connectStub = sinon.stub().rejects(
        createCodedError(
          "Can't reach database server at `ep-host.neon.tech:5432`",
          'P1001',
          'PrismaClientInitializationError'
        )
      );

      const fakeServer = { close: sinon.stub() } as unknown as Server;
      const listenStub = sinon.stub().returns(fakeServer);
      const exitStub = sinon.stub();

      const started = await startServer({
        prismaClient: {
          $connect: connectStub,
          $disconnect: sinon.stub().resolves(),
        },
        expressApp: { listen: listenStub as unknown as ListenableApp['listen'] },
        exitFn: exitStub,
        retryDelayMs: 0,
      });

      expect(started).to.equal(fakeServer);
      expect(connectStub.callCount).to.equal(4);
      expect(listenStub.calledOnce).to.equal(true);
      expect(exitStub.called).to.equal(false);
    } catch (err: unknown) {
      throw err;
    }
  });

  it('exits with code 1 on non-transient startup errors such as invalid DB credentials (P1000)', async (): Promise<void> => {
    try {
      const connectStub = sinon.stub().rejects(
        createCodedError(
          'Authentication failed against database server',
          'P1000',
          'PrismaClientInitializationError'
        )
      );
      const disconnectStub = sinon.stub().resolves();
      const listenStub = sinon.stub();
      const exitStub = sinon.stub();

      const started = await startServer({
        prismaClient: {
          $connect: connectStub,
          $disconnect: disconnectStub,
        },
        expressApp: { listen: listenStub as unknown as ListenableApp['listen'] },
        exitFn: exitStub,
        retryDelayMs: 0,
      });

      expect(started).to.equal(null);
      expect(connectStub.callCount).to.equal(1);
      expect(disconnectStub.calledOnce).to.equal(true);
      expect(listenStub.called).to.equal(false);
      expect(exitStub.calledOnceWithExactly(1)).to.equal(true);
    } catch (err: unknown) {
      throw err;
    }
  });
});
