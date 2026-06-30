import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe/client';

const createPaymentIntentSchema = z.object({
  booking_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createPaymentIntentSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
  }

  const { booking_id } = parsed.data;

  const supabase = createAdminClient() as any;
  const admin = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get booking with listing and lister info
  const { data: booking, error: bookingError } = await admin
    .from('bookings')
    .select(`
      *,
      listings (
        id,
        title,
        lister_id,
        lister_profile: lister_profiles (
          user_id,
          stripe_account_id,
          stripe_account_status
        )
      ),
      renter_profile: users (
        id,
        stripe_customer_id
      )
    `)
    .eq('id', booking_id)
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  // Verify user is the renter
  const listing = booking.listings as unknown as {
    lister_id: string;
    lister_profile: { stripe_account_id: string | null; stripe_account_status: string };
  };

  if (listing.lister_id === user.id) {
    return NextResponse.json({ error: 'Lister cannot create payment for own listing' }, { status: 403 });
  }

  const profile = booking.renter_profile as unknown as { stripe_customer_id: string | null } | null;

  const stripe = getStripe();

  // Create or get Stripe customer
  let stripeCustomerId = profile?.stripe_customer_id;

  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({
      email: user.email,
      metadata: {
        user_id: user.id,
      },
    });

    stripeCustomerId = customer.id;

    // Update user record with Stripe customer ID
    await admin
      .from('users')
      .update({ stripe_customer_id: stripeCustomerId })
      .eq('id', user.id);
  }

  // Get lister's Stripe account
  const listerProfile = listing.lister_profile as unknown as {
    stripe_account_id: string | null;
    stripe_account_status: string;
  };

  if (!listerProfile?.stripe_account_id || listerProfile.stripe_account_status !== 'active') {
    return NextResponse.json({ error: 'Lister Stripe account not ready' }, { status: 400 });
  }

  const subtotalCents = Number(booking.subtotal_cents);
  const platformFeeAmount = Math.round(subtotalCents * 0.10);

  // Create PaymentIntent with manual capture
  const paymentIntent = await stripe.paymentIntents.create({
    amount: Number(booking.total_cents),
    currency: 'nzd',
    capture_method: 'manual',
    customer: stripeCustomerId,
    application_fee_amount: platformFeeAmount,
    transfer_data: {
      destination: listerProfile.stripe_account_id,
    },
    metadata: {
      booking_id: booking.id,
      renter_id: user.id,
      lister_id: listing.lister_id,
    },
  });

  return NextResponse.json({ client_secret: paymentIntent.client_secret });
}