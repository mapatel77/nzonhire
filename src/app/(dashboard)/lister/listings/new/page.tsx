'use client';

import { use, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import type { Database } from '@/types/database';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { CheckCircle2, Loader2, Plus, Trash2, ChevronRight } from 'lucide-react';

type Category = Database['public']['Tables']['categories']['Row'];

const HIRE_TYPES = [
  { value: 'item', label: 'Anything', desc: 'Physical equipment or goods' },
  { value: 'service', label: 'Anyone', desc: 'Skilled labour or professional service' },
  { value: 'venue', label: 'Anyplace', desc: 'Space or location for events' },
] as const;

const ITEM_CATEGORIES = [
  'Campervans, RVs & Motorhomes',
  'Cars, Utes & Vans',
  'Trailers & Caravans',
  'Cranes & Forklifts',
  'Scaffolding & Access Equipment',
  'Lawnmowers & Garden Tools',
  'Carpet Cleaners & Vacuums',
  'Tools & Construction Equipment',
  'Electronics & Gadgets',
  'Cameras & Drones',
  'Party & Event Supplies',
  'Camping & Outdoor Gear',
];

const SERVICE_CATEGORIES = [
  'Carpenters & Joiners',
  'Electricians',
  'Plumbers & Gasfitters',
  'Builders & Contractors',
  'Painters & Decorators',
  'Photographers & Videographers',
  'DJs & Musicians',
  'Personal Trainers & Coaches',
  'Chefs & Caterers',
  'Cleaners & Organisers',
  'Tutors & Educators',
  'Freelance Designers',
];

const VENUE_CATEGORIES = [
  'Halls & Function Rooms',
  'Venues & Event Spaces',
  'Photography & Film Studios',
  'Playground & Recreation Areas',
  'Outdoor Spaces & Gardens',
  'Meeting & Conference Rooms',
  'Commercial Kitchens',
  'Storage & Garages',
  'Pop-Up Shop Spaces',
  'Sports Courts & Fields',
  'Rehearsal Studios',
  'Workshop & Maker Spaces',
];

const NZ_CITIES = [
  'Auckland',
  'Wellington',
  'Christchurch',
  'Hamilton',
  'Tauranga',
  'Napier-Hastings',
  'Dunedin',
  'Palmerston North',
  'New Plymouth',
  'Rotorua',
  'Whangarei',
  'Invercargill',
  'Nelson',
  'Ashburton',
  'Gisborne',
  'Greymouth',
  'Timaru',
  'Masterton',
  'Levin',
  'Whanganui',
];

const STEPS = [
  { id: 1, label: 'Basics' },
  { id: 2, label: 'Photos' },
  { id: 3, label: 'Pricing' },
  { id: 4, label: 'Location' },
  { id: 5, label: 'Rules & Publish' },
];

interface FormData {
  title: string;
  description: string;
  hire_type: 'item' | 'service' | 'venue';
  category_id: string;
  // Pricing
  hourly_rate: string;
  daily_rate: string;
  deposit_amount: string;
  // Location
  location_address: string;
  location_suburb: string;
  location_city: string;
  location_region: string;
  // Rules
  instant_book: boolean;
  rules: string;
}

export default function NewListingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [images, setImages] = useState<File[]>([]);

  const [formData, setFormData] = useState<FormData>({
    title: '',
    description: '',
    hire_type: 'item',
    category_id: '',
    hourly_rate: '',
    daily_rate: '',
    deposit_amount: '',
    location_address: '',
    location_suburb: '',
    location_city: '',
    location_region: '',
    instant_book: false,
    rules: '',
  });

  const [suburbs, setSuburbs] = useState<string[]>([]);
  const [loadingSuburbs, setLoadingSuburbs] = useState(false);

  // Fetch suburbs from Mapbox when city changes
  const fetchSuburbs = async (city: string) => {
    setLoadingSuburbs(true);
    setSuburbs([]);
    setFormData((prev) => ({ ...prev, location_suburb: '' }));

    try {
      const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
      if (!mapboxToken) {
        console.error('Mapbox token not found');
        setLoadingSuburbs(false);
        return;
      }

      // Search for localities in the city
      const query = `${city}, New Zealand`;
      const response = await fetch(
        `https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(query)}.json?access_token=${mapboxToken}&country=nz&types=locality,neighborhood,suburb&limit=20`
      );

      if (!response.ok) throw new Error('Geocoding failed');

      const data = await response.json();

      // Extract suburb names from results
      const suburbNames = data.features
        .map((feature: { text: string; place_name: string }) => {
          // Prefer the text as suburb name
          const name = feature.text;
          // Filter out very short names or generic ones
          if (name && name.length > 2 && !name.match(/^\d/)) {
            return name;
          }
          return null;
        })
        .filter((name: string | null) => name !== null);

      // Remove duplicates
      const uniqueSuburbs = [...new Set(suburbNames)];
      setSuburbs(uniqueSuburbs.sort());
    } catch (error) {
      console.error('Error fetching suburbs:', error);
    } finally {
      setLoadingSuburbs(false);
    }
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .order('sort_order')
      .then(({ data }: { data: any }) => {
        if (data) setCategories(data as Category[]);
      });
  }, []);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    async function checkListerProfile() {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        router.push('/login?redirect=/lister/listings/new');
        return;
      }
      const { data: lp } = await supabase
        .from('lister_profiles')
        .select('id, stripe_account_status')
        .eq('user_id', user.id)
        .single();

      if (!lp) {
        router.push('/lister/onboarding');
      }
    }
    checkListerProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = (key: keyof FormData, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    if (key === 'location_city' && typeof value === 'string' && value) {
      fetchSuburbs(value);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length + images.length > 10) {
      setError('Maximum 10 images allowed');
      return;
    }
    setImages((prev) => [...prev, ...files].slice(0, 10));
  };

  const publishListing = async () => {
    setSubmitting(true);
    setError(null);

    try {
      // Convert image files to base64 for API route
      const imagesPayload = await Promise.all(
        images.map(async (file, i) => {
          const buffer = await file.arrayBuffer();
          const base64 = Buffer.from(buffer).toString('base64');
          return {
            name: file.name,
            contentType: file.type,
            base64,
          };
        })
      );

      const res = await fetch('/api/listings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          hire_type: formData.hire_type,
          category_id: formData.category_id,
          location_address: formData.location_address,
          location_suburb: formData.location_suburb,
          location_city: formData.location_city,
          location_region: formData.location_region,
          deposit_amount_cents: Math.round(parseFloat(formData.deposit_amount || '0') * 100),
          instant_book: formData.instant_book,
          rules: formData.rules,
          hourly_rate_cents: Math.round(parseFloat(formData.hourly_rate || '0') * 100),
          daily_rate_cents: Math.round(parseFloat(formData.daily_rate || '0') * 100),
          images: imagesPayload,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error ?? 'Something went wrong');
      }

      router.push('/lister/listings');
    } catch (err: any) {
      setError(err.message ?? 'Something went wrong');
      setSubmitting(false);
    }
  };

  const canProceed = () => {
    if (step === 1) return formData.title.length >= 3 && formData.description.length >= 10;
    if (step === 3) return formData.hourly_rate || formData.daily_rate;
    return true; // Photos step is optional
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="container-wide py-8 max-w-3xl mx-auto">
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Create a New Listing</h1>
        <p className="text-slate-500 mb-8">Fill in the details below to list your {formData.hire_type} on NZ OnHire.</p>

        {/* Step indicator */}
        <div className="flex items-center gap-2 mb-8 overflow-x-auto">
          {STEPS.map((s) => (
            <div key={s.id} className="flex items-center gap-2">
              <button
                onClick={() => s.id < step && setStep(s.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  step === s.id
                    ? 'bg-brand-500 text-white'
                    : s.id < step
                    ? 'bg-brand-100 text-brand-700 cursor-pointer hover:bg-brand-200'
                    : 'bg-slate-100 text-slate-400'
                }`}
              >
                {s.id < step ? <CheckCircle2 size={14} /> : null}
                {s.id}. {s.label}
              </button>
              {s.id < STEPS.length && <ChevronRight size={14} className="text-slate-300" />}
            </div>
          ))}
        </div>

        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* --- Step 1: Basics --- */}
        {step === 1 && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-5">
                <div>
                  <Label>Listing title *</Label>
                  <Input
                    value={formData.title}
                    onChange={(e) => setField('title', e.target.value)}
                    placeholder="e.g. Professional DSLR Camera with Tripod"
                    maxLength={100}
                    className="mt-1.5"
                  />
                  <p className="mt-1 text-xs text-slate-400">{formData.title.length}/100 characters</p>
                </div>

                <div>
                  <Label>Description *</Label>
                  <Textarea
                    value={formData.description}
                    onChange={(e) => setField('description', e.target.value)}
                    placeholder="Describe your listing in detail — include condition, what's included, suitable uses..."
                    rows={6}
                    maxLength={2000}
                    className="mt-1.5 resize-none"
                  />
                  <p className="mt-1 text-xs text-slate-400">{formData.description.length}/2000 characters</p>
                </div>

                <div>
                  <Label>Listing type *</Label>
                  <div className="mt-2 grid grid-cols-3 gap-3">
                    {HIRE_TYPES.map((ht) => (
                      <button
                        key={ht.value}
                        type="button"
                        onClick={() => setField('hire_type', ht.value)}
                        className={`rounded-xl border-2 p-4 text-left transition-all ${
                          formData.hire_type === ht.value
                            ? 'border-brand-500 bg-brand-50'
                            : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <span className="block text-sm font-semibold">{ht.label}</span>
                        <span className="block text-xs text-slate-500 mt-0.5">{ht.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    value={formData.category_id}
                    onChange={(e) => setField('category_id', e.target.value)}
                    className="mt-1.5 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                  >
                    <option value="">Select a category</option>
                    {formData.hire_type === 'item' ? (
                      ITEM_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))
                    ) : formData.hire_type === 'service' ? (
                      SERVICE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))
                    ) : formData.hire_type === 'venue' ? (
                      VENUE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))
                    ) : (
                      categories
                        .filter((c) => !c.parent_id)
                        .map((cat) => (
                          <optgroup key={cat.id} label={cat.name}>
                            {categories
                              .filter((s) => s.parent_id === cat.id)
                              .map((sub) => (
                                <option key={sub.id} value={sub.id}>{sub.name}</option>
                              ))}
                          </optgroup>
                        ))
                    )}
                  </select>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* --- Step 2: Photos --- */}
        {step === 2 && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <Label>Listing photos</Label>
                    <span className="text-xs text-slate-400">{images.length}/10 photos</span>
                  </div>
                  <p className="text-sm text-slate-500 mb-3">
                    Add up to 10 photos. The first image will be the cover photo.
                  </p>

                  {/* Upload drop zone */}
                  <label
                    className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed cursor-pointer transition-colors p-8 ${
                      images.length >= 10
                        ? 'border-slate-100 bg-slate-50 cursor-not-allowed'
                        : 'border-slate-200 hover:border-brand-400 hover:bg-brand-50'
                    }`}
                  >
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageUpload}
                      disabled={images.length >= 10}
                      className="sr-only"
                    />
                    <div className="text-4xl mb-2">📷</div>
                    <p className="text-sm font-medium text-slate-700">
                      {images.length >= 10 ? 'Maximum photos reached' : 'Click or drag to upload'}
                    </p>
                    <p className="text-xs text-slate-400 mt-1">JPG, PNG, WebP up to 10MB each</p>
                  </label>
                </div>

                {/* Image previews */}
                {images.length > 0 && (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                    {images.map((file, i) => (
                      <div key={i} className="relative group">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={URL.createObjectURL(file)}
                          alt={`Preview ${i + 1}`}
                          className={`w-full aspect-square object-cover rounded-lg ${
                            i === 0 ? 'ring-2 ring-brand-500' : ''
                          }`}
                        />
                        {i === 0 && (
                          <span className="absolute top-1 left-1 rounded-full bg-brand-500 text-white text-xs px-1.5 py-0.5">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute top-1 right-1 rounded-full bg-black/60 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {images.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-2">
                    No photos added yet — renters love seeing images before booking.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        )}

        {/* --- Step 3: Pricing --- */}
        {step === 3 && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-5">
                <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-800">
                  Prices are GST-inclusive. Set hourly and/or daily rates for your listing. At least one is required. Prices must be between $0.01 and $100,000.
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label>Hourly rate (NZD)</Label>
                    <div className="relative mt-1.5">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.hourly_rate}
                        onChange={(e) => setField('hourly_rate', e.target.value)}
                        placeholder="0.00"
                        className="pl-7"
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">per hour</p>
                  </div>
                  <div>
                    <Label>Daily rate (NZD) *</Label>
                    <div className="relative mt-1.5">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        value={formData.daily_rate}
                        onChange={(e) => setField('daily_rate', e.target.value)}
                        placeholder="0.00"
                        className="pl-7"
                        required
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">per day</p>
                  </div>
                </div>

                <div>
                  <Label>Security deposit (NZD)</Label>
                  <div className="relative mt-1.5">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">$</span>
                    <Input
                      type="number"
                      min="0"
                      step="1"
                      value={formData.deposit_amount}
                      onChange={(e) => setField('deposit_amount', e.target.value)}
                      placeholder="0.00"
                      className="pl-7"
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-400">Refundable deposit returned after hire (optional)</p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* --- Step 4: Location --- */}
        {step === 4 && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-5">
                <div className="space-y-1">
                  <h3 className="text-lg font-semibold text-slate-900">Where is your listing located?</h3>
                  <p className="text-sm text-slate-500">Help renters find you by adding your location</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="location_city">City *</Label>
                    <select
                      id="location_city"
                      value={formData.location_city}
                      onChange={(e) => setField('location_city', e.target.value)}
                      className="mt-1.5 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500"
                    >
                      <option value="">Select city</option>
                      {NZ_CITIES.map((city) => (
                        <option key={city} value={city}>{city}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label htmlFor="location_suburb">Suburb *</Label>
                    {loadingSuburbs ? (
                      <select disabled className="mt-1.5 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm bg-slate-50">
                        <option>Loading suburbs...</option>
                      </select>
                    ) : (
                      <select
                        id="location_suburb"
                        value={formData.location_suburb}
                        onChange={(e) => setField('location_suburb', e.target.value)}
                        disabled={!formData.location_city}
                        className="mt-1.5 w-full h-10 rounded-lg border border-slate-200 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 disabled:bg-slate-50 disabled:cursor-not-allowed"
                      >
                        <option value="">{formData.location_city ? 'Select suburb' : 'Select city first'}</option>
                        {suburbs.map((suburb) => (
                          <option key={suburb} value={suburb}>{suburb}</option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>

                <div>
                  <Label htmlFor="location">Location Search</Label>
                  <div className="relative mt-1.5">
                    <Input
                      id="location"
                      value={formData.location_address}
                      onChange={(e) => setField('location_address', e.target.value)}
                      placeholder="Search address..."
                      className="pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (navigator.geolocation) {
                          navigator.geolocation.getCurrentPosition(
                            (position) => {
                              setField('location_address', `${position.coords.latitude}, ${position.coords.longitude}`);
                            },
                            () => {
                              setError('Unable to get current location');
                            }
                          );
                        }
                      }}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-brand-500"
                      title="Use current location"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10"/>
                        <circle cx="12" cy="12" r="3"/>
                        <line x1="12" y1="2" x2="12" y2="4"/>
                        <line x1="12" y1="20" x2="12" y2="22"/>
                        <line x1="2" y1="12" x2="4" y2="12"/>
                        <line x1="20" y1="12" x2="22" y2="12"/>
                      </svg>
                    </button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* --- Step 5: Rules & Publish --- */}
        {step === 5 && (
          <div className="space-y-6">
            <Card>
              <CardContent className="p-6 space-y-5">
                <div>
                  <Label>Hiring rules & pickup instructions</Label>
                  <Textarea
                    value={formData.rules}
                    onChange={(e) => setField('rules', e.target.value)}
                    placeholder="e.g. Pickup from 8am-6pm weekdays. Please return cleaned and in the same condition..."
                    rows={5}
                    className="mt-1.5 resize-none"
                  />
                </div>

                <div className="rounded-lg border border-slate-200 p-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.instant_book}
                      onChange={(e) => setField('instant_book', e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                    />
                    <div>
                      <span className="font-medium text-slate-900">Enable Instant Book</span>
                      <p className="mt-1 text-sm text-slate-500">
                        Renters can book immediately without needing your approval.
                        Payment is authorized upfront via Stripe.
                      </p>
                    </div>
                  </label>
                </div>

                {/* Ready to publish */}
                <div className="rounded-xl border-2 border-brand-300 bg-brand-50 p-5 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-brand-500 mb-2" />
                  <h3 className="text-lg font-bold text-brand-900">Ready to publish!</h3>
                  <p className="mt-1 text-sm text-brand-700">
                    Your listing will go live immediately and be discoverable across NZ.
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Navigation buttons */}
        <div className="flex items-center justify-between mt-8">
          <Button
            variant="outline"
            onClick={() => setStep((s) => Math.max(1, s - 1))}
            disabled={step === 1}
          >
            ← Back
          </Button>

          {step < STEPS.length ? (
            <Button
              onClick={() => setStep((s) => s + 1)}
              disabled={!canProceed()}
            >
              Continue →
            </Button>
          ) : (
            <Button
              onClick={publishListing}
              disabled={submitting}
              className="bg-brand-500 hover:bg-brand-600"
            >
              {submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {submitting ? 'Publishing...' : 'Publish Listing'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}