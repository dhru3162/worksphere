import type { CookieOptions, Response } from 'express';

export const GOOGLE_STATE_COOKIE = 'worksphereGoogleState';
export const GITHUB_STATE_COOKIE = 'worksphereGitHubState';
export const SESSION_HINT_COOKIE = 'worksphereSession';

export const getRefreshTokenCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

export const getSessionHintCookieOptions = (): CookieOptions => ({
  httpOnly: false,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

/**
 * Sets both the HttpOnly refreshToken cookie and a non-sensitive boolean
 * session hint cookie so the frontend knows whether a session exists
 * without triggering unnecessary 401 refresh calls.
 */
export const setSessionCookies = (res: Response, refreshToken: string): void => {
  res.cookie('refreshToken', refreshToken, getRefreshTokenCookieOptions());
  res.cookie(SESSION_HINT_COOKIE, '1', getSessionHintCookieOptions());
};

/**
 * Clears both the HttpOnly refreshToken cookie and the session hint cookie.
 */
export const clearSessionCookies = (res: Response): void => {
  res.clearCookie('refreshToken', { path: '/' });
  res.clearCookie(SESSION_HINT_COOKIE, { path: '/' });
};

export const getGoogleStateCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api/v1/auth/google',
  maxAge: 5 * 60 * 1000,
});

export const getGitHubStateCookieOptions = (): CookieOptions => ({
  ...getGoogleStateCookieOptions(),
  path: '/api/v1/auth/github',
});
