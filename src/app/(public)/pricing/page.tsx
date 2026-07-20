import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Check,
  Sparkles,
  ArrowRight,
  Calendar,
  Clock,
  Tag,
  Gift,
  BadgeCheck,
  Wallet,
  Receipt,
  Smartphone,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { formatNZDShort } from '@/lib/utils/currency';

export const metadata: Metadata = {
  title: 'Pricing — First Listing Free, Then $1 NZD/Day | NZ OnHire',
  description:
    'NZ OnHire pricing: your first listing is always free. Additional listings cost just $1 NZD per day — pay for as few as 7 days or as long as a year. No commissions, no subscriptions.',
  alternates: { canonical: 'https://nz.onhire.onl/pricing' },
  openGraph: {
    title: 'Pricing — First Listing Free, Then $1 NZD/Day | NZ OnHire',
    description:
      'NZ OnHire pricing: your first listing is always free. Additional listings cost just $1 NZD per day — pay for as few as 7 days or as long as a year. No commissions, no subscriptions.',
    url: 'https://nz.onhire.onl/pricing',
    siteName: 'NZ OnHire',
    images: ['https://nz.onhire.onl/favicon.png'],
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Pricing — First Listing Free, Then $1 NZD/Day | NZ OnHire',
    description:
      'NZ OnHire pricing: your first listing is always free. Additional listings cost just $1 NZD per day — pay for as few as 7 days or as long as a year. No commissions, no subscriptions.',
    images: ['https://nz.onhire.onl/favicon.png'],
  },
};

/** $1.00 NZD per listing per day, stored as integer cents. */
const DAILY_RATE_CENTS = 100;
const MIN_DAYS = 7;
const MAX_DAYS = 365;

type Duration = {
  days: number;
  label: string;
  sublabel: string;
  popular?: boolean;
};

const DURATIONS: Duration[] = [
  { days: 7, label: '1 week', sublabel: '7 days' },
  { days: 30, label: '1 month', sublabel: '30 days', popular: true },
  { days: 90, label: '3 months', sublabel: '90 days' },
  { days: 365, label: '1 year', sublabel: '365 days' },
];

/** Everything included in the free first listing (30 days). */
const FREE_FEATURES = [
  '1 active listing included',
  'Full listing features',
  'Contact & callback requests',
  'Photo uploads',
  'Listed on search & map',
  'NZ-wide visibility',
];

/** What you get when you pay per day for additional listings. */
const EXTRA_FEATURES = [
  'Pay per day — no lock-in',
  `Minimum ${MIN_DAYS} days, up to a year`,
  'Extend anytime from your dashboard',
  'Keep 100% of bookings — no commission',
  'GST-inclusive pricing',
];

const INCLUDED = [
  {
    icon: Wallet,
    title: 'No commission on bookings',
    body: 'Keep 100% of what you earn from every booking. We never take a cut — there are no commissions, ever.',
  },
  {
    icon: BadgeCheck,
    title: 'No subscriptions',
    body: 'No monthly fees, no recurring charges, no lock-in contracts. You only ever pay per day, per listing.',
  },
  {
    icon: Gift,
    title: 'First listing free for 30 days',
    body: 'Your first listing on NZ OnHire is free for 30 days — no credit card required. One active listing with full features, NZ-wide.',
  },
  {
    icon: Clock,
    title: 'Extend anytime',
    body: 'Need more time? Extend any listing in 7-day increments, whenever you like, straight from your dashboard.',
  },
  {
    icon: Receipt,
    title: 'GST-inclusive pricing',
    body: 'All displayed prices are in NZD and include 15% GST. Tax-compliant invoices are generated for every payment.',
  },
  {
    icon: Smartphone,
    title: 'Mobile-optimised listings',
    body: 'Every listing looks great on any device, so renters can browse and book whether they’re at home or on the go.',
  },
];

const FAQS = [
  {
    q: 'Is the first listing really free?',
    a: 'Yes. Your first listing on NZ OnHire is free for 30 days, and no credit card is required to get started. You get one active listing with full features — contact & callback requests, photo uploads, and NZ-wide visibility on search and map. After 30 days you can extend it, or list additional listings for just $1 a day.',
  },
  {
    q: 'How much do extra listings cost?',
    a: `Just ${formatNZDShort(DAILY_RATE_CENTS)} NZD per day per listing. You choose how long to run it: a minimum of ${MIN_DAYS} days, up to a full year (${MAX_DAYS} days). You only pay for the days you want.`,
  },
  {
    q: 'Do you take a commission on bookings?',
    a: 'No. There are no commissions and no subscriptions on NZ OnHire. You keep everything you earn from your bookings — you only pay the per-day listing fee.',
  },
  {
    q: 'Can I extend a listing once it’s live?',
    a: 'Yes. Extend any listing from your dashboard in 7-day increments (or longer), whenever you need more time.',
  },
  {
    q: 'Are the prices shown GST-inclusive?',
    a: 'Yes. All prices are in NZD and include 15% GST. Tax-compliant invoices are generated automatically for every payment.',
  },
];

