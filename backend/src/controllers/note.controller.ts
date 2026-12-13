import type { NextFunction, RequestHandler, Response } from 'express';
import logger from '../config/logger';
import defaultNoteService, { type NoteService } from '../services/note.service';
import { UnauthorizedError } from '../utils/appError';
import type {
  ApiSuccessResponse,
  AuthenticatedRequest,
  CreateNoteInput,
  NoteRecord,
  UpdateNoteInput,
} from '../types';

export interface NoteController {
  listNotes: RequestHandler;
  getNoteById: RequestHandler;
  createNote: RequestHandler;
  updateNote: RequestHandler;
  deleteNote: RequestHandler;
}

function getNoteIdParam(idParam: string | string[] | undefined): string {
  if (Array.isArray(idParam)) {
    return idParam[0] ?? '';
  }
  return idParam ?? '';
}

/**
 * Create note controller handlers with an injectable note service.
 */
export function createNoteController(
  noteService: NoteService = defaultNoteService
): NoteController {
  async function listNotes(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const notes = await noteService.listNotes(req.user.id, search);

      const responseBody: ApiSuccessResponse<{ notes: NoteRecord[] }> = {
        success: true,
        data: { notes },
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function getNoteById(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const noteId = getNoteIdParam(req.params.id);
      const note = await noteService.getNoteById(req.user.id, noteId);

      const responseBody: ApiSuccessResponse<{ note: NoteRecord }> = {
        success: true,
        data: { note },
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function createNote(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const { title, content } = req.body as CreateNoteInput;
      const note = await noteService.createNote(req.user.id, { title, content });
      logger.info({ userId: req.user.id, noteId: note.id }, 'Note created');

      const responseBody: ApiSuccessResponse<{ note: NoteRecord }> = {
        success: true,
        message: 'Note created successfully',
        data: { note },
      };
      return res.status(201).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function updateNote(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const noteId = getNoteIdParam(req.params.id);
      const { title, content } = req.body as UpdateNoteInput;
      const note = await noteService.updateNote(req.user.id, noteId, {
        title,
        content,
      });
      logger.info({ userId: req.user.id, noteId: note.id }, 'Note updated');

      const responseBody: ApiSuccessResponse<{ note: NoteRecord }> = {
        success: true,
        message: 'Note updated successfully',
        data: { note },
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
    }
  }

  async function deleteNote(
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<Response | void> {
    try {
      if (!req.user) {
        throw new UnauthorizedError('Authentication required');
      }

      const noteId = getNoteIdParam(req.params.id);
      await noteService.deleteNote(req.user.id, noteId);
      logger.info({ userId: req.user.id, noteId }, 'Note deleted');

      const responseBody: ApiSuccessResponse<never> = {
        success: true,
        message: 'Note deleted successfully',
      };
      return res.status(200).json(responseBody);
    } catch (err: unknown) {
      return next(err);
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

const defaultController: NoteController = createNoteController();

export const listNotes = defaultController.listNotes;
export const getNoteById = defaultController.getNoteById;
export const createNote = defaultController.createNote;
export const updateNote = defaultController.updateNote;
export const deleteNote = defaultController.deleteNote;
export default defaultController;
