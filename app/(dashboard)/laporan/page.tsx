"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area,
  PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer,
} from "recharts";
import { formatRupiah, formatDate } from "@/lib/utils/format";
import type {
  LaporanKPI,
  BarangMasuk,
  BarangKeluar,
  TrendDataPoint,
  TopSparepartItem,
  TopSupplierItem,
  KomposisiKategoriItem,
  InventoryValueSummary,
} from "@/types";
import LucideIcon from "@/components/ui/LucideIcon";
import Swal from "sweetalert2";

// ── Palet warna chart ──────────────────────────────────────────────────────
const CHART_COLORS = {
  pembelian: "#64748b",   // slate-500
  penjualan: "#f97316",   // orange-500
  primary:   "#f97316",
  secondary: "#10b981",
  accent:    "#3b82f6",
};
const PIE_PALETTE = ["#f97316","#10b981","#3b82f6","#8b5cf6","#f59e0b","#ec4899","#06b6d4"];

// ── Quick filter presets ────────────────────────────────────────────────────
type QuickFilter = "today" | "7d" | "30d" | "month" | "year" | "custom";

function getPresetRange(preset: QuickFilter): { from: string; to: string } {
  const today = new Date();
  const fmt = (d: Date) => d.toISOString().split("T")[0];
  const ago = (n: number) => {
    const d = new Date(today);
    d.setDate(d.getDate() - n);
    return d;
  };
  switch (preset) {
    case "today":
      return { from: fmt(today), to: fmt(today) };
    case "7d":
      return { from: fmt(ago(6)), to: fmt(today) };
    case "30d":
      return { from: fmt(ago(29)), to: fmt(today) };
    case "month": {
      const f = new Date(today.getFullYear(), today.getMonth(), 1);
      return { from: fmt(f), to: fmt(today) };
    }
    case "year": {
      const f = new Date(today.getFullYear(), 0, 1);
      return { from: fmt(f), to: fmt(today) };
    }
    default:
      return { from: fmt(ago(29)), to: fmt(today) };
  }
}

const QUICK_FILTER_OPTIONS: { key: QuickFilter; label: string }[] = [
  { key: "today", label: "Hari Ini" },
  { key: "7d",    label: "7 Hari" },
  { key: "30d",   label: "30 Hari" },
  { key: "month", label: "Bulan Ini" },
  { key: "year",  label: "Tahun Ini" },
  { key: "custom",label: "Kustom" },
];

// ── Tabel sorting & pagination helpers ─────────────────────────────────────
type SortDir = "asc" | "desc" | null;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function sortData<T extends object>(data: T[], key: string, dir: SortDir): T[] {
  if (!key || !dir) return data;
  return [...data].sort((a, b) => {
    const av = (a as any)[key] ?? "";
    const bv = (b as any)[key] ?? "";
    const cmp =
      typeof av === "number" && typeof bv === "number"
        ? av - bv
        : String(av).localeCompare(String(bv));
    return dir === "asc" ? cmp : -cmp;
  });
}

// ── Tooltip format Rupiah ───────────────────────────────────────────────────
function RupiahTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-[#E2E0D9] shadow-lg p-3 text-xs font-mono rounded-sm">
      <p className="font-bold text-slate-500 mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.name} style={{ color: p.color }}>
          {p.name}: {formatRupiah(p.value)}
        </p>
      ))}
    </div>
  );
}

// ── Section header ─────────────────────────────────────────────────────────
function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div className="mb-4">
      <h2 className="font-display font-black text-sm uppercase text-ink-industrial">{title}</h2>
      {subtitle && <p className="text-[10px] text-slate-400 font-mono mt-0.5">{subtitle}</p>}
    </div>
  );
}

// ── Sort header button ─────────────────────────────────────────────────────
function SortTh({
  label, colKey, sortKey, sortDir, onSort,
}: {
  label: string; colKey: string; sortKey: string; sortDir: SortDir;
  onSort: (k: string) => void;
}) {
  const active = sortKey === colKey;
  return (
    <th
      className="py-2.5 cursor-pointer select-none hover:text-ink-industrial transition-colors group"
      onClick={() => onSort(colKey)}
    >
      <span className="flex items-center gap-1">
        {label}
        <span className={`transition-opacity ${active ? "opacity-100" : "opacity-0 group-hover:opacity-40"}`}>
          {active && sortDir === "asc" ? "↑" : "↓"}
        </span>
      </span>
    </th>
  );
}

