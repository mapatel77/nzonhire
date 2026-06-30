import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const createReviewSchema = z.object({
  booking_id: z.string().uuid(),
  direction: z.enum(['renter_to_lister', 'lister_to_renter']),
  rating: z.number().int().min(1).max(5),
  body: z.string().min(20, 'Review must be at least 20 characters'),
});

export async function POST(request: Request) {
  const body = await request.json();
  const parsed = createReviewSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid request body', details: parsed.error.flatten() }, { status: 400 });
  }

  const { booking_id, direction, rating, body: reviewBody } = parsed.data;

  const supabase = createAdminClient() as any;
  const admin = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get booking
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

  // Verify booking is completed
  if (booking.status !== 'completed') {
    return NextResponse.json({ error: 'Can only review completed bookings' }, { status: 400 });
  }

  const listing = booking.listing as unknown as {
    lister_id: string;
    lister: { id: string };
  };

  const renterProfile = booking.renter as unknown as { id: string };

  // Verify user is either renter or lister based on direction
  if (direction === 'renter_to_lister' && booking.renter_id !== user.id) {
    return NextResponse.json({ error: 'Only the renter can leave a renter-to-lister review' }, { status: 403 });
  }

  if (direction === 'lister_to_renter' && listing.lister_id !== user.id) {
    return NextResponse.json({ error: 'Only the lister can leave a lister-to-renter review' }, { status: 403 });
  }

  // Check if user already submitted a review in this direction
  const { data: existingReview } = await admin
    .from('reviews')
    .select('id')
    .eq('booking_id', booking_id)
    .eq('reviewer_id', user.id)
    .single();

  if (existingReview) {
    return NextResponse.json({ error: 'You have already submitted a review for this booking' }, { status: 409 });
  }

  // Determine reviewee
  const revieweeId = direction === 'renter_to_lister' ? listing.lister_id : booking.renter_id;

  // Insert review
  const { data: review, error: reviewError } = await admin
    .from('reviews')
    .insert({
      booking_id,
      reviewer_id: user.id,
      reviewee_id: revieweeId,
      direction,
      rating,
      body: reviewBody,
      published: false, // Will be updated by try_publish_reviews()
    })
    .select()
    .single();

  if (reviewError) {
    console.error('Error creating review:', reviewError);
    return NextResponse.json({ error: 'Failed to create review' }, { status: 500 });
  }

  // Try to publish reviews (this may publish both if both parties have reviewed)
  const { data: publishResult } = await admin
    .rpc('try_publish_reviews', { p_booking_id: booking_id });

  const isPublished = publishResult === true;

  // If published, update the review status
  if (isPublished) {
    await admin
      .from('reviews')
      .update({ published: true, published_at: new Date().toISOString() })
      .eq('booking_id', booking_id);
  }

  const updatedReview = await admin
    .from('reviews')
    .select('*')
    .eq('id', review.id)
    .single();

  return NextResponse.json({ ...updatedReview, is_published: isPublished }, { status: 201 });
}