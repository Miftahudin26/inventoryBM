// app/api/dashboard/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'dashboard', 'can_view')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'summary';

    const actionMap: Record<string, string> = {
      summary: 'dashboard.summary',
      statusPengecatan: 'dashboard.statusPengecatan',
      stokPerKategori: 'dashboard.stokPerKategori',
      barangMasukTerbaru: 'dashboard.barangMasukTerbaru',
      barangKeluarTerbaru: 'dashboard.barangKeluarTerbaru',
      stokRendah: 'dashboard.stokRendah',
      recentActivity: 'dashboard.recentActivity',   // Sprint 4
      pendingQueue: 'dashboard.pendingQueue',        // Sprint 4
    };

    const action = actionMap[type];
    if (!action) {
      return NextResponse.json({ success: false, message: 'type tidak valid.' }, { status: 400 });
    }

    const data = await callGAS(action);
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
