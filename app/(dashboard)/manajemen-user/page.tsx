"use client";

import { useEffect, useState, useTransition } from "react";
import BottomSheetModal from "@/components/ui/BottomSheetModal";
import LucideIcon from "@/components/ui/LucideIcon";
import Swal from "sweetalert2";
import type { User, Role } from "@/types";

export default function ManajemenUserPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Form modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [nama, setNama] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [roleId, setRoleId] = useState("");
  const [status, setStatus] = useState<"aktif" | "nonaktif">("aktif");

  const [isPending, startTransition] = useTransition();

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const [userRes, roleRes] = await Promise.all([
        fetch("/api/users").then((res) => res.json()),
        fetch("/api/roles").then((res) => res.json()),
      ]);

      if (userRes.success) setUsers(userRes.data || []);
      if (roleRes.success) setRoles(roleRes.data || []);
    } catch (err) {
      setError("Gagal memuat data pengguna.");
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleOpenAddModal = () => {
    setEditingUser(null);
    setNama("");
    setUsername("");
    setPassword("");
    setRoleId(roles[0]?.id || "");
    setStatus("aktif");
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (user: User) => {
    setEditingUser(user);
    setNama(user.nama);
    setUsername(user.username);
    setPassword("");
    setRoleId(user.role_id);
    setStatus(user.status);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama || !username || !roleId) {
      Swal.fire({
        icon: "warning",
        title: "Peringatan",
        text: "Harap lengkapi field wajib.",
      });
      return;
    }

    startTransition(async () => {
      try {
        const payload: Record<string, unknown> = {
          nama,
          username,
          role_id: roleId,
          status,
        };

        if (password) {
          payload.password = password;
        }

        let res;
        if (editingUser) {
          res = await fetch(`/api/users/${editingUser.id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        } else {
          res = await fetch("/api/users", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
        }

        const data = await res.json();
        if (data.success) {
          setIsModalOpen(false);
          loadData();
          Swal.fire({
            icon: "success",
            title: "Berhasil",
            text: editingUser ? "Data pengguna berhasil diperbarui!" : "Pengguna baru berhasil ditambahkan!",
            timer: 1500,
            showConfirmButton: false,
          });
        } else {
          Swal.fire({
            icon: "error",
            title: "Gagal Menyimpan",
            text: data.message || "Gagal menyimpan data.",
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
    });
  };

  const handleDelete = async (id: string) => {
    const result = await Swal.fire({
      title: "Hapus Pengguna?",
      text: "Apakah Anda yakin ingin menghapus pengguna ini?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus!",
      cancelButtonText: "Batal",
      confirmButtonColor: "#B91C1C",
    });

    if (!result.isConfirmed) return;

    try {
      const res = await fetch(`/api/users/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (data.success) {
        loadData();
        Swal.fire({
          icon: "success",
          title: "Berhasil",
          text: "Pengguna berhasil dihapus!",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        Swal.fire({
          icon: "error",
          title: "Gagal Menghapus",
          text: data.message || "Gagal menghapus.",
        });
      }
    } catch (err) {
      console.error(err);
      Swal.fire({
        icon: "error",
        title: "Kesalahan",
        text: "Gagal menghapus.",
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl md:text-3xl text-ink-industrial uppercase tracking-tight">
            Manajemen User
          </h1>
          <p className="text-xs text-slate-500 font-medium">Kelola daftar pengguna dan hak akses operasional</p>
        </div>

        <button
          onClick={handleOpenAddModal}
          className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-5 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer rounded-none"
          style={{ minHeight: "44px" }}
        >
          <LucideIcon name="UserPlus" size={16} />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      {/* Main List Container */}
      {loading ? (
        <div className="space-y-4 animate-pulse">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-slate-200 rounded-sm"></div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-12 text-slate-500 font-mono text-xs font-bold uppercase">{error}</div>
      ) : users.length === 0 ? (
        <div className="text-center py-12 text-slate-400 text-sm font-mono border border-dashed border-[#E2E0D9] bg-white">
          📭 Belum ada pengguna terdaftar.
        </div>
      ) : (
        <>
          {/* Mobile View: Cards */}
          <div className="block md:hidden space-y-3">
            {users.map((user) => {
              const isAktif = user.status === "aktif";
              return (
                <div
                  key={user.id}
                  className={`bg-white border border-[#E2E0D9] p-4 flex justify-between items-start rounded-sm shadow-sm relative overflow-hidden ${
                    isAktif ? "status-strip-success" : "status-strip-neutral"
                  }`}
                >
                  <div className="space-y-1 truncate pr-3">
                    <div className="flex items-center gap-2">
                      <h3 className="font-display font-black text-sm text-ink-industrial uppercase truncate">{user.nama}</h3>
                      <span
                        className={`text-[8px] font-mono font-bold uppercase px-2 py-0.5 border ${
                          isAktif
                            ? "bg-emerald-50 text-accent-industrial border-emerald-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        }`}
                      >
                        {user.status}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-slate-400">@{user.username}</p>
                    <div className="pt-2">
                      <span className="text-[9px] font-mono font-bold bg-slate-50 text-slate-700 px-2 py-0.5 border border-slate-200 uppercase">
                        {user.role_name || "Staff"}
                      </span>
                    </div>
                    {user.last_login && (
                      <p className="text-[9px] font-mono text-slate-400 pt-2">
                        Last Login: {user.last_login}
                      </p>
                    )}
                  </div>

                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleOpenEditModal(user)}
                      className="p-2 border border-[#E2E0D9] hover:bg-slate-100 text-xs cursor-pointer flex items-center justify-center rounded-none"
                      style={{ minWidth: "36px", minHeight: "36px" }}
                      title="Edit"
                    >
                      <LucideIcon name="Pencil" size={14} className="text-slate-600" />
                    </button>
                    <button
                      onClick={() => handleDelete(user.id)}
                      className="p-2 border border-red-200 hover:bg-red-50 text-xs text-alert-industrial cursor-pointer flex items-center justify-center rounded-none"
                      style={{ minWidth: "36px", minHeight: "36px" }}
                      title="Hapus"
                    >
                      <LucideIcon name="Trash2" size={14} className="text-alert-industrial" />
                    </button>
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
                  <th className="p-3">Nama</th>
                  <th className="p-3">Username</th>
                  <th className="p-3">Role</th>
                  <th className="p-3 text-center">Status</th>
                  <th className="p-3">Login Terakhir</th>
                  <th className="p-3 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E0D9]">
                {users.map((user) => (
                  <tr key={user.id} className="hover:bg-slate-50/50">
                    <td className="p-3 font-sans font-bold text-ink-industrial">{user.nama}</td>
                    <td className="p-3 font-mono text-slate-500">@{user.username}</td>
                    <td className="p-3 font-display font-bold uppercase text-[10px] text-slate-650">{user.role_name || "Staff"}</td>
                    <td className="p-3 text-center">
                      <span
                        className={`text-[9px] font-mono font-bold uppercase px-2 py-0.5 border ${
                          user.status === "aktif"
                            ? "bg-emerald-50 text-accent-industrial border-emerald-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        }`}
                      >
                        {user.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono text-slate-400">{user.last_login || "-"}</td>
                    <td className="p-3 text-center">
                      <div className="inline-flex gap-1.5">
                        <button
                          onClick={() => handleOpenEditModal(user)}
                          className="p-1.5 border border-[#E2E0D9] hover:bg-slate-100 text-[10px] cursor-pointer flex items-center justify-center rounded-none"
                          style={{ minWidth: "28px", minHeight: "28px" }}
                          title="Edit"
                        >
                          <LucideIcon name="Pencil" size={12} className="text-slate-650" />
                        </button>
                        <button
                          onClick={() => handleDelete(user.id)}
                          className="p-1.5 border border-red-200 hover:bg-red-50 text-[10px] text-alert-industrial cursor-pointer flex items-center justify-center rounded-none"
                          style={{ minWidth: "28px", minHeight: "28px" }}
                          title="Hapus"
                        >
                          <LucideIcon name="Trash2" size={12} className="text-alert-industrial" />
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

      {/* Form BottomSheet / Modal */}
      <BottomSheetModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingUser ? "Edit Pengguna" : "Tambah Pengguna"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Nama Lengkap *
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={(e) => setNama(e.target.value)}
              placeholder="Masukkan nama lengkap"
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-sans font-bold rounded-none"
              style={{ minHeight: "44px" }}
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Username *
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono rounded-none"
              style={{ minHeight: "44px" }}
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
              Password {editingUser && "(Kosongkan jika tidak diganti)"}
            </label>
            <input
              type="password"
              required={!editingUser}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingUser ? "Masukkan password baru jika diganti" : "Masukkan password"}
              className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono rounded-none"
              style={{ minHeight: "44px" }}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Role *
              </label>
              <select
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2.5 text-sm focus:outline-none focus:border-primary-industrial font-mono rounded-none"
                style={{ minHeight: "44px" }}
              >
                {roles.map((role) => (
                  <option key={role.id} value={role.id}>
                    {role.nama_role.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1">
                Status *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "aktif" | "nonaktif")}
                className="w-full bg-slate-50 border border-[#E2E0D9] px-3 py-2.5 text-sm focus:outline-none focus:border-primary-industrial font-mono rounded-none"
                style={{ minHeight: "44px" }}
              >
                <option value="aktif">AKTIF</option>
                <option value="nonaktif">NON-AKTIF</option>
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={isPending}
            className="w-full mt-4 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center cursor-pointer rounded-none"
            style={{ minHeight: "44px" }}
          >
            {isPending ? "Sedang Menyimpan..." : "Simpan Pengguna"}
          </button>
        </form>
      </BottomSheetModal>
    </div>
  );
}
