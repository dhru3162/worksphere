import { apiClient } from '../api-client';
import type {
  UserProfile,
  PublicUserProfile,
  UserSearchResponse,
  UpdateProfilePayload,
  ChangePasswordPayload,
  RequestEmailChangePayload,
  VerifyEmailChangePayload,
  DeactivateAccountPayload,
} from '../../types/user';

export const usersApi = {
  getProfile: () => apiClient<UserProfile>('/users/me'),

  updateProfile: (data: UpdateProfilePayload) =>
    apiClient<UserProfile>('/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  uploadAvatar: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient<UserProfile>('/users/me/avatar', {
      method: 'POST',
      body: formData,
    });
  },

  removeAvatar: () =>
    apiClient<UserProfile>('/users/me/avatar', {
      method: 'DELETE',
    }),

  getPublicProfile: (id: string) =>
    apiClient<PublicUserProfile>(`/users/${encodeURIComponent(id)}`),

  searchUsers: (params: { q: string; page?: number; limit?: number }) => {
    const searchParams = new URLSearchParams();
    searchParams.set('q', params.q);
    if (params.page !== undefined) {
      searchParams.set('page', params.page.toString());
    }
    if (params.limit !== undefined) {
      searchParams.set('limit', params.limit.toString());
    }
    return apiClient<UserSearchResponse>(`/users?${searchParams.toString()}`);
  },

  changePassword: (data: ChangePasswordPayload) =>
    apiClient<{ message: string }>('/users/me/password', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  requestEmailChange: (data: RequestEmailChangePayload) =>
    apiClient<{ message: string; expiresAt: string }>(
      '/users/me/email/change-request',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
    ),

  verifyEmailChange: (data: VerifyEmailChangePayload) =>
    apiClient<{ message: string; email: string }>('/users/email/verify', {
      method: 'POST',
      body: JSON.stringify(data),
      skipAuth: true,
    }),

  deactivateAccount: (data: DeactivateAccountPayload) =>
    apiClient<{ message: string }>('/users/me/deactivate', {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
};
