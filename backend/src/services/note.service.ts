import defaultPrisma from '../config/prisma';
import { sanitizeNoteHtml, hasVisibleText } from '../utils/sanitize';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/appError';
import { createPrismaReconnect, withDbRetry } from '../utils/dbRetry';
import type {
  CreateNoteInput,
  NoteRecord,
  NoteWhereFilter,
  PrismaLikeClient,
  UpdateNoteInput,
} from '../types';

type NotePrismaClient = Pick<PrismaLikeClient, 'note'> &
  Partial<Pick<PrismaLikeClient, '$connect' | '$disconnect'>>;

export interface NoteServiceDeps {
  prisma?: NotePrismaClient;
}

export interface NoteService {
  listNotes(userId: string, search?: string): Promise<NoteRecord[]>;
  getNoteById(userId: string, noteId: string): Promise<NoteRecord>;
  createNote(userId: string, input: CreateNoteInput): Promise<NoteRecord>;
  updateNote(userId: string, noteId: string, input: UpdateNoteInput): Promise<NoteRecord>;
  deleteNote(userId: string, noteId: string): Promise<void>;
}

/**
 * Retrieve a note by ID and verify ownership.
 */
async function findOwnedNote(
  prisma: NotePrismaClient,
  noteId: string,
  userId: string
): Promise<NoteRecord> {
  try {
    const onReconnect = createPrismaReconnect(prisma);
    const note = await withDbRetry(
      () =>
        prisma.note.findUnique({
          where: { id: noteId },
        }),
      { label: 'note.findOwnedNote', onReconnect }
    );

    if (!note) {
      throw new NotFoundError('Note not found');
    }

    if (note.userId !== userId) {
      throw new ForbiddenError('You do not have permission to access this note');
    }

    return note;
  } catch (err: unknown) {
    throw err;
  }
}

/**
 * Create a note service with injectable dependencies.
 */
export function createNoteService(deps: NoteServiceDeps = {}): NoteService {
  const prisma: NotePrismaClient = deps.prisma || defaultPrisma;
  const onReconnect = createPrismaReconnect(prisma);

  async function listNotes(userId: string, search: string = ''): Promise<NoteRecord[]> {
    try {
      const where: NoteWhereFilter = { userId };
      const trimmedSearch = typeof search === 'string' ? search.trim() : '';

      if (trimmedSearch) {
        where.OR = [
          { title: { contains: trimmedSearch, mode: 'insensitive' } },
          { content: { contains: trimmedSearch, mode: 'insensitive' } },
        ];
      }

      return await withDbRetry(
        () =>
          prisma.note.findMany({
            where,
            orderBy: { updatedAt: 'desc' },
          }),
        { label: 'note.listNotes', onReconnect }
      );
    } catch (err: unknown) {
      throw err;
    }
  }

  async function getNoteById(userId: string, noteId: string): Promise<NoteRecord> {
    try {
      return await findOwnedNote(prisma, noteId, userId);
    } catch (err: unknown) {
      throw err;
    }
  }

  async function createNote(
    userId: string,
    { title, content }: CreateNoteInput
  ): Promise<NoteRecord> {
    try {
      const sanitizedContent = sanitizeNoteHtml(content);
      if (!hasVisibleText(sanitizedContent)) {
        throw new ValidationError('Validation failed', [
          { field: 'content', message: 'Content must contain visible text' },
        ]);
      }

      return await withDbRetry(
        () =>
          prisma.note.create({
            data: {
              userId,
              title: title.trim(),
              content: sanitizedContent,
            },
          }),
        { label: 'note.createNote', onReconnect }
      );
    } catch (err: unknown) {
      throw err;
    }
  }

  async function updateNote(
    userId: string,
    noteId: string,
    { title, content }: UpdateNoteInput
  ): Promise<NoteRecord> {
    try {
      await findOwnedNote(prisma, noteId, userId);

      const data: { title?: string; content?: string } = {};
      if (title !== undefined) {
        data.title = title.trim();
      }

      if (content !== undefined) {
        const sanitizedContent = sanitizeNoteHtml(content);
        if (!hasVisibleText(sanitizedContent)) {
          throw new ValidationError('Validation failed', [
            { field: 'content', message: 'Content must contain visible text' },
          ]);
        }
        data.content = sanitizedContent;
      }

      return await withDbRetry(
        () =>
          prisma.note.update({
            where: { id: noteId },
            data,
          }),
        { label: 'note.updateNote', onReconnect }
      );
    } catch (err: unknown) {
      throw err;
    }
  }

  async function deleteNote(userId: string, noteId: string): Promise<void> {
    try {
      await findOwnedNote(prisma, noteId, userId);
      await withDbRetry(
        () =>
          prisma.note.delete({
            where: { id: noteId },
          }),
        { label: 'note.deleteNote', onReconnect }
      );
    } catch (err: unknown) {
      throw err;
    }
  }

  return {
    listNotes,
    getNoteById,
    createNote,
    updateNote,
    deleteNote,
  };
}

const defaultNoteService: NoteService = createNoteService();

export const listNotes = defaultNoteService.listNotes;
export const getNoteById = defaultNoteService.getNoteById;
export const createNote = defaultNoteService.createNote;
export const updateNote = defaultNoteService.updateNote;
export const deleteNote = defaultNoteService.deleteNote;
export default defaultNoteService;
