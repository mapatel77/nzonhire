import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/**
 * Handles Supabase OAuth callback — exchanges the auth code for a session,
 * then redirects to the intended page.
 */
export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const redirect = requestUrl.searchParams.get('redirect') ?? '/dashboard';

  if (code) {
    const cookies: Record<string, string> = {};
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return Object.entries(cookies).map(([name, value]) => ({ name, value }));
          },
          setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
            cookiesToSet.forEach(({ name, value }: { name: string; value: string; options?: Record<string, unknown> }) => {
              cookies[name] = value;
            });
          },
        },
      },
    );
    await supabase.auth.exchangeCodeForSession(code);
  }

  return NextResponse.redirect(new URL(redirect, requestUrl.origin));
}