// ============================================================
// middleware.ts - Proteksi route + validasi session JWT (Next.js 16 Middleware)
// ============================================================

import { NextResponse, type NextRequest } from 'next/server';
import { getSessionFromRequest } from '@/lib/auth/session';
import { COOKIE_NAME } from '@/lib/auth/jwt';

// Route publik (bebas diakses tanpa login)
const PUBLIC_PAGES = ['/', '/login'];
const PUBLIC_API_ROUTES = ['/api/auth/login', '/api/public-stats'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // 1. Lewatkan static files, favicon, dan image optimization
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return NextResponse.next();
  }

  // 2. Cek apakah ini rute API publik
  const isPublicApi = PUBLIC_API_ROUTES.some((route) => pathname.startsWith(route));
  if (isPublicApi) return NextResponse.next();

  // 3. Ambil data sesi
  const session = await getSessionFromRequest(request);

  // 4. Jika user sudah login dan membuka halaman '/login', redirect ke '/dashboard'
  if (session && pathname === '/login') {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  // 5. Cek jika rute adalah halaman publik
  const isPublicPage = PUBLIC_PAGES.includes(pathname);
  if (isPublicPage) return NextResponse.next();

  // 6. Proteksi Rute Privat (Bila Sesi Tidak Valid)
  if (!session) {
    // Jika rute halaman privat (bukan API), lakukan redirect ke login
    if (!pathname.startsWith('/api/')) {
      const loginUrl = new URL('/login', request.url);
      loginUrl.searchParams.set('from', pathname);
      
      const hasCookie = request.cookies.has(COOKIE_NAME);
      if (hasCookie) {
        loginUrl.searchParams.set('error', 'session_expired');
      }

      const response = NextResponse.redirect(loginUrl);

      // Bersihkan cookie expired agar tidak terus mendeteksi status expired secara berulang
      if (hasCookie) {
        response.cookies.set(COOKIE_NAME, '', {
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production',
          sameSite: 'lax',
          path: '/',
          maxAge: 0,
        });
      }
      return response;
    }

    // Jika rute API privat, kembalikan respon JSON 401
    return NextResponse.json(
      { success: false, message: 'Unauthorized: sesi tidak valid atau sudah berakhir.' },
      { status: 401 }
    );
  }

  // 7. Sesi Valid: Teruskan request dengan user info di header (untuk API routes)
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
