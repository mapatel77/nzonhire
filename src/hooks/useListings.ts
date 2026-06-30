import useSWR, { SWRConfiguration } from 'swr';
import useSWRInfinite from 'swr/infinite';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { useSearchStore, type SortOption } from '@/stores/searchStore';

type Listing = Database['public']['Tables']['listings']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];
type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];

interface ListingWithDetails extends Listing {
  category: Category | null;
  lister_profile: ListerProfile | null;
  average_rating?: number;
  review_count?: number;
}

interface ListingsResponse {
  listings: ListingWithDetails[];
  total: number;
  page: number;
  totalPages: number;
  isEmpty: boolean;
}

interface ListingsError {
  message: string;
  details?: unknown;
}

interface SearchParams {
  q?: string;
  category?: string;
  location?: string;
  lat?: number | null;
  lng?: number | null;
  radius?: number;
  from?: string;
  to?: string;
  price_min?: number;
  price_max?: number;
  hire_type?: 'daily' | 'weekly' | 'monthly';
  sort?: SortOption;
  page?: number;
  limit?: number;
}

const supabase = createClient() as any;

async function fetchListings(params: SearchParams): Promise<ListingsResponse> {
  const {
    q,
    category,
    location,
    lat,
    lng,
    radius = 25,
    from,
    to,
    price_min,
    price_max,
    sort = 'relevance',
    page = 1,
    limit = 12,
  } = params;

  // Remove lister_profiles join from select to avoid PostgREST FK cache issues
  // (listings.lister_profile_id → lister_profiles relationship may not be in schema cache).
  // Lister data is fetched separately below.
  let query = supabase
    .from('listings')
    .select(
      `
      *,
      category:categories(*),
      listing_media(listing_id, storage_path, sort_order)
      `,
      { count: 'exact' }
    )
    .eq('status', 'active');

  // Text search
  if (q) {
    query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
  }

  // Category filter
  if (category) {
    query = query.eq('category_slug', category);
  }

  // Price range
  if (price_min !== undefined && price_min !== null) {
    query = query.gte('base_price_cents', price_min);
  }
  if (price_max !== undefined && price_max !== null) {
    query = query.lte('base_price_cents', price_max);
  }

  // Sorting
  switch (sort) {
    case 'price_asc':
      query = query.order('base_price_cents', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('base_price_cents', { ascending: false });
      break;
    case 'rating':
      query = query.order('average_rating', { ascending: false });
      break;
    case 'newest':
      query = query.order('created_at', { ascending: false });
      break;
    default:
      query = query.order('average_rating', { ascending: false });
  }

  // Pagination
  const fromIndex = (page - 1) * limit;
  query = query.range(fromIndex, fromIndex + limit - 1);

  const { data, error, count } = await query;

  if (error) {
    throw new Error(error.message);
  }

  const listings = (data ?? []) as unknown as ListingWithDetails[];

  // Batch-fetch lister profiles to avoid FK join issues
  const listerIds = [...new Set(listings.map(l => l.lister_profile_id).filter(Boolean))];
  if (listerIds.length > 0) {
    const { data: listerData } = await supabase
      .from('lister_profiles')
      .select('id, user_id, business_name, avg_rating, total_reviews, users:user_id(full_name, avatar_url, email)')
      .in('id', listerIds);

    const listerMap = new Map((listerData ?? []).map((lp: any) => [lp.id, lp]));
    listings.forEach(l => {
      l.lister_profile = (listerMap.get(l.lister_profile_id) as ListerProfile | null) ?? null;
    });
  }

  const total = count ?? 0;
  const totalPages = Math.ceil(total / limit);

  return {
    listings,
    total,
    page,
    totalPages,
    isEmpty: listings.length === 0,
  };
}

export function useListings(params?: SearchParams, config?: SWRConfiguration<ListingsResponse, ListingsError>) {
  // Merge store params with passed params - passed params take precedence
  const storeParams = useSearchStore((state) => ({
    query: state.query,
    categorySlug: state.categorySlug,
    location: state.location,
    lat: state.lat,
    lng: state.lng,
    radiusKm: state.radiusKm,
    dateFrom: state.dateFrom,
    dateTo: state.dateTo,
    priceMin: state.priceMin,
    priceMax: state.priceMax,
    hireType: state.hireType,
    sortBy: state.sortBy,
    currentPage: state.currentPage,
  }));

  // Build final params merging store state with passed overrides
  const finalParams: SearchParams = {
    q: params?.q ?? storeParams.query,
    category: params?.category ?? storeParams.categorySlug ?? undefined,
    location: params?.location ?? storeParams.location ?? undefined,
    lat: params?.lat ?? storeParams.lat,
    lng: params?.lng ?? storeParams.lng,
    radius: params?.radius ?? storeParams.radiusKm,
    from: params?.from ?? storeParams.dateFrom ?? undefined,
    to: params?.to ?? storeParams.dateTo ?? undefined,
    price_min: params?.price_min ?? storeParams.priceMin ?? undefined,
    price_max: params?.price_max ?? storeParams.priceMax ?? undefined,
    hire_type: params?.hire_type ?? storeParams.hireType ?? undefined,
    sort: params?.sort ?? storeParams.sortBy,
    page: params?.page ?? storeParams.currentPage,
    limit: params?.limit ?? 12,
  };

  // Create a stable key from params
  const key = JSON.stringify(finalParams);

  const { data, error, isLoading, mutate } = useSWR(
    key,
    () => fetchListings(finalParams),
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: true,
      dedupingInterval: 10000,
      ...config,
    }
  );

  return {
    listings: data?.listings ?? [],
    total: data?.total ?? 0,
    page: data?.page ?? 1,
    totalPages: data?.totalPages ?? 0,
    isLoading,
    isEmpty: data?.isEmpty ?? true,
    error: error as ListingsError | null,
    mutate,
  };
}

export function useInfiniteListings(config?: SWRConfiguration<ListingsResponse, ListingsError>) {
  const storeParams = useSearchStore.getState();

  const finalParams: SearchParams = {
    q: storeParams.query,
    category: storeParams.categorySlug ?? undefined,
    location: storeParams.location ?? undefined,
    lat: storeParams.lat ?? undefined,
    lng: storeParams.lng ?? undefined,
    radius: storeParams.radiusKm,
    from: storeParams.dateFrom ?? undefined,
    to: storeParams.dateTo ?? undefined,
    price_min: storeParams.priceMin ?? undefined,
    price_max: storeParams.priceMax ?? undefined,
    hire_type: storeParams.hireType ?? undefined,
    sort: storeParams.sortBy,
    page: 1,
    limit: 12,
  };

  const { data, error, isLoading, mutate, size, setSize, isValidating } = useSWRInfinite(
    (pageIndex) => {
      return fetchListings({ ...finalParams, page: pageIndex + 1 });
    },
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      ...(config as any),
    } as any
  );

  return {
    listings: data?.flatMap(d => d?.listings ?? []) ?? [],
    total: data?.[0]?.total ?? 0,
    page: size,
    totalPages: data?.[0]?.totalPages ?? 0,
    isLoading,
    isValidating,
    error: error as ListingsError | null,
    mutate,
    setPage: setSize,
    loadMore: () => setSize(size + 1),
    hasMore: size < (data?.[0]?.totalPages ?? 0),
  };
}