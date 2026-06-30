import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import Stripe from 'stripe';
import { createAdminClient } from '@/lib/supabase/admin';
import { getStripe } from '@/lib/stripe/client';
import type { Database } from '@/types/database';

type Booking = Database['public']['Tables']['bookings']['Row'];
type Payment = Database['public']['Tables']['payments']['Row'];
type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];
type Payout = Database['public']['Tables']['payouts']['Row'];

const STRIPE_WEBHOOK_SECRET = process.env.STRIPE_WEBHOOK_SECRET!;

export async function POST(request: Request) {
  const body = await request.text();
  const headersList = await headers();
  const signature = headersList.get('stripe-signature');

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 });
  }

  const stripe = getStripe();
  let event: Stripe.Event;

  try {
    event = stripe.webhooks.constructEvent(body, signature, STRIPE_WEBHOOK_SECRET);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    console.error('Webhook signature verification failed:', message);
    return NextResponse.json({ error: `Webhook Error: ${message}` }, { status: 400 });
  }

  const admin = createAdminClient() as any;

  try {
    switch (event.type as any) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const { error } = await admin
          .from('payments')
          .update({ status: 'held' as const })
          .eq('stripe_payment_intent_id', paymentIntent.id);

        if (error) {
          console.error('Failed to update payment status to held:', error);
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        const bookingId = paymentIntent.metadata?.booking_id;

        if (bookingId) {
          const { error } = await admin
            .from('bookings')
            .update({ status: 'cancelled' as const })
            .eq('id', bookingId);

          if (error) {
            console.error('Failed to cancel booking on payment failure:', error);
          }
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = typeof charge.payment_intent === 'string'
          ? charge.payment_intent
          : charge.payment_intent?.id;

        if (paymentIntentId) {
          const { data: payment } = await admin
            .from('payments')
            .select('id')
            .eq('stripe_payment_intent_id', paymentIntentId)
            .single();

          if (payment) {
            const refundAmountCents = typeof charge.amount === 'number' ? charge.amount : 0;
            const { error } = await admin
              .from('payments')
              .update({
                status: 'refunded' as const,
                refund_amount_cents: refundAmountCents,
              })
              .eq('stripe_payment_intent_id', paymentIntentId);

            if (error) {
              console.error('Failed to update payment status to refunded:', error);
            }
          }
        }
        break;
      }

      case 'account.updated': {
        const account = event.data.object as Stripe.Account;

        const { error } = await admin
          .from('lister_profiles')
          .update({
            stripe_account_status: account.charges_enabled ? 'active' : 'restricted',
            stripe_account_id: account.id,
          })
          .eq('stripe_account_id', account.id);

        if (error) {
          console.error('Failed to update lister profile stripe status:', error);
        }
        break;
      }

      case 'transfer.paid': {
        const transfer = (event as any).data.object as Stripe.Transfer;
        const payoutId = transfer.metadata?.payout_id;

        if (payoutId) {
          const { error } = await admin
            .from('payouts')
            .update({
              status: 'paid' as const,
              paid_at: new Date().toISOString(),
            })
            .eq('id', payoutId);

          if (error) {
            console.error('Failed to update payout status to paid:', error);
          }
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
  } catch (err) {
    console.error('Error processing webhook event:', err);
  }

  // Always return 200 quickly to prevent Stripe retries
  return NextResponse.json({ received: true });
}