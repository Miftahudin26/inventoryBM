// app/api/pengecatan/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession, hasPermission } from '@/lib/auth/session';

// PATCH: Update status pengecatan (Finish Pengecatan)
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'pengecatan', 'can_edit')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    const body = await request.json();
    const data = await callGAS('pengecatan.finish', {
      id,
      ...body,
      user_id: session.id
    });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  if (!hasPermission(session, 'pengecatan', 'can_delete')) {
    return NextResponse.json({ success: false, message: 'Akses ditolak.' }, { status: 403 });
  }
  try {
    const { id } = await params;
    const { searchParams } = new URL(req.url);
    const reason = searchParams.get('reason') || '';
    const data = await callGAS('pengecatan.void', {
      id,
      voided_by: session.id,
      void_reason: reason
    });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
