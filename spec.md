# Claude Code Prompt: NZ Hire Marketplace — Full Stack Build

> **How to use:** Open your project folder in terminal, run `claude` to start Claude Code, then paste this prompt. Claude Code will scaffold the entire project, create all files, install dependencies, and run database migrations.

---

## MASTER PROMPT

You are building **a production-ready hire marketplace for New Zealand** — a platform where people and businesses can list items, services, and venues for hire, and renters can discover, book, and pay for them. The platform is inspired by nz.onhire.onl ("Hire Anything, Anyone, Any Place in New Zealand") and competes with Sharehub NZ and TradeMe in the hire/rental vertical.

Build the complete full-stack application using the tech stack, data model, and feature spec below. Work top-to-bottom through each phase. After completing each phase, run the relevant tests and confirm they pass before moving on.

---

## TECH STACK

| Layer | Technology |
|---|---|
| Framework | Next.js 14 (App Router, TypeScript) |
| Database | Supabase (PostgreSQL + PostGIS + Realtime + Storage) |
| Auth | Supabase Auth (email/password + Google OAuth) |
| Payments | Stripe (Connect Express + PaymentIntents + webhooks) |
| Search | Postgres full-text search (tsvector) — no external service needed for MVP |
| Maps | Mapbox GL JS (radius search + listing map view) |
| Email | Resend (transactional email) |
| Styling | Tailwind CSS + shadcn/ui |
| State | Zustand (client) + React Query / SWR (server state) |
| File uploads | Supabase Storage with signed URLs |
| Background jobs | Supabase Edge Functions (scheduled) |
| Hosting | Vercel (frontend + API routes) |
| CI | GitHub Actions |

---

## PHASE 1 — Project scaffold and environment

### 1.1 Initialise the project

```bash
npx create-next-app@latest nz-hire-marketplace \
  --typescript --tailwind --eslint --app --src-dir --import-alias "@/*"
cd nz-hire-marketplace
npx shadcn-ui@latest init
```

Install all dependencies:

```bash
npm install @supabase/supabase-js @supabase/ssr \
  stripe @stripe/stripe-js @stripe/react-stripe-js \
  mapbox-gl @mapbox/mapbox-gl-geocoder \
  resend \
  zustand swr \
  react-hook-form @hookform/resolvers zod \
  date-fns react-day-picker \
  lucide-react \
  @radix-ui/react-dialog @radix-ui/react-select @radix-ui/react-tabs \
  react-dropzone \
  clsx tailwind-merge \
  next-seo
```

Install dev dependencies:

```bash
npm install -D @types/mapbox-gl vitest @testing-library/react \
  @testing-library/jest-dom playwright supabase
```

### 1.2 Environment variables

Create `.env.local` with this structure (leave values as placeholders — I will fill them):

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_supabase_service_role_key

# Stripe
NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_xxx
STRIPE_SECRET_KEY=sk_test_xxx
STRIPE_WEBHOOK_SECRET=whsec_xxx
STRIPE_PLATFORM_ACCOUNT_ID=acct_xxx

# Mapbox
NEXT_PUBLIC_MAPBOX_TOKEN=pk.eyJ1xxx

# Resend
RESEND_API_KEY=re_xxx
RESEND_FROM_EMAIL=noreply@yourdomain.co.nz

# App
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_PLATFORM_FEE_PERCENT=10
NEXT_PUBLIC_MAPBOX_NZ_BOUNDS=166.509144322,-46.641235447,178.517093541,-34.4506617165
```

Also create `.env.example` as a copy with empty values for version control.

---

## PHASE 2 — Database schema

### 2.1 Supabase migration files

Create `supabase/migrations/001_initial_schema.sql`:

```sql
-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";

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

-- Auto-publish reviews after both submitted or 14-day window
CREATE OR REPLACE FUNCTION try_publish_reviews(p_booking_id UUID) RETURNS VOID AS $$
DECLARE
  renter_review UUID;
  lister_review UUID;
