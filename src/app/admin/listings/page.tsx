'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNZDate } from '@/lib/utils/dates';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

type Listing = {
  id: string;
  title: string;
  status: string;
  hire_type: string;
  created_at: string;
  location_city: string;
  lister_profile_id: string;
  lister_profiles?: {
    user_id: string;
    business_name: string | null;
    users: { email: string; full_name: string | null };
  };
};

export default function AdminListingsPage() {
  const [loading, setLoading] = useState(true);
  const [listings, setListings] = useState<Listing[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
      let query = supabase
        .from('listings')
        .select('id, title, status, hire_type, created_at, location_city, lister_profile_id')
        .order('created_at', { ascending: false });

      if (search) {
        query = query.or(`title.ilike.%${search}%,location_city.ilike.%${search}%`);
      }
      if (statusFilter) {
        query = query.eq('status', statusFilter);
      }

      const { data } = await query;

      if (data) {
        // Batch-fetch lister profiles (avoids PostgREST FK join issue)
        const listerIds = [...new Set(data.map((l: any) => l.lister_profile_id).filter(Boolean))];
        if (listerIds.length > 0) {
          const { data: listerData } = await supabase
            .from('lister_profiles')
            .select('id, user_id, business_name, users:user_id(email, full_name)')
            .in('id', listerIds);
          const listerMap = new Map((listerData ?? []).map((lp: any) => [lp.id, lp]));
          data.forEach((l: any) => { l.lister_profiles = listerMap.get(l.lister_profile_id); });
        }
        setListings(data as unknown as Listing[]);
      }
      setLoading(false);
    })();
  }, [search, statusFilter]);

  const handleStatusChange = async (listingId: string, newStatus: string) => {
    setActionLoading(listingId);
    await supabase
      .from('listings')
      .update({ status: newStatus as any, updated_at: new Date().toISOString() })
      .eq('id', listingId);
    setListings((prev) => prev.map((l) => l.id === listingId ? { ...l, status: newStatus } : l));
    setActionLoading(null);
  };

  const STATUS_COLORS: Record<string, string> = {
    active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    draft: 'bg-slate-100 text-slate-600 border-slate-200',
    paused: 'bg-amber-50 text-amber-700 border-amber-200',
    removed: 'bg-red-50 text-red-700 border-red-200',
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-slate-900">Listings Moderation</h2>
        <div className="flex items-center gap-3">
          <Input
            placeholder="Search listings..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-64 h-9 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 rounded-lg border border-slate-200 px-3 text-sm bg-white"
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="paused">Paused</option>
            <option value="removed">Removed</option>
          </select>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-slate-400">Loading...</div>
        ) : listings.length === 0 ? (
          <div className="p-8 text-center text-slate-400">No listings found</div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50">
              <tr className="text-left text-slate-500 border-b border-slate-100">
                <th className="px-4 py-3 font-medium">Listing</th>
                <th className="px-4 py-3 font-medium">Lister</th>
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Listed</th>
                <th className="px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {listings.map((listing) => (
                <tr key={listing.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div>
                      <p className="font-medium text-slate-900">{listing.title}</p>
                      <p className="text-xs text-slate-500">{listing.location_city}</p>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {listing.lister_profiles?.business_name
                      || listing.lister_profiles?.users?.full_name
                      || listing.lister_profiles?.users?.email
                      || '—'}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className="text-xs capitalize">{listing.hire_type}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="outline" className={`text-xs ${STATUS_COLORS[listing.status]}`}>
                      {listing.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {formatNZDate(listing.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1.5">
                      {listing.status === 'active' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-amber-600 hover:text-amber-700 hover:bg-amber-50"
                          onClick={() => handleStatusChange(listing.id, 'paused')}
                          disabled={actionLoading === listing.id}
                        >
                          Pause
                        </Button>
                      )}
                      {listing.status === 'paused' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleStatusChange(listing.id, 'active')}
                          disabled={actionLoading === listing.id}
                        >
                          Activate
                        </Button>
                      )}
                      {listing.status !== 'removed' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          onClick={() => handleStatusChange(listing.id, 'removed')}
                          disabled={actionLoading === listing.id}
                        >
                          Remove
                        </Button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}