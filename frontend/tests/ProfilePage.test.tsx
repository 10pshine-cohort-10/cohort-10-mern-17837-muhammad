import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import ProfilePage from '../src/pages/ProfilePage';
import { notesApi } from '../src/api/notesApi';
import { createMockAuthValue, renderWithProviders } from './testUtils';

jest.mock('../src/api/notesApi', () => ({
  notesApi: {
    getNotes: jest.fn()
  }
}));

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;

describe('ProfilePage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders user account information and total notes count', async () => {
    mockedNotesApi.getNotes.mockResolvedValue({
      success: true,
      data: {
        notes: [
          { id: '1', title: 'N1', content: '<p>1</p>' },
          { id: '2', title: 'N2', content: '<p>2</p>' },
          { id: '3', title: 'N3', content: '<p>3</p>' }
        ]
      }
    });

    const authValue = createMockAuthValue({
      user: {
        id: 'user-1',
        name: 'Alice Johnson',
        email: 'alice@example.com',
        createdAt: '2026-01-15T10:00:00.000Z'
      }
    });

    renderWithProviders(<ProfilePage />, { authValue });

    expect(screen.getByRole('heading', { name: /account profile/i })).toBeInTheDocument();
    expect(screen.getAllByText('Alice Johnson').length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('alice@example.com').length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Jan 15, 2026')).toBeInTheDocument();
    expect(await screen.findByText('3')).toBeInTheDocument();
  });

  test('calls logout and redirects to login page when Sign Out is clicked', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNotes.mockResolvedValue({ success: true, data: { notes: [] } });

    const logoutMock = jest.fn().mockResolvedValue(undefined);
    const authValue = createMockAuthValue({ logout: logoutMock });

    renderWithProviders(
      <Routes>
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/login" element={<div>Login Screen</div>} />
      </Routes>,
      { initialEntries: ['/profile'], authValue }
    );

    await user.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => {
      expect(logoutMock).toHaveBeenCalledTimes(1);
    });
    expect(await screen.findByText('Login Screen')).toBeInTheDocument();
  });
});
