'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatNzd } from '@/lib/utils/currency';
import { formatNZDate } from '@/lib/utils/dates';
import Link from 'next/link';

interface Stats {
  activeListings: number;
  totalUsers: number;
  openDisputes: number;
  gmvThisMonth: number;
  pendingPayoutsValue: number;
  recentBookings: { id: string; created_at: string; total_cents: number; status: string }[];
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    (async () => {
      const [listings, users, disputes, bookings, payouts] = await Promise.all([
        supabase.from('listings').select('id', { count: 'exact', head: true }).eq('status', 'active'),
        supabase.from('users').select('id', { count: 'exact', head: true }),
        supabase.from('disputes').select('id', { count: 'exact', head: true }).eq('status', 'open'),
        supabase.from('bookings').select('total_cents, created_at, status').order('created_at', { ascending: false }).limit(10),
        supabase.from('payouts').select('net_cents, status').eq('status', 'scheduled'),
      ]);

      const monthlyGMV = (bookings.data ?? [])
        .filter((b: any) => b.status === 'completed' && new Date(b.created_at).getMonth() === new Date().getMonth())
        .reduce((sum: number, b: any) => sum + (b.total_cents ?? 0), 0);

      const pendingValue = (payouts.data ?? []).reduce((sum: number, p: any) => sum + (p.net_cents ?? 0), 0);

      setStats({
        activeListings: listings.count ?? 0,
        totalUsers: users.count ?? 0,
        openDisputes: disputes.count ?? 0,
        gmvThisMonth: monthlyGMV,
        pendingPayoutsValue: pendingValue,
        recentBookings: bookings.data ?? [],
      });
      setLoading(false);
    })();
  }, []);

  if (loading || !stats) {
    return (
      <div className="animate-pulse space-y-6">
        <div className="h-6 w-48 rounded bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-slate-200" />)}
        </div>
      </div>
    );
  }

  const KPI_CARDS = [
    {
      label: 'Active Listings',
      value: stats.activeListings.toLocaleString('en-NZ'),
      icon: '📦',
      href: '/admin/listings',
      color: 'border-brand-200 bg-brand-50',
    },
    {
      label: 'Total Users',
      value: stats.totalUsers.toLocaleString('en-NZ'),
      icon: '👥',
      href: '/admin/users',
      color: 'border-blue-200 bg-blue-50',
    },
    {
      label: 'This Month\'s GMV',
      value: formatNzd(stats.gmvThisMonth),
      icon: '💳',
      href: '/admin/payouts',
      color: 'border-green-200 bg-green-50',
    },
    {
      label: 'Open Disputes',
      value: stats.openDisputes.toString(),
      icon: '⚠️',
      href: '/admin/disputes',
      color: stats.openDisputes > 0 ? 'border-red-200 bg-red-50' : 'border-slate-200 bg-white',
    },
  ];

  return (
    <div className="space-y-8">
      <h2 className="text-xl font-bold text-slate-900">Platform Overview</h2>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {KPI_CARDS.map((card) => (
          <Link key={card.label} href={card.href}>
            <div className={`rounded-xl border p-5 transition-colors hover:shadow-card ${card.color}`}>
              <div className="flex items-center gap-3">
                <span className="text-2xl">{card.icon}</span>
                <div>
                  <p className="text-sm text-slate-500">{card.label}</p>
                  <p className="text-2xl font-bold text-slate-900 mt-0.5">{card.value}</p>
                </div>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {/* Pending payouts alert */}
      {stats.pendingPayoutsValue > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">💰</span>
            <div>
              <p className="font-semibold text-amber-900">Pending Payouts</p>
              <p className="text-sm text-amber-700">{formatNzd(stats.pendingPayoutsValue)} scheduled for disbursement</p>
            </div>
          </div>
          <Link href="/admin/payouts">
            <button className="text-sm font-medium text-amber-900 hover:text-amber-700">
              Review →
            </button>
          </Link>
        </div>
      )}

      {/* Recent bookings */}
      <div>
        <h3 className="mb-3 text-base font-semibold text-slate-900">Recent Bookings</h3>
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          {stats.recentBookings.length === 0 ? (
            <div className="py-10 text-center text-slate-400">No bookings yet</div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 text-left text-slate-500">
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.recentBookings.slice(0, 8).map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600">{formatNZDate(b.created_at)}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{formatNzd(b.total_cents)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${
                        b.status === 'completed' ? 'bg-green-100 text-green-700' :
                        b.status === 'active' ? 'bg-blue-100 text-blue-700' :
                        b.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}