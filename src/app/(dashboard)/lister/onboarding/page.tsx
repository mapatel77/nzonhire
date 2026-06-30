'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function ListerOnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [businessName, setBusinessName] = useState('');
  const [nzbn, setNzbn] = useState('');
  const [bio, setBio] = useState('');
  const [existingProfile, setExistingProfile] = useState<any>(null);

  // Check if already has lister profile
  useState(() => {
    async function check() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('lister_profiles').select('*').eq('user_id', user.id).single();
      setExistingProfile(data);
    }
    check();
  });

  const handleConnectStripe = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/stripe/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          returnUrl: `${window.location.origin}/lister/onboarding/complete`,
          refreshUrl: window.location.href,
        }),
      });
      const { url } = await res.json();
      if (url) window.location.href = url;
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveBusiness = async () => {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: listerProfile } = await supabase
      .from('lister_profiles').select('id').eq('user_id', user.id).single();

    if (listerProfile) {
      await supabase.from('lister_profiles').update({ business_name: businessName, bio }).eq('id', listerProfile.id);
    } else {
      await supabase.from('lister_profiles').insert({ user_id: user.id, business_name: businessName, bio });
    }

    setStep(2);
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lister Onboarding</h1>
        <p className="mt-1 text-slate-500">Set up your lister account to start earning</p>
      </div>

      {/* Step indicators */}
      <div className="flex items-center gap-2">
        {['Business Details', 'Stripe Connect', 'Done'].map((label, i) => (
          <div key={label} className="flex items-center gap-2">
            <div className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${
              i + 1 <= step ? 'bg-brand-500 text-white' : 'bg-slate-200 text-slate-500'
            }`}>{i + 1}</div>
            <span className={`text-sm ${i + 1 <= step ? 'text-slate-900' : 'text-slate-400'}`}>{label}</span>
            {i < 2 && <div className="h-px w-8 bg-slate-200" />}
          </div>
        ))}
      </div>

      {/* Step 1: Business details */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>Business Details</CardTitle>
            <CardDescription>Tell renters a bit about you or your business</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Business Name</Label>
              <Input value={businessName} onChange={e => setBusinessName(e.target.value)} placeholder="My Hire Business" />
            </div>
            <div className="space-y-2">
              <Label>NZBN <span className="text-slate-400">(optional)</span></Label>
              <Input value={nzbn} onChange={e => setNzbn(e.target.value)} placeholder="123456789" maxLength={12} />
            </div>
            <div className="space-y-2">
              <Label>Bio</Label>
              <textarea
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Brief description of what you hire out..."
                className="w-full rounded-lg border border-slate-200 p-3 text-sm"
                rows={3}
              />
            </div>
            <Button onClick={handleSaveBusiness} disabled={loading || !businessName} className="bg-brand-500 hover:bg-brand-600">
              {loading ? 'Saving...' : 'Continue to Stripe Setup'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Step 2: Stripe Connect */}
      {step === 2 && (
        <Card>
          <CardHeader>
            <CardTitle>Payment Setup</CardTitle>
            <CardDescription>Connect your bank account to receive payouts</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-slate-200 p-4">
              <p className="text-sm text-slate-600 mb-2">
                NZ OnHire uses Stripe Connect to distribute earnings securely. You'll be redirected to Stripe to verify your identity and add your bank details.
              </p>
              <ul className="space-y-1 text-sm text-slate-500">
                <li>✅ Secure bank-level encryption via Stripe</li>
                <li>✅ Payouts typically arrive within 2 business days</li>
                <li>✅ No fees from NZ OnHire beyond the 10% platform fee</li>
              </ul>
            </div>
            <Button onClick={handleConnectStripe} disabled={loading} className="w-full bg-brand-500 hover:bg-brand-600">
              {loading ? 'Loading...' : 'Connect with Stripe'}
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Already onboarded */}
      {existingProfile?.stripe_account_status === 'active' && step === 1 && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-center">
          <p className="font-medium text-green-800">You're all set! ✨</p>
          <p className="mt-1 text-sm text-green-700">Stripe is connected. You can start listing.</p>
          <Button asChild className="mt-4 bg-green-600 hover:bg-green-700">
            <Link href="/lister/listings/new">Create Your First Listing</Link>
          </Button>
        </div>
      )}
    </div>
  );
}