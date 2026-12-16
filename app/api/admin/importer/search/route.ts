// POST { pueblo, categoria, fuentes: ["platea","google"], limite, paginas, urls_platea? }
// Crea el trabajo y devuelve la lista de negocios por procesar (uno por uno con /process).
import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { listar, urlsListado } from '@/lib/buscador/platea';
import { buscarGoogle, claveGoogle } from '@/lib/importer/google';

export const maxDuration = 60;

export async function POST(req: Request) {
  const uid = await adminId();
  if (!uid) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const b = await req.json().catch(() => ({}));
  const pueblo = String(b.pueblo ?? '').slice(0, 60);
  const categoria = String(b.categoria ?? 'restaurantes').slice(0, 60);
  const limite = Math.min(Math.max(Number(b.limite) || 20, 1), 60);
  const fuentes: string[] = Array.isArray(b.fuentes) ? b.fuentes.filter((f: unknown) => f === 'platea' || f === 'google') : ['platea'];

  const { data: job, error } = await c.from('import_jobs').insert({ created_by: uid, pueblo, categoria, fuentes, usar_ia: Boolean(b.usar_ia) }).select().single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const items: unknown[] = [];
  const avisos: string[] = [];
  try {
    if (fuentes.includes('platea')) {
      const fichas: string[] = (Array.isArray(b.urls_platea) ? b.urls_platea : []).filter((u: unknown) =>
        typeof u === 'string' && /^https:\/\/(www\.)?plateapr\.com\/directorio\//.test(u),
      );
      if (!fichas.length) {
        for (const u of await urlsListado(pueblo, categoria)) fichas.push(...(await listar(u, Math.min(Number(b.paginas) || 2, 5))));
        if (!fichas.length) avisos.push('Platea no devolvió negocios para ese pueblo y categoría. Puedes pegar enlaces de fichas.');
      }
      items.push(...[...new Set(fichas)].slice(0, limite).map((url) => ({ tipo: 'platea', url })));
    }
    if (fuentes.includes('google')) {
      if (!claveGoogle()) avisos.push('Google no está activado.');
      else {
        try {
          items.push(...(await buscarGoogle(pueblo, categoria, limite)).map((negocio) => ({ tipo: 'google', negocio })));
        } catch (e) {
          avisos.push(String(e instanceof Error ? e.message : e));
        }
      }
    }
    await c.from('import_jobs').update({ estado: 'procesando', encontrados: items.length }).eq('id', job.id);
    return NextResponse.json({ job_id: job.id, items, avisos });
  } catch (e) {
    await c.from('import_jobs').update({ estado: 'error', error: String(e) }).eq('id', job.id);
    return NextResponse.json({ error: String(e), job_id: job.id }, { status: 500 });
  }
}
