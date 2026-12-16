import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DashboardPage from '../src/pages/DashboardPage';
import { notesApi } from '../src/api/notesApi';
import { renderWithProviders } from './testUtils';
import type { ApiSuccessResponse, Note, NotesListResponseData } from '../src/types';

jest.mock('../src/api/notesApi', () => ({
  notesApi: {
    getNotes: jest.fn(),
    deleteNote: jest.fn()
  }
}));

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;

const SAMPLE_NOTES: Note[] = [
  {
    id: 'note-1',
    userId: 'user-1',
    title: 'Sprint Planning',
    content: '<p>Finalize <strong>Q2 roadmap</strong> and sprint tasks.</p>',
    createdAt: '2026-03-01T09:00:00.000Z',
    updatedAt: '2026-03-02T11:30:00.000Z'
  },
  {
    id: 'note-2',
    userId: 'user-1',
    title: 'Grocery List',
    content: '<ul><li>Coffee beans</li><li>Oat milk</li></ul>',
    createdAt: '2026-03-05T08:00:00.000Z',
    updatedAt: '2026-03-05T08:15:00.000Z'
  }
];

describe('DashboardPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('renders loading state initially and then displays note cards', async () => {
    let resolveNotes!: (value: ApiSuccessResponse<NotesListResponseData>) => void;
    mockedNotesApi.getNotes.mockImplementation(
      () =>
        new Promise<ApiSuccessResponse<NotesListResponseData>>((resolve) => {
          resolveNotes = resolve;
        })
    );

    renderWithProviders(<DashboardPage />);
    expect(screen.getByText(/loading your notes/i)).toBeInTheDocument();

    resolveNotes({ success: true, data: { notes: SAMPLE_NOTES } });

    expect(await screen.findByText('Sprint Planning')).toBeInTheDocument();
    expect(screen.getByText('Grocery List')).toBeInTheDocument();
    expect(screen.getByText('2 notes saved')).toBeInTheDocument();
    const sprintCard = screen.getByTestId('note-card-note-1');
    expect(sprintCard).toHaveTextContent(/finalize q2 roadmap and sprint tasks/i);
    expect(screen.getByText('Q2 roadmap').tagName).toBe('STRONG');
    expect(screen.getByText('Coffee beans').closest('ul')).toBeInTheDocument();
    expect(screen.getAllByText(/created/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/updated/i).length).toBeGreaterThan(0);
  });

  test('automatically retries transient 503 failure on initial load without showing error panel', async () => {
    mockedNotesApi.getNotes
      .mockRejectedValueOnce({
        response: { status: 503, data: { message: 'Database temporarily unavailable.' } }
      })
      .mockResolvedValueOnce({ success: true, data: { notes: SAMPLE_NOTES } });

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText('Sprint Planning')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(mockedNotesApi.getNotes).toHaveBeenCalledTimes(2);
  });

  test('renders empty state when user has no notes', async () => {
    mockedNotesApi.getNotes.mockResolvedValue({ success: true, data: { notes: [] } });

    renderWithProviders(<DashboardPage />);

    expect(await screen.findByText(/no notes yet/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create first note/i })).toBeInTheDocument();
  });

  test('filters notes by search query and shows no matching notes state', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNotes.mockResolvedValue({ success: true, data: { notes: SAMPLE_NOTES } });

    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('Sprint Planning')).toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: /search notes/i });
    await user.type(searchInput, 'coffee');

    expect(screen.queryByText('Sprint Planning')).not.toBeInTheDocument();
    expect(screen.getByText('Grocery List')).toBeInTheDocument();

    await user.clear(searchInput);
    await user.type(searchInput, 'nonexistent-topic');

    expect(screen.getByText(/no matching notes/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^clear search$/i }));
    expect(screen.getByText('Sprint Planning')).toBeInTheDocument();
    expect(screen.getByText('Grocery List')).toBeInTheDocument();
  });

  test('opens delete confirmation modal and deletes note on confirm', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNotes.mockResolvedValue({ success: true, data: { notes: SAMPLE_NOTES } });
    mockedNotesApi.deleteNote.mockResolvedValue({
      success: true,
      message: 'Note deleted',
      data: null
    });

    renderWithProviders(<DashboardPage />);
    expect(await screen.findByText('Sprint Planning')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /delete sprint planning/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      screen.getByText(/are you sure you want to delete "sprint planning"/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete note$/i }));

    await waitFor(() => {
      expect(mockedNotesApi.deleteNote).toHaveBeenCalledWith('note-1');
    });

    await waitFor(() => {
      expect(screen.queryByText('Sprint Planning')).not.toBeInTheDocument();
    });
    expect(screen.getByText('1 note saved')).toBeInTheDocument();
    expect(screen.getByText(/note deleted successfully/i)).toBeInTheDocument();
  });
});
