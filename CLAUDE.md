# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

NZ Hire Marketplace — a production-ready hire/rental platform for New Zealand. People and businesses list items, services, and venues; renters search, book, and pay via Stripe Connect. Built on Next.js 14 (App Router), Supabase, and Stripe.

---

## Common Commands

```bash
npm run dev          # Start dev server at http://localhost:3000
npm run build        # Production build
npm run lint         # ESLint
npm run type-check   # TypeScript check (tsc --noEmit)
npm run test         # Vitest unit tests
npm run test:watch   # Vitest watch mode
npm run test:e2e     # Playwright E2E tests
npm run db:push      # Push Supabase migrations to remote DB
npm run db:types     # Regenerate src/types/database.ts from Supabase
npm run format       # Prettier format all source files
```

---

## Tech Stack Architecture

### Route Groups (App Router)

The app uses Next.js 14 route groups for layout composition:

| Route Group | Layout | Purpose |
|---|---|---|
| `(public)` | `Header + Footer` | Marketing pages, listing browse/detail |
| `(auth)` | Minimal | Login, signup, verify-email, reset-password |
| `(dashboard)` | `DashboardSidebar + Header` | Authenticated renter/lister views |
| `(booking)` | `Header` | Multi-step booking flow |
| `admin` | Admin sidebar | Platform admin panel |
| `api/*` | No shared layout | API routes |

### Data Layer

**Supabase** is the backend — PostgreSQL + PostGIS + Auth + Storage + Realtime.

- **`src/lib/supabase/client.ts`** — Browser singleton (TypeScript typed with `Database`)
- **`src/lib/supabase/server.ts`** — Server component client using `@supabase/ssr` cookie handling
- **`src/lib/supabase/admin.ts`** — Service role client for webhook/admin routes (never expose to client)
- **`src/types/database.ts`** — Auto-generated types from `npx supabase gen types`. Run `npm run db:types` after schema changes

Key database conventions:
- All IDs are `UUID` v4
- Timestamps use `TIMESTAMPTZ` (UTC stored, always convert to `Pacific/Auckland` for display)
- All monetary values are **`INTEGER` cents — never floats**
- RLS is enabled on all tables

### Authentication Flow

1. Supabase Auth (email/password + Google OAuth)
2. Middleware (`src/middleware.ts`) refreshes auth session on every request
3. Auth-protected paths: `/dashboard`, `/lister`, `/admin`, `/book`, `/messages`
4. First sign-up creates a `public.users` row via a PostgreSQL trigger (`handle_new_user()`)
5. Auth pages redirect authenticated users to `/dashboard`

### Payments (Stripe Connect Express)

Payment flow uses **manual capture** (authorize now, capture later on booking completion):

1. Renter submits booking → `POST /api/stripe/payment-intent` creates PaymentIntent with `capture_method: 'manual'`, `transfer_data.destination` = lister's Stripe account, `application_fee_amount` = platform fee
2. Funds are held (not captured) after card authorization
3. On booking completion → `POST /api/bookings/[id]/complete` → Stripe Transfer created → payout record scheduled
4. Webhooks in `POST /api/stripe/webhook` handle `payment_intent.succeeded`, `account.updated`, `transfer.paid`

Platform fee is read from `NEXT_PUBLIC_PLATFORM_FEE_PERCENT` env var (default 10%).

---

## Core Business Logic

### Booking State Machine

```
pending → confirmed → active → completed
         ↘ cancelled ↙
        disputed
```

State transitions are API routes in `src/app/api/bookings/[id]/`:
- `POST /confirm` — lister confirms → creates availability block, sends confirmation email
- `POST /cancel` — either party cancels → issues refund, releases block
- `POST /complete` — captures payment, creates payout, triggers review emails

### Pricing

Pricing is calculated by the `calculate_booking_price()` PostgreSQL function which:
1. Finds the best-value pricing rule (cheapest effective daily rate)
2. Computes period count
3. Adds 10% platform service fee + deposit

Client-side price calculation in `src/lib/utils/pricing.ts` mirrors the DB logic for instant feedback.

