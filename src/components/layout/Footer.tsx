import Link from 'next/link';

export function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-slate-50">
      <div className="container-wide py-12">
        <div className="grid gap-8 md:grid-cols-4">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="text-lg font-bold text-brand-500">NZ</span>
              <span className="text-lg font-semibold text-slate-800">OnHire</span>
            </div>
            <p className="text-sm text-slate-600">
              Hire Anything, Anyone, Any Place in New Zealand.
            </p>
            <p className="mt-2 text-xs text-slate-400">All prices in NZD (incl. GST)</p>
          </div>

          {/* Browse */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Browse</h4>
            <ul className="space-y-2">
              {[
                { href: '/listings', label: 'All Listings' },
                { href: '/listings?category=tools-equipment', label: 'Tools & Equipment' },
                { href: '/listings?category=venues-spaces', label: 'Venues & Spaces' },
                { href: '/listings?category=services-professionals', label: 'Services' },
                { href: '/listings?category=vehicles-transport', label: 'Vehicles' },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-600 hover:text-brand-500 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* For Owners */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">For Owners</h4>
            <ul className="space-y-2">
              {[
                { href: '/lister', label: 'List Your Gear' },
                { href: '/lister/onboarding', label: 'Get Started' },
                { href: '/lister/earnings', label: 'Earnings' },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-600 hover:text-brand-500 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="mb-3 text-sm font-semibold text-slate-900">Legal</h4>
            <ul className="space-y-2">
              {[
                { href: '/privacy', label: 'Privacy Policy' },
                { href: '/terms', label: 'Terms of Service' },
              ].map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm text-slate-600 hover:text-brand-500 transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="mt-8 border-t border-slate-200 pt-8">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <p className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()} NZ OnHire. Operates in compliance with the{' '}
              <span className="font-medium">Privacy Act 2020</span>.
            </p>
            <p className="text-xs text-slate-400">
              Secure payments powered by Stripe · GST registered
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}