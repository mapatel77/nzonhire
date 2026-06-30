'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { formatNZDateTime, formatRelative } from '@/lib/utils/dates';
import { formatNzd } from '@/lib/utils/currency';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const STATUS_STYLES: Record<string, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-700 border-amber-200' },
  confirmed: { label: 'Confirmed', className: 'bg-brand-50 text-brand-700 border-brand-200' },
  active: { label: 'Active', className: 'bg-blue-50 text-blue-700 border-blue-200' },
  completed: { label: 'Completed', className: 'bg-green-50 text-green-700 border-green-200' },
  cancelled: { label: 'Cancelled', className: 'bg-slate-100 text-slate-600 border-slate-200' },
  disputed: { label: 'Disputed', className: 'bg-red-50 text-red-700 border-red-200' },
};

export default function ListerBookingsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('incoming');
  const [incoming, setIncoming] = useState<any[]>([]);
  const [outgoing, setOutgoing] = useState<any[]>([]);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }

      // Get lister profile
      const { data: lp } = await supabase
        .from('lister_profiles').select('id, user_id').eq('user_id', user.id).single();

      if (!lp) { router.push('/lister/onboarding'); return; }

      // Incoming bookings (renter to this lister)
      const { data: incomingData } = await supabase
        .from('bookings')
        .select(`
          *,
          listings(id, title, listing_media(storage_path)),
          renter:users!bookings_renter_id_fkey(full_name, avatar_url)
        `)
        .eq('lister_id', user.id)
        .order('created_at', { ascending: false });

      // Outgoing as renter
      const { data: outgoingData } = await supabase
        .from('bookings')
        .select(`
          *,
          listings(id, title, listing_media(storage_path)),
          lister_user:users!bookings_lister_id_fkey(full_name)
        `)
        .eq('renter_id', user.id)
        .order('created_at', { ascending: false });

      setIncoming(incomingData ?? []);
      setOutgoing(outgoingData ?? []);
      setLoading(false);
    }
    load();
  }, [router]);

  const handleConfirm = async (bookingId: string) => {
    setActionLoading(bookingId);
    await fetch(`/api/bookings/${bookingId}/confirm`, { method: 'POST' });
    setIncoming((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: 'confirmed' } : b));
    setActionLoading(null);
  };

  const handleCancel = async (bookingId: string) => {
    if (!confirm('Cancel this booking?')) return;
    setActionLoading(bookingId);
    await fetch(`/api/bookings/${bookingId}/cancel`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cancellation_reason: 'Cancelled by lister' }),
    });
    setIncoming((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: 'cancelled' } : b));
    setOutgoing((prev) => prev.map((b) => b.id === bookingId ? { ...b, status: 'cancelled' } : b));
    setActionLoading(null);
  };

  if (loading) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
      </div>
    );
  }

  const BookingItem = ({ booking, isIncoming }: { booking: any; isIncoming: boolean }) => {
    const style = STATUS_STYLES[booking.status] ?? STATUS_STYLES.pending;
    return (
      <Card className="mb-3">
        <CardContent className="p-4">
          <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <Badge variant="outline" className={`text-xs ${style.className}`}>
                  {style.label}
                </Badge>
                <span className="text-sm font-medium text-slate-900 truncate">
                  {booking.listings?.title ?? 'Listing'}
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-600">
                {formatNZDateTime(booking.starts_at)} → {formatNZDateTime(booking.ends_at)}
              </p>
              {isIncoming && booking.renter?.full_name && (
                <p className="text-xs text-slate-500 mt-1">
                  From: {booking.renter.full_name}
                </p>
              )}
              {!isIncoming && booking.lister_user?.full_name && (
                <p className="text-xs text-slate-500 mt-1">
                  Lister: {booking.lister_user.full_name}
                </p>
              )}
              {booking.renter_message && (
                <p className="mt-2 text-xs text-slate-500 italic">"{booking.renter_message}"</p>
              )}
              <p className="mt-1 text-sm font-semibold text-slate-900">
                {formatNzd(booking.total_cents)}
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              {booking.status === 'pending' && isIncoming && (
                <>
                  <Button
                    size="sm"
                    className="bg-brand-500 hover:bg-brand-600"
                    onClick={() => handleConfirm(booking.id)}
                    disabled={actionLoading === booking.id}
                  >
                    Confirm
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                    onClick={() => handleCancel(booking.id)}
                    disabled={actionLoading === booking.id}
                  >
                    Decline
                  </Button>
                </>
              )}
              {(booking.status === 'confirmed' || booking.status === 'pending') && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-slate-500"
                  onClick={() => handleCancel(booking.id)}
                  disabled={actionLoading === booking.id}
                >
                  Cancel
                </Button>
              )}
              <Button size="sm" variant="ghost" asChild>
                <Link href={`/messages/${booking.id}`}>Message</Link>
              </Button>
              <Button size="sm" variant="ghost" asChild>
                <Link href={`/booking/${booking.id}`}>View</Link>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="container-wide py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-2">Bookings</h1>
      <p className="text-slate-500 mb-6">Manage your hiring requests and bookings</p>

      <Tabs value={tab} onValueChange={setTab} className="mb-6">
        <TabsList>
          <TabsTrigger value="incoming">
            Incoming ({incoming.length})
          </TabsTrigger>
          <TabsTrigger value="outgoing">
            My Hires ({outgoing.length})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === 'incoming' && (
        incoming.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <div className="text-5xl mb-3">📋</div>
            <p className="text-slate-500">No incoming bookings yet</p>
          </div>
        ) : (
          incoming.map((b) => <BookingItem key={b.id} booking={b} isIncoming />)
        )
      )}

      {tab === 'outgoing' && (
        outgoing.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <div className="text-5xl mb-3">📦</div>
            <p className="text-slate-500">No hiring history</p>
            <Button asChild className="mt-4"><Link href="/listings">Browse listings</Link></Button>
          </div>
        ) : (
          outgoing.map((b) => <BookingItem key={b.id} booking={b} isIncoming={false} />)
        )
      )}
    </div>
  );
}