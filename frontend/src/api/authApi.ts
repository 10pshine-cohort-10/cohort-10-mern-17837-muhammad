import axiosClient from './axiosClient';
import type {
  ApiSuccessResponse,
  AuthResponseData,
  LoginCredentials,
  RegisterPayload
} from '../types';

export const authApi = {
  async register(payload: RegisterPayload): Promise<ApiSuccessResponse<AuthResponseData>> {
    try {
      const response = await axiosClient.post<ApiSuccessResponse<AuthResponseData>>(
        '/auth/register',
        payload
      );
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async login(payload: LoginCredentials): Promise<ApiSuccessResponse<AuthResponseData>> {
    try {
      const response = await axiosClient.post<ApiSuccessResponse<AuthResponseData>>(
        '/auth/login',
        payload
      );
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async logout(): Promise<ApiSuccessResponse<null>> {
    try {
      const response = await axiosClient.post<ApiSuccessResponse<null>>('/auth/logout');
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  },

  async getMe(): Promise<ApiSuccessResponse<AuthResponseData>> {
    try {
      const response = await axiosClient.get<ApiSuccessResponse<AuthResponseData>>('/auth/me');
      return response.data;
    } catch (error: unknown) {
      throw error;
    }
  }
};
