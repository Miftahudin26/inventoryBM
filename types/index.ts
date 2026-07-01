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
  conversion_qty: number;  // konversi satuan per unit (ex: 1 set = 4 pcs → conversion_qty: 4)
  harga_jual_default: number;
  // [DERIVED/CACHE - diperbarui otomatis oleh backend GAS hasil ringkasan pergerakan log]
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

export interface TransaksiVoidable {
  request_id?: string | null;
  void_status?: 'ACTIVE' | 'VOID';
  voided_at?: string | null;
  voided_by?: string | null;
  void_reason?: string | null;
  nama_voider?: string;
}

export interface BarangMasuk extends TransaksiVoidable {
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

export type PengecatanStatus = 'PROCESSING' | 'READY';

export interface ProsesPengecatan extends TransaksiVoidable {
  id: string;
  sparepart_id: string;
  user_id: string;
  jumlah: number;
  warna_cat: string;
  status: PengecatanStatus;
  tanggal_mulai: string;
  tanggal_selesai?: string | null;
  qty_selesai?: number | null;
  qty_reject?: number;
  keterangan?: string | null;
  // Join fields
  nama_sparepart?: string;
  kode_barang?: string;
  nama_user?: string;
  created_at: string;
  updated_at: string;
}

export interface BarangKeluar extends TransaksiVoidable {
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
  sedang_dicat: number;  // batch PROCESSING aktif
  siap_dijual: number;   // batch READY (selesai dicat)
  belum_dicat: number;   // jumlah sparepart dengan stok_belum_dicat > 0
}

export interface StokPerKategori {
  nama_kategori: string;
  stok_total: number;
  stok_siap_jual: number;
  jumlah_item: number;
}

// Sprint 4: Recent Activity & Pending Queue
export interface RecentActivityItem {
  id: string;
  waktu: string;
  movement_type: 'IN' | 'MOVE' | 'OUT' | 'IN_ROLLBACK' | 'MOVE_ROLLBACK' | 'OUT_ROLLBACK';
  label: string;
  nama_sparepart: string;
  kode_barang: string;
  qty: number;
  nama_user: string;
  ref_type: string;
}

export interface DashboardPendingQueue {
  pengecatan_proses: number;
  pengecatan_ready: number;
  stok_belum_dicat: number;
}

// --------------- LAPORAN ---------------

// Sprint 4: laba_kotor dihapus → diganti selisih_arus_kas
// Gross Profit yang benar akan tersedia di Sprint 5 (Inventory Valuation Engine)
export interface LaporanSummary {
  from: string | null;
  to: string | null;
  total_pembelian: number;
  total_penjualan: number;
  selisih_arus_kas: number;           // bukan laba akuntansi
  jumlah_transaksi_masuk: number;
  jumlah_transaksi_keluar: number;
  rata_rata_per_transaksi: number;    // Sprint 4
  jumlah_supplier_aktif: number;      // Sprint 4
  jumlah_pelanggan_aktif: number;     // Sprint 4
}

export interface LaporanKPI extends LaporanSummary {
  nilai_persediaan: number;           // Last Purchase Price × stok_total
}

// Sprint 4: Data untuk chart & analitik
export interface TrendDataPoint {
  tanggal: string;
  pembelian: number;
  penjualan: number;
}

export interface TopSparepartItem {
  sparepart_id: string;
  nama_sparepart: string;
  kode_barang: string;
  nama_kategori: string;
  total_qty: number;
  total_nilai: number;
}

export interface TopSupplierItem {
  supplier_id: string;
  nama_supplier: string;
  total_transaksi: number;
  total_nilai: number;
}

export interface TopCustomerItem {
  pelanggan_id: string;
  nama_pelanggan: string;
  total_transaksi: number;
  total_nilai: number;
}

export interface KomposisiKategoriItem {
  nama_kategori: string;
  total_nilai: number;
  total_qty: number;
  persen: number;
}

export interface InventoryValueItem {
  sparepart_id: string;
  kode_barang: string;
  nama_sparepart: string;
  nama_kategori: string;
  stok_total: number;
  harga_beli: number;
  nilai_persediaan: number;
}

export interface InventoryValueSummary {
  total_nilai: number;
  item_count: number;
  items: InventoryValueItem[];
  metode: string;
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
  attachment_stage?: string | null;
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
  attachment_stage?: string | null; // stage lampiran (START/FINISH)
}

// --------------- API RESPONSE ---------------

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string | null;
}
