import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactElement,
  type ReactNode
} from 'react';
import PropTypes from 'prop-types';
import { authApi } from '../api/authApi';
import type {
  ApiSuccessResponse,
  AuthResponseData,
  LoginCredentials,
  RegisterPayload,
  User
} from '../types';

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<ApiSuccessResponse<AuthResponseData>>;
  register: (payload: RegisterPayload) => Promise<ApiSuccessResponse<AuthResponseData>>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

export interface AuthProviderProps {
  children: ReactNode;
}

const TRANSIENT_STATUS_CODES = new Set<number>([502, 503, 504]);
const RETRY_DELAY_MS = 500;

function isTransientAuthError(error: unknown): boolean {
  if (!error || typeof error !== 'object') {
    return false;
  }

  const errObj = error as { response?: { status?: unknown } };
  if (!errObj.response) {
    return true;
  }

  const status = errObj.response.status;
  return typeof status === 'number' && TRANSIENT_STATUS_CODES.has(status);
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: AuthProviderProps): ReactElement {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    setLoading(true);
    try {
      const response = await authApi.getMe();
      const fetchedUser = response?.data?.user ?? null;
      setUser(fetchedUser);
      return fetchedUser;
    } catch (error: unknown) {
      if (isTransientAuthError(error)) {
        try {
          await delay(RETRY_DELAY_MS);
          const retryResponse = await authApi.getMe();
          const retriedUser = retryResponse?.data?.user ?? null;
          setUser(retriedUser);
          return retriedUser;
        } catch (_retryError: unknown) {
          setUser(null);
          return null;
        }
      }

      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initializeSession = async (): Promise<void> => {
      try {
        await refreshUser();
      } catch (_error: unknown) {
        setUser(null);
      }
    };
    void initializeSession();
  }, [refreshUser]);

  const login = useCallback(
    async (credentials: LoginCredentials): Promise<ApiSuccessResponse<AuthResponseData>> => {
      try {
        const response = await authApi.login(credentials);
        const loggedInUser = response?.data?.user ?? null;
        setUser(loggedInUser);
        return response;
      } catch (error: unknown) {
        throw error;
      }
    },
    []
  );

  const register = useCallback(
    async (payload: RegisterPayload): Promise<ApiSuccessResponse<AuthResponseData>> => {
      try {
        const response = await authApi.register(payload);
        const registeredUser = response?.data?.user ?? null;
        setUser(registeredUser);
        return response;
      } catch (error: unknown) {
        throw error;
      }
    },
    []
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
      setUser(null);
    } catch (error: unknown) {
      setUser(null);
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      loading,
      login,
      register,
      logout,
      refreshUser
    }),
    [user, loading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

AuthProvider.propTypes = {
  children: PropTypes.node.isRequired
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

export default AuthContext;
