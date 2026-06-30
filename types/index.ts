// ============================================================
// types/index.ts - TypeScript interfaces sesuai ERD
// ============================================================

// --------------- MASTER ---------------

export interface Role {
  id: string;
  nama_role: string;
  deskripsi?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Menu {
  id: string;
  nama_menu: string;
  slug: string;
  icon?: string | null;
  urutan: number;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  role_id: string;
  menu_id: string;
  menu_slug: string;
  menu_nama: string;
  menu_urutan: number;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_export: boolean;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  nama: string;
  username: string;
  role_id: string;
  role_name?: string;
  status: 'aktif' | 'nonaktif';
  last_login?: string | null;
  created_at: string;
  updated_at: string;
  // password_hash tidak pernah dikirim ke frontend
}

export interface Kategori {
  id: string;
  nama_kategori: string;
  created_at: string;
  updated_at: string;
}

export interface Sparepart {
  id: string;
  kode_barang: string;
  nama_sparepart: string;
  kategori_id: string;
  nama_kategori?: string;
  satuan: string;
  harga_beli: number;
  harga_jual: number;
  stok_total: number;
  stok_belum_dicat: number;
  stok_sedang_dicat: number;
  stok_siap_jual: number;
  foto_drive_url?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  nama_supplier: string;
  kontak?: string | null;
  created_at: string;
  updated_at: string;
}

export interface Pelanggan {
  id: string;
  nama_pelanggan: string;
  kontak?: string | null;
  created_at: string;
  updated_at: string;
}

// --------------- TRANSAKSI ---------------

export interface BarangMasuk {
  id: string;
  sparepart_id: string;
  supplier_id: string;
  user_id: string;
  tanggal_masuk: string;
  jumlah: number;
  harga_beli_unit: number;
  total_harga: number;
  keterangan?: string | null;
  // Join fields
  nama_sparepart?: string;
  kode_barang?: string;
  nama_supplier?: string;
  nama_user?: string;
  created_at: string;
  updated_at: string;
}

export type PengecatanStatus = 'Belum Dicat' | 'Sedang Diproses' | 'Sudah Dicat';

export interface ProsesPengecatan {
  id: string;
  sparepart_id: string;
  user_id: string;
  jumlah: number;
  warna_cat: string;
  status: PengecatanStatus;
  tanggal_mulai: string;
  tanggal_selesai?: string | null;
  keterangan?: string | null;
  // Join fields
  nama_sparepart?: string;
  kode_barang?: string;
  nama_user?: string;
  created_at: string;
  updated_at: string;
}

export interface BarangKeluar {
  id: string;
  sparepart_id: string;
  pelanggan_id: string;
  user_id: string;
  tanggal_keluar: string;
  jumlah: number;
  harga_jual_unit: number;
  total_harga: number;
  keterangan?: string | null;
  // Join fields
  nama_sparepart?: string;
  kode_barang?: string;
  nama_pelanggan?: string;
  nama_user?: string;
  created_at: string;
  updated_at: string;
}

// --------------- SESSION / AUTH ---------------

export interface SessionPayload {
  id: string;
  nama: string;
  username: string;
  role_id: string;
  role_name: string;
  status: string;
  permissions: Permission[];
  iat?: number;
  exp?: number;
}

// --------------- DASHBOARD ---------------

export interface DashboardSummary {
  total_sparepart: number;
  total_barang_masuk_hari_ini: number;
  nilai_barang_masuk_hari_ini: number;
  total_penjualan_hari_ini: number;
  nilai_penjualan_hari_ini: number;
  stok_rendah_count: number;
  total_stok: number;
  total_siap_jual: number;
  total_sedang_dicat: number;
  total_belum_dicat: number;
}

export interface StatusPengecatan {
  belum_dicat: number;
  sedang_diproses: number;
  sudah_dicat: number;
}

export interface StokPerKategori {
  nama_kategori: string;
  stok_total: number;
  stok_siap_jual: number;
  jumlah_item: number;
}

// --------------- LAPORAN ---------------

export interface LaporanSummary {
  from: string | null;
  to: string | null;
  total_pembelian: number;
  total_penjualan: number;
  laba_kotor: number;
  jumlah_transaksi_masuk: number;
  jumlah_transaksi_keluar: number;
}

// --------------- LAMPIRAN (v2) ---------------

export type LampiranRefType = 'barang_masuk' | 'pengecatan' | 'barang_keluar' | 'sparepart';

export interface Lampiran {
  id: string;
  ref_type: LampiranRefType;
  ref_id: string;
  file_id: string;
  file_url: string;
  file_name: string;
  mime_type: string;
  ukuran_bytes: number | null;
  keterangan: string | null;
  uploaded_by: string;
  nama_uploader?: string;
  created_at: string;
  // Tidak ada updated_at: lampiran bersifat immutable
}

/**
 * Payload untuk upload lampiran dari frontend ke Next.js API.
 * Dikirim sebagai JSON (bukan multipart/form-data).
 */
export interface LampiranUploadPayload {
  ref_type: LampiranRefType;
  ref_id: string;
  base64: string;        // konten file dalam base64 string
  file_name: string;     // nama file asli (misal: "nota.jpg")
  mime_type: string;     // MIME type file
  ukuran_bytes?: number; // ukuran file dalam bytes
  keterangan?: string;   // deskripsi lampiran (opsional)
}

// --------------- API RESPONSE ---------------

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string | null;
}
