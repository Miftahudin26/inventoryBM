"use client";

import { useEffect, useState, useTransition } from "react";
import BottomSheetModal from "@/components/ui/BottomSheetModal";
import LucideIcon from "@/components/ui/LucideIcon";
import Swal from "sweetalert2";
import type { Role, Permission } from "@/types";

export default function HakAksesPage() {
  const [roles, setRoles] = useState<Role[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");
  const [permissions, setPermissions] = useState<Permission[]>([]);
  
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [loadingPermissions, setLoadingPermissions] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Add Role states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [namaRole, setNamaRole] = useState("");
  const [deskripsi, setDeskripsi] = useState("");

  const [isPending, startTransition] = useTransition();

  const fetchRoles = async () => {
    try {
      setLoadingRoles(true);
      setError(null);
      const res = await fetch("/api/roles");
      const data = await res.json();
      if (data.success) {
        const roleList = data.data || [];
        setRoles(roleList);
        if (roleList.length > 0 && !selectedRoleId) {
          setSelectedRoleId(roleList[0].id);
        }
      }
    } catch (err) {
      setError("Gagal memuat role.");
      console.error(err);
    } finally {
      setLoadingRoles(false);
    }
  };

  const fetchPermissions = async (roleId: string) => {
    if (!roleId) return;
    try {
      setLoadingPermissions(true);
      const res = await fetch(`/api/permissions?role_id=${roleId}`);
      const data = await res.json();
      if (data.success) {
        setPermissions(data.data || []);
      }
    } catch (err) {
      console.error("Gagal memuat hak akses", err);
    } finally {
      setLoadingPermissions(false);
    }
  };

  useEffect(() => {
    fetchRoles();
  }, []);

  useEffect(() => {
    if (selectedRoleId) {
      fetchPermissions(selectedRoleId);
    }
  }, [selectedRoleId]);

  const handleCheckboxChange = (
    permissionId: string,
    action: "can_view" | "can_create" | "can_edit" | "can_delete" | "can_export"
  ) => {
    setPermissions((prev) =>
      prev.map((p) => {
        if (p.id === permissionId) {
          return { ...p, [action]: !p[action] };
        }
        return p;
      })
    );
  };

  const handleSavePermissions = async () => {
    startTransition(async () => {
      try {
        const res = await fetch("/api/permissions", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role_id: selectedRoleId,
            permissions: permissions.map((p) => ({
              id: p.id,
              menu_id: p.menu_id,
              can_view: p.can_view,
              can_create: p.can_create,
              can_edit: p.can_edit,
              can_delete: p.can_delete,
              can_export: p.can_export,
            })),
          }),
        });

        const data = await res.json();
        if (data.success) {
          Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: "Hak akses berhasil diperbarui.",
            timer: 1500,
            showConfirmButton: false,
          });
        } else {
          Swal.fire({
            icon: "error",
            title: "Gagal Menyimpan",
            text: data.message || "Gagal menyimpan.",
          });
        }
      } catch (err) {
        console.error(err);
        Swal.fire({
          icon: "error",
          title: "Kesalahan",
          text: "Gagal menyimpan.",
        });
      }
    });
  };

  const handleAddRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!namaRole) return;

    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nama_role: namaRole, deskripsi }),
      });

      const data = await res.json();
      if (data.success) {
        setIsModalOpen(false);
        setNamaRole("");
        setDeskripsi("");
        fetchRoles();
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Role baru berhasil dibuat.",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Gagal Membuat Role",
          text: data.message || "Gagal membuat role.",
        });
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Kesalahan",
        text: "Gagal menghubungi server.",
      });
    }
  };

  const handleDeleteRole = async (id: string) => {
    const result = await Swal.fire({
      title: "Hapus Role?",
      text: "Apakah Anda yakin ingin menghapus role ini?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus!",
      cancelButtonText: "Batal",
      confirmButtonColor: "#B91C1C",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/roles/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        setSelectedRoleId("");
        fetchRoles();
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Role berhasil dihapus.",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Gagal Menghapus Role",
          text: data.message || "Gagal menghapus role. Pastikan tidak ada user menggunakan role ini.",
        });
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Kesalahan",
        text: "Gagal menghapus role.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Hak Akses & Role
          </h1>
          <p className="text-xs text-slate-500 font-medium">Konfigurasi wewenang dan izin modul per divisi</p>
        </div>

        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-5 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer rounded-none"
          style={{ minHeight: "44px" }}
        >
          <LucideIcon name="Plus" size={16} />
          <span>Role Baru</span>
        </button>
      </div>

      {/* Main Responsive Layout */}
      <div className="flex flex-col lg:flex-row gap-6">
        
        {/* Left Side: Role Selector */}
        <div className="w-full lg:w-64 bg-white p-4 rounded-sm border border-[#E2E0D9] shrink-0">
          <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-2 lg:hidden">
            Pilih Role
          </label>
          {loadingRoles ? (
            <div className="h-16 bg-slate-100 animate-pulse rounded-sm"></div>
          ) : (
            <div className="flex flex-row lg:flex-col overflow-x-auto gap-2 lg:gap-1.5 pb-2 lg:pb-0 no-scrollbar">
              {roles.map((role) => (
                <button
                  key={role.id}
                  onClick={() => setSelectedRoleId(role.id)}
                  className={`px-4 py-3 text-xs font-mono font-bold uppercase transition-all whitespace-nowrap text-left border cursor-pointer rounded-none ${
                    selectedRoleId === role.id
                      ? "bg-primary-industrial text-white border-primary-industrial"
                      : "bg-transparent text-slate-600 border-transparent hover:bg-slate-100"
                  }`}
                  style={{ minHeight: "44px", minWidth: "120px" }}
                >
                  <span className="block truncate">{role.nama_role}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Side: Permissions Matrix */}
        <div className="flex-1 space-y-4">
          <div className="bg-white p-5 rounded-sm border border-[#E2E0D9] shadow-sm">
            
            {/* Action Bar */}
            <div className="flex justify-between items-center border-b border-[#E2E0D9] pb-4 mb-4">
              <div>
                <h3 className="font-display font-black text-sm uppercase text-ink-industrial">Matriks Izin Modul</h3>
                <p className="text-xs text-slate-500">Atur akses view, create, edit, delete, & export</p>
              </div>

              <div className="flex gap-2">
                {selectedRoleId && selectedRoleId !== "role-001" && (
                  <button
                    onClick={() => handleDeleteRole(selectedRoleId)}
                    className="border border-alert-industrial hover:bg-red-50 text-alert-industrial font-mono font-bold px-3 py-2 text-[10px] uppercase transition-all cursor-pointer rounded-none"
                    style={{ minHeight: "36px" }}
                  >
                    Hapus
                  </button>
                )}
                <button
                  onClick={handleSavePermissions}
                  disabled={isPending || loadingPermissions}
                  className="bg-primary-industrial hover:bg-orange-850 text-white font-mono font-bold px-4 py-2 text-[10px] uppercase transition-all cursor-pointer disabled:opacity-50 rounded-none"
                  style={{ minHeight: "36px" }}
                >
                  {isPending ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>

            {loadingPermissions ? (
              <div className="space-y-3 py-6 animate-pulse">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-14 bg-slate-200 rounded-sm"></div>
                ))}
              </div>
            ) : permissions.length === 0 ? (
              <div className="text-center py-12 text-slate-400 font-mono text-xs uppercase border border-dashed border-[#E2E0D9]">
                📭 Silakan pilih atau buat role terlebih dahulu.
              </div>
            ) : (
              // Mobile-Friendly Cards Checklist
              <div className="space-y-3">
                {permissions.map((perm) => (
                  <div
                    key={perm.id}
                    className="p-4 bg-slate-50 border border-[#E2E0D9] flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-sm status-strip-neutral"
                  >
                    <div>
                      <h4 className="font-display font-black text-xs text-ink-industrial uppercase tracking-wide">
                        {perm.menu_nama}
                      </h4>
                      <p className="text-[9px] font-mono text-slate-400">/{perm.menu_slug}</p>
                    </div>

                    <div className="grid grid-cols-5 gap-2 md:gap-4 shrink-0 text-center">
                      {/* View */}
                      <label className="flex flex-col items-center gap-1 cursor-pointer">
                        <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">View</span>
                        <input
                          type="checkbox"
                          checked={perm.can_view}
                          onChange={() => handleCheckboxChange(perm.id, "can_view")}
                          className="w-5 h-5 accent-primary-industrial rounded cursor-pointer"
                        />
                      </label>
                      
                      {/* Create */}
                      <label className="flex flex-col items-center gap-1 cursor-pointer">
                        <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">Create</span>
                        <input
                          type="checkbox"
                          checked={perm.can_create}
                          onChange={() => handleCheckboxChange(perm.id, "can_create")}
                          className="w-5 h-5 accent-primary-industrial rounded cursor-pointer"
                        />
                      </label>

                      {/* Edit */}
                      <label className="flex flex-col items-center gap-1 cursor-pointer">
                        <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">Edit</span>
                        <input
                          type="checkbox"
                          checked={perm.can_edit}
                          onChange={() => handleCheckboxChange(perm.id, "can_edit")}
                          className="w-5 h-5 accent-primary-industrial rounded cursor-pointer"
                        />
                      </label>

                      {/* Delete */}
                      <label className="flex flex-col items-center gap-1 cursor-pointer">
                        <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">Del</span>
                        <input
                          type="checkbox"
                          checked={perm.can_delete}
                          onChange={() => handleCheckboxChange(perm.id, "can_delete")}
                          className="w-5 h-5 accent-primary-industrial rounded cursor-pointer"
                        />
                      </label>

                      {/* Export */}
                      <label className="flex flex-col items-center gap-1 cursor-pointer">
                        <span className="text-[8px] font-mono font-bold text-slate-450 uppercase">Exp</span>
                        <input
                          type="checkbox"
                          checked={perm.can_export}
                          onChange={() => handleCheckboxChange(perm.id, "can_export")}
                          className="w-5 h-5 accent-primary-industrial rounded cursor-pointer"
                        />
                      </label>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Form BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Tambah Role Baru"
      >
        <form onSubmit={handleAddRole} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Nama Role *
            </label>
            <input
              type="text"
              required
              value={namaRole}
              onChange={(e) => setNamaRole(e.target.value)}
              placeholder="Contoh: Staff Paint"
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-sans font-bold rounded-none"
              style={{ minHeight: "44px" }}
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Deskripsi (Opsional)
            </label>
            <textarea
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Deskripsi singkat tugas role ini"
              rows={3}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial resize-none font-sans rounded-none"
            />
          </div>

          <button
            type="submit"
            className="w-full mt-4 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer rounded-none"
            style={{ minHeight: "44px" }}
          >
            Buat Role
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
