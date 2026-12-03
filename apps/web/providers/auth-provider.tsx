'use client';

import React, { createContext, useContext, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  apiClient,
  hasSessionHint,
  refreshAccessToken,
  setAccessToken,
  ApiError,
} from '../lib/api-client';
import { subscribeServerStatus, getServerOfflineState } from '../lib/server-status';
import type { User, AuthResponseData } from '../types/auth';
import { notify } from '../components/ui/toast-provider';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import {
  clearAuthState,
  setAuthLoading,
  setServerReachable as setServerReachableAction,
  setUser as setUserAction,
  updateUserFields,
} from '../store/slices/auth-slice';
import { resetWorkspaceState } from '../store/slices/workspace-slice';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isServerReachable: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
  resetPassword: (token: string, newPassword: string) => Promise<string>;
  refreshSession: (force?: boolean) => Promise<boolean>;
  refreshProfile: () => Promise<User | null>;
  updateUser: (updatedFields: Partial<User>) => void;
  clearAuth: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const dispatch = useAppDispatch();
  const user = useAppSelector((state) => state.auth.user);
  const isLoading = useAppSelector((state) => state.auth.isLoading);
  const isServerReachable = useAppSelector(
    (state) => state.auth.isServerReachable,
  );
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const sessionRefreshInFlight = useRef<Promise<boolean> | null>(null);
  const router = useRouter();

  const setUser = (nextUser: User | null) => {
    dispatch(setUserAction(nextUser));
  };

  const setIsLoading = (loading: boolean) => {
    dispatch(setAuthLoading(loading));
  };

  const setIsServerReachable = (reachable: boolean) => {
    dispatch(setServerReachableAction(reachable));
  };

  const refreshSession = async (force = false): Promise<boolean> => {
    if (!force && !hasSessionHint()) {
      setAccessToken(null);
      setUser(null);
      return false;
    }

    if (!force && sessionRefreshInFlight.current) {
      return sessionRefreshInFlight.current;
    }

    const run = (async () => {
      try {
        await refreshAccessToken();
        const me = await apiClient<User>('/users/me');
        setUser(me);
        return true;
      } catch (err: unknown) {
        if (err instanceof ApiError && err.statusCode === 401) {
          setAccessToken(null);
          setUser(null);
        }
        return false;
      } finally {
        sessionRefreshInFlight.current = null;
      }
    })();

    sessionRefreshInFlight.current = run;
    return run;
  };

  useEffect(() => {
    let active = true;
    setIsServerReachable(!getServerOfflineState());

    const recoverSession = () => {
      if (!hasSessionHint()) {
        if (active) setIsLoading(false);
        return;
      }

      setIsLoading(true);
      refreshSession().finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });
    };

    const unsubscribeServerStatus = subscribeServerStatus((offline) => {
      setIsServerReachable(!offline);
      // Recover session whenever the server is reachable and we have a session hint but no in-memory user
      if (!offline && !userRef.current) {
        recoverSession();
      }
    });

    const handleSessionExpired = () => {
      setAccessToken(null);
      setUser(null);
    };

    window.addEventListener('worksphere:session-expired', handleSessionExpired);

    return () => {
      active = false;
      unsubscribeServerStatus();
      window.removeEventListener('worksphere:session-expired', handleSessionExpired);
    };
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const data = await apiClient<AuthResponseData>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
        skipAuth: true,
      });

      setAccessToken(data.accessToken);
      setUser(data.user);
      notify.success(`Welcome back, ${data.user.name || 'User'}!`, 'Logged In');
      router.push('/dashboard');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed';
      notify.error(msg, 'Authentication Failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string) => {
    setIsLoading(true);
    try {
      await apiClient<User>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name, email, password }),
        skipAuth: true,
      });

      notify.success(
        'Account created successfully! Please log in.',
        'Registered',
      );
      router.push('/login');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed';
      notify.error(msg, 'Registration Failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await apiClient<{ message: string }>('/auth/logout', {
        method: 'POST',
        skipAuth: true,
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      setAccessToken(null);
      dispatch(clearAuthState());
      dispatch(resetWorkspaceState());
      setIsLoading(false);
      notify.info('You have been logged out.', 'Session Ended');
      router.push('/login');
    }
  };

  const logoutAll = async () => {
    setIsLoading(true);
    try {
      await apiClient<{ message: string }>('/auth/logout-all', {
        method: 'POST',
      });
    } catch {
      // Ignore network errors
    } finally {
      setAccessToken(null);
      dispatch(clearAuthState());
      dispatch(resetWorkspaceState());
      setIsLoading(false);
      notify.info('All active sessions have been revoked.', 'Logged Out All');
      router.push('/login');
    }
  };

  const forgotPassword = async (email: string): Promise<string> => {
    setIsLoading(true);
    try {
      const res = await apiClient<{ message: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
          skipAuth: true,
        },
      );
      notify.success(
        res.message || 'Reset instructions sent.',
        'Check Your Email',
      );
      return res.message;
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Failed to request reset';
      notify.error(msg, 'Request Failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const resetPassword = async (
    token: string,
    newPassword: string,
  ): Promise<string> => {
    setIsLoading(true);
    try {
      const res = await apiClient<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, newPassword }),
        skipAuth: true,
      });
      notify.success(res.message || 'Password reset!', 'Success');
      router.push('/login');
      return res.message;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to reset password';
      notify.error(msg, 'Reset Failed');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const refreshProfile = async (): Promise<User | null> => {
    try {
      const data = await apiClient<User>('/users/me');
      if (userRef.current) {
        dispatch(updateUserFields(data));
      } else {
        dispatch(setUserAction(data));
      }
      return data;
    } catch {
      return null;
    }
  };

  const updateUser = (updatedFields: Partial<User>) => {
    dispatch(updateUserFields(updatedFields));
  };

  const clearAuth = () => {
    setAccessToken(null);
    dispatch(clearAuthState());
    dispatch(resetWorkspaceState());
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        isServerReachable,
        login,
        register,
        logout,
        logoutAll,
        forgotPassword,
        resetPassword,
        refreshSession,
        refreshProfile,
        updateUser,
        clearAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