### Availability

`check_availability()` PostgreSQL function checks for overlapping confirmed bookings and blocked date ranges. Availability blocks are created on booking confirmation and released on cancellation.

### Reviews

Blind reveal pattern — both parties submit reviews, `try_publish_reviews()` auto-publishes when both submitted. Unpublished reviews auto-publish after 14 days via Supabase Edge Function cron.

---

## NZ-Specific Conventions

These are enforced throughout the codebase — do not change without good reason.

- **Currency**: All prices in NZD. Use `formatNZD(cents)` from `src/lib/utils/currency.ts` — never format manually
- **Date format**: `dd/MM/yyyy` via `formatNZDate()` from `src/lib/utils/dates.ts` (uses `date-fns` with `enNZ` locale)
- **Timezone**: `Pacific/Auckland` (NZ_TIMEZONE constant in `src/lib/utils/dates.ts`). All `Date` objects are UTC; display always formatted in NZ timezone
- **GST**: Prices displayed as GST-inclusive; rate = 15%
- **Map**: Default center `[-41.2865, 174.7762]` (Wellington); geocoder restricted to NZ bounds
- **Regions**: 16 NZ regions — used in listing location fields

---

## Design System

**Colors** are defined in `tailwind.config.ts` under `colors.brand` (teal) and `colors.accent` (amber). Brand primary is `#0A6E5C` (brand-500). Never use hardcoded hex values in components.

**Hire type badges** are color-coded: `item` = teal, `service` = blue, `venue` = violet — defined in `tailwind.config.ts` as `colors.type`.

**UI components** use shadcn/ui patterns (Radix UI primitives with `class-variance-authority`). Components live in `src/components/ui/` and `src/components/*/`.

---

## API Conventions

All API routes must:
1. Validate the Supabase session with `const { data: { user } } = await supabase.auth.getUser()`
2. Return 401 if no user, 403 if unauthorized
3. Use Zod schemas for input validation
4. Return `{ error: string }` on failure with appropriate HTTP status

Stripe webhook endpoint must verify the Stripe signature before processing.

---

## Environment Variables

Key variables that affect runtime behavior:

| Variable | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (safe to expose) |
| `SUPABASE_SERVICE_ROLE_KEY` | Service role key (server-only) |
| `NEXT_PUBLIC_PLATFORM_FEE_PERCENT` | Platform fee % (default: 10) |
| `STRIPE_SECRET_KEY` | Stripe secret key (server-only) |
| `STRIPE_WEBHOOK_SECRET` | Webhook signature verification |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Mapbox access token |
| `RESEND_API_KEY` | Resend email API key |
| `NEXT_PUBLIC_APP_URL` | Canonical URL (used in email links) |

---

## Testing Strategy

- **Unit tests** (`vitest`): Focus on `src/lib/utils/` calculations — `pricing.ts`, `currency.ts`, `dates.ts`
- **E2E tests** (`playwright`): Critical user journeys — signup → book → checkout, lister onboarding → listing → confirm booking
- Test money values in cents, dates in ISO string format

---

## File Naming Conventions

- Route pages: `page.tsx`
- Route layouts: `layout.tsx`
- Dynamic segments: `[id]`, `[bookingId]`
- API routes: `route.ts`
- Shared components: `UpperCamelCase.tsx`
- UI primitives: `kebab-case.tsx` (button, input, dialog...)
- Hooks: `camelCase.ts` (useUser, useListings...)
- Stores: `camelCase.ts` (searchStore, bookingStore...)

---

## Database Key Patterns

- **Locations**: Stored as PostGIS `GEOGRAPHY(POINT, 4326)` in `listings.location`; indexed with GIST
- **Full-text search**: `listings.search_vector` (TSVECTOR); auto-updated via trigger; GIN indexed
- **Availability**: `availability_blocks` table; `check_availability()` function for overlap queries
- **Payouts**: Not created until booking completion; `scheduled_for` = `NOW() + lister.payout_delay_days` (default 2)