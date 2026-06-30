import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { Resend } from 'resend';
import { BookingRequestEmail } from '@/lib/resend/templates/booking-request';

const createBookingSchema = z.object({
  listing_id: z.string().uuid(),
  starts_at: z.string().datetime(),
  ends_at: z.string().datetime(),
  message: z.string().optional(),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createBookingSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
  }

  const { listing_id, starts_at, ends_at, message } = parsed.data;

  const supabase = createAdminClient() as any;
  const admin = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get listing details
  const { data: listing, error: listingError } = await admin
    .from('listings')
    .select(`
      *,
      lister:users!listings_lister_id_fkey (
        id,
        email,
        full_name
      )
    `)
    .eq('id', listing_id)
    .single();

  if (listingError || !listing) {
    return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
  }

  // Prevent booking own listing
  if (listing.lister_id === user.id) {
    return NextResponse.json({ error: 'Cannot book your own listing' }, { status: 400 });
  }

  // Check availability using DB function
  const { data: availabilityResult, error: availabilityError } = await admin
    .rpc('check_availability', {
      p_listing_id: listing_id,
      p_starts_at: starts_at,
      p_ends_at: ends_at,
    });

  if (availabilityError) {
    console.error('Availability check error:', availabilityError);
    return NextResponse.json({ error: 'Failed to check availability' }, { status: 500 });
  }

  if (!availabilityResult) {
    return NextResponse.json({ error: 'Listing is not available for the selected dates' }, { status: 409 });
  }

  // Calculate booking price using DB function
  const { data: pricingResult, error: pricingError } = await admin
    .rpc('calculate_booking_price', {
      p_listing_id: listing_id,
      p_starts_at: starts_at,
      p_ends_at: ends_at,
    });

  if (pricingError) {
    console.error('Pricing calculation error:', pricingError);
    return NextResponse.json({ error: 'Failed to calculate pricing' }, { status: 500 });
  }

  const pricing = pricingResult as {
    subtotal_cents: number;
    cleaning_fee_cents: number;
    delivery_fee_cents: number;
    total_cents: number;
  };

  // Get user's profile from users table
  const { data: profile } = await admin
    .from('users')
    .select('full_name')
    .eq('id', user.id)
    .single();

  // Insert booking
  const { data: booking, error: bookingInsertError } = await admin
    .from('bookings')
    .insert({
      listing_id,
      renter_id: user.id,
      lister_id: listing.lister_id,
      starts_at,
      ends_at,
      subtotal_cents: pricing.subtotal_cents,
      cleaning_fee_cents: pricing.cleaning_fee_cents,
      delivery_fee_cents: pricing.delivery_fee_cents,
      total_cents: pricing.total_cents,
      message: message || null,
      status: 'pending',
    })
    .select()
    .single();

  if (bookingInsertError) {
    console.error('Booking insertion error:', bookingInsertError);
    return NextResponse.json({ error: 'Failed to create booking' }, { status: 500 });
  }

  // Send notification email to lister via Resend
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);

    const listerProfile = listing.lister as unknown as { email: string; full_name: string | null };

    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: listerProfile.email,
      subject: `New Booking Request - ${listing.title}`,
      react: BookingRequestEmail({
        booking: {
          id: booking.id,
          starts_at: new Date(starts_at),
          ends_at: new Date(ends_at),
          total_cents: pricing.total_cents,
          message: message || null,
        },
        listing: {
          title: listing.title,
        },
        renter: {
          name: profile?.full_name || 'Anonymous',
        },
        viewBookingUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/bookings/${booking.id}`,
      }),
    }).catch(err => {
      console.error('Failed to send booking request email:', err);
    });
  }

  return NextResponse.json(booking, { status: 201 });
}