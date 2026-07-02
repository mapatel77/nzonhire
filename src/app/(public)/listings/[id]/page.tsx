'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  MapPin,
  Star,
  Clock,
  Shield,
  ChevronLeft,
  Heart,
  Share2,
  MessageSquare,
  CheckCircle,
  AlertCircle,
} from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { PricingWidget } from '@/components/listings/PricingWidget';
import { ReviewCard } from '@/components/reviews/ReviewCard';
import { StarRating } from '@/components/reviews/StarRating';
import { Avatar } from '@/components/ui/avatar';
import { formatNZD } from '@/lib/utils/currency';

type Listing = Database['public']['Tables']['listings']['Row'];
type ListingMedia = Database['public']['Tables']['listing_media']['Row'];
type PricingRule = Database['public']['Tables']['pricing_rules']['Row'];
type Category = Database['public']['Tables']['categories']['Row'];
type ListerProfile = Database['public']['Tables']['lister_profiles']['Row'];
type Review = Database['public']['Tables']['reviews']['Row'];
type Availability = any;

interface ListingDetail extends Listing {
  categories?: Category | null;
  listing_media?: ListingMedia[];
  pricing_rules?: PricingRule[];
  lister_profiles?: (Pick<ListerProfile, 'user_id' | 'business_name' | 'bio' | 'response_rate' | 'avg_rating' | 'total_reviews' | 'stripe_account_status' | 'created_at'> & {
    users?: { id: string; full_name?: string | null; avatar_url?: string | null; email?: string };
    listings?: { id: string; status: string }[];
  }) | null;
}

interface ReviewWithUser extends Review {
  users?: { full_name?: string | null; avatar_url?: string | null };
}

const hireTypeStyles = {
  item: 'bg-brand-100 text-brand-700 border-brand-200',
  service: 'bg-blue-100 text-blue-700 border-blue-200',
  venue: 'bg-violet-100 text-violet-700 border-violet-200',
};

