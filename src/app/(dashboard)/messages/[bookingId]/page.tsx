'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { MessageThread } from '@/components/messages/MessageThread';
import { MessageInput } from '@/components/messages/MessageInput';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatNZDate } from '@/lib/utils/dates';
import { formatNzd } from '@/lib/utils/currency';

const statusColors: Record<string, string> = {
  pending: 'bg-amber-50 text-amber-700',
  confirmed: 'bg-blue-50 text-blue-700',
  active: 'bg-brand-50 text-brand-700',
  completed: 'bg-green-50 text-green-700',
  cancelled: 'bg-slate-100 text-slate-500',
};

export default function MessageThreadPage({ params }: { params: { bookingId: string } }) {
  const { bookingId } = params;
  const [messages, setMessages] = useState<any[]>([]);
  const [currentUserId, setCurrentUserId] = useState('');
  const [booking, setBooking] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUserId(user.id);

      const [bookingRes, messagesRes] = await Promise.all([
        supabase
          .from('bookings')
          .select(`*, listings(id, title)`)
          .eq('id', bookingId)
          .single(),
        supabase
          .from('messages')
          .select(`*, users(full_name)`)
          .eq('booking_id', bookingId)
          .order('created_at', { ascending: true }),
      ]);

      setBooking(bookingRes.data);
      setMessages(messagesRes.data ?? []);
      setLoading(false);
    }
    load();
  }, [bookingId]);

  const handleSend = async (body: string) => {
    await supabase.from('messages').insert({
      booking_id: bookingId,
      sender_id: currentUserId,
      body,
    });
  };

  if (loading) return <div className="animate-pulse p-6">Loading...</div>;

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/messages" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-brand-500">
        ← Back to conversations
      </Link>

      {booking && (
        <Card className="mb-4">
          <CardContent className="flex items-center gap-3 py-3">
            <div className="h-10 w-10 rounded-lg bg-slate-100 flex items-center justify-center text-lg">📦</div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-slate-900 truncate">{booking.listings?.title}</p>
              <p className="text-xs text-slate-500">
                {formatNZDate(new Date(booking.starts_at))} → {formatNZDate(new Date(booking.ends_at))} · {formatNzd(booking.total_cents)}
              </p>
            </div>
            <Badge variant="outline" className={`${statusColors[booking.status] ?? ''} text-xs`}>
              {booking.status}
            </Badge>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="h-[400px] overflow-y-auto">
          <MessageThread
            bookingId={bookingId}
            currentUserId={currentUserId}
            initialMessages={messages}
          />
        </div>
        <MessageInput bookingId={bookingId} onSend={handleSend} />
      </Card>
    </div>
  );
}