// lib/cache/db.ts
// Wrapper sederhana untuk browser IndexedDB (tanpa library eksternal)

const DB_NAME = 'inventory_bm_offline_db';
const DB_VERSION = 1;

export interface CacheEntry<T = any> {
  key: string;
  data: T;
  timestamp: number;
}

export interface SyncQueueEntry {
  id?: number;
  url: string;
  method: 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body: any;
  headers?: Record<string, string>;
  timestamp: number;
  // Metadata opsional untuk membantu revalidasi atau tracking
  meta?: {
    queryKeyToInvalidate?: string[];
    description?: string;
  };
}

let dbInstance: IDBDatabase | null = null;

function getDB(): Promise<IDBDatabase> {
  if (typeof window === 'undefined') {
    return new Promise((_, reject) => reject(new Error('IndexedDB tidak tersedia di server-side.')));
  }
  
  if (dbInstance) return Promise.resolve(dbInstance);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Gagal membuka IndexedDB.'));
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      
      // Store untuk query caching
      if (!db.objectStoreNames.contains('cache')) {
        db.createObjectStore('cache', { keyPath: 'key' });
      }

      // Store untuk antrean sinkronisasi offline (POST/PUT/DELETE)
      if (!db.objectStoreNames.contains('sync_queue')) {
        db.createObjectStore('sync_queue', { keyPath: 'id', autoIncrement: true });
      }
    };
  });
}

// ==========================================
// OPERASI CACHE (GET)
// ==========================================

export async function getCache<T = any>(key: string): Promise<CacheEntry<T> | null> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('cache', 'readonly');
      const store = transaction.objectStore('cache');
      const request = store.get(key);

      request.onsuccess = () => {
        resolve(request.result || null);
      };
      request.onerror = () => {
        reject(request.error);
      };
    });
  } catch (err) {
    console.error('Error getCache:', err);
    return null;
  }
}

export async function setCache<T = any>(key: string, data: T): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('cache', 'readwrite');
      const store = transaction.objectStore('cache');
      
      const entry: CacheEntry<T> = {
        key,
        data,
        timestamp: Date.now(),
      };

      const request = store.put(entry);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error setCache:', err);
  }
}

export async function clearCache(key: string): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('cache', 'readwrite');
      const store = transaction.objectStore('cache');
      const request = store.delete(key);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error clearCache:', err);
  }
}

// ==========================================
// OPERASI SYNC QUEUE (POST/PUT/DELETE)
// ==========================================

export async function getSyncQueue(): Promise<SyncQueueEntry[]> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readonly');
      const store = transaction.objectStore('sync_queue');
      const request = store.getAll();

      request.onsuccess = () => {
        // Urutkan berdasarkan timestamp untuk memastikan FIFO
        const results = request.result || [];
        results.sort((a, b) => a.timestamp - b.timestamp);
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error getSyncQueue:', err);
    return [];
  }
}

export async function addToSyncQueue(entry: Omit<SyncQueueEntry, 'timestamp'>): Promise<number> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readwrite');
      const store = transaction.objectStore('sync_queue');
      
      const fullEntry: SyncQueueEntry = {
        ...entry,
        timestamp: Date.now(),
      };

      const request = store.add(fullEntry);

      request.onsuccess = () => {
        resolve(request.result as number);
      };
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error addToSyncQueue:', err);
    throw err;
  }
}

export async function removeFromSyncQueue(id: number): Promise<void> {
  try {
    const db = await getDB();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction('sync_queue', 'readwrite');
      const store = transaction.objectStore('sync_queue');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  } catch (err) {
    console.error('Error removeFromSyncQueue:', err);
  }
}
