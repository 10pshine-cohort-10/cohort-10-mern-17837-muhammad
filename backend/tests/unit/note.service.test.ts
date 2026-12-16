import '../setup';
import { expect } from 'chai';
import sinon, { type SinonStub } from 'sinon';
import { createNoteService, type NoteService } from '../../src/services/note.service';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../src/utils/appError';
import type { PrismaLikeClient } from '../../src/types';

interface NotePrismaStub {
  note: {
    findMany: SinonStub;
    findUnique: SinonStub;
    create: SinonStub;
    update: SinonStub;
    delete: SinonStub;
  };
}

describe('note.service', () => {
  const userId = '11111111-1111-4111-8111-111111111111';
  const otherUserId = '22222222-2222-4222-8222-222222222222';
  const noteId = '33333333-3333-4333-8333-333333333333';

  let prismaStub: NotePrismaStub;
  let noteService: NoteService;

  beforeEach(() => {
    prismaStub = {
      note: {
        findMany: sinon.stub(),
        findUnique: sinon.stub(),
        create: sinon.stub(),
        update: sinon.stub(),
        delete: sinon.stub(),
      },
    };
    noteService = createNoteService({
      prisma: prismaStub as unknown as Pick<PrismaLikeClient, 'note'>,
    });
  });

  afterEach(() => {
    sinon.restore();
  });

  describe('listNotes', () => {
    it('lists user notes ordered by updatedAt desc without search filter', async (): Promise<void> => {
      try {
        const notes = [{ id: noteId, userId, title: 'Note 1', content: '<p>Hi</p>' }];
        prismaStub.note.findMany.resolves(notes);

        const result = await noteService.listNotes(userId);
        expect(result).to.deep.equal(notes);
        expect(
          prismaStub.note.findMany.calledOnceWithExactly({
            where: { userId },
            orderBy: { updatedAt: 'desc' },
          })
        ).to.equal(true);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('applies case-insensitive OR search filter when search is provided', async (): Promise<void> => {
      try {
        prismaStub.note.findMany.resolves([]);
        await noteService.listNotes(userId, '  meeting  ');

        const queryArgs = prismaStub.note.findMany.firstCall.args[0] as {
          where: Record<string, unknown>;
        };
        expect(queryArgs.where).to.deep.equal({
          userId,
          OR: [
            { title: { contains: 'meeting', mode: 'insensitive' } },
            { content: { contains: 'meeting', mode: 'insensitive' } },
          ],
        });
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('getNoteById', () => {
    it('returns note when owned by the requesting user', async (): Promise<void> => {
      try {
        const note = { id: noteId, userId, title: 'My Note', content: '<p>Body</p>' };
        prismaStub.note.findUnique.resolves(note);

        const result = await noteService.getNoteById(userId, noteId);
        expect(result).to.deep.equal(note);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws NotFoundError when note does not exist', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves(null);

        let caught: unknown;
        try {
          await noteService.getNoteById(userId, noteId);
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(NotFoundError);
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws ForbiddenError when note belongs to another user', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves({
          id: noteId,
          userId: otherUserId,
          title: 'Secret',
          content: '<p>Private</p>',
        });

        let caught: unknown;
        try {
          await noteService.getNoteById(userId, noteId);
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(ForbiddenError);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('createNote', () => {
    it('sanitizes HTML content and creates note', async (): Promise<void> => {
      try {
        const created = {
          id: noteId,
          userId,
          title: 'Clean Title',
          content: '<p>Safe content</p>',
        };
        prismaStub.note.create.resolves(created);

        const result = await noteService.createNote(userId, {
          title: ' Clean Title ',
          content: '<p>Safe content</p><script>alert(1)</script>',
        });

        expect(result).to.deep.equal(created);
        const createArgs = prismaStub.note.create.firstCall.args[0] as {
          data: { userId: string; title: string; content: string };
        };
        expect(createArgs.data).to.deep.equal({
          userId,
          title: 'Clean Title',
          content: '<p>Safe content</p>',
        });
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws ValidationError if content has no visible text after sanitization', async (): Promise<void> => {
      try {
        let caught: unknown;
        try {
          await noteService.createNote(userId, {
            title: 'XSS Only',
            content: '<script>alert("xss")</script>',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(ValidationError);
        expect(prismaStub.note.create.called).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('updateNote', () => {
    it('updates title and sanitized content when owned by user', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves({ id: noteId, userId });
        prismaStub.note.update.resolves({
          id: noteId,
          userId,
          title: 'Updated',
          content: '<p>Updated text</p>',
        });

        const result = await noteService.updateNote(userId, noteId, {
          title: ' Updated ',
          content: '<p onclick="evil()">Updated text</p>',
        });

        expect(result.title).to.equal('Updated');
        expect(prismaStub.note.update.firstCall.args[0]).to.deep.equal({
          where: { id: noteId },
          data: { title: 'Updated', content: '<p>Updated text</p>' },
        });
      } catch (err: unknown) {
        throw err;
      }
    });

    it('throws ValidationError if updated content has no visible text', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves({ id: noteId, userId });

        let caught: unknown;
        try {
          await noteService.updateNote(userId, noteId, {
            content: '<p><br></p>',
          });
        } catch (err: unknown) {
          caught = err;
        }

        expect(caught).to.be.instanceOf(ValidationError);
        expect(prismaStub.note.update.called).to.equal(false);
      } catch (err: unknown) {
        throw err;
      }
    });
  });

  describe('deleteNote', () => {
    it('deletes note when owned by user', async (): Promise<void> => {
      try {
        prismaStub.note.findUnique.resolves({ id: noteId, userId });
        prismaStub.note.delete.resolves({ id: noteId });

        await noteService.deleteNote(userId, noteId);
        expect(
          prismaStub.note.delete.calledOnceWithExactly({ where: { id: noteId } })
        ).to.equal(true);
      } catch (err: unknown) {
        throw err;
      }
    });
  });
});
