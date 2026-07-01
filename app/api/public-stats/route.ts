import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import type { DashboardSummary, StatusPengecatan, ProsesPengecatan } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const [summary, statusPengecatan, activeList] = await Promise.all([
      callGAS<DashboardSummary>('dashboard.summary'),
      callGAS<StatusPengecatan>('dashboard.statusPengecatan'),
      callGAS<ProsesPengecatan[]>('pengecatan.list', { status: 'PROCESSING' }),
    ]);

    const latestActive = activeList && activeList.length > 0 ? {
      nama_sparepart: activeList[0].nama_sparepart || '-',
      kode_barang: activeList[0].kode_barang || '-',
      warna_cat: activeList[0].warna_cat || '-',
      jumlah: activeList[0].jumlah || 0,
      tanggal_mulai: activeList[0].tanggal_mulai,
    } : null;

    return NextResponse.json({
      success: true,
      data: {
        totalSparepart: summary.total_stok ?? 0,
        sedangDicatBatch: statusPengecatan.sedang_dicat ?? 0,
        siapJual: summary.total_siap_jual ?? 0,
        stokKritis: summary.stok_rendah_count ?? 0,
        latestActive,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, message: 'Gagal mengambil statistik realtime.' },
      { status: 500 }
    );
  }
}
