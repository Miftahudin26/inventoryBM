"use client";

import React, { useEffect, useState, useTransition } from "react";
import { formatDate } from "@/lib/utils/format";
import BottomSheetModal from "@/components/ui/BottomSheetModal";
import type { ProsesPengecatan, Sparepart, Lampiran } from "@/types";
import Swal from "sweetalert2";

export default function PengecatanPage() {
  const [items, setItems] = useState<ProsesPengecatan[]>([]);
  const [spareparts, setSpareparts] = useState<Sparepart[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sprint 3: Active status category tab (PROCESSING or READY)
  const [activeTab, setActiveTab] = useState<"PROCESSING" | "READY">("PROCESSING");

  // Attachments cache
  const [attachments, setAttachments] = useState<Record<string, Lampiran[]>>({});
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Form states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [sparepartId, setSparepartId] = useState("");
  const [jumlah, setJumlah] = useState("");
  const [warnaCat, setWarnaCat] = useState("");
  const [tanggalMulai, setTanggalMulai] = useState(new Date().toISOString().split("T")[0]);
  const [keterangan, setKeterangan] = useState("");

  // Transition details
  const [isDoneModalOpen, setIsDoneModalOpen] = useState(false);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [selectedTxTotal, setSelectedTxTotal] = useState<number>(0);
  const [qtySelesai, setQtySelesai] = useState("");
  const [qtyReject, setQtyReject] = useState("0");
  const [tanggalSelesai, setTanggalSelesai] = useState(new Date().toISOString().split("T")[0]);

  // Files for START
  const [selectedFiles, setSelectedFiles] = useState<{ file: File; base64: string }[]>([]);
  // Files for FINISH
  const [selectedDoneFiles, setSelectedDoneFiles] = useState<{ file: File; base64: string }[]>([]);
  
  const [uploadProgress, setUploadProgress] = useState<string | null>(null);
  
  // Lightbox
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [zoomScale, setZoomScale] = useState<number>(1);

  const [isPending, startTransition] = useTransition();

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const q = new URLSearchParams();
      q.set("status", activeTab);

      const [txRes, spRes] = await Promise.all([
        fetch(`/api/pengecatan?${q.toString()}`).then((res) => res.json()),
        fetch("/api/sparepart").then((res) => res.json()),
      ]);

      if (txRes.success) setItems(txRes.data || []);
      if (spRes.success) setSpareparts(spRes.data || []);
    } catch (err) {
      setError("Gagal memuat proses pengecatan.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [activeTab]);

  const [attachmentsLoading, setAttachmentsLoading] = useState<Record<string, boolean>>({});

  const loadAttachments = async (txId: string, forceRefresh = false) => {
    if (!forceRefresh && attachments[txId] !== undefined) return;
    setAttachmentsLoading((prev) => ({ ...prev, [txId]: true }));
    try {
      const res = await fetch(`/api/lampiran?ref_type=pengecatan&ref_id=${txId}`);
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

  const toggleRow = (txId: string) => {
    if (expandedRow === txId) {
      setExpandedRow(null);
    } else {
      setExpandedRow(txId);
      // Selalu force refresh saat expand agar lampiran selalu fresh
      loadAttachments(txId, true);
    }
  };

  // Image compression helper
  const compressImage = (file: File): Promise<{ file: File; base64: string }> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.src = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(img.src);
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        const MAX_WIDTH = 1920;
        const MAX_HEIGHT = 1920;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height = Math.round((height * MAX_WIDTH) / width);
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width = Math.round((width * MAX_HEIGHT) / height);
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          const reader = new FileReader();
          reader.onloadend = () => resolve({ file, base64: reader.result as string });
          reader.onerror = reject;
          reader.readAsDataURL(file);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);

        // Target size under 1MB
        while (dataUrl.length > 1.37 * 1024 * 1024 && quality > 0.3) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }

        fetch(dataUrl)
          .then((res) => res.blob())
          .then((blob) => {
            const compressedFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".jpg", {
              type: "image/jpeg",
              lastModified: file.lastModified,
            });
            resolve({ file: compressedFile, base64: dataUrl });
          })
          .catch(() => {
            const reader = new FileReader();
            reader.onloadend = () => resolve({ file, base64: reader.result as string });
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
      };
      img.onerror = reject;
    });
  };

  const processFiles = async (
    filesList: FileList,
    existing: { file: File; base64: string }[],
    setter: React.Dispatch<React.SetStateAction<{ file: File; base64: string }[]>>
  ) => {
    const validTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    const filesArray = Array.from(filesList);

    // Limit to max 10 total
    if (existing.length + filesArray.length > 10) {
      Swal.fire({
        icon: "warning",
        title: "Batas Jumlah File",
        text: "Maksimal 10 file bukti diperbolehkan.",
      });
      return;
    }

    for (const file of filesArray) {
      // Validate type
      if (!validTypes.includes(file.type.toLowerCase())) {
        Swal.fire({
          icon: "error",
          title: "Format Tidak Diizinkan",
          text: `File "${file.name}" tidak diizinkan. Hanya JPG, JPEG, PNG, WEBP.`,
        });
        continue;
      }

      // Validate size (max 5MB raw)
      if (file.size > 5 * 1024 * 1024) {
        Swal.fire({
          icon: "error",
          title: "File Terlalu Besar",
          text: `File "${file.name}" melebihi batas 5 MB.`,
        });
        continue;
      }

      // Validate duplicate
      const isDuplicate = existing.some(
        (item) =>
          item.file.name === file.name &&
          item.file.size === file.size &&
          item.file.lastModified === file.lastModified
      );
      if (isDuplicate) {
        Swal.fire({
          icon: "info",
          title: "File Duplikat",
          text: `File "${file.name}" sudah ditambahkan.`,
        });
        continue;
      }

      // Compress and add
      try {
        setUploadProgress("Memproses gambar...");
        const result = await compressImage(file);
        setter((prev) => [...prev, result]);
      } catch (err) {
        console.error("Compression error for file: " + file.name, err);
        // Fallback: read raw Base64
        const reader = new FileReader();
        reader.onloadend = () => {
          setter((prev) => [...prev, { file, base64: reader.result as string }]);
        };
        reader.readAsDataURL(file);
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    processFiles(e.target.files, selectedFiles, setSelectedFiles);
    e.target.value = "";
  };

  const handleDoneFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;
    processFiles(e.target.files, selectedDoneFiles, setSelectedDoneFiles);
    e.target.value = "";
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sparepartId || !jumlah || !warnaCat || !tanggalMulai) {
      Swal.fire({
        icon: "warning",
        title: "Perhatian",
        text: "Harap isi field wajib.",
      });
      return;
    }

    if (selectedFiles.length < 1) {
      Swal.fire({
        icon: "warning",
        title: "Evidence Wajib",
        text: "Minimal 1 foto bukti awal wajib dilampirkan.",
      });
      return;
    }

    const selectedSp = spareparts.find((s) => s.id === sparepartId);
    if (selectedSp && Number(jumlah) > selectedSp.stok_belum_dicat) {
      Swal.fire({
        icon: "error",
        title: "Stok Tidak Cukup",
        text: `Stok belum dicat tidak cukup. Sisa stok: ${selectedSp.stok_belum_dicat} pcs.`,
      });
      return;
    }

    const requestId = crypto.randomUUID();

    startTransition(async () => {
      let newId = "";
      try {
        setUploadProgress("Memulai proses pengecatan...");
        const res = await fetch("/api/pengecatan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sparepart_id: sparepartId,
            jumlah: Number(jumlah),
            warna_cat: warnaCat,
            tanggal_mulai: tanggalMulai,
            keterangan,
            request_id: requestId,
          }),
        });

        const data = await res.json();
        if (!data.success) {
          Swal.fire({
            icon: "error",
            title: "Gagal Menyimpan",
            text: data.message || "Gagal menyimpan.",
          });
          setUploadProgress(null);
          return;
        }

        newId = data.data.id;
        const uploadedLampiranIds: string[] = [];

        try {
          if (selectedFiles.length > 0) {
            for (let i = 0; i < selectedFiles.length; i++) {
              const { file, base64 } = selectedFiles[i];
              const percentage = Math.round((i / selectedFiles.length) * 100);
              setUploadProgress(`Uploading evidence... ${i + 1} / ${selectedFiles.length} (${percentage}%)`);

              const pureBase64 = base64.split(",")[1] || base64;
              const uploadRes = await fetch("/api/lampiran", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  ref_type: "pengecatan",
                  ref_id: newId,
                  base64: pureBase64,
                  file_name: file.name,
                  mime_type: file.type,
                  ukuran_bytes: file.size,
                  keterangan: "Foto Sebelum Dicat",
                  attachment_stage: "START",
                }),
              });

              if (!uploadRes.ok) {
                const errJson = await uploadRes.json();
                throw new Error(errJson.message || `Gagal mengunggah file ${file.name}`);
              }
              const uploadData = await uploadRes.json();
              if (uploadData.success && uploadData.data?.id) {
                uploadedLampiranIds.push(uploadData.data.id);
              }
            }
          }
        } catch (uploadErr) {
          console.error("Upload error during Mulai Pengecatan, rolling back transaction...", uploadErr);
          
          await fetch(`/api/pengecatan/${newId}?reason=Gagal%20mengunggah%20evidence%20mulai`, { method: "DELETE" });

          for (const lampId of uploadedLampiranIds) {
            await fetch(`/api/lampiran/${lampId}`, { method: "DELETE" });
          }

          Swal.fire({
            icon: "error",
            title: "Gagal Mengunggah Bukti",
            text: "Gagal mengupload evidence. Silakan coba kembali.",
          });
          setUploadProgress(null);
          return;
        }

        setUploadProgress(null);
        setIsModalOpen(false);
        setAttachments((prev) => {
          const updated = { ...prev };
          delete updated[newId];
          return updated;
        });
        setSparepartId("");
        setJumlah("");
        setWarnaCat("");
        setKeterangan("");
        setSelectedFiles([]);
        
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Proses pengecatan berhasil dimulai!",
          timer: 1500,
          showConfirmButton: false,
        });

        loadData();
      } catch (err) {
        console.error(err);
        Swal.fire({
          icon: "error",
          title: "Gagal",
          text: "Gagal koneksi ke server.",
        });
        setUploadProgress(null);
      }
    });
  };

  const handleOpenDoneModal = (id: string) => {
    const tx = items.find((item) => item.id === id);
    if (!tx) return;
    setSelectedTxId(id);
    setSelectedTxTotal(tx.jumlah);
    setQtySelesai(String(tx.jumlah));
    setQtyReject("0");
    setTanggalSelesai(new Date().toISOString().split("T")[0]);
    setSelectedDoneFiles([]);
    setIsDoneModalOpen(true);
  };

  const handleCompletePainting = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTxId) return;

    const qSelesai = Number(qtySelesai);
    const qReject = Number(qtyReject);

    if (qSelesai <= 0) {
      Swal.fire({
        icon: "warning",
        title: "Perhatian",
        text: "Jumlah selesai harus lebih dari 0.",
      });
      return;
    }
    if (qReject < 0) {
      Swal.fire({
        icon: "warning",
        title: "Perhatian",
        text: "Jumlah reject tidak boleh negatif.",
      });
      return;
    }
    if (qSelesai + qReject !== selectedTxTotal) {
      Swal.fire({
        icon: "error",
        title: "Formula Salah",
        text: `Total Selesai (${qSelesai}) + Reject (${qReject}) harus sama dengan total awal (${selectedTxTotal}).`,
      });
      return;
    }

    if (selectedDoneFiles.length < 1) {
      Swal.fire({
        icon: "warning",
        title: "Evidence Wajib",
        text: "Minimal 1 foto bukti selesai wajib dilampirkan.",
      });
      return;
    }

    startTransition(async () => {
      setUploadProgress("Memulai proses penyelesaian...");
      const uploadedLampiranIds: string[] = [];

      try {
        for (let i = 0; i < selectedDoneFiles.length; i++) {
          const { file, base64 } = selectedDoneFiles[i];
          const percentage = Math.round((i / selectedDoneFiles.length) * 100);
          setUploadProgress(`Uploading evidence... ${i + 1} / ${selectedDoneFiles.length} (${percentage}%)`);

          const pureBase64 = base64.split(",")[1] || base64;
          const uploadRes = await fetch("/api/lampiran", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ref_type: "pengecatan",
              ref_id: selectedTxId,
              base64: pureBase64,
              file_name: file.name,
              mime_type: file.type,
              ukuran_bytes: file.size,
              keterangan: "Foto Selesai Pengecatan",
              attachment_stage: "FINISH",
            }),
          });

          if (!uploadRes.ok) {
            const errJson = await uploadRes.json();
            throw new Error(errJson.message || `Gagal mengunggah file ${file.name}`);
          }
          const uploadData = await uploadRes.json();
          if (uploadData.success && uploadData.data?.id) {
            uploadedLampiranIds.push(uploadData.data.id);
          }
        }

        setUploadProgress("Menyimpan status selesai...");
        const res = await fetch(`/api/pengecatan/${selectedTxId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            qty_selesai: qSelesai,
            qty_reject: qReject,
            tanggal_selesai: tanggalSelesai,
          }),
        });

        const data = await res.json();
        if (!data.success) {
          throw new Error(data.message || "Gagal memperbarui status transaksi.");
        }

        setIsDoneModalOpen(false);
        setSelectedTxId(null);
        setSelectedDoneFiles([]);
        setUploadProgress(null);

        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Pengecatan berhasil diselesaikan!",
          timer: 1500,
          showConfirmButton: false,
        });

        loadData();

      } catch (err) {
        console.error("Error during finish painting process:", err);

        for (const lampId of uploadedLampiranIds) {
          try {
            await fetch(`/api/lampiran/${lampId}`, { method: "DELETE" });
          } catch (delErr) {
            console.error("Cleanup error for lampiran: " + lampId, delErr);
          }
        }

        Swal.fire({
          icon: "error",
          title: "Gagal Menyelesaikan Pengecatan",
          text: "Gagal mengupload evidence. Silakan coba kembali.",
        });
        setUploadProgress(null);
      }
    });
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  const renderGallery = (photos: Lampiran[]) => {
    if (photos.length === 0) {
      return <div className="text-[10px] font-mono text-slate-400 italic py-1">Belum ada bukti foto.</div>;
    }
    return (
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2 mt-1">
        {photos.map((file, idx) => (
          <div
            key={file.id}
            onClick={() => {
              setLightboxImages(photos.map(p => `/api/lampiran/${p.file_id}`));
              setLightboxIndex(idx);
              setZoomScale(1);
            }}
            className="group relative border border-[#E2E0D9] bg-white rounded-sm overflow-hidden aspect-video cursor-pointer hover:border-primary-industrial hover:shadow-xs transition-all flex flex-col justify-between"
          >
            <div className="flex-1 overflow-hidden bg-slate-50 flex items-center justify-center relative">
              {file.mime_type?.startsWith("image/") ? (
                <img
                  src={`/api/lampiran/${file.file_id}`}
                  alt={file.file_name}
                  className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-200"
                />
              ) : (
                <span className="text-xl">📄</span>
              )}
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                <span className="text-white text-[9px] font-mono font-bold bg-black/60 px-1.5 py-0.5">ZOOM</span>
              </div>
            </div>
            <div className="bg-white p-1 border-t border-[#E2E0D9] shrink-0 flex items-center justify-between text-slate-500 font-mono text-[8px]">
              <span className="truncate max-w-[100px]" title={file.file_name}>{file.file_name}</span>
              <a
                href={file.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-primary-industrial font-bold cursor-pointer"
                onClick={(e) => e.stopPropagation()}
                title="Buka di Google Drive"
              >
                ↗
              </a>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const handleDelete = async (id: string) => {
    const { value: reason, isConfirmed } = await Swal.fire({
      title: "Batalkan Transaksi Pengecatan?",
      text: "Stok akan dikembalikan ke asal. Masukkan alasan pembatalan:",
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
      const res = await fetch(`/api/pengecatan/${id}?reason=${encodeURIComponent(reason || "")}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        Swal.fire({
          icon: "success",
          title: "Dibatalkan",
          text: "Transaksi pengecatan berhasil dibatalkan.",
          timer: 1500,
          showConfirmButton: false,
        });
        loadData();
      } else {
        Swal.fire({
          icon: "error",
          title: "Gagal",
          text: data.message || "Gagal membatalkan transaksi.",
        });
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Gagal",
        text: "Gagal koneksi ke server.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Proses Pengecatan
          </h1>
          <p className="text-xs text-slate-500 font-medium">Lacak proses pengecatan sparepart dari awal hingga siap jual</p>
        </div>

        <button
          onClick={() => {
            setSparepartId(spareparts[0]?.id || "");
            setIsModalOpen(true);
          }}
          className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-5 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
          style={{ minHeight: "44px" }}
        >
          <span>🎨</span>
          <span>Mulai Pengecatan</span>
        </button>
      </div>

      {/* Tabs Selector for Pengecatan Status */}
      <div className="flex bg-white p-1 rounded-sm border border-[#E2E0D9] shadow-sm gap-1">
        {(["PROCESSING", "READY"] as const).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 text-center py-2.5 text-xs font-mono font-bold uppercase transition-all cursor-pointer ${
                isSelected
                  ? "bg-primary-industrial text-white"
                  : "text-slate-500 hover:text-slate-700"
              }`}
              style={{ minHeight: "40px" }}
            >
              {tab === "PROCESSING" ? "Sedang Diproses" : "Selesai (Siap Jual)"}
            </button>
          );
        })}
      </div>

      {/* Main List Display */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 bg-slate-200 rounded-sm"></div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12 text-slate-500 font-mono text-xs font-bold uppercase">{error}</div>
      ) : items.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-xs font-mono border border-dashed border-[#E2E0D9] bg-white">
          📭 Tidak ada data pengecatan untuk status ini.
        </div>
      ) : (
        <>
          {/* Mobile View: Cards with Status Strips */}
          <div className="block md:hidden space-y-3">
            {items.map((item) => {
              const isExpanded = expandedRow === item.id;
              const stripColorClass =
                item.status === "PROCESSING"
                  ? "status-strip-warning"
                  : "status-strip-success";

              return (
                <div
                  key={item.id}
                  className={`bg-white border border-[#E2E0D9] rounded-sm shadow-sm overflow-hidden ${stripColorClass}`}
                >
                  <div
                    onClick={() => toggleRow(item.id)}
                    className="p-4 flex items-center justify-between gap-3 cursor-pointer hover:bg-slate-50/50 transition-all"
                  >
                    <div className="truncate flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[9px] font-mono text-slate-400 font-bold">
                          Mulai: {formatDate(item.tanggal_mulai)}
                        </span>
                        <span className="text-[9px] font-mono font-bold bg-slate-100 text-slate-655 px-2 py-0.5 border border-slate-200 uppercase">
                          {item.warna_cat}
                        </span>
                      </div>
                      <h4 className="font-display font-black text-sm text-ink-industrial uppercase mt-1.5 truncate">
                        {item.nama_sparepart}
                      </h4>
                      <p className="text-[10px] font-mono text-slate-500 mt-0.5">
                        {item.status === "READY" ? (
                          <span>Selesai: {item.qty_selesai} &bull; Cacat: {item.qty_reject} &bull; Total: {item.jumlah} PCS</span>
                        ) : (
                          <span>{item.jumlah} PCS</span>
                        )}
                        &bull; {item.kode_barang}
                      </p>
                    </div>

                    <div className="shrink-0 flex items-center gap-3">
                      {item.status === "PROCESSING" && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenDoneModal(item.id);
                          }}
                          className="bg-accent-industrial hover:bg-emerald-800 text-white font-mono font-bold px-3 py-1.5 text-[10px] uppercase cursor-pointer"
                          style={{ minHeight: "36px" }}
                        >
                          Selesai
                        </button>
                      )}
                      {item.status === "READY" && item.tanggal_selesai && (
                        <span className="text-[9px] font-mono font-bold text-accent-industrial border border-emerald-200 bg-emerald-50 px-2 py-1 uppercase">
                          Selesai: {formatDate(item.tanggal_selesai)}
                        </span>
                      )}
                      <span className="text-slate-400 text-xs font-mono">{isExpanded ? "▲" : "▼"}</span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="p-4 bg-slate-50/50 border-t border-[#E2E0D9] space-y-4">
                      {item.keterangan && (
                        <div>
                          <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">Keterangan</span>
                          <p className="text-xs text-slate-650 font-medium">{item.keterangan}</p>
                        </div>
                      )}

                      {/* Display qty_selesai and qty_reject splits for completed items */}
                      {item.status === "READY" && (
                        <div className="grid grid-cols-2 gap-4 bg-white p-3 border border-[#E2E0D9] rounded-sm">
                          <div>
                            <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">Jumlah Selesai</span>
                            <p className="text-sm font-mono font-bold text-accent-industrial">{item.qty_selesai} PCS</p>
                          </div>
                          <div>
                            <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">Jumlah Cacat (Reject)</span>
                            <p className="text-sm font-mono font-bold text-primary-industrial">{item.qty_reject} PCS</p>
                          </div>
                        </div>
                      )}

                      {/* Photo attachments split by stage */}
                      <div className="space-y-3 border-t border-[#E2E0D9] pt-3">
                        {(() => {
                          const atts = attachments[item.id] || [];
                          const startPhotos = atts.filter(f => 
                            f.attachment_stage === "START" || 
                            f.keterangan?.toLowerCase().includes("proses") || 
                            f.keterangan?.toLowerCase().includes("mulai") || 
                            f.keterangan?.toLowerCase().includes("sebelum") ||
                            (!f.attachment_stage || f.attachment_stage.includes("-") || f.attachment_stage.includes("/"))
                          );
                          const endPhotos = atts.filter(f => 
                            f.attachment_stage === "FINISH" || 
                            f.keterangan?.toLowerCase().includes("selesai") ||
                            f.keterangan?.toLowerCase().includes("setelah")
                          );

                          return (
                            <>
                              <div>
                                <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">
                                  Foto Sebelum Pengecatan ({startPhotos.length})
                                </span>
                                {attachmentsLoading[item.id] ? (
                                  <div className="text-[10px] font-mono text-slate-400 animate-pulse">Memuat...</div>
                                ) : attachments[item.id] === undefined ? (
                                  <div className="text-[10px] font-mono text-slate-400 animate-pulse">Memuat...</div>
                                ) : (
                                  renderGallery(startPhotos)
                                )}
                              </div>

                              {item.status === "READY" && (
                                <div>
                                  <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">
                                    Foto Setelah Pengecatan ({endPhotos.length})
                                  </span>
                                  {attachmentsLoading[item.id] ? (
                                    <div className="text-[10px] font-mono text-slate-400 animate-pulse">Memuat...</div>
                                  ) : attachments[item.id] === undefined ? (
                                    <div className="text-[10px] font-mono text-slate-400 animate-pulse">Memuat...</div>
                                  ) : (
                                    renderGallery(endPhotos)
                                  )}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>

                      {/* Info & Hapus */}
                      <div className="flex justify-between items-center pt-3 border-t border-[#E2E0D9]">
                        <span className="text-[9px] font-mono text-slate-400">Petugas: {item.nama_user || "Sistem"}</span>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDelete(item.id);
                          }}
                          className="bg-primary-industrial hover:bg-orange-850 text-white font-mono font-bold text-[10px] uppercase px-3 py-2 transition-all cursor-pointer"
                          style={{ minHeight: "36px" }}
                        >
                          Batalkan Transaksi
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Desktop View: Table */}
          <div className="hidden md:block bg-white border border-[#E2E0D9] shadow-sm rounded-sm overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E2E0D9] bg-slate-50 font-mono font-bold text-[10px] text-slate-400 uppercase">
                  <th className="p-3">Tanggal Mulai</th>
                  <th className="p-3">Item</th>
                  <th className="p-3">Warna Cat</th>
                  <th className="p-3 text-center">Jumlah</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {items.map((item) => {
                  const isExpanded = expandedRow === item.id;
                  return (
                    <React.Fragment key={item.id}>
                      <tr className="hover:bg-slate-50/50 cursor-pointer" onClick={() => toggleRow(item.id)}>
                        <td className="p-3 font-mono">{formatDate(item.tanggal_mulai)}</td>
                        <td className="p-3 font-display font-bold uppercase text-ink-industrial">{item.nama_sparepart}</td>
                        <td className="p-3 font-mono font-bold text-slate-655 uppercase">{item.warna_cat}</td>
                        <td className="p-3 text-center font-mono">
                          {item.status === "READY" ? (
                            <div className="flex flex-col text-[11px] items-center">
                              <span className="text-slate-400 font-medium">Total: {item.jumlah}</span>
                              <span className="text-accent-industrial font-bold">Bagus: {item.qty_selesai}</span>
                              {(item.qty_reject ?? 0) > 0 && <span className="text-primary-industrial font-bold">Cacat: {item.qty_reject}</span>}
                            </div>
                          ) : (
                            item.jumlah
                          )}
                        </td>
                        <td className="p-3 font-mono font-bold">
                          <span
                            className={`px-2 py-0.5 border text-[9px] uppercase ${
                              item.status === "PROCESSING"
                                ? "bg-orange-50 border-orange-200 text-primary-industrial"
                                : "bg-emerald-50 border-emerald-200 text-accent-industrial"
                            }`}
                          >
                            {item.status === "PROCESSING" ? "Sedang Diproses" : "Selesai (Siap Jual)"}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="inline-flex gap-1">
                            {item.status === "PROCESSING" && (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleOpenDoneModal(item.id);
                                }}
                                className="px-2 py-1 bg-accent-industrial hover:bg-emerald-800 text-white font-mono font-bold uppercase text-[9px]"
                              >
                                Selesai
                              </button>
                            )}
                            <button
                              onClick={(e) => {
                                  e.stopPropagation();
                                  toggleRow(item.id);
                              }}
                              className="px-2 py-1 border border-[#E2E0D9] hover:bg-slate-100 font-mono font-bold uppercase text-[9px]"
                            >
                              {isExpanded ? "Tutup" : "Detail"}
                            </button>
                          </div>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={6} className="p-4 bg-slate-50/50 border-y border-[#E2E0D9]">
                            <div className="space-y-3">
                              {item.keterangan && (
                                <p className="text-xs text-slate-650">
                                  <strong className="font-mono text-[9px] uppercase tracking-wider text-slate-400 block mb-1">Keterangan:</strong>
                                  {item.keterangan}
                                </p>
                              )}
                              
                              {item.status === "READY" && (
                                <div className="max-w-xs grid grid-cols-2 gap-4 bg-white p-3 border border-[#E2E0D9] rounded-sm">
                                  <div>
                                    <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">Jumlah Selesai (Bagus)</span>
                                    <p className="text-xs font-mono font-black text-accent-industrial">{item.qty_selesai} PCS</p>
                                  </div>
                                  <div>
                                    <span className="text-[8px] font-mono font-bold text-slate-400 uppercase block mb-1">Jumlah Cacat (Reject)</span>
                                    <p className="text-xs font-mono font-black text-primary-industrial">{item.qty_reject} PCS</p>
                                  </div>
                                </div>
                              )}

                              {/* Photo attachments split by stage */}
                              <div className="space-y-3 border-t border-[#E2E0D9] pt-3">
                                {(() => {
                                  const atts = attachments[item.id] || [];
                                  const startPhotos = atts.filter(f => 
                                    f.attachment_stage === "START" || 
                                    f.keterangan?.toLowerCase().includes("proses") || 
                                    f.keterangan?.toLowerCase().includes("mulai") || 
                                    f.keterangan?.toLowerCase().includes("sebelum") ||
                                    (!f.attachment_stage || f.attachment_stage.includes("-") || f.attachment_stage.includes("/"))
                                  );
                                  const endPhotos = atts.filter(f => 
                                    f.attachment_stage === "FINISH" || 
                                    f.keterangan?.toLowerCase().includes("selesai") ||
                                    f.keterangan?.toLowerCase().includes("setelah")
                                  );

                                  return (
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                      <div>
                                        <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                          Foto Sebelum Pengecatan ({startPhotos.length})
                                        </span>
                                        {attachmentsLoading[item.id] ? (
                                          <span className="text-xs text-slate-400 animate-pulse font-mono">Memuat...</span>
                                        ) : attachments[item.id] === undefined ? (
                                          <span className="text-xs text-slate-400 animate-pulse font-mono">Memuat...</span>
                                        ) : (
                                          renderGallery(startPhotos)
                                        )}
                                      </div>

                                      {item.status === "READY" && (
                                        <div>
                                          <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wider block mb-1">
                                            Foto Setelah Pengecatan ({endPhotos.length})
                                          </span>
                                          {attachmentsLoading[item.id] ? (
                                            <span className="text-xs text-slate-400 animate-pulse font-mono">Memuat...</span>
                                          ) : attachments[item.id] === undefined ? (
                                            <span className="text-xs text-slate-400 animate-pulse font-mono">Memuat...</span>
                                          ) : (
                                            renderGallery(endPhotos)
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })()}
                              </div>
                              <div className="flex justify-between items-center pt-2 border-t border-[#E2E0D9] text-[10px] text-slate-400">
                                <span>Petugas: {item.nama_user || "Sistem"}</span>
                                <button
                                  onClick={() => handleDelete(item.id)}
                                  className="bg-[#B91C1C] hover:bg-red-750 text-white font-mono font-bold uppercase px-3 py-1.5 text-[10px]"
                                >
                                  Batalkan Transaksi
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Form BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => {
          if (!isPending) setIsModalOpen(false);
        }}
        title="Mulai Proses Pengecatan"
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
                  {sp.nama_sparepart.toUpperCase()} ({sp.kode_barang}) - BELUM DICAT: {sp.stok_belum_dicat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Warna Cat *
              </label>
              <input
                type="text"
                required
                value={warnaCat}
                onChange={(e) => setWarnaCat(e.target.value)}
                placeholder="Contoh: Merah Metalik"
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-sans font-bold"
                style={{ minHeight: "44px" }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Tanggal Mulai *
              </label>
              <input
                type="date"
                required
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
                style={{ minHeight: "44px" }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Jumlah yang Dicat *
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
              Keterangan
            </label>
            <textarea
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Memo proses cat"
              rows={2}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial resize-none font-sans"
            />
          </div>

          {/* Photo picker */}
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Foto Sebelum Dicat * (Minimal 1, Maksimal 10 file, Maks 5MB/file)
            </label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileChange}
              className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:border file:border-[#E2E0D9] file:text-xs file:font-mono file:bg-white cursor-pointer"
              style={{ minHeight: "44px" }}
            />

            {selectedFiles.length === 0 && (
              <span className="text-[9px] font-mono text-primary-industrial font-semibold block mt-1">
                * Wajib melampirkan minimal 1 foto bukti awal.
              </span>
            )}

            {selectedFiles.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {selectedFiles.map((item, idx) => (
                  <div
                    key={idx}
                    className="relative group border border-[#E2E0D9] rounded-sm overflow-hidden bg-slate-50 aspect-video flex flex-col justify-between"
                  >
                    <div
                      onClick={() => {
                        setLightboxImages(selectedFiles.map(f => f.base64));
                        setLightboxIndex(idx);
                        setZoomScale(1);
                      }}
                      className="flex-1 overflow-hidden flex items-center justify-center cursor-pointer relative"
                    >
                      {item.file.type.startsWith("image/") ? (
                        <img
                          src={item.base64}
                          alt={item.file.name}
                          className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <span className="text-xl">📄</span>
                      )}
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="text-white text-[9px] font-mono font-bold bg-black/60 px-1.5 py-0.5">PREVIEW</span>
                      </div>
                    </div>
                    <div className="bg-white p-1 border-t border-[#E2E0D9] shrink-0 flex items-center justify-between text-slate-500 font-mono text-[8px]">
                      <span className="truncate max-w-[100px]">{item.file.name}</span>
                      <span>({formatSize(item.file.size)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-black/75 hover:bg-primary-industrial text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] cursor-pointer shadow-md transition-all"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-[10px] font-mono text-slate-400 italic py-2 border border-dashed border-[#E2E0D9] bg-slate-50/50 text-center">
                Belum ada bukti foto.
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending || selectedFiles.length < 1 || selectedFiles.length > 10}
            className="w-full mt-4 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
            style={{ minHeight: "44px" }}
          >
            {isPending ? "Sedang Menyimpan..." : "Mulai Pengecatan"}
          </button>
        </form>
      </BottomSheetModal>

      {/* Done Confirmation BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isDoneModalOpen}
        onClose={() => !isPending && setIsDoneModalOpen(false)}
        title="Konfirmasi Selesai Cat"
      >
        {uploadProgress && (
          <div className="mb-4 p-3 bg-primary-industrial/10 border border-primary-industrial/20 text-primary-industrial text-xs rounded-sm flex items-center gap-3 font-semibold font-mono">
            <div className="w-4 h-4 border-2 border-primary-industrial/30 border-t-primary-industrial rounded-full animate-spin"></div>
            <span>{uploadProgress}</span>
          </div>
        )}

        <form onSubmit={handleCompletePainting} className="space-y-4">
          <div className="p-3 bg-slate-50 border border-[#E2E0D9] text-xs font-mono rounded-sm">
            <div className="flex justify-between mb-1">
              <span>Total Awal Pengecatan:</span>
              <span className="font-bold">{selectedTxTotal} pcs</span>
            </div>
            <div className="flex justify-between text-slate-500">
              <span>Formula:</span>
              <span>Selesai + Cacat = Total</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Jumlah Selesai (Bagus) *
              </label>
              <input
                type="number"
                required
                min={1}
                max={selectedTxTotal}
                value={qtySelesai}
                onChange={(e) => {
                  setQtySelesai(e.target.value);
                  const val = Number(e.target.value);
                  if (val >= 0 && val <= selectedTxTotal) {
                    setQtyReject(String(selectedTxTotal - val));
                  }
                }}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono font-bold"
                style={{ minHeight: "44px" }}
              />
            </div>

            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Jumlah Cacat (Reject) *
              </label>
              <input
                type="number"
                required
                min={0}
                max={selectedTxTotal}
                value={qtyReject}
                onChange={(e) => {
                  setQtyReject(e.target.value);
                  const val = Number(e.target.value);
                  if (val >= 0 && val <= selectedTxTotal) {
                    setQtySelesai(String(selectedTxTotal - val));
                  }
                }}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono font-bold"
                style={{ minHeight: "44px" }}
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Tanggal Selesai Cat *
            </label>
            <input
              type="date"
              required
              value={tanggalSelesai}
              onChange={(e) => setTanggalSelesai(e.target.value)}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono"
              style={{ minHeight: "44px" }}
            />
          </div>

          {/* Photo picker for finishing evidence */}
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1.5">
              Foto Setelah Selesai * (Minimal 1, Maksimal 10 file, Maks 5MB/file)
            </label>
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={handleDoneFileChange}
              className="w-full text-xs text-slate-400 file:mr-2 file:py-1.5 file:px-3 file:border file:border-[#E2E0D9] file:text-xs file:font-mono file:bg-white cursor-pointer"
              style={{ minHeight: "44px" }}
            />

            {selectedDoneFiles.length === 0 && (
              <span className="text-[9px] font-mono text-primary-industrial font-semibold block mt-1">
                * Wajib melampirkan minimal 1 foto bukti selesai.
              </span>
            )}

            {selectedDoneFiles.length > 0 ? (
              <div className="mt-3 grid grid-cols-2 gap-2">
                {selectedDoneFiles.map((item, idx) => (
                  <div
                    key={idx}
                    className="relative group border border-[#E2E0D9] rounded-sm overflow-hidden bg-slate-50 aspect-video flex flex-col justify-between"
                  >
                    <div
                      onClick={() => {
                        setLightboxImages(selectedDoneFiles.map(f => f.base64));
                        setLightboxIndex(idx);
                        setZoomScale(1);
                      }}
                      className="flex-1 overflow-hidden flex items-center justify-center cursor-pointer relative"
                    >
                      {item.file.type.startsWith("image/") ? (
                        <img
                          src={item.base64}
                          alt={item.file.name}
                          className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-200"
                        />
                      ) : (
                        <span className="text-xl">📄</span>
                      )}
                      <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                        <span className="text-white text-[9px] font-mono font-bold bg-black/60 px-1.5 py-0.5">PREVIEW</span>
                      </div>
                    </div>
                    <div className="bg-white p-1 border-t border-[#E2E0D9] shrink-0 flex items-center justify-between text-slate-500 font-mono text-[8px]">
                      <span className="truncate max-w-[100px]">{item.file.name}</span>
                      <span>({formatSize(item.file.size)})</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedDoneFiles((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute top-1 right-1 bg-black/75 hover:bg-primary-industrial text-white rounded-full w-5 h-5 flex items-center justify-center text-[10px] cursor-pointer shadow-md transition-all"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-[10px] font-mono text-slate-400 italic py-2 border border-dashed border-[#E2E0D9] bg-slate-50/50 text-center">
                Belum ada bukti foto.
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={isPending || selectedDoneFiles.length < 1 || selectedDoneFiles.length > 10}
            className="w-full mt-2 bg-accent-industrial hover:bg-emerald-800 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md active:scale-98 transition-all flex items-center justify-center cursor-pointer disabled:opacity-50"
            style={{ minHeight: "44px" }}
          >
            {isPending ? "Sedang Menyimpan..." : "Selesaikan Pengecatan"}
          </button>
        </form>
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
                onClick={() => setZoomScale(z => Math.max(0.5, z - 0.25))}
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
                onClick={() => setZoomScale(z => Math.min(3, z + 0.25))}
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
