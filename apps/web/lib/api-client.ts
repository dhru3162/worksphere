import type { ApiResponse, ApiErrorResponse, AuthResponseData } from '../types/auth';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

let inMemoryAccessToken: string | null = null;
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

const processQueue = (error: unknown, token: string | null = null) => {
  failedQueue.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else if (token) {
      promise.resolve(token);
    }
  });
  failedQueue = [];
};

export const setAccessToken = (token: string | null) => {
  inMemoryAccessToken = token;
};

export const getAccessToken = () => inMemoryAccessToken;

export class ApiError extends Error {
  statusCode: number;
  details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.details = details;
  }
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');

  if (!options.skipAuth && inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include', // Ensure HttpOnly cookies are attached
  };

  try {
    const response = await fetch(url, config);

    // If 401 Unauthorized and not a public/refresh endpoint, attempt refresh
    if (
      response.status === 401 &&
      !options.skipAuth &&
      !endpoint.includes('/auth/login') &&
      !endpoint.includes('/auth/refresh') &&
      !endpoint.includes('/auth/register')
    ) {
      if (isRefreshing) {
        return new Promise<T>((resolve, reject) => {
          failedQueue.push({
            resolve: (newToken: string) => {
              headers.set('Authorization', `Bearer ${newToken}`);
              fetch(url, { ...config, headers })
                .then((res) => res.json())
                .then((json: ApiResponse<T>) => resolve(json.data))
                .catch(reject);
            },
            reject,
          });
        });
      }

      isRefreshing = true;

      try {
        const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        });

        if (!refreshRes.ok) {
          throw new Error('Refresh token expired or invalid');
        }

        const refreshData =
          (await refreshRes.json()) as ApiResponse<AuthResponseData>;
        const newAccessToken = refreshData.data.accessToken;

        setAccessToken(newAccessToken);
        processQueue(null, newAccessToken);
        isRefreshing = false;

        headers.set('Authorization', `Bearer ${newAccessToken}`);
        const retryRes = await fetch(url, { ...config, headers });
        const retryJson = (await retryRes.json()) as ApiResponse<T>;
        return retryJson.data;
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        isRefreshing = false;
        setAccessToken(null);
        throw new ApiError('Session expired. Please log in again.', 401);
      }
    }

    const json = await response.json();

    if (!response.ok) {
      const errResponse = json as ApiErrorResponse;
      throw new ApiError(
        errResponse.message || 'Request failed',
        response.status,
        errResponse.details,
      );
    }

    const envelope = json as ApiResponse<T>;
    return envelope.data;
  } catch (error) {
    if (error instanceof ApiError) {
      throw error;
    }
    throw new ApiError(
      error instanceof Error ? error.message : 'Network error occurred',
      0,
    );
  }
}
