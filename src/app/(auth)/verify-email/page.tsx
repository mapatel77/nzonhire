'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';
import Link from 'next/link';

export default function VerifyEmailPage() {
  const router = useRouter();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    // Get the email from the URL hash or show a generic message
    const hash = window.location.hash;
    if (hash.includes('email=')) {
      const params = new URLSearchParams(hash.substring(1));
      setEmail(params.get('email'));
    }
    setStatus('success');
  }, []);

  return (
    <div className="w-full text-center">
      <div className="mb-6 inline-flex h-14 w-14 items-center justify-center rounded-full bg-brand-100">
        <svg className="h-7 w-7 text-brand-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      </div>

      <h1 className="text-2xl font-bold text-slate-900">Check your inbox</h1>
      {email ? (
        <p className="mt-3 text-sm text-slate-600">
          We sent a confirmation link to<br />
          <strong>{email}</strong>
        </p>
      ) : (
        <p className="mt-3 text-sm text-slate-600">
          We sent a confirmation link to your email.<br />
          Click the link to verify your account.
        </p>
      )}

      <div className="mt-8 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left text-sm text-slate-600">
        <p>
          <strong>Didn&apos;t get the email?</strong><br />
          Check your spam folder, or make sure you entered the correct address.
          You can also{' '}
          <Link href="/login" className="text-brand-600 hover:underline">sign in</Link>{' '}
          if you already verified.
        </p>
      </div>

      <Button
        variant="outline"
        className="mt-4"
        onClick={() => router.push('/login')}
      >
        Back to sign in
      </Button>
    </div>
  );
}