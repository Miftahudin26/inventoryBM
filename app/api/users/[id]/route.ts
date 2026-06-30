// app/api/users/[id]/route.ts - Update & Delete User
import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'manajemen-user', 'can_edit')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    const body = await request.json();
    const { password, ...rest } = body;

    const payload: Record<string, unknown> = { id, ...rest };

    // Hash password baru jika diberikan
    if (password) {
      payload.password_hash = await bcrypt.hash(password, 10);
    }

    const data = await callGAS('users.update', payload);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'manajemen-user', 'can_delete')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    // Cegah hapus diri sendiri
    if (id === session.id) {
      return NextResponse.json(
        { success: false, message: 'Tidak bisa menghapus akun sendiri.' },
        { status: 400 }
      );
    }
    const data = await callGAS('users.delete', { id });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
