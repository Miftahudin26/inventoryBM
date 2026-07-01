// ============================================================
// app/api/lampiran/[id]/route.ts
// DELETE /api/lampiran/:id  → hapus 1 lampiran + trash dari Drive
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession } from '@/lib/auth/session';

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return new NextResponse('Unauthorized', { status: 401 });
  }

  try {
    const { id } = await params;
    if (!id) {
      return new NextResponse('ID lampiran wajib diisi.', { status: 400 });
    }

    // Ambil file dari Google Drive via GAS (returns base64)
    const result = await callGAS<{ base64: string; mimeType: string }>('file.get', { fileId: id });
    if (!result || !result.base64) {
      return new NextResponse('File tidak ditemukan.', { status: 404 });
    }

    const buffer = Buffer.from(result.base64, 'base64');
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': result.mimeType || 'image/jpeg',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (err) {
    console.error('Error fetching file from GAS:', err);
    return new NextResponse('Terjadi kesalahan internal.', { status: 500 });
  }
}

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
