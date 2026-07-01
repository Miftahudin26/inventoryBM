// lib/cache/useMutation.ts
import { useState } from 'react';
import { addToSyncQueue } from './db';
import syncCoordinator from './syncCoordinator';
import queryClient from './queryClient';

interface UseMutationOptions<TVariables = any, TData = any> {
  onMutate?: (variables: TVariables) => Promise<any> | any;
  onSuccess?: (data: TData, variables: TVariables) => void | Promise<void>;
  onError?: (error: Error, variables: TVariables, context: any) => void | Promise<void>;
  queryKeyToInvalidate?: string | string[];
  offlineSync?: boolean;
  offlineUrl?: string;
  offlineMethod?: 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  offlineMetaDescription?: string;
}

export function useMutation<TVariables = any, TData = any>(
  mutationFn: (variables: TVariables) => Promise<{ success: boolean; data?: TData; message?: string }>,
  options: UseMutationOptions<TVariables, TData> = {}
) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const mutate = async (variables: TVariables) => {
    setIsLoading(true);
    setError(null);

    let context: any = null;
    if (options.onMutate) {
      try {
        context = await options.onMutate(variables);
      } catch (err) {
        console.error('Error in onMutate callback:', err);
      }
    }

    const isOffline = typeof navigator !== 'undefined' ? !navigator.onLine : false;

    // A. JIKA OFFLINE dan offlineSync diaktifkan, langsung masukkan ke antrean sync
    if (isOffline && options.offlineSync && options.offlineUrl && options.offlineMethod) {
      try {
        const queryKeys = options.queryKeyToInvalidate
          ? (Array.isArray(options.queryKeyToInvalidate) ? options.queryKeyToInvalidate : [options.queryKeyToInvalidate])
          : [];

        await addToSyncQueue({
          url: options.offlineUrl,
          method: options.offlineMethod,
          body: variables,
          meta: {
            queryKeyToInvalidate: queryKeys,
            description: options.offlineMetaDescription || `${options.offlineMethod} ${options.offlineUrl}`,
          },
        });

        // Trigger koordinasi sinkronisasi agar count terupdate
        // Panggil success callback palsu dengan data kosong agar UI berpindah state (seolah-olah berhasil disimpan lokal)
        if (options.onSuccess) {
          await options.onSuccess({ success: true } as any, variables);
        }
        
        // Notify listeners di coordinator untuk update count antrean
        // @ts-ignore
        syncCoordinator.notifyListeners?.();
        
        setIsLoading(false);
        return { success: true, offline: true };
      } catch (err) {
        const errorObj = err instanceof Error ? err : new Error(String(err));
        setError(errorObj);
        if (options.onError) {
          await options.onError(errorObj, variables, context);
        }
        setIsLoading(false);
        throw errorObj;
      }
    }

    // B. JIKA ONLINE, coba jalankan fungsi mutasi biasa
    try {
      const res = await mutationFn(variables);

      if (res.success) {
        if (options.onSuccess) {
          await options.onSuccess(res.data || res as any, variables);
        }

        if (options.queryKeyToInvalidate) {
          queryClient.invalidateQueries(options.queryKeyToInvalidate);
        }

        setIsLoading(false);
        return res;
      } else {
        throw new Error(res.message || 'Gagal mengeksekusi mutasi.');
      }
    } catch (err) {
      // C. JIKA ONLINE tapi gagal karena masalah koneksi (server mati, CORS, dll.)
      const isConnectionError = err instanceof TypeError || (err instanceof Error && err.message.includes('fetch'));

      if (isConnectionError && options.offlineSync && options.offlineUrl && options.offlineMethod) {
        console.warn('Gagal menghubungi server. Menyimpan mutasi ke antrean offline...');
        try {
          const queryKeys = options.queryKeyToInvalidate
            ? (Array.isArray(options.queryKeyToInvalidate) ? options.queryKeyToInvalidate : [options.queryKeyToInvalidate])
            : [];

          await addToSyncQueue({
            url: options.offlineUrl,
            method: options.offlineMethod,
            body: variables,
            meta: {
              queryKeyToInvalidate: queryKeys,
              description: options.offlineMetaDescription || `${options.offlineMethod} ${options.offlineUrl}`,
            },
          });

          if (options.onSuccess) {
            await options.onSuccess({ success: true } as any, variables);
          }

          // @ts-ignore
          syncCoordinator.notifyListeners?.();

          setIsLoading(false);
          return { success: true, offline: true };
        } catch (queueErr) {
          const errorObj = queueErr instanceof Error ? queueErr : new Error(String(queueErr));
          setError(errorObj);
          if (options.onError) {
            await options.onError(errorObj, variables, context);
          }
          setIsLoading(false);
          throw errorObj;
        }
      }

      // Kegagalan asli (misal data ditolak server) -> rollback
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setError(errorObj);
      if (options.onError) {
        await options.onError(errorObj, variables, context);
      }
      setIsLoading(false);
      throw errorObj;
    }
  };

  return {
    mutate,
    isLoading,
    error,
  };
}

export default useMutation;
