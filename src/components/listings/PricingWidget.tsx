'use client';

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { format, addHours, differenceInHours, differenceInDays, parseISO } from 'date-fns';
import { enNZ } from 'date-fns/locale';
import { Loader2, Calendar, Clock, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import { formatNZD, calculateFee } from '@/lib/utils/currency';
import type { Database } from '@/types/database';

type PricingRule = Database['public']['Tables']['pricing_rules']['Row'];
type Availability = any;

interface PricingWidgetProps {
  listingId: string;
  listerProfileId?: string | null;
  pricingRules: PricingRule[];
  instantBook: boolean;
  depositAmount: number;
  availability: Availability[];
  minAge?: number | null;
}

export function PricingWidget({
  listingId,
  listerProfileId,
  pricingRules,
  instantBook,
  depositAmount,
  availability,
  minAge,
}: PricingWidgetProps) {
  const router = useRouter();

  const [startsAt, setStartsAt] = useState<Date | null>(null);
  const [endsAt, setEndsAt] = useState<Date | null>(null);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingAvailability, setCheckingAvailability] = useState(false);

  // Determine default pricing period from rules
  const getBestRate = (period: 'hourly' | 'daily' | 'weekly') =>
    pricingRules.find((r) => r.period === period)?.amount_cents ?? 0;

  const getDefaultPeriod = (): 'hourly' | 'daily' | 'weekly' => {
    if (pricingRules.some((r) => r.period === 'hourly')) return 'hourly';
    if (pricingRules.some((r) => r.period === 'weekly')) return 'weekly';
    return 'daily';
  };

  // Calculate price based on selected dates
  const calculatePrice = useCallback(() => {
    if (!startsAt || !endsAt || pricingRules.length === 0) return null;

    const period = getDefaultPeriod();
    const hours = differenceInHours(endsAt, startsAt);
    const days = hours / 24;
    const weeks = days / 7;

    let periodCount = 0;
    let periodLabel = '';

    if (period === 'hourly') {
      periodCount = Math.ceil(hours);
      periodLabel = `${periodCount} hour${periodCount !== 1 ? 's' : ''}`;
    } else if (period === 'weekly') {
      periodCount = Math.ceil(weeks);
      periodLabel = `${periodCount} week${periodCount !== 1 ? 's' : ''}`;
    } else {
      periodCount = Math.ceil(days);
      periodLabel = `${periodCount} day${periodCount !== 1 ? 's' : ''}`;
    }

    const rule = pricingRules.find((r) => r.period === period) ?? pricingRules[0];
    const subtotal = rule.amount_cents * periodCount;
    const serviceFee = calculateFee(subtotal);
    const deposit = depositAmount;
    const total = subtotal + serviceFee + deposit;

    return { period, periodCount, periodLabel, subtotal, serviceFee, deposit, total };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startsAt, endsAt, pricingRules, depositAmount]);

  const priceBreakdown = calculatePrice();

  const handleBook = async () => {
    if (!startsAt || !endsAt) {
      setError('Please select your rental dates first.');
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push(`/login?redirect=${encodeURIComponent(`/book/${listingId}`)}`);
      return;
    }

    // Prevent lister from booking their own listing
    if (listerProfileId) {
      const { data: userProfile } = await supabase
        .from('lister_profiles')
        .select('id')
        .eq('user_id', user.id)
        .maybeSingle();

      if (userProfile?.id === listerProfileId) {
        setError("You can't book your own listing.");
        setLoading(false);
        return;
      }
    }

    setLoading(true);
    setError(null);

    // Quick availability check
    setCheckingAvailability(true);
    const { data: availCheck } = await supabase.rpc('check_availability', {
      p_listing_id: listingId,
      p_starts_at: startsAt.toISOString(),
      p_ends_at: endsAt.toISOString(),
    });
    setCheckingAvailability(false);

    if (availCheck === false) {
      setError('These dates are not available. Please choose different dates.');
      setLoading(false);
      return;
    }

    // Navigate to booking flow
    const params = new URLSearchParams({
      starts: startsAt.toISOString(),
      ends: endsAt.toISOString(),
      ...(message ? { message } : {}),
    });

    router.push(`/book/${listingId}?${params.toString()}`);
  };

  // Get min/max dates for the date inputs
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minStart = format(tomorrow, "yyyy-MM-dd'T'HH:mm");
  const maxDate = format(new Date(Date.now() + 365 * 24 * 60 * 60 * 1000), 'yyyy-MM-dd');

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
      <div className="mb-1 flex items-baseline justify-between">
        <div>
          {getBestRate('daily') > 0 && (
            <span className="text-2xl font-bold text-slate-900">
              {formatNZD(getBestRate('daily'))}
            </span>
          )}
          <span className="text-sm text-slate-500 ml-1">/day</span>
        </div>
        <span className="text-xs text-slate-500">incl. GST</span>
      </div>

      <div className="mt-4 space-y-3">
        {/* Date inputs */}
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            <Calendar size={12} className="inline mr-1" />
            Start date & time
          </label>
          <input
            type="datetime-local"
            min={minStart}
            max={maxDate}
            value={startsAt ? format(startsAt, "yyyy-MM-dd'T'HH:mm") : ''}
            onChange={(e) => {
              setStartsAt(e.target.value ? parseISO(e.target.value) : null);
              setError(null);
            }}
            className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            <Calendar size={12} className="inline mr-1" />
            End date & time
          </label>
          <input
            type="datetime-local"
            min={startsAt ? format(addHours(startsAt, 1), "yyyy-MM-dd'T'HH:mm") : minStart}
            max={maxDate}
            value={endsAt ? format(endsAt, "yyyy-MM-dd'T'HH:mm") : ''}
            onChange={(e) => {
              setEndsAt(e.target.value ? parseISO(e.target.value) : null);
              setError(null);
            }}
            className="w-full h-10 rounded-lg border border-slate-200 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
          />
        </div>

        {/* Message to lister */}
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            <Clock size={12} className="inline mr-1" />
            Message to lister (optional)
          </label>
          <textarea
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Tell the lister about your hire..."
            rows={3}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500 resize-none"
            maxLength={500}
          />
        </div>
      </div>

      {/* Price breakdown */}
      {priceBreakdown && (
        <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50 p-3 space-y-2">
          <p className="text-xs font-medium text-slate-500 mb-2">{priceBreakdown.periodLabel}</p>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Subtotal</span>
            <span className="text-slate-700">{formatNZD(priceBreakdown.subtotal)}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-600">Service fee (10%)</span>
            <span className="text-slate-700">{formatNZD(priceBreakdown.serviceFee)}</span>
          </div>
          {depositAmount > 0 && (
            <div className="flex justify-between text-sm">
              <span className="text-slate-600 flex items-center gap-1">
                Security deposit
                <button type="button" className="text-slate-400 hover:text-slate-600">
                  <Info size={11} />
                </button>
              </span>
              <span className="text-slate-700">{formatNZD(depositAmount)}</span>
            </div>
          )}
          <div className="pt-2 border-t border-slate-200 flex justify-between">
            <span className="font-semibold text-slate-900">Total</span>
            <span className="font-bold text-slate-900">{formatNZD(priceBreakdown.total)}</span>
          </div>
          <p className="text-xs text-slate-400">Deposit refunded after hire completion</p>
        </div>
      )}

      {error && (
        <p className="mt-2 text-sm text-red-600 flex items-center gap-1">
          <Info size={13} />
          {error}
        </p>
      )}

      {/* CTA */}
      {instantBook ? (
        <Button
          className="w-full mt-4"
          size="lg"
          disabled={!priceBreakdown || loading || checkingAvailability}
          onClick={handleBook}
        >
          {loading || checkingAvailability ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          {loading || checkingAvailability ? 'Checking...' : 'Book Now'}
        </Button>
      ) : (
        <Button
          className="w-full mt-4"
          size="lg"
          variant="outline"
          disabled={!priceBreakdown || loading || checkingAvailability}
          onClick={handleBook}
        >
          {loading || checkingAvailability ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : null}
          {loading || checkingAvailability ? 'Processing...' : 'Request to Book'}
        </Button>
      )}

      <p className="mt-2 text-center text-xs text-slate-400">
        You won&apos;t be charged yet — the lister will confirm your request.
      </p>
    </div>
  );
}