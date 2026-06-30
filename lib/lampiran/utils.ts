// ============================================================
// lib/lampiran/utils.ts
// Helper utilitas untuk upload lampiran di sisi frontend (browser).
// ============================================================

export const LAMPIRAN_MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const LAMPIRAN_MAX_PER_RECORD = 5;
export const LAMPIRAN_ALLOWED_MIME = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
] as const;
export type AllowedMime = (typeof LAMPIRAN_ALLOWED_MIME)[number];

/**
 * Konversi File/Blob ke base64 string (tanpa prefix "data:...;base64,").
 * Digunakan sebelum mengirim file ke API route.
 */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      // Hapus prefix "data:<mime>;base64,"
      const base64 = result.split(',')[1];
      if (!base64) {
        reject(new Error('Gagal mengkonversi file ke base64.'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Gagal membaca file.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Validasi file sebelum diupload.
 * @returns error message (string) jika tidak valid, null jika valid
 */
export function validateLampiranFile(file: File): string | null {
  if (!LAMPIRAN_ALLOWED_MIME.includes(file.type as AllowedMime)) {
    return `Tipe file "${file.type}" tidak diizinkan. Format yang diterima: JPEG, PNG, WebP, PDF.`;
  }
  if (file.size > LAMPIRAN_MAX_SIZE_BYTES) {
    return `Ukuran file melebihi batas 5 MB. Ukuran: ${(file.size / 1024 / 1024).toFixed(2)} MB.`;
  }
  if (!file.name || file.name.trim() === '') {
    return 'Nama file tidak valid.';
  }
  return null;
}

/**
 * Format ukuran file ke string yang mudah dibaca.
 * @example formatFileSize(1048576) // "1.00 MB"
 */
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1024 / 1024).toFixed(2) + ' MB';
}

/**
 * Cek apakah URL lampiran adalah gambar berdasarkan mime_type.
 */
export function isImageMime(mime_type: string): boolean {
  return mime_type.startsWith('image/');
}

/**
 * Cek apakah URL lampiran adalah PDF.
 */
export function isPdfMime(mime_type: string): boolean {
  return mime_type === 'application/pdf';
}

/**
 * Upload satu file lampiran ke API route Next.js secara sekuensial.
 * Kembalikan data lampiran yang baru dibuat atau lempar error.
 *
 * @param file      - File yang akan diupload
 * @param ref_type  - Tipe referensi record
 * @param ref_id    - ID record terkait
 * @param keterangan - Deskripsi lampiran (opsional)
 */
export async function uploadSingleLampiran(
  file: File,
  ref_type: string,
  ref_id: string,
  keterangan?: string
) {
  const validationError = validateLampiranFile(file);
  if (validationError) throw new Error(validationError);

  const base64 = await fileToBase64(file);

  const response = await fetch('/api/lampiran', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ref_type,
      ref_id,
      base64,
      file_name: file.name,
      mime_type: file.type,
      ukuran_bytes: file.size,
      keterangan: keterangan || null,
    }),
  });

  const json = await response.json();
  if (!json.success) {
    throw new Error(json.message || 'Upload gagal.');
  }
  return json.data;
}

/**
 * Upload MULTIPLE file secara SEKUENSIAL (bukan paralel) agar tidak
 * membebani GAS dengan request simultan.
 *
 * @param files       - Array file yang akan diupload
 * @param ref_type    - Tipe referensi record
 * @param ref_id      - ID record terkait
 * @param onProgress  - Callback dipanggil setiap 1 file selesai upload
 *                      dengan (index, total, namaFile) sebagai argument
 */
export async function uploadMultipleLampiran(
  files: File[],
  ref_type: string,
  ref_id: string,
  onProgress?: (index: number, total: number, fileName: string) => void
) {
  const results = [];
  const errors: Array<{ file: string; error: string }> = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    try {
      const result = await uploadSingleLampiran(file, ref_type, ref_id);
      results.push(result);
    } catch (err) {
      errors.push({
        file: file.name,
        error: err instanceof Error ? err.message : String(err),
      });
    } finally {
      onProgress?.(i + 1, files.length, file.name);
    }
  }

  return { results, errors };
}
