import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe/client';
import { differenceInHours } from 'date-fns';

const cancelBookingSchema = z.object({
  reason: z.string().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: bookingId } = await params;
  const body = await request.json().catch(() => ({}));
  const parsed = cancelBookingSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const supabase = createAdminClient() as any;
  const admin = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get booking with listing and payment details
  const { data: booking, error: bookingError } = await admin
    .from('bookings')
    .select(`
      *,
      listing:listings (
        id,
        title,
        lister_id
      )
    `)
    .eq('id', bookingId)
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const listing = booking.listing as unknown as { lister_id: string };

  // Verify user is renter or lister
  if (booking.renter_id !== user.id && listing.lister_id !== user.id) {
    return NextResponse.json({ error: 'Not authorized to cancel this booking' }, { status: 403 });
  }

  // Check if booking can be cancelled
  const cancellableStatuses = ['pending', 'confirmed'];
  if (!cancellableStatuses.includes(booking.status)) {
    return NextResponse.json({ error: `Cannot cancel booking in ${booking.status} status` }, { status: 400 });
  }

  const startsAt = new Date(booking.starts_at);
  const now = new Date();
  const hoursUntilStart = differenceInHours(startsAt, now);

  // Get payment details for refund
  const { data: payment } = await admin
    .from('payments')
    .select('stripe_payment_intent_id, status')
    .eq('booking_id', bookingId)
    .in('status', ['held', 'captured'])
    .single();

  // Determine refund eligibility
  // Free cancellation if > 48 hours before start, otherwise no refund
  const isFreeCancellation = hoursUntilStart > 48;
  const refundAmount = isFreeCancellation ? Number(booking.total_cents) : 0;

  // Release availability block
  const { error: blockDeleteError } = await admin
    .from('availability_blocks')
    .delete()
    .eq('booking_id', bookingId)
    .eq('block_type', 'booking');

  if (blockDeleteError) {
    console.error('Error deleting availability block:', blockDeleteError);
  }

  // Issue refund via Stripe if applicable
  let refundId: string | null = null;
  if (payment?.stripe_payment_intent_id && refundAmount > 0) {
    try {
      const stripe = getStripe();
      const refund = await stripe.refunds.create({
        payment_intent: payment.stripe_payment_intent_id,
        amount: refundAmount,
        reason: 'requested_by_customer',
        metadata: {
          booking_id: bookingId,
          cancelled_by: user.id,
          reason: parsed.data.reason || 'No reason provided',
        },
      });
      refundId = refund.id;

      // Update payment status
      await admin
        .from('payments')
        .update({ status: 'refunded', refund_amount_cents: refundAmount })
        .eq('booking_id', bookingId);
    } catch (err: unknown) {
      console.error('Stripe refund error:', err);
      return NextResponse.json({ error: 'Failed to process refund' }, { status: 500 });
    }
  }

  // Update booking status
  const { error: updateError } = await admin
    .from('bookings')
    .update({
      status: 'cancelled',
      cancelled_at: new Date().toISOString(),
      cancellation_reason: parsed.data.reason,
      refund_amount_cents: refundAmount,
    })
    .eq('id', bookingId);

  if (updateError) {
    console.error('Error cancelling booking:', updateError);
    return NextResponse.json({ error: 'Failed to cancel booking' }, { status: 500 });
  }

  const updatedBooking = await admin
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single();

  return NextResponse.json({
    ...updatedBooking,
    refund_issued: refundAmount > 0,
    refund_amount_cents: refundAmount,
    stripe_refund_id: refundId,
  });
}