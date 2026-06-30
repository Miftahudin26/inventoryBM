// ============================================================
// lib/auth/session.ts - Helper baca session dari cookie
// ============================================================

import { cookies } from 'next/headers';
import { type NextRequest } from 'next/server';
import { verifyJWT, COOKIE_NAME } from './jwt';
import type { SessionPayload } from '@/types';

/**
 * Ambil dan verifikasi session dari cookie.
 * Digunakan di API Routes (server-side).
 * @returns SessionPayload atau null jika tidak ada/invalid
 */
export async function getSession(): Promise<SessionPayload | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifyJWT(token);
  } catch {
    return null;
  }
}

/**
 * Ambil session dari NextRequest (untuk middleware).
 */
export async function getSessionFromRequest(
  request: NextRequest
): Promise<SessionPayload | null> {
  try {
    const token = request.cookies.get(COOKIE_NAME)?.value;
    if (!token) return null;
    return await verifyJWT(token);
  } catch {
    return null;
  }
}

/**
 * Cek apakah user punya permission tertentu pada menu tertentu.
 */
export function hasPermission(
  session: SessionPayload,
  menuSlug: string,
  action: 'can_view' | 'can_create' | 'can_edit' | 'can_delete' | 'can_export'
): boolean {
  const perm = session.permissions?.find((p) => p.menu_slug === menuSlug);
  return perm ? !!perm[action] : false;
}
