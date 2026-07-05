import { NextResponse } from 'next/server';

export async function GET() {
  console.log('[TEST] Route handler reached');
  try {
    const { createServerClient } = await import('@supabase/ssr');
    console.log('[TEST] createServerClient imported');
    const { cookies } = await import('next/headers');
    console.log('[TEST] cookies imported');
    const cookieStore = cookies();
    console.log('[TEST] cookieStore:', !!cookieStore);
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll() {},
        },
      },
    );
    console.log('[TEST] supabase created');
    const { data: { user } } = await supabase.auth.getSession();
    console.log('[TEST] getSession done, user:', !!user);
    return NextResponse.json({ ok: true, hasUser: !!user });
  } catch (err) {
    console.error('[TEST] Error:', err);
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
