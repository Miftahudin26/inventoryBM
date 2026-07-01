import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const kategoriId = searchParams.get('kategori_id');
    if (!kategoriId) {
      return NextResponse.json({ success: false, message: 'kategori_id wajib diisi' }, { status: 400 });
    }

    const data = await callGAS<string>('sparepart.nextCodePreview', { kategori_id: kategoriId });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
