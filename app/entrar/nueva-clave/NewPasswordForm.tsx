'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

export default function NewPasswordForm() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const supabase = createClient();
    if (!supabase) return;
    const f = new FormData(e.currentTarget);
    const password = String(f.get('password') || '');
    const confirm = String(f.get('confirm') || '');
    if (password !== confirm) {
      setMsg({ ok: false, text: 'Las dos contraseñas no son iguales.' });
      return;
    }
    setBusy(true);
    setMsg(null);
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) {
      setBusy(false);
      setMsg({ ok: false, text: 'El enlace expiró o ya se usó. Pide otro desde "¿Olvidaste tu contraseña?".' });
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      setMsg({ ok: false, text: error.message.includes('different') ? 'Usa una contraseña distinta a la anterior.' : 'No pudimos guardar la contraseña. Intenta otra vez.' });
      return;
    }
    setMsg({ ok: true, text: 'Listo, tu contraseña nueva quedó guardada.' });
    setTimeout(() => {
      router.push('/perfil');
      router.refresh();
    }, 1200);
  }

  return (
    <form className="form" onSubmit={submit}>
      <div className="field">
        <label htmlFor="password">Contraseña nueva</label>
        <input id="password" name="password" type={showPassword ? 'text' : 'password'} minLength={6} autoComplete="new-password" required />
      </div>
      <div className="field">
        <label htmlFor="confirm">Repite la contraseña</label>
        <input id="confirm" name="confirm" type={showPassword ? 'text' : 'password'} minLength={6} autoComplete="new-password" required />
      </div>
      <button type="button" className="password-toggle standalone" onClick={() => setShowPassword((v) => !v)} aria-pressed={showPassword}>{showPassword ? "Ocultar contraseñas" : "Mostrar contraseñas"}</button>
      {msg && (
        <div className="info" style={{ background: msg.ok ? '#EAF6EF' : '#FDE2E4', color: msg.ok ? '#1E6B3E' : '#9B1C1C', fontWeight: 600 }}>
          {msg.text}
        </div>
      )}
      <button type="submit" className="cta" disabled={busy}>
        {busy ? 'Un momento…' : 'Guardar contraseña'}
      </button>
    </form>
  );
}
