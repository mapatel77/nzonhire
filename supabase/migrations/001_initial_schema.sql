-- ============================================================
-- NZ OnHire Marketplace — Initial Schema
-- Version: 001 | Date: 2026-06-22
-- ============================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- ============================================================
-- USERS & IDENTITY
-- ============================================================

CREATE TABLE public.users (
  id              UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           TEXT UNIQUE NOT NULL,
  phone           TEXT,
  full_name       TEXT,
  avatar_url      TEXT,
  role            TEXT NOT NULL DEFAULT 'renter' CHECK (role IN ('renter','lister','both','admin')),
  identity_verified_at TIMESTAMPTZ,
  stripe_customer_id TEXT UNIQUE,
  is_suspended    BOOLEAN DEFAULT FALSE,
  suspended_at    TIMESTAMPTZ,
  suspended_reason TEXT,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.lister_profiles (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID UNIQUE NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  business_name       TEXT,
  nzbn                TEXT,
  bio                 TEXT,
  response_rate       NUMERIC(5,2) DEFAULT 0,
  avg_rating          NUMERIC(3,2) DEFAULT 0,
  total_reviews       INTEGER DEFAULT 0,
  stripe_account_id   TEXT UNIQUE,
  stripe_account_status TEXT DEFAULT 'pending' CHECK (stripe_account_status IN ('pending','active','restricted','disabled')),
  payout_delay_days   INTEGER DEFAULT 2,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- CATALOGUE
-- ============================================================

CREATE TABLE public.categories (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name        TEXT NOT NULL,
  slug        TEXT UNIQUE NOT NULL,
  description TEXT,
  icon_name   TEXT,
  parent_id   UUID REFERENCES public.categories(id),
  sort_order  INTEGER DEFAULT 0,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.listings (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lister_profile_id   UUID NOT NULL REFERENCES public.lister_profiles(id) ON DELETE CASCADE,
  category_id         UUID NOT NULL REFERENCES public.categories(id),
  title               TEXT NOT NULL,
  description         TEXT NOT NULL,
  hire_type           TEXT NOT NULL CHECK (hire_type IN ('item','service','venue')),
  status              TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','removed')),
  location            GEOGRAPHY(POINT, 4326),
  location_address    TEXT,
  location_suburb     TEXT,
  location_city       TEXT,
  location_region     TEXT,
  deposit_amount_cents INTEGER DEFAULT 0,
  min_age_required    INTEGER,
  instant_book        BOOLEAN DEFAULT FALSE,
  rules               TEXT,
  search_vector       TSVECTOR,
  view_count          INTEGER DEFAULT 0,
  save_count          INTEGER DEFAULT 0,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW()
);

-- Full-text search index
CREATE INDEX listings_search_idx ON public.listings USING GIN(search_vector);
CREATE INDEX listings_location_idx ON public.listings USING GIST(location);
CREATE INDEX listings_status_idx ON public.listings(status);
CREATE INDEX listings_category_idx ON public.listings(category_id);

-- Auto-update search vector
CREATE OR REPLACE FUNCTION listings_search_vector_update() RETURNS TRIGGER AS $$
BEGIN
  NEW.search_vector := to_tsvector('english',
    COALESCE(NEW.title,'') || ' ' ||
    COALESCE(NEW.description,'') || ' ' ||
    COALESCE(NEW.location_suburb,'') || ' ' ||
    COALESCE(NEW.location_city,'')
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER listings_search_update
  BEFORE INSERT OR UPDATE ON public.listings
  FOR EACH ROW EXECUTE FUNCTION listings_search_vector_update();

CREATE TABLE public.pricing_rules (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id      UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  period          TEXT NOT NULL CHECK (period IN ('hourly','daily','weekly')),
  amount_cents    INTEGER NOT NULL CHECK (amount_cents > 0),
  min_periods     INTEGER DEFAULT 1,
  max_periods     INTEGER,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.listing_media (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id      UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  storage_path    TEXT NOT NULL,
  media_type      TEXT DEFAULT 'image' CHECK (media_type IN ('image','video')),
  sort_order      INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.listing_attributes (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id  UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  key         TEXT NOT NULL,
  value       TEXT NOT NULL
);

-- ============================================================
-- AVAILABILITY
-- ============================================================

CREATE TABLE public.availability_blocks (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id  UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  starts_at   TIMESTAMPTZ NOT NULL,
  ends_at     TIMESTAMPTZ NOT NULL,
  block_type  TEXT NOT NULL DEFAULT 'open' CHECK (block_type IN ('open','blocked')),
  recurrence_rule TEXT,
  booking_id  UUID,
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_range CHECK (ends_at > starts_at)
);

CREATE INDEX availability_listing_idx ON public.availability_blocks(listing_id, starts_at, ends_at);

-- ============================================================
-- BOOKINGS
-- ============================================================

CREATE TABLE public.bookings (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  listing_id          UUID NOT NULL REFERENCES public.listings(id),
  renter_id           UUID NOT NULL REFERENCES public.users(id),
  lister_id           UUID NOT NULL REFERENCES public.users(id),
  starts_at           TIMESTAMPTZ NOT NULL,
  ends_at             TIMESTAMPTZ NOT NULL,
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','confirmed','active','completed','cancelled','disputed')),
  pricing_period      TEXT NOT NULL CHECK (pricing_period IN ('hourly','daily','weekly')),
  period_count        INTEGER NOT NULL,
  subtotal_cents      INTEGER NOT NULL,
  service_fee_cents   INTEGER NOT NULL,
  deposit_cents       INTEGER DEFAULT 0,
  total_cents         INTEGER NOT NULL,
  renter_message      TEXT,
  cancellation_reason TEXT,
  cancelled_by        UUID REFERENCES public.users(id),
  cancelled_at        TIMESTAMPTZ,
  confirmed_at        TIMESTAMPTZ,
  completed_at        TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW(),
  updated_at          TIMESTAMPTZ DEFAULT NOW(),
  CONSTRAINT valid_booking_range CHECK (ends_at > starts_at)
);

CREATE INDEX bookings_listing_idx ON public.bookings(listing_id);
CREATE INDEX bookings_renter_idx ON public.bookings(renter_id);
CREATE INDEX bookings_lister_idx ON public.bookings(lister_id);
CREATE INDEX bookings_status_idx ON public.bookings(status);

-- Prevent overlapping confirmed bookings
ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlap_bookings
  EXCLUDE USING gist (
    listing_id WITH =,
    tstzrange(starts_at, ends_at) WITH &&
  )
  WHERE (status IN ('confirmed','active'));

CREATE TABLE public.booking_extras (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id      UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  description     TEXT,
  amount_cents    INTEGER NOT NULL
);

-- ============================================================
-- PAYMENTS & PAYOUTS
-- ============================================================

CREATE TABLE public.payments (
  id                          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id                  UUID UNIQUE NOT NULL REFERENCES public.bookings(id),
  stripe_payment_intent_id    TEXT UNIQUE NOT NULL,
  stripe_charge_id            TEXT,
  amount_cents                INTEGER NOT NULL,
  currency                    TEXT DEFAULT 'nzd',
  status                      TEXT NOT NULL DEFAULT 'pending'
                                CHECK (status IN ('pending','held','captured','refunded','partially_refunded','failed')),
  captured_at                 TIMESTAMPTZ,
  refunded_at                 TIMESTAMPTZ,
  refunded_amount_cents       INTEGER DEFAULT 0,
  created_at                  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.payouts (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  lister_profile_id   UUID NOT NULL REFERENCES public.lister_profiles(id),
  booking_id          UUID UNIQUE NOT NULL REFERENCES public.bookings(id),
  stripe_transfer_id  TEXT UNIQUE,
  gross_cents         INTEGER NOT NULL,
  platform_fee_cents  INTEGER NOT NULL,
  net_cents           INTEGER NOT NULL,
  currency            TEXT DEFAULT 'nzd',
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','scheduled','paid','failed')),
  scheduled_for       TIMESTAMPTZ,
  paid_at             TIMESTAMPTZ,
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.disputes (
  id                      UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id              UUID UNIQUE NOT NULL REFERENCES public.bookings(id),
  raised_by_user_id       UUID NOT NULL REFERENCES public.users(id),
  reason                  TEXT NOT NULL,
  description             TEXT,
  evidence_urls           TEXT[],
  status                  TEXT NOT NULL DEFAULT 'open'
                            CHECK (status IN ('open','under_review','resolved','closed')),
  resolution              TEXT,
  resolution_amount_cents INTEGER DEFAULT 0,
  admin_note              TEXT,
  resolved_at             TIMESTAMPTZ,
  created_at              TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TRUST & COMMUNITY
-- ============================================================

CREATE TABLE public.reviews (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id      UUID NOT NULL REFERENCES public.bookings(id),
  reviewer_id     UUID NOT NULL REFERENCES public.users(id),
  reviewee_id     UUID NOT NULL REFERENCES public.users(id),
  listing_id      UUID NOT NULL REFERENCES public.listings(id),
  direction       TEXT NOT NULL CHECK (direction IN ('renter_to_lister','lister_to_renter')),
  rating          INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body            TEXT,
  is_published    BOOLEAN DEFAULT FALSE,
  published_at    TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(booking_id, direction)
);

CREATE INDEX reviews_listing_idx ON public.reviews(listing_id, is_published);
CREATE INDEX reviews_reviewee_idx ON public.reviews(reviewee_id, is_published);

CREATE TABLE public.messages (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  booking_id  UUID NOT NULL REFERENCES public.bookings(id) ON DELETE CASCADE,
  sender_id   UUID NOT NULL REFERENCES public.users(id),
  body        TEXT NOT NULL,
  attachments TEXT[],
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX messages_booking_idx ON public.messages(booking_id, created_at);

CREATE TABLE public.saved_listings (
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  listing_id  UUID NOT NULL REFERENCES public.listings(id) ON DELETE CASCADE,
  saved_at    TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (user_id, listing_id)
);

-- ============================================================
-- PLATFORM OPERATIONS
-- ============================================================

CREATE TABLE public.notifications (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,
  channel     TEXT NOT NULL CHECK (channel IN ('email','sms','push','in_app')),
  payload     JSONB,
  read_at     TIMESTAMPTZ,
  sent_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX notifications_user_idx ON public.notifications(user_id, created_at DESC);

CREATE TABLE public.moderation_flags (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  flagged_by_user_id  UUID NOT NULL REFERENCES public.users(id),
  target_type         TEXT NOT NULL CHECK (target_type IN ('listing','review','message','user')),
  target_id           UUID NOT NULL,
  reason              TEXT NOT NULL,
  description         TEXT,
  status              TEXT DEFAULT 'open' CHECK (status IN ('open','resolved','dismissed')),
  resolved_at         TIMESTAMPTZ,
  resolved_by         UUID REFERENCES public.users(id),
  created_at          TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE public.audit_log (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id    UUID REFERENCES public.users(id),
  action      TEXT NOT NULL,
  target_type TEXT,
  target_id   UUID,
  diff        JSONB,
  ip_address  INET,
  user_agent  TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lister_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.listing_media ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- Users: read own row, admins read all
CREATE POLICY "users_select_own" ON public.users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "users_update_own" ON public.users FOR UPDATE USING (auth.uid() = id);

-- Listings: public can read active listings; listers manage their own
CREATE POLICY "listings_select_active" ON public.listings FOR SELECT USING (
  status = 'active' OR lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid())
);
CREATE POLICY "listings_insert_own" ON public.listings FOR INSERT WITH CHECK (
  lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid())
);
CREATE POLICY "listings_update_own" ON public.listings FOR UPDATE USING (
  lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid())
);

-- Bookings: renter or lister can see their own
CREATE POLICY "bookings_select_parties" ON public.bookings FOR SELECT USING (
  renter_id = auth.uid() OR lister_id = auth.uid()
);
CREATE POLICY "bookings_insert_renter" ON public.bookings FOR INSERT WITH CHECK (
  renter_id = auth.uid()
);

-- Messages: parties to the booking
CREATE POLICY "messages_select" ON public.messages FOR SELECT USING (
  EXISTS (SELECT 1 FROM public.bookings WHERE id = booking_id AND (renter_id = auth.uid() OR lister_id = auth.uid()))
);
CREATE POLICY "messages_insert" ON public.messages FOR INSERT WITH CHECK (
  sender_id = auth.uid() AND EXISTS (
    SELECT 1 FROM public.bookings WHERE id = booking_id AND (renter_id = auth.uid() OR lister_id = auth.uid())
  )
);

-- Saved listings: own only
CREATE POLICY "saved_select_own" ON public.saved_listings FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "saved_insert_own" ON public.saved_listings FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "saved_delete_own" ON public.saved_listings FOR DELETE USING (user_id = auth.uid());

-- Notifications: own only
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (user_id = auth.uid());

-- Lister profiles: own only
CREATE POLICY "lister_profiles_select_own" ON public.lister_profiles FOR SELECT USING (
  user_id = auth.uid() OR EXISTS (
    SELECT 1 FROM public.users WHERE id = auth.uid() AND role = 'admin'
  )
);
CREATE POLICY "lister_profiles_insert_own" ON public.lister_profiles FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "lister_profiles_update_own" ON public.lister_profiles FOR UPDATE USING (user_id = auth.uid());

-- ============================================================
-- SEED: CATEGORIES
-- ============================================================

INSERT INTO public.categories (name, slug, icon_name, sort_order) VALUES
  ('Tools & Equipment', 'tools-equipment', 'tool', 1),
  ('Vehicles & Transport', 'vehicles-transport', 'car', 2),
  ('Events & Party', 'events-party', 'confetti', 3),
  ('Outdoor & Adventure', 'outdoor-adventure', 'mountain', 4),
  ('Construction', 'construction', 'crane', 5),
  ('Film & Photography', 'film-photography', 'camera', 6),
  ('Venues & Spaces', 'venues-spaces', 'building', 7),
  ('Services & Professionals', 'services-professionals', 'briefcase', 8),
  ('Home & Garden', 'home-garden', 'home', 9),
  ('Electronics & Tech', 'electronics-tech', 'cpu', 10);

-- Sub-categories for Tools
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Power Tools', 'power-tools', 'drill', id, 1 FROM public.categories WHERE slug = 'tools-equipment';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Trailers', 'trailers', 'truck', id, 2 FROM public.categories WHERE slug = 'tools-equipment';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Scaffolding', 'scaffolding', 'layout', id, 3 FROM public.categories WHERE slug = 'tools-equipment';

-- Sub-categories for Film & Photography
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Cameras', 'cameras', 'camera', id, 1 FROM public.categories WHERE slug = 'film-photography';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Lighting', 'lighting', 'sun', id, 2 FROM public.categories WHERE slug = 'film-photography';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Audio', 'audio', 'headphones', id, 3 FROM public.categories WHERE slug = 'film-photography';

-- Sub-categories for Venues
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Event Venues', 'event-venues', 'building', id, 1 FROM public.categories WHERE slug = 'venues-spaces';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Meeting Rooms', 'meeting-rooms', 'layout', id, 2 FROM public.categories WHERE slug = 'venues-spaces';
INSERT INTO public.categories (name, slug, icon_name, parent_id, sort_order)
SELECT 'Accommodation', 'accommodation', 'home', id, 3 FROM public.categories WHERE slug = 'venues-spaces';