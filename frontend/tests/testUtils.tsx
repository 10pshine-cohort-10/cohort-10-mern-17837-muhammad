import type { ReactElement, ReactNode } from 'react';
import PropTypes from 'prop-types';
import { queries, render, type RenderResult } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthContext, { type AuthContextValue } from '../src/context/AuthContext';
import { ToastProvider } from '../src/context/ToastContext';
import ToastContainer from '../src/components/common/ToastContainer';

export interface RenderWithProvidersOptions {
  initialEntries?: string[];
  authValue?: AuthContextValue;
}

export interface WrapperProps {
  children: ReactNode;
}

export type RenderWithProvidersResult = RenderResult<typeof queries> & {
  authValue: AuthContextValue;
};

export function createMockAuthValue(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    user: {
      id: 'user-1',
      name: 'Alice Johnson',
      email: 'alice@example.com',
      createdAt: '2026-01-15T10:00:00.000Z',
      updatedAt: '2026-01-15T10:00:00.000Z'
    },
    isAuthenticated: true,
    loading: false,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
    refreshUser: jest.fn(),
    ...overrides
  };
}

export function renderWithProviders(
  ui: ReactElement,
  { initialEntries = ['/'], authValue = createMockAuthValue() }: RenderWithProvidersOptions = {}
): RenderWithProvidersResult {
  function Wrapper({ children }: WrapperProps): ReactElement {
    return (
      <MemoryRouter
        initialEntries={initialEntries}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <ToastProvider>
          <AuthContext.Provider value={authValue}>
            {children}
            <ToastContainer />
          </AuthContext.Provider>
        </ToastProvider>
      </MemoryRouter>
    );
  }

  Wrapper.propTypes = {
    children: PropTypes.node.isRequired
  };

  return {
    authValue,
    ...render<typeof queries>(ui, { wrapper: Wrapper })
  };
}
