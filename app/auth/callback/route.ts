import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { completeLogin } from '@/lib/social-login';
import { mobileReturn } from './mobile';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  if (searchParams.get('app') === '1') {
    return mobileReturn(searchParams, request.headers.get('accept-language')?.startsWith('en') ?? false);
  }
  const target = await completeLogin(searchParams, async code => {
    const supabase = await createClient();
    if (!supabase) return false;
    const flowId = searchParams.get('sb_flow_id');
    const { data, error } = await supabase.auth.exchangeCodeForSession(code, flowId ? { flowId } : undefined);
    return !error && !!data.session;
  });
  // An explicit empty fragment discards the provider's error fragment on redirect.
  return NextResponse.redirect(origin + target + (target.includes('#') ? '' : '#'), {
    status: 303, headers: { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}
