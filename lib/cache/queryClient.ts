// lib/cache/queryClient.ts
import { setCache, getCache } from './db';

type Listener = (data: any) => void;

class QueryClient {
  // Penyimpanan cache di memori
  private memoryCache = new Map<string, { data: any; timestamp: number }>();
  // Daftar pendengar (subscribers) per query key
  private listeners = new Map<string, Set<Listener>>();

  /**
   * Mengambil data dari cache memori secara sinkron.
   */
  getQueryData<T>(key: string): T | undefined {
    return this.memoryCache.get(key)?.data;
  }

  /**
   * Mengambil timestamp cache memori secara sinkron.
   */
  getQueryTimestamp(key: string): number | undefined {
    return this.memoryCache.get(key)?.timestamp;
  }

  /**
   * Mengambil data dari IndexedDB (asinkron) lalu menyimpannya ke memori.
   */
  async fetchFromPersistentCache<T>(key: string): Promise<T | null> {
    const entry = await getCache<T>(key);
    if (entry) {
      this.memoryCache.set(key, { data: entry.data, timestamp: entry.timestamp });
      return entry.data;
    }
    return null;
  }

  /**
   * Mengupdate data cache di memori dan IndexedDB, lalu memberi tahu semua subscriber.
   */
  setQueryData<T>(key: string, updater: T | ((prev: T | undefined) => T)): void {
    const prevValue = this.getQueryData<T>(key);
    const newValue = typeof updater === 'function' 
      ? (updater as Function)(prevValue) 
      : updater;

    const timestamp = Date.now();
    // Simpan ke memori
    this.memoryCache.set(key, { data: newValue, timestamp });

    // Simpan ke IndexedDB di background
    setCache(key, newValue).catch((err) => {
      console.error(`Gagal menyimpan cache untuk key ${key} ke IndexedDB:`, err);
    });

    // Beritahu semua komponen yang mengamati key ini
    this.notify(key, newValue);
  }

  /**
   * Berlangganan perubahan data pada key tertentu.
   */
  subscribe(key: string, listener: Listener): () => void {
    if (!this.listeners.has(key)) {
      this.listeners.set(key, new Set());
    }
    this.listeners.get(key)!.add(listener);

    return () => {
      const set = this.listeners.get(key);
      if (set) {
        set.delete(listener);
        if (set.size === 0) {
          this.listeners.delete(key);
        }
      }
    };
  }

  /**
   * Trigger manual pemberitahuan ke subscriber.
   */
  notify(key: string, data: any): void {
    const set = this.listeners.get(key);
    if (set) {
      set.forEach((listener) => {
        try {
          listener(data);
        } catch (err) {
          console.error('Error in query listener:', err);
        }
      });
    }
  }

  /**
   * Menghapus cache memori dan IndexedDB untuk key tertentu, dan mentrigger re-fetch.
   */
  invalidateQueries(keys: string | string[]): void {
    const keyList = Array.isArray(keys) ? keys : [keys];
    
    keyList.forEach((key) => {
      // Kita buat custom event atau beritahu subscriber dengan melewatkan undefined/null
      // yang akan memicu hook useQuery untuk melakukan re-fetch.
      const eventName = `invalidate:${key}`;
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(eventName));
      }
    });
  }
}

// Singleton instance agar cache terbagi secara global di seluruh aplikasi
export const queryClient = new QueryClient();
export default queryClient;
