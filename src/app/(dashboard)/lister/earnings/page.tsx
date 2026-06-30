'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNZDate } from '@/lib/utils/dates';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { formatNzd } from '@/lib/utils/currency';

interface EarningsSummary {
  totalGross: number;
  totalFees: number;
  totalNet: number;
  pendingPayouts: number;
  paidOut: number;
}

interface Earning extends EarningsSummary {
  id: string;
  booking_id: string;
  listing_title: string;
  gross_cents: number;
  platform_fee_cents: number;
  net_cents: number;
  status: string;
  scheduled_for: string | null;
  paid_at: string | null;
  created_at: string;
  booking?: {
    id: string;
    listing_id: string;
    listings?: { title: string };
  };
}

export default function ListerEarningsPage() {
  const [loading, setLoading] = useState(true);
  const [earnings, setEarnings] = useState<Earning[]>([]);
  const [summary, setSummary] = useState<EarningsSummary>({
    totalGross: 0, totalFees: 0, totalNet: 0, pendingPayouts: 0, paidOut: 0,
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: lp } = await supabase
        .from('lister_profiles').select('id').eq('user_id', user.id).single();

      if (!lp) { setLoading(false); return; }

      const { data } = await supabase
        .from('payouts')
        .select(`
          *,
          booking:bookings(id, listing_id, listings(title))
        `)
        .eq('lister_profile_id', lp.id)
        .order('created_at', { ascending: false });

      if (data) {
        const typed = data as unknown as Earning[];
        setEarnings(typed);
        const totals = typed.reduce(
          (acc, p) => ({
            totalGross: acc.totalGross + p.gross_cents,
            totalFees: acc.totalFees + p.platform_fee_cents,
            totalNet: acc.totalNet + p.net_cents,
            pendingPayouts: acc.pendingPayouts + (p.status === 'pending' || p.status === 'scheduled' ? p.net_cents : 0),
            paidOut: acc.paidOut + (p.status === 'paid' ? p.net_cents : 0),
          }),
          { totalGross: 0, totalFees: 0, totalNet: 0, pendingPayouts: 0, paidOut: 0 },
        );
        setSummary(totals);
      }
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" /></div>;
  }

  const STATUS_STYLES: Record<string, string> = {
    pending: 'bg-amber-50 text-amber-700',
    scheduled: 'bg-blue-50 text-blue-700',
    paid: 'bg-green-50 text-green-700',
    failed: 'bg-red-50 text-red-700',
  };

  return (
    <div className="container-wide py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-1">Earnings</h1>
      <p className="text-slate-500 mb-8">Your payouts and booking revenue</p>

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-8">
        {[
          { label: 'Total Revenue', value: summary.totalGross, desc: 'Gross from all completed bookings' },
          { label: 'Platform Fees', value: summary.totalFees, desc: '10% service fee deducted', negative: true },
          { label: 'Paid Out', value: summary.paidOut, desc: 'Transferred to your bank' },
          { label: 'Pending Payout', value: summary.pendingPayouts, desc: 'Processing or scheduled' },
        ].map((stat) => (
          <div key={stat.label} className="rounded-xl border border-slate-200 bg-white p-5">
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className={`mt-1 text-2xl font-bold ${stat.negative ? 'text-red-600' : 'text-slate-900'}`}>
              {stat.value > 0 ? formatNzd(stat.negative ? stat.value : stat.value) : formatNzd(0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">{stat.desc}</p>
          </div>
        ))}
      </div>

      {/* Payout history */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
          <h3 className="text-sm font-semibold text-slate-700">Payout History</h3>
        </div>
        {earnings.length === 0 ? (
          <div className="py-16 text-center text-slate-400">
            <p>No payouts yet — complete your first booking to earn!</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">Booking</th>
                <th className="px-4 py-3 font-medium">Date</th>
                <th className="px-4 py-3 font-medium">Gross</th>
                <th className="px-4 py-3 font-medium">Platform Fee</th>
                <th className="px-4 py-3 font-medium">Net</th>
                <th className="px-4 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {earnings.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-900">
                    {p.booking?.listings?.title ?? 'Booking'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {formatNZDate(p.created_at)}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{formatNzd(p.gross_cents)}</td>
                  <td className="px-4 py-3 text-slate-700">-{formatNzd(p.platform_fee_cents)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{formatNzd(p.net_cents)}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[p.status] ?? ''}`}>
                      {p.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}