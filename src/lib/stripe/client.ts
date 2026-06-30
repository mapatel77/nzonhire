import Stripe from 'stripe';

/**
 * Returns the shared Stripe instance.
 * Initialised with the secret key from environment.
 */
export function getStripe(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;

  if (!secretKey) {
    throw new Error('Missing STRIPE_SECRET_KEY env var');
  }

  return new Stripe(secretKey, {
    apiVersion: '2024-06-20',
    typescript: true,
  });
}

/**
 * Stripe publishable key (for the browser).
 */
export function getStripePublishableKey(): string {
  const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
  if (!key) throw new Error('Missing NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY');
  return key;
}