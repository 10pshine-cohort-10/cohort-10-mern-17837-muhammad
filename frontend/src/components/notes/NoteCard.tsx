import type { ReactElement } from 'react';
import PropTypes from 'prop-types';
import { Calendar, Clock, Pencil, Trash2 } from 'lucide-react';
import { formatDate } from '../../utils/dateUtils';
import { sanitizeHtml, stripHtml } from '../../utils/sanitize';
import type { Note } from '../../types';

export interface NoteCardProps {
  note: Note;
  onEdit: (noteId: string) => void;
  onDelete: (note: Note) => void;
}

export function NoteCard({ note, onEdit, onDelete }: NoteCardProps): ReactElement {
  const hasContent = stripHtml(note.content).length > 0;
  const sanitizedContent = hasContent ? sanitizeHtml(note.content) : '';

  return (
    <article className="note-card" data-testid={`note-card-${note.id}`}>
      <div className="note-card-body">
        <h3 className="note-card-title">{note.title}</h3>
        {hasContent ? (
          <div
            className="note-card-preview"
            dangerouslySetInnerHTML={{ __html: sanitizedContent }}
          />
        ) : (
          <p className="note-card-preview note-card-preview-empty">
            No content preview available.
          </p>
        )}
      </div>

      <footer className="note-card-footer">
        <div className="note-card-meta">
          <span className="note-meta-item" title={`Created ${formatDate(note.createdAt)}`}>
            <Calendar size={13} aria-hidden="true" />
            <span>Created {formatDate(note.createdAt)}</span>
          </span>
          <span className="note-meta-item" title={`Updated ${formatDate(note.updatedAt)}`}>
            <Clock size={13} aria-hidden="true" />
            <span>Updated {formatDate(note.updatedAt)}</span>
          </span>
        </div>

        <div className="note-card-actions">
          <button
            type="button"
            className="icon-action-btn"
            onClick={() => onEdit(note.id)}
            aria-label={`Edit ${note.title}`}
            title="Edit note"
          >
            <Pencil size={15} aria-hidden="true" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className="icon-action-btn icon-action-danger"
            onClick={() => onDelete(note)}
            aria-label={`Delete ${note.title}`}
            title="Delete note"
          >
            <Trash2 size={15} aria-hidden="true" />
            <span>Delete</span>
          </button>
        </div>
      </footer>
    </article>
  );
}

NoteCard.propTypes = {
  note: PropTypes.shape({
    id: PropTypes.string.isRequired,
    userId: PropTypes.string,
    title: PropTypes.string.isRequired,
    content: PropTypes.string.isRequired,
    createdAt: PropTypes.string,
    updatedAt: PropTypes.string
  }).isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired
};

export default NoteCard;
