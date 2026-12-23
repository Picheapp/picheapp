import 'server-only';
import { db, type Session } from '@/lib/auth';
import { connectEnabled } from '@/lib/connect-server';
export async function digitalAccess(s: Session, id: string) {
  const c = db();
  if (!connectEnabled() || !id || !c) return null;
  const { data: a } = await c
    .from('connect_accounts')
    .select('listing_id,activated_owner_id,enabled,public_slug,max_active_cards,brand_color,logo_url')
    .eq('listing_id', id)
    .eq('enabled', true)
    .maybeSingle();
  if (!a) return null;
  const { data: l } = await c
    .from('listings')
    .select('owner_id')
    .eq('id', id)
    .eq('owner_id', a.activated_owner_id)
    .maybeSingle();
  if (!l) return null;
  if (l.owner_id === s.user.id) return { c, a, owner: true, email: '' };
  const email = s.user.email?.toLowerCase();
  if (!email || !s.user.email_confirmed_at) return null;
  const { data: t } = await c
    .from('listing_team')
    .select('user_id')
    .eq('listing_id', id)
    .eq('email', email)
    .maybeSingle();
  if (!t || (t.user_id && t.user_id !== s.user.id)) return null;
  return { c, a, owner: false, email };
}
