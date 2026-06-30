import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import Stripe from 'stripe';

export async function POST(request: Request) {
  // Auth check
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return []; },
        setAll() {},
      },
    },
  );
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Get lister profile
  const { data: lp } = await supabase
    .from('lister_profiles')
    .select('stripe_account_id, stripe_account_status')
    .eq('user_id', user.id)
    .single() as { data: { stripe_account_id: string; stripe_account_status: string; id: string } | null };

  if (!lp?.stripe_account_id) {
    return NextResponse.json({ error: 'No Stripe account connected' }, { status: 400 });
  }

  if (lp.stripe_account_status !== 'active') {
    return NextResponse.json({ error: 'Stripe account not active' }, { status: 400 });
  }

  // Get pending payouts
  const { data: pendingPayouts } = await supabase
    .from('payouts')
    .select('*')
    .eq('lister_profile_id', lp.id)
    .eq('status', 'pending')
    .lte('scheduled_for', new Date().toISOString());

  if (!pendingPayouts?.length) {
    return NextResponse.json({ error: 'No payouts ready to process' }, { status: 400 });
  }

  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-06-20' });
  const results = [];

  for (const payout of pendingPayouts) {
    try {
      const transfer = await stripe.transfers.create({
        amount: payout.net_cents,
        currency: 'nzd',
        destination: lp.stripe_account_id,
        transfer_group: `payout-${payout.id}`,
      });

      await supabase
        .from('payouts')
        .update({
          stripe_transfer_id: transfer.id,
          status: 'paid',
          paid_at: new Date().toISOString(),
        })
        .eq('id', payout.id);

      results.push({ id: payout.id, transfer_id: transfer.id, status: 'paid' });
    } catch (err: any) {
      await supabase
        .from('payouts')
        .update({ status: 'failed' })
        .eq('id', payout.id);

      results.push({ id: payout.id, error: err.message, status: 'failed' });
    }
  }

  return NextResponse.json({ results });
}