'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNZDate, formatNZDateTime } from '@/lib/utils/dates';
import { formatNzd } from '@/lib/utils/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

type Payout = {
  id: string;
  lister_profile_id: string;
  booking_id: string;
  stripe_transfer_id: string | null;
  gross_cents: number;
  platform_fee_cents: number;
  net_cents: number;
  status: string;
  scheduled_for: string | null;
  paid_at: string | null;
  created_at: string;
  lister_profiles: {
    business_name: string | null;
    users: { email: string; full_name: string | null };
  };
};

export default function AdminPayoutsPage() {
  const [loading, setLoading] = useState(true);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [processingPayouts, setProcessingPayouts] = useState(false);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
        // Fetch payouts without lister join (PostgREST FK cache issue with lister_profile_id)
        const { data } = await supabase
          .from('payouts')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(50);

        if (data) {
          const raw = data as unknown as Payout[];
          // Batch-fetch lister profiles
          const listerIds = [...new Set(raw.map(p => p.lister_profile_id).filter(Boolean))];
          if (listerIds.length > 0) {
            const { data: listerData } = await supabase
              .from('lister_profiles')
              .select('id, business_name, users:user_id(email, full_name)')
              .in('id', listerIds);
            const listerMap = new Map((listerData ?? []).map((lp: any) => [lp.id, lp]));
            raw.forEach(p => { p.lister_profiles = (listerMap.get(p.lister_profile_id) as any) ?? undefined; });
          }
          setPayouts(raw);
        }
        setLoading(false);
      })();
  }, []);

  const handleTriggerPayouts = async () => {
    if (!confirm('Process all pending payouts via Stripe?')) return;
    setProcessingPayouts(true);
    try {
      const res = await fetch('/api/stripe/payout', { method: 'POST' });
      const json = await res.json();
      if (json.results) {
        setPayouts((prev) => prev.map((p) => {
          const updated = json.results.find((r: any) => r.id === p.id);
          return updated ? { ...p, status: updated.status, paid_at: updated.status === 'paid' ? new Date().toISOString() : p.paid_at } : p;
        }));
      }
    } catch (err) {
      console.error(err);
    }
    setProcessingPayouts(false);
  };

  const STATUS_COLORS: Record<string, string> = {
    pending: 'bg-amber-50 text-amber-700',
    scheduled: 'bg-blue-50 text-blue-700',
    paid: 'bg-green-50 text-green-700',
    failed: 'bg-red-50 text-red-700',
  };

  const pendingCount = payouts.filter((p) => p.status === 'pending' || p.status === 'scheduled').length;
  const pendingValue = payouts
    .filter((p) => p.status === 'pending' || p.status === 'scheduled')
    .reduce((sum, p) => sum + p.net_cents, 0);

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Payouts</h2>
        {pendingCount > 0 && (
          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2">
              <span className="text-sm text-amber-800">
                {pendingCount} pending ({formatNzd(pendingValue)})
              </span>
            </div>
            <Button
              size="sm"
              onClick={handleTriggerPayouts}
              disabled={processingPayouts}
            >
              {processingPayouts ? 'Processing...' : 'Process Payouts'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { label: 'Pending', value: pendingCount.toString(), color: 'border-amber-200 bg-amber-50' },
          {
            label: 'Pending Value',
            value: formatNzd(pendingValue),
            color: 'border-amber-200 bg-amber-50',
          },
          {
            label: 'Total Paid Out',
            value: formatNzd(payouts.filter((p) => p.status === 'paid').reduce((s, p) => s + p.net_cents, 0)),
            color: 'border-green-200 bg-green-50',
          },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-xl border p-4 ${stat.color}`}>
            <p className="text-sm text-slate-500">{stat.label}</p>
            <p className="text-xl font-bold text-slate-900 mt-0.5">{stat.value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {payouts.length === 0 ? (
          <div className="py-16 text-center text-slate-400">No payouts recorded</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">Lister</th>
                <th className="px-4 py-3 font-medium">Created</th>
                <th className="px-4 py-3 font-medium">Gross</th>
                <th className="px-4 py-3 font-medium">Platform Fee</th>
                <th className="px-4 py-3 font-medium">Net</th>
                <th className="px-4 py-3 font-medium">Scheduled</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Transfer ID</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {payouts.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-700">
                    {p.lister_profiles?.business_name
                      || p.lister_profiles?.users?.full_name
                      || p.lister_profiles?.users?.email
                      || '—'}
                  </td>
                  <td className="px-4 py-3 text-slate-500">{formatNZDate(p.created_at)}</td>
                  <td className="px-4 py-3 text-slate-700">{formatNzd(p.gross_cents)}</td>
                  <td className="px-4 py-3 text-slate-700">-{formatNzd(p.platform_fee_cents)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{formatNzd(p.net_cents)}</td>
                  <td className="px-4 py-3 text-slate-500">
                    {p.scheduled_for ? formatNZDate(p.scheduled_for) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_COLORS[p.status]}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">
                    {p.stripe_transfer_id ?? '—'}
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