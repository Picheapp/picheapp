import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === '/') {
    if (process.env.PICHEA_COMMERCE_ENABLED === '1' && process.env.PICHEA_COMMERCE_DOMAINS) {
      try {
        // Only domains already verified by the platform's hosting provider.
        const domains = JSON.parse(process.env.PICHEA_COMMERCE_DOMAINS);
        const slug = domains[request.nextUrl.hostname.toLowerCase()];
        if (typeof slug === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
          const dest = request.nextUrl.clone();
          dest.pathname = '/web/' + slug;
          return NextResponse.rewrite(dest);
        }
      } catch { /* Malformed configuration must not take down the homepage. */ }
    }
    return NextResponse.next();
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: [
    '/',
    '/perfil/:path*', '/comunidad/:path*', '/recompensas', '/panel/:path*', '/admin/:path*', '/sistema/:path*', '/vender/:path*', '/mensajes/:path*',
    '/publicar/:path*', '/negocio/:path*', '/reclamar/:path*', '/clasificados/:path*', '/tareas/:path*',
    '/eventos/:path*', '/boleto/:path*', '/reserva/:path*', '/planes', '/pago/:path*', '/api/fav', '/entrar/:path*', '/auth/:path*',
  ],
};
