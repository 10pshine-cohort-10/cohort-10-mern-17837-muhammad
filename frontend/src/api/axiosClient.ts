import axios, { type AxiosInstance } from 'axios';
import { getApiBaseUrl } from '../config/env';
import type { ApiErrorItem, NormalizedApiError } from '../types';

const NETWORK_ERROR_MESSAGE =
  'Unable to reach the server. Please check your connection and try again.';
const SERVER_UNAVAILABLE_MESSAGE =
  'The server is temporarily unavailable. Please try again in a moment.';

interface ApiErrorPayload {
  message?: unknown;
  errors?: unknown;
}

interface HttpErrorShape {
  message?: unknown;
  response?: {
    status?: unknown;
    data?: ApiErrorPayload;
  };
}

function isTechnicalServerMessage(message: string): boolean {
  return /\n|prisma|invocation|can't reach database/i.test(message);
}

const axiosClient: AxiosInstance = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 30000,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json'
  }
});

const TRANSIENT_HTTP_STATUS_CODES = new Set<number>([502, 503, 504]);

export function isTransientHttpStatus(status: number | null): boolean {
  return status === null || TRANSIENT_HTTP_STATUS_CODES.has(status);
}

export async function withTransientRetry<T>(
  operation: () => Promise<T>,
  maxRetries = 2,
  delayMs = 500
): Promise<T> {
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      return await operation();
    } catch (error: unknown) {
      const { status } = extractApiError(error);
      if (attempt >= maxRetries || !isTransientHttpStatus(status)) {
        throw error;
      }
      if (delayMs > 0) {
        try {
          await new Promise<void>((resolve) => {
            setTimeout(resolve, delayMs * (attempt + 1));
          });
        } catch {
          // Continue retry if timer is interrupted
        }
      }
    }
  }
  throw new Error('Retry loop exited unexpectedly.');
}

/**
 * Extracts a normalized error object from an Axios or unknown error.
 */
export function extractApiError(
  error: unknown,
  fallbackMessage = 'An unexpected error occurred.'
): NormalizedApiError {
  if (!error || typeof error !== 'object') {
    return {
      status: null,
      message: fallbackMessage,
      fieldErrors: {}
    };
  }

  const errObj = error as HttpErrorShape;

  if (!errObj.response) {
    return {
      status: null,
      message: NETWORK_ERROR_MESSAGE,
      fieldErrors: {}
    };
  }

  const status = typeof errObj.response.status === 'number' ? errObj.response.status : null;
  const data = errObj.response.data;
  const fieldErrors: Record<string, string> = {};

  if (Array.isArray(data?.errors)) {
    data.errors.forEach((item: unknown) => {
      if (item && typeof item === 'object') {
        const errorItem = item as ApiErrorItem;
        if (
          typeof errorItem.field === 'string' &&
          errorItem.field &&
          typeof errorItem.message === 'string' &&
          errorItem.message &&
          !fieldErrors[errorItem.field]
        ) {
          fieldErrors[errorItem.field] = errorItem.message;
        }
      }
    });
  }

  const rawDataMessage = typeof data?.message === 'string' ? data.message.trim() : '';
  const rawErrorMessage = typeof errObj.message === 'string' ? errObj.message.trim() : '';

  if (status !== null && status >= 500) {
    if (!rawDataMessage || isTechnicalServerMessage(rawDataMessage)) {
      return {
        status,
        message: SERVER_UNAVAILABLE_MESSAGE,
        fieldErrors
      };
    }
    return {
      status,
      message: rawDataMessage,
      fieldErrors
    };
  }

  const message = rawDataMessage || rawErrorMessage || fallbackMessage;

  return { message, fieldErrors, status };
}

export default axiosClient;
