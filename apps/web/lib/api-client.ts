import type { ApiResponse, ApiErrorResponse, AuthResponseData } from '../types/auth';
import { markServerOffline, markServerOnline } from './server-status';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

let inMemoryAccessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
const inFlightGetRequests = new Map<string, Promise<unknown>>();

export function hasSessionHint(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie
    .split(';')
    .some((part) => part.trim() === 'worksphereSession=1');
}

export async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const refreshRes = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
      });

      if (!refreshRes.ok) {
        if (refreshRes.status === 401 || refreshRes.status === 403) {
          setAccessToken(null);
          if (typeof window !== 'undefined') {
            window.dispatchEvent(new CustomEvent('worksphere:session-expired'));
          }
          throw new ApiError('Session expired. Please log in again.', 401);
        }

        if (refreshRes.status >= 502 || refreshRes.status === 0) {
          markServerOffline();
          throw new ApiError('Server unreachable while refreshing token', refreshRes.status);
        }

        throw new ApiError('Failed to refresh token', refreshRes.status);
      }

      const refreshData =
        (await refreshRes.json()) as ApiResponse<AuthResponseData>;
      const newAccessToken = refreshData.data.accessToken;

      setAccessToken(newAccessToken);
      markServerOnline();
      return newAccessToken;
    } catch (refreshErr) {
      if (refreshErr instanceof ApiError) {
        throw refreshErr;
      }
      markServerOffline();
      throw new ApiError('Server cannot be reached', 0);
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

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
  skipDedup?: boolean;
  reportConnectivity?: boolean;
}

export async function apiClient<T>(
  endpoint: string,
  options: RequestOptions = {},
): Promise<T> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;
  const method = (options.method || 'GET').toUpperCase();
  const isDedupableGet = method === 'GET' && !options.skipDedup;
  const dedupKey = `${options.skipAuth ? 'pub' : 'auth'}:${url}`;

  if (isDedupableGet) {
    const existing = inFlightGetRequests.get(dedupKey);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const executeRequest = async (): Promise<T> => {
    const headers = new Headers(options.headers || {});
    if (!(options.body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
    }

    if (!options.skipAuth && inMemoryAccessToken) {
      headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
    }

    const config: RequestInit = {
      ...options,
      headers,
      credentials: 'include', // Ensure HttpOnly cookies are attached
    };

    try {
      let response = await fetch(url, config);

      // If 401 Unauthorized and not a public/refresh endpoint, attempt refresh and retry
      if (
        response.status === 401 &&
        !options.skipAuth &&
        hasSessionHint() &&
        !endpoint.includes('/auth/login') &&
        !endpoint.includes('/auth/refresh') &&
        !endpoint.includes('/auth/register')
      ) {
        const newAccessToken = await refreshAccessToken();
        headers.set('Authorization', `Bearer ${newAccessToken}`);
        response = await fetch(url, { ...config, headers });
      }

      if (response.ok && options.reportConnectivity !== false) {
        markServerOnline();
      }

      const json = await response.json();

      if (!response.ok) {
        // A 403 on a workspace-scoped route means membership was revoked or the
        // role changed: let the workspace provider re-sync the accessible list.
        if (
          response.status === 403 &&
          /^\/?workspaces\/[^/?]+/.test(endpoint) &&
          typeof window !== 'undefined'
        ) {
          window.dispatchEvent(new CustomEvent('worksphere:workspace-access-lost'));
        }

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
      if (options.signal?.aborted) throw error;
      if (error instanceof ApiError) {
        if (options.reportConnectivity !== false && (error.statusCode === 0 || error.statusCode >= 502)) {
          markServerOffline();
        }
        throw error;
      }
      if (options.reportConnectivity !== false) markServerOffline();
      throw new ApiError(
        error instanceof Error ? error.message : 'Server cannot be reached',
        0,
      );
    }
  };

  if (!isDedupableGet) {
    return executeRequest();
  }

  const promise = executeRequest().finally(() => {
    inFlightGetRequests.delete(dedupKey);
  });
  inFlightGetRequests.set(dedupKey, promise);
  return promise;
}

export async function apiClientBlob(
  endpoint: string,
  options: RequestOptions = {},
): Promise<Blob> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers || {});

  if (!options.skipAuth && inMemoryAccessToken) {
    headers.set('Authorization', `Bearer ${inMemoryAccessToken}`);
  }

  const config: RequestInit = {
    ...options,
    headers,
    credentials: 'include', // Ensure HttpOnly cookies are attached
  };

  try {
    let response = await fetch(url, config);

    // If 401 Unauthorized and not a public/refresh endpoint, attempt refresh and retry
    if (
      response.status === 401 &&
      !options.skipAuth &&
      hasSessionHint() &&
      !endpoint.includes('/auth/login') &&
      !endpoint.includes('/auth/refresh') &&
      !endpoint.includes('/auth/register')
    ) {
      const newAccessToken = await refreshAccessToken();
      headers.set('Authorization', `Bearer ${newAccessToken}`);
      response = await fetch(url, { ...config, headers });
    }

    if (response.ok && options.reportConnectivity !== false) {
      markServerOnline();
    }

    if (!response.ok) {
      let errorMessage = 'Request failed';
      let details: unknown = undefined;
      try {
        const errJson = (await response.json()) as ApiErrorResponse;
        if (errJson && errJson.message) {
          errorMessage = errJson.message;
          details = errJson.details;
        }
      } catch {
        // Fallback for non-JSON error bodies
      }

      throw new ApiError(errorMessage, response.status, details);
    }

    return await response.blob();
  } catch (error) {
    if (error instanceof ApiError) {
      if (options.reportConnectivity !== false && (error.statusCode === 0 || error.statusCode >= 502)) {
        markServerOffline();
      }
      throw error;
    }
    if (options.reportConnectivity !== false) markServerOffline();
    throw new ApiError(
      error instanceof Error ? error.message : 'Server cannot be reached',
      0,
    );
  }
}
