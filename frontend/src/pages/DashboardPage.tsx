import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, Plus, Search, X } from 'lucide-react';
import { notesApi } from '../api/notesApi';
import { extractApiError, withTransientRetry } from '../api/axiosClient';
import { useToast } from '../context/ToastContext';
import { stripHtml } from '../utils/sanitize';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import EmptyState from '../components/common/EmptyState';
import ConfirmModal from '../components/common/ConfirmModal';
import NoteCard from '../components/notes/NoteCard';
import type { Note } from '../types';

export function DashboardPage(): ReactElement {
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [fetchError, setFetchError] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const loadNotes = useCallback(async (): Promise<void> => {
    setLoading(true);
    setFetchError('');
    try {
      const response = await withTransientRetry(() => notesApi.getNotes(), 2, 500);
      setNotes(response?.data?.notes ?? []);
    } catch (error: unknown) {
      const { message } = extractApiError(error, 'Failed to load your notes.');
      setFetchError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initializeNotes = async (): Promise<void> => {
      try {
        await loadNotes();
      } catch (_error: unknown) {
        // loadNotes handles errors internally
      }
    };
    void initializeNotes();
  }, [loadNotes]);

  const filteredNotes = useMemo<Note[]>(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return notes;
    }

    return notes.filter((note) => {
      const titleMatch = (note.title || '').toLowerCase().includes(query);
      const bodyMatch = stripHtml(note.content || '').toLowerCase().includes(query);
      return titleMatch || bodyMatch;
    });
  }, [notes, searchQuery]);

  const handleEdit = (noteId: string): void => {
    navigate(`/notes/${noteId}/edit`);
  };

  const handleConfirmDelete = async (): Promise<void> => {
    if (!noteToDelete) {
      return;
    }

    setDeleting(true);
    try {
      await notesApi.deleteNote(noteToDelete.id);
      setNotes((prev) => prev.filter((item) => item.id !== noteToDelete.id));
      showSuccess('Note deleted successfully.');
      setNoteToDelete(null);
    } catch (error: unknown) {
      const { message } = extractApiError(error, 'Failed to delete the note.');
      showError(message);
    } finally {
      setDeleting(false);
    }
  };

  const renderContent = (): ReactElement => {
    if (loading) {
      return <LoadingSpinner label="Loading your notes..." />;
    }

    if (fetchError) {
      return (
        <div className="error-panel" role="alert">
          <p className="error-panel-text">{fetchError}</p>
          <Button variant="secondary" onClick={() => void loadNotes()}>
            Try Again
          </Button>
        </div>
      );
    }

    if (notes.length === 0) {
      return (
        <EmptyState
          icon={<FileText size={32} />}
          title="No notes yet"
          description="Capture your thoughts, meeting summaries, or ideas with rich formatting."
          action={
            <Button onClick={() => navigate('/notes/new')}>
              <Plus size={16} aria-hidden="true" /> Create First Note
            </Button>
          }
        />
      );
    }

    if (filteredNotes.length === 0) {
      return (
        <EmptyState
          icon={<Search size={32} />}
          title="No matching notes"
          description={`No notes matched "${searchQuery.trim()}". Try another search term.`}
          action={
            <Button variant="secondary" onClick={() => setSearchQuery('')}>
              Clear Search
            </Button>
          }
        />
      );
    }

    return (
      <div className="notes-grid">
        {filteredNotes.map((note) => (
          <NoteCard
            key={note.id}
            note={note}
            onEdit={handleEdit}
            onDelete={(target: Note) => setNoteToDelete(target)}
          />
        ))}
      </div>
    );
  };

  return (
    <AppLayout>
      <section className="dashboard-header">
        <div>
          <h1 className="page-title">Your Notes</h1>
          <p className="page-subtitle">
            {notes.length === 1 ? '1 note saved' : `${notes.length} notes saved`}
          </p>
        </div>

        <Button onClick={() => navigate('/notes/new')}>
          <Plus size={16} aria-hidden="true" /> Create New Note
        </Button>
      </section>

      <section className="dashboard-toolbar" aria-label="Search notes">
        <div className="search-input-wrap">
          <Search size={18} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            placeholder="Search notes by title or content..."
            aria-label="Search notes"
            value={searchQuery}
            onChange={(event: ChangeEvent<HTMLInputElement>) => setSearchQuery(event.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search input"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </section>

      <section className="dashboard-content">{renderContent()}</section>

      <ConfirmModal
        isOpen={Boolean(noteToDelete)}
        title="Delete Note"
        message={
          noteToDelete
            ? `Are you sure you want to delete "${noteToDelete.title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Note"
        cancelLabel="Cancel"
        loading={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => {
          if (!deleting) {
            setNoteToDelete(null);
          }
        }}
      />
    </AppLayout>
  );
}

export default DashboardPage;
