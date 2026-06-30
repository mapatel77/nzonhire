import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Merge Tailwind CSS class names with conflict resolution.
 * Uses clsx for conditionals and tailwind-merge for dedup.
 * Re-exported here for compatibility with existing imports from '@/lib/utils'.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Construct a public Supabase URL for a storage object.
 */
export function getSupabasePublicUrl(
  supabaseUrl: string,
  bucket: string,
  path: string,
): string {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${path}`;
}

// Re-export from modular utility files for convenience
export { formatNZD, formatNZDShort, formatNzd, formatNzdShort, calculateFee, parseNZD } from '@/lib/utils/currency';
export {
  formatNZDate,
  formatNZDateTime,
  formatRelative,
  computePeriodCount,
  getDateRange,
  isPast,
  NZ_TIMEZONE,
} from '@/lib/utils/dates';