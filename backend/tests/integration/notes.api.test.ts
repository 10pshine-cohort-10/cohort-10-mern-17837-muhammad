import '../setup';
import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';
import request from 'supertest';
import type { Express } from 'express';
import env from '../../src/config/env';
import { createApp } from '../../src/app';
import { signToken } from '../../src/utils/jwt';
import type { PrismaLikeClient } from '../../src/types';

interface NotesApiPrismaStub {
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

describe('Notes API Integration', () => {
  const userAId = '11111111-1111-4111-8111-111111111111';
  const userBId = '22222222-2222-4222-8222-222222222222';
  const noteId = '33333333-3333-4333-8333-333333333333';
  const now = new Date('2026-12-11T00:00:00.000Z');

  let prismaStub: NotesApiPrismaStub;
  let app: Express;
  let tokenA: string;
  let tokenB: string;

  beforeEach(() => {
    const userA = {
      id: userAId,
      name: 'User A',
      email: 'a@example.com',
      createdAt: now,
      updatedAt: now,
    };
    const userB = {
      id: userBId,
      name: 'User B',
      email: 'b@example.com',
      createdAt: now,
      updatedAt: now,
    };

    prismaStub = {
      user: {
        findUnique: sinon.stub().callsFake(
          async ({ where }: { where: { id?: string } }) => {
            try {
              if (where.id === userAId) return userA;
              if (where.id === userBId) return userB;
              return null;
            } catch (err: unknown) {
              throw err;
            }
          }
        ),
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
    tokenA = signToken({ sub: userAId, email: userA.email });
    tokenB = signToken({ sub: userBId, email: userB.email });
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('Authentication guard', () => {
    it('rejects unauthenticated requests to /api/notes with 401', async (): Promise<void> => {
      try {
        const res = await request(app).get('/api/notes');
        expect(res.status).to.equal(401);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('POST /api/notes', () => {
    it('creates a note and sanitizes dangerous HTML scripts', async (): Promise<void> => {
      try {
        prismaStub.note.create.callsFake(
          async ({
            data,
          }: {
            data: { userId: string; title: string; content: string };
          }) => {
            try {
              return {
                id: noteId,
                userId: data.userId,
                title: data.title,
                content: data.content,
                createdAt: now,
                updatedAt: now,
              };
            } catch (err: unknown) {
              throw err;
            }
          }
        );

        const res = await request(app)
          .post('/api/notes')
          .set('Cookie', [`access_token=${tokenA}`])
          .send({
            title: 'Project Plan',
            content: '<p>Launch steps</p><script>alert("xss")</script>',
          });

        expect(res.status).to.equal(201);
        expect(res.body.success).to.equal(true);
        expect(res.body.message).to.equal('Note created successfully');
        expect(res.body.data.note.content).to.equal('<p>Launch steps</p>');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('rejects note content that becomes empty after XSS sanitization', async (): Promise<void> => {
      try {
        const res = await request(app)
          .post('/api/notes')
          .set('Cookie', [`access_token=${tokenA}`])
          .send({
            title: 'XSS Attempt',
            content: '<script>alert(1)</script>',
          });

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
        expect(res.body.errors[0].field).to.equal('content');
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('GET /api/notes', () => {
    it('lists notes and passes optional search parameter', async (): Promise<void> => {
      try {
        const notes = [
          {
            id: noteId,
            userId: userAId,
            title: 'Meeting Notes',
            content: '<p>Discuss roadmap</p>',
            createdAt: now,
            updatedAt: now,
          },
        ];
        prismaStub.note.findMany.resolves(notes);

        const res = await request(app)
          .get('/api/notes?search=roadmap')
          .set('Cookie', [`access_token=${tokenA}`]);

        expect(res.status).to.equal(200);
        expect(res.body.success).to.equal(true);
        expect(res.body.data.notes).to.have.lengthOf(1);
        const queryArgs = prismaStub.note.findMany.firstCall.args[0] as {
          where: Record<string, unknown>;
        };
        expect(queryArgs.where).to.deep.equal({
          userId: userAId,
          OR: [
            { title: { contains: 'roadmap', mode: 'insensitive' } },
            { content: { contains: 'roadmap', mode: 'insensitive' } },
          ],
        });
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('GET / PUT / DELETE /api/notes/:id & IDOR protection', () => {
    it('returns 400 for invalid UUID parameter', async (): Promise<void> => {
      try {
        const res = await request(app)
          .get('/api/notes/not-a-uuid')
          .set('Cookie', [`access_token=${tokenA}`]);

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 404 when note is not found', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves(null);

        const res = await request(app)
          .get(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenA}`]);

        expect(res.status).to.equal(404);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('blocks User B from GET, PUT, and DELETE on User A note with 403', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves({
          id: noteId,
          userId: userAId,
          title: 'User A Secret',
          content: '<p>Private</p>',
          createdAt: now,
          updatedAt: now,
        });

        const getRes = await request(app)
          .get(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenB}`]);
        expect(getRes.status).to.equal(403);

        const putRes = await request(app)
          .put(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenB}`])
          .send({ title: 'Hijacked' });
        expect(putRes.status).to.equal(403);

        const delRes = await request(app)
          .delete(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenB}`]);
        expect(delRes.status).to.equal(403);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('allows User A to get, update, and delete their own note', async (): Promise<void> => {
      try {
        const note = {
          id: noteId,
          userId: userAId,
          title: 'Original',
          content: '<p>Original body</p>',
          createdAt: now,
          updatedAt: now,
        };
        prismaStub.note.findUnique.resolves(note);
        prismaStub.note.update.resolves({
          ...note,
          title: 'Updated Title',
          content: '<p>Updated body</p>',
        });
        prismaStub.note.delete.resolves(note);

        const getRes = await request(app)
          .get(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenA}`]);
        expect(getRes.status).to.equal(200);
        expect(getRes.body.data.note.id).to.equal(noteId);

        const putRes = await request(app)
          .put(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenA}`])
          .send({
            title: 'Updated Title',
            content: '<p>Updated body</p><script>evil()</script>',
          });
        expect(putRes.status).to.equal(200);
        expect(putRes.body.message).to.equal('Note updated successfully');
        expect(putRes.body.data.note.title).to.equal('Updated Title');

        const delRes = await request(app)
          .delete(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenA}`]);
        expect(delRes.status).to.equal(200);
        expect(delRes.body.message).to.equal('Note deleted successfully');
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 400 if PUT body provides neither title nor content', async (): Promise<void> => {
      try {
        const res = await request(app)
          .put(`/api/notes/${noteId}`)
          .set('Cookie', [`access_token=${tokenA}`])
          .send({});

        expect(res.status).to.equal(400);
        expect(res.body.success).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('Unexpected & database error handling', () => {
    let originalNodeEnv: string;

    beforeEach(() => {
      originalNodeEnv = env.nodeEnv;
    });

    afterEach(() => {
      env.nodeEnv = originalNodeEnv;
    });

    it('returns 500 without leaking database errors or stack trace in production', async (): Promise<void> => {
      try {
        env.nodeEnv = 'production';
        prismaStub.note.findMany.rejects(new Error('DB connection string leaked'));

        const res = await request(app)
          .get('/api/notes')
          .set('Cookie', [`access_token=${tokenA}`]);

        expect(res.status).to.equal(500);
        expect(res.body).to.deep.equal({
          success: false,
          message: 'An unexpected server error occurred. Please try again.',
        });
      } catch (err: unknown) {
        throw err;
      }
    });

    it('returns 503 when database connectivity remains unavailable after retries', async (): Promise<void> => {
      try {
        env.nodeEnv = 'development';
        const initErr = new Error(
          "Can't reach database server at `db.secret.internal:5432`"
        ) as Error & { code?: string };
        initErr.name = 'PrismaClientInitializationError';
        initErr.code = 'P1001';
        prismaStub.note.findMany.rejects(initErr);

        const res = await request(app)
          .get('/api/notes')
          .set('Cookie', [`access_token=${tokenA}`]);

        expect(res.status).to.equal(503);
        expect(res.body).to.deep.equal({
          success: false,
          message:
            'Database service is temporarily unavailable. Please try again in a moment.',
        });
        expect(JSON.stringify(res.body)).to.not.include('db.secret.internal');
      } catch (err: unknown) {
        throw err;
      }
    });
  });
});
