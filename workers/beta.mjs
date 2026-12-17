import app from '../.open-next/worker.js';

export default {
  async fetch(request, env, ctx) {
    if (env.STRIPE_SECRET_KEY && !/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY)) {
      return new Response('La beta solo admite Stripe de prueba.', { status: 503 });
    }
    const result = await app.fetch(request, env, ctx);
    if (result.status === 101) return result;
    const response = new Response(result.body, result);
    response.headers.set('X-Robots-Tag','noindex, nofollow');
    return response;
  },
  async scheduled(_event, env, ctx) {
    if (env.ALERTS_ENABLED !== 'true' || !env.CRON_SECRET) return;
    const url = new URL('/api/cron/alerts', env.BETA_ORIGIN);
    if (!url.hostname.startsWith('pichea-migration-c041.') || !url.hostname.endsWith('.workers.dev')) throw new Error('Invalid beta origin');
    const response = await app.fetch(new Request(url, {
      headers: { Authorization: 'Bearer ' + env.CRON_SECRET }
    }), env, ctx);
    if (!response.ok) throw new Error('Alerts failed: ' + response.status);
  },
};
