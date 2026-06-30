'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { formatNZD, formatNZDShort } from '@/lib/utils/currency';
import { formatNZDate } from '@/lib/utils/dates';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];

interface Stats {
  activeListings: number;
  bookingsThisMonth: number;
  pendingConfirmations: number;
  totalEarnings: number;
}

interface RecentBooking {
  id: string;
  listing_title: string;
  renter_name: string;
  starts_at: string;
  ends_at: string;
  status: string;
}

export default function ListerDashboardPage() {
  const [lister, setLister] = useState<ListerProfile | null>(null);
  const [stats, setStats] = useState<Stats>({
    activeListings: 0,
    bookingsThisMonth: 0,
    pendingConfirmations: 0,
    totalEarnings: 0,
  });
  const [recentBookings, setRecentBookings] = useState<RecentBooking[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get lister profile
      const { data: listerData } = await supabase
        .from('lister_profiles')
        .select('*')
        .eq('user_id', user.id)
        .single();

      if (listerData) {
        setLister(listerData);
      }

      // Get active listings count
      const { count: activeCount } = await supabase
        .from('listings')
        .select('*', { count: 'exact', head: true })
        .eq('lister_profile_id', listerData?.id)
        .eq('status', 'active');

      // Get bookings this month
      const startOfMonth = new Date();
      startOfMonth.setDate(1);
      startOfMonth.setHours(0, 0, 0, 0);

      const { count: bookingsThisMonth } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('lister_id', user.id)
        .gte('created_at', startOfMonth.toISOString());

      // Get pending confirmations
      const { count: pendingCount } = await supabase
        .from('bookings')
        .select('*', { count: 'exact', head: true })
        .eq('lister_id', user.id)
        .eq('status', 'pending');

      // Get total earnings from payouts
      const { data: payoutsData } = await supabase
        .from('payouts')
        .select('net_cents')
        .eq('lister_profile_id', listerData?.id)
        .eq('status', 'paid');

      const totalEarnings = payoutsData?.reduce((sum: number, p: any) => sum + p.net_cents, 0) || 0;

      setStats({
        activeListings: activeCount || 0,
        bookingsThisMonth: bookingsThisMonth || 0,
        pendingConfirmations: pendingCount || 0,
        totalEarnings,
      });

      // Get recent bookings (last 5) with listing and renter info
      const { data: recentData } = await supabase
        .from('bookings')
        .select(`
          id,
          starts_at,
          ends_at,
          status,
          listings:listing_id (title),
          renter:users!renter_id (full_name)
        `)
        .eq('lister_id', user.id)
        .order('created_at', { ascending: false })
        .limit(5);

      if (recentData) {
        const formatted = recentData.map((b: Record<string, unknown>) => ({
          id: b.id as string,
          listing_title: (b.listings as { title?: string } | null)?.title || 'Unknown',
          renter_name: (b.renter as { full_name?: string } | null)?.full_name || 'Unknown',
          starts_at: b.starts_at as string,
          ends_at: b.ends_at as string,
          status: b.status as string,
        }));
        setRecentBookings(formatted);
      }

      setLoading(false);
    }

    fetchData();
  }, []);

  const businessName = lister?.business_name || ' Lister';

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <Badge variant="outline" className="text-amber-600 border-amber-300 bg-amber-50">Pending</Badge>;
      case 'confirmed':
        return <Badge variant="default" className="bg-brand-500">Confirmed</Badge>;
      case 'active':
        return <Badge variant="default" className="bg-emerald-500">Active</Badge>;
      case 'completed':
        return <Badge variant="secondary">Completed</Badge>;
      case 'cancelled':
        return <Badge variant="destructive">Cancelled</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  if (loading) {
    return (
      <div className="flex h-[calc(100vh-4rem)] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Welcome back, {businessName}
          </h1>
          <p className="mt-1 text-slate-500">
            Here&apos;s what&apos;s happening with your listings today.
          </p>
        </div>
        <div className="flex gap-3">
          <Button asChild variant="outline">
            <Link href="/lister/calendar">View Calendar</Link>
          </Button>
          <Button asChild>
            <Link href="/lister/listings/new">
              <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              New Listing
            </Link>
          </Button>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Active Listings</CardTitle>
            <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.activeListings}</div>
            <p className="text-xs text-slate-500 mt-1">listings available</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Bookings This Month</CardTitle>
            <svg className="h-4 w-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.bookingsThisMonth}</div>
            <p className="text-xs text-slate-500 mt-1">bookings received</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Pending Confirmations</CardTitle>
            <svg className="h-4 w-4 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-amber-600">{stats.pendingConfirmations}</div>
            <p className="text-xs text-slate-500 mt-1">awaiting your response</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total Earnings</CardTitle>
            <svg className="h-4 w-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-emerald-600">{formatNZDShort(stats.totalEarnings)}</div>
            <p className="text-xs text-slate-500 mt-1">lifetime earnings</p>
          </CardContent>
        </Card>
      </div>

      {/* Earnings Placeholder Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="bg-gradient-to-br from-brand-50 to-brand-100 border-brand-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-brand-700">Gross Earnings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-brand-700">{formatNZDShort(stats.totalEarnings)}</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-slate-50 to-slate-100 border-slate-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Platform Fees</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-slate-500">{formatNZDShort(Math.round(stats.totalEarnings * 0.1))}</div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-50 to-emerald-100 border-emerald-200">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-emerald-700">Net Earnings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-emerald-700">{formatNZDShort(Math.round(stats.totalEarnings * 0.9))}</div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Bookings Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recent Bookings</CardTitle>
            <Button asChild variant="ghost" size="sm">
              <Link href="/lister/bookings">View All</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {recentBookings.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <svg className="mx-auto h-12 w-12 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <p className="mt-2 text-sm">No bookings yet</p>
              <p className="text-xs text-slate-400">Your upcoming bookings will appear here</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="pb-3 font-medium">Listing</th>
                    <th className="pb-3 font-medium">Renter</th>
                    <th className="pb-3 font-medium">Dates</th>
                    <th className="pb-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentBookings.map((booking) => (
                    <tr key={booking.id} className="text-slate-900">
                      <td className="py-3 font-medium">{booking.listing_title}</td>
                      <td className="py-3 text-slate-600">{booking.renter_name}</td>
                      <td className="py-3 text-slate-600">
                        {formatNZDate(booking.starts_at)} - {formatNZDate(booking.ends_at)}
                      </td>
                      <td className="py-3">{getStatusBadge(booking.status)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="cursor-pointer transition-shadow hover:shadow-md">
          <Link href="/lister/listings/new" className="block">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-50 text-brand-500">
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">Create New Listing</h3>
                <p className="text-sm text-slate-500">List a new item, service, or venue</p>
              </div>
            </CardContent>
          </Link>
        </Card>

        <Card className="cursor-pointer transition-shadow hover:shadow-md">
          <Link href="/lister/calendar" className="block">
            <CardContent className="flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-violet-50 text-violet-500">
                <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900">View Calendar</h3>
                <p className="text-sm text-slate-500">Manage your availability and bookings</p>
              </div>
            </CardContent>
          </Link>
        </Card>
      </div>
    </div>
  );
}