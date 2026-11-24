export interface UserProfile {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
  createdAt: string;
}

export interface UserSearchItem {
  id: string;
  name: string;
  bio: string | null;
  avatarUrl: string | null;
}

export interface UserSearchPagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface UserSearchResponse {
  items: UserSearchItem[];
  pagination: UserSearchPagination;
}

export interface UpdateProfilePayload {
  name?: string;
  bio?: string | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export interface RequestEmailChangePayload {
  newEmail: string;
  currentPassword: string;
}

export interface VerifyEmailChangePayload {
  token: string;
}

export interface DeactivateAccountPayload {
  currentPassword: string;
}
