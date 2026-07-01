"use client";

import React, { useEffect, useState, useTransition } from "react";
import { formatRupiah, formatDate, getGoogleDriveThumbnailUrl } from "@/lib/utils/format";
import BottomSheetModal from "@/components/ui/BottomSheetModal";
import LucideIcon from "@/components/ui/LucideIcon";
import type { BarangMasuk, Sparepart, Supplier, Lampiran } from "@/types";
import { useQuery } from "@/lib/cache/useQuery";
import { useMutation } from "@/lib/cache/useMutation";
import queryClient from "@/lib/cache/queryClient";
import Swal from "sweetalert2";

export default function BarangMasukPage() {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const q = new URLSearchParams();
  if (from) q.set("from", from);
  if (to) q.set("to", to);
  const transactionsKey = `/api/barang-masuk?${q.toString()}`;
  const sparepartsKey = "/api/sparepart";
  const suppliersKey = "/api/supplier";

  const { data: transactionsData, loading: txLoading, error: txError } = useQuery<BarangMasuk[]>(
    transactionsKey,
    () => fetch(transactionsKey).then((res) => res.json()),
    { staleTime: 30 * 1000 }
  );

  const { data: sparepartsData, loading: spLoading } = useQuery<Sparepart[]>(
    sparepartsKey,
    () => fetch(sparepartsKey).then((res) => res.json()),
    { staleTime: 5 * 60 * 1000 }
  );

  const { data: suppliersData, loading: supLoading } = useQuery<Supplier[]>(
    suppliersKey,
    () => fetch(suppliersKey).then((res) => res.json()),
    { staleTime: 5 * 60 * 1000 }
  );

  const transactions = transactionsData || [];
  const spareparts = sparepartsData || [];
  const suppliers = suppliersData || [];
  const loading = txLoading || spLoading || supLoading;
  const error = txError;

  // Attachments cache per transaction id
  const [attachments, setAttachments] = useState<Record<string, Lampiran[]>>({});
  const [detailTransaction, setDetailTransaction] = useState<BarangMasuk | null>(null);

  // Lightbox
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [zoomScale, setZoomScale] = useState<number>(1);
  // Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sparepartId, setSparepartId] = useState("");
  const [supplierId, setSupplierId] = useState("");
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierKontak, setNewSupplierKontak] = useState("");
  const [tanggalMasuk, setTanggalMasuk] = useState(new Date().toISOString().split("T")[0]);
  const [jumlah, setJumlah] = useState("");
  const [hargaBeliUnit, setHargaBeliUnit] = useState("");
  const [keterangan, setKeterangan] = useState("");
  // Multiple files
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; base64: string }[]>([]);
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Mutation untuk Simpan Barang Masuk
  const saveMutation = useMutation(
    async (payload: any) => {
      const res = await fetch("/api/barang-masuk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      return res.json();
    },
    {
      offlineSync: true,
      offlineUrl: "/api/barang-masuk",
      offlineMethod: "POST",
      offlineMetaDescription: `Mencatat barang masuk: ${jumlah} unit`,
      queryKeyToInvalidate: [transactionsKey, sparepartsKey, suppliersKey],
      onMutate: (payload) => {
        const previousData = queryClient.getQueryData<BarangMasuk[]>(transactionsKey) || [];

        // Optimistic update
        queryClient.setQueryData<BarangMasuk[]>(transactionsKey, (prev = []) => {
          const mockTx: BarangMasuk = {
            id: `mock-${Date.now()}`,
            sparepart_id: payload.sparepart_id,
            supplier_id: payload.supplier_id,
            tanggal_masuk: payload.tanggal_masuk,
            jumlah: payload.jumlah,
            harga_beli_unit: payload.harga_beli_unit,
            keterangan: payload.keterangan,
            nama_sparepart: spareparts.find((s) => s.id === payload.sparepart_id)?.nama_sparepart || "Sparepart",
            kode_barang: spareparts.find((s) => s.id === payload.sparepart_id)?.kode_barang || "",
            nama_supplier: payload.supplier_id === "new"
              ? (payload.new_supplier_name || "Supplier Baru")
              : (suppliers.find((s) => s.id === payload.supplier_id)?.nama_supplier || "Supplier"),
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          } as any;
          return [mockTx, ...prev];
        });

        // Optimistically update sparepart stock too!
        queryClient.setQueryData<Sparepart[]>(sparepartsKey, (prev = []) => {
          return prev.map((s) => {
            if (s.id === payload.sparepart_id) {
              return {
                ...s,
                stok_belum_dicat: s.stok_belum_dicat + payload.jumlah,
                stok_total: s.stok_total + payload.jumlah,
              };
            }
            return s;
          });
        });

        return { previousData, currentKey: transactionsKey };
      },
      onError: (err, variables, context) => {
        if (context) {
          queryClient.setQueryData(context.currentKey, context.previousData);
        }
        queryClient.invalidateQueries(sparepartsKey);
        Swal.fire({
          icon: "error",
          title: "Gagal Menyimpan",
          text: err.message || "Gagal menyimpan transaksi.",
        });
      },
      onSuccess: () => {
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Transaksi barang masuk berhasil dicatat!",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    }
  );

  // Mutation untuk Hapus Barang Masuk (Void)
  const deleteMutation = useMutation(
    async ({ id, reason }: { id: string; reason: string }) => {
      const res = await fetch(`/api/barang-masuk/${id}?reason=${encodeURIComponent(reason)}`, { method: "DELETE" });
      return res.json();
    },
    {
      offlineSync: true,
      offlineUrl: `/api/barang-masuk`,
      offlineMethod: "DELETE",
      queryKeyToInvalidate: [transactionsKey, sparepartsKey],
      onMutate: ({ id }) => {
        saveMutation.mutate;
        const previousData = queryClient.getQueryData<BarangMasuk[]>(transactionsKey) || [];
        const targetTx = previousData.find((t) => t.id === id);

        // Optimistic delete
        queryClient.setQueryData<BarangMasuk[]>(transactionsKey, (prev = []) => {
          return prev.filter((item) => item.id !== id);
        });

        // Optimistically update sparepart stock
        if (targetTx) {
          queryClient.setQueryData<Sparepart[]>(sparepartsKey, (prev = []) => {
            return prev.map((s) => {
              if (s.id === targetTx.sparepart_id) {
                return {
                  ...s,
                  stok_belum_dicat: Math.max(0, s.stok_belum_dicat - targetTx.jumlah),
                  stok_total: Math.max(0, s.stok_total - targetTx.jumlah),
                };
              }
              return s;
            });
          });
        }

        return { previousData, currentKey: transactionsKey };
      },
      onError: (err, variables, context) => {
        if (context) {
          queryClient.setQueryData(context.currentKey, context.previousData);
        }
        queryClient.invalidateQueries(sparepartsKey);
        Swal.fire({
          icon: "error",
          title: "Gagal Membatalkan",
          text: err.message || "Gagal membatalkan transaksi.",
        });
      },
      onSuccess: () => {
        Swal.fire({
          icon: "success",
          title: "Dibatalkan",
          text: "Transaksi barang masuk berhasil dibatalkan.",
          timer: 1500,
          showConfirmButton: false,
        });
      }
    }
  );

  const loadData = async () => {
    // Dipelihara untuk kompatibilitas jika ada referensi lain,
    // namun useQuery melakukan pekerjaan utamanya.
    queryClient.invalidateQueries([transactionsKey, sparepartsKey, suppliersKey]);
  };

  useEffect(() => {
    loadData();
  }, [from, to]);

  const [attachmentsLoading, setAttachmentsLoading] = useState<Record<string, boolean>>({});

  const loadAttachments = async (txId: string, forceRefresh = false) => {
    // Hanya skip jika sudah ter-load DAN tidak force refresh
    // PENTING: attachments[txId] === undefined artinya belum pernah di-fetch.
    //          attachments[txId] = [] artinya sudah di-fetch tapi kosong — boleh di-skip.
    //          forceRefresh = true selalu refetch tanpa cek cache.
    if (!forceRefresh && attachments[txId] !== undefined) return;
    setAttachmentsLoading((prev) => ({ ...prev, [txId]: true }));
    try {
      const res = await fetch(`/api/lampiran?ref_type=barang_masuk&ref_id=${txId}`);
      const data = await res.json();
      if (data.success) {
        setAttachments((prev) => ({ ...prev, [txId]: data.data || [] }));
      }
    } catch (err) {
      console.error("Gagal memuat lampiran", err);
    } finally {
      setAttachmentsLoading((prev) => ({ ...prev, [txId]: false }));
    }
  };

  const openDetailModal = (tx: BarangMasuk) => {
    setDetailTransaction(tx);
    // Selalu fetch ulang setiap kali detail dibuka agar lampiran selalu fresh
    loadAttachments(tx.id, true);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    if (files.length + selectedFiles.length > 5) {
      alert("Maksimal 5 lampiran diperbolehkan.");
      return;
    }

    Array.from(files).forEach((file) => {
      if (file.size > 5 * 1024 * 1024) {
        alert(`File ${file.name} melebihi batas 5 MB.`);
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const base64 = reader.result as string;
        setSelectedFiles((prev) => [...prev, { file, base64 }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  };
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sparepartId || !supplierId || !tanggalMasuk || !jumlah || !hargaBeliUnit) {
      alert("Harap lengkapi semua field wajib.");
      return;
    }

    if (supplierId === "new" && (!newSupplierName || !newSupplierName.trim())) {
      alert("Harap isi nama supplier baru.");
      return;
    }

    const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;
    if (isOffline && selectedFiles.length > 0) {
      alert("Peringatan: Lampiran file tidak dapat diunggah saat offline. Transaksi barang masuk akan tetap dicatat secara offline.");
    }

    const payload = {
      sparepart_id: sparepartId,
      supplier_id: supplierId,
      tanggal_masuk: tanggalMasuk,
      jumlah: Number(jumlah),
      harga_beli_unit: Number(hargaBeliUnit),
      keterangan,
      request_id: crypto.randomUUID(), // Sprint 3: Idempotency
      ...(supplierId === "new" ? {
        new_supplier_name: newSupplierName.trim(),
        new_supplier_kontak: newSupplierKontak.trim(),
      } : {}),
    };

    try {
      setUploadProgress("Menyimpan transaksi...");
      const res = await saveMutation.mutate(payload) as any;
      
      // Jika online dan mutasi berhasil, upload lampiran jika ada
      if (res && res.success && !res.offline) {
        const newTxId = res.data.id;
        if (selectedFiles.length > 0) {
          for (let i = 0; i < selectedFiles.length; i++) {
            const { file, base64 } = selectedFiles[i];
            setUploadProgress(`Mengupload file ${i + 1} dari ${selectedFiles.length}...`);
            
            const pureBase64 = base64.split(",")[1] || base64;
            const uploadRes = await fetch("/api/lampiran", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ref_type: "barang_masuk",
                ref_id: newTxId,
                base64: pureBase64,
                file_name: file.name,
                mime_type: file.type,
                ukuran_bytes: file.size,
                keterangan: `Lampiran ${i + 1}`,
              }),
            });

            if (!uploadRes.ok) {
              const errJson = await uploadRes.json();
              throw new Error(errJson.message || `Gagal mengunggah file ${file.name}`);
            }
          }
        }
      }

      setUploadProgress(null);
      setIsModalOpen(false);
      // Invalidate cache lampiran untuk transaksi baru agar saat klik detail tampil lengkap
      if (res && res.success && !res.offline && res.data?.id) {
        setAttachments((prev) => {
          const updated = { ...prev };
          delete updated[res.data.id]; // hapus cache lama agar refetch
          return updated;
        });
      }
      setSparepartId("");
      setSupplierId("");
      setNewSupplierName("");
      setNewSupplierKontak("");
      setJumlah("");
      setHargaBeliUnit("");
      setKeterangan("");
      setSelectedFiles([]);
    } catch (err) {
      console.error(err);
      setUploadProgress(null);
      Swal.fire({
        icon: "error",
        title: "Gagal Menyimpan",
        text: err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan transaksi.",
      });
    }
  };
  const handleDelete = async (id: string) => {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: "Batalkan Transaksi Barang Masuk?",
      text: "Stok akan dikurangi kembali. Masukkan alasan pembatalan:",
      input: "text",
      inputPlaceholder: "Alasan pembatalan...",
      showCancelButton: true,
      confirmButtonText: "Ya, Batalkan!",
      cancelButtonText: "Batal",
      confirmButtonColor: "#B91C1C",
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return "Alasan pembatalan wajib diisi!";
        }
      }
    });

    if (!isConfirmed) return;

    try {
      await deleteMutation.mutate({ id, reason: reason || "" });
    } catch (err) {
      console.error(err);
    }
  };


  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Barang Masuk
          </h1>
          <p className="text-xs text-slate-500 font-medium">Catat pembelian sparepart dan upload bukti nota</p>
        </div>
        <button
          onClick={() => {
            setSparepartId(spareparts[0]?.id || "");
            setSupplierId("");
            setIsModalOpen(true);
          }}
          className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-5 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
          style={{ minHeight: "44px" }}
        >
          <LucideIcon name="PackagePlus" size={16} />
          <span>Catat Barang Masuk</span>
        </button>
      </div>

      {/* Date Filters (Vertical stacked on Mobile, horizontal on Desktop) */}
      <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm flex flex-col sm:flex-row sm:items-end gap-3 shadow-sm">
        <div className="w-full sm:w-auto">
          <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
            Dari Tanggal
          </label>
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
            style={{ minHeight: "40px" }}
          />
        </div>
        <div className="w-full sm:w-auto">
          <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
            Sampai Tanggal
          </label>
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-xs focus:outline-none focus:border-primary-industrial font-mono"
            style={{ minHeight: "40px" }}
          />
        </div>
        {(from || to) && (
          <button
            onClick={() => {
              setFrom("");
              setTo("");
            }}
            className="border border-[#E2E0D9] hover:bg-slate-100 text-slate-600 font-mono font-bold text-[10px] uppercase px-3 py-2 transition-all cursor-pointer flex items-center gap-1.5"
            style={{ minHeight: "40px" }}
          >
            <LucideIcon name="RotateCcw" size={12} />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Transactions List */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-slate-200 rounded-sm"></div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12 text-slate-500 font-mono text-xs font-bold uppercase">{error}</div>
      ) : transactions.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-xs font-mono border border-dashed border-[#E2E0D9] bg-white flex flex-col items-center justify-center gap-2">
          <LucideIcon name="Inbox" size={24} className="text-slate-350" />
          <span>Tidak ada transaksi barang masuk.</span>
        </div>
      ) : (
        <>
          {/* Mobile View: Cards */}
          <div className="block md:hidden space-y-3">
            {transactions.map((tx) => (
              <div
                key={tx.id}
                onClick={() => openDetailModal(tx)}
                className="bg-white border border-[#E2E0D9] rounded-sm shadow-sm overflow-hidden status-strip-neutral p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/50 transition-all"
              >
                <div className="truncate flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[9px] font-mono text-slate-400 font-bold">
                      {formatDate(tx.tanggal_masuk)}
                    </span>
                    <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-650 px-2 py-0.5 border border-slate-200 uppercase">
                      {tx.nama_supplier}
                    </span>
                  </div>
                  <h4 className="font-display font-black text-sm text-ink-industrial uppercase mt-1.5 truncate">
                    {tx.nama_sparepart}
                  </h4>
                  <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                    {tx.jumlah} UNIT &bull; {formatRupiah(tx.harga_beli_unit)} / unit
                  </p>
                </div>

                <div className="text-right shrink-0 flex items-center gap-3">
                  <div>
                    <p className="text-[8px] font-mono font-bold text-slate-400 uppercase">Total</p>
                    <p className="font-mono text-xs font-black text-ink-industrial">
                      {formatRupiah(tx.total_harga)}
                    </p>
                  </div>
                  <LucideIcon name="ChevronRight" size={16} className="text-slate-450" />
                </div>
              </div>
            ))}
          </div>

          {/* Desktop View: Table */}
          <div className="hidden md:block bg-white border border-[#E2E0D9] shadow-sm rounded-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E0D9] bg-slate-50 font-mono font-bold text-[10px] text-slate-400 uppercase">
                  <th className="p-3">Tanggal</th>
                  <th className="p-3">Item</th>
                  <th className="p-3">Supplier</th>
                  <th className="p-3 text-center">Jumlah</th>
                  <th className="p-3 text-right">Harga Unit</th>
                  <th className="p-3 text-right">Total</th>
                  <th className="p-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {transactions.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-slate-50/50 cursor-pointer"
                    onClick={() => openDetailModal(tx)}
                  >
                    <td className="p-3 font-mono">{formatDate(tx.tanggal_masuk)}</td>
                    <td className="p-3 font-display font-bold uppercase text-ink-industrial">{tx.nama_sparepart}</td>
                    <td className="p-3 font-sans font-bold uppercase text-slate-650">{tx.nama_supplier}</td>
                    <td className="p-3 text-center font-mono">{tx.jumlah}</td>
                    <td className="p-3 text-right font-mono">{formatRupiah(tx.harga_beli_unit)}</td>
                    <td className="p-3 text-right font-mono font-black text-primary-industrial">
                      {formatRupiah(tx.total_harga)}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          openDetailModal(tx);
                        }}
                        className="p-1 border border-[#E2E0D9] hover:bg-slate-100 text-[10px] font-mono font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer ml-auto mr-auto"
                      >
                        <LucideIcon name="Eye" size={12} />
                        <span>Detail</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Form BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isPending) {
            setIsModalOpen(false);
            setNewSupplierName("");
            setNewSupplierKontak("");
          }
        }}
        title="Catat Barang Masuk"
      >
        {uploadProgress && (
          <div className="mb-4 p-3 bg-primary-industrial/10 border border-primary-industrial/20 text-primary-industrial text-xs rounded-sm flex items-center gap-3 font-semibold font-mono">
            <div className="w-4 h-4 border-2 border-primary-industrial/30 border-t-primary-industrial rounded-full animate-spin"></div>
            <span>{uploadProgress}</span>
          </div>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Pilih Sparepart *
            </label>
            <select
              value={sparepartId}
              onChange={(e) => setSparepartId(e.target.value)}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
              style={{ minHeight: "44px" }}
            >
              {spareparts.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  {sp.nama_sparepart.toUpperCase()} ({sp.kode_barang}) - STOK: {sp.stok_total}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Pilih Supplier *
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              >
                <option value="">-- PILIH SUPPLIER --</option>
                {suppliers.map((sup) => (
                  <option key={sup.id} value={sup.id}>
                    {sup.nama_supplier.toUpperCase()}
                  </option>
                ))}
                <option value="new">+ SUPPLIER BARU (TULIS MANUAL)</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Tanggal Masuk *
              </label>
              <input
                type="date"
                required
                value={tanggalMasuk}
                onChange={(e) => setTanggalMasuk(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              />
            </div>
          </div>

          {supplierId === "new" && (
            <div className="p-4 bg-orange-50/40 border border-orange-200/60 rounded-sm space-y-3 animate-fade-in">
              <div className="text-[11px] font-mono font-bold text-primary-industrial uppercase tracking-wider flex items-center gap-1.5">
                <span>✨</span>
                <span>Detail Supplier Baru</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Nama Supplier *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Nama Supplier"
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    className="w-full bg-white border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                    style={{ minHeight: "44px" }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                    Kontak Supplier
                  </label>
                  <input
                    type="text"
                    placeholder="Telepon, Alamat, dll"
                    value={newSupplierKontak}
                    onChange={(e) => setNewSupplierKontak(e.target.value)}
                    className="w-full bg-white border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                    style={{ minHeight: "44px" }}
                  />
                </div>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Jumlah Masuk *
              </label>
              <input
                type="number"
                required
                min={1}
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Harga Beli per Unit *
              </label>
              <input
                type="number"
                required
                min={1}
                value={hargaBeliUnit}
                onChange={(e) => setHargaBeliUnit(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              />
              <span className="text-[10px] font-mono text-slate-450 mt-1 block">
                {hargaBeliUnit ? formatRupiah(hargaBeliUnit) : "Rp 0"}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Keterangan / Memo
            </label>
            <textarea
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Opsional: Keterangan nota pembelian"
              rows={2}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial resize-none font-sans"
            />
          </div>

          {/* Attachments (Max 5 files) */}
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Lampiran Bukti Nota (Maks 5 file, Maks 5MB/file)
            </label>
            <input
              type="file"
              multiple
              accept="image/*,application/pdf"
              onChange={handleFileChange}
              disabled={selectedFiles.length >= 5}
              className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:border file:border-[#E2E0D9] file:text-xs file:font-mono file:bg-white cursor-pointer disabled:opacity-50"
              style={{ minHeight: "44px" }}
            />

            {selectedFiles.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-3">
                {selectedFiles.map((item, idx) => {
                  const isImage = item.file.type.startsWith("image/");
                  return (
                    <div
                      key={idx}
                      className="relative flex flex-col gap-1 items-start w-24 group"
                    >
                      {isImage ? (
                        <div className="relative w-24 h-24 bg-slate-50 border border-[#E2E0D9] rounded-sm shadow-sm overflow-hidden">
                          <img
                            src={item.base64}
                            alt={item.file.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center w-24 h-24 bg-white border border-[#E2E0D9] rounded-sm shadow-sm p-2 text-center">
                          <LucideIcon name="FileText" size={24} className="text-slate-400 mb-1" />
                          <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                            PDF
                          </span>
                        </div>
                      )}
                      
                      <button
                        type="button"
                        onClick={() => handleRemoveFile(idx)}
                        className="absolute -top-1.5 -right-1.5 bg-[#B91C1C] hover:bg-red-700 text-white rounded-full p-1 shadow-md transition-all active:scale-90 cursor-pointer flex items-center justify-center z-10 border border-white"
                        title="Hapus Lampiran"
                      >
                        <LucideIcon name="X" size={10} className="stroke-[3px]" />
                      </button>

                      <span
                        className="text-[9px] font-mono text-slate-450 w-full truncate block text-left mt-0.5"
                        title={item.file.name}
                      >
                        {item.file.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full mt-4 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            style={{ minHeight: "44px" }}
          >
            <LucideIcon name="Save" size={16} />
            <span>{isPending ? "Sedang Menyimpan..." : "Simpan Transaksi"}</span>
          </button>
        </form>
      </BottomSheetModal>

      {/* Detail BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={!!detailTransaction}
        onClose={() => setDetailTransaction(null)}
        title="Detail Barang Masuk"
      >
        {detailTransaction && (
          <div className="space-y-5">
            {/* Main Information Grid */}
            <div className="grid grid-cols-2 gap-4 bg-slate-50 p-4 border border-[#E2E0D9] rounded-sm">
              <div>
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5">Tanggal Masuk</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{formatDate(detailTransaction.tanggal_masuk)}</span>
              </div>
              <div>
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5">Supplier</span>
                <span className="font-sans text-xs text-slate-800 font-bold uppercase">{detailTransaction.nama_supplier}</span>
              </div>
              <div className="col-span-2 border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5">Item Sparepart</span>
                <span className="font-display text-sm text-ink-industrial font-black uppercase tracking-tight block">{detailTransaction.nama_sparepart}</span>
                <span className="font-mono text-[10px] text-slate-400 mt-0.5 block">{detailTransaction.kode_barang}</span>
              </div>
              <div className="border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5">Jumlah</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{detailTransaction.jumlah} UNIT</span>
              </div>
              <div className="border-t border-dashed border-[#E2E0D9] pt-2">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-0.5">Harga Unit</span>
                <span className="font-mono text-xs text-slate-800 font-bold">{formatRupiah(detailTransaction.harga_beli_unit)}</span>
              </div>
              <div className="col-span-2 border-t border-[#E2E0D9] pt-3 flex justify-between items-center">
                <span className="text-[10px] font-mono font-bold text-slate-400 uppercase">Total Pengeluaran</span>
                <span className="font-mono text-base font-black text-primary-industrial">{formatRupiah(detailTransaction.total_harga)}</span>
              </div>
            </div>

            {/* Keterangan */}
            {detailTransaction.keterangan && (
              <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm">
                <span className="block text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">Keterangan / Memo</span>
                <p className="text-xs text-slate-650 font-medium leading-relaxed font-sans">{detailTransaction.keterangan}</p>
              </div>
            )}

            {/* Lampiran Bukti */}
            <div className="bg-white border border-[#E2E0D9] p-4 rounded-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                  Lampiran Bukti ({attachments[detailTransaction.id]?.length || 0})
                </span>
                <button
                  type="button"
                  onClick={() => loadAttachments(detailTransaction.id, true)}
                  disabled={attachmentsLoading[detailTransaction.id]}
                  className="flex items-center gap-1 text-[9px] font-mono font-bold text-slate-400 hover:text-primary-industrial transition-colors disabled:opacity-50 cursor-pointer"
                  title="Muat ulang lampiran"
                >
                  <LucideIcon
                    name="RefreshCw"
                    size={11}
                    className={attachmentsLoading[detailTransaction.id] ? "animate-spin" : ""}
                  />
                  <span>Refresh</span>
                </button>
              </div>
              
              {attachmentsLoading[detailTransaction.id] ? (
                <div className="text-xs text-slate-450 animate-pulse font-mono flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-slate-300 border-t-slate-500 rounded-full animate-spin"></div>
                  <span>Memuat berkas bukti...</span>
                </div>
              ) : attachments[detailTransaction.id] === undefined ? (
                <div className="text-xs text-slate-450 animate-pulse font-mono flex items-center gap-2">
                  <div className="w-3.5 h-3.5 border-2 border-slate-300 border-t-slate-500 rounded-full animate-spin"></div>
                  <span>Memuat berkas bukti...</span>
                </div>
              ) : attachments[detailTransaction.id].length === 0 ? (
                <div className="text-xs text-slate-400 font-mono italic">Tidak ada lampiran bukti.</div>
              ) : (
                <div className="flex flex-wrap gap-3">
                  {attachments[detailTransaction.id].map((file) => {
                    const isImage = file.mime_type.startsWith("image/");
                    return (
                      <div key={file.id} className="flex flex-col gap-1 items-start w-24">
                        {isImage ? (
                          <button
                            type="button"
                            onClick={() => {
                              const imageFiles = attachments[detailTransaction.id].filter((f) => f.mime_type.startsWith("image/"));
                              const imgUrls = imageFiles.map((f) => `/api/lampiran/${f.file_id}`);
                              const clickIdx = imageFiles.findIndex((f) => f.id === file.id);
                              setLightboxImages(imgUrls);
                              setLightboxIndex(clickIdx >= 0 ? clickIdx : 0);
                              setZoomScale(1);
                            }}
                            className="group relative block w-24 h-24 bg-slate-50 border border-[#E2E0D9] hover:border-primary-industrial transition-all overflow-hidden rounded-sm shadow-sm cursor-pointer"
                          >
                            <img
                              src={getGoogleDriveThumbnailUrl(file.file_url)}
                              alt={file.file_name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity duration-200">
                              <LucideIcon name="Eye" size={16} className="text-white" />
                            </div>
                          </button>
                        ) : (
                          <a
                            href={file.file_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-col items-center justify-center w-24 h-24 bg-white border border-[#E2E0D9] hover:border-primary-industrial hover:bg-slate-50 transition-all rounded-sm shadow-sm p-2 text-center"
                          >
                            <LucideIcon name="FileText" size={24} className="text-slate-400 mb-1" />
                            <span className="text-[9px] font-mono font-bold text-slate-500 uppercase tracking-wider">
                              PDF
                            </span>
                          </a>
                        )}
                        <span
                          className="text-[9px] font-mono text-slate-450 w-full truncate block text-center"
                          title={file.file_name}
                        >
                          {file.file_name}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Petugas & Hapus */}
            <div className="pt-4 border-t border-[#E2E0D9] flex justify-between items-center text-[10px] text-slate-400">
              <span className="font-mono">Petugas: {detailTransaction.nama_user || "Sistem"}</span>
              <button
                onClick={() => {
                  handleDelete(detailTransaction.id);
                  setDetailTransaction(null);
                }}
                className="bg-[#B91C1C] hover:bg-red-750 text-white font-mono font-bold uppercase px-4 py-2 flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
              >
                <LucideIcon name="Trash2" size={12} />
                <span>Hapus Record</span>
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
