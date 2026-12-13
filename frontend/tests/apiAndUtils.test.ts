import axiosClient, { extractApiError } from '../src/api/axiosClient';
import { authApi } from '../src/api/authApi';
import { notesApi } from '../src/api/notesApi';
import { formatDate, formatDateTime } from '../src/utils/dateUtils';
import { sanitizeHtml, stripHtml, isRichTextEmpty } from '../src/utils/sanitize';

jest.mock('../src/api/axiosClient', () => {
  const actual = jest.requireActual<typeof import('../src/api/axiosClient')>(
    '../src/api/axiosClient'
  );
  return {
    __esModule: true,
    ...actual,
    default: {
      get: jest.fn(),
      post: jest.fn(),
      put: jest.fn(),
      delete: jest.fn()
    }
  };
});

const mockedAxiosClient = axiosClient as jest.Mocked<typeof axiosClient>;

describe('API modules and utility helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('authApi', () => {
    it('calls register, login, logout, and getMe endpoints', async () => {
      mockedAxiosClient.post.mockResolvedValueOnce({
        data: { success: true, data: { user: { id: '1' } } }
      });
      await expect(
        authApi.register({ name: 'A', email: 'a@b.com', password: 'Password123' })
      ).resolves.toEqual({
        success: true,
        data: { user: { id: '1' } }
      });
      expect(mockedAxiosClient.post).toHaveBeenCalledWith('/auth/register', {
        name: 'A',
        email: 'a@b.com',
        password: 'Password123'
      });

      mockedAxiosClient.post.mockResolvedValueOnce({ data: { success: true } });
      await authApi.login({ email: 'a@b.com', password: 'Password123' });
      expect(mockedAxiosClient.post).toHaveBeenCalledWith('/auth/login', {
        email: 'a@b.com',
        password: 'Password123'
      });

      mockedAxiosClient.post.mockResolvedValueOnce({ data: { success: true } });
      await authApi.logout();
      expect(mockedAxiosClient.post).toHaveBeenCalledWith('/auth/logout');

      mockedAxiosClient.get.mockResolvedValueOnce({ data: { success: true } });
      await authApi.getMe();
      expect(mockedAxiosClient.get).toHaveBeenCalledWith('/auth/me');
    });

    it('rethrows errors from auth endpoints', async () => {
      const error = new Error('Network error');
      mockedAxiosClient.post.mockRejectedValueOnce(error);
      await expect(authApi.login({ email: 'a@b.com', password: 'x' })).rejects.toThrow(
        'Network error'
      );
    });
  });

  describe('notesApi', () => {
    it('calls notes CRUD endpoints with trimmed search params', async () => {
      mockedAxiosClient.get.mockResolvedValueOnce({ data: { success: true, data: { notes: [] } } });
      await notesApi.getNotes('  roadmap  ');
      expect(mockedAxiosClient.get).toHaveBeenCalledWith('/notes', { params: { search: 'roadmap' } });

      mockedAxiosClient.get.mockResolvedValueOnce({ data: { success: true, data: { notes: [] } } });
      await notesApi.getNotes('');
      expect(mockedAxiosClient.get).toHaveBeenCalledWith('/notes', { params: undefined });

      mockedAxiosClient.get.mockResolvedValueOnce({
        data: { success: true, data: { note: { id: 'n1' } } }
      });
      await notesApi.getNoteById('n1');
      expect(mockedAxiosClient.get).toHaveBeenCalledWith('/notes/n1');

      mockedAxiosClient.post.mockResolvedValueOnce({ data: { success: true } });
      await notesApi.createNote({ title: 'T', content: '<p>C</p>' });
      expect(mockedAxiosClient.post).toHaveBeenCalledWith('/notes', {
        title: 'T',
        content: '<p>C</p>'
      });

      mockedAxiosClient.put.mockResolvedValueOnce({ data: { success: true } });
      await notesApi.updateNote('n1', { title: 'T2', content: '<p>C2</p>' });
      expect(mockedAxiosClient.put).toHaveBeenCalledWith('/notes/n1', {
        title: 'T2',
        content: '<p>C2</p>'
      });

      mockedAxiosClient.delete.mockResolvedValueOnce({ data: { success: true } });
      await notesApi.deleteNote('n1');
      expect(mockedAxiosClient.delete).toHaveBeenCalledWith('/notes/n1');
    });
  });

  describe('extractApiError', () => {
    it('extracts field errors and message from API error response', () => {
      const parsed = extractApiError({
        response: {
          status: 400,
          data: {
            message: 'Validation failed',
            errors: [
              { field: 'email', message: 'Invalid email' },
              { field: 'email', message: 'Duplicate ignored' }
            ]
          }
        }
      });

      expect(parsed).toEqual({
        status: 400,
        message: 'Validation failed',
        fieldErrors: { email: 'Invalid email' }
      });
    });

    it('falls back gracefully for empty errors', () => {
      expect(extractApiError(null, 'Fallback')).toEqual({
        status: null,
        message: 'Fallback',
        fieldErrors: {}
      });
    });

    it('returns friendly network message when error has no response', () => {
      expect(extractApiError(new Error('timeout of 15000ms exceeded'))).toEqual({
        status: null,
        message: 'Unable to reach the server. Please check your connection and try again.',
        fieldErrors: {}
      });

      expect(extractApiError({ message: 'Network Error', request: {} })).toEqual({
        status: null,
        message: 'Unable to reach the server. Please check your connection and try again.',
        fieldErrors: {}
      });
    });

    it('sanitizes technical or multiline 5xx server messages', () => {
      const prismaError = extractApiError({
        response: {
          status: 500,
          data: {
            message:
              "Invalid `prisma.user.findUnique()` invocation:\nCan't reach database server at localhost:5432"
          }
        }
      });

      expect(prismaError).toEqual({
        status: 500,
        message: 'The server is temporarily unavailable. Please try again in a moment.',
        fieldErrors: {}
      });
    });
  });

  describe('dateUtils & sanitize', () => {
    it('formats valid dates and returns dash for invalid/empty inputs', () => {
      expect(formatDate(null)).toBe('—');
      expect(formatDate('not-a-date')).toBe('—');
      expect(formatDate('2026-01-15T10:00:00.000Z')).toContain('2026');

      expect(formatDateTime(null)).toBe('—');
      expect(formatDateTime('invalid')).toBe('—');
      expect(formatDateTime('2026-01-15T10:00:00.000Z')).toContain('2026');
    });

    it('sanitizes HTML and detects empty rich text', () => {
      expect(sanitizeHtml(null)).toBe('');
      expect(sanitizeHtml('<p>Hello</p><script>alert(1)</script>')).toBe('<p>Hello</p>');
      expect(stripHtml('<p>Hello <strong>World</strong></p>')).toBe('Hello World');
      expect(isRichTextEmpty('<p><br></p>')).toBe(true);
      expect(isRichTextEmpty('<p>Content</p>')).toBe(false);
    });
  });
});
