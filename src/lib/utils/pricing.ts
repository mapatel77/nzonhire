/**
 * Pricing calculation utilities.
 * All monetary values in cents (integer).
 */

import { NZ_TIMEZONE } from '@/lib/utils/dates';

export interface PriceInput {
  /** Cents per pricing unit */
  amount_cents: number;
  /** Which unit the price is for */
  period: 'hourly' | 'daily' | 'weekly';
}

export interface PriceResult {
  period: string;
  period_count: number;
  subtotal_cents: number;
}

/**
 * Compute hire charge for a given time period.
 * Picks the best-value pricing rule automatically.
 */
export function calculatePrice(
  rules: PriceInput[],
  startsAt: Date,
  endsAt: Date,
): PriceResult {
  if (rules.length === 0) {
    return { period: 'daily', period_count: 0, subtotal_cents: 0 };
  }

  const hours = (endsAt.getTime() - startsAt.getTime()) / (1000 * 60 * 60);
  const days = hours / 24;
  const weeks = days / 7;

  // Find the cheapest effective daily rate
  let bestRule = rules[0];
  let bestDailyRate = Infinity;

  for (const rule of rules) {
    const dailyRate =
      rule.period === 'weekly'
        ? rule.amount_cents / 7
        : rule.period === 'daily'
          ? rule.amount_cents
          : rule.amount_cents * 24;
    if (dailyRate < bestDailyRate) {
      bestDailyRate = dailyRate;
      bestRule = rule;
    }
  }

  let periodCount: number;
  switch (bestRule.period) {
    case 'weekly':
      periodCount = Math.max(1, Math.ceil(weeks));
      break;
    case 'daily':
      periodCount = Math.max(1, Math.ceil(days));
      break;
    case 'hourly':
    default:
      periodCount = Math.max(1, Math.ceil(hours));
      break;
  }

  return {
    period: bestRule.period,
    period_count: periodCount,
    subtotal_cents: bestRule.amount_cents * periodCount,
  };
}

/**
 * Build a human-readable price label.
 */
export function priceLabel(priceCents: number, period: string): string {
  const dollars = priceCents / 100;
  const periodLabel =
    period === 'hourly' ? 'hour' : period === 'weekly' ? 'week' : 'day';
  return `from $${dollars.toFixed(2)}/${periodLabel}`;
}