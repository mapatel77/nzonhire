'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { StripeCheckout } from '@/components/payments/StripeCheckout';
import { PaymentStatus } from '@/components/payments/PaymentStatus';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatNzd } from '@/lib/utils/currency';

export default function CheckoutPage() {
  const router = useRouter();
  const [clientSecret, setClientSecret] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [paymentStatus, setPaymentStatus] = useState<'pending' | 'succeeded' | 'failed'>('pending');
  const [loading, setLoading] = useState(false);

  // In a real implementation, we'd read the booking ID from bookingStore
  // and fetch the payment intent client_secret from the API.
  // For now, this shows the checkout UI structure.
  // The actual implementation would use useBookingStore() to get the booking
  // and call POST /api/stripe/payment-intent to get the client_secret.

  if (paymentStatus === 'succeeded') {
    return (
      <div className="mx-auto max-w-md p-6">
        <PaymentStatus status="succeeded" message="Your booking is confirmed! Check your email for details." />
      </div>
    );
  }

  if (paymentStatus === 'failed') {
    return (
      <div className="mx-auto max-w-md p-6">
        <PaymentStatus status="failed" message="Payment failed. Please try again." />
        <button onClick={() => setPaymentStatus('pending')} className="mt-4 w-full rounded-lg border border-slate-200 bg-white p-3 text-sm hover:bg-slate-50">
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg p-6 space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Checkout</h1>
      <Card>
        <CardHeader><CardTitle>Order Summary</CardTitle></CardHeader>
        <CardContent>
          <p className="text-sm text-slate-500 mb-4">
            Review your booking details and complete payment. You will not be charged until the lister confirms your booking.
          </p>
          {clientSecret ? (
            <StripeCheckout
              clientSecret={clientSecret}
              onSuccess={(id) => { setPaymentStatus('succeeded'); router.push(`/booking/${bookingId}?status=confirmed`); }}
              onError={() => setPaymentStatus('failed')}
            />
          ) : (
            <div className="space-y-3">
              <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatNzd(0)}</span></div>
              <div className="flex justify-between text-sm"><span>Service fee</span><span>{formatNzd(0)}</span></div>
              <div className="flex justify-between font-semibold border-t pt-2"><span>Total</span><span>{formatNzd(0)}</span></div>
              <button
                onClick={() => setLoading(true)}
                className="w-full rounded-lg bg-brand-500 py-3 text-white font-medium hover:bg-brand-600"
              >
                {loading ? 'Loading...' : 'Proceed to Payment'}
              </button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}