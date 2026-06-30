// ============================================================
// middleware.ts - Proteksi route + validasi session JWT
// ============================================================

import { NextResponse, type NextRequest } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth/session';

// Route yang tidak perlu autentikasi
const PUBLIC_ROUTES = ['/login', '/api/auth/login'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Lewatkan route publik
  const isPublic = PUBLIC_ROUTES.some((route) => pathname.startsWith(route));
  if (isPublic) return NextResponse.next();

  // Lewatkan static files & _next
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // Validasi session
  const session = await getSessionFromRequest(request);

  if (!session) {
    // Redirect ke login jika page request
    if (!pathname.startsWith('/api/')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      return NextResponse.redirect(loginUrl);
    }
    // Return 401 jika API request
    return NextResponse.json(
      { success: false, message: 'Unauthorized: sesi tidak valid atau sudah berakhir.' },
      { status: 401 }
    );
  }

  // Teruskan request dengan user info di header (untuk API routes)
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-user-id', session.id);
  requestHeaders.set('x-user-role', session.role_id);
  requestHeaders.set('x-user-permissions', JSON.stringify(session.permissions ?? []));

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    /*
     * Match semua route KECUALI:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico
     */
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