BEGIN
  SELECT id INTO renter_review FROM public.reviews WHERE booking_id = p_booking_id AND direction = 'renter_to_lister';
  SELECT id INTO lister_review FROM public.reviews WHERE booking_id = p_booking_id AND direction = 'lister_to_renter';
  IF renter_review IS NOT NULL AND lister_review IS NOT NULL THEN
    UPDATE public.reviews SET is_published = TRUE, published_at = NOW()
    WHERE booking_id = p_booking_id AND is_published = FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql;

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
CREATE POLICY "listings_select_active" ON public.listings FOR SELECT USING (status = 'active' OR lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid()));
CREATE POLICY "listings_insert_own" ON public.listings FOR INSERT WITH CHECK (lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid()));
CREATE POLICY "listings_update_own" ON public.listings FOR UPDATE USING (lister_profile_id IN (SELECT id FROM public.lister_profiles WHERE user_id = auth.uid()));

-- Bookings: renter or lister can see their own
CREATE POLICY "bookings_select_parties" ON public.bookings FOR SELECT USING (renter_id = auth.uid() OR lister_id = auth.uid());
CREATE POLICY "bookings_insert_renter" ON public.bookings FOR INSERT WITH CHECK (renter_id = auth.uid());

-- Messages: parties to the booking
CREATE POLICY "messages_select" ON public.messages FOR SELECT USING (EXISTS (SELECT 1 FROM public.bookings WHERE id = booking_id AND (renter_id = auth.uid() OR lister_id = auth.uid())));
CREATE POLICY "messages_insert" ON public.messages FOR INSERT WITH CHECK (sender_id = auth.uid() AND EXISTS (SELECT 1 FROM public.bookings WHERE id = booking_id AND (renter_id = auth.uid() OR lister_id = auth.uid())));

-- Saved listings: own only
CREATE POLICY "saved_select_own" ON public.saved_listings FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "saved_insert_own" ON public.saved_listings FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "saved_delete_own" ON public.saved_listings FOR DELETE USING (user_id = auth.uid());

-- Notifications: own only
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT USING (user_id = auth.uid());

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
```

Create `supabase/migrations/002_functions.sql` with helper database functions:

```sql
-- Check listing availability for a date range
CREATE OR REPLACE FUNCTION check_availability(
  p_listing_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ
) RETURNS BOOLEAN AS $$
BEGIN
  -- Check no confirmed booking overlaps
  IF EXISTS (
    SELECT 1 FROM public.bookings
    WHERE listing_id = p_listing_id
    AND status IN ('confirmed', 'active')
    AND starts_at < p_ends_at
    AND ends_at > p_starts_at
  ) THEN RETURN FALSE; END IF;

  -- Check no blocked availability block overlaps
  IF EXISTS (
    SELECT 1 FROM public.availability_blocks
    WHERE listing_id = p_listing_id
    AND block_type = 'blocked'
    AND starts_at < p_ends_at
    AND ends_at > p_starts_at
  ) THEN RETURN FALSE; END IF;

  RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Calculate booking price
CREATE OR REPLACE FUNCTION calculate_booking_price(
  p_listing_id UUID,
  p_starts_at TIMESTAMPTZ,
  p_ends_at TIMESTAMPTZ
) RETURNS TABLE(period TEXT, period_count INTEGER, subtotal_cents INTEGER, service_fee_cents INTEGER, deposit_cents INTEGER, total_cents INTEGER) AS $$
DECLARE
  v_hours NUMERIC;
  v_days NUMERIC;
  v_weeks NUMERIC;
  v_best_period TEXT;
  v_period_count INTEGER;
  v_rate INTEGER;
  v_subtotal INTEGER;
  v_fee INTEGER;
  v_deposit INTEGER;
  v_fee_pct NUMERIC := 0.10;
