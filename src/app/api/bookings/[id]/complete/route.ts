import { NextResponse } from 'next/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe/client';
import { Resend } from 'resend';
import { ReviewRequestEmail } from '@/lib/resend/templates/review-request';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: bookingId } = await params;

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
        lister_id,
        lister:users!listings_lister_id_fkey (
          id,
          email,
          full_name
        )
      ),
      renter:users!bookings_renter_id_fkey (
        id,
        email,
        full_name
      )
    `)
    .eq('id', bookingId)
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const listing = booking.listing as unknown as {
    lister_id: string;
    title: string;
    lister: { email: string; full_name: string | null };
  };

  // Verify user is lister or system
  if (listing.lister_id !== user.id) {
    return NextResponse.json({ error: 'Only the lister can complete this booking' }, { status: 403 });
  }

  // Verify booking is in confirmed status
  if (booking.status !== 'confirmed') {
    return NextResponse.json({ error: `Cannot complete booking in ${booking.status} status` }, { status: 400 });
  }

  const completedAt = new Date().toISOString();

  // Get payment details
  const { data: payment } = await admin
    .from('payments')
    .select('stripe_payment_intent_id, amount_cents')
    .eq('booking_id', bookingId)
    .eq('status', 'held')
    .single();

  if (payment?.stripe_payment_intent_id) {
    // Capture PaymentIntent via Stripe API
    const stripe = getStripe();
    try {
      await stripe.paymentIntents.capture(payment.stripe_payment_intent_id);

      // Update payment status to captured
      await admin
        .from('payments')
        .update({ status: 'captured' })
        .eq('booking_id', bookingId);
    } catch (err) {
      console.error('Stripe capture error:', err);
      return NextResponse.json({ error: 'Failed to capture payment' }, { status: 500 });
    }
  }

  // Calculate payout
  const subtotalCents = Number(booking.subtotal_cents);
  const platformFeeCents = Math.round(subtotalCents * 0.10);
  const netPayoutCents = subtotalCents - platformFeeCents;

  // Get lister's payout delay (default 7 days)
  const { data: listerProfile } = await admin
    .from('lister_profiles')
    .select('payout_delay_days')
    .eq('user_id', listing.lister_id)
    .single();

  const payoutDelayDays = listerProfile?.payout_delay_days ?? 7;
  const scheduledFor = new Date();
  scheduledFor.setDate(scheduledFor.getDate() + payoutDelayDays);

  // Create payout record when payment is captured
  if (payment?.stripe_payment_intent_id) {
    try {
      const { error: payoutError } = await admin.from('payouts').insert({
        booking_id: bookingId,
        lister_id: listing.lister_id,
        gross_cents: subtotalCents,
        platform_fee_cents: platformFeeCents,
        net_cents: netPayoutCents,
        status: 'pending',
        scheduled_for: scheduledFor.toISOString(),
      });
      if (payoutError) {
        console.error('Error creating payout record:', payoutError);
      }
    } catch (err: unknown) {
      console.error('Error creating payout record:', err);
    }
  }

  // Update booking status to completed
  const { error: updateError } = await admin
    .from('bookings')
    .update({
      status: 'completed',
      completed_at: completedAt,
    })
    .eq('id', bookingId);

  if (updateError) {
    console.error('Error completing booking:', updateError);
    return NextResponse.json({ error: 'Failed to complete booking' }, { status: 500 });
  }

  // Call refresh_lister_rating() DB function
  await admin.rpc('refresh_lister_rating', { p_lister_id: listing.lister_id });

  // Send review request emails to both parties
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);

    const renterProfile = booking.renter as unknown as { email: string; full_name: string | null };

    // Queue review request to renter (in production, this would be scheduled for 24h later)
    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: renterProfile.email,
      subject: `How was your hire? - ${listing.title}`,
      react: ReviewRequestEmail({
        booking: {
          id: booking.id,
          starts_at: new Date(booking.starts_at),
          ends_at: new Date(booking.ends_at),
        },
        listing: {
          title: listing.title,
        },
        recipientName: renterProfile.full_name || 'Renter',
        direction: 'renter_to_lister',
        reviewUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/bookings/${booking.id}/review`,
      }),
    }).catch(err => {
      console.error('Failed to send review request email to renter:', err);
    });

    // Queue review request to lister
    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: listing.lister.email,
      subject: `How was your renter? - ${listing.title}`,
      react: ReviewRequestEmail({
        booking: {
          id: booking.id,
          starts_at: new Date(booking.starts_at),
          ends_at: new Date(booking.ends_at),
        },
        listing: {
          title: listing.title,
        },
        recipientName: listing.lister.full_name || 'Lister',
        direction: 'lister_to_renter',
        reviewUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/bookings/${booking.id}/review`,
      }),
    }).catch(err => {
      console.error('Failed to send review request email to lister:', err);
    });
  }

  const updatedBooking = await admin
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single();

  return NextResponse.json(updatedBooking);
}