const PAGE_SIZE = 10;

// ─────────────────────────────────────────────────────────────────────────────
export default function LaporanPage() {
  // Filter state
  const [quickFilter, setQuickFilter] = useState<QuickFilter>("30d");
  const [from, setFrom] = useState(() => getPresetRange("30d").from);
  const [to,   setTo]   = useState(() => getPresetRange("30d").to);

  // Data state
  const [kpi,         setKpi]         = useState<LaporanKPI | null>(null);
  const [trend,       setTrend]       = useState<TrendDataPoint[]>([]);
  const [topSP,       setTopSP]       = useState<TopSparepartItem[]>([]);
  const [topSup,      setTopSup]      = useState<TopSupplierItem[]>([]);
  const [komposisi,   setKomposisi]   = useState<KomposisiKategoriItem[]>([]);
  const [invValue,    setInvValue]    = useState<InventoryValueSummary | null>(null);
  const [incoming,    setIncoming]    = useState<BarangMasuk[]>([]);
  const [outgoing,    setOutgoing]    = useState<BarangKeluar[]>([]);

  // UI state
  const [loading,     setLoading]     = useState(true);
  const [error,       setError]       = useState<string | null>(null);
  const [exporting,   setExporting]   = useState<string | null>(null);

  // Table state — Barang Masuk
  const [bmSortKey,   setBmSortKey]   = useState("tanggal_masuk");
  const [bmSortDir,   setBmSortDir]   = useState<SortDir>("desc");
  const [bmPage,      setBmPage]      = useState(1);

  // Table state — Barang Keluar
  const [bkSortKey,   setBkSortKey]   = useState("tanggal_keluar");
  const [bkSortDir,   setBkSortDir]   = useState<SortDir>("desc");
  const [bkPage,      setBkPage]      = useState(1);

  // ── Handlers ──────────────────────────────────────────────────────────────
  const applyQuickFilter = useCallback((preset: QuickFilter) => {
    setQuickFilter(preset);
    if (preset !== "custom") {
      const range = getPresetRange(preset);
      setFrom(range.from);
      setTo(range.to);
    }
  }, []);

  const handleSort = (
    key: string,
    curKey: string, curDir: SortDir,
    setKey: (k: string) => void, setDir: (d: SortDir) => void,
    setPage: (p: number) => void,
  ) => {
    setPage(1);
    if (curKey === key) {
      setDir(curDir === "asc" ? "desc" : "asc");
    } else {
      setKey(key);
      setDir("desc");
    }
  };

  // ── Load data ─────────────────────────────────────────────────────────────
  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setBmPage(1);
      setBkPage(1);

      const q = new URLSearchParams({ from, to });

      const [kpiRes, trendRes, spRes, supRes, komRes, invRes, bmRes, bkRes] =
        await Promise.all([
          fetch(`/api/laporan?type=kpi&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=trendTransaksi&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=topSparepart&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=topSupplier&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=komposisiKategori&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=inventoryValue&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=barangMasuk&${q}`).then((r) => r.json()),
          fetch(`/api/laporan?type=barangKeluar&${q}`).then((r) => r.json()),
        ]);

      if (kpiRes.success)   setKpi(kpiRes.data);
      if (trendRes.success) setTrend(trendRes.data || []);
      if (spRes.success)    setTopSP(spRes.data || []);
      if (supRes.success)   setTopSup(supRes.data || []);
      if (komRes.success)   setKomposisi(komRes.data || []);
      if (invRes.success)   setInvValue(invRes.data);
      if (bmRes.success)    setIncoming(bmRes.data || []);
      if (bkRes.success)    setOutgoing(bkRes.data || []);
    } catch (err) {
      setError("Gagal memuat data laporan. Periksa koneksi server.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [from, to]);

  useEffect(() => { loadData(); }, [loadData]);

  // ── Export ────────────────────────────────────────────────────────────────
  const handleExport = async (formatType: "excel" | "pdf") => {
    try {
      setExporting(formatType);
      
      // Tampilkan toast pemberitahuan mengekspor
      const toast = Swal.mixin({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 3000,
        timerProgressBar: true,
      });
      toast.fire({
        icon: "info",
        title: `Sedang mengekspor laporan ${formatType === "excel" ? "Excel" : "PDF"}...`
      });

      const res = await fetch("/api/laporan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: formatType, from, to }),
      });

      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const errorData = await res.json();
        Swal.fire({
          icon: "error",
          title: "Ekspor Gagal",
          text: errorData.message || "Gagal mengekspor laporan.",
        });
        return;
      }

      // Proses binary download
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      const ext = formatType === "excel" ? "xlsx" : "pdf";
      
      // Nama file yang rapi
      const dateSuffix = (from || "semua") + "_s_d_" + (to || "semua");
      a.download = `Laporan_Inventori_${dateSuffix}.${ext}`;
      
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(blobUrl);

      Swal.fire({
        icon: "success",
        title: "Berhasil",
        text: `Laporan ${formatType === "excel" ? "Excel" : "PDF"} berhasil diunduh!`,
        timer: 1500,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Kesalahan Koneksi",
        text: "Terjadi kesalahan saat menghubungi server.",
      });
    } finally {
      setExporting(null);
    }
  };

  // ── Derived: sorted & paginated tables ────────────────────────────────────
  const sortedBM = useMemo(
    () => sortData(incoming, bmSortKey, bmSortDir),
    [incoming, bmSortKey, bmSortDir],
  );
  const pagedBM = useMemo(
    () => sortedBM.slice((bmPage - 1) * PAGE_SIZE, bmPage * PAGE_SIZE),
    [sortedBM, bmPage],
  );
  const bmTotalPages = Math.ceil(sortedBM.length / PAGE_SIZE);
  const bmTotal = useMemo(() => ({
    qty:   incoming.reduce((s, r) => s + Number(r.jumlah || 0), 0),
    nilai: incoming.reduce((s, r) => s + Number(r.total_harga || 0), 0),
  }), [incoming]);

  const sortedBK = useMemo(
    () => sortData(outgoing, bkSortKey, bkSortDir),
    [outgoing, bkSortKey, bkSortDir],
  );
  const pagedBK = useMemo(
    () => sortedBK.slice((bkPage - 1) * PAGE_SIZE, bkPage * PAGE_SIZE),
    [sortedBK, bkPage],
  );
  const bkTotalPages = Math.ceil(sortedBK.length / PAGE_SIZE);
  const bkTotal = useMemo(() => ({
    qty:   outgoing.reduce((s, r) => s + Number(r.jumlah || 0), 0),
    nilai: outgoing.reduce((s, r) => s + Number(r.total_harga || 0), 0),
  }), [outgoing]);

  // ── KPI config ────────────────────────────────────────────────────────────
  const KPI_CARDS = [
    {
      label: "Total Pembelian",
      value: formatRupiah(kpi?.total_pembelian ?? 0),
      sub: `${kpi?.jumlah_transaksi_masuk ?? 0} faktur masuk`,
      icon: "PackagePlus", color: "text-slate-600", bg: "bg-white",
    },
    {
      label: "Total Penjualan",
      value: formatRupiah(kpi?.total_penjualan ?? 0),
      sub: `${kpi?.jumlah_transaksi_keluar ?? 0} nota keluar`,
      icon: "PackageMinus", color: "text-primary-industrial", bg: "bg-white",
      strip: "status-strip-warning",
    },
    {
      label: "Selisih Arus Kas",
      value: formatRupiah(kpi?.selisih_arus_kas ?? 0),
      sub: "Penjualan − Pembelian *",
      icon: "TrendingUp", color: (kpi?.selisih_arus_kas ?? 0) >= 0 ? "text-emerald-600" : "text-red-600",
      bg: "bg-white", strip: "status-strip-success",
    },
    {
      label: "Nilai Persediaan",
      value: formatRupiah(kpi?.nilai_persediaan ?? 0),
      sub: "Est. Last Purchase Price",
      icon: "Warehouse", color: "text-blue-600", bg: "bg-white",
    },
    {
      label: "Avg / Transaksi",
      value: formatRupiah(kpi?.rata_rata_per_transaksi ?? 0),
      sub: `${(kpi?.jumlah_transaksi_masuk ?? 0) + (kpi?.jumlah_transaksi_keluar ?? 0)} total transaksi`,
      icon: "BarChart2", color: "text-slate-600", bg: "bg-white",
    },
    {
      label: "Supplier Aktif",
      value: String(kpi?.jumlah_supplier_aktif ?? 0),
      sub: "Pada periode ini",
      icon: "Truck", color: "text-slate-600", bg: "bg-white",
    },
    {
      label: "Pelanggan Aktif",
      value: String(kpi?.jumlah_pelanggan_aktif ?? 0),
      sub: "Pada periode ini",
      icon: "Users", color: "text-slate-600", bg: "bg-white",
    },
  ];

  // ── Skeleton helpers ───────────────────────────────────────────────────────
  const Skeleton = ({ h = "h-28", w = "w-full" }: { h?: string; w?: string }) => (
    <div className={`${h} ${w} bg-slate-100 rounded-sm animate-pulse`} />
  );

  // ── Pagination component ───────────────────────────────────────────────────
  function Pagination({
    page, totalPages, total, onPrev, onNext,
  }: {
    page: number; totalPages: number; total: number;
    onPrev: () => void; onNext: () => void;
  }) {
    const start = (page - 1) * PAGE_SIZE + 1;
    const end   = Math.min(page * PAGE_SIZE, total);
    return (
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#E2E0D9]">
        <span className="text-[10px] font-mono text-slate-400">
          {total > 0 ? `${start}–${end} dari ${total}` : "0 data"}
        </span>
        <div className="flex gap-1">
          <button
            onClick={onPrev}
            disabled={page <= 1}
            className="px-3 py-1.5 text-[10px] font-mono font-bold border border-[#E2E0D9] disabled:opacity-30 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
          >
            ← Prev
          </button>
          <button
            onClick={onNext}
            disabled={page >= totalPages}
            className="px-3 py-1.5 text-[10px] font-mono font-bold border border-[#E2E0D9] disabled:opacity-30 hover:bg-slate-50 cursor-pointer disabled:cursor-default"
          >
            Next →
          </button>
        </div>
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 pb-24 lg:pb-0">

      {/* ── Header ────────────────────────────────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Inventory Analytics
          </h1>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Analisis historis, KPI, dan visualisasi performa bisnis inventori sparepart
          </p>
        </div>
        {/* Export — desktop */}
        <div className="hidden sm:flex gap-2">
          <button
            onClick={() => handleExport("excel")}
            disabled={exporting !== null}
            className="bg-white hover:bg-slate-50 border border-[#E2E0D9] text-slate-700 font-mono font-bold py-2.5 px-4 text-xs uppercase transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            style={{ minHeight: "44px" }}
          >
            <LucideIcon name="FileSpreadsheet" size={14} />
            <span>{exporting === "excel" ? "EXPORTING..." : "EXPORT EXCEL"}</span>
          </button>
          <button
            onClick={() => handleExport("pdf")}
            disabled={exporting !== null}
            className="bg-primary-industrial hover:bg-orange-800 text-white font-mono font-bold py-2.5 px-4 text-xs uppercase shadow-md shadow-orange-500/10 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            style={{ minHeight: "44px" }}
          >
            <LucideIcon name="FileText" size={14} />
            <span>{exporting === "pdf" ? "EXPORTING..." : "EXPORT PDF"}</span>
          </button>
        </div>
      </div>

      {/* ── Error State ───────────────────────────────────────────────────── */}
      {error && (
        <div className="bg-red-50 border border-red-200 p-4 rounded-sm flex items-center gap-3">
          <LucideIcon name="AlertCircle" size={16} className="text-red-500 shrink-0" />
          <p className="text-xs font-mono text-red-700">{error}</p>
          <button onClick={loadData} className="ml-auto text-xs font-mono font-bold text-red-700 hover:underline">
            Coba Lagi
          </button>
        </div>
      )}

      {/* ── Quick Filter ─────────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm shadow-sm">
        <div className="flex flex-wrap gap-2 mb-3">
          {QUICK_FILTER_OPTIONS.map((opt) => (
            <button
              key={opt.key}
              onClick={() => applyQuickFilter(opt.key)}
              className={`px-3 py-1.5 text-[10px] font-mono font-bold uppercase rounded-sm border transition-all cursor-pointer ${
                quickFilter === opt.key
                  ? "bg-primary-industrial text-white border-primary-industrial"
                  : "bg-white text-slate-600 border-[#E2E0D9] hover:border-primary-industrial hover:text-primary-industrial"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {/* Date range inputs */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Mulai Tanggal
            </label>
            <input
              type="date" value={from}
              onChange={(e) => { setFrom(e.target.value); setQuickFilter("custom"); }}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
              style={{ minHeight: "40px" }}
            />
          </div>
          <div className="flex-1">
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Hingga Tanggal
            </label>
            <input
              type="date" value={to}
              onChange={(e) => { setTo(e.target.value); setQuickFilter("custom"); }}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
              style={{ minHeight: "40px" }}
            />
          </div>
        </div>
      </div>

      {/* ── KPI Cards ─────────────────────────────────────────────────────── */}
      <div>
        <SectionHeader
          title="KPI Periode"
          subtitle={`${from} hingga ${to}`}
        />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {loading
            ? [...Array(7)].map((_, i) => <Skeleton key={i} h="h-24" />)
            : KPI_CARDS.map((card) => (
                <div
                  key={card.label}
                  className={`${card.bg} border border-[#E2E0D9] p-4 rounded-sm shadow-sm ${card.strip ?? ""}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider leading-tight">
                      {card.label}
                    </span>
                    <LucideIcon name={card.icon as any} size={14} className={`${card.color} opacity-60`} />
                  </div>
                  <p className={`font-mono font-black text-base ${card.color} truncate`}>{card.value}</p>
                  <p className="text-[9px] font-mono text-slate-400 mt-1 uppercase">{card.sub}</p>
                </div>
              ))}
          {/* Disclaimer selisih arus kas */}
          {!loading && (
            <div className="col-span-2 sm:col-span-3 lg:col-span-4">
              <p className="text-[10px] font-mono text-slate-400 italic">
                * Selisih Arus Kas = Total Penjualan − Total Pembelian pada periode ini.
                Ini bukan laba akuntansi. Gross Profit yang benar akan tersedia setelah Inventory Valuation Engine (Sprint 5).
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── Chart Row 1: Bar Pembelian vs Penjualan + Donut Komposisi ───── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Chart 1: Pembelian vs Penjualan — col 3 */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm lg:col-span-3">
          <SectionHeader title="Pembelian vs Penjualan" subtitle="Perbandingan nilai per hari" />
          {loading ? (
            <Skeleton h="h-52" />
          ) : trend.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono italic text-center py-16">Tidak ada data pada periode ini.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={trend} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f0eb" />
                <XAxis
                  dataKey="tanggal"
                  tick={{ fontSize: 9, fontFamily: "monospace" }}
                  tickFormatter={(v) => v.substring(5)} // MM-DD
                />
                <YAxis tick={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}jt`} />
                <Tooltip content={<RupiahTooltip />} />
                <Legend wrapperStyle={{ fontSize: "10px", fontFamily: "monospace" }} />
                <Bar dataKey="pembelian" name="Pembelian" fill={CHART_COLORS.pembelian} radius={[2, 2, 0, 0]} />
                <Bar dataKey="penjualan" name="Penjualan" fill={CHART_COLORS.penjualan} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 2: Komposisi per Kategori — col 2 */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm lg:col-span-2">
          <SectionHeader title="Komposisi Penjualan" subtitle="Per kategori sparepart" />
          {loading ? (
            <Skeleton h="h-52" />
          ) : komposisi.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono italic text-center py-16">Tidak ada data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={komposisi}
                  dataKey="total_nilai"
                  nameKey="nama_kategori"
                  cx="50%" cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={3}
                >
                  {komposisi.map((_, i) => (
                    <Cell key={i} fill={PIE_PALETTE[i % PIE_PALETTE.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v: any, name: any) => [formatRupiah(v), name ?? ""]}
                  contentStyle={{ fontSize: "10px", fontFamily: "monospace" }}
                />
                <Legend
                  iconSize={8}
                  wrapperStyle={{ fontSize: "10px", fontFamily: "monospace" }}
                  formatter={(v, entry: any) => `${v} (${entry.payload?.persen ?? 0}%)`}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Chart 3: Trend Transaksi (Area) ──────────────────────────────── */}
      <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
        <SectionHeader title="Trend Transaksi Harian" subtitle="Akumulasi nilai pembelian dan penjualan" />
        {loading ? (
          <Skeleton h="h-44" />
        ) : trend.length === 0 ? (
          <p className="text-xs text-slate-400 font-mono italic text-center py-12">Tidak ada data pada periode ini.</p>
        ) : (
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={trend} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
              <defs>
                <linearGradient id="gradPembelian" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.pembelian} stopOpacity={0.25} />
                  <stop offset="95%" stopColor={CHART_COLORS.pembelian} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gradPenjualan" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={CHART_COLORS.penjualan} stopOpacity={0.3} />
                  <stop offset="95%" stopColor={CHART_COLORS.penjualan} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f0eb" />
              <XAxis
                dataKey="tanggal"
                tick={{ fontSize: 9, fontFamily: "monospace" }}
                tickFormatter={(v) => v.substring(5)}
              />
              <YAxis tick={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}jt`} />
              <Tooltip content={<RupiahTooltip />} />
              <Legend wrapperStyle={{ fontSize: "10px", fontFamily: "monospace" }} />
              <Area type="monotone" dataKey="pembelian" name="Pembelian"
                stroke={CHART_COLORS.pembelian} fill="url(#gradPembelian)" strokeWidth={2} dot={false} />
              <Area type="monotone" dataKey="penjualan" name="Penjualan"
                stroke={CHART_COLORS.penjualan} fill="url(#gradPenjualan)" strokeWidth={2} dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Chart Row 2: Top Sparepart + Top Supplier ──────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Chart 4: Top Sparepart — Horizontal Bar */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
          <SectionHeader title="Top Sparepart Terlaris" subtitle="Berdasarkan total qty terjual" />
          {loading ? (
            <Skeleton h="h-56" />
          ) : topSP.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono italic text-center py-12">Tidak ada data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={topSP.length * 34 + 20}>
              <BarChart
                data={topSP.slice(0, 8)}
                layout="vertical"
                margin={{ top: 4, right: 40, left: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f0eb" horizontal={false} />
                <XAxis type="number" tick={{ fontSize: 9, fontFamily: "monospace" }} />
                <YAxis
                  type="category"
                  dataKey="nama_sparepart"
                  width={110}
                  tick={{ fontSize: 9, fontFamily: "monospace" }}
                  tickFormatter={(v) => v.length > 14 ? v.substring(0, 14) + "…" : v}
                />
                <Tooltip
                  formatter={(v: any) => [`${v} pcs`, "Qty Terjual"]}
                  contentStyle={{ fontSize: "10px", fontFamily: "monospace" }}
                />
                <Bar dataKey="total_qty" name="Qty Terjual" fill={CHART_COLORS.penjualan} radius={[0, 3, 3, 0]} label={{ position: "right", fontSize: 9, fontFamily: "monospace" }} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Chart 5: Top Supplier — Bar */}
        <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
          <SectionHeader title="Top Supplier" subtitle="Berdasarkan total nilai pembelian" />
          {loading ? (
            <Skeleton h="h-56" />
          ) : topSup.length === 0 ? (
            <p className="text-xs text-slate-400 font-mono italic text-center py-12">Tidak ada data.</p>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={topSup} margin={{ top: 4, right: 8, left: 0, bottom: 24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f0eb" />
                <XAxis
                  dataKey="nama_supplier"
                  tick={{ fontSize: 9, fontFamily: "monospace" }}
                  angle={-15}
                  textAnchor="end"
                  tickFormatter={(v) => v.length > 12 ? v.substring(0, 12) + "…" : v}
                />
                <YAxis tick={{ fontSize: 9, fontFamily: "monospace" }} tickFormatter={(v) => `${(v / 1e6).toFixed(0)}jt`} />
                <Tooltip
                  formatter={(v: any) => [formatRupiah(v), "Total Pembelian"]}
                  contentStyle={{ fontSize: "10px", fontFamily: "monospace" }}
                />
                <Bar dataKey="total_nilai" name="Total Pembelian" fill={CHART_COLORS.pembelian} radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Tabel Barang Masuk ─────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <SectionHeader title="Rincian Barang Masuk" subtitle={`${incoming.length} transaksi`} />
        </div>
        {loading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} h="h-10" />)}</div>
        ) : incoming.length === 0 ? (
          <p className="text-xs text-slate-400 font-mono italic text-center py-8">Tidak ada transaksi.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E0D9] text-slate-400 font-mono font-bold uppercase text-[9px]">
                    <SortTh label="Tanggal"  colKey="tanggal_masuk"  sortKey={bmSortKey} sortDir={bmSortDir} onSort={(k) => handleSort(k, bmSortKey, bmSortDir, setBmSortKey, setBmSortDir, setBmPage)} />
                    <th className="py-2.5">Kode</th>
                    <th className="py-2.5">Sparepart</th>
                    <th className="py-2.5">Supplier</th>
                    <SortTh label="Qty"      colKey="jumlah"         sortKey={bmSortKey} sortDir={bmSortDir} onSort={(k) => handleSort(k, bmSortKey, bmSortDir, setBmSortKey, setBmSortDir, setBmPage)} />
                    <th className="py-2.5 text-right">Harga/Unit</th>
                    <SortTh label="Total"    colKey="total_harga"    sortKey={bmSortKey} sortDir={bmSortDir} onSort={(k) => handleSort(k, bmSortKey, bmSortDir, setBmSortKey, setBmSortDir, setBmPage)} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0D9] font-mono">
                  {pagedBM.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 text-[10px]">{formatDate(item.tanggal_masuk)}</td>
                      <td className="py-2.5 text-[9px] text-slate-400">{item.kode_barang}</td>
                      <td className="py-2.5 font-sans font-bold text-ink-industrial truncate max-w-[120px]">{item.nama_sparepart}</td>
                      <td className="py-2.5 text-[10px] text-slate-500 truncate max-w-[100px]">{item.nama_supplier}</td>
                      <td className="py-2.5 text-center">{item.jumlah}</td>
                      <td className="py-2.5 text-right text-[10px]">{formatRupiah(item.harga_beli_unit)}</td>
                      <td className="py-2.5 text-right font-black text-slate-700">{formatRupiah(item.total_harga)}</td>
                    </tr>
                  ))}
                </tbody>
                {/* Total row */}
                <tfoot>
                  <tr className="border-t-2 border-[#E2E0D9] font-mono font-black text-xs text-ink-industrial bg-slate-50">
                    <td colSpan={4} className="py-2.5 text-[10px] uppercase tracking-wide text-slate-500">Total</td>
                    <td className="py-2.5 text-center">{bmTotal.qty}</td>
                    <td />
                    <td className="py-2.5 text-right">{formatRupiah(bmTotal.nilai)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <Pagination
              page={bmPage} totalPages={bmTotalPages} total={incoming.length}
              onPrev={() => setBmPage((p) => Math.max(1, p - 1))}
              onNext={() => setBmPage((p) => Math.min(bmTotalPages, p + 1))}
            />
          </>
        )}
      </div>

      {/* ── Tabel Barang Keluar ────────────────────────────────────────────── */}
      <div className="bg-white border border-[#E2E0D9] p-5 rounded-sm shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <SectionHeader title="Rincian Barang Keluar" subtitle={`${outgoing.length} transaksi`} />
        </div>
        {loading ? (
          <div className="space-y-2">{[...Array(4)].map((_, i) => <Skeleton key={i} h="h-10" />)}</div>
        ) : outgoing.length === 0 ? (
          <p className="text-xs text-slate-400 font-mono italic text-center py-8">Tidak ada transaksi.</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E2E0D9] text-slate-400 font-mono font-bold uppercase text-[9px]">
                    <SortTh label="Tanggal"  colKey="tanggal_keluar" sortKey={bkSortKey} sortDir={bkSortDir} onSort={(k) => handleSort(k, bkSortKey, bkSortDir, setBkSortKey, setBkSortDir, setBkPage)} />
                    <th className="py-2.5">Kode</th>
                    <th className="py-2.5">Sparepart</th>
                    <th className="py-2.5">Pelanggan</th>
                    <SortTh label="Qty"      colKey="jumlah"         sortKey={bkSortKey} sortDir={bkSortDir} onSort={(k) => handleSort(k, bkSortKey, bkSortDir, setBkSortKey, setBkSortDir, setBkPage)} />
                    <th className="py-2.5 text-right">Harga/Unit</th>
                    <SortTh label="Total"    colKey="total_harga"    sortKey={bkSortKey} sortDir={bkSortDir} onSort={(k) => handleSort(k, bkSortKey, bkSortDir, setBkSortKey, setBkSortDir, setBkPage)} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E0D9] font-mono">
                  {pagedBK.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/50">
                      <td className="py-2.5 text-[10px]">{formatDate(item.tanggal_keluar)}</td>
                      <td className="py-2.5 text-[9px] text-slate-400">{item.kode_barang}</td>
                      <td className="py-2.5 font-sans font-bold text-ink-industrial truncate max-w-[120px]">{item.nama_sparepart}</td>
                      <td className="py-2.5 text-[10px] text-slate-500 truncate max-w-[100px]">{item.nama_pelanggan}</td>
                      <td className="py-2.5 text-center">{item.jumlah}</td>
                      <td className="py-2.5 text-right text-[10px]">{formatRupiah(item.harga_jual_unit)}</td>
                      <td className="py-2.5 text-right font-black text-primary-industrial">{formatRupiah(item.total_harga)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-[#E2E0D9] font-mono font-black text-xs text-ink-industrial bg-slate-50">
                    <td colSpan={4} className="py-2.5 text-[10px] uppercase tracking-wide text-slate-500">Total</td>
                    <td className="py-2.5 text-center">{bkTotal.qty}</td>
                    <td />
                    <td className="py-2.5 text-right text-primary-industrial">{formatRupiah(bkTotal.nilai)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <Pagination
              page={bkPage} totalPages={bkTotalPages} total={outgoing.length}
              onPrev={() => setBkPage((p) => Math.max(1, p - 1))}
              onNext={() => setBkPage((p) => Math.min(bkTotalPages, p + 1))}
            />
          </>
        )}
      </div>

      {/* ── Mobile Export Sticky ──────────────────────────────────────────── */}
      <div className="sm:hidden fixed bottom-[60px] left-0 right-0 z-30 bg-white/90 backdrop-blur-md border-t border-[#E2E0D9] p-3 flex gap-2 shadow-lg">
        <button
          onClick={() => handleExport("excel")} disabled={exporting !== null}
          className="flex-1 bg-white hover:bg-slate-50 border border-[#E2E0D9] text-slate-700 font-mono font-bold py-3 text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          style={{ minHeight: "44px" }}
        >
          <LucideIcon name="FileSpreadsheet" size={14} />
          <span>{exporting === "excel" ? "EXPORT..." : "EXCEL"}</span>
        </button>
        <button
          onClick={() => handleExport("pdf")} disabled={exporting !== null}
          className="flex-1 bg-primary-industrial hover:bg-orange-800 text-white font-mono font-bold py-3 text-xs uppercase shadow-md shadow-orange-500/10 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          style={{ minHeight: "44px" }}
        >
          <LucideIcon name="FileText" size={14} />
          <span>{exporting === "pdf" ? "EXPORT..." : "PDF"}</span>
        </button>
      </div>

    </div>
  );
}
