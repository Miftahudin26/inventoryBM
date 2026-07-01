// app/api/inventory-log/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  
  // Since inventory log is part of stok-barang view, we check stok-barang permission
  if (!hasPermission(session, 'stok-barang', 'can_view')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const payload: Record<string, string> = {};
    if (searchParams.get('sparepart_id')) payload.sparepart_id = searchParams.get('sparepart_id')!;
    if (searchParams.get('movement_type')) payload.movement_type = searchParams.get('movement_type')!;
    if (searchParams.get('from')) payload.from = searchParams.get('from')!;
    if (searchParams.get('to')) payload.to = searchParams.get('to')!;

    const data = await callGAS('inventoryLog.list', payload);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
