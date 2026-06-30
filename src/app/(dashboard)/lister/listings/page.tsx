'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { formatNZD } from '@/lib/utils/currency';
import { formatNZDate } from '@/lib/utils/dates';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type Listing = Database['public']['Tables']['listings']['Row'];
type ListingWithCategory = Listing & {
  categories: Database['public']['Tables']['categories']['Row'] | null;
  pricing_rules: Database['public']['Tables']['pricing_rules']['Row'][];
};

export default function ListingsPage() {
  const [listings, setListings] = useState<ListingWithCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    async function fetchListings() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: listerData } = await supabase
        .from('lister_profiles')
        .select('id')
        .eq('user_id', user.id)
        .single();

      if (!listerData) return;

      const { data } = await supabase
        .from('listings')
        .select(`
          *,
          categories (*),
          pricing_rules (*)
        `)
        .eq('lister_profile_id', listerData.id)
        .neq('status', 'removed')
        .order('created_at', { ascending: false });

      setListings((data as ListingWithCategory[]) || []);
      setLoading(false);
    }

    fetchListings();
  }, []);

  const handleStatusToggle = async (listing: Listing) => {
    setActionLoading(listing.id);

    const newStatus = listing.status === 'active' ? 'paused' : 'active';

    const { error } = await supabase
      .from('listings')
      .update({ status: newStatus, updated_at: new Date().toISOString() })
      .eq('id', listing.id);

    if (!error) {
      setListings(prev =>
        prev.map(l =>
          l.id === listing.id ? { ...l, status: newStatus as Listing['status'] } : l
        )
      );
    }

    setActionLoading(null);
  };

  const handleDelete = async (listing: Listing) => {
    if (!confirm('Are you sure you want to remove this listing?')) return;

    setActionLoading(listing.id);

    const { error } = await supabase
      .from('listings')
      .update({ status: 'removed', updated_at: new Date().toISOString() })
      .eq('id', listing.id);

    if (!error) {
      setListings(prev => prev.filter(l => l.id !== listing.id));
    }

    setActionLoading(null);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'draft':
        return <Badge variant="secondary">Draft</Badge>;
      case 'active':
        return <Badge variant="default" className="bg-emerald-500">Active</Badge>;
      case 'paused':
        return <Badge variant="outline" className="text-amber-600 border-amber-300">Paused</Badge>;
      case 'removed':
        return <Badge variant="destructive">Removed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  const getLowestPrice = (pricingRules: Database['public']['Tables']['pricing_rules']['Row'][]) => {
    if (!pricingRules || pricingRules.length === 0) return null;
    const prices = pricingRules.map(r => r.amount_cents);
    return Math.min(...prices);
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Listings</h1>
          <p className="text-slate-500">{listings.length} listing{listings.length !== 1 ? 's' : ''}</p>
        </div>
        <Button asChild>
          <Link href="/lister/listings/new">
            <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            New Listing
          </Link>
        </Button>
      </div>

      {listings.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <svg className="h-12 w-12 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <h3 className="mt-4 text-lg font-medium text-slate-900">No listings yet</h3>
            <p className="mt-1 text-sm text-slate-500">Create your first listing to start earning</p>
            <Button asChild className="mt-4">
              <Link href="/lister/listings/new">Create Listing</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-slate-600">
                <th className="px-4 py-3 font-medium">Listing</th>
                <th className="px-4 py-3 font-medium">Category</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Deposit</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {listings.map((listing) => {
                const lowestPrice = getLowestPrice(listing.pricing_rules);
                return (
                  <tr key={listing.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <div>
                        <p className="font-medium text-slate-900">{listing.title}</p>
                        {lowestPrice && (
                          <p className="text-xs text-slate-500">from {formatNZD(lowestPrice)}</p>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {listing.categories?.name || 'Uncategorized'}
                    </td>
                    <td className="px-4 py-3">
                      {getStatusBadge(listing.status)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      {formatNZD(listing.deposit_amount_cents)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Button asChild variant="ghost" size="sm">
                          <Link href={`/lister/listings/${listing.id}/edit`}>
                            Edit
                          </Link>
                        </Button>
                        {listing.status !== 'draft' && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleStatusToggle(listing)}
                            disabled={actionLoading === listing.id}
                          >
                            {listing.status === 'active' ? 'Pause' : 'Activate'}
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleDelete(listing)}
                          disabled={actionLoading === listing.id}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}