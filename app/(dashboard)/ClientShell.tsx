"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { SessionPayload } from "@/types";
import syncCoordinator from "@/lib/cache/syncCoordinator";
import LucideIcon from "@/components/ui/LucideIcon";

interface ClientShellProps {
  children: React.ReactNode;
  session: SessionPayload;
}

export default function ClientShell({ children, session }: ClientShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isBottomSheetOpen, setIsBottomSheetOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState({
    isOnline: true,
    isSyncing: false,
    pendingCount: 0,
  });

  useEffect(() => {
    const unsubscribe = syncCoordinator.subscribe((status) => {
      setSyncStatus(status);
    });
    return () => unsubscribe();
  }, []);

  const permissions = session.permissions || [];

  const allMenus = [
    { name: "Dashboard", slug: "dashboard", href: "/dashboard", icon: "LayoutDashboard" },
    { name: "Master Barang", slug: "stok-barang", href: "/stok-barang", icon: "Package" },
    { name: "Barang Masuk", slug: "barang-masuk", href: "/barang-masuk", icon: "PackagePlus" },
    { name: "Pengecatan", slug: "pengecatan", href: "/pengecatan", icon: "Paintbrush" },
    { name: "Barang Keluar", slug: "barang-keluar", href: "/barang-keluar", icon: "PackageMinus" },
    { name: "Laporan", slug: "laporan", href: "/laporan", icon: "FileBarChart" },
    { name: "Manajemen User", slug: "manajemen-user", href: "/manajemen-user", icon: "Users" },
    { name: "Hak Akses", slug: "hak-akses", href: "/hak-akses", icon: "Shield" },
  ];

  // Filter menus based on permissions
  const allowedMenus = allMenus.filter((menu) => {
    if (session.role_id === "role-001" || session.role_name?.toLowerCase() === "admin") {
      return true;
    }
    const perm = permissions.find((p) => p.menu_slug === menu.slug);
    return perm ? perm.can_view : false;
  });

  const handleLogout = async () => {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      if (res.ok) {
        router.push("/login");
        router.refresh();
      }
    } catch (err) {
      console.error("Gagal logout", err);
    }
  };

  // Primary mobile bottom navigation tabs (Dashboard, Stok Barang, Barang Masuk, Pengecatan)
  const mobilePrimaryTabs = allowedMenus.filter((m) =>
    ["dashboard", "stok-barang", "barang-masuk", "pengecatan"].includes(m.slug)
  );

  // Extra menus for Bottom Sheet
  const mobileExtraMenus = allowedMenus.filter(
    (m) => !["dashboard", "stok-barang", "barang-masuk", "pengecatan"].includes(m.slug)
  );

  return (
    <div className="min-h-screen bg-bg-industrial text-ink-industrial flex flex-col lg:flex-row pb-20 lg:pb-0">
      
      {/* Sidebar - Desktop Only (lg breakpoint) */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-white border-r border-[#E2E0D9] min-h-screen sticky top-0">
        {/* Sidebar Header */}
        <div className="p-6 border-b border-[#E2E0D9] flex items-center gap-3">
          <div className="w-9 h-9 bg-primary-industrial text-white flex items-center justify-center font-display font-black text-lg">
            BM
          </div>
          <div>
            <h1 className="font-display font-black text-sm tracking-tight text-ink-industrial uppercase leading-none">
              Sparepart BM
            </h1>
            <span className="text-[10px] font-mono text-slate-500 font-semibold uppercase tracking-wider">
              Stock Control
            </span>
          </div>
        </div>

        {/* Sidebar Menu */}
        <nav className="flex-1 px-3 py-6 space-y-1 overflow-y-auto">
          {allowedMenus.map((menu) => {
            const isActive = pathname === menu.href;
            return (
              <Link
                key={menu.slug}
                href={menu.href}
                className={`flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-all border ${
                  isActive
                    ? "bg-primary-industrial text-white border-primary-industrial"
                    : "bg-transparent text-slate-650 hover:bg-slate-100 hover:text-ink-industrial border-transparent"
                }`}
                style={{ minHeight: "44px" }}
              >
                <LucideIcon name={menu.icon} className={isActive ? "text-white" : "text-slate-450"} size={18} />
                <span className="font-sans font-bold tracking-tight">{menu.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer / User Profile */}
        <div className="p-4 border-t border-[#E2E0D9] flex items-center justify-between gap-3 bg-[#FDFDFD]">
          <div className="truncate">
            <p className="text-xs font-mono font-bold text-ink-industrial truncate">{session.nama}</p>
            <p className="text-[10px] text-slate-500 font-mono capitalize tracking-wide truncate">
              {session.role_name}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="p-2 border border-[#E2E0D9] hover:bg-red-50 text-slate-550 hover:text-primary-industrial transition-all cursor-pointer flex items-center justify-center"
            title="Keluar"
            style={{ minWidth: "40px", minHeight: "40px" }}
          >
            <LucideIcon name="LogOut" size={18} />
          </button>
        </div>
      </aside>

      {/* Top Sticky Header - Mobile First */}
      <header className="lg:hidden sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2E0D9] px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-primary-industrial text-white flex items-center justify-center font-display font-black text-md">
            BM
          </div>
          <span className="font-display font-black text-sm text-ink-industrial uppercase tracking-tight">
            Sparepart BM
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="relative">
            <button
              onClick={() => setIsProfileOpen(!isProfileOpen)}
              className="w-9 h-9 border border-[#E2E0D9] bg-white flex items-center justify-center font-mono font-black text-sm uppercase text-primary-industrial focus:outline-none cursor-pointer"
              style={{ minWidth: "44px", minHeight: "44px" }}
            >
              {session.nama.charAt(0)}
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-48 bg-white border border-[#E2E0D9] p-2 shadow-lg animate-fade-in z-50 rounded-sm">
                <div className="px-3 py-2 border-b border-[#E2E0D9] mb-1">
                  <p className="text-[9px] font-mono font-bold text-slate-400">LOGGED IN</p>
                  <p className="text-xs font-mono font-bold text-ink-industrial truncate">{session.nama}</p>
                  <p className="text-[10px] text-slate-500 capitalize">{session.role_name}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-3 py-2.5 text-left text-xs text-primary-industrial hover:bg-red-55/10 transition-all font-bold cursor-pointer"
                >
                  <LucideIcon name="LogOut" size={14} className="text-primary-industrial" /> Keluar
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Content Area */}
      <main className="flex-1 p-4 lg:p-8 max-w-7xl mx-auto w-full">
        {children}
      </main>

      {/* Mobile Bottom Navigation Bar (< lg breakpoint) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-[#E2E0D9] px-1 py-1.5 flex justify-around items-center">
        {mobilePrimaryTabs.map((menu) => {
          const isActive = pathname === menu.href;
          return (
            <Link
              key={menu.slug}
              href={menu.href}
              className={`flex flex-col items-center justify-center gap-0.5 py-1 px-2 transition-all rounded-sm ${
                isActive ? "text-primary-industrial font-bold" : "text-slate-400"
              }`}
              style={{ minWidth: "56px", minHeight: "44px" }}
            >
              <LucideIcon name={menu.icon} className={isActive ? "text-primary-industrial" : "text-slate-400"} size={18} />
              <span className="text-[10px] font-mono uppercase tracking-tight">{menu.name.split(" ")[0]}</span>
            </Link>
          );
        })}
        {/* Toggle More Menu Bottom Sheet */}
        <button
          onClick={() => setIsBottomSheetOpen(true)}
          className="flex flex-col items-center justify-center gap-0.5 py-1 px-2 text-slate-400 cursor-pointer"
          style={{ minWidth: "56px", minHeight: "44px" }}
        >
          <LucideIcon name="Menu" className="text-slate-400" size={18} />
          <span className="text-[10px] font-mono uppercase tracking-tight">Lainnya</span>
        </button>
      </nav>

      {/* Mobile Bottom Sheet Drawer */}
      {isBottomSheetOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex animate-fade-in">
          {/* Dark Backdrop */}
          <div
            className="fixed inset-0 bg-ink-industrial/60 backdrop-blur-xs"
            onClick={() => setIsBottomSheetOpen(false)}
          ></div>

          {/* Bottom Sheet Modal Panel */}
          <div className="relative mt-auto w-full max-h-[85vh] bg-white border-t border-[#E2E0D9] p-6 overflow-y-auto z-10 animate-drawer-up rounded-t-xl flex flex-col">
            
            {/* Sheet Handle */}
            <div className="w-12 h-1.5 bg-slate-300 rounded-full mx-auto mb-6 shrink-0"></div>

            <div className="flex items-center justify-between pb-4 border-b border-[#E2E0D9] mb-4 shrink-0">
              <span className="font-display font-black text-sm uppercase tracking-wide">Menu Tambahan</span>
              <button
                onClick={() => setIsBottomSheetOpen(false)}
                className="p-1.5 border border-[#E2E0D9] text-xs font-mono cursor-pointer flex items-center justify-center"
                style={{ minWidth: "36px", minHeight: "36px" }}
              >
                <LucideIcon name="X" size={14} />
              </button>
            </div>

            {/* List of remaining menus */}
            <nav className="flex-1 space-y-1.5 py-2">
              {mobileExtraMenus.length === 0 ? (
                <p className="text-xs text-slate-400 italic text-center py-4">Tidak ada menu tambahan.</p>
              ) : (
                mobileExtraMenus.map((menu) => {
                  const isActive = pathname === menu.href;
                  return (
                    <Link
                      key={menu.slug}
                      href={menu.href}
                      onClick={() => setIsBottomSheetOpen(false)}
                      className={`flex items-center gap-3 px-4 py-3 text-sm font-semibold transition-all border ${
                        isActive
                          ? "bg-primary-industrial text-white border-primary-industrial"
                          : "bg-transparent text-slate-600 hover:bg-slate-100 border-transparent"
                      }`}
                      style={{ minHeight: "44px" }}
                    >
                      <LucideIcon name={menu.icon} className={isActive ? "text-white" : "text-slate-450"} size={18} />
                      <span className="font-sans font-bold tracking-tight">{menu.name}</span>
                    </Link>
                  );
                })
              )}
            </nav>

            <div className="pt-4 border-t border-[#E2E0D9] mt-6 shrink-0">
              <button
                onClick={() => {
                  setIsBottomSheetOpen(false);
                  handleLogout();
                }}
                className="w-full bg-[#B91C1C] hover:bg-red-750 text-white font-display font-black py-3 px-4 text-xs tracking-wider uppercase flex items-center justify-center gap-2 cursor-pointer"
                style={{ minHeight: "44px" }}
              >
                <LucideIcon name="LogOut" size={14} /> Keluar
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Floating Status / Offline Sync Pill */}
      {(!syncStatus.isOnline || syncStatus.pendingCount > 0 || syncStatus.isSyncing) && (
        <div className="fixed bottom-24 lg:bottom-6 right-4 lg:right-6 z-50 max-w-xs bg-white border border-[#E2E0D9] shadow-lg p-3 animate-fade-in flex flex-col gap-2 rounded-none">
          <div className="flex items-center gap-3">
            {/* Status dot */}
            <div className="relative flex h-3.5 w-3.5 shrink-0">
              {syncStatus.isSyncing && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary-industrial opacity-75"></span>
              )}
              <span className={`relative inline-flex rounded-full h-3.5 w-3.5 ${
                !syncStatus.isOnline
                  ? 'bg-alert-industrial'
                  : syncStatus.isSyncing
                  ? 'bg-primary-industrial'
                  : 'bg-accent-industrial'
              }`}></span>
            </div>

            {/* Info text */}
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-mono font-bold tracking-tight uppercase leading-none text-ink-industrial">
                {!syncStatus.isOnline ? 'MODE OFFLINE' : syncStatus.isSyncing ? 'MENYINKRONKAN' : 'ONLINE'}
              </p>
              <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                {syncStatus.pendingCount > 0 
                  ? `${syncStatus.pendingCount} tindakan tertunda` 
                  : syncStatus.isSyncing 
                  ? 'Mengunggah perubahan...' 
                  : 'Semua data sinkron'}
              </p>
            </div>
          </div>

          {/* Sync action button */}
          {syncStatus.isOnline && syncStatus.pendingCount > 0 && (
            <button
              onClick={() => syncCoordinator.syncOfflineQueue()}
              disabled={syncStatus.isSyncing}
              className="mt-1 w-full bg-ink-industrial text-white hover:bg-primary-industrial disabled:bg-slate-350 text-[10px] font-mono font-bold py-1.5 px-2 border border-transparent transition-all uppercase tracking-wider text-center cursor-pointer"
            >
              {syncStatus.isSyncing ? 'Sedang Sinkron...' : 'Sinkronkan Sekarang'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
