import useSWR, { SWRConfiguration } from 'swr';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

type Profile = any;
type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];

interface UserProfile extends Profile {
  lister_profile?: ListerProfile | null;
}

interface UserResponse {
  user: {
    id: string;
    email: string;
    created_at: string;
    email_confirmed_at: string | null;
    phone: string | null;
  } | null;
  profile: UserProfile | null;
  listerProfile: ListerProfile | null;
  isLoading: boolean;
  error: Error | null;
}

const supabase = createClient() as any;

async function fetchUser(): Promise<UserResponse> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      user: null,
      profile: null,
      listerProfile: null,
      isLoading: false,
      error: authError ? new Error(authError.message) : null,
    };
  }

  const { data: profile } = await supabase
    .from('users')
    .select('*')
    .eq('id', user.id)
    .single();

  // Fetch lister profile if user is a lister
  let listerProfile: ListerProfile | null = null;
  const { data: listerData } = await supabase
    .from('lister_profiles')
    .select('*')
    .eq('user_id', user.id)
    .single();

  if (listerData) {
    listerProfile = listerData;
  }

  return {
    user: {
      id: user.id,
      email: user.email || '',
      created_at: user.created_at,
      email_confirmed_at: user.email_confirmed_at,
      phone: user.phone,
    },
    profile: profile as UserProfile,
    listerProfile,
    isLoading: false,
    error: null,
  };
}

export function useUser(config?: SWRConfiguration<UserResponse, Error>) {
  const { data, error, isLoading, mutate } = useSWR(
    'user-profile',
    fetchUser,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 5000,
      ...config,
    }
  );

  return {
    user: data?.user ?? null,
    profile: data?.profile ?? null,
    listerProfile: data?.listerProfile ?? null,
    isLoading,
    error: data?.error ?? error,
    mutate,
  } as UserResponse;
}

export function useUserOptional(config?: SWRConfiguration<UserResponse, Error>) {
  const { data, error, isLoading, mutate } = useSWR(
    'user-profile',
    fetchUser,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 5000,
      ...config,
    }
  );

  return {
    user: data?.user ?? null,
    profile: data?.profile ?? null,
    listerProfile: data?.listerProfile ?? null,
    isLoading,
    error: data?.error ?? error,
    mutate,
  };
}