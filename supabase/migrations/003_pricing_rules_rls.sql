-- Migration: Add RLS policies for pricing_rules table
-- pricing_rules has RLS enabled but no policies, blocking all access.

-- Allow anyone to SELECT pricing rules (needed for listing display and edit page)
CREATE POLICY "pricing_rules_select_all" ON public.pricing_rules
  FOR SELECT USING (true);

-- Allow lister to INSERT pricing rules for their own listings
-- Check via listing -> lister_profile -> user_id matches auth.uid()
CREATE POLICY "pricing_rules_insert_own" ON public.pricing_rules
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      JOIN public.lister_profiles lp ON lp.id = l.lister_profile_id
      WHERE l.id = pricing_rules.listing_id AND lp.user_id = auth.uid()
    )
  );

-- Allow lister to UPDATE pricing rules for their own listings
CREATE POLICY "pricing_rules_update_own" ON public.pricing_rules
  FOR UPDATE USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      JOIN public.lister_profiles lp ON lp.id = l.lister_profile_id
      WHERE l.id = pricing_rules.listing_id AND lp.user_id = auth.uid()
    )
  );

-- Allow lister to DELETE pricing rules for their own listings
CREATE POLICY "pricing_rules_delete_own" ON public.pricing_rules
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      JOIN public.lister_profiles lp ON lp.id = l.lister_profile_id
      WHERE l.id = pricing_rules.listing_id AND lp.user_id = auth.uid()
    )
  );