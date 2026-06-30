'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { BookingTimeline } from '@/components/booking/BookingTimeline';
import { PaymentStatus } from '@/components/payments/PaymentStatus';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatNZDate } from '@/lib/utils/dates';
import { formatNzd } from '@/lib/utils/currency';

export default function BookingConfirmationPage({ params, searchParams }: { params: { id: string }; searchParams: { status?: string } }) {
  const { id } = params;
  const { status } = searchParams;
  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data } = await supabase
        .from('bookings')
        .select(`*, listings(id, title, listing_media(storage_path))`)
        .eq('id', id).single();
      setBooking(data);
      setLoading(false);
    }
    load();
  }, [id]);

  if (loading) return <div className="animate-pulse p-6">Loading...</div>;
  if (!booking) return <div className="p-6"><p className="text-slate-500">Booking not found</p></div>;

  return (
    <div className="mx-auto max-w-lg p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Booking Details</h1>

      {/* Status */}
      {status === 'confirmed' ? (
        <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-center">
          <p className="text-lg font-semibold text-green-800">Booking Confirmed! 🎉</p>
          <p className="text-sm text-green-700 mt-1">Your booking #{id.slice(0, 8)} is confirmed</p>
        </div>
      ) : null}

      {/* Timeline */}
      <BookingTimeline
        status={booking.status}
        confirmedAt={booking.confirmed_at}
        completedAt={booking.completed_at}
      />

      {/* Details */}
      <Card>
        <CardHeader><CardTitle>{booking.listings?.title}</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <div className="flex justify-between"><span className="text-slate-600">Dates</span>
            <span>{formatNZDate(new Date(booking.starts_at))} → {formatNZDate(new Date(booking.ends_at))}</span>
          </div>
          <div className="flex justify-between"><span className="text-slate-600">Period</span>
            <span>{booking.pricing_period} × {booking.period_count}</span>
          </div>
          <div className="flex justify-between"><span className="text-slate-600">Total paid</span>
            <span className="font-semibold">{formatNzd(booking.total_cents)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Actions */}
      <div className="flex gap-3">
        <Button asChild variant="outline" className="flex-1">
          <Link href={`/messages/${id}`}>Message Lister</Link>
        </Button>
        <Button asChild className="flex-1 bg-brand-500 hover:bg-brand-600">
          <Link href={`/listings/${booking.listing_id}`}>View Listing</Link>
        </Button>
      </div>
    </div>
  );
}