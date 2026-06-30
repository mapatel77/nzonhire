import useSWR, { SWRConfiguration } from 'swr';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';

type Booking = Database['public']['Tables']['bookings']['Row'];
type Listing = Database['public']['Tables']['listings']['Row'];
type Profile = any;
type Payment = Database['public']['Tables']['payments']['Row'];

interface BookingWithDetails extends Booking {
  listing?: Listing | null;
  lister?: Profile | null;
  renter?: Profile | null;
  payment?: Payment | null;
  error?: any;
}

interface BookingsResponse {
  bookings: BookingWithDetails[];
  pending: BookingWithDetails[];
  confirmed: BookingWithDetails[];
  completed: BookingWithDetails[];
  cancelled: BookingWithDetails[];
  isLoading: boolean;
  error: Error | null;
}

type BookingRole = 'renter' | 'lister' | 'all';

const supabase = createClient() as any;

async function fetchBookings(role: BookingRole = 'all'): Promise<BookingWithDetails[]> {
  const { data: { user }, error: authError } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error('Not authenticated');
  }

  let query = supabase
    .from('bookings')
    .select(
      `
      *,
      listing:listings(
        id,
        title,
        images,
        base_price_cents
      ),
      lister:users!bookings_lister_id_fkey(
        id,
        full_name,
        email,
        avatar_url
      ),
      renter:users!bookings_renter_id_fkey(
        id,
        full_name,
        email,
        avatar_url
      ),
      payment:payments(
        id,
        amount_cents,
        status,
        stripe_payment_intent_id
      )
    `
    )
    .order('created_at', { ascending: false });

  if (role === 'renter') {
    query = query.eq('renter_id', user.id);
  } else if (role === 'lister') {
    query = query.eq('lister_id', user.id);
  }

  const { data, error } = await query;

  if (error) {
    throw new Error(error.message);
  }

  return (data ?? []) as unknown as BookingWithDetails[];
}

async function fetchAllMyBookings(): Promise<BookingsResponse> {
  const bookings = await fetchBookings('all');

  const pending = bookings.filter((b) => b.status === 'pending');
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const completed = bookings.filter((b) => b.status === 'completed');
  const cancelled = bookings.filter((b) => b.status === 'cancelled');

  return {
    bookings,
    pending,
    confirmed,
    completed,
    cancelled,
    isLoading: false,
    error: null,
  };
}

async function fetchMyBookingsAsRenter(): Promise<BookingWithDetails[]> {
  return fetchBookings('renter');
}

async function fetchMyBookingsAsLister(): Promise<BookingWithDetails[]> {
  return fetchBookings('lister');
}

export function useBookings(config?: SWRConfiguration<BookingsResponse, Error>) {
  const { data, error, isLoading, mutate } = useSWR(
    'my-bookings-all',
    fetchAllMyBookings,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 5000,
      ...config,
    }
  );

  return {
    bookings: data?.bookings ?? [],
    pendingBookings: data?.pending ?? [],
    confirmedBookings: data?.confirmed ?? [],
    completedBookings: data?.completed ?? [],
    cancelledBookings: data?.cancelled ?? [],
    isLoading,
    error: data?.error ?? error,
    mutate,
  };
}

export function useBookingsAsRenter(config?: SWRConfiguration<BookingWithDetails[], Error>) {
  const { data, error, isLoading, mutate } = useSWR(
    'my-bookings-renter',
    fetchMyBookingsAsRenter,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 5000,
      ...config,
    }
  );

  return {
    bookings: data ?? [],
    isLoading,
    error,
    mutate,
  };
}

export function useBookingsAsLister(config?: SWRConfiguration<BookingWithDetails[], Error>) {
  const { data, error, isLoading, mutate } = useSWR(
    'my-bookings-lister',
    fetchMyBookingsAsLister,
    {
      revalidateOnFocus: true,
      revalidateOnReconnect: true,
      dedupingInterval: 5000,
      ...config,
    }
  );

  return {
    bookings: data ?? [],
    isLoading,
    error,
    mutate,
  };
}

export function useBookingById(
  bookingId: string | null,
  config?: SWRConfiguration<BookingWithDetails, Error>
) {
  const { data, error, isLoading, mutate } = useSWR(
    bookingId ? `booking-${bookingId}` : null,
    async () => {
      if (!bookingId) throw new Error('No booking ID');

      const { data: { user }, error: authError } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error('Not authenticated');
      }

      const { data: booking, error: bookingError } = await supabase
        .from('bookings')
        .select(
          `
          *,
          listing:listings(
            id,
            title,
            images,
            base_price_cents,
            lister_id,
            category_slug
          ),
          lister:users!bookings_lister_id_fkey(
            id,
            full_name,
            email,
            avatar_url,
            phone
          ),
          renter:users!bookings_renter_id_fkey(
            id,
            full_name,
            email,
            avatar_url,
            phone
          ),
          payment:payments(
            id,
            amount_cents,
            status,
            stripe_payment_intent_id,
            refund_amount_cents
          ),
          extras:booking_extras(
            id,
            name,
            price_cents,
            quantity
          )
        `
        )
        .eq('id', bookingId)
        .single();

      if (bookingError || !booking) {
        throw new Error('Booking not found');
      }

      return booking as unknown as BookingWithDetails;
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      ...config,
    }
  );

  return {
    booking: data ?? null,
    isLoading,
    error: data?.error ?? error,
    mutate,
  };
}