export interface User {
  id: string;
  name: string;
  email: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Note {
  id: string;
  userId?: string;
  title: string;
  content: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ApiErrorItem {
  field?: string;
  message: string;
}

export interface NormalizedApiError {
  status: number | null;
  message: string;
  fieldErrors: Record<string, string>;
}

export interface ApiSuccessResponse<T = unknown> {
  success: boolean;
  message?: string;
  data: T;
}

export interface AuthResponseData {
  user: User;
}

export interface NotesListResponseData {
  notes: Note[];
}

export interface NoteResponseData {
  note: Note;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface NotePayload {
  title: string;
  content: string;
}

export type ToastType = 'success' | 'error' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}
