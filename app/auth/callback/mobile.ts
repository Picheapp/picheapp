import { isAppCode } from '@/lib/social-login';

// Installed Capacitor builds open external providers in a different cookie jar.
// Only the app holding the original PKCE verifier can redeem this one-time code.
// Keep this response isolated from the site layout, analytics and external assets.
export function mobileReturn(params: URLSearchParams, english: boolean) {
  const code = params.get('code');
  const error = params.get('error') || params.get('error_code');
  const ok = !error && isAppCode(code);
  const nonce = crypto.randomUUID();
  const t = (es: string, en: string) => english ? en : es;
  const message = ok
    ? t('Copia este código de un solo uso, vuelve a la app de Pichea y pégalo allí. No lo compartas con nadie.',
        'Copy this one-time code, return to the Pichea app and paste it there. Never share it with anyone.')
    : error === 'access_denied'
      ? t('Cancelaste la entrada. Puedes volver a la app.', 'Sign-in canceled. You can return to the app.')
      : t('No pudimos completar la entrada. Vuelve a la app e intenta otra vez.', 'Sign-in failed. Return to the app and try again.');

  return new Response(`<!doctype html>
<html lang="${english ? 'en' : 'es'}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Pichea</title>
<style nonce="${nonce}">
body{font:17px/1.5 system-ui,sans-serif;margin:12vh auto;max-width:420px;padding:20px;color:#151a23}
h1{font-size:26px}input,button{display:block;box-sizing:border-box;width:100%;border-radius:14px;padding:14px}
input{font:14px monospace;background:#f4f5f7;border:1px solid #cacfd8}
button{font:inherit;font-weight:700;border:0;background:#000;color:#fff;margin-top:12px;cursor:pointer}
</style></head>
<body><main><b>PICHEA</b><h1>${t('Vuelve a la app', 'Return to the app')}</h1><p>${message}</p>
${ok ? `<input readonly aria-label="${t('Código','Code')}" value="${code}">
<button type="button" aria-live="polite">${t('Copiar código','Copy code')}</button>` : ''}
</main><script nonce="${nonce}">
history.replaceState(null, '', location.pathname);
const button = document.querySelector('button');
if (button) button.onclick = async () => {
  const input = document.querySelector('input');
  try {
    await navigator.clipboard.writeText(input.value);
    button.textContent = '${t('Código copiado', 'Code copied')}';
  } catch {
    input.select();
    button.textContent = '${t('Selecciona Copiar y vuelve a la app', 'Choose Copy and return to the app')}';
  }
};
</script></body></html>`, {headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; frame-ancestors 'none'; base-uri 'none'`,
    'Cache-Control': 'no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex',
  }});
}
