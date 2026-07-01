"use client";

import { useState, Suspense, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import LucideIcon from "@/components/ui/LucideIcon";
import Swal from "sweetalert2";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from") || "/dashboard";

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const errorParam = searchParams.get("error");
    if (errorParam === "session_expired") {
      Swal.fire({
        icon: "warning",
        title: "Sesi Berakhir",
        text: "Sesi Anda telah kedaluwarsa atau berakhir. Silakan masuk kembali.",
        confirmButtonColor: "#C2410C",
        customClass: {
          popup: "rounded-none border border-[#E2E0D9] font-sans",
          confirmButton: "rounded-none font-display font-black text-xs uppercase px-4 py-2 bg-primary-industrial hover:bg-orange-850 text-white"
        }
      });
    }
  }, [searchParams]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username || !password) {
      setError("Username dan password wajib diisi");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || "Login gagal");
      }

      router.push(from);
      router.refresh();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Terjadi kesalahan koneksi");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-sm animate-fade-in">
      {/* Brand Header */}
      <div className="flex flex-col items-center mb-8">
        <div className="w-14 h-14 bg-primary-industrial text-white flex items-center justify-center font-display font-black text-2xl uppercase tracking-tighter border-b-4 border-orange-950 mb-3 shadow-sm select-none">
          BM
        </div>
        <h1 className="font-display font-black text-2xl text-ink-industrial uppercase tracking-tight text-center">
          Sparepart BM
        </h1>
        <p className="text-slate-500 text-xs font-mono font-bold uppercase tracking-wider mt-1 text-center">
          Stock Control & Pengecatan
        </p>
      </div>

      {/* Login Card */}
      <div className="bg-white border border-[#E2E0D9] p-6 md:p-8 shadow-md rounded-none relative overflow-hidden status-strip-warning">
        <h2 className="font-display font-black text-sm uppercase text-ink-industrial tracking-wider mb-6">
          Masuk Ke Sistem
        </h2>

        {error && (
          <div className="mb-5 p-3 bg-red-50 border border-red-200 text-alert-industrial text-[11px] font-mono font-bold uppercase rounded-none flex items-center gap-2 animate-fade-in">
            <LucideIcon name="AlertTriangle" size={14} className="text-alert-industrial shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1" htmlFor="username">
              Username
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Masukkan username"
              className="w-full bg-white border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono text-ink-industrial rounded-none"
              style={{ minHeight: "44px" }}
              disabled={loading}
            />
          </div>

          <div>
            <label className="block text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider mb-1" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              className="w-full bg-white border border-[#E2E0D9] px-3 py-2 text-sm focus:outline-none focus:border-primary-industrial font-mono text-ink-industrial rounded-none"
              style={{ minHeight: "44px" }}
              disabled={loading}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 bg-primary-industrial hover:bg-orange-850 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase shadow-md shadow-orange-500/10 active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:pointer-events-none rounded-none"
            style={{ minHeight: "44px" }}
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
            ) : (
              <>
                <span>Masuk</span>
                <LucideIcon name="LogIn" size={14} className="text-white" />
              </>
            )}
          </button>
        </form>
      </div>

      <div className="text-center mt-8">
        <p className="text-[10px] font-mono text-slate-450 uppercase tracking-wider">
          Sistem Inventori &copy; {new Date().getFullYear()} BM Paint. All rights reserved.
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <main className="min-h-screen bg-bg-industrial flex flex-col justify-center items-center p-4 relative overflow-hidden">
      {/* Industrial Grid-like lines overlay (subtle visual style) */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e0d9_1px,transparent_1px),linear-gradient(to_bottom,#e2e0d9_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-30 pointer-events-none"></div>

      <Suspense fallback={
        <div className="text-slate-500 text-xs font-mono font-bold uppercase tracking-wider flex items-center gap-2 animate-pulse">
          <div className="w-4 h-4 border-2 border-slate-400/30 border-t-slate-550 rounded-full animate-spin"></div>
          <span>Memuat halaman login...</span>
        </div>
      }>
        <LoginForm />
      </Suspense>
    </main>
  );
}
