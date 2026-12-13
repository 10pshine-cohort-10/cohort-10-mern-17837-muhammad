import axiosClient from './axiosClient';
import type {
  ApiSuccessResponse,
  NotePayload,
  NoteResponseData,
  NotesListResponseData
} from '../types';

export const notesApi = {
  async getNotes(search = ''): Promise<ApiSuccessResponse<NotesListResponseData>> {
    try {
      const trimmed = typeof search === 'string' ? search.trim() : '';
      const params = trimmed ? { search: trimmed } : undefined;
      const response = await axiosClient.get<ApiSuccessResponse<NotesListResponseData>>('/notes', {
        params
      });
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async getNoteById(id: string): Promise<ApiSuccessResponse<NoteResponseData>> {
    try {
      const response = await axiosClient.get<ApiSuccessResponse<NoteResponseData>>(`/notes/${id}`);
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async createNote(payload: NotePayload): Promise<ApiSuccessResponse<NoteResponseData>> {
    try {
      const response = await axiosClient.post<ApiSuccessResponse<NoteResponseData>>(
        '/notes',
        payload
      );
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async updateNote(id: string, payload: NotePayload): Promise<ApiSuccessResponse<NoteResponseData>> {
    try {
      const response = await axiosClient.put<ApiSuccessResponse<NoteResponseData>>(
        `/notes/${id}`,
        payload
      );
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async deleteNote(id: string): Promise<ApiSuccessResponse<null>> {
    try {
      const response = await axiosClient.delete<ApiSuccessResponse<null>>(`/notes/${id}`);
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  }
};
