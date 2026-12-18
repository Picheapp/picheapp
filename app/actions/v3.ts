'use server';

import { redirect } from 'next/navigation';
import { audit, requireAdmin } from '@/lib/auth';
import { applySchemaV3 } from '@/lib/schema-v3';

/** Crea las tablas nuevas (estadísticas, Pichea TV, noticias). Solo añade; no borra ni cambia datos. */
export async function activateV3(f: FormData) {
  const se = await requireAdmin('/admin/estadisticas');
  const back = String(f.get('back') || '/admin/estadisticas').startsWith('/admin') ? String(f.get('back') || '/admin/estadisticas') : '/admin/estadisticas';
  const err = await applySchemaV3();
  if (err) redirect(`${back}${back.includes('?') ? '&' : '?'}error=${encodeURIComponent(err.slice(0, 160))}`);
  await audit(se.user.email, 'activar Pichea 3 (estadísticas, TV, noticias)');
  redirect(`${back}${back.includes('?') ? '&' : '?'}ok=activado`);
}
