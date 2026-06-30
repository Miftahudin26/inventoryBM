// app/api/users/route.ts - List & Create Users
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';
import type { User } from '@/types';

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'manajemen-user', 'can_view')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const data = await callGAS<User[]>('users.list');
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'manajemen-user', 'can_create')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const { nama, username, password, role_id, status } = body;

    if (!password) {
      return NextResponse.json({ success: false, message: 'Password wajib diisi.' }, { status: 400 });
    }

    // Hash password di Next.js dengan bcrypt
    const password_hash = await bcrypt.hash(password, 10);
    const data = await callGAS<User>('users.create', {
      nama, username, password_hash, role_id, status,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
