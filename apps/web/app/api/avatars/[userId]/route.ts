import { NextRequest, NextResponse } from 'next/server';

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ userId: string }> }
) {
  const { userId } = await context.params;

  if (!userId) {
    return new NextResponse('User ID is required', { status: 400 });
  }

  // Forward authorization credentials (Bearer token or cookies) to backend
  const authHeader = request.headers.get('authorization');
  const cookieHeader = request.headers.get('cookie');

  const headers: Record<string, string> = {};
  if (authHeader) headers['authorization'] = authHeader;
  if (cookieHeader) headers['cookie'] = cookieHeader;

  try {
    const backendRes = await fetch(`${API_BASE_URL}/users/${userId}/avatar`, {
      method: 'GET',
      headers,
      cache: 'no-store',
    });

    if (!backendRes.ok) {
      return new NextResponse(null, { status: backendRes.status });
    }

    const contentType =
      backendRes.headers.get('content-type') || 'image/png';
    const cacheControl =
      backendRes.headers.get('cache-control') ||
      'private, max-age=86400, stale-while-revalidate=3600';

    return new NextResponse(backendRes.body, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': cacheControl,
      },
    });
  } catch (error) {
    return new NextResponse('Failed to load avatar', { status: 502 });
  }
}
