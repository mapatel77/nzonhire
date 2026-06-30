// ─────────────────────────────────────────────────────
// Application-specific types (not derived from DB schema)
// ─────────────────────────────────────────────────────

export type HireType = 'item' | 'service' | 'venue';
export type ListingStatus = 'draft' | 'active' | 'paused' | 'removed';
export type BookingStatus =
  | 'pending'
  | 'confirmed'
  | 'active'
  | 'completed'
  | 'cancelled'
  | 'disputed';
export type PricingPeriod = 'hourly' | 'daily' | 'weekly';
export type ReviewDirection = 'renter_to_lister' | 'lister_to_renter';

/** Shape returned by the calculate_booking_price DB function */
export interface PriceBreakdown {
  period: PricingPeriod;
  period_count: number;
  subtotal_cents: number;
  service_fee_cents: number;
  deposit_cents: number;
  total_cents: number;
}

/** Frontend-friendly listing card */
export interface ListingCardData {
  id: string;
  title: string;
  description: string;
  hire_type: HireType;
  location_suburb: string | null;
  location_city: string | null;
  location_region: string | null;
  price_cents: number;
  price_label: string; // e.g. "from $50/day"
  avg_rating: number | null;
  review_count: number;
  primary_image: string | null;
  lister_name: string;
  lister_avatar: string | null;
  instant_book: boolean;
  saved: boolean;
}

/** Search query params */
export interface SearchFilters {
  q?: string;
  category?: string;
  location?: string;
  lat?: number;
  lng?: number;
  radius?: number; // km
  from?: string; // ISO date
  to?: string; // ISO date
  price_min?: number;
  price_max?: number;
  hire_type?: HireType;
  sort?: 'relevance' | 'price_asc' | 'price_desc' | 'nearest' | 'newest' | 'rating';
  page?: number;
}

/** NZ regions */
export const NZ_REGIONS = [
  'Northland',
  'Auckland',
  'Waikato',
  'Bay of Plenty',
  'Gisborne',
  "Hawke's Bay",
  'Taranaki',
  'Manawatū-Whanganui',
  'Wellington',
  'Tasman',
  'Nelson',
  'Marlborough',
  'West Coast',
  'Canterbury',
  'Otago',
  'Southland',
] as const;

/** NZ map bounds (minLng, minLat, maxLng, maxLat) */
export const NZ_BOUNDS: [number, number, number, number] = [
  166.509144322, -46.641235447, 178.517093541, -34.4506617165,
];