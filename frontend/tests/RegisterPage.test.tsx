import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import RegisterPage from '../src/pages/RegisterPage';
import { createMockAuthValue, renderWithProviders } from './testUtils';

describe('RegisterPage', () => {
  test('renders registration form and login link', () => {
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false });
    renderWithProviders(<RegisterPage />, { authValue });

    expect(screen.getByRole('heading', { name: /create your account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /sign in/i })).toHaveAttribute('href', '/login');
  });

  test('validates name, email, and password before submitting', async () => {
    const user = userEvent.setup();
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false });
    renderWithProviders(<RegisterPage />, { authValue });

    await user.type(screen.getByLabelText(/full name/i), 'A');
    await user.type(screen.getByLabelText(/email address/i), 'bad-email');
    await user.type(screen.getByLabelText(/password/i), '12345');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(screen.getByText(/name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/please enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password must be at least 8 characters/i)).toBeInTheDocument();
    expect(authValue.register).not.toHaveBeenCalled();
  });

  test('calls register API and redirects to dashboard on success', async () => {
    const user = userEvent.setup();
    const registerMock = jest.fn().mockResolvedValue({
      success: true,
      data: { user: { id: 'user-2', name: 'Bob Smith', email: 'bob@example.com' } }
    });
    const authValue = createMockAuthValue({
      user: null,
      isAuthenticated: false,
      register: registerMock
    });

    renderWithProviders(
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/dashboard" element={<div>Dashboard View</div>} />
      </Routes>,
      { initialEntries: ['/register'], authValue }
    );

    await user.type(screen.getByLabelText(/full name/i), 'Bob Smith');
    await user.type(screen.getByLabelText(/email address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(registerMock).toHaveBeenCalledWith({
        name: 'Bob Smith',
        email: 'bob@example.com',
        password: 'Password123'
      });
    });

    expect(await screen.findByText('Dashboard View')).toBeInTheDocument();
  });

  test('displays server error when registration fails', async () => {
    const user = userEvent.setup();
    const registerMock = jest.fn().mockRejectedValue({
      response: {
        status: 409,
        data: {
          success: false,
          message: 'Email is already registered.',
          errors: [{ field: 'email', message: 'Email already in use.' }]
        }
      }
    });
    const authValue = createMockAuthValue({
      user: null,
      isAuthenticated: false,
      register: registerMock
    });

    renderWithProviders(<RegisterPage />, { authValue });

    await user.type(screen.getByLabelText(/full name/i), 'Bob Smith');
    await user.type(screen.getByLabelText(/email address/i), 'bob@example.com');
    await user.type(screen.getByLabelText(/password/i), 'Password123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByText('Email is already registered.')).toBeInTheDocument();
    expect(screen.getByText('Email already in use.')).toBeInTheDocument();
  });
});
