// ============================================================
// lib/auth/jwt.ts - JWT Sign & Verify dengan jose
// ============================================================

import { SignJWT, jwtVerify, type JWTPayload } from 'jose';
import type { SessionPayload } from '@/types';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET ?? 'fallback-dev-secret-change-in-production'
);

const COOKIE_NAME = 'session';
const SESSION_DURATION = '8h'; // sesi berlaku 8 jam

export { COOKIE_NAME, SESSION_DURATION };

/**
 * Generate JWT token dari payload session user.
 */
export async function signJWT(payload: Omit<SessionPayload, 'iat' | 'exp'>): Promise<string> {
  return new SignJWT(payload as JWTPayload)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .sign(JWT_SECRET);
}

/**
 * Verifikasi dan decode JWT token.
 * @throws Error jika token tidak valid atau expired
 */
export async function verifyJWT(token: string): Promise<SessionPayload> {
  const { payload } = await jwtVerify(token, JWT_SECRET);
  return payload as unknown as SessionPayload;
}
