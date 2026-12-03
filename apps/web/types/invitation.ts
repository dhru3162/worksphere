import type { WorkspaceRole } from './workspace';

export type AssignableRole = Exclude<WorkspaceRole, 'OWNER'>;

export type InvitationStatus =
  | 'PENDING'
  | 'ACCEPTED'
  | 'DECLINED'
  | 'REVOKED'
  | 'EXPIRED';

export interface WorkspaceInvitation {
  id: string;
  email: string;
  role: WorkspaceRole;
  customPermissions: boolean;
  permissions: string[];
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  invitedBy: { id: string; name: string };
}

export interface CreatedInvitation {
  invitation: WorkspaceInvitation;
  inviteUrl: string;
  emailSent: boolean;
}

export interface InvitationPreview {
  status: InvitationStatus;
  email: string;
  role: WorkspaceRole;
  permissions: string[];
  workspaceName: string;
  inviterName: string;
  expiresAt: string;
}

export interface AcceptedInvitation {
  workspaceId: string;
  workspaceName: string;
  role: WorkspaceRole;
}

export interface WorkspaceMember {
  userId: string;
  role: WorkspaceRole;
  customPermissions: boolean;
  permissions: string[];
  joinedAt: string;
  user: {
    id: string;
    name: string;
    email: string;
    avatarUrl: string | null;
  };
}

export interface PermissionDefinition {
  key: string;
  label: string;
  description: string;
  customizable: boolean;
}

export interface PermissionGroup {
  id: string;
  label: string;
  permissions: PermissionDefinition[];
}

export interface AccessCatalog {
  groups: PermissionGroup[];
  roles: { role: WorkspaceRole; description: string; permissions: string[] }[];
}
