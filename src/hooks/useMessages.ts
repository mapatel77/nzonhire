import { useState, useEffect, useCallback, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

type Message = Database['public']['Tables']['messages']['Row'];
type ProfileRow = any;
type MessageWithSender = Message & {
  sender: Pick<ProfileRow, 'id' | 'full_name' | 'avatar_url'>;
};

interface UseMessagesOptions {
  bookingId: string;
  enabled?: boolean;
}

interface UseMessagesReturn {
  messages: MessageWithSender[];
  isLoading: boolean;
  error: Error | null;
  sendMessage: (content: string, attachments?: string[]) => Promise<void>;
  markAsRead: (messageIds: string[]) => Promise<void>;
  isSending: boolean;
  isConnected: boolean;
}

const supabase = createClient() as any;

export function useMessages({
  bookingId,
  enabled = true,
}: UseMessagesOptions): UseMessagesReturn {
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isConnected, setIsConnected] = useState(false);

  const channelRef = useRef<RealtimeChannel | null>(null);

  // Fetch initial messages
  const fetchMessages = useCallback(async () => {
    if (!enabled || !bookingId) {
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setError(null);

      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: fetchedMessages, error: fetchError } = await supabase
        .from('messages')
        .select(`
          *,
          sender:users!messages_sender_id_fkey(
            id,
            full_name,
            avatar_url
          )
        `)
        .eq('booking_id', bookingId)
        .order('created_at', { ascending: true });

      if (fetchError) throw new Error(fetchError.message);

      const messagesWithSender = (fetchedMessages ?? []) as unknown as MessageWithSender[];
      setMessages(messagesWithSender);

      // Mark as read any unread messages where user is the recipient
      const unreadIds = messagesWithSender
        .filter((m) => m.sender_id !== user.id && !m.read_at)
        .map((m) => m.id);

      if (unreadIds.length > 0) {
        await supabase
          .from('messages')
          .update({ read_at: new Date().toISOString() })
          .in('id', unreadIds);
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Failed to fetch messages');
      setError(error);
    } finally {
      setIsLoading(false);
    }
  }, [bookingId, enabled]);

  // Send message
  const sendMessage = useCallback(
    async (content: string, attachments?: string[]) => {
      if (!content.trim() || !bookingId) return;

      try {
        setIsSending(true);

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Not authenticated');

        const optimisticMessage = {
          id: `temp-${Date.now()}`,
          booking_id: bookingId,
          sender_id: user.id,
          body: content.trim(),
          attachments: attachments ?? [],
          read_at: null,
          created_at: new Date().toISOString(),
          sender: {
            id: user.id,
            full_name: (await supabase.from('users').select('full_name').eq('id', user.id).single()).data?.full_name ?? 'You',
            avatar_url: null,
          },
        };

        // Optimistic update
        setMessages((prev) => [...prev, optimisticMessage]);

        const { data: newMessage, error: insertError } = await supabase
          .from('messages')
          .insert({
            booking_id: bookingId,
            sender_id: user.id,
            content: content.trim(),
            attachments: attachments ?? [],
          })
          .select(`
            *,
            sender:users!messages_sender_id_fkey(
              id,
              full_name,
              avatar_url
            )
          `)
          .single();

        if (insertError) throw new Error(insertError.message);

        // Replace optimistic message with real one
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticMessage.id),
          newMessage as unknown as MessageWithSender,
        ]);
      } catch (err) {
        // Remove optimistic message on error
        setMessages((prev) => prev.filter((m) => !m.id.startsWith('temp-')));
        const error = err instanceof Error ? err : new Error('Failed to send message');
        setError(error);
        throw error;
      } finally {
        setIsSending(false);
      }
    },
    [bookingId]
  );

  // Mark messages as read
  const markAsRead = useCallback(async (messageIds: string[]) => {
    if (messageIds.length === 0) return;

    try {
      await supabase
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .in('id', messageIds);

      setMessages((prev) =>
        prev.map((m) =>
          messageIds.includes(m.id) ? { ...m, read_at: new Date().toISOString() } : m
        )
      );
    } catch (err) {
      console.error('Failed to mark messages as read:', err);
    }
  }, []);

  // Subscribe to realtime
  useEffect(() => {
    if (!enabled || !bookingId) {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      setIsConnected(false);
      return;
    }

    fetchMessages();

    const channel = supabase
      .channel(`messages-${bookingId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `booking_id=eq.${bookingId}`,
        },
        async (payload: any) => {
          const newMessage = payload.new as Message;

          // Avoid duplicates from our own optimistic updates
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMessage.id)) return prev;
            return [...prev, newMessage as unknown as MessageWithSender];
          });

          // Mark as read if not from self
          const { data: { user } } = await supabase.auth.getUser();
          if (user && newMessage.sender_id !== user.id && !newMessage.read_at) {
            markAsRead([newMessage.id]);
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload: any) => {
          const updatedMessage = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updatedMessage.id
                ? { ...m, ...updatedMessage }
                : m
            )
          );
        }
      )
      .subscribe((status: any) => {
        setIsConnected(status === 'SUBSCRIBED');
      });

    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      setIsConnected(false);
    };
  }, [bookingId, enabled, fetchMessages, markAsRead]);

  return {
    messages,
    isLoading,
    error,
    sendMessage,
    markAsRead,
    isSending,
    isConnected,
  };
}