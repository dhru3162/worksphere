import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const AUTH_ROUTES = new Set([
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
]);

export function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (!AUTH_ROUTES.has(pathname)) {
    return NextResponse.next();
  }

  // Allow OAuth error feedback to render on /login without redirecting
  if (searchParams.has('authError')) {
    return NextResponse.next();
  }

  const hasSession =
    request.cookies.get('worksphereSession')?.value === '1' ||
    request.cookies.has('refreshToken');

  if (hasSession) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/login', '/register', '/forgot-password', '/reset-password'],
};
