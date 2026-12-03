import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Workspace } from '../../types/workspace';

export interface WorkspaceState {
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;
  isLoading: boolean;
  error: string | null;
}

const initialState: WorkspaceState = {
  workspaces: [],
  currentWorkspace: null,
  isLoading: true,
  error: null,
};

const workspaceSlice = createSlice({
  name: 'workspace',
  initialState,
  reducers: {
    setWorkspaces(state, action: PayloadAction<Workspace[]>) {
      state.workspaces = action.payload;
    },
    setCurrentWorkspace(state, action: PayloadAction<Workspace | null>) {
      state.currentWorkspace = action.payload;
    },
    selectWorkspaceById(state, action: PayloadAction<string>) {
      const found = state.workspaces.find((w) => w.id === action.payload);
      if (found) {
        state.currentWorkspace = found;
      }
    },
    setWorkspaceLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setWorkspaceError(state, action: PayloadAction<string | null>) {
      state.error = action.payload;
    },
    resetWorkspaceState(state) {
      state.workspaces = [];
      state.currentWorkspace = null;
      state.isLoading = false;
      state.error = null;
    },
  },
});

export const {
  setWorkspaces,
  setCurrentWorkspace,
  selectWorkspaceById,
  setWorkspaceLoading,
  setWorkspaceError,
  resetWorkspaceState,
} = workspaceSlice.actions;

export default workspaceSlice.reducer;
