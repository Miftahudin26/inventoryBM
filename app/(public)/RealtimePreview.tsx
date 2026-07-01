"use client";

import { useEffect, useState } from "react";

interface PublicStats {
  totalSparepart: number;
  sedangDicatBatch: number;
  siapJual: number;
  stokKritis: number;
  latestActive: {
    nama_sparepart: string;
    kode_barang: string;
    warna_cat: string;
    jumlah: number;
    tanggal_mulai: string;
  } | null;
}

export default function RealtimePreview() {
  const [stats, setStats] = useState<PublicStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [estimatedProgress, setEstimatedProgress] = useState(70);

  const fetchStats = async () => {
    try {
      const res = await fetch("/api/public-stats");
      if (!res.ok) throw new Error("HTTP error");
      const json = await res.json();
      if (json.success && json.data) {
        setStats(json.data);
      }
    } catch (err) {
      console.error("Gagal memperbarui stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
    // Polling setiap 15 detik
    const interval = setInterval(fetchStats, 15000);
    return () => clearInterval(interval);
  }, []);

  // Estimasi persentase progres pengecatan aktif secara dinamis
  useEffect(() => {
    if (!stats || !stats.latestActive) return;

    const calculateProgress = () => {
      const start = new Date(stats.latestActive!.tanggal_mulai).getTime();
      const now = Date.now();
      const elapsed = now - start;
      const targetDuration = 3 * 60 * 60 * 1000; // Estimasi durasi 3 jam

      // Hitung progres, batasi di kisaran 10% - 95% agar tampak berjalan
      const progress = Math.min(95, Math.max(10, Math.floor((elapsed / targetDuration) * 100)));
      setEstimatedProgress(progress);
    };

    calculateProgress();
    const progressInterval = setInterval(calculateProgress, 30000);
    return () => clearInterval(progressInterval);
  }, [stats]);

  // Menggunakan data mock/permintaan awal sebagai fallback awal sebelum data berhasil di-load
  const displayStats = stats || {
    totalSparepart: 1248,
    sedangDicatBatch: 45,
    siapJual: 980,
    stokKritis: 2,
    latestActive: {
      nama_sparepart: "MSN-081 (Piston King)",
      kode_barang: "MSN-081",
      warna_cat: "Hitam Doff",
      jumlah: 10,
      tanggal_mulai: new Date().toISOString(),
    },
  };

  const activeProgress = stats ? estimatedProgress : 70;

  return (
    <div className="bg-white border border-[#E2E0D9] p-5 shadow-lg rounded-none relative overflow-hidden status-strip-warning">
      {/* Header card preview */}
      <div className="flex items-center justify-between pb-4 border-b border-[#E2E0D9] mb-4">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 bg-primary-industrial animate-pulse"></span>
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-slate-500">Gudang Monitoring</span>
        </div>
        <span className="px-2 py-0.5 border border-accent-industrial text-accent-industrial font-mono text-[9px] font-bold uppercase flex items-center gap-1 select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-accent-industrial animate-ping"></span>
          Aktif (Online)
        </span>
      </div>

      {/* Dashboard Stats */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <div className="bg-bg-industrial p-3 border border-[#E2E0D9] status-strip-neutral relative">
          <div className="text-[9px] font-mono font-bold text-slate-500 uppercase">Total Sparepart</div>
          <div className={`font-mono font-bold text-lg text-ink-industrial mt-1 transition-all ${loading && !stats ? "opacity-50" : ""}`}>
            {displayStats.totalSparepart.toLocaleString()} Pcs
          </div>
        </div>
        <div className="bg-bg-industrial p-3 border border-[#E2E0D9] status-strip-warning relative">
          <div className="text-[9px] font-mono font-bold text-slate-500 uppercase">Sedang Dicat</div>
          <div className={`font-mono font-bold text-lg text-primary-industrial mt-1 transition-all ${loading && !stats ? "opacity-50" : ""}`}>
            {displayStats.sedangDicatBatch} Batch
          </div>
        </div>
        <div className="bg-bg-industrial p-3 border border-[#E2E0D9] status-strip-success relative">
          <div className="text-[9px] font-mono font-bold text-slate-500 uppercase">Siap Jual</div>
          <div className={`font-mono font-bold text-lg text-accent-industrial mt-1 transition-all ${loading && !stats ? "opacity-50" : ""}`}>
            {displayStats.siapJual.toLocaleString()} Pcs
          </div>
        </div>
        <div className="bg-bg-industrial p-3 border border-[#E2E0D9] status-strip-alert relative">
          <div className="text-[9px] font-mono font-bold text-slate-500 uppercase">Stok Kritis</div>
          <div className={`font-mono font-bold text-lg text-alert-industrial mt-1 transition-all ${loading && !stats ? "opacity-50" : ""}`}>
            {displayStats.stokKritis} Item
          </div>
        </div>
      </div>

      {/* Active Painting Process Item */}
      {displayStats.latestActive ? (
        <div className="border border-[#E2E0D9] p-3 text-xs bg-bg-industrial/50 transition-all">
          <div className="flex justify-between items-center mb-1">
            <span className="font-mono font-bold text-ink-industrial truncate pr-2" title={displayStats.latestActive.nama_sparepart}>
              {displayStats.latestActive.nama_sparepart}
            </span>
            <span className="text-[10px] font-mono font-bold text-primary-industrial uppercase flex-shrink-0">MOVE</span>
          </div>
          <div className="w-full bg-slate-200 h-1.5 mt-2 overflow-hidden">
            <div
              className="bg-primary-industrial h-1.5 transition-all duration-1000 ease-out"
              style={{ width: `${activeProgress}%` }}
            ></div>
          </div>
          <div className="flex justify-between text-[9px] font-mono text-slate-400 mt-1.5">
            <span className="truncate pr-2">
              Proses: Pengecatan ({displayStats.latestActive.warna_cat})
            </span>
            <span className="flex-shrink-0">{activeProgress}% Selesai</span>
          </div>
        </div>
      ) : (
        <div className="border border-[#E2E0D9] p-3 text-xs bg-bg-industrial/50 text-center text-slate-400 font-mono py-6">
          Tidak ada proses pengecatan aktif
        </div>
      )}

      {/* Industrial grid accent line */}
      <div className="absolute -right-10 -bottom-10 w-24 h-24 border border-dashed border-slate-300 opacity-20 pointer-events-none"></div>
    </div>
  );
}
