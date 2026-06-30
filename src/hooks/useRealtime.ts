import { useEffect, useRef, useState, useCallback } from 'react';
import { createClient, RealtimeChannel, RealtimePostgresChangesPayload } from '@supabase/supabase-js';

type TableName = string;

interface UseRealtimeOptions {
  table: TableName;
  filter?: string; // e.g. 'id=eq.123'
  enabled?: boolean;
  onInsert?: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
  onUpdate?: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
  onDelete?: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
  onAll?: (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => void;
}

interface UseRealtimeReturn {
  channel: RealtimeChannel | null;
  isConnected: boolean;
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  error: Error | null;
  unsubscribe: () => void;
}

type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

const supabase = createClient('http://localhost:54321' as any, 'mock-key' as any) as any;

export function useRealtime({
  table,
  filter,
  enabled = true,
  onInsert,
  onUpdate,
  onDelete,
  onAll,
}: UseRealtimeOptions): UseRealtimeReturn {
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [error, setError] = useState<Error | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);

  const handlePayload = useCallback(
    (payload: RealtimePostgresChangesPayload<Record<string, unknown>>) => {
      if (onAll) {
        onAll(payload);
      }

      switch (payload.eventType) {
        case 'INSERT':
          onInsert?.(payload);
          break;
        case 'UPDATE':
          onUpdate?.(payload);
          break;
        case 'DELETE':
          onDelete?.(payload);
          break;
      }
    },
    [onAll, onInsert, onUpdate, onDelete]
  );

  useEffect(() => {
    if (!enabled || !table) {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      setIsConnected(false);
      setStatus('disconnected');
      return;
    }

    setStatus('connecting');
    setError(null);

    const channelName = `realtime-${table}-${Date.now()}`;
    const channel = supabase.channel(channelName);

    channel.on(
      'postgres_changes' as const,
      {
        event: '*',
        schema: 'public',
        table,
        filter: filter || undefined,
      },
      handlePayload
    );

    channel.subscribe((channelStatus: any) => {
      if (channelStatus === 'SUBSCRIBED') {
        setIsConnected(true);
        setStatus('connected');
        setError(null);
      } else if (channelStatus === 'CHANNEL_ERROR') {
        setIsConnected(false);
        setStatus('error');
        setError(new Error('Channel error'));
      } else if (channelStatus === 'TIMED_OUT') {
        setIsConnected(false);
        setStatus('error');
        setError(new Error('Connection timed out'));
      } else {
        setIsConnected(false);
        setStatus('disconnected');
      }
    });

    channelRef.current = channel;

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
      setIsConnected(false);
      setStatus('disconnected');
    };
  }, [table, filter, enabled, handlePayload]);

  const unsubscribe = useCallback(() => {
    if (channelRef.current) {
      channelRef.current.unsubscribe();
      channelRef.current = null;
      setIsConnected(false);
      setStatus('disconnected');
    }
  }, []);

  return {
    channel: channelRef.current,
    isConnected,
    status,
    error,
    unsubscribe,
  };
}

// Generic channel subscription hook for custom channel names
interface GenericChannelOptions {
  channelName: string;
  enabled?: boolean;
}

export function useChannel(channelName: string, enabled = true): {
  channel: RealtimeChannel | null;
  isConnected: boolean;
  status: ConnectionStatus;
} {
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const channelRef = useRef<RealtimeChannel | null>(null);

  useEffect(() => {
    if (!enabled || !channelName) {
      if (channelRef.current) {
        channelRef.current.unsubscribe();
        channelRef.current = null;
      }
      setIsConnected(false);
      setStatus('disconnected');
      return;
    }

    const channel = supabase.channel(channelName);

    channel.subscribe((channelStatus: any) => {
      if (channelStatus === 'SUBSCRIBED') {
        setIsConnected(true);
        setStatus('connected');
      } else if (channelStatus === 'CHANNEL_ERROR') {
        setIsConnected(false);
        setStatus('error');
      } else {
        setIsConnected(false);
        setStatus('disconnected');
      }
    });

    channelRef.current = channel;

    return () => {
      channel.unsubscribe();
      channelRef.current = null;
      setIsConnected(false);
      setStatus('disconnected');
    };
  }, [channelName, enabled]);

  return {
    channel: channelRef.current,
    isConnected,
    status,
  };
}