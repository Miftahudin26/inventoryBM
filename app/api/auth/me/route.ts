// app/api/auth/me/route.ts - Ambil data user dari session aktif
import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth/session';

export async function GET() {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { success: false, message: 'Tidak ada sesi aktif.' },
      { status: 401 }
    );
  }
  const { id, nama, username, role_id, role_name, status, permissions } = session;
  return NextResponse.json({
    success: true,
    data: { id, nama, username, role_id, role_name, status, permissions },
  });
}
