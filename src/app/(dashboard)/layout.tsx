'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { DashboardSidebar } from '@/components/layout/DashboardSidebar';
import { Header } from '@/components/layout/Header';
import type { User } from '@supabase/supabase-js';

const NO_SIDEBAR_PATHS = ['/'];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      setUser(data.user);
      if (!data.user) router.replace('/login');
      setLoading(false);
    })();
  }, [router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const hideSidebar = NO_SIDEBAR_PATHS.includes(pathname);

  return (
    <div className="flex min-h-screen bg-slate-50">
      {!hideSidebar && <DashboardSidebar user={null} />}
      <div className="flex flex-1 flex-col">
        <Header />
        <div className={hideSidebar ? 'flex-1' : 'flex-1 p-6'}>{children}</div>
      </div>
    </div>
  );
}