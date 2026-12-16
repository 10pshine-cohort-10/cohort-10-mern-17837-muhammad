import { z } from 'zod';

const uuidParamSchema = z.object({
  id: z.string().uuid('Invalid note ID format'),
});

/**
 * Validation schema for note ID route parameter.
 */
export const noteIdParamSchema = z.object({
  params: uuidParamSchema,
});

/**
 * Validation schema for listing notes with optional search query.
 */
export const listNotesQuerySchema = z.object({
  query: z.object({
    search: z
      .string()
      .trim()
      .max(200, 'Search query must be at most 200 characters')
      .optional(),
  }),
});

/**
 * Validation schema for creating a note.
 */
export const createNoteSchema = z.object({
  body: z.object({
    title: z
      .string({ required_error: 'Title is required' })
      .trim()
      .min(1, 'Title is required')
      .max(200, 'Title must be at most 200 characters'),
    content: z
      .string({ required_error: 'Content is required' })
      .min(1, 'Content is required')
      .max(100000, 'Content exceeds maximum length'),
  }),
});

/**
 * Validation schema for updating an existing note.
 */
export const updateNoteSchema = z.object({
  params: uuidParamSchema,
  body: z
    .object({
      title: z
        .string()
        .trim()
        .min(1, 'Title cannot be empty')
        .max(200, 'Title must be at most 200 characters')
        .optional(),
      content: z
        .string()
        .min(1, 'Content cannot be empty')
        .max(100000, 'Content exceeds maximum length')
        .optional(),
    })
    .refine(
      (data) => data.title !== undefined || data.content !== undefined,
      { message: 'At least one of title or content must be provided' }
    ),
});
