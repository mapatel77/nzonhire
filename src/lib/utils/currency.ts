/**
 * NZD currency formatting helpers.
 * All monetary values in the DB are stored as integers (cents).
 */

/**
 * Format cents to NZD display string.
 * @example
 *   formatNZD(5000) => "$50.00"
 *   formatNZD(123456) => "$1,234.56"
 */
export function formatNZD(cents: number): string {
  return new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency: 'NZD',
  }).format(cents / 100);
}

/**
 * Format cents to NZD string with no decimal places (for estimates).
 * @example
 *   formatNZDShort(5000) => "$50"
 */
export function formatNZDShort(cents: number): string {
  return new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency: 'NZD',
    maximumFractionDigits: 0,
  }).format(cents / 100);
}

/**
 * Parse an NZD-formatted string back to cents.
 * @example
 *   parseNZD("$1,234.56") => 123456
 */
export function parseNZD(value: string): number {
  const cleaned = value.replace(/[$, ]/g, '');
  const dollars = parseFloat(cleaned);
  if (isNaN(dollars)) return 0;
  return Math.round(dollars * 100);
}

// Aliases for components that use mixed casing
export const formatNzd = formatNZD;
export const formatNzdShort = formatNZDShort;

/**
 * Calculate the platform service fee on a given subtotal.
 */
export function calculateFee(subtotalCents: number): number {
  const feePercent = parseInt(
    process.env.NEXT_PUBLIC_PLATFORM_FEE_PERCENT || '10',
    10,
  );
  return Math.round(subtotalCents * (feePercent / 100));
}