-- Migration: Add pricing columns directly to listings table
-- Removes need to join to pricing_rules for edit/display

ALTER TABLE public.listings
  ADD COLUMN hourly_rate_cents integer DEFAULT 0,
  ADD COLUMN daily_rate_cents integer DEFAULT 0,
  ADD COLUMN weekly_rate_cents integer DEFAULT 0;