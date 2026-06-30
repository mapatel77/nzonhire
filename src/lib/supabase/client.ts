import { createBrowserClient } from '@supabase/ssr';
import { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';

/**
 * Singleton browser-side Supabase client.
 * Used in 'use client' components for auth, realtime, and data fetching.
 */
let _client: SupabaseClient<Database> | null = null;

export function createClient(): SupabaseClient<Database> {
  if (_client) return _client;

  _client = createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  ) as unknown as SupabaseClient<Database>;

  return _client;
}

/** Pre-initialized singleton — import this in components to avoid ESLint exhaustive-deps warnings */
export const supabase = createClient() as any;