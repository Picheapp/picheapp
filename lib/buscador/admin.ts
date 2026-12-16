import { getSession } from '@/lib/auth';

/** Solo los administradores de Pichea (los mismos que entran a /admin) pueden usar el buscador. */
export async function esAdmin(): Promise<boolean> {
  try {
    const s = await getSession();
    return Boolean(s?.isAdmin && !s.profile.banned);
  } catch {
    return false;
  }
}
