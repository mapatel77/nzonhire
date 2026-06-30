import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe/client';

const createConnectAccountSchema = z.object({});

export async function POST(request: Request) {
  const supabase = createAdminClient() as any;

  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Get user's lister profile
  const { data: listerProfile, error: profileError } = await supabase
    .from('lister_profiles')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (profileError) {
    return NextResponse.json({ error: 'Lister profile not found' }, { status: 404 });
  }

  const stripe = getStripe();
  const platformAccountId = process.env.STRIPE_PLATFORM_ACCOUNT_ID!;

  let stripeAccountId = listerProfile.stripe_account_id;

  // Create Stripe Connect account if not exists
  if (!stripeAccountId) {
    const account = await stripe.accounts.create({
      type: 'express',
      country: 'NZ',
      email: user.email,
      metadata: {
        user_id: user.id,
        lister_profile_id: listerProfile.id,
      },
      capabilities: {
        card_payments: { requested: true },
        transfers: { requested: true },
      },
    });

    stripeAccountId = account.id;

    // Update lister profile with Stripe account ID
    await supabase
      .from('lister_profiles')
      .update({ stripe_account_id: stripeAccountId })
      .eq('user_id', user.id);
  }

  // Create account link for onboarding
  const accountLink = await stripe.accountLinks.create({
    account: stripeAccountId,
    refresh_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/stripe/connect/refresh`,
    return_url: `${process.env.NEXT_PUBLIC_SITE_URL}/dashboard/stripe/connect/return`,
    type: 'account_onboarding',
  });

  return NextResponse.json({ url: accountLink.url });
}