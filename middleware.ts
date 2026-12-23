import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Robots de copiado y de SEO agresivo que no traen visitas y cargan la base de datos.
// Google, Bing, Apple, DuckDuckGo y las vistas previas de redes sociales siguen entrando.
const BLOCKED_AGENTS = /python-requests|python-urllib|aiohttp|httpx|scrapy|go-http-client|libwww-perl|wget|curl\/|java\/|headlesschrome|phantomjs|bytespider|ahrefsbot|semrushbot|mj12bot|dotbot|petalbot|dataforseobot|blexbot|serpstatbot|barkrowler|megaindex|zoominfobot|imagesiftbot|seekportbot|sogou|yisouspider|claudebot|gptbot|ccbot|meta-externalagent|anthropic-ai|omgilibot|diffbot|timpibot|velenpublicwebcrawler|webzio|friendlycrawler/i;

const AUTH_TIMEOUT_MS = 4000;

export async function middleware(request: NextRequest) {
  const isApi = request.nextUrl.pathname.startsWith('/api/');
  if (!isApi) {
    const agent = request.headers.get('user-agent') || '';
    if (!agent.trim() || BLOCKED_AGENTS.test(agent)) {
      return new NextResponse('Acceso bloqueado.', { status: 403, headers: { 'cache-control': 'no-store' } });
    }
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;

  // Solo quien tiene sesión necesita refrescarla. Las visitas sin sesión (y los robots)
  // no tocan Supabase Auth aquí.
  const hasSession = request.cookies.getAll().some(({ name }) => name.startsWith('sb-') && name.includes('-auth-token'));
  if (!hasSession) return response;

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

  // Si Auth está lento o caído, se sigue sin refrescar en vez de colgar la página.
  await Promise.race([
    supabase.auth.getUser().catch(() => null),
    new Promise((resolve) => setTimeout(resolve, AUTH_TIMEOUT_MS)),
  ]);
  return response;
}

export const config = {
  matcher: [
    '/perfil/:path*', '/comunidad/:path*', '/recompensas', '/panel/:path*', '/admin/:path*', '/sistema/:path*', '/vender/:path*', '/mensajes/:path*',
    '/publicar/:path*', '/negocio/:path*', '/reclamar/:path*', '/clasificados/:path*', '/tareas/:path*',
    '/eventos/:path*', '/boleto/:path*', '/reserva/:path*', '/citas/:path*', '/planes', '/pago/:path*', '/api/fav', '/entrar/:path*', '/auth/:path*',
    // Páginas públicas pesadas: aquí solo se filtran robots (no hay sesión que refrescar sin cookie).
    '/explorar/:path*', '/buscar', '/mapa', '/fin-de-semana', '/negocios/:path*', '/noticias/:path*', '/pueblo/:path*', '/market/:path*', '/ofertas/:path*',
  ],
};
