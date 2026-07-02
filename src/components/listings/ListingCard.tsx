'use client';

import Link from 'next/link';
import { Heart, Star, MapPin } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Avatar } from '@/components/ui/avatar';
import { supabase } from '@/lib/supabase/client';
import { useState, useEffect } from 'react';
import { formatNzd } from '@/lib/utils/currency';

interface ListingCardProps {
  listing: {
    id: string;
    title: string;
    location_suburb?: string | null;
    location_city?: string | null;
    hire_type: 'item' | 'service' | 'venue';
    deposit_amount_cents?: number;
    listing_media?: { storage_path: string; sort_order: number }[];
    lister_profiles?: {
      user_id: string;
      business_name?: string | null;
      avg_rating?: number;
      total_reviews?: number;
      users?: { full_name?: string | null; avatar_url?: string | null };
    };
    pricing_rules?: { period: string; amount_cents: number }[];
    categories?: { name: string; slug: string };
  };
  showDistance?: boolean;
}

const hireTypeStyles = {
  item: 'bg-brand-100 text-brand-700 border-brand-200',
  service: 'bg-blue-100 text-blue-700 border-blue-200',
  venue: 'bg-violet-100 text-violet-700 border-violet-200',
};

export function ListingCard({ listing }: ListingCardProps) {
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Load saved status on mount
  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data } = await supabase
        .from('saved_listings')
        .select('listing_id')
        .eq('user_id', user.id)
        .eq('listing_id', listing.id)
        .maybeSingle();
      setSaved(!!data);
    })();
  }, [listing.id]);

  // Get primary image
  const media = listing.listing_media
    ?.sort((a, b) => a.sort_order - b.sort_order)
    .find((m) => m);
  const imageUrl = media?.storage_path
    ? supabase.storage.from('listing-media').getPublicUrl(media.storage_path).data.publicUrl
    : null;

  // Best daily rate
  const dailyRule = listing.pricing_rules?.find((r) => r.period === 'daily');
  const bestRate = dailyRule
    ? dailyRule.amount_cents
    : listing.pricing_rules?.sort((a, b) => a.amount_cents - b.amount_cents)[0]?.amount_cents;

  // Rating
  const rating = listing.lister_profiles?.avg_rating ?? 0;
  const reviewCount = listing.lister_profiles?.total_reviews ?? 0;
  const listerName = listing.lister_profiles?.business_name
    || listing.lister_profiles?.users?.full_name
    || 'Host';
  const listerInitials = listerName.charAt(0).toUpperCase();

  const toggleSaved = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      // Redirect to login — can't save if not authenticated
      return;
    }

    setSaving(true);
    if (!saved) {
      await supabase.from('saved_listings').insert({ user_id: user.id, listing_id: listing.id });
    } else {
      await supabase.from('saved_listings').delete().eq('user_id', user.id).eq('listing_id', listing.id);
    }
    setSaved(!saved);
    setSaving(false);
  };

  return (
    <Link href={`/listings/${listing.id}`} className="group block">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-card transition-all group-hover:shadow-card-hover">
        {/* Image */}
        <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
          {imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={imageUrl}
              alt={listing.title}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center">
              <div className="text-4xl text-slate-300">📦</div>
            </div>
          )}

          {/* Save button */}
          <button
            onClick={toggleSaved}
            disabled={saving}
            className={`absolute right-3 top-3 rounded-full p-2 shadow-sm transition-colors ${
              saved
                ? 'bg-red-50 text-red-500 hover:bg-red-100'
                : 'bg-white/90 text-slate-400 hover:text-red-500'
            }`}
            aria-label={saved ? 'Remove from saved' : 'Save listing'}
          >
            <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
          </button>

          {/* Hire type badge */}
          <div className="absolute left-3 top-3">
            <Badge
              variant="outline"
              className={`text-xs ${hireTypeStyles[listing.hire_type]}`}
            >
              {listing.hire_type.charAt(0).toUpperCase() + listing.hire_type.slice(1)}
            </Badge>
          </div>
        </div>

        {/* Content */}
        <div className="p-4">
          {/* Category */}
          {listing.categories && (
            <p className="mb-1 text-xs font-medium text-brand-600">
              {listing.categories.name}
            </p>
          )}

          {/* Title */}
          <h3 className="line-clamp-2 text-base font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">
            {listing.title}
          </h3>

          {/* Location */}
          {(listing.location_suburb || listing.location_city) && (
            <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
              <MapPin size={12} />
              {[listing.location_suburb, listing.location_city].filter(Boolean).join(', ')}
            </p>
          )}

          {/* Rating */}
          {reviewCount > 0 && (
            <div className="mt-2 flex items-center gap-1">
              <Star size={12} className="fill-amber-400 text-amber-400" />
              <span className="text-xs font-medium text-slate-700">{rating.toFixed(1)}</span>
              <span className="text-xs text-slate-500">({reviewCount})</span>
            </div>
          )}

          {/* Price + Lister */}
          <div className="mt-3 flex items-end justify-between">
            <div>
              {bestRate != null ? (
                <p className="text-sm font-semibold text-slate-900">
                  {formatNzd(bestRate)}
                  <span className="text-xs font-normal text-slate-500">/day</span>
                </p>
              ) : (
                <p className="text-sm text-slate-400">Price on request</p>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Avatar className="h-6 w-6 bg-brand-100 text-brand-600 text-xs">
                {listerInitials}
              </Avatar>
              <span className="text-xs text-slate-500 max-w-[80px] truncate">{listerName}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}