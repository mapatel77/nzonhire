import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { Resend } from 'resend';
import { format } from 'date-fns';

const raiseDisputeSchema = z.object({
  booking_id: z.string().uuid(),
  reason: z.enum([
    'damage',
    'not_as_described',
    'no_show',
    'late_return',
    'safety_concern',
    'other',
  ]),
  description: z.string().min(50, 'Description must be at least 50 characters'),
  evidence_urls: z.array(z.string().url()).optional(),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = raiseDisputeSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
  }

  const { booking_id, reason, description, evidence_urls } = parsed.data;

  const supabase = createAdminClient() as any;
  const admin = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get booking with listing and parties info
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
    .eq('id', booking_id)
    .single();

  if (bookingError || !booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const listing = booking.listing as unknown as {
    lister_id: string;
    title: string;
    lister: { email: string; full_name: string | null };
  };

  const renterProfile = booking.renter as unknown as { email: string; full_name: string | null };

  // Verify user is either renter or lister
  if (booking.renter_id !== user.id && listing.lister_id !== user.id) {
    return NextResponse.json({ error: 'Not authorized to raise a dispute for this booking' }, { status: 403 });
  }

  // Verify booking is in a state that can be disputed
  const disputableStatuses = ['confirmed', 'completed'];
  if (!disputableStatuses.includes(booking.status)) {
    return NextResponse.json({ error: 'Cannot raise a dispute for this booking status' }, { status: 400 });
  }

  // Check for existing open dispute
  const { data: existingDispute } = await admin
    .from('disputes')
    .select('id')
    .eq('booking_id', booking_id)
    .eq('status', 'open')
    .single();

  if (existingDispute) {
    return NextResponse.json({ error: 'An open dispute already exists for this booking' }, { status: 409 });
  }

  // Insert dispute
  const { data: dispute, error: disputeError } = await admin
    .from('disputes')
    .insert({
      booking_id,
      raised_by: user.id,
      reason,
      description,
      evidence_urls: evidence_urls || [],
      status: 'open',
    })
    .select()
    .single();

  if (disputeError) {
    console.error('Error creating dispute:', disputeError);
    return NextResponse.json({ error: 'Failed to raise dispute' }, { status: 500 });
  }

  // Notify admin and both parties
  const resendApiKey = process.env.RESEND_API_KEY;
  if (resendApiKey) {
    const resend = new Resend(resendApiKey);
    const adminEmail = process.env.ADMIN_EMAIL || 'support@nzonhire.co.nz';

    // Notify admin
    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: adminEmail,
      subject: `[DISPUTE #${dispute.id}] New dispute raised - Booking ${booking_id}`,
      html: `
        <h2>New Dispute Raised</h2>
        <p><strong>Dispute ID:</strong> ${dispute.id}</p>
        <p><strong>Booking ID:</strong> ${booking_id}</p>
        <p><strong>Reason:</strong> ${reason}</p>
        <p><strong>Description:</strong></p>
        <p>${description}</p>
        <p><strong>Evidence URLs:</strong> ${evidence_urls?.join(', ') || 'None'}</p>
        <p><strong>Raised by:</strong> ${user.id}</p>
        <p><a href="${process.env.NEXT_PUBLIC_SITE_URL}/admin/disputes/${dispute.id}">View Dispute</a></p>
      `,
    }).catch(err => {
      console.error('Failed to send dispute notification to admin:', err);
    });

    // Notify the other party
    const otherPartyEmail = user.id === listing.lister_id
      ? renterProfile.email
      : listing.lister.email;
    const otherPartyName = user.id === listing.lister_id
      ? renterProfile.full_name
      : listing.lister.full_name;

    await resend.emails.send({
      from: 'NZ OnHire <noreply@nzonhire.co.nz>',
      to: otherPartyEmail,
      subject: `Dispute raised regarding your booking - ${listing.title}`,
      html: `
        <h2>Dispute Raised</h2>
        <p>Hi ${otherPartyName},</p>
        <p>A dispute has been raised regarding your booking for <strong>${listing.title}</strong>.</p>
        <p><strong>Reason:</strong> ${reason}</p>
        <p><strong>Description:</strong></p>
        <p>${description}</p>
        <p>Our team will review the dispute and get back to you shortly.</p>
        <p><a href="${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/bookings/${booking_id}">View Booking</a></p>
      `,
    }).catch(err => {
      console.error('Failed to send dispute notification to other party:', err);
    });
  }

  return NextResponse.json(dispute, { status: 201 });
}