export default function ListingDetailPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();

  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reviewCount, setReviewCount] = useState(0);
  const [reviews, setReviews] = useState<ReviewWithUser[]>([]);
  const [saved, setSaved] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const [availability, setAvailability] = useState<Availability[]>([]);

  useEffect(() => {
    if (!id) return;

    (async () => {
      const { data, error } = await supabase
        .from('listings')
        .select('*, categories:category_id(*), listing_media(*), pricing_rules(*)')
        .eq('id', id)
        .maybeSingle();

      if (error || !data) {
        setError('Listing not found');
        setLoading(false);
        return;
      }

      setListing(data as unknown as ListingDetail);
      setLoading(false);

      // Increment view count
      await supabase
        .from('listings')
        .update({ view_count: (data.view_count ?? 0) + 1 })
        .eq('id', id);

      // Fetch lister profile + user separately (avoids FK join that trips up PostgREST cache)
      // Use .maybeSingle() instead of .single() to tolerate multiple rows (PGRST116-safe)
      if (data.lister_profile_id) {
        const { data: listerData } = await supabase
          .from('lister_profiles')
          .select('user_id, business_name, bio, response_rate, avg_rating, total_reviews, stripe_account_status, created_at, users:user_id(id, full_name, avatar_url, email)')
          .eq('id', data.lister_profile_id)
          .maybeSingle();

        if (listerData) {
          setListing(prev => prev ? { ...prev, lister_profiles: listerData as any } : prev);
        }
      }

      // Load reviews
      const { data: reviewsData } = await supabase
        .from('reviews')
        .select('*, users(full_name, avatar_url)')
        .eq('listing_id', id)
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(6);

      if (reviewsData) {
        setReviews(reviewsData as unknown as ReviewWithUser[]);
        setReviewCount(reviewsData.length);
      }

      // Load availability blocks for the next 3 months
      const { data: availData } = await (supabase as any)
        .from('availability_blocks')
        .select('*')
        .eq('listing_id', id)
        .gte('starts_at', new Date().toISOString())
        .order('starts_at');

      if (availData) {
        setAvailability(availData as Availability[]);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, supabase]);

  if (loading) {
    return (
      <div className="min-h-screen bg-white">
        <div className="container-wide py-8">
          <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
          <div className="mt-6 grid gap-8 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <div className="aspect-[16/9] animate-pulse rounded-2xl bg-slate-100" />
              <div className="flex gap-2">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-20 w-20 animate-pulse rounded-lg bg-slate-100" />
                ))}
              </div>
            </div>
            <div className="h-96 animate-pulse rounded-2xl bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-4">🚫</div>
          <h1 className="text-xl font-bold text-slate-900">Listing not found</h1>
          <p className="mt-2 text-slate-600">This listing may have been removed or doesn&apos;t exist.</p>
          <Button className="mt-4" onClick={() => router.push('/listings')}>
            Browse listings
          </Button>
        </div>
      </div>
    );
  }

  const images = listing.listing_media?.sort((a, b) => a.sort_order - b.sort_order) ?? [];
  const pricingRules = listing.pricing_rules ?? [];
  const lister = listing.lister_profiles;
  const dailyRate = pricingRules.find((r) => r.period === 'daily')?.amount_cents;
  const hourlyRate = pricingRules.find((r) => r.period === 'hourly')?.amount_cents;
  const weeklyRate = pricingRules.find((r) => r.period === 'weekly')?.amount_cents;
  const listerName = lister?.business_name || lister?.users?.full_name || 'Host';
  const listerInitials = listerName.charAt(0).toUpperCase();
  const listerMemberSince = lister?.created_at
    ? new Date(lister.created_at).toLocaleDateString('en-NZ', { month: 'short', year: 'numeric' })
    : null;

  const handleSaveToggle = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login?redirect=' + encodeURIComponent(`/listings/${id}`));
      return;
    }
    if (!saved) {
      await supabase.from('saved_listings').insert({ user_id: user.id, listing_id: id });
    } else {
      await supabase.from('saved_listings').delete().eq('user_id', user.id).eq('listing_id', id);
    }
    setSaved(!saved);
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Top bar */}
      <div className="border-b border-slate-200 sticky top-16 z-40 bg-white/95 backdrop-blur-sm">
        <div className="container-wide flex h-12 items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1.5 text-sm text-slate-600 hover:text-brand-600 transition-colors"
          >
            <ChevronLeft size={16} />
            Back
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleSaveToggle}
              className={`rounded-lg p-2 transition-colors ${
                saved ? 'text-red-500 bg-red-50' : 'text-slate-500 hover:bg-slate-100'
              }`}
            >
              <Heart size={18} fill={saved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>

      <div className="container-wide py-6">
        {/* Breadcrumb */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mb-4 sm:text-sm">
          <Link href="/" className="hover:text-brand-600">Home</Link>
          <span>/</span>
          <Link href="/listings" className="hover:text-brand-600">Listings</Link>
          {listing.categories?.name && (
            <>
              <span>/</span>
              <Link
                href={`/categories/${listing.categories.slug}`}
                className="hover:text-brand-600"
              >
                {listing.categories.name}
              </Link>
            </>
          )}
          <span>/</span>
          <span className="text-slate-700 truncate max-w-xs">{listing.title}</span>
        </div>

        <div className="grid gap-6 lg:gap-8 lg:grid-cols-3">
          {/* Left Column — Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Gallery */}
            {images.length > 0 ? (
              <div>
                <div className="relative aspect-[16/9] overflow-hidden rounded-2xl bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={supabase.storage.from('listing-media').getPublicUrl(images[activeImage]?.storage_path ?? '').data.publicUrl}
                    alt={listing.title}
                    className="h-full w-full object-cover"
                  />
                  {listing.instant_book && (
                    <Badge className="absolute top-4 left-4 bg-brand-500 text-white border-0">
                      Instant Book
                    </Badge>
                  )}
                </div>
                {images.length > 1 && (
                  <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
                    {images.map((img, i) => (
                      <button
                        key={img.id}
                        onClick={() => setActiveImage(i)}
                        className={`shrink-0 w-20 h-14 rounded-lg overflow-hidden border-2 transition-all ${
                          activeImage === i ? 'border-brand-500' : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={supabase.storage.from('listing-media').getPublicUrl(img.storage_path).data.publicUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="aspect-[16/9] rounded-2xl bg-slate-100 flex items-center justify-center">
                <span className="text-6xl">📦</span>
              </div>
            )}

            {/* Title + meta */}
            <div>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    {listing.categories?.name && (
                      <Badge variant="outline" className="text-xs text-brand-600 border-brand-200 bg-brand-50">
                        {listing.categories.name}
                      </Badge>
                    )}
                    <Badge variant="outline" className={`text-xs ${hireTypeStyles[listing.hire_type]}`}>
                      {listing.hire_type.charAt(0).toUpperCase() + listing.hire_type.slice(1)}
                    </Badge>
                  </div>
                  <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">{listing.title}</h1>
                  {(listing.location_suburb || listing.location_city) && (
                    <p className="mt-2 flex items-center gap-1.5 text-slate-600">
                      <MapPin size={15} />
                      {[listing.location_suburb, listing.location_city].filter(Boolean).join(', ')}
                      {listing.location_region && `, ${listing.location_region}`}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* Lister card */}
            {lister && (
              <div className="rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-4">
                  About the Lister
                </h3>
                <div className="flex items-start gap-4">
                  <Avatar size="lg" src={lister.users?.avatar_url ?? undefined} alt={listerName} className="bg-brand-100 text-brand-700">
                    {listerInitials}
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-slate-900">{listerName}</p>
                      {lister.stripe_account_status === 'active' && (
                        <CheckCircle size={14} className="text-brand-500" />
                      )}
                    </div>
                    {listerMemberSince && (
                      <p className="text-sm text-slate-500">Member since {listerMemberSince}</p>
                    )}
                    <div className="mt-2 flex items-center gap-4">
                      {lister.avg_rating && lister.avg_rating > 0 && (
                        <div className="flex items-center gap-1.5">
                          <StarRating rating={lister.avg_rating} size="sm" />
                          <span className="text-sm font-medium text-slate-700">
                            {lister.avg_rating.toFixed(1)}
                          </span>
                          <span className="text-sm text-slate-500">
                            ({lister.total_reviews} review{lister.total_reviews !== 1 ? 's' : ''})
                          </span>
                        </div>
                      )}
                      {lister.response_rate && lister.response_rate > 0 && (
                        <div className="flex items-center gap-1.5">
                          <Clock size={13} className="text-slate-400" />
                          <span className="text-sm text-slate-600">
                            {lister.response_rate}% response rate
                          </span>
                        </div>
                      )}
                    </div>
                    {lister.bio && (
                      <p className="mt-3 text-sm text-slate-600 line-clamp-3">{lister.bio}</p>
                    )}
                    <Button variant="outline" size="sm" className="mt-3 gap-1.5" asChild>
                      <Link href={`/messages?lister=${lister.users?.id}`}>
                        <MessageSquare size={14} />
                        Contact lister
                      </Link>
                    </Button>
                  </div>
                </div>
              </div>
            )}

            <Separator />

            {/* Description */}
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">About this listing</h2>
              <div className={`text-slate-600 leading-relaxed ${!descriptionExpanded && 'line-clamp-4'}`}>
                {listing.description}
              </div>
              {listing.description && listing.description.length > 300 && (
                <button
                  onClick={() => setDescriptionExpanded(!descriptionExpanded)}
                  className="mt-2 text-sm text-brand-600 hover:text-brand-700 font-medium"
                >
                  {descriptionExpanded ? 'Show less' : 'Read more'}
                </button>
              )}
            </div>

            {listing.rules && (
              <>
                <Separator />
                <div>
                  <h2 className="text-lg font-bold text-slate-900 mb-3">Hiring Rules</h2>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">{listing.rules}</p>
                </div>
              </>
            )}

            <Separator />

            {/* Pricing */}
            <div>
              <h2 className="text-lg font-bold text-slate-900 mb-3">Pricing</h2>
              <div className="rounded-xl border border-slate-200 overflow-hidden">
                {pricingRules.map((rule, i) => (
                  <div
                    key={rule.id}
                    className={`flex items-center justify-between px-4 py-3 ${
                      i > 0 ? 'border-t border-slate-100' : ''
                    }`}
                  >
                    <span className="text-sm font-medium text-slate-700 capitalize">{rule.period}</span>
                    <div className="text-right">
                      <span className="font-semibold text-slate-900">{formatNZD(rule.amount_cents)}</span>
                      {rule.min_periods && rule.min_periods > 1 && (
                        <span className="ml-2 text-xs text-slate-400">min. {rule.min_periods} period{rule.min_periods > 1 ? 's' : ''}</span>
                      )}
                    </div>
                  </div>
                ))}
                {listing.deposit_amount_cents > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100 bg-slate-50">
                    <span className="text-sm text-slate-600">Security deposit (refundable)</span>
                    <span className="text-sm font-medium text-slate-700">
                      {formatNZD(listing.deposit_amount_cents)}
                    </span>
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs text-slate-500">All prices incl. GST. 10% service fee added at checkout.</p>
            </div>

            <Separator />

            {/* Reviews */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-slate-900">
                  Reviews {reviewCount > 0 && `(${reviewCount})`}
                </h2>
              </div>

              {reviews.length === 0 ? (
                <div className="text-center py-10 text-slate-400">
                  <div className="text-4xl mb-2">⭐</div>
                  <p className="text-sm">No reviews yet — be the first to hire this!</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Rating breakdown */}
                  <div className="flex items-center gap-6 mb-4">
                    <div className="text-center">
                      <p className="text-4xl font-bold text-slate-900">
                        {lister?.avg_rating?.toFixed(1) ?? '—'}
                      </p>
                      {lister?.avg_rating && <StarRating rating={lister.avg_rating} size="md" />}
                      <p className="text-xs text-slate-500 mt-1">{reviewCount} reviews</p>
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-1">
                      {[5, 4, 3, 2, 1].map((star) => {
                        const count = reviews.filter((r) => r.rating === star).length;
                        const pct = reviewCount > 0 ? (count / reviewCount) * 100 : 0;
                        return (
                          <div key={star} className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-500 w-3">{star}</span>
                            <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                              <div className="h-full bg-accent-500 rounded-full" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {reviews.map((review) => (
                    <ReviewCard key={review.id} review={review as any} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Column — Booking Widget */}
          <div className="lg:col-span-1">
            <div className="sticky top-28">
              <PricingWidget
                listingId={id}
                listerProfileId={listing.lister_profile_id}
                pricingRules={pricingRules}
                instantBook={listing.instant_book}
                depositAmount={listing.deposit_amount_cents}
                availability={availability}
                minAge={listing.min_age_required}
              />

              {/* Trust signals */}
              <div className="mt-4 space-y-3">
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <Shield size={16} className="text-brand-500 shrink-0" />
                  Secure payment via Stripe
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-600">
                  <CheckCircle size={16} className="text-brand-500 shrink-0" />
                  Verified lister profile
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}