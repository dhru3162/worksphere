import { apiClient } from '../api-client';
import type {
  Workspace,
  CreateWorkspacePayload,
  UpdateWorkspacePayload,
} from '../../types/workspace';

export const workspacesApi = {
  getWorkspaces: () => apiClient<Workspace[]>('/workspaces'),

  getWorkspaceById: (id: string) =>
    apiClient<Workspace>(`/workspaces/${encodeURIComponent(id)}`),

  createWorkspace: (data: CreateWorkspacePayload) =>
    apiClient<Workspace>('/workspaces', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateWorkspace: (id: string, data: UpdateWorkspacePayload) =>
    apiClient<Workspace>(`/workspaces/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),

  deleteWorkspace: (id: string) =>
    apiClient<{ message: string }>(`/workspaces/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
};
