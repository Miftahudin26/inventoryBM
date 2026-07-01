// app/api/admin/check-integrity/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession } from '@/lib/auth/session';

export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  // Ensure only admins can access this tool
  if (session.role_id !== 'role-001' && session.role_name?.toLowerCase() !== 'admin') {
    return NextResponse.json({ success: false, message: 'Forbidden: Admin only.' }, { status: 403 });
  }

  try {
    const data = await callGAS('admin.checkIntegrity', {});
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}
