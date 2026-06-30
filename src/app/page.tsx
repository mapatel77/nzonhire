'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { MapPin, Search, Shield, Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { Header } from '@/components/layout/Header';

// Public home content (no sidebar, inline header/footer)
function PublicHomeContent() {
  const router = useRouter();

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div className="container-wide flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <span className="text-xl font-bold text-brand-500">NZ</span>
            <span className="text-xl font-semibold text-slate-800">OnHire</span>
          </Link>
          <nav className="hidden items-center gap-6 md:flex">
            <Link href="/listings" className="text-sm font-medium text-slate-600 hover:text-brand-500">
              Browse
            </Link>
            <Link href="/lister" className="text-sm font-medium text-slate-600 hover:text-brand-500">
              List Your Gear
            </Link>
            <Link href="/login" className="text-sm font-medium text-slate-600 hover:text-brand-500">
              Sign In
            </Link>
            <Button asChild>
              <Link href="/signup">Get Started</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-700 py-24 text-white">
          <div className="container-wide relative z-10">
            <div className="mx-auto max-w-3xl text-center">
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                Hire Anything, Anyone,{' '}
                <span className="text-accent-400">Any Place</span> in New Zealand
              </h1>
              <p className="mt-6 text-lg text-purple-100">
                From tools and trailers to venues and pros — find what you need, when you need it.
                List your gear and earn when you're not using it.
              </p>
              <div className="mt-10">
                <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-xl bg-white p-2 shadow-lg">
                  <div className="flex flex-1 items-center gap-2 px-3">
                    <Search className="h-5 w-5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search tools, services, venues..."
                      className="w-full border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 border-l border-slate-200 px-3">
                    <MapPin className="h-5 w-5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Auckland"
                      className="w-24 border-0 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                    />
                  </div>
                  <Button size="lg" onClick={() => router.push('/listings')}>
                    Search
                  </Button>
                </div>
              </div>
            </div>
          </div>
          <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZyBmaWxsPSJub25lIiBmaWxsLXJ1bGU9ImV2ZW5vZGQiPjxnIGZpbGw9IiNmZmYiIGZpbGwtb3BhY2l0eT0iMC4wNCI+PHBhdGggZD0iTTM2IDM0djItSDI0di0yaDEyek0zNiAyNHYySDI0di0yaDEyeiIvPjwvZz48L2c+PC9zdmc+')] opacity-40" />
        </section>

        <section className="container-wide py-20">
          <h2 className="text-center text-3xl font-bold text-slate-900">How It Works</h2>
          <div className="mt-12 grid gap-8 md:grid-cols-3">
            {[
              { step: '01', title: 'Search & Discover', desc: 'Browse thousands of items, services, and venues across NZ. Filter by location, category, and price.' },
              { step: '02', title: 'Book & Pay', desc: 'Request or instantly book. Secure payments via Stripe with our 10% service fee.' },
              { step: '03', title: 'Hire & Review', desc: 'Pick up or receive your hire. Leave a review to help the community.' },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-purple-100 text-lg font-bold text-purple-600">
                  {item.step}
                </div>
                <h3 className="mt-4 text-lg font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-slate-50 py-16">
          <div className="container-wide">
            <div className="grid gap-8 md:grid-cols-3">
              <div className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-card">
                <Shield className="h-10 w-10 text-brand-500" />
                <div>
                  <p className="font-semibold text-slate-900">Secure Payments</p>
                  <p className="text-sm text-slate-600">Protected transactions via Stripe</p>
                </div>
              </div>
              <div className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-card">
                <Star className="h-10 w-10 text-accent-500" />
                <div>
                  <p className="font-semibold text-slate-900">Verified Reviews</p>
                  <p className="text-sm text-slate-600">Real reviews from real hires</p>
                </div>
              </div>
              <div className="flex items-center gap-4 rounded-xl bg-white p-6 shadow-card">
                <MapPin className="h-10 w-10 text-brand-500" />
                <div>
                  <p className="font-semibold text-slate-900">NZ Wide</p>
                  <p className="text-sm text-slate-600">Hire anything, anywhere in NZ</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container-wide py-20">
          <div className="rounded-2xl bg-gradient-to-r from-indigo-600 to-purple-700 p-12 text-center text-white">
            <h2 className="text-3xl font-bold">List Your Gear and Earn</h2>
            <p className="mx-auto mt-4 max-w-xl text-purple-100">
              Got a concrete mixer, a marquee, or a camera you're not using every day?
              List it and start earning — we handle the payments and protection.
            </p>
            <div className="mt-8 flex justify-center gap-4">
              <Button asChild variant="secondary" size="lg" className="bg-white text-indigo-700 hover:bg-slate-100">
                <Link href="/lister">Start Listing</Link>
              </Button>
              <Button asChild variant="outline" size="lg" className="border-white text-white hover:bg-white/10">
                <Link href="/listings">Browse All</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-slate-900 text-slate-400">
        <div className="container-wide py-12">
          <div className="grid gap-8 md:grid-cols-4">
            <div>
              <span className="text-lg font-bold text-white">NZ OnHire</span>
              <p className="mt-2 text-sm">Hire Anything, Anyone, Any Place in New Zealand.</p>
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
          <div className="mt-8 border-t border-slate-800 pt-8 text-center text-xs">
            <p>&copy; {new Date().getFullYear()} NZ OnHire. All prices in NZD (GST-incl).</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

// Authenticated home wrapper (shows sidebar on all non-home paths with '/dashboard' content)
function AuthenticatedHomeWrapper({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-slate-50">
      <DashboardSidebar user={null} />
      <div className="flex flex-1 flex-col">
        <Header />
        <div className="flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}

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

  // Authed: render dashboard layout
  if (user) {
    return (
      <AuthenticatedHomeWrapper>
        {/* Redirect to dashboard for the "home" experience */}
        <div className="flex flex-col items-center justify-center py-20 text-center">
          <h1 className="text-3xl font-bold text-slate-900">Welcome back!</h1>
          <p className="mt-2 text-slate-600">Browse your dashboard or discover listings.</p>
          <div className="mt-8 flex gap-4">
            <Button asChild size="lg">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
            <Button asChild variant="outline" size="lg">
              <Link href="/listings">Browse Listings</Link>
            </Button>
          </div>
        </div>
      </AuthenticatedHomeWrapper>
    );
  }

  // Not authed: render public landing page
  return <PublicHomeContent />;
}