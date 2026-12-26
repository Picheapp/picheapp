'use client';

import {Tx,useLocale} from '@/components/I18n';
import {translate} from '@/lib/i18n';
import { useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { safeNext } from '@/lib/social-login';
import SocialLogin from './SocialLogin';

export default function AuthForm({ adminMode = false, next: nextProp, presentation = 'default', initialSignup = false }: { adminMode?: boolean; next?: string; presentation?: 'default' | 'entry'; initialSignup?: boolean }) {
  const {locale}=useLocale();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(nextProp || params.get('next'));
  const [mode, setMode] = useState<'login' | 'signup' | 'reset'>(initialSignup ? 'signup' : 'login');
  const [busy, setBusy] = useState(false);
  const [socialBusy, setSocialBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(
    params.get('error') === 'cancelado' ? { ok: false, text: 'Cancelaste la entrada. Puedes intentarlo de nuevo.' } :
    params.get('error') === 'enlace' ? { ok: false, text: 'No pudimos completar la entrada. Intenta otra vez.' } : null,
  );

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy || socialBusy) return;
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
      setMsg({ ok: true, text: locale==="en"?`If ${email} has an account, you will receive a password reset email. Check spam too.`:`Si ${email} tiene cuenta, te llegará un email para crear una contraseña nueva. Revisa también Spam.` });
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
      setMsg({ ok: true, text: locale==="en"?`We sent an email to ${email}. Open it and follow the link to activate your account.`:`Te enviamos un email a ${email}. Ábrelo y toca el enlace para activar tu cuenta.` });
    }
  }

  return (
    <div className="form" data-auth-presentation={presentation}>
      {mode !== 'reset' && (
        <>
          <SocialLogin appearance={presentation} next={next} disabled={busy || socialBusy} onBusy={setSocialBusy} clearMessage={() => setMsg(null)} />
          <div className="sub pichea-entry-divider" style={{ textAlign: 'center' }}><Tx text="o con tu email"/></div>
        </>
      )}
      <form className="form" onSubmit={submit}>
        {!adminMode && <div className="tabs" role="tablist">
          <button type="button" disabled={busy || socialBusy} role="tab" aria-selected={mode === 'login'} className={`pill-btn${mode === 'login' ? ' on' : ''}`} onClick={() => setMode('login')}>
            <Tx text="Iniciar sesión"/>
          </button>
          <button type="button" disabled={busy || socialBusy} role="tab" aria-selected={mode === 'signup'} className={`pill-btn${mode === 'signup' ? ' on' : ''}`} onClick={() => setMode('signup')}>
            <Tx text="Crear cuenta"/>
          </button>
        </div>}

        {mode === 'signup' && (
          <div className="field">
            <label htmlFor="name"><Tx text="Tu nombre"/></label>
            <input id="name" name="name" autoComplete="name" required />
          </div>
        )}
        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        {mode !== 'reset' && (
          <div className="field">
            <label htmlFor="password"><Tx text="Contraseña"/></label>
            <input id="password" name="password" type="password" minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required />
          </div>
        )}
        {mode === 'login' && (
          <button type="button" disabled={busy || socialBusy} onClick={() => { setMode('reset'); setMsg(null); }} style={{ background: 'none', border: 0, color: '#F52235', fontWeight: 600, cursor: 'pointer', alignSelf: 'flex-end', padding: 0 }}>
            <Tx text="¿Olvidaste tu contraseña?"/>
          </button>
        )}
        {mode === 'reset' && (
          <div className="sub"><Tx text="Escribe tu email y te enviamos un enlace para crear una contraseña nueva."/></div>
        )}

        {msg && (
          <div role={msg.ok ? 'status' : 'alert'} className="info" style={{ background: msg.ok ? '#EAF6EF' : '#FDE2E4', color: msg.ok ? '#1E6B3E' : '#9B1C1C', fontWeight: 600 }}>
            {translate(msg.text,locale)}
          </div>
        )}

        <button type="submit" className="cta" disabled={busy || socialBusy}>
          {translate(busy ? 'Un momento…' : mode === 'login' ? 'Entrar' : mode === 'reset' ? 'Enviar enlace' : 'Crear mi cuenta',locale)}
        </button>
        {mode === 'reset' && (
          <button type="button" disabled={busy || socialBusy} onClick={() => { setMode('login'); setMsg(null); }} style={{ background: 'none', border: 0, color: '#2b2b2b', fontWeight: 600, cursor: 'pointer', padding: 0 }}>
            <Tx text="← Volver a entrar"/>
          </button>
        )}
      </form>
    </div>
  );
}
