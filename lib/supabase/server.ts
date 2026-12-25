import { cookies } from 'next/headers';
import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient as createPlainClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL, hasSupabase } from './env';
import { ADMIN_MS, USER_MS, timedFetch } from './timeout';

/** Cliente con la sesión del usuario (cookies). */
export async function createClient(defer?: (write: () => void) => void) {
  if (!hasSupabase) return null;
  const cookieStore = await cookies();
  return createServerClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    // Each OAuth tab must redeem the verifier from its own sign-in attempt.
    auth: { experimental: { appendPkceFlowIdToRedirects: true } },
    global: { fetch: timedFetch(USER_MS) },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        if (defer) {
          const batch: { name: string; value: string; options: CookieOptions }[] = cookiesToSet;
          defer(() => batch.forEach(({ name, value, options }) => cookieStore.set(name, value, options)));
          return;
        }
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Llamado desde un Server Component: el middleware refresca la sesión.
        }
      },
    },
  });
}

/** Cliente de administrador (solo servidor). Úsalo después de verificar permisos. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!SUPABASE_URL || !key) return null;
  return createPlainClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: timedFetch(ADMIN_MS) } });
}

export async function getUser() {
  const supabase = await createClient();
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}

export function isAdmin(email: string | null | undefined) {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
