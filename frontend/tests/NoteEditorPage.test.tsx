import type { ChangeEvent, ReactElement } from 'react';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import NoteEditorPage from '../src/pages/NoteEditorPage';
import { notesApi } from '../src/api/notesApi';
import { renderWithProviders } from './testUtils';

jest.mock('../src/api/notesApi', () => ({
  notesApi: {
    getNoteById: jest.fn(),
    createNote: jest.fn(),
    updateNote: jest.fn()
  }
}));

interface MockRichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  id?: string;
}

jest.mock('../src/components/notes/RichTextEditor', () => {
  const mockPropTypes = require('prop-types') as typeof import('prop-types');
  function MockRichTextEditor({ value, onChange, id }: MockRichTextEditorProps): ReactElement {
    return (
      <textarea
        id={id}
        aria-label="Note content"
        value={value}
        onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onChange(event.target.value)}
      />
    );
  }
  MockRichTextEditor.propTypes = {
    value: mockPropTypes.string.isRequired,
    onChange: mockPropTypes.func.isRequired,
    id: mockPropTypes.string
  };
  return MockRichTextEditor;
});

const mockedNotesApi = notesApi as jest.Mocked<typeof notesApi>;

describe('NoteEditorPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('shows validation errors when submitting empty title and content', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <Routes>
        <Route path="/notes/new" element={<NoteEditorPage />} />
      </Routes>,
      { initialEntries: ['/notes/new'] }
    );

    await user.click(screen.getByRole('button', { name: /save note/i }));

    expect(screen.getByText(/title is required/i)).toBeInTheDocument();
    expect(screen.getByText(/note content cannot be empty/i)).toBeInTheDocument();
    expect(mockedNotesApi.createNote).not.toHaveBeenCalled();
  });

  test('creates a new note and navigates back to dashboard', async () => {
    const user = userEvent.setup();
    mockedNotesApi.createNote.mockResolvedValue({
      success: true,
      data: {
        note: {
          id: 'note-10',
          title: 'Architecture Ideas',
          content: '<p>Modular React components</p>'
        }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/notes/new" element={<NoteEditorPage />} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
      </Routes>,
      { initialEntries: ['/notes/new'] }
    );

    await user.type(screen.getByLabelText(/title/i), 'Architecture Ideas');
    await user.type(screen.getByLabelText(/note content/i), '<p>Modular React components</p>');
    await user.click(screen.getByRole('button', { name: /save note/i }));

    await waitFor(() => {
      expect(mockedNotesApi.createNote).toHaveBeenCalledWith({
        title: 'Architecture Ideas',
        content: '<p>Modular React components</p>'
      });
    });

    expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();
  });

  test('pre-populates existing note and updates via PUT', async () => {
    const user = userEvent.setup();
    mockedNotesApi.getNoteById.mockResolvedValue({
      success: true,
      data: {
        note: {
          id: 'note-5',
          title: 'Old Title',
          content: '<p>Old Body</p>'
        }
      }
    });
    mockedNotesApi.updateNote.mockResolvedValue({
      success: true,
      data: {
        note: {
          id: 'note-5',
          title: 'Updated Title',
          content: '<p>Updated Body</p>'
        }
      }
    });

    renderWithProviders(
      <Routes>
        <Route path="/notes/:id/edit" element={<NoteEditorPage />} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
      </Routes>,
      { initialEntries: ['/notes/note-5/edit'] }
    );

    const titleInput = await screen.findByDisplayValue('Old Title');
    const contentInput = screen.getByDisplayValue('<p>Old Body</p>');

    await user.clear(titleInput);
    await user.type(titleInput, 'Updated Title');
    await user.clear(contentInput);
    await user.type(contentInput, '<p>Updated Body</p>');
    await user.click(screen.getByRole('button', { name: /update note/i }));

    await waitFor(() => {
      expect(mockedNotesApi.updateNote).toHaveBeenCalledWith('note-5', {
        title: 'Updated Title',
        content: '<p>Updated Body</p>'
      });
    });

    expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();
  });

  test('navigates back to dashboard when Cancel is clicked', async () => {
    const user = userEvent.setup();

    renderWithProviders(
      <Routes>
        <Route path="/notes/new" element={<NoteEditorPage />} />
        <Route path="/dashboard" element={<div>Dashboard Page</div>} />
      </Routes>,
      { initialEntries: ['/notes/new'] }
    );

    await user.click(screen.getByRole('button', { name: /cancel/i }));
    expect(await screen.findByText('Dashboard Page')).toBeInTheDocument();
  });

  test('renders error state when fetching note returns 404', async () => {
    mockedNotesApi.getNoteById.mockRejectedValue({
      response: { status: 404, data: { message: 'Note not found' } }
    });

    renderWithProviders(
      <Routes>
        <Route path="/notes/:id/edit" element={<NoteEditorPage />} />
      </Routes>,
      { initialEntries: ['/notes/missing-id/edit'] }
    );

    expect(await screen.findByText(/this note could not be found/i)).toBeInTheDocument();
    expect(
      screen.getAllByRole('button', { name: /back to dashboard/i }).length
    ).toBeGreaterThanOrEqual(1);
  });
});
