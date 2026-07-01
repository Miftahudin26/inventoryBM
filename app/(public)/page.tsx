import { getSession } from "@/lib/auth/session";
import Link from "next/link";
import { 
  Package, 
  Layers, 
  Database, 
  Zap, 
  ArrowRight, 
  LogIn, 
  LayoutDashboard,
  Activity,
  Server,
  Workflow
} from "lucide-react";
import RealtimePreview from "./RealtimePreview";

export default async function HomePage() {
  const session = await getSession();

  return (
    <div className="min-h-screen bg-bg-industrial text-ink-industrial flex flex-col font-sans relative overflow-x-hidden">
      {/* Subtle Industrial Grid Background */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e0d9_1px,transparent_1px),linear-gradient(to_bottom,#e2e0d9_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_55%,#000_80%,transparent_100%)] opacity-25 pointer-events-none z-0"></div>

      {/* Decorative metal-like stencil borders top/bottom */}
      <div className="h-2 bg-gradient-to-r from-primary-industrial via-orange-600 to-amber-600 w-full z-10"></div>

      {/* Header */}
      <header className="border-b border-[#E2E0D9] bg-white/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-industrial text-white flex items-center justify-center font-display font-black text-xl uppercase tracking-tighter border-b-2 border-orange-950 shadow-sm select-none">
              BM
            </div>
            <div>
              <span className="font-display font-black text-lg text-ink-industrial uppercase tracking-tight block leading-none">
                Sparepart BM
              </span>
              <span className="text-[10px] font-mono font-bold text-slate-500 uppercase tracking-widest">
                Paint & Stock Control
              </span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {session ? (
              <div className="flex items-center gap-3">
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-none border border-[#E2E0D9] bg-bg-industrial text-[10px] font-mono font-bold text-slate-600 uppercase">
                  <span className="w-1.5 h-1.5 rounded-full bg-accent-industrial animate-pulse"></span>
                  {session.nama} ({session.role_name})
                </span>
                <Link
                  href="/dashboard"
                  className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black text-xs uppercase px-4 py-2 border-b-2 border-orange-950 flex items-center gap-2 tracking-wider transition-all select-none active:scale-98"
                >
                  <span>Dashboard</span>
                  <LayoutDashboard size={14} />
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black text-xs uppercase px-4 py-2 border-b-2 border-orange-950 flex items-center gap-2 tracking-wider transition-all select-none active:scale-98"
              >
                <span>Masuk</span>
                <LogIn size={14} />
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative py-16 md:py-24 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Hero Text */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 border border-primary-industrial/30 bg-primary-industrial/5 text-primary-industrial text-[10px] font-mono font-black uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-none bg-primary-industrial animate-pulse"></span>
                Industrial Utility & Caching Engine v4
              </div>

              <h1 className="font-display font-black text-4xl sm:text-5xl md:text-6xl text-ink-industrial uppercase tracking-tight leading-[0.95]">
                SISTEM KONTROL STOK <br />
                <span className="text-primary-industrial">& PENGCATAN</span> SPAREPART
              </h1>

              <p className="text-slate-600 text-sm sm:text-base leading-relaxed max-w-xl font-sans">
                Aplikasi operasional harian bengkel & gudang BM Paint. Didesain untuk HP di lantai gudang dan desktop di kantor admin. Responsif, instan dengan caching TanStack Query, dan tahan gangguan sinyal.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 pt-2">
                {session ? (
                  <Link
                    href="/dashboard"
                    className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black text-sm uppercase px-8 py-3.5 border-b-4 border-orange-950 flex items-center justify-center gap-3 tracking-wider transition-all shadow-md shadow-orange-500/10 active:translate-y-0.5 active:border-b-2"
                  >
                    <span>Masuk Ke Dashboard</span>
                    <LayoutDashboard size={18} />
                  </Link>
                ) : (
                  <Link
                    href="/login"
                    className="bg-primary-industrial hover:bg-orange-850 text-white font-display font-black text-sm uppercase px-8 py-3.5 border-b-4 border-orange-950 flex items-center justify-center gap-3 tracking-wider transition-all shadow-md shadow-orange-500/10 active:translate-y-0.5 active:border-b-2"
                  >
                    <span>Masuk Ke Sistem</span>
                    <LogIn size={18} />
                  </Link>
                )}
                
                <a
                  href="#fitur"
                  className="bg-white hover:bg-bg-industrial text-ink-industrial font-display font-black text-sm uppercase px-8 py-3.5 border border-[#E2E0D9] border-b-4 border-b-slate-400 flex items-center justify-center gap-2 tracking-wider transition-all active:translate-y-0.5 active:border-b"
                >
                  <span>Pelajari Fitur</span>
                  <ArrowRight size={18} />
                </a>
              </div>
            </div>

            {/* Hero Dashboard Mini Preview */}
            <div className="lg:col-span-5 relative">
              <RealtimePreview />
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid Section */}
      <section id="fitur" className="py-16 bg-white border-y border-[#E2E0D9] relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <h2 className="font-display font-black text-2xl sm:text-3xl text-ink-industrial uppercase tracking-tight">
              ALUR KERJA OPERASIONAL GUDANG MODERN
            </h2>
            <div className="h-1 w-20 bg-primary-industrial mx-auto"></div>
            <p className="text-slate-500 text-sm font-sans">
              Setiap modul dalam sistem didesain khusus untuk memenuhi kebutuhan lapangan, menyederhanakan birokrasi input, serta menjamin keakuratan stok.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Feature 1 */}
            <div className="bg-bg-industrial border border-[#E2E0D9] p-6 relative overflow-hidden group hover:shadow-md transition-all rounded-none status-strip-neutral">
              <div className="w-12 h-12 bg-white border border-[#E2E0D9] text-ink-industrial flex items-center justify-center mb-5 group-hover:bg-primary-industrial group-hover:text-white group-hover:border-primary-industrial transition-all">
                <Package size={22} />
              </div>
              <h3 className="font-display font-bold text-lg text-ink-industrial uppercase tracking-tight mb-2">
                Kontrol Stok Presisi
              </h3>
              <p className="text-slate-650 text-xs leading-relaxed">
                Pencatatan barang masuk (IN), mutasi status (MOVE), dan barang keluar (OUT) terintegrasi langsung dengan database Google Sheets secara aman.
              </p>
            </div>

            {/* Feature 2 */}
            <div className="bg-bg-industrial border border-[#E2E0D9] p-6 relative overflow-hidden group hover:shadow-md transition-all rounded-none status-strip-warning">
              <div className="w-12 h-12 bg-white border border-[#E2E0D9] text-primary-industrial flex items-center justify-center mb-5 group-hover:bg-primary-industrial group-hover:text-white group-hover:border-primary-industrial transition-all">
                <Layers size={22} />
              </div>
              <h3 className="font-display font-bold text-lg text-ink-industrial uppercase tracking-tight mb-2">
                Split Qty Pengecatan
              </h3>
              <p className="text-slate-655 text-xs leading-relaxed">
                Mencatat hasil pengecatan dengan pemisah kuantitas Bagus (<span className="text-accent-industrial font-bold">qty_selesai</span>) vs Cacat (stok reject) yang otomatis dikembalikan ke stok belum dicat.
              </p>
            </div>

            {/* Feature 3 */}
            <div className="bg-bg-industrial border border-[#E2E0D9] p-6 relative overflow-hidden group hover:shadow-md transition-all rounded-none status-strip-success">
              <div className="w-12 h-12 bg-white border border-[#E2E0D9] text-accent-industrial flex items-center justify-center mb-5 group-hover:bg-primary-industrial group-hover:text-white group-hover:border-primary-industrial transition-all">
                <Activity size={22} />
              </div>
              <h3 className="font-display font-bold text-lg text-ink-industrial uppercase tracking-tight mb-2">
                Audit Trail Immutable
              </h3>
              <p className="text-slate-600 text-xs leading-relaxed">
                Setiap mutasi stok diabadikan secara permanen di lembar log audit trail. Transaksi void ditandai terpisah untuk menjamin transparansi data.
              </p>
            </div>

            {/* Feature 4 */}
            <div className="bg-bg-industrial border border-[#E2E0D9] p-6 relative overflow-hidden group hover:shadow-md transition-all rounded-none status-strip-alert">
              <div className="w-12 h-12 bg-white border border-[#E2E0D9] text-alert-industrial flex items-center justify-center mb-5 group-hover:bg-primary-industrial group-hover:text-white group-hover:border-primary-industrial transition-all">
                <Zap size={22} />
              </div>
              <h3 className="font-display font-bold text-lg text-ink-industrial uppercase tracking-tight mb-2">
                Offline & Caching Engine
              </h3>
              <p className="text-slate-600 text-xs leading-relaxed">
                Dilengkapi sinkronisasi latar belakang (`syncCoordinator`) dan TanStack Query. Input data tetap instan meskipun di dalam area gudang minim sinyal.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Keamanan & Keandalan Sistem Section */}
      <section className="py-16 md:py-20 bg-bg-industrial relative z-10 border-b border-[#E2E0D9]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <h2 className="font-display font-black text-2xl sm:text-3xl text-ink-industrial uppercase tracking-tight">
              KEAMANAN & KEANDALAN DATA OPERASIONAL
            </h2>
            <div className="h-1 w-20 bg-primary-industrial mx-auto"></div>
            <p className="text-slate-500 text-sm font-sans">
              Sistem kontrol stok kami dilengkapi proteksi berlapis untuk menjamin kerahasiaan, integritas data, dan kelancaran alur kerja di lapangan.
            </p>
          </div>

          {/* Security Pillars Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8 relative">
            {/* Pillar 1 */}
            <div className="bg-white border border-[#E2E0D9] p-5 shadow-sm rounded-none status-strip-neutral relative">
              <div className="absolute -top-3 left-5 bg-ink-industrial text-white px-2 py-0.5 text-[9px] font-mono font-bold">
                PROSES 01
              </div>
              <h4 className="font-display font-bold text-sm uppercase text-slate-700 mt-2 mb-3 flex items-center gap-2">
                <Activity size={16} className="text-slate-550" />
                Otorisasi & Sesi Aman
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Setiap akses pengguna melewati gerbang verifikasi token sesi berlapis. Hak akses dibatasi secara ketat berdasarkan peran (Admin, Gudang, Kasir) untuk mencegah manipulasi data yang tidak sah.
              </p>
            </div>

            {/* Pillar 2 */}
            <div className="bg-white border border-[#E2E0D9] p-5 shadow-sm rounded-none status-strip-warning relative">
              <div className="absolute -top-3 left-5 bg-primary-industrial text-white px-2 py-0.5 text-[9px] font-mono font-bold">
                PROSES 02
              </div>
              <h4 className="font-display font-bold text-sm uppercase text-slate-700 mt-2 mb-3 flex items-center gap-2">
                <Server size={16} className="text-primary-industrial" />
                Gerbang API Terenkripsi
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Transmisi data dilindungi enkripsi SSL/TLS dengan arsitektur server perantara (BFF) yang menyaring dan menolak permintaan ilegal, menjaga data internal Anda tersembunyi dari jaringan publik.
              </p>
            </div>

            {/* Pillar 3 */}
            <div className="bg-white border border-[#E2E0D9] p-5 shadow-sm rounded-none status-strip-success relative">
              <div className="absolute -top-3 left-5 bg-accent-industrial text-white px-2 py-0.5 text-[9px] font-mono font-bold">
                PROSES 03
              </div>
              <h4 className="font-display font-bold text-sm uppercase text-slate-700 mt-2 mb-3 flex items-center gap-2">
                <Workflow size={16} className="text-accent-industrial" />
                Perlindungan Integritas
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Dilengkapi dengan sistem pencegahan transaksi ganda (Idempotency) dan pencatatan audit log yang tidak dapat diubah (Immutable Audit Trail) untuk memastikan keakuratan stok dan keandalan data transaksi.
              </p>
            </div>

            {/* Pillar 4 */}
            <div className="bg-white border border-[#E2E0D9] p-5 shadow-sm rounded-none status-strip-alert relative">
              <div className="absolute -top-3 left-5 bg-alert-industrial text-white px-2 py-0.5 text-[9px] font-mono font-bold">
                PROSES 04
              </div>
              <h4 className="font-display font-bold text-sm uppercase text-slate-700 mt-2 mb-3 flex items-center gap-2">
                <Database size={16} className="text-alert-industrial" />
                Penyimpanan Terproteksi
              </h4>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Penyimpanan data cloud terpusat dengan protokol pencadangan otomatis (automated backup). Sistem pembatalan (Void-Safe) menjamin data transaksi yang dihapus tetap memiliki jejak audit yang valid.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Performance Summary Banner */}
      <section className="py-12 bg-white relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-bg-industrial border border-[#E2E0D9] p-6 md:p-8 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-accent-industrial animate-pulse"></span>
                <h3 className="font-display font-black text-sm uppercase tracking-wider text-ink-industrial">
                  Jaminan Performa & Proteksi Integritas
                </h3>
              </div>
              <p className="text-xs text-slate-600 max-w-2xl leading-relaxed">
                Dengan perlindungan sinkronisasi pintar, kemampuan offline, serta penanganan error otomatis yang responsif, sistem ini menjamin integritas stok dalam kondisi operasional bengkel terkeras sekalipun.
              </p>
            </div>
            
            <div>
              {session ? (
                <Link
                  href="/dashboard"
                  className="bg-ink-industrial hover:bg-slate-800 text-white font-display font-black text-xs uppercase px-6 py-3 tracking-wider flex items-center gap-2 transition-all select-none"
                >
                  <span>Buka Dashboard</span>
                  <ArrowRight size={14} />
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="bg-ink-industrial hover:bg-slate-800 text-white font-display font-black text-xs uppercase px-6 py-3 tracking-wider flex items-center gap-2 transition-all select-none"
                >
                  <span>Masuk Ke Sistem</span>
                  <LogIn size={14} />
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-[#E2E0D9] bg-bg-industrial py-8 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs font-mono text-slate-500 uppercase">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-accent-industrial"></span>
            <span>Sistem Inventori BM Paint &copy; {new Date().getFullYear()}</span>
          </div>
          <div className="flex items-center gap-4">
            <span>Sprint 4 Architecture</span>
            <span>•</span>
            <span>Secure Enterprise Stock Control</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
