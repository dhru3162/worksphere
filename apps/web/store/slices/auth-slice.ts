import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { User } from '../../types/auth';

export interface AuthState {
  user: User | null;
  isLoading: boolean;
  isServerReachable: boolean;
}

const initialState: AuthState = {
  user: null,
  isLoading: true,
  isServerReachable: true,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setUser(state, action: PayloadAction<User | null>) {
      state.user = action.payload;
    },
    updateUserFields(state, action: PayloadAction<Partial<User>>) {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    setAuthLoading(state, action: PayloadAction<boolean>) {
      state.isLoading = action.payload;
    },
    setServerReachable(state, action: PayloadAction<boolean>) {
      state.isServerReachable = action.payload;
    },
    clearAuthState(state) {
      state.user = null;
    },
  },
});

export const {
  setUser,
  updateUserFields,
  setAuthLoading,
  setServerReachable,
  clearAuthState,
} = authSlice.actions;

export default authSlice.reducer;
