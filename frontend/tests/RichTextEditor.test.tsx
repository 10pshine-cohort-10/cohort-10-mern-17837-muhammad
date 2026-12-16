import { render, screen } from '@testing-library/react';
import RichTextEditor from '../src/components/notes/RichTextEditor';

describe('RichTextEditor', () => {
  test('renders toolbar buttons and editor area', () => {
    const handleChange = jest.fn();
    render(<RichTextEditor value="<p>Initial text</p>" onChange={handleChange} />);

    expect(screen.getByRole('toolbar', { name: /text formatting toolbar/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^bold$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^italic$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^underline$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^paragraph$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^heading 1$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^bullet list$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^ordered list$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^undo$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^redo$/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /link/i })).not.toBeInTheDocument();
    expect(screen.getByText('Initial text')).toBeInTheDocument();
  });
});
