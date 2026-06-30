// ============================================================
// app/api/lampiran/[id]/route.ts
// DELETE /api/lampiran/:id  → hapus 1 lampiran + trash dari Drive
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession } from '@/lib/auth/session';

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { success: false, message: 'ID lampiran wajib diisi.' },
        { status: 400 }
      );
    }

    const data = await callGAS('lampiran.delete', { id });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    const message = String(err);
    const status = message.includes('tidak ditemukan') ? 404 : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
