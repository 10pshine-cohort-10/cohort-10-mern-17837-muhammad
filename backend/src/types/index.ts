import type { Request } from 'express';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRecord extends PublicUser {
  password: string;
}

export interface NoteRecord {
  id: string;
  userId: string;
  title: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface CreateNoteInput {
  title: string;
  content: string;
}

export interface UpdateNoteInput {
  title?: string;
  content?: string;
}

export interface FieldError {
  field: string;
  message: string;
}

export interface ApiSuccessResponse<T = unknown> {
  success: true;
  message?: string;
  data?: T;
  status?: string;
  timestamp?: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  errors?: FieldError[];
}

export interface JwtPayloadData {
  sub: string;
  email: string;
  iat?: number;
  exp?: number;
}

export interface UserSelectFields {
  id?: boolean;
  name?: boolean;
  email?: boolean;
  password?: boolean;
  createdAt?: boolean;
  updatedAt?: boolean;
}

export type UserWhereUnique = { id: string } | { email: string };

export interface NoteWhereFilter {
  userId: string;
  OR?: Array<{
    title?: { contains: string; mode: 'insensitive' };
    content?: { contains: string; mode: 'insensitive' };
  }>;
}

export interface PrismaUserDelegate {
  findUnique(args: {
    where: { id: string; email?: string } | { email: string; id?: string };
    select?: UserSelectFields;
  }): Promise<Partial<UserRecord> | null>;
  create(args: {
    data: { name: string; email: string; password: string };
    select?: UserSelectFields;
  }): Promise<Partial<UserRecord>>;
}

export interface PrismaNoteDelegate {
  findMany(args: {
    where: NoteWhereFilter;
    orderBy: { updatedAt: 'desc' | 'asc' };
  }): Promise<NoteRecord[]>;
  findUnique(args: { where: { id: string } }): Promise<NoteRecord | null>;
  create(args: {
    data: { userId: string; title: string; content: string };
  }): Promise<NoteRecord>;
  update(args: {
    where: { id: string };
    data: { title?: string; content?: string };
  }): Promise<NoteRecord>;
  delete(args: { where: { id: string } }): Promise<NoteRecord>;
}

export interface PrismaLikeClient {
  user: PrismaUserDelegate;
  note: PrismaNoteDelegate;
  $connect?: () => Promise<void>;
  $disconnect?: () => Promise<void>;
}

export interface AuthenticatedRequest extends Request {
  user?: PublicUser;
}
