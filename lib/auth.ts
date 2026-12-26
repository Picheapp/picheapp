import { redirect } from 'next/navigation';
import type { User } from '@supabase/supabase-js';
import { createAdminClient, getUser, isAdmin as isEnvAdmin } from '@/lib/supabase/server';

export type Role = 'user' | 'business' | 'seller' | 'admin' | 'sysadmin';

export type Profile = {
  id: string;
  email: string | null;
  full_name: string | null;
  phone: string | null;
  role: Role;
  points: number;
  banned: boolean;
  created_at: string;
};

export type Session = {
  user: User;
  profile: Profile;
  isAdmin: boolean;
  isSys: boolean;
  name: string;
};

export const ROLE_LABEL: Record<Role, string> = {
  user: 'Usuario',
  business: 'Dueño de negocio',
  seller: 'Vendedor',
  admin: 'Administrador',
  sysadmin: 'Admin del sistema',
};

/** Usuario + perfil (crea el perfil la primera vez). Devuelve null si no hay sesión. */
export async function getSession(): Promise<Session | null> {
  const user = await getUser();
  if (!user) return null;
  const db = createAdminClient();
  const envSys = isEnvAdmin(user.email);
  const fallbackName = (user.user_metadata?.name as string | undefined) || user.email?.split('@')[0] || 'Usuario';

  let profile: Profile = {
    id: user.id,
    email: user.email ?? null,
    full_name: fallbackName,
    phone: null,
    role: envSys ? 'sysadmin' : 'user',
    points: 0,
    banned: false,
    created_at: user.created_at,
  };

  if (db) {
    const { data } = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (data) {
      profile = data as Profile;
      if (envSys && profile.role !== 'sysadmin') {
        await db.from('profiles').update({ role: 'sysadmin' }).eq('id', user.id);
        profile.role = 'sysadmin';
      }
    } else {
      await db.from('profiles').upsert(profile);
    }
  }

  const isSys = envSys || profile.role === 'sysadmin';
  const isAdmin = isSys || profile.role === 'admin';
  return { user, profile, isAdmin, isSys, name: profile.full_name || fallbackName };
}

export async function requireSession(next: string): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  if (s.profile.banned) redirect('/perfil?bloqueado=1');
  return s;
}

export async function requireAdmin(next = '/admin'): Promise<Session> {
  const s = await getSession();
  if (!s) redirect(`/admin/entrar?next=${encodeURIComponent(next)}`);
  if (s.profile.banned) redirect('/perfil?bloqueado=1');
  if (!s.isAdmin) redirect(`/admin/entrar?next=${encodeURIComponent(next)}&noadmin=1`);
  return s;
}

export async function requireSys(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect('/admin/entrar?next=%2Fsistema');
  if (s.profile.banned) redirect('/perfil?bloqueado=1');
  if (!s.isSys) redirect('/admin/entrar?next=%2Fsistema&noadmin=1');
  return s;
}

export function db() {
  return createAdminClient();
}

export async function audit(actor: string | null | undefined, action: string, target?: string) {
  const c = createAdminClient();
  if (!c) return;
  await c.from('audit_log').insert({ actor: actor ?? 'sistema', action, target: target ?? null });
}

export async function notify(userId: string | null | undefined, text: string, href?: string) {
  const c = createAdminClient();
  if (!c || !userId) return;
  await c.from('notifications').insert({ user_id: userId, text, href: href ?? null });
  // También como notificación push en el teléfono o navegador (si la activó).
  const { pushToUsers, titleFor } = await import('@/lib/push');
  await pushToUsers([userId], { title: titleFor(text, href), body: text, url: href ?? '/perfil?tab=notificaciones' });
}

export async function addPoints(userId: string, n: number) {
  const c = createAdminClient();
  if (!c) return;
  const { data } = await c.from('profiles').select('points').eq('id', userId).maybeSingle();
  await c.from('profiles').update({ points: ((data?.points as number) || 0) + n }).eq('id', userId);
}

export const DEFAULT_SETTINGS: Record<string, string> = {
  banner: '',
  plan_pro_price: '29',
  plan_premium_price: '79',
  boost_price: '5',
  booking_deposit: '0',
  commission_pct: '10',
  ad_price_day: '3',
  home_title: 'Descubre lo que hay cerca de ti',
  home_lead: 'Negocios, servicios, lugares y eventos de Puerto Rico, todo en un solo lugar.',
  home_search: 'Busca negocios, servicios o lugares…',
  feature_marketplace: 'on',
  feature_tasks: 'on',
  feature_events: 'on',
  feature_chat: 'on',
  feature_reviews: 'on',
  feature_business_trial: 'on',
  maintenance: 'off',
};

export async function getSettings(): Promise<Record<string, string>> {
  const c = createAdminClient();
  if (!c) return { ...DEFAULT_SETTINGS };
  const { data } = await c.from('settings').select('key,value');
  const out = { ...DEFAULT_SETTINGS };
  for (const r of (data as { key: string; value: string }[]) || []) out[r.key] = r.value;
  return out;
}

export function money(n: number | string | null | undefined) {
  const v = Number(n || 0);
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: v % 1 ? 2 : 0 });
}

export function fdate(iso: string | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  if (!iso) return '';
  const d = iso.length === 10 ? new Date(iso + 'T12:00:00') : new Date(iso);
  return d.toLocaleDateString('es-PR', { timeZone: 'America/Puerto_Rico', ...opts });
}

export function ftime(iso: string) {
  return new Date(iso).toLocaleString('es-PR', {
    timeZone: 'America/Puerto_Rico',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function code(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s = '';
  const arr = new Uint32Array(len);
  crypto.getRandomValues(arr);
  for (const n of arr) s += chars[n % chars.length];
  return s;
}

export async function featureOn(key: string) {
  const st = await getSettings();
  return st[key] !== 'off';
}
