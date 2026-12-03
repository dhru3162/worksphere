import { apiClient } from '../api-client';
import type {
  AccessCatalog,
  AcceptedInvitation,
  AssignableRole,
  CreatedInvitation,
  InvitationPreview,
  WorkspaceInvitation,
  WorkspaceMember,
} from '../../types/invitation';

const ws = (id: string) => `/workspaces/${encodeURIComponent(id)}`;

export const invitationsApi = {
  preview: (token: string) =>
    apiClient<InvitationPreview>(
      `/invitations/preview?token=${encodeURIComponent(token)}`,
      { skipAuth: true },
    ),

  accept: (token: string) =>
    apiClient<AcceptedInvitation>('/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  decline: (token: string) =>
    apiClient<{ message: string }>('/invitations/decline', {
      method: 'POST',
      body: JSON.stringify({ token }),
    }),

  list: (workspaceId: string) =>
    apiClient<WorkspaceInvitation[]>(`${ws(workspaceId)}/invitations`),

  create: (
    workspaceId: string,
    data: { email: string; role: AssignableRole; permissions?: string[] },
  ) =>
    apiClient<CreatedInvitation>(`${ws(workspaceId)}/invitations`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  revoke: (workspaceId: string, invitationId: string) =>
    apiClient<{ message: string }>(
      `${ws(workspaceId)}/invitations/${encodeURIComponent(invitationId)}`,
      { method: 'DELETE' },
    ),

  resend: (workspaceId: string, invitationId: string) =>
    apiClient<CreatedInvitation>(
      `${ws(workspaceId)}/invitations/${encodeURIComponent(invitationId)}/resend`,
      { method: 'POST' },
    ),
};

export const membersApi = {
  list: (workspaceId: string) =>
    apiClient<WorkspaceMember[]>(`${ws(workspaceId)}/members`),

  updateAccess: (
    workspaceId: string,
    userId: string,
    data: {
      role?: AssignableRole;
      permissions?: string[];
      resetToRoleDefaults?: boolean;
    },
  ) =>
    apiClient<{ userId: string; role: string }>(
      `${ws(workspaceId)}/members/${encodeURIComponent(userId)}`,
      { method: 'PATCH', body: JSON.stringify(data) },
    ),

  remove: (workspaceId: string, userId: string) =>
    apiClient<{ message: string }>(
      `${ws(workspaceId)}/members/${encodeURIComponent(userId)}`,
      { method: 'DELETE' },
    ),

  leave: (workspaceId: string) =>
    apiClient<{ message: string }>(`${ws(workspaceId)}/leave`, {
      method: 'POST',
    }),
};

let catalogPromise: Promise<AccessCatalog> | null = null;

/** Role/permission catalog is static per deploy — fetch once and reuse. */
export const accessApi = {
  getCatalog: () => {
    catalogPromise ??= apiClient<AccessCatalog>('/access-control/catalog', {
      skipAuth: true,
    }).catch(
      (err: unknown) => {
        catalogPromise = null;
        throw err;
      },
    );
    return catalogPromise;
  },
};
