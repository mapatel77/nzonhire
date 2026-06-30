'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { BookingCard } from '@/components/booking/BookingCard';
import { EmptyState } from '@/components/shared/EmptyState';
import Link from 'next/link';

const tabs = ['All', 'Pending', 'Confirmed', 'Active', 'Completed', 'Cancelled'] as const;
type Tab = typeof tabs[number];

export default function RenterBookingsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('All');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  async function load(tab: Tab) {
    setLoading(true);
    let query = supabase
      .from('bookings')
      .select('*, listings(id, title, listing_media(storage_path))')
      .eq('renter_id', (await supabase.auth.getUser()).data.user?.id ?? '');

    if (tab !== 'All') query = query.eq('status', tab.toLowerCase());

    const { data } = await query.order('created_at', { ascending: false });
    setBookings(data ?? []);
    setLoading(false);
  }

  const [tabState, setTabState] = useState<Tab>('All');
  const handleTabChange = (tab: Tab) => {
    setTabState(tab);
    setActiveTab(tab);
    load(tab);
  };

  // Load all on mount
  useState(() => { load('All'); });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-slate-200">
        {tabs.map((tab) => (
          <button
            key={tab}
            onClick={() => handleTabChange(tab)}
            className={`px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab
                ? 'border-b-2 border-brand-500 text-brand-600'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* List */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />)}
        </div>
      ) : bookings.length === 0 ? (
        <EmptyState
          icon="📋"
          title="No bookings found"
          description={activeTab === 'All' ? "You haven't made any bookings yet." : `No ${activeTab.toLowerCase()} bookings.`}
          action={{ label: 'Browse Listings', onClick: () => window.location.href = '/listings' }}
        />
      ) : (
        <div className="space-y-3">
          {bookings.map((b) => <BookingCard key={b.id} booking={b} showActions />)}
        </div>
      )}
    </div>
  );
}