BEGIN
  v_hours := EXTRACT(EPOCH FROM (p_ends_at - p_starts_at)) / 3600;
  v_days  := v_hours / 24;
  v_weeks := v_days / 7;

  -- Pick best-value pricing rule
  SELECT pr.period, pr.amount_cents INTO v_best_period, v_rate
  FROM public.pricing_rules pr
  WHERE pr.listing_id = p_listing_id
  ORDER BY
    CASE pr.period
      WHEN 'weekly' THEN pr.amount_cents / 7.0
      WHEN 'daily'  THEN pr.amount_cents / 1.0
      WHEN 'hourly' THEN pr.amount_cents * 24.0
    END
  LIMIT 1;

  IF v_best_period = 'weekly' THEN
    v_period_count := CEIL(v_weeks);
  ELSIF v_best_period = 'daily' THEN
    v_period_count := CEIL(v_days);
  ELSE
    v_period_count := CEIL(v_hours);
  END IF;

  v_subtotal := v_rate * v_period_count;
  v_fee := ROUND(v_subtotal * v_fee_pct);
  SELECT l.deposit_amount_cents INTO v_deposit FROM public.listings l WHERE l.id = p_listing_id;

  RETURN QUERY SELECT v_best_period, v_period_count, v_subtotal, v_fee, v_deposit, (v_subtotal + v_fee + v_deposit);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Recalculate lister avg rating (run nightly or on review publish)
CREATE OR REPLACE FUNCTION refresh_lister_rating(p_lister_profile_id UUID) RETURNS VOID AS $$
BEGIN
  UPDATE public.lister_profiles SET
    avg_rating = COALESCE((
      SELECT AVG(r.rating)::NUMERIC(3,2)
      FROM public.reviews r
      JOIN public.listings l ON r.listing_id = l.id
      WHERE l.lister_profile_id = p_lister_profile_id
      AND r.direction = 'renter_to_lister'
      AND r.is_published = TRUE
    ), 0),
    total_reviews = COALESCE((
      SELECT COUNT(*)
      FROM public.reviews r
      JOIN public.listings l ON r.listing_id = l.id
      WHERE l.lister_profile_id = p_lister_profile_id
      AND r.direction = 'renter_to_lister'
      AND r.is_published = TRUE
    ), 0),
    updated_at = NOW()
  WHERE id = p_lister_profile_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
