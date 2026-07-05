-- Migration: Create listing-media storage bucket + RLS policies for listing_media table

-- 1. Create listing-media storage bucket (ONLY id, name, public columns)
INSERT INTO storage.buckets (id, name, public)
VALUES ('listing-media', 'listing-media', true)
ON CONFLICT (id) DO NOTHING;

-- 2. Update bucket settings (run these separately if bucket already existed)
UPDATE storage.buckets
SET public = true
WHERE id = 'listing-media';

-- 3. RLS policies for listing_media table
-- Allow public read of listing media
CREATE POLICY "listing_media_select_all" ON public.listing_media
  FOR SELECT USING (true);

-- Allow lister to INSERT listing media for their own listings
CREATE POLICY "listing_media_insert_own" ON public.listing_media
  FOR INSERT WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.listings l
      JOIN public.lister_profiles lp ON lp.id = l.lister_profile_id
      WHERE l.id = listing_media.listing_id AND lp.user_id = auth.uid()
    )
  );

-- Allow lister to DELETE listing media for their own listings
CREATE POLICY "listing_media_delete_own" ON public.listing_media
  FOR DELETE USING (
    EXISTS (
      SELECT 1 FROM public.listings l
      JOIN public.lister_profiles lp ON lp.id = l.lister_profile_id
      WHERE l.id = listing_media.listing_id AND lp.user_id = auth.uid()
    )
  );

-- 4. Storage object policies for listing-media bucket
-- Allow public read of listing-media objects
CREATE POLICY "listing_media_storage_public_read" ON storage.objects
  FOR SELECT USING (bucket_id = 'listing-media');

-- Allow authenticated users to upload to listing-media bucket
CREATE POLICY "listing_media_storage_upload" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'listing-media' AND auth.role() = 'authenticated'
  );

-- Allow owners to delete their own listing-media objects
-- Path format is: {listingId}/{filename}.{ext}
CREATE POLICY "listing_media_storage_delete_own" ON storage.objects
  FOR DELETE USING (
    bucket_id = 'listing-media' AND auth.uid()::text = (storage.foldername(name))[1]
  );