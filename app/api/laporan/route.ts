// app/api/laporan/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'laporan', 'can_view')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'summary';
    const from = searchParams.get('from') || undefined;
    const to = searchParams.get('to') || undefined;

    const actionMap: Record<string, string> = {
      summary: 'laporan.summary',
      barangMasuk: 'laporan.barangMasuk',
      barangKeluar: 'laporan.barangKeluar',
      stokBarang: 'laporan.stokBarang',
    };

    const action = actionMap[type];
    if (!action) {
      return NextResponse.json({ success: false, message: 'type tidak valid.' }, { status: 400 });
    }

    const data = await callGAS(action, { from, to });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

// POST: Export laporan ke Excel/PDF
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'laporan', 'can_export')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak: tidak punya hak export.' }, { status: 403 });
  }
  try {
    const body = await request.json();
    const data = await callGAS('laporan.export', body);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