```

Run migrations:

```bash
npx supabase init
npx supabase db push
```

---

## PHASE 3 — Project structure

Create this exact folder structure under `src/`:

```
src/
├── app/
│   ├── (public)/
│   │   ├── page.tsx                    # Homepage
│   │   ├── listings/
│   │   │   ├── page.tsx                # Search/browse
│   │   │   └── [id]/
│   │   │       └── page.tsx            # Listing detail
│   │   ├── categories/
│   │   │   └── [slug]/page.tsx         # Category browse
│   │   └── layout.tsx
│   ├── (auth)/
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx
│   │   ├── verify-email/page.tsx
│   │   └── layout.tsx
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   │   ├── page.tsx                # Renter dashboard
│   │   │   ├── bookings/page.tsx
│   │   │   ├── saved/page.tsx
│   │   │   └── profile/page.tsx
│   │   ├── lister/
│   │   │   ├── page.tsx                # Lister dashboard
│   │   │   ├── listings/
│   │   │   │   ├── page.tsx
│   │   │   │   ├── new/page.tsx
│   │   │   │   └── [id]/edit/page.tsx
│   │   │   ├── bookings/page.tsx
│   │   │   ├── calendar/page.tsx
│   │   │   ├── earnings/page.tsx
│   │   │   └── onboarding/page.tsx     # Stripe Connect onboarding
│   │   ├── messages/
│   │   │   ├── page.tsx
│   │   │   └── [bookingId]/page.tsx
│   │   └── layout.tsx
│   ├── (booking)/
│   │   ├── book/[listingId]/page.tsx   # Booking flow
│   │   ├── checkout/page.tsx
│   │   ├── booking/[id]/page.tsx       # Booking detail/status
│   │   └── layout.tsx
│   ├── admin/
│   │   ├── page.tsx
│   │   ├── users/page.tsx
│   │   ├── disputes/page.tsx
│   │   ├── listings/page.tsx
│   │   └── payouts/page.tsx
│   ├── api/
│   │   ├── stripe/
│   │   │   ├── webhook/route.ts        # Stripe webhook handler
│   │   │   ├── connect/route.ts        # Create Connect account
│   │   │   ├── payment-intent/route.ts # Create PaymentIntent
│   │   │   └── payout/route.ts         # Trigger payout
│   │   ├── bookings/
│   │   │   ├── route.ts
│   │   │   └── [id]/
│   │   │       ├── confirm/route.ts
│   │   │       ├── cancel/route.ts
│   │   │       └── complete/route.ts
│   │   ├── listings/
│   │   │   └── [id]/availability/route.ts
│   │   ├── reviews/route.ts
│   │   ├── disputes/route.ts
│   │   └── uploads/route.ts
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                             # shadcn/ui primitives
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   ├── MobileNav.tsx
│   │   └── DashboardSidebar.tsx
│   ├── listings/
│   │   ├── ListingCard.tsx
│   │   ├── ListingGrid.tsx
│   │   ├── ListingMap.tsx
│   │   ├── ListingGallery.tsx
│   │   ├── ListingForm.tsx             # Create/edit listing
│   │   ├── PricingWidget.tsx           # Date picker + price calc
│   │   └── AvailabilityCalendar.tsx
│   ├── search/
│   │   ├── SearchBar.tsx
│   │   ├── FilterPanel.tsx
│   │   └── SearchResults.tsx
│   ├── booking/
│   │   ├── BookingForm.tsx
│   │   ├── BookingCard.tsx
│   │   ├── BookingTimeline.tsx
│   │   └── BookingSummary.tsx
│   ├── payments/
│   │   ├── StripeCheckout.tsx
│   │   └── PaymentStatus.tsx
│   ├── reviews/
│   │   ├── ReviewCard.tsx
│   │   ├── ReviewForm.tsx
│   │   └── StarRating.tsx
│   ├── messages/
│   │   ├── MessageThread.tsx
│   │   └── MessageInput.tsx
│   └── shared/
│       ├── Avatar.tsx
│       ├── Badge.tsx
│       ├── VerifiedBadge.tsx
│       ├── LocationSearch.tsx
│       ├── ImageUpload.tsx
│       └── EmptyState.tsx
├── lib/
│   ├── supabase/
│   │   ├── client.ts                   # Browser client
│   │   ├── server.ts                   # Server client (cookies)
│   │   └── admin.ts                    # Service role client
│   ├── stripe/
│   │   ├── client.ts
│   │   └── webhooks.ts
│   ├── resend/
│   │   ├── client.ts
│   │   └── templates/
│   │       ├── booking-confirmed.tsx
│   │       ├── booking-request.tsx
│   │       ├── review-request.tsx
│   │       └── payout-sent.tsx
│   └── utils/
│       ├── currency.ts                 # NZD formatting, cents helpers
│       ├── dates.ts                    # date-fns helpers
│       ├── pricing.ts                  # Period calculation logic
│       └── maps.ts                     # Mapbox helpers
├── hooks/
│   ├── useUser.ts
│   ├── useListings.ts
│   ├── useBookings.ts
│   ├── useMessages.ts
│   └── useRealtime.ts
├── stores/
│   ├── searchStore.ts                  # Zustand: search filters
│   └── bookingStore.ts                 # Zustand: booking in progress
└── types/
    ├── database.ts                     # Auto-generated from Supabase
    └── index.ts                        # App-specific types
