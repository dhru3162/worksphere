import type { CookieOptions } from 'express';

export const GOOGLE_STATE_COOKIE = 'worksphereGoogleState';
export const GITHUB_STATE_COOKIE = 'worksphereGitHubState';

export const getRefreshTokenCookieOptions = (): CookieOptions => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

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
