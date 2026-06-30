'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNZDate } from '@/lib/utils/dates';

interface Message {
  id: string;
  body: string;
  sender_id: string;
  created_at: string;
  users?: { full_name?: string | null };
}

interface MessageThreadProps {
  bookingId: string;
  currentUserId: string;
  initialMessages: Message[];
}

export function MessageThread({ bookingId, currentUserId, initialMessages }: MessageThreadProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${bookingId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'messages',
        filter: `booking_id=eq.${bookingId}`,
      }, async (payload: any) => {
        const msg = payload.new as Message;
        const { data } = await supabase
          .from('messages')
          .select('*, users(full_name)')
          .eq('id', msg.id)
          .single();
        if (data) setMessages((prev) => [...prev, data]);
      })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [bookingId]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    supabase
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('booking_id', bookingId)
      .neq('sender_id', currentUserId)
      .is('read_at', null);
  }, [bookingId, currentUserId]);

  const grouped = messages.reduce<{ date: string; messages: Message[] }[]>((acc, msg) => {
    const date = new Date(msg.created_at).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long' });
    const last = acc[acc.length - 1];
    if (last?.date === date) last.messages.push(msg);
    else acc.push({ date, messages: [msg] });
    return acc;
  }, []);

  return (
    <div className="flex flex-col gap-4 overflow-y-auto px-4 py-4">
      {grouped.map((group) => (
        <div key={group.date}>
          <div className="mb-2 text-center">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs text-slate-500">{group.date}</span>
          </div>
          {group.messages.map((msg) => {
            const isOwn = msg.sender_id === currentUserId;
            return (
              <div key={msg.id} className={`mb-2 flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-xs rounded-2xl px-4 py-2 text-sm ${
                    isOwn ? 'bg-brand-500 text-white rounded-br-md' : 'bg-slate-100 text-slate-900 rounded-bl-md'
                  }`}
                >
                  <p>{msg.body}</p>
                  <p className={`mt-1 text-xs ${isOwn ? 'text-brand-200' : 'text-slate-400'}`}>
                    {new Date(msg.created_at).toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
}