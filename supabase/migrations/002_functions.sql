-- ============================================================
-- NZ OnHire Marketplace — Helper Database Functions
-- Version: 002 | Date: 2026-06-22
-- ============================================================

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
) RETURNS TABLE(
  period TEXT,
  period_count INTEGER,
  subtotal_cents INTEGER,
  service_fee_cents INTEGER,
  deposit_cents INTEGER,
  total_cents INTEGER
) AS $$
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
    v_period_count := GREATEST(1, CEIL(v_weeks));
  ELSIF v_best_period = 'daily' THEN
    v_period_count := GREATEST(1, CEIL(v_days));
  ELSE
    v_period_count := GREATEST(1, CEIL(v_hours));
  END IF;

  v_subtotal := v_rate * v_period_count;
  v_fee := ROUND(v_subtotal * v_fee_pct);
  SELECT COALESCE(l.deposit_amount_cents, 0) INTO v_deposit FROM public.listings l WHERE l.id = p_listing_id;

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

-- Auto-publish reviews after both submitted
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================
-- AUTH TRIGGER: Auto-create public.users row
-- ============================================================
CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();