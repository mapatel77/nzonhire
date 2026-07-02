'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Search,
  Heart,
  MessageSquare,
  Settings,
  LogOut,
  LayoutDashboard,
  Package,
  Calendar,
  DollarSign,
  PlusCircle,
  Menu,
  X,
  ChevronRight,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { supabase } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const dashboardNav: NavItem[] = [
  { label: 'Dashboard', href: '/dashboard', icon: <Home size={18} /> },
  { label: 'My Bookings', href: '/dashboard/bookings', icon: <Package size={18} /> },
  { label: 'Saved', href: '/dashboard/saved', icon: <Heart size={18} /> },
  { label: 'Profile', href: '/dashboard/profile', icon: <Settings size={18} /> },
];

const listerNav: NavItem[] = [
  { label: 'My Listings', href: '/lister/listings', icon: <LayoutDashboard size={18} /> },
  { label: 'New Listing', href: '/lister/listings/new', icon: <PlusCircle size={18} /> },
  { label: 'Bookings', href: '/lister/bookings', icon: <Package size={18} /> },
  { label: 'Calendar', href: '/lister/calendar', icon: <Calendar size={18} /> },
  { label: 'Earnings', href: '/lister/earnings', icon: <DollarSign size={18} /> },
];

interface DashboardSidebarProps {
  user?: { full_name?: string | null; email?: string } | null;
}

export function DashboardSidebar({ user: userProp }: DashboardSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [displayUser, setDisplayUser] = useState<{ full_name?: string | null; email?: string } | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) return;
      // Prefer prop, otherwise fetch full name from users table
      if (userProp?.full_name) {
        setDisplayUser({ full_name: userProp.full_name, email: userProp.email ?? authUser.email });
        return;
      }
      const { data: profile } = await supabase
        .from('users')
        .select('full_name, email')
        .eq('id', authUser.id)
        .maybeSingle();
      setDisplayUser({ full_name: profile?.full_name ?? null, email: profile?.email ?? authUser.email });
    })();
  }, [userProp]);

  const isActive = (href: string) => pathname === href || (href !== '/' && pathname.startsWith(href + '/') && pathname.length > href.length);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    window.location.href = '/';
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Logo */}
      <div className="flex h-16 items-center border-b border-slate-200 px-4">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-xl font-bold text-brand-500">NZ</span>
          <span className="text-xl font-semibold text-slate-800">OnHire</span>
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4">
        <div className="px-3 pb-2">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Overview</p>
          {dashboardNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
              onClick={() => setMobileOpen(false)}
            >
              <span className={isActive(item.href) ? 'text-brand-600' : 'text-slate-400'}>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>

        <div className="px-3 pb-2 pt-4">
          <p className="mb-2 px-2 text-xs font-semibold uppercase tracking-wider text-slate-400">For Listers</p>
          {listerNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive(item.href)
                  ? 'bg-brand-50 text-brand-700'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
              onClick={() => setMobileOpen(false)}
            >
              <span className={isActive(item.href) ? 'text-brand-600' : 'text-slate-400'}>{item.icon}</span>
              {item.label}
            </Link>
          ))}
        </div>

        <div className="px-3 pb-2 pt-4">
          <Link
            href="/messages"
            className={`mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
              isActive('/messages')
                ? 'bg-brand-50 text-brand-700'
                : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
            }`}
            onClick={() => setMobileOpen(false)}
          >
            <MessageSquare size={18} className={isActive('/messages') ? 'text-brand-600' : 'text-slate-400'} />
            Messages
          </Link>
        </div>
      </nav>

      {/* User footer */}
      <div className="border-t border-slate-200 p-4">
        <div className="mb-3 flex items-center gap-3">
          <Avatar className="h-9 w-9 bg-brand-100 text-brand-700 text-sm font-medium">
            {displayUser?.full_name?.charAt(0).toUpperCase() ?? displayUser?.email?.charAt(0).toUpperCase() ?? 'U'}
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="truncate text-sm font-medium text-slate-900">{displayUser?.full_name ?? displayUser?.email ?? 'User'}</p>
            <p className="truncate text-xs text-slate-500">{displayUser?.email ?? ''}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-slate-600 hover:text-red-600"
          onClick={handleSignOut}
        >
          <LogOut size={16} className="mr-2" />
          Sign out
        </Button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:border-r md:border-slate-200 md:bg-white">
        <SidebarContent />
      </aside>

      {/* Mobile hamburger */}
      <div className="md:hidden">
        <Button variant="ghost" size="sm" onClick={() => setMobileOpen(true)} className="ml-2">
          <Menu size={20} />
        </Button>

        {/* Mobile overlay */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex">
            <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
            <aside className="relative flex w-64 flex-col bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-slate-200 p-4">
                <span className="font-bold text-brand-500">NZ OnHire</span>
                <Button variant="ghost" size="sm" onClick={() => setMobileOpen(false)}>
                  <X size={20} />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <SidebarContent />
              </div>
            </aside>
          </div>
        )}
      </div>
    </>
  );
}