export default function PricingPage() {
  return (
    <div className="bg-white">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-slate-100">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-brand-50/60 via-white to-white"
        />
        <div className="container-wide relative py-16 sm:py-20 lg:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <Badge
              variant="default"
              className="mb-4 gap-1.5 bg-brand-50 px-3 py-1 text-sm text-brand-700"
            >
              <Sparkles size={14} /> Pricing for listers
            </Badge>
            <h1 className="font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              First listing free, then {formatNZDShort(DAILY_RATE_CENTS)} a day
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg leading-relaxed text-slate-600">
              Your first listing on NZ OnHire is free for 30 days — no credit
              card required. Every additional listing costs just{' '}
              {formatNZDShort(DAILY_RATE_CENTS)} NZD per day — pay for as few as{' '}
              {MIN_DAYS} days or up to a full year. No commissions, no
              subscriptions, no lock-in.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                <Check size={15} className="text-brand-500" /> No commissions
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                <Check size={15} className="text-brand-500" /> No subscriptions
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                <Check size={15} className="text-brand-500" /> First listing free
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                <Check size={15} className="text-brand-500" /> No card required
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 shadow-card">
                <Check size={15} className="text-brand-500" /> All prices
                GST-inclusive
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Headline pricing card */}
      <section className="container-wide -mt-8 sm:-mt-12">
        <Card className="overflow-hidden border-slate-200 shadow-marketplace-hover">
          <div className="grid md:grid-cols-2">
            {/* Free first listing */}
            <div className="p-8 sm:p-10">
              <Badge className="gap-1 bg-brand-50 px-2.5 py-0.5 text-xs text-brand-700">
                <Gift size={14} /> First listing
              </Badge>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold tracking-tight text-slate-900">
                  Free
                </span>
                <span className="text-sm text-slate-500">
                  30 days · no card required
                </span>
              </div>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                Your first listing on NZ OnHire is free for 30 days — no credit
                card required to get started. It comes fully featured and NZ-wide.
              </p>
              <ul className="mt-5 space-y-2.5">
                {FREE_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-100">
                      <Check size={13} className="text-brand-600" />
                    </span>
                    <span className="leading-relaxed text-slate-700">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Additional listings */}
            <div className="border-t border-slate-200 bg-slate-50/60 p-8 sm:p-10 md:border-l md:border-t-0">
              <Badge className="gap-1 bg-accent-50 px-2.5 py-0.5 text-xs text-accent-700">
                <Tag size={14} /> Extra listings
              </Badge>
              <div className="mt-5 flex items-baseline gap-2">
                <span className="font-display text-5xl font-bold tracking-tight text-slate-900">
                  {formatNZDShort(DAILY_RATE_CENTS)}
                </span>
                <span className="text-sm text-slate-500">NZD / day</span>
              </div>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                Every listing after your free one is just {formatNZDShort(DAILY_RATE_CENTS)}{' '}
                NZD per day. Pay for as few as {MIN_DAYS} days or up to a full
                year — you’re in control, with no commission on bookings.
              </p>
              <ul className="mt-5 space-y-2.5">
                {EXTRA_FEATURES.map((feature) => (
                  <li key={feature} className="flex items-start gap-3 text-sm">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-100">
                      <Check size={13} className="text-accent-700" />
                    </span>
                    <span className="leading-relaxed text-slate-700">{feature}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <Separator className="bg-slate-200" />

          <div className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row sm:p-8">
            <p className="text-sm font-medium text-slate-700">
              No commissions. No subscriptions. Just pay per day.
            </p>
            <div className="flex w-full gap-3 sm:w-auto">
              <Link href="/lister" className="flex-1 sm:flex-none">
                <Button
                  size="lg"
                  className="w-full bg-slate-900 text-white hover:bg-slate-800 sm:w-auto"
                >
                  List your gear <ArrowRight size={18} className="ml-1" />
                </Button>
              </Link>
              <Link href="/listings" className="flex-1 sm:flex-none">
                <Button size="lg" variant="outline" className="w-full sm:w-auto">
                  Browse listings
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      </section>

      {/* Choose your duration */}
      <section className="container-wide py-16 sm:py-20">
        <div className="mb-10 text-center">
          <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
            Choose how long to list
          </h2>
          <p className="mx-auto mt-3 max-w-2xl text-slate-600">
            Pay {formatNZDShort(DAILY_RATE_CENTS)} NZD per day per listing. Pick
            a duration that suits you — from a single week up to a full year.
          </p>
        </div>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {DURATIONS.map((d) => (
            <DurationCard key={d.days} duration={d} />
          ))}
        </div>
        <p className="mt-8 text-center text-sm text-slate-500">
          All amounts in NZD and include 15% GST. Listings can run between{' '}
          {MIN_DAYS} and {MAX_DAYS} days.
        </p>
      </section>

      {/* What's included */}
      <section className="border-y border-slate-100 bg-slate-50/60">
        <div className="container-wide py-16 sm:py-20">
          <div className="mb-10 text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              What you get
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Simple, honest pricing with nothing hidden — here’s everything
              included when you list on NZ OnHire.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {INCLUDED.map((item) => (
              <Card
                key={item.title}
                className="h-full border-slate-200 bg-white p-6 shadow-marketplace-soft hover:shadow-marketplace-hover"
              >
                <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <item.icon size={22} />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {item.body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-wide py-16 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <div className="mb-10 text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900">
              Pricing questions, answered
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-slate-600">
              Everything you need to know about listing and earning on NZ OnHire.
            </p>
          </div>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-card">
            {FAQS.map((faq) => (
              <div key={faq.q} className="p-6">
                <h3 className="flex items-start gap-3 text-base font-semibold text-slate-900">
                  <HelpCircle size={18} className="mt-0.5 shrink-0 text-brand-500" />
                  {faq.q}
                </h3>
                <p className="mt-2 pl-7 text-sm leading-relaxed text-slate-600">
                  {faq.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA band */}
      <section className="border-t border-slate-100">
        <div className="container-wide py-16 sm:py-20">
          <div className="relative overflow-hidden rounded-3xl bg-brand-600 px-6 py-14 text-center shadow-marketplace-hover sm:px-16">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-br from-brand-500 via-brand-600 to-brand-700"
            />
            <div className="relative mx-auto max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
                Ready to list your gear?
              </h2>
              <p className="mx-auto mt-4 max-w-xl text-lg text-brand-100">
                Your first listing is free for 30 days — no credit card required
                — and every listing after that is just{' '}
                {formatNZDShort(DAILY_RATE_CENTS)} a day. No commissions, no
                subscriptions — list in minutes.
              </p>
              <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Link href="/lister">
                  <Button size="lg" className="bg-white text-brand-700 hover:bg-brand-50">
                    List your gear <ArrowRight size={18} className="ml-1" />
                  </Button>
                </Link>
                <Link href="/listings">
                  <Button
                    size="lg"
                    variant="outline"
                    className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white"
                  >
                    Browse listings
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

function DurationCard({ duration: d }: { duration: Duration }) {
  return (
    <Card
      className={
        'relative flex h-full flex-col border p-6 transition-shadow ' +
        (d.popular
          ? 'border-brand-300 bg-white shadow-marketplace-hover'
          : 'border-slate-200 bg-white shadow-marketplace-soft hover:shadow-marketplace-hover')
      }
    >
      {d.popular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <Badge className="gap-1 bg-brand-500 px-3 py-1 text-xs text-white shadow-card">
            <Sparkles size={12} /> Most popular
          </Badge>
        </div>
      )}

      <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
        <Calendar size={22} />
      </div>
      <p className="text-sm font-semibold text-slate-900">{d.label}</p>
      <p className="text-xs text-slate-400">{d.sublabel}</p>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span className="font-display text-3xl font-bold tracking-tight text-slate-900">
          {formatNZDShort(DAILY_RATE_CENTS * d.days)}
        </span>
        <span className="text-sm text-slate-500">NZD</span>
      </div>
      <p className="mt-1 text-xs text-slate-400">
        at {formatNZDShort(DAILY_RATE_CENTS)}/day
      </p>

      <div className="mt-6 pt-2">
        <Link href="/lister" className="block">
          <Button
            variant={d.popular ? 'default' : 'outline'}
            className="w-full"
          >
            List for {d.label}
          </Button>
        </Link>
      </div>
    </Card>
  );
}
