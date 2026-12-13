import '../setup';
import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';
import {
  createAuthService,
  type AuthService,
  type BcryptLike,
} from '../../src/services/auth.service';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '../../src/utils/appError';
import type { JwtPayloadData, PrismaLikeClient } from '../../src/types';

interface AuthPrismaStub {
  user: {
    findUnique: SinonStub;
    create: SinonStub;
  };
  $connect: SinonStub;
}

interface BcryptStub extends BcryptLike {
  hash: SinonStub;
  compare: SinonStub;
}

interface ErrorWithCode extends Error {
  code?: string;
}

describe('auth.service', () => {
  let prismaStub: AuthPrismaStub;
  let bcryptStub: BcryptStub;
  let signTokenStub: SinonStub<[JwtPayloadData], string>;
  let authService: AuthService;

  beforeEach(() => {
    prismaStub = {
      user: {
        findUnique: sinon.stub(),
        create: sinon.stub(),
      },
      $connect: sinon.stub().resolves(),
    };
    bcryptStub = {
      hash: sinon.stub().resolves('hashed_pw'),
      compare: sinon.stub(),
    };
    signTokenStub = sinon.stub<[JwtPayloadData], string>().returns('signed.jwt.token');
    authService = createAuthService({
      prisma: prismaStub as unknown as Pick<PrismaLikeClient, 'user'> &
        Partial<Pick<PrismaLikeClient, '$connect'>>,
      bcrypt: bcryptStub,
      signToken: signTokenStub,
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('register', () => {
    it('creates a user with hashed password and returns public user and token', async (): Promise<void> => {
      try {
        const createdUser = {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Alice',
          email: 'alice@example.com',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        prismaStub.user.findUnique.resolves(null);
        prismaStub.user.create.resolves(createdUser);

        const result = await authService.register({
          name: ' Alice ',
          email: 'ALICE@Example.com ',
          password: 'Password123!',
        });

        expect(bcryptStub.hash.calledOnceWithExactly('Password123!', 12)).to.equal(true);
        expect(prismaStub.user.create.calledOnce).to.equal(true);
        const createArgs = prismaStub.user.create.firstCall.args[0] as {
          data: { email: string; name: string; password: string };
        };
        expect(createArgs.data.email).to.equal('alice@example.com');
        expect(createArgs.data.name).to.equal('Alice');
        expect(createArgs.data.password).to.equal('hashed_pw');
        expect(result.user).to.deep.equal(createdUser);
        expect(result.user).to.not.have.property('password');
        expect(result.token).to.equal('signed.jwt.token');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws ConflictError if email already exists', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves({ id: 'existing-id' });

        let caught: unknown;
        try {
          await authService.register({
            name: 'Alice',
            email: 'alice@example.com',
            password: 'Password123!',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(ConflictError);
        expect((caught as ConflictError).statusCode).to.equal(409);
        expect(prismaStub.user.create.called).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('maps Prisma P2002 race condition to ConflictError', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves(null);
        const prismaError: ErrorWithCode = new Error('Unique constraint failed');
        prismaError.code = 'P2002';
        prismaStub.user.create.rejects(prismaError);

        let caught: unknown;
        try {
          await authService.register({
            name: 'Alice',
            email: 'alice@example.com',
            password: 'Password123!',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(ConflictError);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('login', () => {
    it('authenticates valid credentials and strips password from returned user', async (): Promise<void> => {
      try {
        const dbUser = {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Alice',
          email: 'alice@example.com',
          password: 'hashed_password',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        prismaStub.user.findUnique.resolves(dbUser);
        bcryptStub.compare.resolves(true);

        const result = await authService.login({
          email: 'ALICE@example.com',
          password: 'Password123!',
        });

        expect(result.user).to.not.have.property('password');
        expect(result.user.email).to.equal('alice@example.com');
        expect(result.token).to.equal('signed.jwt.token');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws UnauthorizedError when user is not found', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves(null);

        let caught: unknown;
        try {
          await authService.login({
            email: 'missing@example.com',
            password: 'Password123!',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(UnauthorizedError);
        expect((caught as UnauthorizedError).statusCode).to.equal(401);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws UnauthorizedError when password does not match', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves({
          id: '11111111-1111-4111-8111-111111111111',
          email: 'alice@example.com',
          password: 'hashed_password',
        });
        bcryptStub.compare.resolves(false);

        let caught: unknown;
        try {
          await authService.login({
            email: 'alice@example.com',
            password: 'WrongPassword',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(UnauthorizedError);
        expect((caught as UnauthorizedError).statusCode).to.equal(401);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('retries transient DB failures during login and succeeds', async (): Promise<void> => {
      try {
        const transientErr: ErrorWithCode = new Error("Can't reach database server");
        transientErr.code = 'P1001';
        const dbUser = {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Alice',
          email: 'alice@example.com',
          password: 'hashed_password',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        prismaStub.user.findUnique.onFirstCall().rejects(transientErr);
        prismaStub.user.findUnique.onSecondCall().resolves(dbUser);
        bcryptStub.compare.resolves(true);

        const result = await authService.login({
          email: 'alice@example.com',
          password: 'Password123!',
        });

        expect(result.user.email).to.equal('alice@example.com');
        expect(prismaStub.user.findUnique.callCount).to.equal(2);
        expect(prismaStub.$connect.calledOnce).to.equal(true);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('getCurrentUser', () => {
    it('returns the user profile when found', async (): Promise<void> => {
      try {
        const user = { id: 'user-1', name: 'Alice', email: 'alice@example.com' };
        prismaStub.user.findUnique.resolves(user);

        const result = await authService.getCurrentUser('user-1');
        expect(result).to.deep.equal(user);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws NotFoundError when user does not exist', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves(null);

        let caught: unknown;
        try {
          await authService.getCurrentUser('missing-id');
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(NotFoundError);
        expect((caught as NotFoundError).statusCode).to.equal(404);
      } catch (err: unknown) {
        throw err;
      }
    });
  });
});
