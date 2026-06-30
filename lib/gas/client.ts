// ============================================================
// lib/gas/client.ts - Helper fetch ke GAS endpoint
// ============================================================
// Digunakan HANYA dari server-side (API Routes).
// Tidak pernah dipanggil dari client/browser.
// ============================================================

import type { GASResponse } from './types';

const GAS_WEB_APP_URL = process.env.GAS_WEB_APP_URL;
const GAS_API_SECRET = process.env.GAS_API_SECRET;

/**
 * Kirim request ke Google Apps Script Web App.
 * @param action - nama action GAS (misal: "barangMasuk.list")
 * @param payload - data yang dikirim ke GAS (opsional)
 * @returns data dari GAS
 * @throws Error jika request gagal atau GAS mengembalikan success: false
 */
export async function callGAS<T = unknown>(
  action: string,
  payload?: Record<string, unknown>
): Promise<T> {
  if (!GAS_WEB_APP_URL) {
    throw new Error('GAS_WEB_APP_URL belum dikonfigurasi di environment variables.');
  }
  if (!GAS_API_SECRET) {
    throw new Error('GAS_API_SECRET belum dikonfigurasi di environment variables.');
  }

  const body = {
    secret: GAS_API_SECRET,
    action,
    payload: payload ?? {},
  };

  let response: Response;
  try {
    response = await fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      // GAS redirect saat follow=true, jadi kita perlu follow redirect
      redirect: 'follow',
    });
  } catch (err) {
    throw new Error(
      `Gagal menghubungi GAS endpoint: ${err instanceof Error ? err.message : String(err)}`
    );
  }

  if (!response.ok) {
    throw new Error(`GAS mengembalikan HTTP ${response.status}: ${response.statusText}`);
  }

  let json: GASResponse<T>;
  try {
    json = await response.json();
  } catch {
    throw new Error('GAS mengembalikan response yang bukan JSON valid.');
  }

  if (!json.success) {
    throw new Error(json.message ?? 'GAS mengembalikan error tanpa pesan.');
  }

  return json.data as T;
}
