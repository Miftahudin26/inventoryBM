"use client";

import { useEffect, useState, useTransition } from "react";
import { formatRupiah, formatDate } from "@/lib/utils/format";
import BottomSheetModal from "@/components/ui/BottomSheetModal";
import type { Sparepart, Kategori } from "@/types";
import LucideIcon from "@/components/ui/LucideIcon";
import { useQuery } from "@/lib/cache/useQuery";
import { useMutation } from "@/lib/cache/useMutation";
import queryClient from "@/lib/cache/queryClient";
import Swal from "sweetalert2";

interface InventoryLog {
  id: string;
  sparepart_id: string;
  movement_type: string;
  from_status: string | null;
  to_status: string | null;
  qty: number;
  ref_type: string;
  ref_id: string;
  stok_belum_before: number;
  stok_sedang_before: number;
  stok_siap_before: number;
  stok_total_before: number;
  stok_belum_after: number;
  stok_sedang_after: number;
  stok_siap_after: number;
  stok_total_after: number;
  created_by: string;
  created_at: string;
  nama_sparepart: string;
  kode_barang: string;
  nama_user: string;
}

export default function StokBarangPage() {
  const [search, setSearch] = useState("");
  const [kategoriId, setKategoriId] = useState("");
  
  // Tabs: "stok" (Master Data) vs "riwayat" (Inventory Log)
  const [activeMainTab, setActiveMainTab] = useState<"stok" | "riwayat">("stok");

  // Log filter states
  const [logSparepartId, setLogSparepartId] = useState("");
  const [logMovementType, setLogMovementType] = useState("");
  const [logFromDate, setLogFromDate] = useState("");
  const [logToDate, setLogToDate] = useState("");

  const sparepartKey = `/api/sparepart?search=${search}&kategori_id=${kategoriId}`;
  const categoryKey = "/api/kategori";
  
  // Construct Inventory Log query key
  const logParams = new URLSearchParams();
  if (logSparepartId) logParams.set("sparepart_id", logSparepartId);
  if (logMovementType) logParams.set("movement_type", logMovementType);
  if (logFromDate) logParams.set("from", logFromDate);
  if (logToDate) logParams.set("to", logToDate);
  const logKey = `/api/inventory-log?${logParams.toString()}`;

  const { data: sparepartsData, loading: spLoading, error: spError } = useQuery<Sparepart[]>(
    sparepartKey,
    () => fetch(sparepartKey).then((res) => res.json()),
    { staleTime: 30 * 1000 }
  );

  const { data: categoriesData, loading: catLoading } = useQuery<Kategori[]>(
    categoryKey,
    () => fetch(categoryKey).then((res) => res.json()),
    { staleTime: 5 * 60 * 1000 }
  );

  // Fetch log only when activeMainTab is "riwayat"
  const { data: logsData, loading: logsLoading } = useQuery<InventoryLog[]>(
    logKey,
    () => fetch(logKey).then((res) => res.json()),
    { 
      staleTime: 10 * 1000,
      enabled: activeMainTab === "riwayat"
    }
  );

  const spareparts = sparepartsData || [];
  const categories = categoriesData || [];
  const logs = logsData || [];
  const loading = spLoading || catLoading;
  const error = spError;

  // Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Sparepart | null>(null);
  const [detailItem, setDetailItem] = useState<Sparepart | null>(null);

  // Lightbox
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [zoomScale, setZoomScale] = useState<number>(1);
  const [kodeBarang, setKodeBarang] = useState("");
  const [namaSparepart, setNamaSparepart] = useState("");
  const [selectedKategoriId, setSelectedKategoriId] = useState("");
  const [conversionQty, setConversionQty] = useState(1);
  const [hargaJualDefault, setHargaJualDefault] = useState("");
  const [fotoBase64, setFotoBase64] = useState<string | null>(null);
  const [fotoFileName, setFotoFileName] = useState<string | null>(null);
  const [fotoMimeType, setFotoMimeType] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const getFileIdFromUrl = (url: string | null | undefined): string | null => {
    if (!url) return null;
    const match = url.match(/(?:id=|\/d\/|src=)([\w-]+)/);
    return match && match[1] ? match[1] : null;
  };

  const getLightboxUrl = (url: string | null | undefined): string => {
    if (!url) return "";
    if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("/")) {
      return url;
    }
    const fileId = getFileIdFromUrl(url);
    return fileId ? `/api/lampiran/${fileId}` : url;
  };

  // Auto-generate kode_barang when category changes in Add mode
  useEffect(() => {
    if (isModalOpen && !editingItem && selectedKategoriId) {
      const fetchNextCode = async () => {
        try {
          const res = await fetch(`/api/sparepart/next-code-preview?kategori_id=${selectedKategoriId}`);
          const json = await res.json();
          if (json.success && json.data) {
            setKodeBarang(json.data);
          }
        } catch (err) {
          console.error("Gagal mengambil kode barang berikutnya:", err);
        }
      };
      fetchNextCode();
    }
  }, [selectedKategoriId, isModalOpen, editingItem]);

  // Mutation untuk Save (Add/Edit)
  const saveMutation = useMutation(
    async (payload: any) => {
      const url = editingItem ? `/api/sparepart/${editingItem.id}` : "/api/sparepart";
      const method = editingItem ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      return res.json();
    },
    {
      offlineSync: true,
      offlineUrl: editingItem ? `/api/sparepart/${editingItem.id}` : "/api/sparepart",
      offlineMethod: editingItem ? "PUT" : "POST",
      offlineMetaDescription: editingItem 
        ? `Mengedit sparepart: ${namaSparepart}` 
        : `Menambah sparepart: ${namaSparepart}`,
      queryKeyToInvalidate: [sparepartKey],
      onMutate: (payload) => {
        const previousData = queryClient.getQueryData<Sparepart[]>(sparepartKey) || [];
        
        queryClient.setQueryData<Sparepart[]>(sparepartKey, (prev = []) => {
          if (editingItem) {
            return prev.map(item => item.id === editingItem.id ? { 
              ...item, 
              ...payload,
              foto_drive_url: payload.foto_base_64 
                ? `data:${payload.foto_mime_type};base64,${payload.foto_base_64}` 
                : item.foto_drive_url
            } : item);
          } else {
            const mockItem: Sparepart = {
              id: `mock-${Date.now()}`,
              kode_barang: payload.kode_barang,
              nama_sparepart: payload.nama_sparepart,
              kategori_id: payload.kategori_id,
              conversion_qty: payload.conversion_qty,
              harga_jual_default: payload.harga_jual_default,
              stok_total: 0,
              stok_belum_dicat: 0,
              stok_sedang_dicat: 0,
              stok_siap_jual: 0,
              nama_kategori: categories.find(c => c.id === payload.kategori_id)?.nama_kategori || '',
              foto_drive_url: fotoBase64 || '',
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
            } as any;
            return [mockItem, ...prev];
          }
        });

        return { previousData, currentKey: sparepartKey };
      },
      onError: (err, variables, context) => {
        if (context) {
          queryClient.setQueryData(context.currentKey, context.previousData);
        }
        Swal.fire({
          icon: "error",
          title: "Gagal Menyimpan",
          text: err.message || "Gagal memproses transaksi.",
        });
      },
      onSuccess: () => {
        setIsModalOpen(false);
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Data sparepart berhasil disimpan!",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    }
  );

  // Mutation untuk Hapus
  const deleteMutation = useMutation(
    async (id: string) => {
      const res = await fetch(`/api/sparepart/${id}`, { method: "DELETE" });
      return res.json();
    },
    {
      offlineSync: true,
      offlineUrl: "/api/sparepart",
      queryKeyToInvalidate: [sparepartKey],
      onMutate: (id) => {
        saveMutation.mutate;
        const currentKey = sparepartKey;
        const previousData = queryClient.getQueryData<Sparepart[]>(currentKey) || [];
        
        queryClient.setQueryData<Sparepart[]>(currentKey, (prev = []) => {
          return prev.filter(item => item.id !== id);
        });

        return { previousData, currentKey };
      },
      onError: (err, variables, context) => {
        if (context) {
          queryClient.setQueryData(context.currentKey, context.previousData);
        }
        Swal.fire({
          icon: "error",
          title: "Gagal Menghapus",
          text: err.message || "Gagal menghapus sparepart.",
        });
      },
      onSuccess: () => {
        Swal.fire({
          icon: "success",
          title: "Dihapus",
          text: "Sparepart berhasil dihapus.",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    }
  );

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      Swal.fire({
        icon: "warning",
        title: "Perhatian",
        text: "Ukuran file maksimal 5 MB.",
      });
      return;
    }

    setFotoFileName(file.name);
    setFotoMimeType(file.type);

    const reader = new FileReader();
    reader.onloadend = () => {
      setFotoBase64(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenAddModal = () => {
    setEditingItem(null);
    setKodeBarang("");
    setNamaSparepart("");
    setSelectedKategoriId(categories[0]?.id || "");
    setConversionQty(1);
    setHargaJualDefault("");
    setFotoBase64(null);
    setFotoFileName(null);
    setFotoMimeType(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (item: Sparepart) => {
    setEditingItem(item);
    setKodeBarang(item.kode_barang);
    setNamaSparepart(item.nama_sparepart);
    setSelectedKategoriId(item.kategori_id);
    setConversionQty(Number(item.conversion_qty) || 1);
    setHargaJualDefault(String(item.harga_jual_default));
    setFotoBase64(null);
    setFotoFileName(null);
    setFotoMimeType(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodeBarang || !namaSparepart || !selectedKategoriId || !hargaJualDefault) {
      Swal.fire({
        icon: "warning",
        title: "Perhatian",
        text: "Harap lengkapi field wajib.",
      });
      return;
    }

    const payload: Record<string, unknown> = {
      kode_barang: kodeBarang,
      nama_sparepart: namaSparepart,
      kategori_id: selectedKategoriId,
      conversion_qty: conversionQty,
      harga_jual_default: Number(hargaJualDefault),
    };

    if (fotoBase64) {
      const pureBase64 = fotoBase64.split(",")[1] || fotoBase64;
      payload.foto_base64 = pureBase64;
      payload.foto_file_name = fotoFileName || "foto_sparepart.jpg";
      payload.foto_mime_type = fotoMimeType || "image/jpeg";
    }

    try {
      await saveMutation.mutate(payload);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: "Hapus Sparepart?",
      text: "Apakah Anda yakin ingin menghapus sparepart ini?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus!",
      cancelButtonText: "Batal",
      confirmButtonColor: "#D33",
    });

    if (!result.isConfirmed) return;

    try {
      await deleteMutation.mutate(id);
    } catch (err) {
      console.error(err);
    }
  };

  const getMovementLabel = (type: string) => {
    switch (type) {
      case "IN": return "Barang Masuk";
      case "MOVE": return "Mulai Cat";
      case "OUT": return "Barang Keluar";
      case "IN_ROLLBACK": return "Masuk (Dibatalkan)";
      case "MOVE_ROLLBACK": return "Cat (Dibatalkan)";
      case "OUT_ROLLBACK": return "Keluar (Dibatalkan)";
      default: return type;
    }
  };

  const getMovementBadgeClass = (type: string) => {
    if (type.includes("ROLLBACK")) {
      return "bg-red-50 border-red-200 text-[#B91C1C]";
    }
    switch (type) {
      case "IN": return "bg-blue-50 border-blue-200 text-blue-600";
      case "MOVE": return "bg-orange-50 border-orange-200 text-primary-industrial";
      case "OUT": return "bg-emerald-50 border-emerald-200 text-accent-industrial";
      default: return "bg-slate-50 border-slate-200 text-slate-500";
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Master Barang
          </h1>
          <p className="text-xs text-slate-500 font-medium">Manajemen katalog data master sparepart</p>
        </div>

        {activeMainTab === "stok" && (
          <button
            onClick={handleOpenAddModal}
            className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-5 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
            style={{ minHeight: "44px" }}
          >
            <span>➕</span>
            <span>Tambah Sparepart</span>
          </button>
        )}
      </div>

      {/* Main Module Tabs (Toggle Stok vs Riwayat) */}
      <div className="flex border-b border-[#E2E0D9]">
        <button
          onClick={() => setActiveMainTab("stok")}
          className={`px-5 py-3 text-xs font-mono font-bold uppercase border-b-2 tracking-wider transition-all cursor-pointer ${
            activeMainTab === "stok"
              ? "border-primary-industrial text-primary-industrial font-black"
              : "border-transparent text-slate-400 hover:text-slate-650"
          }`}
        >
          Katalog Sparepart
        </button>
        <button
          onClick={() => setActiveMainTab("riwayat")}
          className={`px-5 py-3 text-xs font-mono font-bold uppercase border-b-2 tracking-wider transition-all cursor-pointer ${
            activeMainTab === "riwayat"
              ? "border-primary-industrial text-primary-industrial font-black"
              : "border-transparent text-slate-400 hover:text-slate-650"
          }`}
        >
          Riwayat Pergerakan Stok
        </button>
      </div>

      {/* Tab Content: MASTER STOK */}
      {activeMainTab === "stok" && (
        <>
          {/* Search & Category Filter */}
          <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm flex flex-col gap-4 shadow-sm">
            <div className="relative">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau kode barang..."
                className="w-full bg-slate-50 border border-[#E2E0D9] px-4 py-3 text-sm focus:outline-none focus:border-primary-industrial font-sans font-medium"
                style={{ minHeight: "48px" }}
              />
            </div>

            {/* Horizontal Chips Filter for Categories */}
            <div>
              <span className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-2">
                Filter Kategori
              </span>
              <div className="flex overflow-x-auto gap-2 pb-2 no-scrollbar">
                <button
                  onClick={() => setKategoriId("")}
                  className={`px-4 py-2 border text-xs font-mono font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                    kategoriId === ""
                      ? "bg-primary-industrial text-white border-primary-industrial"
                      : "bg-white text-slate-600 border-[#E2E0D9] hover:bg-slate-50"
                  }`}
                  style={{ minHeight: "36px", minWidth: "70px" }}
                >
                  Semua
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => setKategoriId(cat.id)}
                    className={`px-4 py-2 border text-xs font-mono font-bold uppercase transition-all whitespace-nowrap cursor-pointer ${
                      kategoriId === cat.id
                        ? "bg-primary-industrial text-white border-primary-industrial"
                        : "bg-white text-slate-600 border-[#E2E0D9] hover:bg-slate-50"
                    }`}
                    style={{ minHeight: "36px" }}
                  >
                    {cat.nama_kategori}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Master Stok Display */}
          {loading ? (
            <div className="space-y-4 animate-pulse">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-28 bg-slate-200 rounded-sm"></div>
              ))}
            </div>
          ) : error ? (
            <div className="text-center py-12 text-slate-500 font-mono text-xs font-bold uppercase">{error}</div>
          ) : spareparts.length === 0 ? (
            <div className="text-center py-12 text-slate-400 text-xs font-mono border border-dashed border-[#E2E0D9] bg-white">
              📭 Tidak ada data sparepart ditemukan.
            </div>
          ) : (
            <>
              {/* Mobile View: Cards */}
              <div className="block md:hidden space-y-3">
                {spareparts.map((item) => {
                  const isLowStock = item.stok_total <= 5;
                  return (
                    <div
                      key={item.id}
                      className={`bg-white border border-[#E2E0D9] p-4 flex flex-col justify-between rounded-sm shadow-sm relative overflow-hidden ${
                        isLowStock ? "status-strip-alert" : "status-strip-success"
                      }`}
                    >
                      <div className="flex gap-3">
                        <div className="w-16 h-16 bg-slate-50 border border-[#E2E0D9] shrink-0 flex items-center justify-center overflow-hidden">
                          {item.foto_drive_url ? (
                            <button
                              type="button"
                              onClick={() => {
                                setLightboxImages([getLightboxUrl(item.foto_drive_url)]);
                                setLightboxIndex(0);
                                setZoomScale(1);
                              }}
                              className="w-full h-full cursor-pointer hover:opacity-90 transition-opacity"
                              title="Lihat Foto"
                            >
                              <img src={getLightboxUrl(item.foto_drive_url)} alt={item.nama_sparepart} className="w-full h-full object-cover" />
                            </button>
                          ) : (
                            <span className="text-2xl">⚙️</span>
                          )}
                        </div>
                        <div className="truncate flex-1">
                          <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-500 px-2 py-0.5 border border-slate-200">
                            {item.nama_kategori}
                          </span>
                          <h3 className="font-display font-black text-sm text-ink-industrial uppercase tracking-tight truncate mt-1">
                            {item.nama_sparepart}
                          </h3>
                          <p className="text-[10px] font-mono text-slate-400 tracking-tight">
                            {item.kode_barang} &bull; Konversi: {item.conversion_qty} pcs
                          </p>
                        </div>
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            onClick={() => setDetailItem(item)}
                            className="p-2 border border-[#E2E0D9] hover:bg-slate-100 text-xs cursor-pointer flex items-center justify-center"
                            style={{ minWidth: "36px", minHeight: "36px" }}
                            title="Detail"
                          >
                            <LucideIcon name="Eye" size={14} />
                          </button>
                          <button
                            onClick={() => handleOpenEditModal(item)}
                            className="p-2 border border-[#E2E0D9] hover:bg-slate-100 text-xs cursor-pointer flex items-center justify-center"
                            style={{ minWidth: "36px", minHeight: "36px" }}
                            title="Edit"
                          >
                            <LucideIcon name="Pencil" size={14} />
                          </button>
                          <button
                            onClick={() => handleDelete(item.id)}
                            className="p-2 border border-red-200 hover:bg-red-50 text-xs text-primary-industrial cursor-pointer flex items-center justify-center"
                            style={{ minWidth: "36px", minHeight: "36px" }}
                            title="Hapus"
                          >
                            <LucideIcon name="Trash2" size={14} />
                          </button>
                        </div>
                      </div>

                      {/* Stock splits display */}
                      <div className="grid grid-cols-4 gap-1 text-center py-2.5 mt-3 border-y border-[#E2E0D9] bg-slate-50/50">
                        <div>
                          <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Total</p>
                          <p className="font-mono text-xs font-black text-ink-industrial">{item.stok_total}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Belum Cat</p>
                          <p className="font-mono text-xs font-black text-slate-500">{item.stok_belum_dicat}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Proses Cat</p>
                          <p className="font-mono text-xs font-black text-primary-industrial">{item.stok_sedang_dicat}</p>
                        </div>
                        <div>
                          <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Siap Jual</p>
                          <p className="font-mono text-xs font-black text-accent-industrial">{item.stok_siap_jual}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between mt-3">
                        <div>
                          <span className="text-[8px] font-mono font-bold text-slate-400 uppercase">Harga Jual Default</span>
                          <p className="font-mono text-xs font-black text-primary-industrial">
                            {formatRupiah(item.harga_jual_default)}
                          </p>
                        </div>
                        {isLowStock && (
                          <span className="text-[8px] font-mono font-bold bg-[#B91C1C]/10 text-[#B91C1C] px-2 py-0.5 border border-[#B91C1C]/20 uppercase">
                            Stok Kritis
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop View: Table */}
              <div className="hidden md:block bg-white border border-[#E2E0D9] shadow-sm rounded-sm overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E0D9] bg-slate-50 font-mono font-bold text-[10px] text-slate-400 uppercase">
                      <th className="p-3">Kode</th>
                      <th className="p-3">Item</th>
                      <th className="p-3">Kategori</th>
                      <th className="p-3 text-center">Belum Cat</th>
                      <th className="p-3 text-center">Proses Cat</th>
                      <th className="p-3 text-center">Siap Jual</th>
                      <th className="p-3 text-center">Total</th>
                      <th className="p-3 text-right">Harga Jual Default</th>
                      <th className="p-3 text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E0D9]">
                    {spareparts.map((item) => (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="p-3 font-mono font-bold text-slate-500">{item.kode_barang}</td>
                        <td className="p-3 font-display font-bold text-ink-industrial uppercase">
                          <div className="flex items-center gap-2">
                            {item.foto_drive_url ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setLightboxImages([getLightboxUrl(item.foto_drive_url)]);
                                  setLightboxIndex(0);
                                  setZoomScale(1);
                                }}
                                className="w-8 h-8 bg-slate-50 border border-[#E2E0D9] rounded-sm overflow-hidden shrink-0 cursor-pointer hover:border-primary-industrial hover:scale-105 transition-all"
                                title="Lihat Foto"
                              >
                                <img src={getLightboxUrl(item.foto_drive_url)} alt={item.nama_sparepart} className="w-full h-full object-cover" />
                              </button>
                            ) : (
                              <div className="w-8 h-8 bg-slate-100 border border-[#E2E0D9] rounded-sm flex items-center justify-center text-sm shrink-0" title="Tidak ada foto">
                                ⚙️
                              </div>
                            )}
                            <span>{item.nama_sparepart}</span>
                          </div>
                        </td>
                        <td className="p-3 uppercase font-mono text-[10px] text-slate-500">{item.nama_kategori}</td>
                        <td className="p-3 text-center font-mono">{item.stok_belum_dicat}</td>
                        <td className="p-3 text-center font-mono text-primary-industrial font-bold">{item.stok_sedang_dicat}</td>
                        <td className="p-3 text-center font-mono text-accent-industrial font-bold">{item.stok_siap_jual}</td>
                        <td className="p-3 text-center font-mono font-black">{item.stok_total}</td>
                        <td className="p-3 text-right font-mono font-black text-primary-industrial">
                          {formatRupiah(item.harga_jual_default)}
                        </td>
                        <td className="p-3 text-center">
                          <div className="inline-flex gap-1.5">
                            <button
                              onClick={() => setDetailItem(item)}
                              className="p-1.5 border border-[#E2E0D9] hover:bg-slate-100 text-[10px] cursor-pointer flex items-center justify-center"
                              title="Detail"
                            >
                              <LucideIcon name="Eye" size={12} />
                            </button>
                            <button
                              onClick={() => handleOpenEditModal(item)}
                              className="p-1.5 border border-[#E2E0D9] hover:bg-slate-100 text-[10px] cursor-pointer flex items-center justify-center"
                              title="Edit"
                            >
                              <LucideIcon name="Pencil" size={12} />
                            </button>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 border border-red-200 hover:bg-red-50 text-[10px] text-primary-industrial cursor-pointer flex items-center justify-center"
                              title="Hapus"
                            >
                              <LucideIcon name="Trash2" size={12} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* Tab Content: RIWAYAT PERGERAKAN STOK */}
      {activeMainTab === "riwayat" && (
        <>
          {/* Logs Filter Panel */}
          <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm grid grid-cols-1 sm:grid-cols-4 gap-4 shadow-sm text-xs">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Filter Sparepart
              </label>
              <select
                value={logSparepartId}
                onChange={(e) => setLogSparepartId(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "38px" }}
              >
                <option value="">Semua Sparepart</option>
                {spareparts.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nama_sparepart.toUpperCase()} ({sp.kode_barang})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Filter Tipe Pergerakan
              </label>
              <select
                value={logMovementType}
                onChange={(e) => setLogMovementType(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "38px" }}
              >
                <option value="">Semua Tipe</option>
                <option value="IN">Barang Masuk (IN)</option>
                <option value="MOVE">Proses Pengecatan (MOVE)</option>
                <option value="OUT">Barang Keluar (OUT)</option>
                <option value="IN_ROLLBACK">IN (Dibatalkan)</option>
                <option value="MOVE_ROLLBACK">MOVE (Dibatalkan)</option>
                <option value="OUT_ROLLBACK">OUT (Dibatalkan)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Dari Tanggal
              </label>
              <input
                type="date"
                value={logFromDate}
                onChange={(e) => setLogFromDate(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "38px" }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Hingga Tanggal
              </label>
              <input
                type="date"
                value={logToDate}
                onChange={(e) => setLogToDate(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "38px" }}
              />
            </div>
          </div>

          {/* Logs List/Table Display */}
          {logsLoading ? (
            <div className="space-y-4 animate-pulse">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-20 bg-slate-200 rounded-sm"></div>
              ))}
            </div>
          ) : logs.length === 0 ? (
            <div className="text-center py-12 text-slate-450 text-xs font-mono border border-dashed border-[#E2E0D9] bg-white">
              📭 Tidak ada log pergerakan ditemukan untuk filter ini.
            </div>
          ) : (
            <>
              {/* Mobile View: Log Cards */}
              <div className="block md:hidden space-y-2">
                {logs.map((log) => (
                  <div key={log.id} className="bg-white border border-[#E2E0D9] p-3 rounded-sm text-xs space-y-2 shadow-sm">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-mono text-slate-400">{formatDate(log.created_at)}</span>
                      <span className={`px-2 py-0.5 border text-[8px] font-mono font-bold uppercase rounded-sm ${getMovementBadgeClass(log.movement_type)}`}>
                        {getMovementLabel(log.movement_type)}
                      </span>
                    </div>
                    <div>
                      <h4 className="font-display font-bold uppercase text-ink-industrial truncate">{log.nama_sparepart}</h4>
                      <p className="text-[10px] font-mono text-slate-400 mt-0.5">{log.kode_barang}</p>
                    </div>
                    <div className="flex justify-between items-center bg-slate-50 p-2 rounded-sm border border-[#E2E0D9] text-[10px] font-mono">
                      <span>Qty: <strong>{log.qty} pcs</strong></span>
                      <div className="text-right text-slate-550">
                        Total Stok: {log.stok_total_before} &rarr; <strong>{log.stok_total_after}</strong>
                      </div>
                    </div>
                    <div className="flex justify-between text-[9px] text-slate-400 pt-1">
                      <span>Oleh: {log.nama_user || "Sistem"}</span>
                      <span>Ref ID: {log.ref_id}</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop View: Logs Table */}
              <div className="hidden md:block bg-white border border-[#E2E0D9] shadow-sm rounded-sm overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E0D9] bg-slate-50 font-mono font-bold text-[10px] text-slate-400 uppercase">
                      <th className="p-3">Tanggal & Waktu</th>
                      <th className="p-3">Sparepart</th>
                      <th className="p-3">Tipe Pergerakan</th>
                      <th className="p-3 text-center">Jumlah</th>
                      <th className="p-3 text-center">Snapshot Sebelum</th>
                      <th className="p-3 text-center">Snapshot Sesudah</th>
                      <th className="p-3">Ref ID</th>
                      <th className="p-3">Oleh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E0D9]">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 font-mono text-slate-650">
                        <td className="p-3 whitespace-nowrap text-[11px]">{formatDate(log.created_at)}</td>
                        <td className="p-3 font-display font-bold uppercase text-ink-industrial text-xs font-sans">{log.nama_sparepart}</td>
                        <td className="p-3">
                          <span className={`px-2 py-0.5 border text-[9px] font-bold uppercase rounded-sm ${getMovementBadgeClass(log.movement_type)}`}>
                            {getMovementLabel(log.movement_type)}
                          </span>
                        </td>
                        <td className="p-3 text-center font-bold text-ink-industrial text-sm font-sans">{log.qty}</td>
                        <td className="p-3 text-center text-[10px] text-slate-400">
                          U:{log.stok_total_before} (B:{log.stok_belum_before}|P:{log.stok_sedang_before}|S:{log.stok_siap_before})
                        </td>
                        <td className="p-3 text-center text-[10px] font-bold text-slate-700">
                          U:{log.stok_total_after} (B:{log.stok_belum_after}|P:{log.stok_sedang_after}|S:{log.stok_siap_after})
                        </td>
                        <td className="p-3 truncate max-w-[80px]" title={log.ref_id}>{log.ref_id}</td>
                        <td className="p-3 font-sans text-xs font-semibold">{log.nama_user || "Sistem"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}

      {/* Form BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingItem ? "Edit Sparepart" : "Tambah Sparepart"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Kode Barang *
              </label>
              <input
                type="text"
                required
                disabled={!!editingItem}
                value={kodeBarang}
                onChange={(e) => setKodeBarang(e.target.value)}
                placeholder={editingItem ? "" : "Mengambil kode otomatis..."}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono disabled:bg-slate-100 disabled:opacity-75 disabled:cursor-not-allowed"
                style={{ minHeight: "44px" }}
              />
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Conversion Qty *
              </label>
              <input
                type="number"
                required
                min={1}
                value={conversionQty}
                onChange={(e) => setConversionQty(Number(e.target.value))}
                placeholder="1"
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Nama Sparepart *
            </label>
            <input
              type="text"
              required
              value={namaSparepart}
              onChange={(e) => setNamaSparepart(e.target.value)}
              placeholder="Masukkan nama sparepart"
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-sans font-bold"
              style={{ minHeight: "44px" }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Kategori *
              </label>
              <select
                value={selectedKategoriId}
                onChange={(e) => setSelectedKategoriId(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2.5 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nama_kategori.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Foto Sparepart
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:border file:border-[#E2E0D9] file:text-xs file:font-mono file:bg-white file:text-slate-650 cursor-pointer"
                style={{ minHeight: "44px" }}
              />
            </div>
          </div>

          {/* Image Preview Block in Modal */}
          {(fotoBase64 || (editingItem && editingItem.foto_drive_url)) && (
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Preview Foto
              </label>
              <button
                type="button"
                onClick={() => {
                  const imgUrl = fotoBase64 || getLightboxUrl(editingItem?.foto_drive_url) || "";
                  setLightboxImages([imgUrl]);
                  setLightboxIndex(0);
                  setZoomScale(1);
                }}
                className="w-20 h-20 bg-slate-50 border border-[#E2E0D9] rounded-sm overflow-hidden flex items-center justify-center cursor-pointer hover:border-primary-industrial transition-all relative group"
                title="Perbesar Foto"
              >
                <img
                  src={fotoBase64 || getLightboxUrl(editingItem?.foto_drive_url) || ""}
                  alt="Preview"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                  <LucideIcon name="Eye" size={14} className="text-white" />
                </div>
              </button>
            </div>
          )}

          {/* Currency format preview */}
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Harga Jual Default *
            </label>
            <input
              type="number"
              required
              min={0}
              value={hargaJualDefault}
              onChange={(e) => setHargaJualDefault(e.target.value)}
              placeholder="0"
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
              style={{ minHeight: "44px" }}
            />
            <span className="text-[10px] font-mono text-slate-400 mt-1 block">
              {hargaJualDefault ? formatRupiah(hargaJualDefault) : "Rp 0"}
            </span>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full mt-4 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer"
            style={{ minHeight: "44px" }}
          >
            {isPending ? "Sedang Menyimpan..." : "Simpan Sparepart"}
          </button>
        </form>
      </BottomSheetModal>

      {/* Detail BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={!!detailItem}
        onClose={() => setDetailItem(null)}
        title="Detail Informasi Sparepart"
      >
        {detailItem && (
          <div className="space-y-5">
            {/* Image section if available */}
            <div className="flex justify-center bg-slate-50 p-4 border border-[#E2E0D9] rounded-sm relative">
              {detailItem.foto_drive_url ? (
                <button
                  type="button"
                  onClick={() => {
                    setLightboxImages([getLightboxUrl(detailItem.foto_drive_url)]);
                    setLightboxIndex(0);
                    setZoomScale(1);
                  }}
                  className="w-40 h-40 bg-white border border-[#E2E0D9] rounded-sm overflow-hidden flex items-center justify-center cursor-pointer hover:border-primary-industrial transition-all relative group"
                  title="Perbesar Foto"
                >
                  <img
                    src={getLightboxUrl(detailItem.foto_drive_url)}
                    alt={detailItem.nama_sparepart}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                    <LucideIcon name="Eye" size={20} className="text-white" />
                  </div>
                </button>
              ) : (
                <div className="w-40 h-40 bg-slate-100 border border-[#E2E0D9] rounded-sm flex flex-col items-center justify-center text-slate-400">
                  <span className="text-4xl mb-2">⚙️</span>
                  <span className="text-[10px] font-mono font-bold uppercase">Tidak Ada Foto</span>
                </div>
              )}
            </div>

            {/* Main Information Grid */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 border border-[#E2E0D9] rounded-sm">
              <div>
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-semibold">Kode Barang</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{detailItem.kode_barang}</span>
              </div>
              <div>
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-semibold">Kategori</span>
                <span className="font-sans text-xs text-slate-800 font-bold uppercase">{detailItem.nama_kategori || 'Tanpa Kategori'}</span>
              </div>
              <div className="col-span-2 border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-semibold">Nama Sparepart</span>
                <span className="font-display text-sm text-ink-industrial font-black uppercase tracking-tight block">{detailItem.nama_sparepart}</span>
              </div>
              <div className="border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-semibold">Conversion Qty</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{detailItem.conversion_qty} PCS</span>
              </div>
              <div className="border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5 font-semibold">Harga Jual Default</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{formatRupiah(detailItem.harga_jual_default)}</span>
              </div>
            </div>

            {/* Stock breakdown section */}
            <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm">
              <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-3 font-semibold">
                Rincian Stok Barang
              </span>
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="bg-slate-50 p-2 border border-[#E2E0D9] rounded-sm">
                  <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Belum Cat</p>
                  <p className="font-mono text-sm font-black text-slate-650">{detailItem.stok_belum_dicat}</p>
                </div>
                <div className="bg-orange-50/50 p-2 border border-orange-200 rounded-sm">
                  <p className="text-[8px] font-mono font-bold text-primary-industrial uppercase">Proses Cat</p>
                  <p className="font-mono text-sm font-black text-primary-industrial">{detailItem.stok_sedang_dicat}</p>
                </div>
                <div className="bg-emerald-50/50 p-2 border border-emerald-250 rounded-sm">
                  <p className="text-[8px] font-mono font-bold text-accent-industrial uppercase">Siap Jual</p>
                  <p className="font-mono text-sm font-black text-accent-industrial">{detailItem.stok_siap_jual}</p>
                </div>
                <div className="bg-slate-100 p-2 border border-slate-350 rounded-sm">
                  <p className="text-[8px] font-mono font-bold text-slate-500 uppercase">Total Stok</p>
                  <p className="font-mono text-sm font-black text-slate-800">{detailItem.stok_total}</p>
                </div>
              </div>
            </div>

            {/* Metadata (timestamps) */}
            <div className="grid grid-cols-2 gap-4 bg-white p-4 border border-[#E2E0D9] rounded-sm text-[10px] font-mono text-slate-450">
              <div>
                <span className="block uppercase font-bold text-[8px] mb-0.5">Dibuat Pada</span>
                <span>{formatDate(detailItem.created_at, true)}</span>
              </div>
              <div>
                <span className="block uppercase font-bold text-[8px] mb-0.5">Diperbarui Pada</span>
                <span>{formatDate(detailItem.updated_at, true)}</span>
              </div>
            </div>

            {/* Actions in detail modal */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setDetailItem(null);
                  handleOpenEditModal(detailItem);
                }}
                className="flex-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-display font-black py-2.5 px-4 text-xs tracking-wider uppercase border border-[#E2E0D9] active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <LucideIcon name="Pencil" size={13} />
                <span>Edit Barang</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailItem(null)}
                className="flex-1 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-2.5 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </BottomSheetModal>

      {/* Lightbox Viewer Overlay */}
      {lightboxIndex !== null && lightboxImages.length > 0 && (
        <div className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-between p-4 select-none">
          {/* Lightbox Header */}
          <div className="flex justify-between items-center text-white p-2 shrink-0">
            <span className="font-mono text-xs font-bold">
              {lightboxIndex + 1} / {lightboxImages.length}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.max(0.5, z - 0.25))}
                className="p-1 border border-white/20 hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm cursor-pointer text-white"
                title="Zoom Out"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setZoomScale(1)}
                className="p-1 border border-white/20 hover:bg-white/10 rounded-sm text-[10px] px-2 h-8 flex items-center justify-center font-bold cursor-pointer text-white"
                title="Reset Zoom"
              >
                1:1
              </button>
              <button
                type="button"
                onClick={() => setZoomScale((z) => Math.min(3, z + 0.25))}
                className="p-1 border border-white/20 hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm cursor-pointer text-white"
                title="Zoom In"
              >
                +
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(null);
                  setZoomScale(1);
                }}
                className="p-1 border border-white/20 hover:bg-white/10 rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm cursor-pointer text-white"
              >
                ✕
              </button>
            </div>
          </div>

          {/* Lightbox Image Container */}
          <div className="flex-1 flex items-center justify-center overflow-hidden relative">
            {/* Prev button */}
            {lightboxIndex > 0 && (
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(lightboxIndex - 1);
                  setZoomScale(1);
                }}
                className="absolute left-4 z-10 bg-black/60 hover:bg-black/95 text-white border border-white/10 rounded-full w-10 h-10 flex items-center justify-center font-mono font-bold text-lg cursor-pointer"
              >
                ‹
              </button>
            )}

            {/* Image */}
            <div className="w-full h-full flex items-center justify-center p-4">
              <img
                src={lightboxImages[lightboxIndex]}
                alt={`Evidence ${lightboxIndex}`}
                className="max-w-full max-h-full object-contain transition-transform duration-200"
                style={{ transform: `scale(${zoomScale})` }}
              />
            </div>

            {/* Next button */}
            {lightboxIndex < lightboxImages.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  setLightboxIndex(lightboxIndex + 1);
                  setZoomScale(1);
                }}
                className="absolute right-4 z-10 bg-black/60 hover:bg-black/95 text-white border border-white/10 rounded-full w-10 h-10 flex items-center justify-center font-mono font-bold text-lg cursor-pointer"
              >
                ›
              </button>
            )}
          </div>

          {/* Lightbox Footer */}
          <div className="text-center text-white/50 text-[10px] font-mono p-2 shrink-0">
            Gunakan tombol zoom atau pan. Klik tombol ✕ untuk keluar.
          </div>
        </div>
      )}
    </div>
  );
}
