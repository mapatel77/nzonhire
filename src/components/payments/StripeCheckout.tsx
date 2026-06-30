'use client';

import { Elements, CardElement, useStripe, useElements } from '@stripe/react-stripe-js';
import { useState } from 'react';
import { getStripePublishableKey } from '@/lib/stripe/client';
import { loadStripe } from '@stripe/stripe-js';
import { Button } from '@/components/ui/button';
import { AlertCircle } from 'lucide-react';

// Initialize Stripe outside component to avoid recreating on each render
let stripePromise: ReturnType<typeof loadStripe> | null = null;
function getStripePromise() {
  if (!stripePromise) {
    stripePromise = loadStripe(getStripePublishableKey());
  }
  return stripePromise;
}

interface StripeCheckoutProps {
  clientSecret: string;
  onSuccess: (paymentIntentId: string) => void;
  onError: (error: string) => void;
}

function CheckoutForm({ clientSecret, onSuccess, onError }: StripeCheckoutProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [cardError, setCardError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setCardError('');

    const { error, paymentIntent } = await stripe.confirmCardPayment(clientSecret, {
      payment_method: {
        card: elements.getElement(CardElement)!,
      },
    });

    if (error) {
      setCardError(error.message ?? 'Payment failed');
      onError(error.message ?? 'Payment failed');
    } else if (paymentIntent?.status === 'succeeded' || paymentIntent?.status === 'requires_capture') {
      onSuccess(paymentIntent.id);
    }
    setProcessing(false);
  };

  const cardStyle = {
    style: {
      base: {
        fontSize: '16px',
        color: '#0f172a',
        fontFamily: 'Inter, system-ui, sans-serif',
        '::placeholder': { color: '#94a3b8' },
      },
      invalid: { color: '#dc2626' },
    },
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 p-4">
        <CardElement options={cardStyle} />
      </div>
      {cardError && (
        <div className="flex items-center gap-2 text-sm text-red-600">
          <AlertCircle size={14} />
          {cardError}
        </div>
      )}
      <Button
        type="submit"
        disabled={!stripe || processing}
        className="w-full bg-brand-500 hover:bg-brand-600"
        size="lg"
      >
        {processing ? 'Processing...' : 'Pay Now'}
      </Button>
    </form>
  );
}

export function StripeCheckout(props: StripeCheckoutProps) {
  return (
    <Elements stripe={getStripePromise()} options={{ clientSecret: props.clientSecret, appearance: { theme: 'stripe' } }}>
      <CheckoutForm {...props} />
    </Elements>
  );
}