```

---

## PHASE 4 — Core implementation

Implement every file in the structure above. For each file, follow these requirements precisely:

### 4.1 Supabase clients

`src/lib/supabase/client.ts` — singleton browser client with TypeScript types.
`src/lib/supabase/server.ts` — server client using `@supabase/ssr` with cookie handling for App Router.
`src/lib/supabase/admin.ts` — service role client for webhook handlers and admin routes only.

### 4.2 Authentication

- Supabase Auth with email/password and Google OAuth
- Middleware at `src/middleware.ts` — protect all `/dashboard`, `/lister`, `/admin`, `/book`, `/messages` routes
- On first sign-up, create a `public.users` row via database trigger
- Email verification required before booking or listing

Database trigger for user creation:
```sql
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (NEW.id, NEW.email, NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'avatar_url');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
```

### 4.3 Homepage (`app/(public)/page.tsx`)

Build a homepage that closely replicates the nz.onhire.onl layout and feel:

- **Hero section**: Full-width with bold headline "Hire Anything, Anyone, Any Place in New Zealand", subtitle, and prominent search bar with location autocomplete (Mapbox Geocoding API restricted to NZ bounds) and date pickers
- **Category grid**: 10 category cards with icons, names, and listing count badges. Clicking navigates to `/listings?category=slug`
- **How it works**: 3-step explainer (Search → Book → Hire) with icons
- **Featured listings**: 8 active listings from the database, displayed in a responsive card grid
- **Trust signals**: Stats bar (verified users, listings, 5-star reviews) + platform guarantees (secure payments, verified IDs, dispute protection)
- **Lister CTA**: "List your gear and earn" section with link to lister onboarding
- **Footer**: Links, NZ business info, GST note

### 4.4 Listing card (`components/listings/ListingCard.tsx`)

Each card shows:
- Primary image (with fallback placeholder)
- Category badge
- Title (truncated to 2 lines)
- Location suburb + city
- Star rating + review count
- Hire type badge (Item / Service / Venue)
- Starting price (best daily rate) formatted as `from $X/day`
- Save/heart button (toggled, requires auth)
- Lister avatar + name

### 4.5 Search & browse (`app/(public)/listings/page.tsx`)

- URL-driven filters: `?q=&category=&location=&lat=&lng=&radius=&from=&to=&price_min=&price_max=&hire_type=&sort=`
- Left panel: filter controls (collapsible on mobile)
- Right: toggle between grid view and map view
- Map view: Mapbox GL with listing markers; clicking a marker highlights the card
- Radius search using PostGIS `ST_DWithin` — default 50km
- Pagination: 24 listings per page, infinite scroll on mobile
- Sort options: Relevance, Price (low-high), Price (high-low), Nearest, Top rated, Newest

### 4.6 Listing detail (`app/(public)/listings/[id]/page.tsx`)

- Image gallery (lightbox on click)
- Title, category, location with map embed
- Lister profile card: avatar, name, member since, response rate, avg rating, review count, verified badge
- Description with "show more" toggle
- Pricing table: all periods (hourly/daily/weekly)
- **PricingWidget**: date/time picker for start and end, real-time price calculation calling `calculate_booking_price()`, shows period count, subtotal, service fee, deposit, and total. "Book now" or "Request to book" CTA.
- Availability calendar: grayed-out dates that are blocked
- Reviews section: paginated, with aggregate star breakdown
- Report listing link

### 4.7 Booking flow

**Step 1** `/book/[listingId]`: Confirm dates, add message to lister, review pricing summary. Validate availability via API before proceeding.

**Step 2** `/checkout`: Stripe Checkout embedded with `@stripe/react-stripe-js`. Display order summary. On success, redirect to `/booking/[id]?status=confirmed`.

API route `POST /api/stripe/payment-intent`:
- Create Stripe Customer if not exists, store `stripe_customer_id` on user
- Create PaymentIntent with `capture_method: 'manual'` (authorise only — capture on completion)
- Set `application_fee_amount` for platform fee
- Set `transfer_data.destination` to lister's Stripe Connect account
- Return `client_secret`

### 4.8 Stripe webhook (`api/stripe/webhook/route.ts`)

Handle these events:
- `payment_intent.succeeded` → update payment status to `held`
- `payment_intent.payment_failed` → update booking status to `cancelled`
- `charge.refunded` → update payment status to `refunded`
- `account.updated` → update `stripe_account_status` on lister profile
- `transfer.paid` → update payout status to `paid`, set `paid_at`

All webhook handlers must verify the Stripe signature before processing.

### 4.9 Booking state machine (`api/bookings/[id]/`)

Implement state transitions as API routes with proper auth checks:

- `POST /confirm` (lister only) → `pending → confirmed`; create availability block; send confirmation email to renter
- `POST /cancel` (either party) → `* → cancelled`; issue refund per policy; release availability block
- `POST /complete` (system or lister) → `confirmed/active → completed`; capture PaymentIntent; create payout record scheduled for `payout_delay_days` days; trigger review request emails

### 4.10 Lister onboarding (`lister/onboarding/page.tsx`)

Multi-step form:
1. Business details (name, NZBN optional, bio)
2. Stripe Connect Express onboarding — call `POST /api/stripe/connect` to create account, redirect to Stripe hosted onboarding, handle `return_url` and `refresh_url`
3. Payout bank account (handled by Stripe)
4. Confirmation

### 4.11 Listing form (`components/listings/ListingForm.tsx`)

Multi-step create/edit form:
1. **Basics**: Title, description, hire type, category
2. **Photos**: Drag-and-drop upload (max 10 images, 10MB each) to Supabase Storage bucket `listing-media`; reorder via drag; set primary photo
3. **Pricing**: Add hourly/daily/weekly rates; set minimum hire duration; set deposit amount
4. **Location**: Mapbox Geocoder for address search; drag pin to adjust; select pickup/dropoff options
5. **Availability**: Set default open hours/days; block specific dates
6. **Extras & rules**: Delivery option (price), damage waiver, hire rules text
7. **Review & publish**

### 4.12 Messaging (`components/messages/MessageThread.tsx`)

- Real-time via Supabase Realtime — subscribe to `messages` channel filtered by `booking_id`
- Optimistic updates on send
- Mark as read on view
- File attachment support (images to Supabase Storage)
- Show booking summary banner at top of thread

### 4.13 Reviews (`components/reviews/ReviewForm.tsx`)

- Triggered by email link 24h after booking completion
- Collect: 1-5 star rating + written review (min 20 chars)
- Submit to `POST /api/reviews`
- Blind reveal: `try_publish_reviews()` called on each submission
- Auto-publish unpublished reviews after 14 days via Edge Function

### 4.14 Admin panel (`app/admin/`)

Protect all admin routes with role check (`users.role = 'admin'`). Build:
- Dashboard: live stats (active listings, bookings today, GMV this month, open disputes)
- User table: search, view profile, verify identity, suspend, unsuspend
- Dispute queue: list open disputes with booking details; resolve with refund amount; add admin note
- Moderation flags: list flags by type; view flagged content; dismiss or action
- Listings: search all listings; pause or remove any listing

### 4.15 Notifications

Notification service in `lib/resend/`:

```typescript
// Send email via Resend with React Email templates
// Trigger points:
// - booking.created → lister: "New booking request"
// - booking.confirmed → renter: "Your booking is confirmed"
// - booking.cancelled → both parties
// - booking.completed → both parties + review request
// - payout.paid → lister: "Your payout of $X has been sent"
// - dispute.opened → both parties + admin
// - review.published → reviewee: "You have a new review"
```

---

## PHASE 5 — UI design system

Apply these design decisions consistently:

**Colour palette:**
- Primary: `#0A6E5C` (NZ teal/green — nature, trust)
- Primary dark: `#064F43`
- Accent: `#F5A623` (amber — warmth, CTA)
- Neutral: Tailwind slate scale
- Success: `#16A34A`
- Danger: `#DC2626`

