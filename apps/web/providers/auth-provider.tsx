'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient, setAccessToken } from '../lib/api-client';
import type { User, AuthResponseData } from '../types/auth';
import { notify } from '../components/ui/toast-provider';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  forgotPassword: (email: string) => Promise<string>;
  resetPassword: (token: string, newPassword: string) => Promise<string>;
  refreshSession: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const refreshSession = async (): Promise<boolean> => {
    try {
      const data = await apiClient<AuthResponseData>('/auth/refresh', {
        method: 'POST',
        skipAuth: true,
      });
      setAccessToken(data.accessToken);
      setUser(data.user);
      return true;
    } catch {
      setAccessToken(null);
      setUser(null);
      return false;
    }
  };

  useEffect(() => {
    // Attempt silent session recovery via HttpOnly refresh cookie on app boot
    refreshSession().finally(() => {
      setIsLoading(false);
    });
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
      setUser(null);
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
      setUser(null);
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

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
        logoutAll,
        forgotPassword,
        resetPassword,
        refreshSession,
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
