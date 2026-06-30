// app/api/barang-keluar/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';
import type { BarangKeluar } from '@/types';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'barang-keluar', 'can_view')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const payload: Record<string, string> = {};
    if (searchParams.get('from')) payload.from = searchParams.get('from')!;
    if (searchParams.get('to')) payload.to = searchParams.get('to')!;
    if (searchParams.get('pelanggan_id')) payload.pelanggan_id = searchParams.get('pelanggan_id')!;
    const data = await callGAS<BarangKeluar[]>('barangKeluar.list', payload);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'barang-keluar', 'can_create')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const data = await callGAS<BarangKeluar>('barangKeluar.create', {
      ...body,
      user_id: session.id,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
