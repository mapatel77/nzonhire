import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminClient } from '@/lib/supabase/admin';
import { Resend } from 'resend';
import { BookingConfirmedEmail } from '@/lib/resend/templates/booking-confirmed';
import { formatNzd } from '@/lib/utils/currency';
import { format } from 'date-fns';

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

  // Get booking with listing details
  const { data: booking, error: bookingError } = await admin
    .from('bookings')
    .select(`
      *,
      listing:listings (
        id,
        title,
        lister_id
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

  const listing = booking.listing as unknown as { lister_id: string; title: string };

  // Verify user is the lister
  if (listing.lister_id !== user.id) {
    return NextResponse.json({ error: 'Only the lister can confirm this booking' }, { status: 403 });
  }

  // Verify booking is in pending status
  if (booking.status !== 'pending') {
    return NextResponse.json({ error: `Cannot confirm booking in ${booking.status} status` }, { status: 400 });
  }

  const confirmedAt = new Date().toISOString();

  // Update booking status to confirmed
  const { error: updateError } = await admin
    .from('bookings')
    .update({
      status: 'confirmed',
      confirmed_at: confirmedAt,
    })
    .eq('id', bookingId);

  if (updateError) {
    console.error('Error confirming booking:', updateError);
    return NextResponse.json({ error: 'Failed to confirm booking' }, { status: 500 });
  }

  // Create availability block for the booking dates
  const { error: blockError } = await admin
    .from('availability_blocks')
    .insert({
      listing_id: booking.listing_id,
      booking_id: bookingId,
      starts_at: booking.starts_at,
      ends_at: booking.ends_at,
      block_type: 'booking',
    });

  if (blockError) {
    console.error('Error creating availability block:', blockError);
  }

  // Send confirmation email to renter
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);
    const renterProfile = booking.renter as unknown as { email: string; full_name: string | null };

    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: renterProfile.email,
      subject: `Booking Confirmed! - ${listing.title}`,
      react: BookingConfirmedEmail({
        booking: {
          id: booking.id,
          starts_at: new Date(booking.starts_at),
          ends_at: new Date(booking.ends_at),
          total_cents: Number(booking.total_cents),
          status: 'confirmed',
        },
        listing: {
          title: listing.title,
        },
        renter: {
          name: renterProfile.full_name || 'Renter',
        },
        viewBookingUrl: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/bookings/${booking.id}`,
      }),
    }).catch(err => {
      console.error('Failed to send booking confirmation email:', err);
    });
  }

  const updatedBooking = await admin
    .from('bookings')
    .select('*')
    .eq('id', bookingId)
    .single();

  return NextResponse.json(updatedBooking);
}