'use client';

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { ListingGrid } from '@/components/listings/ListingGrid';
import { EmptyState } from '@/components/shared/EmptyState';
import Link from 'next/link';

export default function SavedPage() {
  const [listings, setListings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data } = await supabase
        .from('saved_listings')
        .select(`
          listings(
            id, title, hire_type, location_suburb, location_city,
            listing_media(storage_path, sort_order),
            lister_profiles(user_id, business_name, avg_rating, total_reviews,
              users(full_name, avatar_url)),
            pricing_rules(period, amount_cents),
            categories(name, slug)
          )
        `)
        .eq('user_id', user.id);

      setListings((data ?? []).map((s: any) => s.listings).filter(Boolean));
      setLoading(false);
    }
    load();
  }, []);

  if (loading) return <div className="animate-pulse"><div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{[1,2,3,4].map(i => <div key={i} className="h-64 rounded-xl bg-slate-100" />)}</div></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Saved Listings</h1>
        <p className="mt-1 text-slate-500">{listings.length} listing{listings.length !== 1 ? 's' : ''} saved</p>
      </div>
      {listings.length === 0 ? (
        <EmptyState
          icon="❤️"
          title="No saved listings"
          description="Heart a listing to save it here for later"
          action={{ label: 'Browse Listings', onClick: () => window.location.href = '/listings' }}
        />
      ) : (
        <ListingGrid listings={listings} />
      )}
    </div>
  );
}