import { isRichTextEmpty } from './sanitize';
import type { LoginCredentials, NotePayload, RegisterPayload } from '../types';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ValidationErrors<T extends string = string> = Partial<Record<T, string>>;

export function validateEmail(email: string): string {
  if (typeof email !== 'string' || !email.trim()) {
    return 'Email is required.';
  }
  if (!EMAIL_REGEX.test(email.trim())) {
    return 'Please enter a valid email address.';
  }
  return '';
}

export function validateLoginForm({
  email,
  password
}: LoginCredentials): ValidationErrors<'email' | 'password'> {
  const errors: ValidationErrors<'email' | 'password'> = {};
  const emailError = validateEmail(email);
  if (emailError) {
    errors.email = emailError;
  }

  if (typeof password !== 'string' || !password) {
    errors.password = 'Password is required.';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  return errors;
}

export function validateRegisterForm({
  name,
  email,
  password
}: RegisterPayload): ValidationErrors<'name' | 'email' | 'password'> {
  const errors: ValidationErrors<'name' | 'email' | 'password'> = {};

  if (typeof name !== 'string' || !name.trim()) {
    errors.name = 'Name is required.';
  } else if (name.trim().length < 2) {
    errors.name = 'Name must be at least 2 characters.';
  }

  const emailError = validateEmail(email);
  if (emailError) {
    errors.email = emailError;
  }

  if (typeof password !== 'string' || !password) {
    errors.password = 'Password is required.';
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters.';
  }

  return errors;
}

export function validateNoteForm({
  title,
  content
}: NotePayload): ValidationErrors<'title' | 'content'> {
  const errors: ValidationErrors<'title' | 'content'> = {};

  if (typeof title !== 'string' || !title.trim()) {
    errors.title = 'Title is required.';
  } else if (title.trim().length > 200) {
    errors.title = 'Title must be 200 characters or fewer.';
  }

  if (isRichTextEmpty(content)) {
    errors.content = 'Note content cannot be empty.';
  }

  return errors;
}
