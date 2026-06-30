import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';

const availabilitySchema = z.object({
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: listingId } = await params;
  const { searchParams } = new URL(request.url);

  const from = searchParams.get('from');
  const to = searchParams.get('to');

  if (!from || !to) {
    return NextResponse.json({ error: 'from and to query parameters are required' }, { status: 400 });
  }

  const supabase = createAdminClient() as any;

  // Verify listing exists
  const { data: listing, error: listingError } = await supabase
    .from('listings')
    .select('id')
    .eq('id', listingId)
    .single();

  if (listingError || !listing) {
    return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
  }

  // Get availability blocks within date range
  const { data: blocks, error: blocksError } = await supabase
    .from('availability_blocks')
    .select(`
      id,
      starts_at,
      ends_at,
      block_type
    `)
    .eq('listing_id', listingId)
    .or(`starts_at.gte.${from},ends_at.lte.${to}`)
    .order('starts_at', { ascending: true });

  if (blocksError) {
    console.error('Error fetching availability blocks:', blocksError);
    return NextResponse.json({ error: 'Failed to fetch availability' }, { status: 500 });
  }

  return NextResponse.json({ blocks });
}