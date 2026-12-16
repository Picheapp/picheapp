import { getSession } from '@/lib/auth';

/** El id del admin que llama, o null si no es admin de Pichea. */
export async function adminId(): Promise<string | null> {
  try {
    const s = await getSession();
    return s?.isAdmin && !s.profile.banned ? s.user.id : null;
  } catch {
    return null;
  }
}
