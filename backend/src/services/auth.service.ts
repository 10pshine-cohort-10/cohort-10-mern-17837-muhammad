import bcrypt from 'bcrypt';
import defaultPrisma from '../config/prisma';
import { signToken as defaultSignToken } from '../utils/jwt';
import {
  ConflictError,
  UnauthorizedError,
  NotFoundError,
} from '../utils/appError';
import { createPrismaReconnect, withDbRetry } from '../utils/dbRetry';
import type {
  AuthResult,
  JwtPayloadData,
  LoginInput,
  PrismaLikeClient,
  PublicUser,
  RegisterInput,
  UserRecord,
  UserSelectFields,
} from '../types';

const SALT_ROUNDS = 12;

const USER_PUBLIC_SELECT: UserSelectFields = {
  id: true,
  name: true,
  email: true,
  createdAt: true,
  updatedAt: true,
};

export interface BcryptLike {
  hash(data: string | Buffer, saltOrRounds: string | number): Promise<string>;
  compare(data: string | Buffer, encrypted: string): Promise<boolean>;
}

export interface AuthServiceDeps {
  prisma?: Pick<PrismaLikeClient, 'user'> &
    Partial<Pick<PrismaLikeClient, '$connect' | '$disconnect'>>;
  bcrypt?: BcryptLike;
  signToken?: (payload: JwtPayloadData) => string;
}

export interface AuthService {
  register(input: RegisterInput): Promise<AuthResult>;
  login(input: LoginInput): Promise<AuthResult>;
  getCurrentUser(userId: string): Promise<PublicUser>;
}

/**
 * Strip sensitive fields from a user record.
 */
function toPublicUser(user: UserRecord | PublicUser): PublicUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Create an auth service with injectable dependencies.
 */
export function createAuthService(deps: AuthServiceDeps = {}): AuthService {
  const prisma = deps.prisma || defaultPrisma;
  const bcryptLib: BcryptLike = deps.bcrypt || bcrypt;
  const signToken = deps.signToken || defaultSignToken;
  const onReconnect = createPrismaReconnect(prisma);

  async function register({ name, email, password }: RegisterInput): Promise<AuthResult> {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const existing = await withDbRetry(
        () =>
          prisma.user.findUnique({
            where: { email: normalizedEmail },
            select: { id: true },
          }),
        { label: 'auth.register.findExisting', onReconnect }
      );

      if (existing) {
        throw new ConflictError('An account with this email already exists');
      }

      const hashedPassword = await bcryptLib.hash(password, SALT_ROUNDS);
      const user = (await withDbRetry(
        () =>
          prisma.user.create({
            data: {
              name: name.trim(),
              email: normalizedEmail,
              password: hashedPassword,
            },
            select: USER_PUBLIC_SELECT,
          }),
        { label: 'auth.register.createUser', onReconnect }
      )) as PublicUser;

      const token = signToken({ sub: user.id, email: user.email });
      return { user, token };
    } catch (err: unknown) {
      const errCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? (err as { code?: unknown }).code
          : undefined;
      if (errCode === 'P2002') {
        throw new ConflictError('An account with this email already exists');
      }
      throw err;
    }
  }

  async function login({ email, password }: LoginInput): Promise<AuthResult> {
    try {
      const normalizedEmail = email.trim().toLowerCase();
      const user = (await withDbRetry(
        () =>
          prisma.user.findUnique({
            where: { email: normalizedEmail },
          }),
        { label: 'auth.login.findUser', onReconnect }
      )) as UserRecord | null;

      if (!user) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const isPasswordValid = await bcryptLib.compare(password, user.password);
      if (!isPasswordValid) {
        throw new UnauthorizedError('Invalid email or password');
      }

      const publicUser = toPublicUser(user);
      const token = signToken({ sub: publicUser.id, email: publicUser.email });
      return { user: publicUser, token };
    } catch (err: unknown) {
      throw err;
    }
  }

  async function getCurrentUser(userId: string): Promise<PublicUser> {
    try {
      const user = (await withDbRetry(
        () =>
          prisma.user.findUnique({
            where: { id: userId },
            select: USER_PUBLIC_SELECT,
          }),
        { label: 'auth.getCurrentUser', onReconnect }
      )) as PublicUser | null;

      if (!user) {
        throw new NotFoundError('User not found');
      }

      return user;
    } catch (err: unknown) {
      throw err;
    }
  }

  return {
    register,
    login,
    getCurrentUser,
  };
}

const defaultAuthService: AuthService = createAuthService();

export const register = defaultAuthService.register;
export const login = defaultAuthService.login;
export const getCurrentUser = defaultAuthService.getCurrentUser;
export default defaultAuthService;
