// ============================================================
// lib/gas/types.ts - GAS Response Types
// ============================================================

export interface GASResponse<T = unknown> {
  success: boolean;
  data: T | null;
  message?: string | null;
  code?: number;
}
