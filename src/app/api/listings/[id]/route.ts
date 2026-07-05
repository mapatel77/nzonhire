import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export const dynamic = 'force-dynamic';

function parseCookies(cookieString: string): { name: string; value: string }[] {
  if (!cookieString) return [];
  return cookieString.split(';').reduce<{ name: string; value: string }[]>((acc, pair) => {
    const eqIdx = pair.indexOf('=');
    if (eqIdx < 0) return acc;
    acc.push({ name: pair.slice(0, eqIdx).trim(), value: pair.slice(eqIdx + 1).trim() });
    return acc;
  }, []);
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  try {
    const cookieString = req.headers.get('cookie') ?? '';
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return parseCookies(cookieString); },
          setAll() {},
        },
      },
    );

    const { data: { user } } = await supabase.auth.getSession();

    if (!user) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const result = await supabase.auth.getUser();
        clearTimeout(timeout);
        if (!result.data.user) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
      } catch {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
    }

    const { data: listing, error: listingError } = await supabase
      .from('listings')
      .select('*')
      .eq('id', id)
      .single();

    if (listingError || !listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const { data: media } = await supabase
      .from('listing_media')
      .select('*')
      .eq('listing_id', id)
      .order('sort_order');

    // Pricing is now on the listing row itself — no separate pricing_rules query needed
    return NextResponse.json({ listing, media: media ?? [] }, { status: 200 });
  } catch (err) {
    console.error('[GET /api/listings/:id] Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const { id } = params;
  try {
    const cookieString = req.headers.get('cookie') ?? '';
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return parseCookies(cookieString); },
          setAll() {},
        },
      },
    );

    let authUserId: string | null = null;
    const { data: { user } } = await supabase.auth.getSession();
    if (user) {
      authUserId = user.id;
    } else {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const result = await supabase.auth.getUser();
        clearTimeout(timeout);
        authUserId = result.data.user?.id ?? null;
      } catch {
        // continue with null
      }
    }

    if (!authUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const {
      title, description, rules,
      location_address, location_suburb, location_city, location_region,
      deposit_amount_cents, instant_book,
      hourly_rate_cents, daily_rate_cents, weekly_rate_cents,
    } = body;

    const { data: listing } = await supabase
      .from('listings')
      .select('lister_profile_id, id')
      .eq('id', id)
      .single();

    if (!listing) {
      return NextResponse.json({ error: 'Listing not found' }, { status: 404 });
    }

    const { data: lp } = await supabase
      .from('lister_profiles')
      .select('user_id')
      .eq('id', listing.lister_profile_id)
      .single();

    if (!lp || lp.user_id !== authUserId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { error: updateError } = await supabase
      .from('listings')
      .update({
        title, description, rules,
        location_address, location_suburb, location_city, location_region,
        deposit_amount_cents, instant_book,
        hourly_rate_cents: hourly_rate_cents ?? 0,
        daily_rate_cents: daily_rate_cents ?? 0,
        weekly_rate_cents: weekly_rate_cents ?? 0,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (err) {
    console.error('[PATCH /api/listings/:id] Unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}