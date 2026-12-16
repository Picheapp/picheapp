// POST { job_id, item: {tipo:"platea", url} | {tipo:"google", negocio}, categoria, pueblo, leer_web }
// Lee la ficha y la web del negocio, revisa repetidos y lo guarda como PENDIENTE.
import { NextResponse } from 'next/server';
import { db } from '@/lib/auth';
import { adminId } from '@/lib/importer/admin';
import { traerFicha } from '@/lib/buscador/platea';
import { enriquecer } from '@/lib/buscador/sitioWeb';
import { mismo, mezclar } from '@/lib/importer/unir';
import type { Negocio } from '@/lib/buscador/tipos';
import { describir } from '@/lib/importer/ia';

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await adminId())) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const c = db();
  if (!c) return NextResponse.json({ error: 'La base de datos no está conectada.' }, { status: 500 });
  const b = await req.json().catch(() => ({}));

  try {
    let neg: Negocio;
    if (b.item?.tipo === 'platea') neg = await traerFicha(String(b.item.url), b.categoria ?? 'restaurantes', b.pueblo ?? '');
    else if (b.item?.tipo === 'google' && b.item.negocio?.google_place_id) neg = b.item.negocio as Negocio;
    else return NextResponse.json({ error: 'Item inválido' }, { status: 400 });
    if (!neg.nombre) return NextResponse.json({ error: 'La ficha no trae nombre' }, { status: 422 });
    neg.fotos ??= [];
    neg.fuentes ??= [];
    neg.avisos ??= [];

    if (b.leer_web !== false) await enriquecer(neg);

    // "Solo con fotos": si no trae ninguna foto, no se guarda.
    if (b.solo_fotos && !(neg.fotos ?? []).length) {
      if (b.job_id) {
        const { data: j } = await c.from('import_jobs').select('procesados, encontrados').eq('id', b.job_id).single();
        if (j) await c.from('import_jobs').update({ procesados: j.procesados + 1, estado: j.procesados + 1 >= j.encontrados ? 'listo' : 'procesando' }).eq('id', b.job_id);
      }
      return NextResponse.json({ saltado: true, nombre: neg.nombre, motivo: 'sin fotos' });
    }

    // ¿Ya está pendiente? Se une con ese en vez de duplicarlo.
    const filtro = [`slug.eq.${neg.slug}`];
    if (neg.google_place_id) filtro.push(`google_place_id.eq.${neg.google_place_id}`);
    if (neg.telefono) filtro.push(`telefono.eq."${neg.telefono}"`);
    const { data: previos } = await c.from('import_candidates').select('id, datos').eq('estado', 'pendiente').or(filtro.join(','));
    const previo = (previos ?? []).find((p) => mismo(p.datos as Negocio, neg));

    // ¿Ya está en el directorio de Pichea?
    let enDir: string | null = null;
    if (neg.google_place_id) {
      const { data } = await c.from('listings').select('id').eq('google_place_id', neg.google_place_id).limit(1);
      enDir = data?.[0]?.id ?? null;
    }
    if (!enDir && neg.telefono) {
      const { data } = await c.from('listings').select('id').eq('phone', neg.telefono).limit(1);
      enDir = data?.[0]?.id ?? null;
    }
    if (!enDir) {
      const { data } = await c.from('listings').select('id').ilike('name', neg.nombre).eq('town', neg.pueblo).limit(1);
      enDir = data?.[0]?.id ?? null;
    }

    const base = previo ? mezclar(previo.datos as Negocio, neg) : neg;
    const ia = b.usar_ia ? await describir(base, req) : null;
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { texto_web: _omitido, ...datos } = base; // el texto de la web no se guarda
    const fila = {
      job_id: b.job_id ?? null, slug: base.slug, nombre: base.nombre, categoria: base.categoria, pueblo: base.pueblo,
      telefono: base.telefono ?? null, sitio_web: base.sitio_web ?? null, google_place_id: base.google_place_id ?? null,
      datos, solo_google: base.solo_google ?? [], duplicado_de: enDir, ...(ia ? { ia } : {}), estado: enDir ? 'repetido' : 'pendiente',
    };
    const res = previo
      ? await c.from('import_candidates').update(fila).eq('id', previo.id).select().single()
      : await c.from('import_candidates').insert(fila).select().single();
    if (res.error) return NextResponse.json({ error: res.error.message }, { status: 500 });

    if (b.job_id) {
      const { data: j } = await c.from('import_jobs').select('procesados, encontrados').eq('id', b.job_id).single();
      if (j) {
        const procesados = j.procesados + 1;
        await c.from('import_jobs').update({ procesados, estado: procesados >= j.encontrados ? 'listo' : 'procesando' }).eq('id', b.job_id);
      }
    }
    return NextResponse.json(res.data);
  } catch (e) {
    return NextResponse.json({ error: String(e instanceof Error ? e.message : e) }, { status: 500 });
  }
}
