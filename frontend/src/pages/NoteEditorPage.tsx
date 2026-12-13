import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent, type ReactElement } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save } from 'lucide-react';
import { notesApi } from '../api/notesApi';
import { extractApiError, withTransientRetry } from '../api/axiosClient';
import { useToast } from '../context/ToastContext';
import { sanitizeHtml } from '../utils/sanitize';
import { validateNoteForm } from '../utils/validators';
import AppLayout from '../components/layout/AppLayout';
import Button from '../components/common/Button';
import LoadingSpinner from '../components/common/LoadingSpinner';
import RichTextEditor from '../components/notes/RichTextEditor';
import type { NotePayload } from '../types';

export function NoteEditorPage(): ReactElement {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();
  const { showSuccess, showError } = useToast();

  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>('');
  const [loadingNote, setLoadingNote] = useState<boolean>(isEditing);
  const [loadError, setLoadError] = useState<string>('');
  const [saving, setSaving] = useState<boolean>(false);

  const fetchNote = useCallback(async (): Promise<void> => {
    if (!id) {
      return;
    }
    setLoadingNote(true);
    setLoadError('');
    try {
      const response = await withTransientRetry(() => notesApi.getNoteById(id), 2, 500);
      const note = response?.data?.note;
      if (!note) {
        setLoadError('Note not found.');
        return;
      }
      setTitle(note.title || '');
      setContent(sanitizeHtml(note.content || ''));
    } catch (error: unknown) {
      const { message, status } = extractApiError(error, 'Failed to load note.');
      if (status === 404) {
        setLoadError('This note could not be found.');
      } else if (status === 403) {
        setLoadError('You do not have permission to edit this note.');
      } else {
        setLoadError(message);
      }
    } finally {
      setLoadingNote(false);
    }
  }, [id]);

  useEffect(() => {
    if (isEditing) {
      const loadExistingNote = async (): Promise<void> => {
        try {
          await fetchNote();
        } catch (_error: unknown) {
          // fetchNote handles errors internally
        }
      };
      void loadExistingNote();
    } else {
      setLoadingNote(false);
      setLoadError('');
      setTitle('');
      setContent('');
    }
  }, [isEditing, fetchNote]);

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>): void => {
    setTitle(event.target.value);
    if (errors.title) {
      setErrors((prev) => ({ ...prev, title: '' }));
    }
    if (formError) {
      setFormError('');
    }
  };

  const handleContentChange = (html: string): void => {
    setContent(html);
    if (errors.content) {
      setErrors((prev) => ({ ...prev, content: '' }));
    }
    if (formError) {
      setFormError('');
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const validationErrors = validateNoteForm({ title, content });
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    setSaving(true);
    setErrors({});
    setFormError('');

    const payload: NotePayload = {
      title: title.trim(),
      content: sanitizeHtml(content)
    };

    try {
      if (isEditing && id) {
        await notesApi.updateNote(id, payload);
        showSuccess('Note updated successfully.');
      } else {
        await notesApi.createNote(payload);
        showSuccess('Note created successfully.');
      }
      navigate('/dashboard');
    } catch (error: unknown) {
      const { message, fieldErrors } = extractApiError(error, 'Failed to save note.');
      if (Object.keys(fieldErrors).length > 0) {
        setErrors(fieldErrors);
      }
      setFormError(message);
      showError(message);
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = (): void => {
    navigate('/dashboard');
  };

  return (
    <AppLayout>
      <div className="editor-page">
        <div className="editor-page-header">
          <button type="button" className="back-link-btn" onClick={handleCancel}>
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to Dashboard</span>
          </button>
          <h1 className="page-title">{isEditing ? 'Edit Note' : 'Create New Note'}</h1>
        </div>

        {loadingNote ? (
          <LoadingSpinner label="Loading note..." />
        ) : loadError ? (
          <div className="error-panel" role="alert">
            <p className="error-panel-text">{loadError}</p>
            <div className="error-panel-actions">
              <Button variant="secondary" onClick={handleCancel}>
                Back to Dashboard
              </Button>
              {isEditing && <Button onClick={() => void fetchNote()}>Retry</Button>}
            </div>
          </div>
        ) : (
          <form className="note-editor-form" onSubmit={handleSubmit} noValidate>
            {formError && (
              <div className="alert alert-error" role="alert">
                {formError}
              </div>
            )}

            <div className="form-group">
              <label htmlFor="note-title" className="form-label">
                Title
              </label>
              <input
                id="note-title"
                name="title"
                type="text"
                className={`form-input note-title-input ${errors.title ? 'form-input-error' : ''}`}
                placeholder="Give your note a clear title..."
                value={title}
                onChange={handleTitleChange}
                aria-invalid={Boolean(errors.title)}
              />
              {errors.title && (
                <p className="field-error" role="alert">
                  {errors.title}
                </p>
              )}
            </div>

            <div className="form-group">
              <label htmlFor="note-content-editor" className="form-label">
                Content
              </label>
              <RichTextEditor
                id="note-content-editor"
                value={content}
                onChange={handleContentChange}
                hasError={Boolean(errors.content)}
              />
              {errors.content && (
                <p className="field-error" role="alert">
                  {errors.content}
                </p>
              )}
            </div>

            <div className="editor-form-actions">
              <Button variant="secondary" onClick={handleCancel} disabled={saving}>
                Cancel
              </Button>
              <Button type="submit" loading={saving}>
                <Save size={16} aria-hidden="true" />
                {saving ? 'Saving...' : isEditing ? 'Update Note' : 'Save Note'}
              </Button>
            </div>
          </form>
        )}
      </div>
    </AppLayout>
  );
}

export default NoteEditorPage;
