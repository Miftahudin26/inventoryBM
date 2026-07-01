// ============================================================
// lib/utils/format.ts - Formatter helpers
// ============================================================

/**
 * Format number to Indonesian Rupiah (Rp).
 */
export function formatRupiah(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'Rp 0';
  const numberValue = typeof value === 'string' ? parseFloat(value) : value;
  if (isNaN(numberValue)) return 'Rp 0';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(numberValue);
}

/**
 * Format string date or timestamp to Indonesian readable format.
 * Format target: "DD MMM YYYY" or "DD MMM YYYY HH:mm"
 */
export function formatDate(
  dateString: string | null | undefined,
  includeTime: boolean = false
): string {
  if (!dateString) return '-';
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      // If it is just YYYY-MM-DD
      return dateString;
    }
    
    const options: Intl.DateTimeFormatOptions = {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    };
    
    if (includeTime) {
      options.hour = '2-digit';
      options.minute = '2-digit';
    }
    
    return new Intl.DateTimeFormat('id-ID', options).format(date);
  } catch {
    return dateString;
  }
}

/**
 * Format file size from bytes to human readable form.
 */
export function formatBytes(bytes: number | null | undefined, decimals = 2): string {
  if (bytes === 0 || !bytes) return '0 Bytes';

  const k = 1024;
  const dm = decimals < 0 ? 0 : decimals;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];

  const i = Math.floor(Math.log(bytes) / Math.log(k));

  return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + ' ' + sizes[i];
}

/**
 * Extract Google Drive file ID from a URL and return a direct thumbnail URL.
 * Supports various Google Drive link formats.
 */
export function getGoogleDriveThumbnailUrl(url: string | null | undefined): string {
  if (!url) return "";
  
  // If it's already a direct/local preview URL, return as is
  if (url.startsWith("data:") || url.startsWith("blob:") || url.startsWith("/")) {
    return url;
  }

  // Matches file ID from formats like:
  // - https://drive.google.com/file/d/FILE_ID/view...
  // - https://drive.google.com/open?id=FILE_ID
  // - https://docs.google.com/file/d/FILE_ID/edit
  const match = url.match(/(?:id=|\/d\/|src=)([\w-]+)/);
  if (match && match[1]) {
    const fileId = match[1];
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w600`;
  }
  
  return url;
}

