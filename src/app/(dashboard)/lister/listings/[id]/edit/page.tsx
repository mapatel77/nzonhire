'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Trash2, Loader2, Plus } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';

interface ListingMedia {
  id: string;
  storage_path: string;
  media_type: string;
  sort_order: number;
}

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();

  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [media, setMedia] = useState<ListingMedia[]>([]);
  const [newImages, setNewImages] = useState<File[]>([]);
  const [newImagePreviews, setNewImagePreviews] = useState<string[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    rules: '',
    location_address: '',
    location_suburb: '',
    location_city: '',
    location_region: '',
    deposit_amount_cents: 0,
    instant_book: false,
    hourly_rate_cents: 0,
    daily_rate_cents: 0,
    weekly_rate_cents: 0,
  });

  useEffect(() => {
    if (!id) {
      setLoadError('No listing ID found in URL.');
      setLoading(false);
      return;
    }

    let mounted = true;

    (async () => {
      try {
        const res = await fetch('/api/listings/' + id);

        if (!mounted) return;

        const json = await res.json();

        if (!mounted) return;

        if (!res.ok) {
          setLoadError('Failed to load (' + res.status + '): ' + (json.error ?? 'Unknown error'));
          setLoading(false);
          return;
        }

        const { listing: data, media: listingMedia } = json;

        if (!data) {
          setLoadError('No listing data returned.');
          setLoading(false);
          return;
        }

        setListing(data);
        setMedia(listingMedia ?? []);
        setFormData({
          title: data.title ?? '',
          description: data.description ?? '',
          rules: data.rules ?? '',
          location_address: data.location_address ?? '',
          location_suburb: data.location_suburb ?? '',
          location_city: data.location_city ?? '',
          location_region: data.location_region ?? '',
          deposit_amount_cents: data.deposit_amount_cents ?? 0,
          instant_book: data.instant_book ?? false,
          hourly_rate_cents: data.hourly_rate_cents ?? 0,
          daily_rate_cents: data.daily_rate_cents ?? 0,
          weekly_rate_cents: data.weekly_rate_cents ?? 0,
        });

        setLoading(false);
      } catch (err: any) {
        if (!mounted) return;
        setLoadError('Network error: ' + err.message);
        setLoading(false);
      }
    })();

    return () => {
      mounted = false;
    };
  }, [id]);

  const handleNewImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (!files.length) return;

    if (media.length + newImages.length + files.length > 10) {
      alert('Maximum 10 photos allowed per listing');
      return;
    }

    setNewImages((prev) => [...prev, ...files]);
    const newPreviews = files.map((file) => URL.createObjectURL(file));
    setNewImagePreviews((prev) => [...prev, ...newPreviews]);
  };

  const removeNewImage = (index: number) => {
    setNewImages((prev) => prev.filter((_, i) => i !== index));
    setNewImagePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const deleteExistingMedia = async (mediaId: string, storagePath: string) => {
    if (!confirm('Delete this image?')) return;

    try {
      // Delete from storage
      await supabase.storage.from('listing-media').remove([storagePath]);
      // Delete from DB
      await supabase.from('listing_media').delete().eq('id', mediaId);
      setMedia((prev) => prev.filter((m) => m.id !== mediaId));
    } catch (err) {
      console.error('Failed to delete image:', err);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setSaved(false);

    const res = await fetch('/api/listings/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: formData.title,
        description: formData.description,
        rules: formData.rules,
        location_address: formData.location_address,
        location_suburb: formData.location_suburb,
        location_city: formData.location_city,
        location_region: formData.location_region,
        deposit_amount_cents: formData.deposit_amount_cents,
        instant_book: formData.instant_book,
        hourly_rate_cents: formData.hourly_rate_cents,
        daily_rate_cents: formData.daily_rate_cents,
        weekly_rate_cents: formData.weekly_rate_cents,
      }),
    });

    if (res.ok && newImages.length > 0) {
      await uploadNewImages();
    }

    setSaving(false);
    if (res.ok) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
  };

  const uploadNewImages = async () => {
    if (!newImages.length) return;

    setUploadingImages(true);

    const listingId = id;
    const currentCount = media.length;

    for (let i = 0; i < newImages.length; i++) {
      const file = newImages[i];
      const ext = file.name.split('.').pop() ?? 'jpg';
      const sortOrder = currentCount + i;
      const path = `${listingId}/${Date.now()}-${i}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from('listing-media')
        .upload(path, file, { contentType: file.type });

      if (!uploadError) {
        await supabase.from('listing_media').insert({
          listing_id: listingId,
          storage_path: path,
          media_type: 'image',
          sort_order: sortOrder,
        });
      } else {
        console.error('Image upload failed:', uploadError);
      }
    }

    setUploadingImages(false);
    setNewImages([]);
    setNewImagePreviews([]);
  };

  const getImageUrl = (storagePath: string) => {
    const { data } = supabase.storage.from('listing-media').getPublicUrl(storagePath);
    return data.publicUrl;
  };

  if (loading) {
    return (
      <div className="animate-pulse p-8 space-y-4">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-48 rounded-xl bg-slate-200" />
        <div className="h-48 rounded-xl bg-slate-200" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center h-64 gap-4">
        <p className="text-red-500 text-center px-4">{loadError}</p>
        <Button variant="outline" onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  if (!listing) {
    return (
      <div className="flex items-center justify-center h-64">
        <p className="text-slate-500">Listing not found</p>
      </div>
    );
  }

  return (
    <div className="container-wide py-8 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Edit Listing</h1>
          <p className="text-slate-500 mt-1">{listing.title}</p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/lister/listings">← Back</Link>
        </Button>
      </div>

      {saved && (
        <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          ✓ Changes saved successfully
        </div>
      )}

      <div className="space-y-6">
        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Listing Photos</h2>

            {/* Existing images */}
            {media.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-4">
                {media.map((item) => (
                  <div key={item.id} className="relative group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getImageUrl(item.storage_path)}
                      alt="Listing"
                      className="w-full aspect-square object-cover rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => deleteExistingMedia(item.id, item.storage_path)}
                      className="absolute top-1 right-1 rounded-full bg-red-500 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* New images preview */}
            {newImagePreviews.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-4">
                {newImagePreviews.map((url, i) => (
                  <div key={i} className="relative group">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt="New"
                      className="w-full aspect-square object-cover rounded-lg opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => removeNewImage(i)}
                      className="absolute top-1 right-1 rounded-full bg-red-500 text-white p-1 opacity-100 transition-opacity hover:bg-red-600"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Upload area */}
            <label
              className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed cursor-pointer transition-colors p-6 ${
                media.length + newImages.length >= 10
                  ? 'border-slate-100 bg-slate-50 cursor-not-allowed'
                  : 'border-slate-200 hover:border-brand-400 hover:bg-brand-50'
              }`}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                onChange={handleNewImageUpload}
                disabled={media.length + newImages.length >= 10 || uploadingImages}
                className="sr-only"
              />
              {uploadingImages ? (
                <Loader2 className="h-6 w-6 text-brand-500 animate-spin" />
              ) : (
                <>
                  <div className="text-3xl mb-1">📷</div>
                  <p className="text-sm font-medium text-slate-700">
                    {media.length + newImages.length >= 10 ? 'Maximum reached' : 'Add more photos'}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">JPG, PNG, WebP up to 10MB each</p>
                </>
              )}
            </label>

            {media.length === 0 && newImages.length === 0 && (
              <p className="text-sm text-slate-400 text-center py-2">No photos yet — add some to attract more renters.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Basic Details</h2>
            <div>
              <Label>Title</Label>
              <Input
                value={formData.title}
                onChange={(e) => setFormData((p) => ({ ...p, title: e.target.value }))}
                className="mt-1.5"
                maxLength={100}
              />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea
                value={formData.description}
                onChange={(e) => setFormData((p) => ({ ...p, description: e.target.value }))}
                className="mt-1.5 resize-none"
                rows={6}
              />
            </div>
            <div>
              <Label>Hiring rules & pickup instructions</Label>
              <Textarea
                value={formData.rules ?? ''}
                onChange={(e) => setFormData((p) => ({ ...p, rules: e.target.value }))}
                className="mt-1.5 resize-none"
                rows={4}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Location</h2>
            <div>
              <Label>Street address</Label>
              <Input
                value={formData.location_address ?? ''}
                onChange={(e) => setFormData((p) => ({ ...p, location_address: e.target.value }))}
                className="mt-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Suburb</Label>
                <Input
                  value={formData.location_suburb ?? ''}
                  onChange={(e) => setFormData((p) => ({ ...p, location_suburb: e.target.value }))}
                  className="mt-1.5"
                />
              </div>
              <div>
                <Label>City</Label>
                <Input
                  value={formData.location_city ?? ''}
                  onChange={(e) => setFormData((p) => ({ ...p, location_city: e.target.value }))}
                  className="mt-1.5"
                />
              </div>
            </div>
            <div>
              <Label>Region</Label>
              <select
                value={formData.location_region ?? ''}
                onChange={(e) => setFormData((p) => ({ ...p, location_region: e.target.value }))}
                className="mt-1.5 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">Select region</option>
                {[
                  'Northland', 'Auckland', 'Waikato', 'Bay of Plenty', 'Gisborne',
                  "Hawke's Bay", 'Taranaki', 'Manawatū-Whanganui', 'Wellington',
                  'Tasman', 'Nelson', 'Marlborough', 'West Coast', 'Canterbury',
                  'Otago', 'Southland',
                ].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Pricing</h2>
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-800">
              Prices are GST-inclusive. A 10% platform service fee is added at checkout.
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <Label>Hourly rate (NZD)</Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={(formData.hourly_rate_cents / 100).toFixed(2)}
                    onChange={(e) => setFormData((p) => ({ ...p, hourly_rate_cents: Math.round(parseFloat(e.target.value || '0') * 100) }))}
                    placeholder="0.00"
                    className="pl-7"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">per hour</p>
              </div>
              <div>
                <Label>Daily rate (NZD)</Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={(formData.daily_rate_cents / 100).toFixed(2)}
                    onChange={(e) => setFormData((p) => ({ ...p, daily_rate_cents: Math.round(parseFloat(e.target.value || '0') * 100) }))}
                    placeholder="0.00"
                    className="pl-7"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">per day</p>
              </div>
              <div>
                <Label>Weekly rate (NZD)</Label>
                <div className="relative mt-1.5">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                  <Input
                    type="number"
                    min="0"
                    step="1"
                    value={(formData.weekly_rate_cents / 100).toFixed(2)}
                    onChange={(e) => setFormData((p) => ({ ...p, weekly_rate_cents: Math.round(parseFloat(e.target.value || '0') * 100) }))}
                    placeholder="0.00"
                    className="pl-7"
                  />
                </div>
                <p className="mt-1 text-xs text-slate-400">7-day rate (best value)</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6 space-y-5">
            <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">Payments</h2>
            <div>
              <Label>Security deposit (NZD)</Label>
              <div className="relative mt-1.5 max-w-[200px]">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                <Input
                  type="number"
                  min="0"
                  value={(formData.deposit_amount_cents / 100).toFixed(2)}
                  onChange={(e) =>
                    setFormData((p) => ({ ...p, deposit_amount_cents: Math.round(parseFloat(e.target.value || '0') * 100) }))
                  }
                  className="pl-7"
                />
              </div>
            </div>
            <div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.instant_book}
                  onChange={(e) => setFormData((p) => ({ ...p, instant_book: e.target.checked }))}
                  className="h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                />
                <span className="text-sm font-medium text-slate-900">Enable Instant Book</span>
              </label>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="mt-8 flex justify-end gap-3">
        <Button variant="outline" asChild>
          <Link href="/lister/listings">Cancel</Link>
        </Button>
        <Button onClick={handleSave} disabled={saving || uploadingImages}>
          {saving ? 'Saving...' : uploadingImages ? 'Uploading images...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}