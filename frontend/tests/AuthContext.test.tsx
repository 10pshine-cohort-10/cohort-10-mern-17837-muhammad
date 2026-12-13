import type { ReactElement } from 'react';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { authApi } from '../src/api/authApi';

jest.mock('../src/api/authApi', () => ({
  authApi: {
    getMe: jest.fn(),
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn()
  }
}));

const mockedAuthApi = authApi as jest.Mocked<typeof authApi>;

function AuthHarness(): ReactElement {
  const { user, isAuthenticated, loading, login, register, logout } = useAuth();

  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="authenticated">{String(isAuthenticated)}</span>
      <span data-testid="user-email">{user?.email || 'none'}</span>
      <button
        type="button"
        onClick={() => void login({ email: 'a@b.com', password: 'Password123' })}
      >
        Trigger Login
      </button>
      <button
        type="button"
        onClick={() =>
          void register({ name: 'Alice', email: 'a@b.com', password: 'Password123' })
        }
      >
        Trigger Register
      </button>
      <button type="button" onClick={() => void logout()}>
        Trigger Logout
      </button>
    </div>
  );
}

describe('AuthContext', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('restores authenticated user from /auth/me on mount', async () => {
    mockedAuthApi.getMe.mockResolvedValueOnce({
      success: true,
      data: { user: { id: 'u1', name: 'Alice', email: 'alice@example.com' } }
    });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('user-email')).toHaveTextContent('alice@example.com');
  });

  it('sets user to null when /auth/me fails with 401 and handles login, register, and logout', async () => {
    const user = userEvent.setup();
    mockedAuthApi.getMe.mockRejectedValueOnce({ response: { status: 401 } });
    mockedAuthApi.login.mockResolvedValueOnce({
      success: true,
      data: { user: { id: 'u1', name: 'Alice', email: 'a@b.com' } }
    });
    mockedAuthApi.register.mockResolvedValueOnce({
      success: true,
      data: { user: { id: 'u2', name: 'Alice', email: 'new@b.com' } }
    });
    mockedAuthApi.logout.mockResolvedValueOnce({ success: true, data: null });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(mockedAuthApi.getMe).toHaveBeenCalledTimes(1);

    await user.click(screen.getByText('Trigger Login'));
    await waitFor(() => expect(screen.getByTestId('user-email')).toHaveTextContent('a@b.com'));

    await user.click(screen.getByText('Trigger Register'));
    await waitFor(() => expect(screen.getByTestId('user-email')).toHaveTextContent('new@b.com'));

    await user.click(screen.getByText('Trigger Logout'));
    await waitFor(() => expect(screen.getByTestId('authenticated')).toHaveTextContent('false'));
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
  });

  it('retries /auth/me once after 500ms on transient 503 error and restores user on retry success', async () => {
    jest.useFakeTimers();
    mockedAuthApi.getMe
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockResolvedValueOnce({
        success: true,
        data: { user: { id: 'u1', name: 'Alice', email: 'retry@example.com' } }
      });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    expect(mockedAuthApi.getMe).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('loading')).toHaveTextContent('true');

    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(mockedAuthApi.getMe).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('authenticated')).toHaveTextContent('true');
    expect(screen.getByTestId('user-email')).toHaveTextContent('retry@example.com');
  });

  it('clears user after transient retry exhaustion', async () => {
    jest.useFakeTimers();
    mockedAuthApi.getMe
      .mockRejectedValueOnce({ response: { status: 503 } })
      .mockRejectedValueOnce({ response: { status: 503 } });

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    );

    await act(async () => {
      await jest.advanceTimersByTimeAsync(500);
    });

    await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));
    expect(mockedAuthApi.getMe).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId('authenticated')).toHaveTextContent('false');
    expect(screen.getByTestId('user-email')).toHaveTextContent('none');
  });
});
