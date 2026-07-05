'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { MapPin, Search, Shield, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';
import { Header } from '@/components/layout/Header';

export default function HomePage() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  // Authenticated: show full landing page with Header in signed-in state (no sidebar)
  if (user) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />

        <main className="flex-1">
          {/* Hero */}
          <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 py-16 text-white sm:py-20 md:py-28">
            <div className="container-wide relative z-10">
              <div className="mx-auto max-w-3xl text-center">
                <h1 className="px-2 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                  Hire Anything, Anyone,{' '}
                  <span className="text-accent-400">Any Place</span> in NZ
                </h1>
                <p className="mt-4 text-base text-purple-100 sm:text-lg">
                  From tools and trailers to venues and pros — find what you need, when you need it.
                </p>

                {/* Search bar */}
                <div className="mt-8">
                  <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 rounded-xl bg-white p-2 shadow-lg sm:flex-row sm:items-center sm:gap-0">
                    <div className="flex flex-1 items-center gap-2 px-3 py-2 sm:border-r sm:border-slate-200">
                      <Search className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Search tools, services, venues..."
                        className="w-full border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-2 px-3 py-2">
                      <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                      <input
                        type="text"
                        placeholder="All NZ"
                        className="w-full border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:w-20"
                      />
                    </div>
                    <Button
                      size="lg"
                      className="w-full shrink-0 sm:w-auto sm:px-6"
                      onClick={() => window.location.href = '/listings'}
                    >
                      Search
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* How It Works */}
          <section className="container-wide py-16 sm:py-20">
            <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">How It Works</h2>
            <div className="mt-10 grid gap-8 sm:grid-cols-2 md:grid-cols-3">
              {[
                { step: '01', title: 'Search & Discover', desc: 'Browse thousands of items, services, and venues across NZ. Filter by location, category, and price.' },
                { step: '02', title: 'Book & Pay', desc: 'Request or instantly book. Secure payments via Stripe with our 10% service fee.' },
                { step: '03', title: 'Hire & Review', desc: 'Pick up or receive your hire. Leave a review to help the community.' },
              ].map((item) => (
                <div key={item.step} className="flex flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100 text-base font-bold text-purple-600 sm:h-14 sm:w-14 sm:text-lg">
                    {item.step}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900 sm:text-lg">{item.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Trust signals */}
          <section className="bg-slate-50 py-12 sm:py-16">
            <div className="container-wide">
              <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
                {[
                  { icon: Shield, label: 'Secure Payments', sub: 'Protected via Stripe' },
                  { icon: Star, label: 'Verified Reviews', sub: 'Real hires, real feedback' },
                  { icon: MapPin, label: 'NZ Wide', sub: 'Hire anywhere in NZ' },
                ].map(({ icon: Icon, label, sub }) => (
                  <div key={label} className="flex items-center gap-3 rounded-xl bg-white p-5 shadow-card">
                    <div className="shrink-0">
                      <Icon className="h-8 w-8 text-brand-500 sm:h-10 sm:w-10" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{label}</p>
                      <p className="text-xs text-slate-500 sm:text-sm">{sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* CTA */}
          <section className="container-wide py-16 sm:py-20">
            <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-700 p-8 text-center text-white sm:p-12">
              <h2 className="text-2xl font-bold sm:text-3xl">List Your Gear and Earn</h2>
              <p className="mx-auto mt-4 max-w-xl text-purple-100">
                Got a concrete mixer, a marquee, or a camera you&apos;re not using every day?
                List it and start earning — we handle the payments and protection.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4">
                <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-slate-100">
                  <Link href="/lister">Start Listing</Link>
                </Button>
                <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-slate-100">
                  <Link href="/listings">Browse All</Link>
                </Button>
              </div>
            </div>
          </section>
        </main>

        <footer className="border-t border-slate-200 bg-slate-900 text-slate-400">
          <div className="container-wide py-10 sm:py-12">
            <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
              <div className="sm:col-span-2">
                <span className="text-lg font-bold text-white">NZ OnHire</span>
                <p className="mt-2 text-sm">
                  Hire Anything, Anyone, Any Place in New&nbsp;Zealand.
                </p>
              </div>
              <div>
                <h4 className="mb-3 text-sm font-semibold text-white">Browse</h4>
                <ul className="space-y-2 text-sm">
                  <li><Link href="/listings" className="hover:text-white">All Listings</Link></li>
                  <li><Link href="/categories/tools-equipment" className="hover:text-white">Tools</Link></li>
                  <li><Link href="/categories/venues-spaces" className="hover:text-white">Venues</Link></li>
                </ul>
              </div>
              <div>
                <h4 className="mb-3 text-sm font-semibold text-white">Legal</h4>
                <ul className="space-y-2 text-sm">
                  <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
                  <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
                </ul>
              </div>
            </div>
            <div className="mt-8 border-t border-slate-800 pt-6 text-center text-xs">
              <p>&copy; {new Date().getFullYear()} NZ OnHire. All prices in NZD (GST-incl).</p>
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Not authenticated: show public landing page with shared Header component
  return (
    <div className="flex min-h-screen flex-col">
      {/* Shared Header — same component used for signed-in users */}
      <Header />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 py-16 text-white sm:py-20 md:py-28">
          <div className="container-wide relative z-10">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="px-2 text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                Hire Anything, Anyone,{' '}
                <span className="text-accent-400">Any Place</span> in NZ
              </h1>
              <p className="mt-4 text-base text-purple-100 sm:text-lg">
                From tools and trailers to venues and pros — find what you need, when you need it.
              </p>

              {/* Search bar */}
              <div className="mt-8">
                <div className="mx-auto flex w-full max-w-2xl flex-col gap-2 rounded-xl bg-white p-2 shadow-lg sm:flex-row sm:items-center sm:gap-0">
                  <div className="flex flex-1 items-center gap-2 px-3 py-2 sm:border-r sm:border-slate-200">
                    <Search className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search tools, services, venues..."
                      className="w-full border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 px-3 py-2">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                    <input
                      type="text"
                      placeholder="All NZ"
                      className="w-full border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:w-20"
                    />
                  </div>
                  <Button
                    size="lg"
                    className="w-full shrink-0 sm:w-auto sm:px-6"
                    onClick={() => window.location.href = '/listings'}
                  >
                    Search
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section className="container-wide py-16 sm:py-20">
          <h2 className="text-center text-2xl font-bold text-slate-900 sm:text-3xl">How It Works</h2>
          <div className="mt-10 grid gap-8 sm:grid-cols-2 md:grid-cols-3">
            {[
              { step: '01', title: 'Search & Discover', desc: 'Browse thousands of items, services, and venues across NZ. Filter by location, category, and price.' },
              { step: '02', title: 'Book & Pay', desc: 'Request or instantly book. Secure payments via Stripe with our 10% service fee.' },
              { step: '03', title: 'Hire & Review', desc: 'Pick up or receive your hire. Leave a review to help the community.' },
            ].map((item) => (
              <div key={item.step} className="flex flex-col items-center text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-purple-100 text-base font-bold text-purple-600 sm:h-14 sm:w-14 sm:text-lg">
                  {item.step}
                </div>
                <h3 className="mt-4 text-base font-semibold text-slate-900 sm:text-lg">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Trust signals */}
        <section className="bg-slate-50 py-12 sm:py-16">
          <div className="container-wide">
            <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
              {[
                { icon: Shield, label: 'Secure Payments', sub: 'Protected via Stripe' },
                { icon: Star, label: 'Verified Reviews', sub: 'Real hires, real feedback' },
                { icon: MapPin, label: 'NZ Wide', sub: 'Hire anywhere in NZ' },
              ].map(({ icon: Icon, label, sub }) => (
                <div key={label} className="flex items-center gap-3 rounded-xl bg-white p-5 shadow-card">
                  <div className="shrink-0">
                    <Icon className="h-8 w-8 text-brand-500 sm:h-10 sm:w-10" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{label}</p>
                    <p className="text-xs text-slate-500 sm:text-sm">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="container-wide py-16 sm:py-20">
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-700 p-8 text-center text-white sm:p-12">
            <h2 className="text-2xl font-bold sm:text-3xl">List Your Gear and Earn</h2>
            <p className="mx-auto mt-4 max-w-xl text-purple-100">
              Got a concrete mixer, a marquee, or a camera you&apos;re not using every day?
              List it and start earning — we handle the payments and protection.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center sm:gap-4">
              <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-slate-100">
                <Link href="/lister">Start Listing</Link>
              </Button>
              <Button asChild size="lg" className="bg-white text-indigo-700 hover:bg-slate-100">
                <Link href="/listings">Browse All</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-400">
        <div className="container-wide py-10 sm:py-12">
          <div className="grid gap-8 sm:grid-cols-2 md:grid-cols-4">
            <div className="sm:col-span-2">
              <span className="text-lg font-bold text-white">NZ OnHire</span>
              <p className="mt-2 text-sm">
                Hire Anything, Anyone, Any Place in New&nbsp;Zealand.
              </p>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-semibold text-white">Browse</h4>
              <ul className="space-y-2 text-sm">
                <li><Link href="/listings" className="hover:text-white">All Listings</Link></li>
                <li><Link href="/categories/tools-equipment" className="hover:text-white">Tools</Link></li>
                <li><Link href="/categories/venues-spaces" className="hover:text-white">Venues</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="mb-3 text-sm font-semibold text-white">Legal</h4>
              <ul className="space-y-2 text-sm">
                <li><Link href="/privacy" className="hover:text-white">Privacy Policy</Link></li>
                <li><Link href="/terms" className="hover:text-white">Terms of Service</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-8 border-t border-slate-800 pt-6 text-center text-xs">
            <p>&copy; {new Date().getFullYear()} NZ OnHire. All prices in NZD (GST-incl).</p>
          </div>
        </div>
      </footer>
    </div>
  );
}