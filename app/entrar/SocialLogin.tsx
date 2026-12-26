'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { T, useLocale } from '@/components/I18n';
import { createClient } from '@/lib/supabase/client';
import { isAppCode, type SocialProvider } from '@/lib/social-login';
import styles from './SocialLogin.module.css';

function platform() {
  const cap = (window as Window & { Capacitor?: { getPlatform?(): string } }).Capacitor;
  return cap?.getPlatform?.() ?? 'web';
}

function inlineApple() {
  return (window as Window & { webkit?: { messageHandlers?: { picheaInlineApple?: { postMessage(message: string): void } } } })
    .webkit?.messageHandlers?.picheaInlineApple;
}

function ProviderIcon({ provider }: { provider: SocialProvider }) {
  if (provider === 'apple') return (
    <svg width="19" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.05 12.54c.03 3.24 2.84 4.32 2.87 4.33-.02.08-.45 1.55-1.48 3.07-.89 1.31-1.82 2.62-3.29 2.65-1.45.03-1.92-.86-3.58-.86-1.65 0-2.18.83-3.55.89-1.42.05-2.51-1.43-3.41-2.74-1.86-2.69-3.28-7.6-1.38-10.91.94-1.64 2.63-2.68 4.46-2.71 1.39-.03 2.71.94 3.57.94.85 0 2.44-1.17 4.12-1  .71.03 2.69.29 3.96 2.15-.1.06-2.36 1.38-2.33 4.19zM14.57 4.44c.75-.91 1.26-2.17 1.12-3.44-1.09.04-2.42.73-3.21 1.64-.7.8-1.33 2.09-1.17 3.33 1.22.1 2.48-.62 3.26-1.53z"/>
    </svg>
  );
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

const labels = { google: 'Google', apple: 'Apple' };
const appKey = 'pichea:pending-login';
type Attempt = { provider: SocialProvider; flowId: string; expires: number };

type Props = {
  appearance?: 'default' | 'entry';
  next: string;
  disabled: boolean;
  onBusy: (busy: boolean) => void;
  clearMessage: () => void;
};

export default function SocialLogin({ appearance = 'default', next, disabled, onBusy, clearMessage }: Props) {
  const { locale } = useLocale();
  const [ios, setIos] = useState(false);
  const [nativeInline, setNativeInline] = useState(false);
  const [pending, setPending] = useState<SocialProvider | null>(null);
  const [waiting, setWaiting] = useState<Attempt | null>(null);
  const [error, setError] = useState('');

  function waitForCode(attempt: Attempt | null) {
    setWaiting(attempt);
    try {
      if (attempt) sessionStorage.setItem(appKey, JSON.stringify(attempt));
      else sessionStorage.removeItem(appKey);
    } catch { /* The current page can still complete the flow. */ }
  }

  useEffect(() => {
    const os = platform();
    setIos(os === 'ios');
    setNativeInline(os === 'ios' && !!inlineApple());
    if (os === 'android' || os === 'ios') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(appKey) || 'null');
        if (saved?.expires > Date.now() && (saved.provider === 'google' || saved.provider === 'apple') &&
            typeof saved.flowId === 'string') setWaiting(saved);
      } catch { /* Session storage is optional. */ }
    }
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) { setPending(null); onBusy(false); }
    }
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, [onBusy]);

  function busy(provider: SocialProvider | null) {
    setPending(provider);
    onBusy(!!provider);
  }

  async function start(provider: SocialProvider) {
    if (disabled || pending) return;
    clearMessage();
    setError('');
    busy(provider);
    const native = ['ios', 'android'].includes(platform());
    try {
      const params = new URLSearchParams({ provider });
      if (native) params.set('app', '1');
      else params.set('next', next);
      const response = await fetch('/api/auth/social?' + params, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error();
      const { url, flowId } = await response.json();
      // Capacitor opens these external domains in the system browser.
      if (native) waitForCode({ provider, flowId, expires: Date.now() + 10 * 60 * 1000 });
      window.location.assign(url);
      if (native) busy(null);
    } catch {
      waitForCode(null);
      busy(null);
      setError(locale === 'en'
        ? `${labels[provider]} sign-in is unavailable. Try again or use your email.`
        : `No pudimos conectar con ${labels[provider]}. Intenta otra vez o entra con tu email.`);
    }
  }

  async function finish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!waiting || disabled || pending) return;
    const code = String(new FormData(event.currentTarget).get('code') || '').trim();
    if (!isAppCode(code)) {
      setError(locale === 'en' ? 'Paste the complete code from Pichea.' : 'Pega el código completo de Pichea.');
      return;
    }
    busy(waiting.provider);
    setError('');
    try {
      const result = await createClient()?.auth.exchangeCodeForSession(code, { flowId: waiting.flowId });
      if (!result?.data.session || result.error) throw new Error();
      waitForCode(null);
      window.location.replace(next);
    } catch {
      waitForCode(null);
      busy(null);
      setError(locale === 'en' ? 'This code is no longer valid. Sign in again.' : 'Este código ya no funciona. Inicia sesión de nuevo.');
    }
  }

  return (
    <div className={styles.options}>
      {waiting ? (
        <form className={styles.options} onSubmit={finish}>
          <label htmlFor="app-code"><T es="Pega el código que aparece en el navegador al terminar con" en="Paste the code shown in the browser after signing in with" /> {labels[waiting.provider]}</label>
          <input id="app-code" name="code" required maxLength={64} spellCheck={false} autoCapitalize="none" autoComplete="off" />
          <button type="submit" className={styles.apple} disabled={disabled}>
            {pending ? <T es="Verificando…" en="Verifying…"/> : <T es="Completar entrada" en="Finish signing in"/>}
          </button>
          <button type="button" className={styles.google} disabled={disabled} onClick={() => { waitForCode(null); setError(''); }}>
            <T es="Cancelar" en="Cancel"/>
          </button>
        </form>
      ) : <div className={styles.providers} data-entry-providers={appearance === 'entry' ? 'stacked' : undefined}>{(appearance === 'entry' ? ['apple', 'google'] as const : ['google', 'apple'] as const).map(provider => {
        // TestFlight presents Apple's native button on /entrar, including token revocation support.
        if (ios && !nativeInline && provider === 'apple' && window.location.pathname === '/entrar') return null;
        return (
          <button key={provider} type="button" className={styles[provider]} disabled={disabled}
            aria-busy={pending === provider} onClick={() => {
              if (ios && provider === 'apple' && nativeInline && window.location.pathname === '/entrar') {
                inlineApple()?.postMessage('signIn');
              } else if (ios && provider === 'apple') window.location.assign('/entrar?next=' + encodeURIComponent(next));
              else void start(provider);
            }}>
            <ProviderIcon provider={provider}/>
            <span>{pending === provider ? <T es="Conectando con" en="Connecting to"/> : <T es="Continuar con" en="Continue with"/>} {labels[provider]}</span>
          </button>
        );
      })}</div>}
      {error && <div role="alert" className={styles.error}>{error}</div>}
    </div>
  );
}
