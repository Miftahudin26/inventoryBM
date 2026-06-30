// app/api/sparepart/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'stok-barang', 'can_edit')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    const body = await request.json();
    const data = await callGAS('sparepart.update', { id, ...body });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'stok-barang', 'can_delete')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    const data = await callGAS('sparepart.delete', { id });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
