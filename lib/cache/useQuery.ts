// lib/cache/useQuery.ts
import { useState, useEffect, useCallback, useRef } from 'react';
import queryClient from './queryClient';

interface UseQueryOptions {
  enabled?: boolean;
  staleTime?: number; // dalam milidetik
}

export function useQuery<T = any>(
  key: string,
  fetcher: () => Promise<{ success: boolean; data?: T; message?: string }>,
  options: UseQueryOptions = {}
) {
  const { enabled = true, staleTime = 0 } = options;

  const [data, setData] = useState<T | undefined>(() => queryClient.getQueryData<T>(key));
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(!queryClient.getQueryData(key));
  const [isValidating, setIsValidating] = useState(false);

  // Gunakan ref untuk fetcher agar tidak mentrigger effect jika berubah
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const revalidate = useCallback(async (isManual = false) => {
    if (!enabled) return;

    setIsValidating(true);
    if (isManual) {
      setLoading(true);
    }

    try {
      const res = await fetcherRef.current();
      if (res.success && res.data !== undefined) {
        queryClient.setQueryData(key, res.data);
        setError(null);
      } else {
        setError(res.message || 'Gagal memuat data.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Koneksi gagal.');
    } finally {
      setLoading(false);
      setIsValidating(false);
    }
  }, [key, enabled]);

  // Effect untuk inisialisasi dari IndexedDB & fetch background
  useEffect(() => {
    if (!enabled) return;

    let isMounted = true;

    const initialize = async () => {
      let shouldRevalidate = true;

      // 1. Coba ambil dari memori
      const inMemory = queryClient.getQueryData<T>(key);
      const memTimestamp = queryClient.getQueryTimestamp(key);
      if (inMemory !== undefined) {
        if (isMounted) {
          setData(inMemory);
          setLoading(false);
        }
        if (memTimestamp && staleTime > 0 && (Date.now() - memTimestamp < staleTime)) {
          shouldRevalidate = false;
        }
      } else {
        // 2. Coba ambil dari IndexedDB
        try {
          const inDB = await queryClient.fetchFromPersistentCache<T>(key);
          const dbTimestamp = queryClient.getQueryTimestamp(key);
          if (inDB && isMounted) {
            setData(inDB);
            setLoading(false);
          }
          if (dbTimestamp && staleTime > 0 && (Date.now() - dbTimestamp < staleTime)) {
            shouldRevalidate = false;
          }
        } catch (err) {
          console.error('Gagal mengambil cache IndexedDB:', err);
        }
      }

      // 3. Lakukan revalidasi jika data stale
      if (isMounted && shouldRevalidate) {
        revalidate();
      }
    };

    initialize();

    // 4. Subscribe ke perubahan cache key ini (dari komponen lain atau optimistic update)
    const unsubscribe = queryClient.subscribe(key, (newData) => {
      if (isMounted) {
        setData(newData);
      }
    });

    // 5. Dengarkan event invalidasi query manual
    const handleInvalidate = () => {
      revalidate();
    };

    window.addEventListener(`invalidate:${key}`, handleInvalidate);

    return () => {
      isMounted = false;
      unsubscribe();
      window.removeEventListener(`invalidate:${key}`, handleInvalidate);
    };
  }, [key, enabled, revalidate]);

  return {
    data,
    error,
    loading,
    isValidating,
    mutate: (updater: T | ((prev: T | undefined) => T)) => queryClient.setQueryData(key, updater),
    refetch: () => revalidate(true),
  };
}

export default useQuery;
