// lib/cache/syncCoordinator.ts
import { getSyncQueue, removeFromSyncQueue, SyncQueueEntry } from './db';
import queryClient from './queryClient';

type SyncStatusListener = (status: {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
}) => void;

class SyncCoordinator {
  private isSyncing = false;
  private listeners = new Set<SyncStatusListener>();
  private onlineStatus = typeof navigator !== 'undefined' ? navigator.onLine : true;

  constructor() {
    if (typeof window !== 'undefined') {
      this.onlineStatus = navigator.onLine;
      window.addEventListener('online', () => this.handleOnlineStatusChange(true));
      window.addEventListener('offline', () => this.handleOnlineStatusChange(false));
      
      // Coba sinkronisasi awal saat boot
      setTimeout(() => this.syncOfflineQueue(), 1000);
    }
  }

  get status() {
    return {
      isOnline: this.onlineStatus,
      isSyncing: this.isSyncing,
      pendingCount: 0, // Akan dihitung dinamis
    };
  }

  private handleOnlineStatusChange(online: boolean) {
    this.onlineStatus = online;
    this.notifyListeners();
    if (online) {
      console.log('Jaringan kembali online. Memulai sinkronisasi antrean offline...');
      this.syncOfflineQueue();
    }
  }

  /**
   * Menambahkan pendengar untuk status jaringan & sinkronisasi.
   */
  subscribe(listener: SyncStatusListener): () => void {
    this.listeners.add(listener);
    // Jalankan segera sekali untuk memberikan status saat ini
    this.getPendingCount().then((count) => {
      listener({
        isOnline: this.onlineStatus,
        isSyncing: this.isSyncing,
        pendingCount: count,
      });
    });

    return () => {
      this.listeners.delete(listener);
    };
  }

  private async notifyListeners() {
    const pendingCount = await this.getPendingCount();
    this.listeners.forEach((listener) => {
      listener({
        isOnline: this.onlineStatus,
        isSyncing: this.isSyncing,
        pendingCount,
      });
    });
  }

  async getPendingCount(): Promise<number> {
    const queue = await getSyncQueue();
    return queue.length;
  }

  /**
   * Memproses antrean offline secara FIFO.
   */
  async syncOfflineQueue(): Promise<void> {
    if (this.isSyncing || !this.onlineStatus) return;

    const queue = await getSyncQueue();
    if (queue.length === 0) return;

    this.isSyncing = true;
    await this.notifyListeners();

    console.log(`Menyinkronkan ${queue.length} transaksi tertunda...`);

    for (const entry of queue) {
      if (!this.onlineStatus) {
        console.warn('Sinkronisasi dihentikan karena jaringan kembali offline.');
        break;
      }

      try {
        const success = await this.processMutation(entry);
        if (success) {
          await removeFromSyncQueue(entry.id!);
          console.log(`Transaksi #${entry.id} berhasil disinkronkan.`);
          
          // Invalidate query cache yang berhubungan agar UI merefresh data terbaru
          if (entry.meta?.queryKeyToInvalidate) {
            queryClient.invalidateQueries(entry.meta.queryKeyToInvalidate);
          }
        } else {
          // Jika gagal karena error jaringan/server 5xx, hentikan antrean agar tidak kacau urutannya (FIFO)
          console.warn(`Gagal memproses transaksi #${entry.id}. Sinkronisasi dihentikan sementara.`);
          break;
        }
      } catch (err) {
        console.error(`Error kritis sinkronisasi transaksi #${entry.id}:`, err);
        break;
      }
    }

    this.isSyncing = false;
    await this.notifyListeners();
  }

  /**
   * Menembak API asli berdasarkan antrean mutasi.
   */
  private async processMutation(entry: SyncQueueEntry): Promise<boolean> {
    const headers = {
      'Content-Type': 'application/json',
      ...entry.headers,
    };

    try {
      const res = await fetch(entry.url, {
        method: entry.method,
        headers,
        body: entry.body ? JSON.stringify(entry.body) : undefined,
      });

      // Jika response ok, atau error dari client (4xx) kita anggap selesai
      // (karena 4xx tidak akan pernah sukses meskipun dicoba ulang, misal data invalid/unauthorized)
      if (res.ok) {
        const data = await res.json();
        return data.success;
      }

      // Jika 4xx, kita buang dari antrean untuk mencegah loop tak terbatas
      if (res.status >= 400 && res.status < 500) {
        console.error(`Error client (${res.status}) pada item antrean. Dihapus dari antrean.`);
        return true;
      }

      return false; // Error server atau lainnya yang layak dicoba lagi
    } catch (err) {
      console.error('Fetch error pada sinkronisasi offline:', err);
      return false;
    }
  }
}

export const syncCoordinator = new SyncCoordinator();
export default syncCoordinator;
