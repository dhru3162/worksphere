'use client';

import React, {
  createContext,
  useContext,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import type { Workspace } from '../types/workspace';
import { workspacesApi } from '../lib/api/workspaces';
import { useAuth } from '../hooks/use-auth';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  resetWorkspaceState,
  selectWorkspaceById,
  setCurrentWorkspace,
  setWorkspaceError,
  setWorkspaceLoading,
  setWorkspaces,
} from '../store/slices/workspace-slice';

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
  const dispatch = useAppDispatch();
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const workspaces = useAppSelector((state) => state.workspace.workspaces);
  const currentWorkspace = useAppSelector(
    (state) => state.workspace.currentWorkspace,
  );
  const isLoading = useAppSelector((state) => state.workspace.isLoading);
  const error = useAppSelector((state) => state.workspace.error);

  const fetchWorkspaces = useCallback(async () => {
    if (!isAuthenticated) {
      dispatch(resetWorkspaceState());
      return;
    }

    try {
      dispatch(setWorkspaceLoading(true));
      dispatch(setWorkspaceError(null));
      const data = await workspacesApi.getWorkspaces();
      const list = Array.isArray(data) ? data : [];
      dispatch(setWorkspaces(list));

      // Restore active workspace from localStorage or pick the first one
      const savedId =
        typeof window !== 'undefined'
          ? localStorage.getItem(STORAGE_KEY)
          : null;

      const matching = list.find((ws) => ws.id === savedId);
      if (matching) {
        dispatch(setCurrentWorkspace(matching));
      } else if (list.length > 0 && list[0]) {
        const first = list[0];
        dispatch(setCurrentWorkspace(first));
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, first.id);
        }
      } else {
        dispatch(setCurrentWorkspace(null));
      }
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to load accessible workspaces';
      dispatch(setWorkspaceError(msg));
    } finally {
      dispatch(setWorkspaceLoading(false));
    }
  }, [dispatch, isAuthenticated]);

  useEffect(() => {
    if (!authLoading) {
      fetchWorkspaces();
    }
  }, [authLoading, fetchWorkspaces]);

  // Membership was revoked (or the role changed) while the app was open.
  useEffect(() => {
    const onAccessLost = () => {
      fetchWorkspaces();
    };
    window.addEventListener('worksphere:workspace-access-lost', onAccessLost);
    return () =>
      window.removeEventListener(
        'worksphere:workspace-access-lost',
        onAccessLost,
      );
  }, [fetchWorkspaces]);

  const selectWorkspace = useCallback(
    (wsOrId: Workspace | string) => {
      const targetId = typeof wsOrId === 'string' ? wsOrId : wsOrId.id;
      const found = workspaces.find((w) => w.id === targetId);

      if (found) {
        dispatch(selectWorkspaceById(found.id));
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, found.id);
        }
      } else if (typeof wsOrId !== 'string') {
        dispatch(setCurrentWorkspace(wsOrId));
        if (typeof window !== 'undefined') {
          localStorage.setItem(STORAGE_KEY, wsOrId.id);
        }
      }
    },
    [dispatch, workspaces],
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
