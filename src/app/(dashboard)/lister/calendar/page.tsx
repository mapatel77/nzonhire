'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase/client';
import { formatDate } from 'date-fns';
import { enNZ } from 'date-fns/locale';
import { formatNZDate } from '@/lib/utils/dates';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface CalendarEvent {
  id: string;
  listing_title: string;
  booking_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  renter_name: string;
  block_type?: string;
}

export default function ListerCalendarPage() {
  const [loading, setLoading] = useState(true);
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: lp } = await supabase
        .from('lister_profiles').select('id').eq('user_id', user.id).single();
      if (!lp) { setLoading(false); return; }

      // Get bookings for this lister in current month window
      const start = new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1);
      const end = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 2, 0);

      const { data: bookings } = await supabase
        .from('bookings')
        .select(`
          id, starts_at, ends_at, status,
          listings(title),
          renter:users!bookings_renter_id_fkey(full_name)
        `)
        .eq('lister_id', user.id)
        .in('status', ['confirmed', 'active', 'completed'])
        .gte('starts_at', start.toISOString())
        .lte('ends_at', end.toISOString());

      const { data: blocked } = await supabase
        .from('availability_blocks')
        .select(`id, starts_at, ends_at, block_type, listings(title)`)
        .eq('listing_id', null as any) // TODO: filter by lister's listings
        .gte('starts_at', start.toISOString())
        .lte('ends_at', end.toISOString());

      const bookingEvents: CalendarEvent[] = (bookings ?? []).map((b: any) => ({
        id: b.id,
        listing_title: b.listings?.title ?? '',
        booking_id: b.id,
        starts_at: b.starts_at,
        ends_at: b.ends_at,
        status: b.status,
        renter_name: b.renter?.full_name ?? 'Unknown',
      }));

      setEvents(bookingEvents);
      setLoading(false);
    })();
  }, [currentMonth]);

  // Calendar grid
  const year = currentMonth.getFullYear();
  const month = currentMonth.getMonth();
  const firstDay = new Date(year, month, 1);
  const lastDay = new Date(year, month + 1, 0);
  const daysInMonth = lastDay.getDate();
  const startWeekday = firstDay.getDay(); // 0=Sun

  const prevMonth = () => setCurrentMonth(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentMonth(new Date(year, month + 1, 1));

  // Get events for a specific day
  const eventsForDay = (day: number) => {
    const dateStr = new Date(year, month, day).toISOString().split('T')[0];
    return events.filter((e) => {
      const start = e.starts_at.split('T')[0];
      const end = e.ends_at.split('T')[0];
      return dateStr >= start && dateStr <= end;
    });
  };

  const STATUS_COLORS: Record<string, string> = {
    confirmed: 'bg-brand-200 text-brand-900',
    active: 'bg-blue-200 text-blue-900',
    completed: 'bg-green-200 text-green-900',
    blocked: 'bg-slate-200 text-slate-700',
  };

  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTH_NAME = formatDate(currentMonth, 'MMMM yyyy', { locale: enNZ });

  if (loading) {
    return <div className="flex h-64 items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-200 border-t-brand-500" /></div>;
  }

  return (
    <div className="container-wide py-8">
      <h1 className="text-2xl font-bold text-slate-900 mb-6">Calendar</h1>

      <Card>
        <CardContent className="p-4">
          {/* Month navigation */}
          <div className="flex items-center justify-between mb-4">
            <Button variant="ghost" size="sm" onClick={prevMonth}>← Prev</Button>
            <h2 className="text-lg font-semibold text-slate-900">{MONTH_NAME}</h2>
            <Button variant="ghost" size="sm" onClick={nextMonth}>Next →</Button>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAYS.map((d) => (
              <div key={d} className="py-2 text-center text-xs font-semibold text-slate-500 uppercase">
                {d}
              </div>
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-px bg-slate-200 rounded-lg overflow-hidden">
            {/* Empty cells before first day */}
            {Array.from({ length: startWeekday }).map((_, i) => (
              <div key={`empty-${i}`} className="bg-white min-h-[80px] p-1" />
            ))}

            {/* Day cells */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const day = i + 1;
              const dayEvents = eventsForDay(day);
              const isToday =
                new Date().getDate() === day &&
                new Date().getMonth() === month &&
                new Date().getFullYear() === year;

              return (
                <div
                  key={day}
                  className={`bg-white min-h-[80px] p-1.5 ${
                    isToday ? 'ring-2 ring-brand-500 ring-inset' : ''
                  }`}
                >
                  <span className={`text-xs font-medium ${
                    isToday ? 'text-brand-600' : 'text-slate-500'
                  }`}>
                    {day}
                  </span>
                  <div className="mt-0.5 space-y-0.5">
                    {dayEvents.slice(0, 3).map((e) => (
                      <div
                        key={e.id}
                        className={`rounded px-1 py-0.5 text-xs truncate ${STATUS_COLORS[e.status] ?? 'bg-slate-100'}`}
                        title={`${e.listing_title} - ${e.renter_name}`}
                      >
                        {e.listing_title || e.status}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <p className="text-xs text-slate-400 pl-1">+{dayEvents.length - 3} more</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Legend */}
      <div className="mt-4 flex flex-wrap gap-4">
        {[
          { status: 'confirmed', label: 'Confirmed Booking', color: 'bg-brand-200' },
          { status: 'active', label: 'Active Hire', color: 'bg-blue-200' },
          { status: 'completed', label: 'Completed', color: 'bg-green-200' },
        ].map(({ status, label, color }) => (
          <div key={status} className="flex items-center gap-2">
            <div className={`h-3 w-3 rounded ${color}`} />
            <span className="text-xs text-slate-600">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}