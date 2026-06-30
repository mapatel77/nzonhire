'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNZDate, formatNZDateTime } from '@/lib/utils/dates';
import { formatNzd } from '@/lib/utils/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type Dispute = {
  id: string;
  booking_id: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  resolution_amount_cents: number | null;
  admin_note: string | null;
  created_at: string;
  bookings: {
    id: string;
    total_cents: number;
    starts_at: string;
    ends_at: string;
    status: string;
    listings: { title: string };
    renter: { full_name: string; email: string };
    lister: { full_name: string; email: string };
  };
};

export default function AdminDisputesPage() {
  const [loading, setLoading] = useState(true);
  const [disputes, setDisputes] = useState<Dispute[]>([]);
  const [selected, setSelected] = useState<Dispute | null>(null);
  const [resolving, setResolving] = useState(false);
  const [resolutionAmount, setResolutionAmount] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    supabase
      .from('disputes')
      .select(`
        *,
        booking:bookings(
          id, total_cents, starts_at, ends_at, status,
          listings(title),
          renter:users!bookings_renter_id_fkey(full_name, email),
          lister:users!bookings_lister_id_fkey(full_name, email)
        )
      `)
      .order('created_at', { ascending: false })
      .then(({ data }: { data: any }) => {
        if (data) setDisputes(data as unknown as Dispute[]);
        setLoading(false);
      });
  }, []);

  const handleResolve = async (disputeId: string, action: 'refund' | 'dismiss') => {
    setResolving(true);
    const amountCents = Math.round(parseFloat(resolutionAmount || '0') * 100);

    await supabase
      .from('disputes')
      .update({
        status: action === 'dismiss' ? 'dismissed' : 'resolved',
        resolution_amount_cents: amountCents || null,
        resolution: resolutionNote,
        admin_note: resolutionNote,
        resolved_at: new Date().toISOString(),
      })
      .eq('id', disputeId);

    // Update booking dispute status
    if (action === 'dismiss') {
      // Just close the dispute if dismissed
    }

    setDisputes((prev) => prev.map((d) => d.id === disputeId ? { ...d, status: action === 'dismiss' ? 'dismissed' : 'resolved' } : d));
    setSelected(null);
    setResolving(false);
  };

  const STATUS_BADGE: Record<string, string> = {
    open: 'bg-amber-50 text-amber-700 border-amber-200',
    under_review: 'bg-blue-50 text-blue-700 border-blue-200',
    resolved: 'bg-green-50 text-green-700 border-green-200',
    closed: 'bg-slate-100 text-slate-600 border-slate-200',
    dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
  };

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" /></div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Disputes</h2>
        <Badge variant="outline" className="text-sm">
          {disputes.filter((d) => d.status === 'open').length} open
        </Badge>
      </div>

      {/* Open disputes first */}
      <div className="space-y-4">
        {disputes.filter((d) => d.status === 'open').length === 0 && (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center text-slate-400">
            No open disputes ✓
          </div>
        )}

        {disputes.map((dispute) => (
          <Card key={dispute.id} className={dispute.status === 'open' ? 'border-amber-300' : ''}>
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-2">
                    <Badge variant="outline" className={`text-xs ${STATUS_BADGE[dispute.status]}`}>
                      {dispute.status}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      Opened {formatNZDateTime(dispute.created_at)}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900">{dispute.reason}</p>
                  {dispute.description && (
                    <p className="mt-1 text-sm text-slate-600">{dispute.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-500">
                    <span>Booking: {dispute.bookings?.listings?.title ?? '—'}</span>
                    <span>Value: {dispute.bookings ? formatNzd(dispute.bookings.total_cents) : '—'}</span>
                    <span>Renter: {dispute.bookings?.renter?.full_name ?? '—'}</span>
                    <span>Lister: {dispute.bookings?.lister?.full_name ?? '—'}</span>
                  </div>
                </div>
                {dispute.status === 'open' && (
                  <Button
                    size="sm"
                    onClick={() => setSelected(dispute)}
                    className="shrink-0"
                  >
                    Review
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Resolution modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">Resolve Dispute</h3>
            <p className="mt-1 text-sm text-slate-500">{selected.reason}</p>

            <div className="mt-6 space-y-4">
              <div>
                <Label>Refund amount to renter (NZD)</Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={resolutionAmount}
                    onChange={(e) => setResolutionAmount(e.target.value)}
                    placeholder="0.00"
                    className="pl-7"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">
                  Booking value: {formatNzd(selected.bookings?.total_cents ?? 0)}
                </p>
              </div>
              <div>
                <Label>Admin note / resolution reason</Label>
                <Textarea
                  value={resolutionNote}
                  onChange={(e) => setResolutionNote(e.target.value)}
                  rows={3}
                  className="mt-1.5 resize-none"
                  placeholder="Describe how the dispute was resolved..."
                />
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3">
              <Button variant="outline" onClick={() => setSelected(null)}>
                Cancel
              </Button>
              <Button
                variant="outline"
                onClick={() => handleResolve(selected.id, 'dismiss')}
                disabled={resolving}
              >
                Dismiss
              </Button>
              <Button
                onClick={() => handleResolve(selected.id, 'refund')}
                disabled={resolving || !resolutionAmount}
              >
                {resolving ? 'Resolving...' : 'Resolve & Refund'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}