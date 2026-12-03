import { configureStore } from '@reduxjs/toolkit';
import authReducer from './slices/auth-slice';
import workspaceReducer from './slices/workspace-slice';

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      workspace: workspaceReducer,
    },
    devTools: process.env.NODE_ENV !== 'production',
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore['getState']>;
export type AppDispatch = AppStore['dispatch'];
