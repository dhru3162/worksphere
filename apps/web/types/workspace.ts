export type WorkspaceRole = 'OWNER' | 'ADMIN' | 'MEMBER' | 'GUEST';

export interface WorkspaceOwner {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
}

export interface Workspace {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  owner: WorkspaceOwner;
  userRole: WorkspaceRole;
  /** Effective permissions of the current user in this workspace. */
  permissions: string[];
  memberCount: number;
  projectCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CreateWorkspacePayload {
  name: string;
  description?: string;
}

export interface UpdateWorkspacePayload {
  name?: string;
  description?: string | null;
}
