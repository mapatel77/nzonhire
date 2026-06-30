'use client';

import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';
import { BookingCard } from '@/components/booking/BookingCard';
import { Button } from '@/components/ui/button';

export default function RenterDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ active: 0, pending: 0, completed: 0 });
  const [recentBookings, setRecentBookings] = useState<any[]>([]);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    async function load() {
      const { data: { user: u } } = await supabase.auth.getUser();
      if (!u) return;
      setUser(u);

      const { data: profile } = await supabase
        .from('users').select('full_name').eq('id', u.id).single();

      const { data: bookings } = await supabase
        .from('bookings')
        .select(`*, listings(id, title, listing_media(storage_path))`)
        .eq('renter_id', u.id)
        .order('created_at', { ascending: false })
        .limit(5);

      const active = bookings?.filter((b: any) => ['confirmed','active'].includes(b.status)).length ?? 0;
      const pending = bookings?.filter((b: any) => b.status === 'pending').length ?? 0;
      const completed = bookings?.filter((b: any) => b.status === 'completed').length ?? 0;

      setStats({ active, pending, completed });
      setRecentBookings(bookings ?? []);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-48 rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-3"><div className="h-24 rounded-xl bg-slate-200" /><div className="h-24 rounded-xl bg-slate-200" /><div className="h-24 rounded-xl bg-slate-200" /></div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Welcome back{user?.user_metadata?.full_name ? `, ${user.user_metadata.full_name.split(' ')[0]}` : ''} 👋
        </h1>
        <p className="mt-1 text-slate-500">Here's your hiring activity</p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { label: 'Active Bookings', value: stats.active, emoji: '📦', color: 'border-brand-200 bg-brand-50' },
          { label: 'Pending', value: stats.pending, emoji: '⏳', color: 'border-amber-200 bg-amber-50' },
          { label: 'Completed', value: stats.completed, emoji: '✅', color: 'border-green-200 bg-green-50' },
        ].map((stat) => (
          <div key={stat.label} className={`rounded-xl border bg-white p-6 ${stat.color}`}>
            <div className="flex items-center gap-3">
              <span className="text-2xl">{stat.emoji}</span>
              <div>
                <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
                <p className="text-sm text-slate-600">{stat.label}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent bookings */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Recent Bookings</h2>
          <Button variant="ghost" size="sm" asChild>
            <Link href="/dashboard/bookings">View all →</Link>
          </Button>
        </div>
        {recentBookings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white py-12 text-center">
            <p className="text-slate-500">No bookings yet</p>
            <Button asChild className="mt-4 bg-brand-500 hover:bg-brand-600">
              <Link href="/listings">Browse Listings</Link>
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {recentBookings.map((b) => <BookingCard key={b.id} booking={b} />)}
          </div>
        )}
      </div>
    </div>
  );
}