**Typography:**
- Font: Inter (via `next/font`)
- Heading scale: 3xl/2xl/xl/lg, weight 700/600
- Body: base, weight 400, line-height 1.6

**Components:**
- Cards: white bg, 1px border `slate-200`, `rounded-xl`, shadow-sm on hover
- Buttons: primary = teal bg white text; secondary = white bg teal border; ghost = transparent
- Inputs: `rounded-lg`, focus ring teal, 44px min height for touch
- Badges: pill shape, hire_type colours (item=teal, service=blue, venue=purple)
- Star ratings: filled amber stars

**Responsive breakpoints:** Mobile-first. Stack all columns on mobile. 2-col grid at `sm`, 3-col at `lg`, 4-col at `xl`.

**Accessibility:** All interactive elements keyboard navigable. ARIA labels on icon buttons. Colour contrast AA minimum.

---

## PHASE 6 — NZ-specific requirements

Implement these NZ/AU-specific details throughout:

- **Currency**: All prices in NZD. Format as `$X,XXX.XX` using `Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' })`
- **GST**: Display prices GST-inclusive with a note "incl. GST" on checkout. GST rate = 15%.
- **Location**: Default map centre `[-41.2865, 174.7762]` (Wellington). Restrict geocoder to NZ bounds.
- **Regions**: Dropdown of NZ regions (Northland, Auckland, Waikato, Bay of Plenty, Gisborne, Hawke's Bay, Taranaki, Manawatū-Whanganui, Wellington, Tasman, Nelson, Marlborough, West Coast, Canterbury, Otago, Southland)
- **Date format**: `dd/MM/yyyy` in all displays
- **Time zone**: Default `Pacific/Auckland` for all datetime calculations
- **Business compliance**: Privacy Act 2020 compliance notice in footer; Terms of Service and Privacy Policy placeholder pages

---

## PHASE 7 — Testing

### Unit tests (Vitest)

Write tests for:
- `lib/utils/pricing.ts` — `calculatePrice()` for all period types
- `lib/utils/currency.ts` — NZD formatting
- `lib/utils/dates.ts` — timezone-aware date helpers
- API route: `check_availability` database function (seed test data)

### Integration tests (Playwright)

Write E2E tests for the critical path:
1. Sign up as renter → browse listings → book a listing → checkout flow
2. Sign up as lister → create listing → set availability → confirm a booking request
3. Complete a booking → review submission → payout triggered

### Run tests:

```bash
npx vitest run
npx playwright test
```

---

## PHASE 8 — Deployment prep

### Vercel configuration

Create `vercel.json`:
```json
{
  "framework": "nextjs",
  "regions": ["syd1"],
  "env": {
    "NEXT_PUBLIC_APP_URL": "https://yourdomain.co.nz"
  }
}
```

Use `syd1` (Sydney) region for lowest latency from NZ.

### GitHub Actions CI (`/.github/workflows/ci.yml`)

```yaml
name: CI
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: '20' }
      - run: npm ci
      - run: npm run lint
      - run: npm run type-check
      - run: npx vitest run
```

### Supabase Edge Functions for scheduled jobs

Create `supabase/functions/publish-reviews/index.ts`:
- Runs daily via cron
- Finds unpublished reviews older than 14 days where booking is completed
- Publishes them and calls `refresh_lister_rating()`

Create `supabase/functions/process-payouts/index.ts`:
- Runs daily
- Finds payouts with `status = 'scheduled'` and `scheduled_for <= NOW()`
- Creates Stripe Transfers to lister accounts
- Updates payout status to `paid`

---

## COMPLETION CHECKLIST

After building, confirm all of the following work end-to-end:

- [ ] User can sign up, verify email, and log in
- [ ] Lister can complete Stripe Connect onboarding
- [ ] Lister can create a listing with photos, pricing, and availability
- [ ] Listing appears in search results and on the map
- [ ] Renter can search by keyword, category, location, and date range
- [ ] Renter can book an instant-book listing and pay via Stripe
- [ ] Lister can confirm a request-to-book booking
- [ ] Both parties receive email notifications at each stage
- [ ] In-app messaging works in real-time
- [ ] Booking completion triggers PaymentIntent capture and payout scheduling
- [ ] Both parties can leave reviews; blind reveal works correctly
- [ ] Dispute can be raised and resolved by admin
- [ ] Admin panel shows live stats and can manage users and listings
- [ ] All prices display in NZD GST-inclusive
- [ ] App is fully responsive on mobile
- [ ] All Stripe webhook events are handled idempotently
- [ ] RLS policies prevent cross-user data access
- [ ] Vitest and Playwright test suites pass

---

## NOTES FOR CLAUDE CODE

- Work through phases sequentially. Don't skip ahead.
- After each phase, run `npm run build` to check for TypeScript errors.
- When creating Supabase queries, always use the typed client (`Database` types from `types/database.ts`, which you should generate with `npx supabase gen types typescript --local > src/types/database.ts`).
- Stripe amounts are always in cents (integer). Never use floats for money.
- All API routes must validate the authenticated user from Supabase session before operating on data.
- Use `zod` schemas for all form validation and API input validation.
- Keep the `NEXT_PUBLIC_PLATFORM_FEE_PERCENT` env var as the source of truth for the platform fee — ne
- ver hardcode 10%.
- When in doubt about a design decision, match the NZ OnHire (nz.onhire.onl) visual style: clean, modern, minimal, mobile-first.