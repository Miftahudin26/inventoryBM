// ============================================================
// app/api/auth/login/route.ts - Login endpoint
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { callGAS } from '@/lib/gas/client';
import { signJWT, COOKIE_NAME, SESSION_DURATION } from '@/lib/auth/jwt';
import type { SessionPayload, Permission } from '@/types';

interface LoginGASResponse {
  user: {
    id: string;
    nama: string;
    username: string;
    password_hash: string;
    role_id: string;
    role_name: string;
    status: string;
    last_login: string | null;
  };
  permissions: Permission[];
}

export async function POST(request: NextRequest) {
  try {
    const { username, password } = await request.json();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, message: 'Username dan password wajib diisi.' },
        { status: 400 }
      );
    }

    // Ambil data user dari GAS (termasuk password_hash)
    const gasData = await callGAS<LoginGASResponse>('auth.login', { username });

    // Verifikasi password dengan bcrypt di sisi Next.js
    const isValid = await bcrypt.compare(password, gasData.user.password_hash);
    if (!isValid) {
      return NextResponse.json(
        { success: false, message: 'Password salah.' },
        { status: 401 }
      );
    }

    // Update last_login di GAS (fire & forget, tidak perlu await)
    callGAS('auth.updateLastLogin', { id: gasData.user.id }).catch(() => {});

    // Buat session payload (tanpa password_hash)
    const sessionPayload: Omit<SessionPayload, 'iat' | 'exp'> = {
      id: gasData.user.id,
      nama: gasData.user.nama,
      username: gasData.user.username,
      role_id: gasData.user.role_id,
      role_name: gasData.user.role_name,
      status: gasData.user.status,
      permissions: gasData.permissions,
    };

    const token = await signJWT(sessionPayload);

    // Set httpOnly cookie
    const response = NextResponse.json({
      success: true,
      data: {
        id: sessionPayload.id,
        nama: sessionPayload.nama,
        username: sessionPayload.username,
        role_id: sessionPayload.role_id,
        role_name: sessionPayload.role_name,
        permissions: sessionPayload.permissions,
      },
      message: 'Login berhasil.',
    });

    response.cookies.set(COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 8 * 60 * 60, // 8 jam dalam detik
    });

    return response;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Terjadi kesalahan saat login.';
    const status = message.includes('tidak ditemukan') ? 404
      : message.includes('tidak aktif') ? 403
      : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
