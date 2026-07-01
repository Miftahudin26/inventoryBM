"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatRupiah, formatDate } from "@/lib/utils/format";
import type {
  DashboardSummary,
  Sparepart,
  StatusPengecatan,
  RecentActivityItem,
  DashboardPendingQueue,
} from "@/types";
import LucideIcon from "@/components/ui/LucideIcon";

// ── Konfigurasi badge per movement_type ──────────────────────────────────────
const MOVEMENT_CONFIG: Record<
  string,
  { color: string; bg: string; border: string; icon: string }
> = {
  IN:            { color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200", icon: "PackagePlus" },
  MOVE:          { color: "text-orange-600",  bg: "bg-orange-50",   border: "border-orange-200",  icon: "Paintbrush" },
  OUT:           { color: "text-blue-700",    bg: "bg-blue-50",     border: "border-blue-200",    icon: "PackageMinus" },
  IN_ROLLBACK:   { color: "text-slate-500",   bg: "bg-slate-50",    border: "border-slate-200",   icon: "Undo2" },
  MOVE_ROLLBACK: { color: "text-slate-500",   bg: "bg-slate-50",    border: "border-slate-200",   icon: "Undo2" },
  OUT_ROLLBACK:  { color: "text-slate-500",   bg: "bg-slate-50",    border: "border-slate-200",   icon: "Undo2" },
};

// ── Quick Action config ───────────────────────────────────────────────────────
const QUICK_ACTIONS = [
  { label: "Barang Masuk",    href: "/barang-masuk",   icon: "PackagePlus",  color: "text-emerald-700", bg: "bg-emerald-50",  border: "border-emerald-200" },
  { label: "Barang Keluar",   href: "/barang-keluar",  icon: "PackageMinus", color: "text-blue-700",    bg: "bg-blue-50",     border: "border-blue-200" },
  { label: "Pengecatan",      href: "/pengecatan",     icon: "Paintbrush",   color: "text-orange-600",  bg: "bg-orange-50",   border: "border-orange-200" },
  { label: "Master Barang",   href: "/stok-barang",    icon: "Package",      color: "text-slate-600",   bg: "bg-slate-50",    border: "border-slate-200" },
];

// ── Skeleton helpers ──────────────────────────────────────────────────────────
function SkeletonCard({ h = "h-28" }: { h?: string }) {
  return <div className={`${h} bg-slate-100 rounded-sm animate-pulse`} />;
}

// ── Relative time helper ──────────────────────────────────────────────────────
function relativeTime(dateStr: string): string {
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  const diff = Math.floor((Date.now() - d.getTime()) / 1000);
  if (diff < 60)    return `${diff} dtk lalu`;
  if (diff < 3600)  return `${Math.floor(diff / 60)} mnt lalu`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
  return `${Math.floor(diff / 86400)} hr lalu`;
}

// ─────────────────────────────────────────────────────────────────────────────
export default function DashboardPage() {
  const [summary,       setSummary]       = useState<DashboardSummary | null>(null);
  const [paintStatus,   setPaintStatus]   = useState<StatusPengecatan | null>(null);
  const [lowStock,      setLowStock]      = useState<Sparepart[]>([]);
  const [recentActivity, setRecentActivity] = useState<RecentActivityItem[]>([]);
  const [pendingQueue,  setPendingQueue]  = useState<DashboardPendingQueue | null>(null);
  const [loading,       setLoading]       = useState(true);
  const [error,         setError]         = useState<string | null>(null);

  useEffect(() => {
    async function fetchDashboardData() {
      try {
        setLoading(true);
        setError(null);

        const [summaryRes, paintRes, lowStockRes, activityRes, pendingRes] =
          await Promise.all([
            fetch("/api/dashboard?type=summary").then((r) => r.json()),
            fetch("/api/dashboard?type=statusPengecatan").then((r) => r.json()),
            fetch("/api/dashboard?type=stokRendah").then((r) => r.json()),
            fetch("/api/dashboard?type=recentActivity").then((r) => r.json()),
            fetch("/api/dashboard?type=pendingQueue").then((r) => r.json()),
          ]);

        if (summaryRes.success)  setSummary(summaryRes.data);
        if (paintRes.success)    setPaintStatus(paintRes.data);
        if (lowStockRes.success) setLowStock(lowStockRes.data || []);
        if (activityRes.success) setRecentActivity(activityRes.data || []);
        if (pendingRes.success)  setPendingQueue(pendingRes.data);
      } catch (err) {
        setError("Gagal memuat data dashboard. Pastikan server terhubung.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchDashboardData();
  }, []);

  if (error) {
    return (
      <div className="p-5 bg-white border border-[#E2E0D9] text-center space-y-4 rounded-sm">
        <span className="text-3xl">⚠️</span>
        <p className="font-mono text-xs font-bold uppercase tracking-wider text-primary-industrial">
          {error}
        </p>
        <button
          onClick={() => window.location.reload()}
          className="border border-[#E2E0D9] hover:bg-slate-100 font-mono font-bold text-xs uppercase px-4 py-2 cursor-pointer"
        >
          Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-24 lg:pb-0">

      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div>
        <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
          Operational Dashboard
        </h1>
        <p className="text-xs text-slate-500 font-medium mt-0.5">
          Pusat monitoring &amp; kontrol operasional harian inventori sparepart
        </p>
      </div>

      {/* ── Critical Alert ───────────────────────────────────────────────── */}
      {!loading && summary && summary.stok_rendah_count > 0 && (
        <div className="border-l-4 border-primary-industrial bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm border border-y-[#E2E0D9] border-r-[#E2E0D9]">
          <div>
            <p className="font-display font-black text-xs uppercase tracking-wide text-primary-industrial">
              ⚠️ Peringatan: Stok Kritis!
            </p>
            <p className="text-xs text-slate-600 mt-1">
              Ada{" "}
              <strong>{summary.stok_rendah_count}</strong> item sparepart dengan
              jumlah stok di bawah ambang batas minimal.
            </p>
          </div>
          <Link
            href="/stok-barang?filter=stok_kritis"
            className="shrink-0 border border-primary-industrial bg-primary-industrial text-white hover:bg-orange-800 text-xs font-mono font-bold uppercase px-4 py-2.5 transition-all text-center"
            style={{ minHeight: "44px", minWidth: "120px" }}
          >
            Tinjau Detail
          </Link>
        </div>
      )}

      {/* ── KPI Cards ────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
        {/* Total Model */}
        <div className="bg-white border border-[#E2E0D9] p-4 flex flex-col justify-between rounded-sm shadow-sm">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
            Total Model
          </span>
          {loading ? (
            <SkeletonCard h="h-10" />
          ) : (
            <>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display font-black text-2xl md:text-3xl text-ink-industrial">
                  {summary?.total_sparepart || 0}
                </span>
                <span className="text-[10px] text-slate-500 font-mono">ITEM</span>
              </div>
              <span className="text-[10px] font-mono text-slate-500 mt-2">
                Stok Fisik: {summary?.total_stok || 0} pcs
              </span>
            </>
          )}
        </div>

        {/* Ready Stock */}
        <div className="bg-white border border-[#E2E0D9] p-4 flex flex-col justify-between rounded-sm shadow-sm status-strip-success">
          <span className="text-[10px] font-mono font-bold text-accent-industrial uppercase tracking-wider">
            Siap Jual
          </span>
          {loading ? (
            <SkeletonCard h="h-10" />
          ) : (
            <>
              <div className="mt-2 flex items-baseline gap-1">
                <span className="font-display font-black text-2xl md:text-3xl text-accent-industrial">
                  {summary?.total_siap_jual || 0}
                </span>
                <span className="text-[10px] text-accent-industrial font-mono">PCS</span>
              </div>
              <div className="w-full bg-slate-100 h-1.5 mt-3">
                <div
                  className="bg-accent-industrial h-full transition-all"
                  style={{
                    width: `${
                      summary?.total_stok
                        ? Math.min((summary.total_siap_jual / summary.total_stok) * 100, 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </>
          )}
        </div>

        {/* Pembelian Hari Ini */}
        <div className="bg-white border border-[#E2E0D9] p-4 flex flex-col justify-between rounded-sm shadow-sm">
          <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider">
            Faktur Masuk Hari Ini
          </span>
          {loading ? (
            <SkeletonCard h="h-10" />
          ) : (
            <>
              <div className="mt-2">
                <span className="font-mono font-bold text-sm md:text-base text-ink-industrial truncate block">
                  {formatRupiah(summary?.nilai_barang_masuk_hari_ini || 0)}
                </span>
                <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                  {summary?.total_barang_masuk_hari_ini || 0} Transaksi
                </span>
              </div>
            </>
          )}
        </div>

        {/* Penjualan Hari Ini */}
        <div className="bg-white border border-[#E2E0D9] p-4 flex flex-col justify-between rounded-sm shadow-sm status-strip-warning">
          <span className="text-[10px] font-mono font-bold text-primary-industrial uppercase tracking-wider">
            Penjualan Hari Ini
          </span>
          {loading ? (
            <SkeletonCard h="h-10" />
          ) : (
            <>
              <div className="mt-2">
                <span className="font-mono font-bold text-sm md:text-base text-primary-industrial truncate block">
                  {formatRupiah(summary?.nilai_penjualan_hari_ini || 0)}
                </span>
                <span className="text-[10px] text-slate-500 font-mono mt-0.5 block">
                  {summary?.total_penjualan_hari_ini || 0} Transaksi
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Quick Action ─────────────────────────────────────────────────── */}
      <div>
        <h2 className="font-mono font-bold text-[10px] uppercase tracking-widest text-slate-400 mb-3">
          Quick Action
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {QUICK_ACTIONS.map((action) => (
            <Link
              key={action.href}
              href={action.href}
              className={`flex items-center gap-3 p-4 bg-white border ${action.border} rounded-sm hover:shadow-md transition-all group`}
              style={{ minHeight: "64px" }}
            >
              <span className={`p-2 rounded-sm ${action.bg} ${action.border} border`}>
                <LucideIcon name={action.icon as any} size={16} className={action.color} />
              </span>
              <span className={`font-mono font-bold text-xs uppercase ${action.color} group-hover:underline`}>
                {action.label}
              </span>
              <LucideIcon name="ChevronRight" size={14} className="ml-auto text-slate-300 group-hover:text-slate-500 transition-colors" />
            </Link>
          ))}
        </div>
      </div>

      {/* ── Pending Queue + Proses Pengecatan ───────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

        {/* Pending Queue */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
          <h2 className="font-display font-black text-sm uppercase text-ink-industrial mb-4">
            Antrian Pekerjaan
          </h2>
          {loading ? (
            <div className="space-y-3">
              {[...Array(3)].map((_, i) => <SkeletonCard key={i} h="h-14" />)}
            </div>
          ) : (
            <div className="space-y-3">
              {/* Sedang Diproses */}
              <div className="flex items-center justify-between p-3 bg-orange-50 border border-orange-200 rounded-sm">
                <div className="flex items-center gap-2">
                  <LucideIcon name="Paintbrush" size={14} className="text-orange-600" />
                  <span className="text-xs font-mono font-bold text-orange-700 uppercase">Sedang Dicat</span>
                </div>
                <span className="font-display font-black text-xl text-orange-600">
                  {pendingQueue?.pengecatan_proses ?? 0}
                  <span className="text-[9px] font-mono font-normal text-orange-400 ml-1">batch</span>
                </span>
              </div>
              {/* Siap Keluar */}
              <div className="flex items-center justify-between p-3 bg-emerald-50 border border-emerald-200 rounded-sm">
                <div className="flex items-center gap-2">
                  <LucideIcon name="CheckCircle2" size={14} className="text-emerald-600" />
                  <span className="text-xs font-mono font-bold text-emerald-700 uppercase">Siap Dijual</span>
                </div>
                <span className="font-display font-black text-xl text-emerald-600">
                  {pendingQueue?.pengecatan_ready ?? 0}
                  <span className="text-[9px] font-mono font-normal text-emerald-400 ml-1">batch</span>
                </span>
              </div>
              {/* Belum Dicat */}
              <div className="flex items-center justify-between p-3 bg-slate-50 border border-[#E2E0D9] rounded-sm">
                <div className="flex items-center gap-2">
                  <LucideIcon name="Circle" size={14} className="text-slate-400" />
                  <span className="text-xs font-mono font-bold text-slate-500 uppercase">Belum Dicat</span>
                </div>
                <span className="font-display font-black text-xl text-slate-600">
                  {pendingQueue?.stok_belum_dicat ?? 0}
                  <span className="text-[9px] font-mono font-normal text-slate-400 ml-1">pcs</span>
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Proses Pengecatan — status pipeline */}
        <div className="bg-white border border-[#E2E0D9] p-5 md:col-span-2 rounded-sm shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="font-display font-black text-sm uppercase text-ink-industrial">
                Pipeline Pengecatan
              </h2>
              <p className="text-xs text-slate-500 font-medium">Status batch pengerjaan aktif</p>
            </div>
            <Link
              href="/pengecatan"
              className="text-xs font-mono font-bold text-primary-industrial hover:underline flex items-center gap-1"
            >
              Kelola <LucideIcon name="ArrowRight" size={12} />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-3 gap-3">
              {[...Array(3)].map((_, i) => <SkeletonCard key={i} h="h-24" />)}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3">
              {/* Belum Dicat */}
              <div className="bg-slate-50 p-4 border border-[#E2E0D9] rounded-sm text-center">
                <div className="w-8 h-8 rounded-full bg-slate-200 mx-auto flex items-center justify-center mb-2">
                  <LucideIcon name="Circle" size={16} className="text-slate-500" />
                </div>
                <p className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wider">Belum Dicat</p>
                <p className="font-display font-black text-2xl text-slate-700 mt-1">
                  {summary?.total_belum_dicat || 0}
                </p>
                <p className="text-[9px] font-mono text-slate-400 mt-0.5">pcs</p>
              </div>

              {/* Sedang Diproses */}
              <div className="bg-orange-50 p-4 border border-orange-100 rounded-sm text-center">
                <div className="w-8 h-8 rounded-full bg-orange-100 mx-auto flex items-center justify-center mb-2">
                  <LucideIcon name="Loader2" size={16} className="text-orange-500 animate-spin" />
                </div>
                <p className="text-[9px] font-mono font-bold text-orange-600 uppercase tracking-wider">Proses</p>
                <p className="font-display font-black text-2xl text-orange-600 mt-1">
                  {paintStatus?.sedang_dicat || 0}
                </p>
                <p className="text-[9px] font-mono text-orange-400 mt-0.5">batch</p>
              </div>

              {/* Siap Jual */}
              <div className="bg-emerald-50 p-4 border border-emerald-100 rounded-sm text-center">
                <div className="w-8 h-8 rounded-full bg-emerald-100 mx-auto flex items-center justify-center mb-2">
                  <LucideIcon name="CheckCircle2" size={16} className="text-emerald-600" />
                </div>
                <p className="text-[9px] font-mono font-bold text-emerald-600 uppercase tracking-wider">Siap Jual</p>
                <p className="font-display font-black text-2xl text-emerald-600 mt-1">
                  {paintStatus?.siap_dijual || 0}
                </p>
                <p className="text-[9px] font-mono text-emerald-400 mt-0.5">batch</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Recent Activity + Stok Kritis ───────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">

        {/* Recent Activity — col span 2 */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-black text-sm uppercase text-ink-industrial">
              Aktivitas Terbaru
            </h2>
            <span className="text-[10px] font-mono text-slate-400 uppercase">
              {recentActivity.length} entri
            </span>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[...Array(5)].map((_, i) => <SkeletonCard key={i} h="h-12" />)}
            </div>
          ) : recentActivity.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono italic text-center py-8">
              Belum ada aktivitas inventory.
            </p>
          ) : (
            <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
              {recentActivity.map((item) => {
                const cfg = MOVEMENT_CONFIG[item.movement_type] ?? MOVEMENT_CONFIG["IN"];
                return (
                  <div
                    key={item.id}
                    className={`flex items-center gap-3 p-3 ${cfg.bg} border ${cfg.border} rounded-sm`}
                  >
                    {/* Icon */}
                    <span className={`shrink-0 p-1.5 rounded-sm bg-white border ${cfg.border}`}>
                      <LucideIcon name={cfg.icon as any} size={13} className={cfg.color} />
                    </span>

                    {/* Label + Sparepart */}
                    <div className="flex-1 min-w-0">
                      <p className={`text-[10px] font-mono font-bold uppercase ${cfg.color}`}>
                        {item.label}
                      </p>
                      <p className="text-xs font-bold text-ink-industrial truncate">
                        {item.nama_sparepart}
                        <span className="text-[9px] font-mono text-slate-400 ml-1 font-normal">
                          [{item.kode_barang}]
                        </span>
                      </p>
                    </div>

                    {/* Qty */}
                    <span className="shrink-0 text-xs font-mono font-bold text-slate-600 text-right">
                      ×{item.qty}
                    </span>

                    {/* Waktu + User */}
                    <div className="shrink-0 text-right hidden sm:block">
                      <p className="text-[10px] font-mono text-slate-400">
                        {relativeTime(item.waktu)}
                      </p>
                      <p className="text-[9px] font-mono text-slate-400 truncate max-w-[80px]">
                        {item.nama_user}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Stok Kritis */}
        <div className="bg-white border border-[#E2E0D9] p-5 flex flex-col rounded-sm shadow-sm">
          <h2 className="font-display font-black text-sm uppercase text-ink-industrial mb-4">
            Stok Kritis ({lowStock.length})
          </h2>

          {loading ? (
            <div className="space-y-2 flex-1">
              {[...Array(4)].map((_, i) => <SkeletonCard key={i} h="h-12" />)}
            </div>
          ) : lowStock.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-6">
              <LucideIcon name="CheckCircle2" size={32} className="text-emerald-400 mb-2" />
              <p className="text-xs text-slate-400 font-mono">
                Semua stok berada di atas batas minimal.
              </p>
            </div>
          ) : (
            <div className="space-y-2 flex-1 max-h-[280px] overflow-y-auto">
              {lowStock.slice(0, 8).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-2.5 bg-slate-50 border border-[#E2E0D9] status-strip-alert rounded-sm"
                >
                  <div className="truncate pr-2">
                    <p className="text-xs font-bold text-ink-industrial truncate">{item.nama_sparepart}</p>
                    <p className="text-[9px] font-mono text-slate-400 uppercase">{item.kode_barang}</p>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold shrink-0 ${
                      item.stok_total === 0 ? "text-red-600" : "text-primary-industrial"
                    }`}
                  >
                    {item.stok_total} pcs
                  </span>
                </div>
              ))}
            </div>
          )}

          <Link
            href="/stok-barang"
            className="w-full text-center mt-4 border border-[#E2E0D9] hover:bg-slate-50 font-mono font-bold py-2.5 text-xs uppercase transition-all flex items-center justify-center gap-1.5"
            style={{ minHeight: "44px" }}
          >
            <LucideIcon name="Package" size={13} />
            Lihat Semua Inventori
          </Link>
        </div>
      </div>

    </div>
  );
}
