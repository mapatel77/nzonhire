'use client';

import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import type { User } from '@supabase/supabase-js';

const NO_SIDEBAR_PATHS = ['/'];

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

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

  const hideSidebar = NO_SIDEBAR_PATHS.includes(pathname);

  // If not signed in: standard public layout (header + footer, no sidebar)
  if (!user) {
    return (
      <div className="flex min-h-screen flex-col">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />
      </div>
    );
  }

  // Signed in: dashboard-style layout (sidebar + header, no footer)
  return (
    <div className="flex min-h-screen bg-slate-50">
      {!hideSidebar && <DashboardSidebar user={null} />}
      <div className="flex flex-1 flex-col">
        <Header />
        <div className="flex-1 p-6">{children}</div>
      </div>
    </div>
  );
}