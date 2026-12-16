import { screen } from '@testing-library/react';
import { AppRoutes } from '../src/App';
import { notesApi } from '../src/api/notesApi';
import { createMockAuthValue, renderWithProviders } from './testUtils';

jest.mock('../src/api/notesApi', () => ({
  notesApi: {
    getNotes: jest.fn().mockResolvedValue({ success: true, data: { notes: [] } })
  }
}));

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;

describe('AppRoutes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockedNotesApi.getNotes.mockResolvedValue({ success: true, data: { notes: [] } });
  });

  test('redirects unauthenticated users from /dashboard to /login', () => {
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false });
    renderWithProviders(<AppRoutes />, { initialEntries: ['/dashboard'], authValue });

    expect(screen.getByRole('heading', { name: /sign in to notecraft/i })).toBeInTheDocument();
  });

  test('redirects authenticated users from /login to /dashboard', async () => {
    const authValue = createMockAuthValue({ isAuthenticated: true });
    renderWithProviders(<AppRoutes />, { initialEntries: ['/login'], authValue });

    expect(await screen.findByRole('heading', { name: /your notes/i })).toBeInTheDocument();
  });

  test('shows loading spinner while auth state is loading', () => {
    const authValue = createMockAuthValue({ user: null, isAuthenticated: false, loading: true });
    renderWithProviders(<AppRoutes />, { initialEntries: ['/dashboard'], authValue });

    expect(screen.getByText(/checking your session/i)).toBeInTheDocument();
  });

  test('renders 404 page for unknown routes', () => {
    const authValue = createMockAuthValue();
    renderWithProviders(<AppRoutes />, { initialEntries: ['/does-not-exist'], authValue });

    expect(screen.getByRole('heading', { name: /page not found/i })).toBeInTheDocument();
  });
});
