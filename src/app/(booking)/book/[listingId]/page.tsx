'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { formatNzd } from '@/lib/utils/currency';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

export default function BookListingPage({ params }: { params: { listingId: string } }) {
  const { listingId } = params;
  const router = useRouter();
  const [listing, setListing] = useState<any>(null);
  const [pricing, setPricing] = useState<any>(null);
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('listings')
        .select(`*, categories(name), pricing_rules(*), lister_profiles(user_id, users(full_name))`)
        .eq('id', listingId)
        .eq('status', 'active')
        .single();
      setListing(data);
      setLoading(false);
    }
    load();
  }, [listingId]);

  const handleCheckPrice = async () => {
    if (!startsAt || !endsAt) return;
    setError('');
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, startsAt, endsAt }),
      });
      if (res.status === 409) { setError('This listing is not available for those dates.'); return; }
      const data = await res.json();
      setPricing(data.pricing);
    } catch {
      setError('Could not check availability. Please try again.');
    }
  };

  const handleBook = async () => {
    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listingId, startsAt, endsAt, message }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? 'Booking failed'); return; }
      router.push('/checkout');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="animate-pulse p-6">Loading...</div>;
  if (!listing) return <div className="p-6 text-center"><p className="text-slate-500">Listing not found</p></div>;

  return (
    <div className="mx-auto max-w-3xl p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Request to Book</h1>

      {/* Listing summary */}
      <Card>
        <CardContent className="flex gap-4 py-4">
          <div className="h-20 w-20 rounded-lg bg-slate-100 flex items-center justify-center text-3xl">📦</div>
          <div>
            <p className="font-semibold text-slate-900">{listing.title}</p>
            <p className="text-sm text-slate-500">{listing.categories?.name}</p>
            <p className="text-sm mt-1">
              {listing.location_suburb}, {listing.location_city}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Date selection */}
      <Card>
        <CardHeader><CardTitle>Select Dates</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Start Date & Time</label>
              <input
                type="datetime-local"
                value={startsAt}
                onChange={e => setStartsAt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                min={new Date().toISOString().slice(0, 16)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">End Date & Time</label>
              <input
                type="datetime-local"
                value={endsAt}
                onChange={e => setEndsAt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 p-2.5 text-sm"
                min={startsAt || new Date().toISOString().slice(0, 16)}
              />
            </div>
          </div>
          {startsAt && endsAt && (
            <Button onClick={handleCheckPrice} variant="outline" className="w-full">
              Check Availability & Price
            </Button>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
        </CardContent>
      </Card>

      {/* Price summary */}
      {pricing && (
        <Card>
          <CardHeader><CardTitle>Price Summary</CardTitle></CardHeader>
          <CardContent className="space-y-2 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{formatNzd(pricing.subtotal_cents)}</span></div>
            <div className="flex justify-between"><span>Service fee (10%)</span><span>{formatNzd(pricing.service_fee_cents)}</span></div>
            {pricing.deposit_cents > 0 && (
              <div className="flex justify-between"><span>Damage deposit (refundable)</span><span>{formatNzd(pricing.deposit_cents)}</span></div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Total</span><span>{formatNzd(pricing.total_cents)}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Message */}
      <Card>
        <CardHeader><CardTitle>Message to Lister <span className="text-slate-400 text-sm font-normal">(optional)</span></CardTitle></CardHeader>
        <CardContent>
          <Textarea
            rows={3}
            value={message}
            onChange={e => setMessage(e.target.value)}
            placeholder="Introduce yourself, let them know what you'll use it for..."
          />
        </CardContent>
      </Card>

      <Button
        onClick={handleBook}
        disabled={!pricing || submitting || !listing.instant_book && false}
        className="w-full bg-brand-500 hover:bg-brand-600 text-lg py-6"
      >
        {submitting ? 'Sending Request...' : listing.instant_book ? 'Book Now' : 'Request to Book'}
      </Button>
    </div>
  );
}