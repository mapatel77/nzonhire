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

async function authUser(req: Request): Promise<string | null> {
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
  if (user) return user.id;

  try {
    const controller = new AbortController();
    const to = setTimeout(() => controller.abort(), 5000);
    const result = await supabase.auth.getUser();
    clearTimeout(to);
    return result.data.user?.id ?? null;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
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

  const userId = await authUser(req);
  if (!userId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();
  const {
    title, description, hire_type, category_id,
    location_address, location_suburb, location_city, location_region,
    deposit_amount_cents, instant_book, rules,
    hourly_rate_cents, daily_rate_cents, weekly_rate_cents,
    images,
  } = body;

  // Get or create lister profile — every authenticated user can list
  let { data: lp } = await supabase
    .from('lister_profiles')
    .select('id')
    .eq('user_id', userId)
    .single();

  if (!lp) {
    const { data: newLp, error: lpCreateError } = await supabase
      .from('lister_profiles')
      .insert({ user_id: userId })
      .select('id')
      .single();

    if (lpCreateError || !newLp) {
      return NextResponse.json({ error: 'Failed to create lister profile' }, { status: 500 });
    }
    lp = newLp;
  }

  // Create listing with pricing columns
  const { data: newListing, error: listingError } = await supabase
    .from('listings')
    .insert({
      lister_profile_id: lp.id,
      category_id: category_id || null,
      title,
      description,
      hire_type,
      status: 'active',
      location_address: location_address || null,
      location_suburb: location_suburb || null,
      location_city: location_city || null,
      location_region: location_region || null,
      deposit_amount_cents: deposit_amount_cents || 0,
      instant_book: instant_book || false,
      rules: rules || null,
      hourly_rate_cents: hourly_rate_cents || 0,
      daily_rate_cents: daily_rate_cents || 0,
      weekly_rate_cents: weekly_rate_cents || 0,
    })
    .select('id')
    .single();

  if (listingError || !newListing) {
    return NextResponse.json({ error: listingError?.message ?? 'Failed to create listing' }, { status: 500 });
  }

  // Upload images
  const imageResults = [];
  for (let i = 0; i < (images?.length ?? 0); i++) {
    const img = images[i];
    const ext = (img.name ?? 'jpg').split('.').pop() ?? 'jpg';
    const path = `${newListing.id}/${Date.now()}-${i}.${ext}`;

    if (img.base64) {
      const buffer = Buffer.from(img.base64, 'base64');
      const { error: uploadError } = await supabase.storage
        .from('listing-media')
        .upload(path, buffer, { contentType: img.contentType ?? 'image/jpeg' });

      if (uploadError) {
        console.error('[POST /api/listings] Storage upload error:', uploadError);
        continue;
      }

      const { error: mediaError } = await supabase.from('listing_media').insert({
        listing_id: newListing.id,
        storage_path: path,
        sort_order: i,
      });

      if (mediaError) {
        console.error('[POST /api/listings] listing_media insert error:', mediaError);
        continue;
      }

      imageResults.push({ path, success: true });
    }
  }

  return NextResponse.json({ id: newListing.id, imagesUploaded: imageResults.length }, { status: 201 });
}