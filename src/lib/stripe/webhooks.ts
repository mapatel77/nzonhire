import Stripe from 'stripe';

export type PaymentIntentStatus =
  | 'requires_payment_method'
  | 'requires_confirmation'
  | 'requires_action'
  | 'processing'
  | 'requires_capture'
  | 'canceled'
  | 'succeeded';

export type WebhookEventType =
  | 'payment_intent.succeeded'
  | 'payment_intent.payment_failed'
  | 'charge.refunded'
  | 'account.updated'
  | 'transfer.paid';

/**
 * Maps Stripe PaymentIntent status to application PaymentStatus
 */
export function mapPaymentIntentStatus(
  status: Stripe.PaymentIntent.Status
): PaymentIntentStatus {
  const statusMap: Record<Stripe.PaymentIntent.Status, PaymentIntentStatus> = {
    requires_payment_method: 'requires_payment_method',
    requires_confirmation: 'requires_confirmation',
    requires_action: 'requires_action',
    processing: 'processing',
    requires_capture: 'requires_capture',
    canceled: 'canceled',
    succeeded: 'succeeded',
  };

  return statusMap[status] ?? 'canceled';
}

/**
 * Extract booking ID from PaymentIntent metadata
 */
export function getBookingFromPaymentIntent(
  paymentIntent: Stripe.PaymentIntent
): string | null {
  return paymentIntent.metadata?.booking_id ?? null;
}

/**
 * Extract booking ID from Charge metadata
 */
export function getBookingFromCharge(charge: Stripe.Charge): string | null {
  if (typeof charge.payment_intent === 'string') {
    return null; // PaymentIntent ID, not booking ID
  }
  return charge.payment_intent?.metadata?.booking_id ?? null;
}

/**
 * Extract payout ID from Transfer metadata
 */
export function getPayoutIdFromTransfer(transfer: Stripe.Transfer): string | null {
  return transfer.metadata?.payout_id ?? null;
}

/**
 * Check if a Stripe Account is fully onboarded
 */
export function isAccountFullyOnboarded(account: Stripe.Account): boolean {
  return (
    account.charges_enabled &&
    account.payouts_enabled &&
    account.details_submitted
  );
}

/**
 * Get the appropriate status for a lister profile based on Stripe account
 */
export function getListerStripeStatus(
  account: Stripe.Account
): 'active' | 'restricted' | 'pending' {
  if (!account.details_submitted) {
    return 'pending';
  }
  if (!account.charges_enabled || !account.payouts_enabled) {
    return 'restricted';
  }
  return 'active';
}

/**
 * Validate that a webhook event has expected structure for specific event types
 */
export function isValidPaymentIntentEvent(
  event: Stripe.Event
): event is Stripe.Event & {
  data: { object: Stripe.PaymentIntent };
} {
  return (
    event.type === 'payment_intent.succeeded' ||
    event.type === 'payment_intent.payment_failed' ||
    event.type === 'payment_intent.canceled'
  );
}

export function isValidChargeEvent(
  event: Stripe.Event
): event is Stripe.Event & {
  data: { object: Stripe.Charge };
} {
  return event.type === 'charge.refunded';
}

export function isValidAccountEvent(
  event: Stripe.Event
): event is Stripe.Event & {
  data: { object: Stripe.Account };
} {
  return event.type === 'account.updated';
}

export function isValidTransferEvent(
  event: Stripe.Event
): event is Stripe.Event & {
  data: { object: Stripe.Transfer };
} {
  return (event.type as string) === 'transfer.paid';
}

/**
 * Safe event object type guard for all webhook event types we handle
 */
export function isHandledWebhookEvent(event: Stripe.Event): boolean {
  const handledEvents: WebhookEventType[] = [
    'payment_intent.succeeded',
    'payment_intent.payment_failed',
    'charge.refunded',
    'account.updated',
    'transfer.paid',
  ];
  return handledEvents.includes(event.type as WebhookEventType);
}

/**
 * Extract useful debugging info from a webhook event
 */
export function getWebhookEventSummary(
  event: Stripe.Event
): {
  type: string;
  id: string;
  created: Date;
  hasPaymentIntent: boolean;
  hasBookingId: boolean;
} {
  let hasPaymentIntent = false;
  let hasBookingId = false;

  if (isValidPaymentIntentEvent(event)) {
    hasPaymentIntent = true;
    hasBookingId = !!event.data.object.metadata?.booking_id;
  } else if (isValidChargeEvent(event)) {
    hasPaymentIntent = true;
    hasBookingId = !!(
      typeof event.data.object.payment_intent === 'string'
        ? false
        : event.data.object.payment_intent?.metadata?.booking_id
    );
  } else if (isValidTransferEvent(event)) {
    hasBookingId = !!event.data.object.metadata?.payout_id;
  }

  return {
    type: event.type,
    id: event.id,
    created: new Date(event.created * 1000),
    hasPaymentIntent,
    hasBookingId,
  };
}