import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import LoginPage from '../src/pages/LoginPage';
import { createMockAuthValue, renderWithProviders } from './testUtils';

describe('LoginPage', () => {
  test('renders login form fields and register link', () => {
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false });
    renderWithProviders(<LoginPage />, { authValue });

    expect(screen.getByRole('heading', { name: /sign in to notecraft/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /create one/i })).toHaveAttribute('href', '/register');
  });

  test('displays client-side validation errors for invalid inputs', async () => {
    const user = userEvent.setup();
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false });
    renderWithProviders(<LoginPage />, { authValue });

    await user.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/email is required/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/email address/i), 'invalid-email');
    await user.type(screen.getByLabelText(/password/i), 'short');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    expect(authValue.login).not.toHaveBeenCalled();
  });

  test('submits valid credentials, calls login API, and navigates to dashboard', async () => {
    const user = userEvent.setup();
    const loginMock = jest.fn().mockResolvedValue({
      success: true,
      data: { user: { id: 'user-1', name: 'Alice', email: 'alice@example.com' } }
    });
    const authValue = createMockAuthValue({
      user: null,
      isAuthenticated: false,
      login: loginMock
    });

    renderWithProviders(
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/dashboard" element={<div>Dashboard Destination</div>} />
      </Routes>,
      { initialEntries: ['/login'], authValue }
    );

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'StrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: 'alice@example.com',
        password: 'StrongPass123'
      });
    });

    expect(await screen.findByText('Dashboard Destination')).toBeInTheDocument();
  });

  test('displays server error message and field errors on failed login', async () => {
    const user = userEvent.setup();
    const loginMock = jest.fn().mockRejectedValue({
      response: {
        status: 401,
        data: {
          success: false,
          message: 'Invalid email or password.',
          errors: [{ field: 'email', message: 'No account found for this email.' }]
        }
      }
    });
    const authValue = createMockAuthValue({
      user: null,
      isAuthenticated: false,
      login: loginMock
    });

    renderWithProviders(<LoginPage />, { authValue });

    await user.type(screen.getByLabelText(/email address/i), 'alice@example.com');
    await user.type(screen.getByLabelText(/password/i), 'WrongPass123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText('Invalid email or password.')).toBeInTheDocument();
    expect(screen.getByText('No account found for this email.')).toBeInTheDocument();
  });
});
