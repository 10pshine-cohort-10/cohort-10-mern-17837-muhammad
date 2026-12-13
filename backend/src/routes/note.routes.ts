import express, { type RequestHandler, type Router } from 'express';
import validate from '../middleware/validate.middleware';
import { authenticate as defaultAuthenticate } from '../middleware/auth.middleware';
import defaultNoteController, { type NoteController } from '../controllers/note.controller';
import {
  noteIdParamSchema,
  listNotesQuerySchema,
  createNoteSchema,
  updateNoteSchema,
} from '../validators/note.validator';

export interface NoteRouterDeps {
  noteController?: NoteController;
  authenticate?: RequestHandler;
}

/**
 * Create notes router with optional injected dependencies.
 */
export function createNoteRouter(deps: NoteRouterDeps = {}): Router {
  const router = express.Router();
  const noteController = deps.noteController || defaultNoteController;
  const authenticate = deps.authenticate || defaultAuthenticate;

  router.use(authenticate);

  router.get('/', validate(listNotesQuerySchema), noteController.listNotes);
  router.get('/:id', validate(noteIdParamSchema), noteController.getNoteById);
  router.post('/', validate(createNoteSchema), noteController.createNote);
  router.put('/:id', validate(updateNoteSchema), noteController.updateNote);
  router.delete('/:id', validate(noteIdParamSchema), noteController.deleteNote);

  return router;
}

const defaultNoteRouter: Router = createNoteRouter();

export default defaultNoteRouter;
