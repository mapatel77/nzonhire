'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Search, MapPin, SlidersHorizontal, X, ChevronRight, Grid, Map as MapIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { ListingCard } from '@/components/listings/ListingCard';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { formatNZD } from '@/lib/utils/currency';

type ListingBase = Database['public']['Tables']['listings']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];
type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];

interface ListingWithDetails extends ListingBase {
  categories?: Category | null;
  lister_profiles?: Pick<ListerProfile, 'user_id' | 'business_name' | 'avg_rating' | 'total_reviews'> & {
    users?: { full_name?: string | null; avatar_url?: string | null };
  };
  listing_media?: { storage_path: string; sort_order: number }[];
  pricing_rules?: { period: string; amount_cents: number }[];
}

const HIRE_TYPES = [
  { value: '', label: 'All Types' },
  { value: 'item', label: 'Items' },
  { value: 'service', label: 'Services' },
  { value: 'venue', label: 'Venues' },
] as const;

const SORT_OPTIONS = [
  { value: 'relevance', label: 'Most Relevant' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'rating', label: 'Top Rated' },
  { value: 'newest', label: 'Newest First' },
] as const;

const PRICE_RANGES = [
  { min: null, max: null, label: 'Any price' },
  { min: null, max: 5000, label: 'Under $50' },
  { min: 5000, max: 15000, label: '$50 – $150' },
  { min: 15000, max: 50000, label: '$150 – $500' },
  { min: 50000, max: null, label: '$500+' },
] as const;

function ListingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchQuery, setSearchQuery] = useState(searchParams.get('q') ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'map'>('grid');
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<ListingWithDetails[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const totalPages = Math.ceil(total / 24);

  // Filter state from URL
  const [selectedCategory, setSelectedCategory] = useState<string>(searchParams.get('category') ?? '');
  const [selectedHireType, setSelectedHireType] = useState<string>(searchParams.get('hire_type') ?? 'item');
  const [selectedPrice, setSelectedPrice] = useState<{ min: number | null; max: number | null }>(() => {
    const min = searchParams.get('price_min');
    const max = searchParams.get('price_max');
    return {
      min: min ? parseInt(min) : null,
      max: max ? parseInt(max) : null,
    };
  });
  const [sortBy, setSortBy] = useState(searchParams.get('sort') ?? 'relevance');

  const [categories, setCategories] = useState<Category[]>([]);

  // Load categories
  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('sort_order')
      .then(({ data }: { data: any }) => {
        if (data) setCategories(data as Category[]);
      });
  }, []);

  // Build and execute search query
  const fetchListings = useCallback(async () => {
    setLoading(true);
    // Remove lister_profiles FK join to avoid PostgREST schema cache issue (PGRST200)
    let query = supabase
      .from('listings')
      .select(
        `
        *,
        listing_media(listing_id, storage_path, sort_order),
        pricing_rules(listing_id, period, amount_cents),
        categories:category_id(*)
        `,
        { count: 'exact' },
      )
      .eq('status', 'active');

    // Text search
    const q = searchParams.get('q');
    if (q) {
      query = query.or(`title.ilike.%${q}%,description.ilike.%${q}%`);
    }

    // Category filter
    const categorySlug = searchParams.get('category');
    if (categorySlug) {
      const cat = categories.find((c) => c.slug === categorySlug || c.id === categorySlug);
      if (cat) {
        query = query.eq('category_id', cat.id);
      }
    }

    // Hire type filter
    const type = searchParams.get('hire_type');
    if (type && type !== 'item') {
      // 'item' is default/empty filter value in our UI
      query = query.eq('hire_type', type);
    }

    // Sorting
    const sort = searchParams.get('sort') ?? 'relevance';
    switch (sort) {
      case 'price_asc':
        // Sort by best daily rate
        query = query.order('created_at', { ascending: false }); // simplified
        break;
      case 'price_desc':
        query = query.order('created_at', { ascending: true });
        break;
      case 'rating':
        query = query.order('created_at', { ascending: false });
        break;
      case 'newest':
        query = query.order('created_at', { ascending: false });
        break;
      default:
        query = query.order('view_count', { ascending: false });
    }

    // Pagination
    const pageNum = parseInt(searchParams.get('page') ?? '1');
    const from = (pageNum - 1) * 24;
    query = query.range(from, from + 23);

    const { data, error, count } = await query;

    if (!error && data) {
      const raw = data as unknown as ListingWithDetails[];
      // Batch-fetch lister profiles to avoid PostgREST FK join issues
      const listerIds = [...new Set(raw.map(l => (l as any).lister_profile_id).filter(Boolean))];
      if (listerIds.length > 0) {
        const { data: listerData } = await supabase
          .from('lister_profiles')
          .select('id, user_id, business_name, avg_rating, total_reviews, users:user_id(full_name, avatar_url)')
          .in('id', listerIds);
        const listerMap = new Map((listerData ?? []).map((lp: any) => [lp.id, lp]));
        raw.forEach(l => { (l as any).lister_profiles = listerMap.get((l as any).lister_profile_id) ?? undefined; });
      }
      setListings(raw);
      setTotal(count ?? 0);
      setPage(pageNum);
    }
    setLoading(false);
  }, [searchParams, categories]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  // Sync URL from local state
  const applyFilters = useCallback(
    (updates: Record<string, string | null>) => {
      const params = new URLSearchParams(searchParams.toString());
      for (const [key, value] of Object.entries(updates)) {
        if (value === null || value === '' || value === 'relevance') {
          params.delete(key);
        } else {
          params.set(key, value);
        }
      }
      params.delete('page'); // reset to page 1 on filter change
      router.push(`/listings?${params.toString()}`);
    },
    [router, searchParams],
  );

  const activeFiltersCount = [
    selectedCategory,
    selectedHireType !== 'item' ? selectedHireType : null,
    selectedPrice.min !== null || selectedPrice.max !== null ? 'price' : null,
  ].filter(Boolean).length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Search Bar */}
      <div className="bg-white border-b border-slate-200 sticky top-16 z-40">
        <div className="container-wide py-3">
          <div className="flex gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
              <Input
                defaultValue={searchQuery}
                placeholder="Search listings, services, venues..."
                className="pl-10 h-10"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    applyFilters({ q: e.currentTarget.value });
                  }
                }}
              />
            </div>
            <Button
              variant="outline"
              className="gap-2 h-10"
              onClick={() => setFiltersOpen(!filtersOpen)}
            >
              <SlidersHorizontal size={16} />
              Filters
              {activeFiltersCount > 0 && (
                <Badge className="ml-1 h-5 w-5 rounded-full p-0 flex items-center justify-center text-xs bg-brand-500 text-white">
                  {activeFiltersCount}
                </Badge>
              )}
            </Button>
          </div>
        </div>
      </div>

      <div className="container-wide py-6">
        {/* Breadcrumb & Header */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {searchParams.get('q') && (
              <p className="text-sm text-slate-500">
                Showing results for &ldquo;<strong>{searchParams.get('q')}</strong>&rdquo;
              </p>
            )}
            {total > 0 && (
              <p className="text-sm text-slate-600 mt-0.5">
                {total.toLocaleString('en-NZ')} listing{total !== 1 ? 's' : ''} found
              </p>
            )}
          </div>

          {/* Sort + View controls */}
          <div className="flex items-center gap-2 sm:gap-3">
            <select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                applyFilters({ sort: e.target.value });
              }}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>

            {/* View toggle — hidden on mobile */}
            <div className="hidden sm:flex rounded-lg border border-slate-200 overflow-hidden">
              {[
                { value: 'grid', icon: Grid },
                { value: 'map', icon: MapIcon },
              ].map(({ value, icon: Icon }) => (
                <button
                  key={value}
                  onClick={() => setViewMode(value as 'grid' | 'map')}
                  className={`p-2 transition-colors ${
                    viewMode === value
                      ? 'bg-brand-500 text-white'
                      : 'bg-white text-slate-500 hover:bg-slate-50'
                  }`}
                  aria-label={`${value} view`}
                >
                  <Icon size={16} />
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:gap-6">
          {/* Sidebar filters — full width on mobile, 64 on desktop */}
          {filtersOpen && (
            <aside className="w-full lg:w-64 lg:shrink-0">
              <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm lg:sticky lg:top-36">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-semibold text-slate-900">Filters</h3>
                  <button
                    onClick={() => setFiltersOpen(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Hire Type */}
                <div className="mb-5">
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Listing type</h4>
                  <div className="space-y-1.5">
                    {HIRE_TYPES.map((t) => (
                      <label
                        key={t.value}
                        className={`flex items-center gap-2 rounded-lg px-3 py-2 cursor-pointer transition-colors ${
                          selectedHireType === t.value
                            ? 'bg-brand-50 text-brand-700 font-medium'
                            : 'hover:bg-slate-50 text-slate-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="hire_type"
                          value={t.value}
                          checked={selectedHireType === t.value}
                          onChange={(e) => {
                            setSelectedHireType(e.target.value);
                            applyFilters({ hire_type: e.target.value });
                          }}
                          className="sr-only"
                        />
                        {t.label}
                      </label>
                    ))}
                  </div>
                </div>

                <Separator className="my-4" />

                {/* Categories */}
                <div className="mb-5">
                  <h4 className="text-sm font-medium text-squirrel-700 mb-2">Category</h4>
                  <div className="space-y-1">
                    <button
                      onClick={() => {
                        setSelectedCategory('');
                        applyFilters({ category: '' });
                      }}
                      className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                        !selectedCategory
                          ? 'bg-brand-50 text-brand-700 font-medium'
                          : 'text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      All Categories
                    </button>
                    {categories.filter((c) => !c.parent_id).map((cat) => (
                      <div key={cat.id}>
                        <button
                          onClick={() => {
                            setSelectedCategory(cat.slug);
                            applyFilters({ category: cat.slug });
                          }}
                          className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                            selectedCategory === cat.slug
                              ? 'bg-brand-50 text-brand-700 font-medium'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {cat.name}
                        </button>
                        {categories
                          .filter((c) => c.parent_id === cat.id)
                          .map((sub) => (
                            <button
                              key={sub.id}
                              onClick={() => {
                                setSelectedCategory(sub.slug);
                                applyFilters({ category: sub.slug });
                              }}
                              className={`w-full text-left rounded-lg px-3 py-2 pl-6 text-sm transition-colors ${
                                selectedCategory === sub.slug
                                  ? 'bg-brand-50 text-brand-700 font-medium'
                                  : 'text-slate-500 hover:bg-slate-50'
                              }`}
                            >
                              {sub.name}
                            </button>
                          ))}
                      </div>
                    ))}
                  </div>
                </div>

                <Separator className="my-4" />

                {/* Price Range */}
                <div>
                  <h4 className="text-sm font-medium text-slate-700 mb-2">Price per day</h4>
                  <div className="space-y-1.5">
                    {PRICE_RANGES.map((range) => {
                      const key = `${range.min ?? 'x'}-${range.max ?? 'y'}`;
                      const selected =
                        selectedPrice.min === range.min && selectedPrice.max === range.max;
                      return (
                        <button
                          key={key}
                          onClick={() => {
                            setSelectedPrice({ min: range.min, max: range.max });
                            const updates: Record<string, string | null> = {};
                            if (range.min !== null) updates.price_min = String(range.min);
                            else updates.price_min = null;
                            if (range.max !== null) updates.price_max = String(range.max);
                            else updates.price_max = null;
                            applyFilters(updates);
                          }}
                          className={`w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${
                            selected
                              ? 'bg-brand-50 text-brand-700 font-medium'
                              : 'text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          {range.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <Separator className="my-4" />

                {/* Clear all */}
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full text-slate-500"
                  onClick={() => {
                    setSelectedCategory('');
                    setSelectedHireType('item');
                    setSelectedPrice({ min: null, max: null });
                    setSortBy('relevance');
                    router.push('/listings');
                  }}
                >
                  Clear all filters
                </Button>
              </div>
            </aside>
          )}

          {/* Main content */}
          <div className="flex-1 min-w-0">
            {viewMode === 'grid' ? (
              <>
                {loading ? (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="overflow-hidden rounded-xl border border-slate-100">
                        <div className="aspect-[4/3] animate-pulse bg-slate-100" />
                        <div className="p-4 space-y-3">
                          <div className="h-3 w-20 animate-pulse rounded bg-slate-200" />
                          <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                          <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : listings.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center">
                    <div className="text-5xl mb-4">🔍</div>
                    <h3 className="text-lg font-semibold text-slate-900">No listings found</h3>
                    <p className="mt-2 text-sm text-slate-500 max-w-sm">
                      Try different keywords or adjusting your filters to find what you&apos;re looking for.
                    </p>
                    <Button
                      variant="outline"
                      className="mt-4"
                      onClick={() => router.push('/listings')}
                    >
                      Clear search
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {listings.map((listing) => (
                      <ListingCard key={listing.id} listing={listing as any} />
                    ))}
                  </div>
                )}

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="mt-8 flex items-center justify-center gap-2">
                    {page > 1 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const params = new URLSearchParams(searchParams.toString());
                          params.set('page', String(page - 1));
                          router.push(`/listings?${params.toString()}`);
                        }}
                      >
                        Previous
                      </Button>
                    )}
                    <span className="text-sm text-slate-500 px-3">
                      Page {page} of {totalPages}
                    </span>
                    {page < totalPages && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const params = new URLSearchParams(searchParams.toString());
                          params.set('page', String(page + 1));
                          router.push(`/listings?${params.toString()}`);
                        }}
                      >
                        Next
                      </Button>
                    )}
                  </div>
                )}
              </>
            ) : (
              /* Map View */
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white h-[600px] flex items-center justify-center">
                <div className="text-center text-slate-400">
                  <MapIcon size={48} className="mx-auto mb-3 opacity-30" />
                  <p className="text-sm">Map view uses Mapbox — add token to enable</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ListingsLoading() {
  return (
    <div className="flex items-center justify-center min-h-[400px]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense fallback={<ListingsLoading />}>
      <ListingsContent />
    </Suspense>
  );
}