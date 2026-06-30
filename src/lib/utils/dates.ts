import {
  format,
  formatDistanceToNow,
  isBefore,
  isAfter,
  differenceInDays,
  differenceInHours,
  addDays,
  startOfDay,
  endOfDay,
} from 'date-fns';
import { enNZ } from 'date-fns/locale';

/**
 * All date formatting uses en-NZ locale and Pacific/Auckland timezone.
 */

const NZ_TIMEZONE = 'Pacific/Auckland';

/**
 * Format a date as dd/MM/yyyy (NZ display format).
 */
export function formatNZDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'dd/MM/yyyy', { locale: enNZ });
}

/**
 * Format a date with time: dd/MM/yyyy h:mm a
 */
export function formatNZDateTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return format(d, 'dd/MM/yyyy h:mm a', { locale: enNZ });
}

/**
 * Human-readable relative time ("2 days ago", "in 3 hours").
 */
export function formatRelative(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return formatDistanceToNow(d, { addSuffix: true, locale: enNZ });
}

/**
 * Check if a date is in the past.
 */
export function isPast(date: Date | string): boolean {
  const d = typeof date === 'string' ? new Date(date) : date;
  return isBefore(d, new Date());
}

/**
 * Compute hire period count given start/end dates and a pricing period.
 */
export function computePeriodCount(
  startsAt: Date,
  endsAt: Date,
  period: 'hourly' | 'daily' | 'weekly',
): number {
  const hours = differenceInHours(endsAt, startsAt);
  if (period === 'hourly') return Math.max(1, Math.ceil(hours));
  const days = differenceInDays(endsAt, startsAt);
  if (period === 'daily') return Math.max(1, Math.ceil(days));
  return Math.max(1, Math.ceil(days / 7));
}

/**
 * Generate an array of date strings (ISO) between two dates (inclusive).
 */
export function getDateRange(start: Date, end: Date): string[] {
  const dates: string[] = [];
  let current = startOfDay(start);
  const endDay = endOfDay(end);
  while (isBefore(current, endDay) || current.getTime() === endDay.getTime()) {
    dates.push(current.toISOString().split('T')[0]);
    current = addDays(current, 1);
  }
  return dates;
}

export { NZ_TIMEZONE };