import '../setup';
import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';
import bcrypt from 'bcrypt';
import request from 'supertest';
import type { Express } from 'express';
import { createApp } from '../../src/app';
import { signToken } from '../../src/utils/jwt';
import type { PrismaLikeClient } from '../../src/types';

interface ApiPrismaStub {
  user: {
    findUnique: SinonStub;
    create: SinonStub;
  };
  note: {
    findMany: SinonStub;
    findUnique: SinonStub;
    create: SinonStub;
    update: SinonStub;
    delete: SinonStub;
  };
}

describe('Auth API Integration', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const now = new Date('2026-12-11T00:00:00.000Z');

  let prismaStub: ApiPrismaStub;
  let app: Express;

  beforeEach(() => {
    prismaStub = {
      user: {
        findUnique: sinon.stub(),
        create: sinon.stub(),
      },
      note: {
        findMany: sinon.stub(),
        findUnique: sinon.stub(),
        create: sinon.stub(),
        update: sinon.stub(),
        delete: sinon.stub(),
      },
    };
    app = createApp({ prisma: prismaStub as unknown as PrismaLikeClient });
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('POST /api/auth/register', () => {
    it('registers a user, sets HttpOnly cookie, and omits password from response', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves(null);
        prismaStub.user.create.callsFake(
          async ({ data }: { data: { name: string; email: string } }) => {
            try {
              return {
                id: userId,
                name: data.name,
                email: data.email,
                createdAt: now,
                updatedAt: now,
              };
            } catch (err: unknown) {
              throw err;
            }
          }
        );

        const res = await request(app).post('/api/auth/register').send({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'StrongPassword123',
        });

        expect(res.status).to.equal(201);
        expect(res.body.success).to.equal(true);
        expect(res.body.message).to.equal('Account created successfully');
        expect(res.body.data.user).to.deep.equal({
          id: userId,
          name: 'Alice',
          email: 'alice@example.com',
          createdAt: now.toISOString(),
          updatedAt: now.toISOString(),
        });
        expect(res.body.data.user).to.not.have.property('password');

        const cookies = res.headers['set-cookie'] as unknown as string[];
        expect(cookies).to.be.an('array');
        expect(cookies[0]).to.include('access_token=');
        expect(cookies[0]).to.include('HttpOnly');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 409 when email already exists', async (): Promise<void> => {
      try {
        prismaStub.user.findUnique.resolves({ id: userId });

        const res = await request(app).post('/api/auth/register').send({
          name: 'Alice',
          email: 'alice@example.com',
          password: 'StrongPassword123',
        });

        expect(res.status).to.equal(409);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 400 with field errors on invalid input', async (): Promise<void> => {
      try {
        const res = await request(app).post('/api/auth/register').send({
          name: '',
          email: 'not-an-email',
          password: 'short',
        });

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
        expect(res.body.errors).to.be.an('array').with.lengthOf(3);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('POST /api/auth/login', () => {
    it('logs in with valid credentials and sets HttpOnly cookie', async (): Promise<void> => {
      try {
        const hashedPassword = await bcrypt.hash('StrongPassword123', 4);
        prismaStub.user.findUnique.resolves({
          id: userId,
          name: 'Alice',
          email: 'alice@example.com',
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        });

        const res = await request(app).post('/api/auth/login').send({
          email: 'alice@example.com',
          password: 'StrongPassword123',
        });

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.message).to.equal('Logged in successfully');
        expect(res.body.data.user).to.not.have.property('password');
        const cookies = res.headers['set-cookie'] as unknown as string[];
        expect(cookies[0]).to.include('access_token=');
        expect(cookies[0]).to.include('HttpOnly');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 401 for wrong password', async (): Promise<void> => {
      try {
        const hashedPassword = await bcrypt.hash('StrongPassword123', 4);
        prismaStub.user.findUnique.resolves({
          id: userId,
          name: 'Alice',
          email: 'alice@example.com',
          password: hashedPassword,
          createdAt: now,
          updatedAt: now,
        });

        const res = await request(app).post('/api/auth/login').send({
          email: 'alice@example.com',
          password: 'WrongPassword',
        });

        expect(res.status).to.equal(401);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 400 for malformed validation payload', async (): Promise<void> => {
      try {
        const res = await request(app).post('/api/auth/login').send({
          email: 'bad-email',
          password: '',
        });

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
        expect(res.body.errors).to.be.an('array');
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears the auth cookie and returns 200', async (): Promise<void> => {
      try {
        const res = await request(app).post('/api/auth/logout');

        expect(res.status).to.equal(200);
        expect(res.body).to.deep.equal({
          success: true,
          message: 'Logged out successfully',
        });
        const cookies = res.headers['set-cookie'] as unknown as string[];
        expect(cookies[0]).to.include('access_token=;');
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('GET /api/auth/me', () => {
    it('returns 200 with authenticated user when valid cookie is provided', async (): Promise<void> => {
      try {
        const publicUser = {
          id: userId,
          name: 'Alice',
          email: 'alice@example.com',
          createdAt: now,
          updatedAt: now,
        };
        prismaStub.user.findUnique.resolves(publicUser);
        const token = signToken({ sub: userId, email: 'alice@example.com' });

        const res = await request(app)
          .get('/api/auth/me')
          .set('Cookie', [`access_token=${token}`]);

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data.user.email).to.equal('alice@example.com');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 401 when unauthenticated', async (): Promise<void> => {
      try {
        const res = await request(app).get('/api/auth/me');

        expect(res.status).to.equal(401);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });
  });
});
