'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { formatNzd } from '@/lib/utils/currency';

export default function EditListingPage({ params }: { params: { id: string } }) {
  const { id } = params;
  const router = useRouter();

  const [listing, setListing] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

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
  });

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!id) return;
    (async () => {
      const { data } = await supabase
        .from('listings')
        .select('*')
        .eq('id', id)
        .single();
      if (data) {
        setListing(data);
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
        });
      }
      setLoading(false);
    })();
  }, [id]);

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase
      .from('listings')
      .update({
        title: formData.title,
        description: formData.description,
        rules: formData.rules,
        location_address: formData.location_address,
        location_suburb: formData.location_suburb,
        location_city: formData.location_city,
        location_region: formData.location_region,
        deposit_amount_cents: formData.deposit_amount_cents,
        instant_book: formData.instant_book,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (!error) {
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    }
    setSaving(false);
  };

  if (loading) {
    return (
      <div className="animate-pulse p-8 space-y-4">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-48 rounded-xl bg-slate-200" />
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
        <Button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>
    </div>
  );
}