import { useEffect, type ReactElement } from 'react';
import PropTypes from 'prop-types';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import Underline from '@tiptap/extension-underline';
import {
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Pilcrow,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
  type LucideIcon
} from 'lucide-react';

export interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  hasError?: boolean;
  id?: string;
}

interface ToolbarButtonItem {
  label: string;
  icon: LucideIcon;
  active: boolean;
  onClick: () => void;
}

export function RichTextEditor({
  value,
  onChange,
  placeholder = 'Write your note here...',
  hasError = false,
  id = 'note-content-editor'
}: RichTextEditorProps): ReactElement {
  const editor = useEditor({
    extensions: [StarterKit, Underline],
    content: value || '',
    editorProps: {
      attributes: {
        id,
        class: 'tiptap-prose',
        'aria-label': 'Note content',
        'data-placeholder': placeholder
      }
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.getHTML());
    }
  });

  useEffect(() => {
    if (!editor) {
      return;
    }
    const incoming = value || '';
    if (incoming !== editor.getHTML()) {
      editor.commands.setContent(incoming, false);
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className={`editor-shell ${hasError ? 'editor-shell-error' : ''}`}>
        <div className="editor-loading">Initializing editor...</div>
      </div>
    );
  }

  const toolbarButtons: ToolbarButtonItem[] = [
    {
      label: 'Bold',
      icon: Bold,
      active: editor.isActive('bold'),
      onClick: () => editor.chain().focus().toggleBold().run()
    },
    {
      label: 'Italic',
      icon: Italic,
      active: editor.isActive('italic'),
      onClick: () => editor.chain().focus().toggleItalic().run()
    },
    {
      label: 'Underline',
      icon: UnderlineIcon,
      active: editor.isActive('underline'),
      onClick: () => editor.chain().focus().toggleUnderline().run()
    },
    {
      label: 'Paragraph',
      icon: Pilcrow,
      active: editor.isActive('paragraph'),
      onClick: () => editor.chain().focus().setParagraph().run()
    },
    {
      label: 'Heading 1',
      icon: Heading1,
      active: editor.isActive('heading', { level: 1 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 1 }).run()
    },
    {
      label: 'Heading 2',
      icon: Heading2,
      active: editor.isActive('heading', { level: 2 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 2 }).run()
    },
    {
      label: 'Heading 3',
      icon: Heading3,
      active: editor.isActive('heading', { level: 3 }),
      onClick: () => editor.chain().focus().toggleHeading({ level: 3 }).run()
    },
    {
      label: 'Bullet List',
      icon: List,
      active: editor.isActive('bulletList'),
      onClick: () => editor.chain().focus().toggleBulletList().run()
    },
    {
      label: 'Ordered List',
      icon: ListOrdered,
      active: editor.isActive('orderedList'),
      onClick: () => editor.chain().focus().toggleOrderedList().run()
    }
  ];

  return (
    <div className={`editor-shell ${hasError ? 'editor-shell-error' : ''}`}>
      <div className="editor-toolbar" role="toolbar" aria-label="Text formatting toolbar">
        {toolbarButtons.map((btn) => {
          const Icon = btn.icon;
          return (
            <button
              key={btn.label}
              type="button"
              className={`toolbar-btn ${btn.active ? 'toolbar-btn-active' : ''}`}
              onClick={btn.onClick}
              aria-label={btn.label}
              aria-pressed={btn.active}
              title={btn.label}
            >
              <Icon size={16} aria-hidden="true" />
            </button>
          );
        })}

        <span className="toolbar-divider" aria-hidden="true" />

        <button
          type="button"
          className="toolbar-btn"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          aria-label="Undo"
          title="Undo"
        >
          <Undo2 size={16} aria-hidden="true" />
        </button>

        <button
          type="button"
          className="toolbar-btn"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          aria-label="Redo"
          title="Redo"
        >
          <Redo2 size={16} aria-hidden="true" />
        </button>
      </div>

      <div className="editor-content-wrap">
        <EditorContent editor={editor} />
      </div>
    </div>
  );
}

RichTextEditor.propTypes = {
  value: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  placeholder: PropTypes.string,
  hasError: PropTypes.bool,
  id: PropTypes.string
};

export default RichTextEditor;
