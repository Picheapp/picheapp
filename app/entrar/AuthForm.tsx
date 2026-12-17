'use client';

import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@/lib/supabase/env';

export default function AuthForm({ adminMode = false, next: nextProp }: { adminMode?: boolean; next?: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const requestedNext = nextProp || params.get('next') || '/perfil';
  const next = requestedNext.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('\\') ? requestedNext : '/perfil';
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>('login');
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(
    params.get('error') === 'enlace' ? { ok: false, text: 'No pudimos completar la entrada. Intenta otra vez.' } : null,
  );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    const f = new FormData(e.currentTarget);
    const email = String(f.get('email') || '').trim();
    const password = String(f.get('password') || '');
    setBusy(true);
    setMsg(null);

    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/entrar/nueva-clave')}`,
      });
      setBusy(false);
      if (error) {
        setMsg({ ok: false, text: 'No pudimos enviar el email. Espera un minuto e intenta otra vez.' });
        return;
      }
      setMsg({ ok: true, text: `Si ${email} tiene cuenta, te llegará un email para crear una contraseña nueva. Revisa también Spam.` });
      return;
    }

    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) {
        setMsg({ ok: false, text: 'Email o contraseña incorrectos. Si te acabas de registrar, confirma tu email primero.' });
        return;
      }
      router.push(next);
      router.refresh();
      return;
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
        data: { name: String(f.get('name') || '').trim() },
      },
    });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message.includes('Password') ? 'La contraseña debe tener al menos 6 caracteres.' : 'No pudimos crear la cuenta. Intenta otra vez.' });
      return;
    }
    if (data.session) {
      router.push(next);
      router.refresh();
    } else {
      setMsg({ ok: true, text: `Te enviamos un email a ${email}. Ábrelo y toca el enlace para activar tu cuenta.` });
    }
  }

  async function google() {
    const supabase = createClient();
    if (!supabase) return;
    setBusy(true);
    setMsg(null);
    // Antes de salir hacia Google, confirma que Google está activado en Supabase.
    // Si no lo está, Supabase muestra una página de error en inglés; mejor avisar aquí.
    try {
      const r = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_ANON_KEY } });
      const conf = (await r.json()) as { external?: { google?: boolean } };
      if (r.ok && conf.external && !conf.external.google) {
        setBusy(false);
        setMsg({ ok: false, text: 'Entrar con Google todavía no está activado. Por ahora entra con tu email y contraseña.' });
        return;
      }
    } catch {
      // Si no se puede comprobar, se intenta igual.
    }
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) {
      setBusy(false);
      setMsg({ ok: false, text: 'Entrar con Google todavía no está activado. Usa tu email por ahora.' });
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <button type="button" onClick={google} disabled={busy} className="cta" style={{ background: '#fff', color: '#151A23', border: '1px solid #d5dce6', gap: 10 }}>
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.3 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.3 0-9.7-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        Continuar con Google
      </button>
      <div className="sub" style={{ textAlign: 'center' }}>o con tu email</div>
      {!adminMode && <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={`pill-btn${mode === 'login' ? ' on' : ''}`} onClick={() => setMode('login')}>
          Iniciar sesión
        </button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={`pill-btn${mode === 'signup' ? ' on' : ''}`} onClick={() => setMode('signup')}>
          Crear cuenta
        </button>
      </div>}

      {mode === 'signup' && (
        <div className="field">
          <label htmlFor="name">Tu nombre</label>
          <input id="name" name="name" autoComplete="name" required />
        </div>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" autoComplete="email" required />
      </div>
      {mode !== 'reset' && (
        <div className="field">
          <label htmlFor="password">Contraseña</label>
          <div className="password-wrap">
            <input id="password" name="password" type={showPassword ? 'text' : 'password'} minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
            <button type="button" className="password-toggle" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword} aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              {showPassword ? 'Ocultar' : 'Mostrar'}
            </button>
          </div>
        </div>
      )}
      {mode === 'login' && (
        <button type="button" onClick={() => { setMode('reset'); setMsg(null); }} style={{ background: 'none', border: 0, color: '#F52235', fontWeight: 600, cursor: 'pointer', alignSelf: 'flex-end', padding: 0 }}>
          ¿Olvidaste tu contraseña?
        </button>
      )}
      {mode === 'reset' && (
        <div className="sub">Escribe tu email y te enviamos un enlace para crear una contraseña nueva.</div>
      )}

      {msg && (
        <div role="status" aria-live="polite" className="info" style={{ background: msg.ok ? '#EAF6EF' : '#FDE2E4', color: msg.ok ? '#1E6B3E' : '#9B1C1C', fontWeight: 600 }}>
          {msg.text}
        </div>
      )}

      <button type="submit" className="cta" disabled={busy}>
        {busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : mode === 'reset' ? 'Enviar enlace' : 'Crear mi cuenta'}
      </button>
      {mode === 'reset' && (
        <button type="button" onClick={() => { setMode('login'); setMsg(null); }} style={{ background: 'none', border: 0, color: '#2b2b2b', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
          ← Volver a entrar
        </button>
      )}
    </form>
  );
}
