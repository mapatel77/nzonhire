import { CheckCircle, XCircle, Loader2 } from 'lucide-react';

interface PaymentStatusProps {
  status: 'succeeded' | 'failed' | 'pending';
  message?: string;
}

export function PaymentStatus({ status, message }: PaymentStatusProps) {
  if (status === 'pending') {
    return (
      <div className="flex flex-col items-center gap-4 py-12">
        <Loader2 className="h-16 w-16 animate-spin text-brand-500" />
        <h2 className="text-xl font-bold text-slate-900">Processing Payment...</h2>
        <p className="text-slate-500">Please wait while we confirm your payment.</p>
      </div>
    );
  }

  if (status === 'succeeded') {
    return (
      <div className="flex flex-col items-center gap-4 py-12">
        <CheckCircle className="h-16 w-16 text-green-500" />
        <h2 className="text-xl font-bold text-slate-900">Payment Confirmed!</h2>
        <p className="text-center text-slate-500">
          {message ?? 'Your booking is confirmed. Check your email for details.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-4 py-12">
      <XCircle className="h-16 w-16 text-red-500" />
      <h2 className="text-xl font-bold text-slate-900">Payment Failed</h2>
      <p className="text-center text-slate-500">{message ?? 'Please try again or use a different card.'}</p>
    </div>
  );
}