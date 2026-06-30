import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import Link from 'next/link';

export default async function MessagesPage() {
  const cookieStore = cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }: { name: string; value: string; options?: Record<string, unknown> }) =>
              cookieStore.set(name, value, options as Parameters<typeof cookieStore.set>[2])
            );
          } catch {}
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return <div className="p-6"><p className="text-slate-500">Sign in to view your messages.</p></div>;

  // Get all conversations where user is renter or lister
  const { data: bookings } = await (supabase as any)
    .from('bookings')
    .select(`
      id, starts_at, ends_at, status,
      listings(id, title, listing_media(storage_path)),
      renter_id, lister_id
    `)
    .or(`renter_id.eq.${user.id},lister_id.eq.${user.id}`)
    .order('created_at', { ascending: false });

  const conversations = bookings ?? [];

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
      {conversations.length === 0 ? (
        <div className="rounded-xl border border-slate-200 py-12 text-center">
          <p className="text-slate-500">No conversations yet</p>
        </div>
      ) : (
        <div className="space-y-2">
          {conversations.map((conv: any) => (
            <Link
              key={conv.id}
              href={`/messages/${conv.id}`}
              className="flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 hover:shadow-card transition-all"
            >
              <div className="h-12 w-12 rounded-lg bg-slate-100 flex items-center justify-center text-lg">
                {conv.listings?.listing_media?.[0]?.storage_path ? '📦' : '💬'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-medium text-slate-900 truncate">{conv.listings?.[0]?.title ?? 'Booking'}</p>
                <p className="text-sm text-slate-500">
                  {conv.status === 'pending' ? 'Awaiting confirmation' : conv.status}
                </p>
              </div>
              <span className="text-xs text-slate-400">→</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}