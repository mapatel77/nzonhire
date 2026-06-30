'use client';

import Link from 'next/link';
import { Badge } from '@/components/ui/badge';
import { formatNzd } from '@/lib/utils/currency';
import { formatNZDate } from '@/lib/utils/dates';

const statusBadge = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  confirmed: 'bg-blue-50 text-blue-700 border-blue-200',
  active: 'bg-brand-50 text-brand-700 border-brand-200',
  completed: 'bg-green-50 text-green-700 border-green-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
  disputed: 'bg-red-50 text-red-700 border-red-200',
} as const;

export function BookingCard({
  booking,
  showActions,
}: {
  booking: {
    id: string;
    status: string;
    starts_at: string;
    ends_at: string;
    total_cents: number;
    pricing_period: string;
    listings?: { title: string; listing_media?: { storage_path: string }[] };
  };
  showActions?: boolean;
}) {
  const listing = booking.listings;
  const imageUrl = listing?.listing_media?.[0]?.storage_path;

  return (
    <Link
      href={`/dashboard/bookings/${booking.id}`}
      className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 transition-all hover:shadow-card-hover"
    >
      {/* Thumbnail */}
      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-xl">📦</div>
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900">{listing?.title ?? 'Listing'}</p>
        <p className="mt-0.5 text-xs text-slate-500">
          {formatNZDate(new Date(booking.starts_at))} → {formatNZDate(new Date(booking.ends_at))}
        </p>
        <p className="mt-1 text-sm font-medium text-slate-900">{formatNzd(booking.total_cents)}</p>
      </div>

      {/* Status */}
      <div className="flex flex-col items-end gap-2">
        <Badge
          variant="outline"
          className={`text-xs ${statusBadge[booking.status as keyof typeof statusBadge] ?? 'bg-slate-50 text-slate-600 border-slate-200'}`}
        >
          {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
        </Badge>
        {showActions && (
          <span className="text-xs text-brand-500">View →</span>
        )}
      </div>
    </Link>
  );
}