'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import { ChevronLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { ListingGrid } from '@/components/listings/ListingGrid';
import { Button } from '@/components/ui/button';

type Listing = Database['public']['Tables']['listings']['Row'];
type ListingMedia = Database['public']['Tables']['listing_media']['Row'];
type PricingRule = Database['public']['Tables']['pricing_rules']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];

interface ListingWithDetails extends Listing {
  listing_media?: ListingMedia[];
  pricing_rules?: PricingRule[];
  categories?: Category | null;
  lister_profiles?: {
    user_id: string;
    business_name?: string | null;
    avg_rating?: number;
    total_reviews?: number;
    users?: { full_name?: string | null; avatar_url?: string | null };
  };
}

const CATEGORY_ICONS: Record<string, string> = {
  'tools-equipment': '🔧',
  'vehicles-transport': '🚗',
  'events-party': '🎉',
  'outdoor-adventure': '🏔️',
  'construction': '🏗️',
  'film-photography': '📷',
  'venues-spaces': '🏢',
  'services-professionals': '💼',
  'home-garden': '🌿',
  'electronics-tech': '💻',
};

const NZ_REGIONS = [
  'Northland', 'Auckland', 'Waikato', 'Bay of Plenty', 'Gisborne',
  "Hawke's Bay", 'Taranaki', 'Manawatū-Whanganui', 'Wellington',
  'Tasman', 'Nelson', 'Marlborough', 'West Coast', 'Canterbury',
  'Otago', 'Southland',
];

export default function CategoryPage({ params }: { params: { slug: string } }) {
  const { slug } = params;
  const router = useRouter();

  const [category, setCategory] = useState<Category | null>(null);
  const [subcategories, setSubcategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<ListingWithDetails[]>([]);
  const [listingsLoading, setListingsLoading] = useState(true);
  const [selectedRegion, setSelectedRegion] = useState<string>('');

  useEffect(() => {
    if (!slug) return;

    (async () => {
      // Load category
      // Use .maybeSingle() to avoid 406 if schema cache causes duplicates (PGRST116-safe)
      const { data: catData } = await supabase
        .from('categories')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();

      if (!catData) {
        setLoading(false);
        return;
      }

      setCategory(catData as unknown as Category);

      // Load subcategories
      const { data: subCats } = await supabase
        .from('categories')
        .select('*')
        .eq('parent_id', (catData as any).id)
        .order('sort_order');

      if (subCats) {
        setSubcategories(subCats as unknown as Category[]);
      }

      // Load listings for this category (no lister join — avoids PostgREST FK schema cache issue)
      setListingsLoading(true);
      const { data: listingsData } = await supabase
        .from('listings')
        .select(
          `
          *,
          listing_media(listing_id, storage_path, sort_order),
          pricing_rules(listing_id, period, amount_cents),
          categories:category_id(*)
          `,
        )
        .eq('status', 'active')
        .eq('category_id', (catData as any).id)
        .order('view_count', { ascending: false });

      if (listingsData) {
        const raw = listingsData as unknown as ListingWithDetails[];
        // Batch-fetch lister profiles
        const listerIds = [...new Set(raw.map(l => l.lister_profile_id).filter(Boolean))];
        if (listerIds.length > 0) {
          const { data: listerData } = await supabase
            .from('lister_profiles')
            .select('id, user_id, business_name, avg_rating, total_reviews, users:user_id(full_name, avatar_url)')
            .in('id', listerIds);
          const listerMap = new Map((listerData ?? []).map((lp: any) => [lp.id, lp]));
          raw.forEach(l => { l.lister_profiles = (listerMap.get(l.lister_profile_id) as any) ?? undefined; });
        }
        setListings(raw);
      }
      setListingsLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-white border-b">
          <div className="container-wide py-8">
            <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">🔍</div>
          <h1 className="text-xl font-bold text-slate-900">Category not found</h1>
          <Button className="mt-4" onClick={() => router.push('/listings')}>
            Browse all listings
          </Button>
        </div>
      </div>
    );
  }

  const icon = CATEGORY_ICONS[slug] ?? '📦';
  const filteredListings = selectedRegion
    ? listings.filter((l) => l.location_region === selectedRegion)
    : listings;

  const categoryListingCount = listings.length;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Category header */}
      <div className="bg-gradient-to-br from-brand-500 to-brand-700 text-white">
        <div className="container-wide py-6 sm:py-10">
          <button
            onClick={() => router.back()}
            className="mb-4 flex items-center gap-1 text-sm text-brand-100 hover:text-white transition-colors"
          >
            <ChevronLeft size={16} />
            Back
          </button>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-4">
            <span className="text-4xl sm:text-5xl">{icon}</span>
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl">{category.name}</h1>
              <p className="mt-1 text-purple-300 text-sm">
                {categoryListingCount} listing{categoryListingCount !== 1 ? 's' : ''} available
              </p>
            </div>
          </div>
          {category.description && (
            <p className="mt-4 max-w-xl text-brand-100 text-sm">{category.description}</p>
          )}
        </div>
      </div>

      <div className="container-wide py-6">
        {/* Subcategory chips */}
        {subcategories.length > 0 && (
          <div className="mb-6">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedRegion('')}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  !selectedRegion
                    ? 'bg-brand-500 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-brand-300'
                }`}
              >
                All
              </button>
              {subcategories.map((sub) => (
                <Link
                  key={sub.id}
                  href={`/categories/${sub.slug}`}
                  className="rounded-full px-4 py-1.5 text-sm font-medium bg-white text-slate-600 border border-slate-200 hover:border-brand-300 transition-colors"
                >
                  {sub.name}
                </Link>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-6 lg:flex-row lg:gap-6">
          {/* Region filter */}
          <aside className="w-full lg:w-48 lg:shrink-0">
            <h3 className="text-sm font-semibold text-slate-700 mb-3">Region</h3>
            <div className="space-y-1">
              <button
                onClick={() => setSelectedRegion('')}
                className={`w-full text-left rounded-lg px-3 py-1.5 text-sm transition-colors ${
                  !selectedRegion
                    ? 'bg-brand-50 text-brand-700 font-medium'
                    : 'text-slate-600 hover:bg-slate-50'
                }`}
              >
                All regions
              </button>
              {NZ_REGIONS.map((region) => (
                <button
                  key={region}
                  onClick={() => setSelectedRegion(region)}
                  className={`w-full text-left rounded-lg px-3 py-1.5 text-sm transition-colors ${
                    selectedRegion === region
                      ? 'bg-brand-50 text-brand-700 font-medium'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {region}
                </button>
              ))}
            </div>
          </aside>

          {/* Listings Grid */}
          <div className="flex-1">
            {listingsLoading ? (
              <ListingGrid listings={[]} loading />
            ) : (
              <ListingGrid
                listings={filteredListings as any}
                emptyMessage={`No ${category.name} listings found${selectedRegion ? ` in ${selectedRegion}` : ''}`}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}