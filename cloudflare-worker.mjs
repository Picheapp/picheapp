import app from './.open-next/worker.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    // Stay in demo mode by default. Refuse configuration that reuses a production service.
    const configuredRef = String(env.NEXT_PUBLIC_SUPABASE_URL ?? '').match(/^https:\/\/([a-z0-9-]+)\.supabase\.co\/?$/i)?.[1];
    if ((env.NEXT_PUBLIC_SUPABASE_URL && (!configuredRef || configuredRef !== env.PICHEA_BETA_SUPABASE_PROJECT_REF || configuredRef === 'fyxmsqeciembhosdhfyy')) ||
        (!env.NEXT_PUBLIC_SUPABASE_URL && (env.SUPABASE_SERVICE_ROLE_KEY || env.SUPABASE_SECRET_KEY)) ||
        /^(rk|sk)_live_/.test(String(env.STRIPE_SECRET_KEY ?? ''))) {
      return new Response('Beta configuration is not isolated.', { status: 503, headers: { 'X-Robots-Tag': 'noindex, nofollow' } });
    }
    if (url.pathname === '/api/cron/alerts' && env.PICHEA_CRON_ENABLED !== 'true') {
      return new Response(null, {status: 404, headers: { 'X-Robots-Tag': 'noindex, nofollow' }});
    }
    const response = await app.fetch(request, env, ctx);
    const beta = new Response(response.body, response);
    beta.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return beta;
  },
  async scheduled(_controller, env, ctx) {
    // Never attach real delivery credentials to a beta or auto-enable this schedule.
    if (env.PICHEA_CRON_ENABLED !== 'true' || !env.CRON_SECRET || !env.PICHEA_BETA_ORIGIN) return;
    const origin = new URL(env.PICHEA_BETA_ORIGIN);
    if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.workers.dev')) return;
    const endpoint = new URL('/api/cron/alerts', origin);
    const response = await this.fetch(new Request(endpoint, {
      headers: { authorization: `Bearer ${env.CRON_SECRET}` },
    }), env, ctx);
    if (!response.ok) throw new Error('Pichea beta job failed');
  },
};
