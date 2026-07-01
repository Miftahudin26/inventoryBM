// ============================================================
// app/api/lampiran/route.ts
// GET  ?ref_type=barang_masuk&ref_id=bm-001   → list lampiran
// POST body: LampiranUploadPayload              → upload 1 file
// ============================================================
import { NextRequest, NextResponse } from 'next/server';
import { callGAS } from '@/lib/gas/client';
import { getSession } from '@/lib/auth/session';
import type { Lampiran, LampiranUploadPayload, LampiranRefType } from '@/types';

const ALLOWED_REF_TYPES: LampiranRefType[] = [
  'barang_masuk', 'pengecatan', 'barang_keluar', 'sparepart',
];
const ALLOWED_MIME_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'application/pdf',
];
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

// ----------------------------------------------------------------
// GET /api/lampiran?ref_type=...&ref_id=...
// ----------------------------------------------------------------
export async function GET(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const ref_type = searchParams.get('ref_type') as LampiranRefType | null;
  const ref_id = searchParams.get('ref_id');

  if (!ref_type || !ref_id) {
    return NextResponse.json(
      { success: false, message: 'Parameter ref_type dan ref_id wajib diisi.' },
      { status: 400 }
    );
  }

  if (!ALLOWED_REF_TYPES.includes(ref_type)) {
    return NextResponse.json(
      { success: false, message: 'ref_type tidak valid.' },
      { status: 400 }
    );
  }

  try {
    const data = await callGAS<Lampiran[]>('lampiran.list', { ref_type, ref_id });
    return NextResponse.json({ success: true, data });
  } catch (err) {
    return NextResponse.json({ success: false, message: String(err) }, { status: 500 });
  }
}

// ----------------------------------------------------------------
// POST /api/lampiran — Upload 1 file
// ----------------------------------------------------------------
export async function POST(request: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  let body: LampiranUploadPayload;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { success: false, message: 'Body request tidak valid (bukan JSON).' },
      { status: 400 }
    );
  }

  const { ref_type, ref_id, base64, file_name, mime_type, ukuran_bytes, keterangan, attachment_stage } = body;

  // --- Validasi di Next.js sebelum dikirim ke GAS ---
  if (!ref_type || !ref_id || !base64 || !file_name || !mime_type) {
    return NextResponse.json(
      { success: false, message: 'Field ref_type, ref_id, base64, file_name, dan mime_type wajib diisi.' },
      { status: 400 }
    );
  }

  if (!ALLOWED_REF_TYPES.includes(ref_type as LampiranRefType)) {
    return NextResponse.json(
      { success: false, message: 'ref_type tidak valid.' },
      { status: 400 }
    );
  }

  if (!ALLOWED_MIME_TYPES.includes(mime_type)) {
    return NextResponse.json(
      {
        success: false,
        message: `Tipe file "${mime_type}" tidak diizinkan. Format yang diterima: ${ALLOWED_MIME_TYPES.join(', ')}.`,
      },
      { status: 400 }
    );
  }

  if (ukuran_bytes && ukuran_bytes > MAX_SIZE_BYTES) {
    return NextResponse.json(
      {
        success: false,
        message: `Ukuran file melebihi batas 5 MB. Ukuran: ${(ukuran_bytes / 1024 / 1024).toFixed(2)} MB.`,
      },
      { status: 400 }
    );
  }

  // Validasi base64 tidak kosong (minimal sanity check)
  if (base64.length < 10) {
    return NextResponse.json(
      { success: false, message: 'Data file (base64) tidak valid atau kosong.' },
      { status: 400 }
    );
  }

  try {
    const data = await callGAS<Lampiran>('lampiran.upload', {
      ref_type,
      ref_id,
      base64,
      file_name,
      mime_type,
      ukuran_bytes: ukuran_bytes ?? null,
      keterangan: keterangan ?? null,
      attachment_stage: attachment_stage ?? null,
      uploaded_by: session.id,
    });
    return NextResponse.json({ success: true, data }, { status: 201 });
  } catch (err) {
    const message = String(err);
    const status = message.includes('tidak ditemukan') ? 404
      : message.includes('Batas maksimal') ? 409
      : message.includes('Ukuran file') ? 413
      : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
