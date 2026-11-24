'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import type { Workspace } from '../types/workspace';
import { workspacesApi } from '../lib/api/workspaces';
import { useAuth } from '../hooks/use-auth';

interface WorkspaceContextType {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  error: string | null;
  selectWorkspace: (wsOrId: Workspace | string) => void;
  refreshWorkspaces: () => Promise<void>;
  isOwner: boolean;
  canEdit: boolean;
}

const WorkspaceContext = createContext<WorkspaceContextType | undefined>(
  undefined,
);

const STORAGE_KEY = 'worksphere_active_workspace_id';

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<Workspace | null>(
    null,
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      setWorkspaces([]);
      setCurrentWorkspace(null);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);
      const data = await workspacesApi.getWorkspaces();
      const list = Array.isArray(data) ? data : [];
      setWorkspaces(list);

      // Restore active workspace from localStorage or pick the first one
      const savedId =
        typeof window !== 'undefined'
          ? localStorage.getItem(STORAGE_KEY)
          : null;

      const matching = list.find((ws) => ws.id === savedId);
      if (matching) {
        setCurrentWorkspace(matching);
      } else if (list.length > 0 && list[0]) {
        const first = list[0];
        setCurrentWorkspace(first);
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, first.id);
        }
      } else {
        setCurrentWorkspace(null);
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load accessible workspaces';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!authLoading) {
      fetchWorkspaces();
    }
  }, [authLoading, fetchWorkspaces]);

  const selectWorkspace = useCallback(
    (wsOrId: Workspace | string) => {
      const targetId = typeof wsOrId === 'string' ? wsOrId : wsOrId.id;
      const found = workspaces.find((w) => w.id === targetId);

      if (found) {
        setCurrentWorkspace(found);
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, found.id);
        }
      } else if (typeof wsOrId !== 'string') {
        setCurrentWorkspace(wsOrId);
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, wsOrId.id);
        }
      }
    },
    [workspaces],
  );

  const isOwner = useMemo(
    () => currentWorkspace?.userRole === 'OWNER',
    [currentWorkspace],
  );

  const canEdit = useMemo(
    () =>
      currentWorkspace?.userRole === 'OWNER' ||
      currentWorkspace?.userRole === 'ADMIN',
    [currentWorkspace],
  );

  const value = useMemo(
    () => ({
      workspaces,
      currentWorkspace,
      isLoading,
      error,
      selectWorkspace,
      refreshWorkspaces: fetchWorkspaces,
      isOwner,
      canEdit,
    }),
    [
      workspaces,
      currentWorkspace,
      isLoading,
      error,
      selectWorkspace,
      fetchWorkspaces,
      isOwner,
      canEdit,
    ],
  );

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) {
    throw new Error('useWorkspace must be used within a WorkspaceProvider');
  }
  return context;
}
